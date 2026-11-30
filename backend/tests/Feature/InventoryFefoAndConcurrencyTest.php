<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\InventoryBatch;
use App\Modules\Inventory\Models\StockMovement;
use App\Modules\Suppliers\Models\Supplier;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InventoryFefoAndConcurrencyTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_draft_purchase_receipt_does_not_increase_stock_until_confirmed(): void
    {
        $inventoryStaff = User::where('email', 'inventory@novatrend.local')->firstOrFail();
        $supplier = Supplier::firstOrFail();
        $variant = ProductVariant::where('sku', 'NT-COSRX-SNAIL96-100ML')->firstOrFail();

        $initialAvailable = $variant->availableQuantity();

        // 1. Create Draft Receipt
        $draftResp = $this->actingAs($inventoryStaff, 'sanctum')
            ->postJson('/api/v1/admin/purchase-receipts', [
                'supplier_id' => $supplier->id,
                'receipt_number' => 'PR-TEST-DRAFT-001',
                'received_date' => now()->toDateString(),
                'items' => [
                    [
                        'product_variant_id' => $variant->id,
                        'batch_number' => 'BATCH-DRAFT-TEST-01',
                        'expiry_date' => now()->addMonths(12)->toDateString(),
                        'quantity' => 20,
                        'unit_cost' => '9.00',
                    ],
                ],
            ]);

        $draftResp->assertStatus(201)
            ->assertJsonPath('data.status', 'draft');

        $receiptId = $draftResp->json('data.id');

        // Stock MUST NOT increase while receipt is draft
        $this->assertSame($initialAvailable, $variant->fresh()->availableQuantity());

        // 2. Confirm Receipt
        $confirmResp = $this->actingAs($inventoryStaff, 'sanctum')
            ->postJson("/api/v1/admin/purchase-receipts/{$receiptId}/confirm");

        $confirmResp->assertStatus(200)
            ->assertJsonPath('data.status', 'confirmed');

        // Stock MUST increase by 20 and record a stock movement
        $this->assertSame($initialAvailable + 20, $variant->fresh()->availableQuantity());
        $this->assertDatabaseHas('stock_movements', [
            'product_variant_id' => $variant->id,
            'movement_type' => 'purchase_receive',
            'quantity_change' => 20,
        ]);
    }

    public function test_fefo_allocation_excludes_expired_batches_and_picks_earliest_expiry_first(): void
    {
        $variant = ProductVariant::where('sku', 'NT-LRP-UVMUNE400-50ML')->firstOrFail();
        $supplier = Supplier::firstOrFail();

        // Clear existing movements and batches for isolated FEFO test
        StockMovement::where('product_variant_id', $variant->id)->delete();
        StockMovement::where('product_variant_id', $variant->id)->delete();
        InventoryBatch::where('product_variant_id', $variant->id)->delete();

        // Batch 1: Expired (must NEVER be allocated)
        $expiredBatch = InventoryBatch::create([
            'product_variant_id' => $variant->id,
            'supplier_id' => $supplier->id,
            'batch_number' => 'BATCH-EXPIRED',
            'expiry_date' => now()->subDays(5)->toDateString(),
            'received_quantity' => 50,
            'remaining_quantity' => 50,
            'reserved_quantity' => 0,
            'unit_cost' => '12.00',
            'status' => 'active',
        ]);

        // Batch 2: Expires in 6 months (10 units)
        $laterBatch = InventoryBatch::create([
            'product_variant_id' => $variant->id,
            'supplier_id' => $supplier->id,
            'batch_number' => 'BATCH-LATER-6M',
            'expiry_date' => now()->addMonths(6)->toDateString(),
            'received_quantity' => 10,
            'remaining_quantity' => 10,
            'reserved_quantity' => 0,
            'unit_cost' => '13.00',
            'status' => 'active',
        ]);

        // Batch 3: Expires in 2 months (3 units) -> Earliest valid expiry (FEFO first)
        $soonerBatch = InventoryBatch::create([
            'product_variant_id' => $variant->id,
            'supplier_id' => $supplier->id,
            'batch_number' => 'BATCH-SOONER-2M',
            'expiry_date' => now()->addMonths(2)->toDateString(),
            'received_quantity' => 3,
            'remaining_quantity' => 3,
            'reserved_quantity' => 0,
            'unit_cost' => '13.00',
            'status' => 'active',
        ]);

        // Available quantity should only count non-expired batches (3 + 10 = 13)
        $this->assertSame(13, $variant->fresh()->availableQuantity());

        // Customer checks out 5 units -> should allocate 3 from BATCH-SOONER-2M and 2 from BATCH-LATER-6M
        $checkoutResp = $this->postJson('/api/v1/checkout', [
            'customer_name' => 'FEFO Tester',
            'customer_phone' => '+85512333444',
            'shipping_address' => [
                'recipient_name' => 'FEFO Tester',
                'recipient_phone' => '+85512333444',
                'address_line_1' => 'Street 271',
                'city_province' => 'Phnom Penh',
            ],
            'payment_method' => 'cod',
            'items' => [
                ['product_variant_id' => $variant->id, 'quantity' => 5],
            ],
        ]);

        $checkoutResp->assertStatus(201);

        $this->assertSame(0, $expiredBatch->fresh()->reserved_quantity);
        $this->assertSame(3, $soonerBatch->fresh()->reserved_quantity);
        $this->assertSame(2, $laterBatch->fresh()->reserved_quantity);
        $this->assertSame(8, $variant->fresh()->availableQuantity());
    }

    public function test_inventory_adjustment_prevents_negative_stock_and_records_movement_and_audit_log(): void
    {
        $inventoryStaff = User::where('email', 'inventory@novatrend.local')->firstOrFail();
        $batch = InventoryBatch::firstOrFail();

        // Attempting to deduct more than remaining stock must fail with 422
        $failResp = $this->actingAs($inventoryStaff, 'sanctum')
            ->postJson('/api/v1/admin/inventory/adjustments', [
                'inventory_batch_id' => $batch->id,
                'quantity_change' => -($batch->remaining_quantity + 10),
                'reason' => 'Damaged during warehouse inspection',
            ]);

        $failResp->assertStatus(422)
            ->assertJsonPath('success', false);

        // Valid adjustment (-2 units)
        $before = $batch->remaining_quantity;
        $okResp = $this->actingAs($inventoryStaff, 'sanctum')
            ->postJson('/api/v1/admin/inventory/adjustments', [
                'inventory_batch_id' => $batch->id,
                'quantity_change' => -2,
                'reason' => 'Two bottles damaged during QA check',
            ]);

        $okResp->assertStatus(200)
            ->assertJsonPath('data.remaining_quantity', $before - 2);

        $this->assertDatabaseHas('stock_movements', [
            'inventory_batch_id' => $batch->id,
            'movement_type' => 'adjustment_out',
            'quantity_change' => -2,
            'reason' => 'Two bottles damaged during QA check',
        ]);

        $this->assertDatabaseHas('activity_logs', [
            'action' => 'inventory.adjusted',
            'subject_id' => $batch->id,
        ]);
    }

    public function test_when_only_one_item_is_available_and_two_customers_attempt_purchase_only_one_succeeds(): void
    {
        $variant = ProductVariant::where('sku', 'NT-ROM-JLT-06-FIGFIG')->firstOrFail();
        $supplier = Supplier::firstOrFail();

        StockMovement::where('product_variant_id', $variant->id)->delete();
        InventoryBatch::where('product_variant_id', $variant->id)->delete();

        $singleItemBatch = InventoryBatch::create([
            'product_variant_id' => $variant->id,
            'supplier_id' => $supplier->id,
            'batch_number' => 'BATCH-LAST-ONE',
            'expiry_date' => now()->addMonths(8)->toDateString(),
            'received_quantity' => 1,
            'remaining_quantity' => 1,
            'reserved_quantity' => 0,
            'unit_cost' => '5.50',
            'status' => 'active',
        ]);

        $this->assertSame(1, $variant->fresh()->availableQuantity());

        // Customer A and Customer B both attempt to checkout the last 1 unit
        $responseA = $this->postJson('/api/v1/checkout', [
            'customer_name' => 'Customer A',
            'customer_phone' => '+85512111111',
            'shipping_address' => [
                'recipient_name' => 'Customer A',
                'recipient_phone' => '+85512111111',
                'address_line_1' => 'St 101',
                'city_province' => 'Phnom Penh',
            ],
            'payment_method' => 'cod',
            'items' => [
                ['product_variant_id' => $variant->id, 'quantity' => 1],
            ],
        ]);

        $responseB = $this->postJson('/api/v1/checkout', [
            'customer_name' => 'Customer B',
            'customer_phone' => '+85512222222',
            'shipping_address' => [
                'recipient_name' => 'Customer B',
                'recipient_phone' => '+85512222222',
                'address_line_1' => 'St 202',
                'city_province' => 'Phnom Penh',
            ],
            'payment_method' => 'cod',
            'items' => [
                ['product_variant_id' => $variant->id, 'quantity' => 1],
            ],
        ]);

        // Exactly one checkout succeeds (201) and the second is rejected (422) without negative stock
        $statuses = [$responseA->status(), $responseB->status()];
        $this->assertContains(201, $statuses);
        $this->assertContains(422, $statuses);

        $singleItemBatch->refresh();
        $this->assertSame(1, $singleItemBatch->remaining_quantity);
        $this->assertSame(1, $singleItemBatch->reserved_quantity);
        $this->assertSame(0, $variant->fresh()->availableQuantity());
    }
}

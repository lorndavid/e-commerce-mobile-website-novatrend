<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Delivery\Models\DeliveryProvider;
use App\Modules\Orders\Models\Order;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class OrderPaymentAndDeliveryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);

        config()->set('services.payway.merchant_id', 'ec000002');
        config()->set('services.payway.api_key', 'test_payway_sandbox_api_key');
        config()->set('services.payway.enable_payment_gate', false);
    }

    public function test_guest_cart_checkout_recalculates_prices_validates_coupon_and_preserves_order_snapshots(): void
    {
        $variant = ProductVariant::where('sku', 'NT-COSRX-SNAIL96-100ML')->firstOrFail();
        // Variant has selling_price = 18.00 and sale_price = 15.50 -> effectivePrice = 15.50

        // 1. Add 2 items to guest cart
        $cartResp = $this->postJson('/api/v1/cart/items', [
            'product_variant_id' => $variant->id,
            'quantity' => 2,
        ]);
        $cartResp->assertStatus(200);
        $guestToken = $cartResp->headers->get('X-Cart-Token');
        $this->assertNotEmpty($guestToken);

        // 2. Invalid coupon must be rejected
        $badCouponResp = $this->withHeader('X-Cart-Token', $guestToken)
            ->postJson('/api/v1/checkout', [
                'customer_name' => 'Guest Shopper',
                'customer_email' => 'guest@example.com',
                'shipping_address' => [
                    'recipient_name' => 'Guest Shopper',
                    'recipient_phone' => '+85512777666',
                    'address_line_1' => 'Norodom Blvd',
                    'city_province' => 'Phnom Penh',
                ],
                'payment_method' => 'aba_payway',
                'coupon_code' => 'INVALIDCOUPON99',
            ]);
        $badCouponResp->assertStatus(422);

        // 3. Valid checkout with WELCOME10 (10% off $31.00 = $3.10 discount, + $1.50 shipping = $29.40 grand total)
        // Even if frontend sends tampered price fields, backend recalculates from DB
        $checkoutResp = $this->withHeader('X-Cart-Token', $guestToken)
            ->withHeader('X-Idempotency-Key', 'idem-guest-checkout-001')
            ->postJson('/api/v1/checkout', [
                'customer_name' => 'Guest Shopper',
                'customer_email' => 'guest@example.com',
                'customer_phone' => '+85512777666',
                'shipping_address' => [
                    'recipient_name' => 'Guest Shopper',
                    'recipient_phone' => '+85512777666',
                    'address_line_1' => 'Norodom Blvd',
                    'city_province' => 'Phnom Penh',
                ],
                'payment_method' => 'aba_payway',
                'coupon_code' => 'WELCOME10',
                'subtotal' => '0.01', // tampered frontend value ignored by server
                'grand_total' => '0.01',
            ]);

        $checkoutResp->assertStatus(201)
            ->assertJsonPath('data.is_guest', true)
            ->assertJsonPath('data.financials.subtotal', '31.00')
            ->assertJsonPath('data.financials.discount_total', '3.10')
            ->assertJsonPath('data.financials.shipping_fee', '1.50')
            ->assertJsonPath('data.financials.grand_total', '29.40')
            ->assertJsonPath('data.order_status', 'pending')
            ->assertJsonPath('data.payment_status', 'unpaid');

        $orderNumber = $checkoutResp->json('data.order_number');

        // 4. Duplicate checkout with same idempotency key returns exact same order without double reservation
        $duplicateResp = $this->withHeader('X-Idempotency-Key', 'idem-guest-checkout-001')
            ->postJson('/api/v1/checkout', [
                'customer_name' => 'Guest Shopper',
                'customer_email' => 'guest@example.com',
                'shipping_address' => [
                    'recipient_name' => 'Guest Shopper',
                    'recipient_phone' => '+85512777666',
                    'address_line_1' => 'Norodom Blvd',
                    'city_province' => 'Phnom Penh',
                ],
                'payment_method' => 'aba_payway',
                'items' => [
                    ['product_variant_id' => $variant->id, 'quantity' => 2],
                ],
            ]);

        $duplicateResp->assertStatus(201)
            ->assertJsonPath('data.order_number', $orderNumber);

        // 5. Modify live product name and price and verify historical order invoice snapshot is preserved
        $originalVariantName = $variant->variant_name;
        $variant->update([
            'variant_name' => 'Renamed Future Bottle',
            'selling_price' => '99.00',
            'sale_price' => null,
        ]);

        $invoiceResp = $this->getJson("/api/v1/orders/{$orderNumber}?email=guest@example.com");
        $invoiceResp->assertStatus(200)
            ->assertJsonPath('data.items.0.unit_price', '15.50')
            ->assertJsonPath('data.items.0.variant_name', $originalVariantName);
    }

    public function test_order_cancellation_releases_reserved_stock(): void
    {
        $customer = User::where('email', 'customer@novatrend.local')->firstOrFail();
        $orderStaff = User::where('email', 'orders@novatrend.local')->firstOrFail();
        $variant = ProductVariant::where('sku', 'NT-COSRX-SNAIL96-30ML')->firstOrFail();
        $address = $customer->addresses()->firstOrFail();

        $stockBefore = $variant->availableQuantity();

        $checkoutResp = $this->actingAs($customer, 'sanctum')
            ->postJson('/api/v1/checkout', [
                'customer_name' => $customer->name,
                'customer_email' => $customer->email,
                'address_id' => $address->id,
                'payment_method' => 'cod',
                'items' => [
                    ['product_variant_id' => $variant->id, 'quantity' => 4],
                ],
            ]);

        $checkoutResp->assertStatus(201);
        $orderId = $checkoutResp->json('data.id');

        $this->assertSame($stockBefore - 4, $variant->fresh()->availableQuantity());

        // Cancel order as Order Staff -> stock reservation must be released back to available stock
        $cancelResp = $this->actingAs($orderStaff, 'sanctum')
            ->patchJson("/api/v1/admin/orders/{$orderId}/status", [
                'status' => 'cancelled',
                'cancellation_reason' => 'Customer requested cancellation',
            ]);

        $cancelResp->assertStatus(200)
            ->assertJsonPath('data.order_status', 'cancelled');

        $this->assertSame($stockBefore, $variant->fresh()->availableQuantity());
    }

    public function test_aba_payway_webhook_verification_idempotency_and_amount_mismatch_protection(): void
    {
        $customer = User::where('email', 'customer@novatrend.local')->firstOrFail();
        $address = $customer->addresses()->firstOrFail();
        $variant = ProductVariant::where('sku', 'NT-LRP-UVMUNE400-50ML')->firstOrFail();

        $checkoutResp = $this->actingAs($customer, 'sanctum')
            ->postJson('/api/v1/checkout', [
                'customer_name' => $customer->name,
                'customer_email' => $customer->email,
                'address_id' => $address->id,
                'payment_method' => 'aba_payway',
                'items' => [
                    ['product_variant_id' => $variant->id, 'quantity' => 1],
                ],
            ]);

        $checkoutResp->assertStatus(201);
        $orderNumber = $checkoutResp->json('data.order_number');
        $tranId = $checkoutResp->json('data.payments.0.payment_instructions.tran_id');
        $grandTotal = $checkoutResp->json('data.financials.grand_total'); // 21.00 + 1.50 = 22.50
        $apiKey = (string) config('services.payway.api_key');

        $signCallback = function (array $payload) use ($apiKey): string {
            ksort($payload);
            $b4hash = '';
            foreach ($payload as $val) {
                $b4hash .= is_array($val) ? (string) json_encode($val, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : (string) $val;
            }

            return base64_encode(hash_hmac('sha512', $b4hash, $apiKey, true));
        };

        // Setup single sequential Http::fake for Check Transaction calls (step 2 mismatch, then step 3 approved)
        Http::fake([
            'checkout-sandbox.payway.com.kh/*' => Http::sequence()
                ->push([
                    'status' => ['code' => '00', 'message' => 'Success!', 'tran_id' => $tranId],
                    'data' => [
                        'payment_status_code' => 0,
                        'payment_status' => 'APPROVED',
                        'apv' => 'APV-90002',
                        'total_amount' => 5.00,
                        'payment_amount' => 5.00,
                        'payment_currency' => 'USD',
                    ],
                ], 200)
                ->push([
                    'status' => ['code' => '00', 'message' => 'Success!', 'tran_id' => $tranId],
                    'data' => [
                        'payment_status_code' => 0,
                        'payment_status' => 'APPROVED',
                        'apv' => 'APV-90003',
                        'total_amount' => (float) $grandTotal,
                        'payment_amount' => (float) $grandTotal,
                        'payment_currency' => 'USD',
                    ],
                ], 200),
        ]);

        // 1. Invalid callback signature must be rejected without invoking Check Transaction
        $badSigResp = $this->withHeader('X-PAYWAY-HMAC-SHA512', 'forged_invalid_signature')
            ->postJson('/api/v1/webhooks/aba-payway', [
                'tran_id' => $tranId,
                'apv' => 'APV-90001',
                'status' => '0',
                'return_params' => $orderNumber,
            ]);
        $badSigResp->assertStatus(422);
        Http::assertNothingSent();

        // 2. Server-side Check Transaction amount mismatch must be rejected even with a valid callback signature
        $mismatchPayload = [
            'tran_id' => $tranId,
            'apv' => 'APV-90002',
            'status' => '0',
            'return_params' => $orderNumber,
        ];

        $mismatchResp = $this->withHeader('X-PAYWAY-HMAC-SHA512', $signCallback($mismatchPayload))
            ->postJson('/api/v1/webhooks/aba-payway', $mismatchPayload);
        $mismatchResp->assertStatus(422);

        // 3. Valid callback verified via Check Transaction marks payment and order as paid
        $validPayload = [
            'tran_id' => $tranId,
            'apv' => 'APV-90003',
            'status' => '0',
            'return_params' => $orderNumber,
        ];

        $validResp = $this->withHeader('X-PAYWAY-HMAC-SHA512', $signCallback($validPayload))
            ->postJson('/api/v1/webhooks/aba-payway', $validPayload);
        $validResp->assertStatus(200)
            ->assertJsonPath('data.status', 'succeeded');

        $txId = $validResp->json('data.transaction_id');

        // 4. Duplicate callback is idempotent and returns the same transaction record
        $dupResp = $this->withHeader('X-PAYWAY-HMAC-SHA512', $signCallback($validPayload))
            ->postJson('/api/v1/webhooks/aba-payway', $validPayload);
        $dupResp->assertStatus(200)
            ->assertJsonPath('data.transaction_id', $txId);

        $this->assertDatabaseHas('orders', [
            'order_number' => $orderNumber,
            'payment_status' => 'paid',
        ]);
    }

    public function test_shipment_creation_tracking_updates_and_private_payment_proof_upload(): void
    {
        Storage::fake('private');

        $customer = User::where('email', 'customer@novatrend.local')->firstOrFail();
        $orderStaff = User::where('email', 'orders@novatrend.local')->firstOrFail();
        $address = $customer->addresses()->firstOrFail();
        $variant = ProductVariant::where('sku', 'NT-ROM-JLT-07-JUJUBE')->firstOrFail();
        $provider = DeliveryProvider::firstOrFail();

        // Place Bank Transfer Order
        $checkoutResp = $this->actingAs($customer, 'sanctum')
            ->postJson('/api/v1/checkout', [
                'customer_name' => $customer->name,
                'customer_email' => $customer->email,
                'address_id' => $address->id,
                'payment_method' => 'bank_transfer',
                'items' => [
                    ['product_variant_id' => $variant->id, 'quantity' => 2],
                ],
            ]);

        $checkoutResp->assertStatus(201);
        $orderId = $checkoutResp->json('data.id');
        $orderNumber = $checkoutResp->json('data.order_number');
        $paymentId = $checkoutResp->json('data.payments.0.id');

        // Customer uploads payment proof to private storage
        $proofResp = $this->actingAs($customer, 'sanctum')
            ->postJson("/api/v1/orders/{$orderNumber}/payment-proof", [
                'proof_file' => UploadedFile::fake()->image('aba-transfer-slip.jpg'),
                'provider_reference' => 'ABA-TRX-778899',
            ]);
        $proofResp->assertStatus(200)
            ->assertJsonPath('data.status', 'pending');

        // Order staff verifies payment
        $this->actingAs($orderStaff, 'sanctum')
            ->postJson("/api/v1/admin/payments/{$paymentId}/verify", [
                'status' => 'paid',
                'provider_reference' => 'ABA-TRX-778899',
                'notes' => 'Verified against ABA bank statement',
            ])
            ->assertStatus(200);

        // Order staff confirms order and creates shipment
        $this->actingAs($orderStaff, 'sanctum')
            ->patchJson("/api/v1/admin/orders/{$orderId}/status", ['status' => 'confirmed'])
            ->assertStatus(200);

        $shipmentResp = $this->actingAs($orderStaff, 'sanctum')
            ->postJson('/api/v1/admin/shipments', [
                'order_id' => $orderId,
                'delivery_provider_id' => $provider->id,
                'tracking_number' => 'JNT-KH-20260001',
                'status' => 'in_transit',
                'location' => 'Phnom Penh Sorting Hub',
            ]);

        $shipmentResp->assertStatus(201)
            ->assertJsonPath('data.tracking_number', 'JNT-KH-20260001');

        $shipmentId = $shipmentResp->json('data.id');

        // Update shipment status to delivered
        $this->actingAs($orderStaff, 'sanctum')
            ->patchJson("/api/v1/admin/shipments/{$shipmentId}/status", [
                'status' => 'delivered',
                'location' => 'BKK 1, Phnom Penh',
                'notes' => 'Signed by recipient',
            ])
            ->assertStatus(200);

        // Customer views order tracking history
        $trackingResp = $this->actingAs($customer, 'sanctum')
            ->getJson("/api/v1/orders/{$orderNumber}/tracking");

        $trackingResp->assertStatus(200)
            ->assertJsonPath('data.order_status', 'delivered')
            ->assertJsonPath('data.shipments.0.tracking_number', 'JNT-KH-20260001')
            ->assertJsonCount(2, 'data.shipments.0.histories');
    }

    public function test_customer_cannot_access_another_customers_order(): void
    {
        $customerA = User::where('email', 'customer@novatrend.local')->firstOrFail();
        $addressA = $customerA->addresses()->firstOrFail();
        $variant = ProductVariant::firstOrFail();

        $checkoutResp = $this->actingAs($customerA, 'sanctum')
            ->postJson('/api/v1/checkout', [
                'customer_name' => $customerA->name,
                'customer_email' => $customerA->email,
                'address_id' => $addressA->id,
                'payment_method' => 'cod',
                'items' => [
                    ['product_variant_id' => $variant->id, 'quantity' => 1],
                ],
            ]);

        $orderNumber = $checkoutResp->json('data.order_number');

        $customerB = User::create([
            'name' => 'Other Customer',
            'email' => 'other@novatrend.local',
            'password' => 'Pass12345!',
            'user_type' => 'customer',
            'status' => 'active',
        ]);

        $this->actingAs($customerB, 'sanctum')
            ->getJson("/api/v1/orders/{$orderNumber}")
            ->assertStatus(403);

        $this->actingAs($customerB, 'sanctum')
            ->getJson("/api/v1/orders/{$orderNumber}/tracking")
            ->assertStatus(403);
    }

    public function test_cart_clears_when_order_paid_even_with_explicit_items_and_tracking_includes_purchased_items(): void
    {
        $customer = User::where('email', 'customer@novatrend.local')->firstOrFail();
        $address = $customer->addresses()->firstOrFail();
        $variant = ProductVariant::where('sku', 'NT-LRP-UVMUNE400-50ML')->firstOrFail();

        // Add item to authenticated customer's cart
        $this->actingAs($customer, 'sanctum')
            ->postJson('/api/v1/cart/items', [
                'product_variant_id' => $variant->id,
                'quantity' => 1,
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.items_count', 1);

        // Submit ABA PayWay checkout with explicit `items` array (like frontend & mobile do)
        $checkoutResp = $this->actingAs($customer, 'sanctum')
            ->postJson('/api/v1/checkout', [
                'customer_name' => $customer->name,
                'customer_email' => $customer->email,
                'address_id' => $address->id,
                'payment_method' => 'aba_payway',
                'items' => [
                    ['product_variant_id' => $variant->id, 'quantity' => 1],
                ],
            ]);
        $checkoutResp->assertStatus(201);
        $orderNumber = $checkoutResp->json('data.order_number');
        $tranId = $checkoutResp->json('data.payments.0.payment_instructions.tran_id');
        $grandTotal = (float) $checkoutResp->json('data.financials.grand_total');

        Http::fake([
            'checkout-sandbox.payway.com.kh/*' => Http::response([
                'status' => ['code' => '00', 'message' => 'Success!', 'tran_id' => $tranId],
                'data' => [
                    'payment_status_code' => 0,
                    'payment_status' => 'APPROVED',
                    'apv' => 'APV-CARTCLR',
                    'total_amount' => $grandTotal,
                    'payment_amount' => $grandTotal,
                    'payment_currency' => 'USD',
                ],
            ], 200),
        ]);

        // Verify payment -> marks order paid AND removes purchased item from server cart
        $this->actingAs($customer, 'sanctum')
            ->postJson('/api/v1/payments/aba-payway/verify', [
                'order_number' => $orderNumber,
                'tran_id' => $tranId,
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.state', 'approved');

        $this->actingAs($customer, 'sanctum')
            ->getJson('/api/v1/cart')
            ->assertStatus(200)
            ->assertJsonPath('data.items_count', 0);

        // Tracking response exposes purchased items cleanly without customer PII
        $trackingResp = $this->actingAs($customer, 'sanctum')
            ->getJson("/api/v1/orders/{$orderNumber}/tracking");
        $trackingResp->assertStatus(200)
            ->assertJsonPath('data.payment_status', 'paid')
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.quantity', 1);
    }
}

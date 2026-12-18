<?php

namespace App\Modules\Inventory\Services;

use App\Models\User;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\InventoryBatch;
use App\Modules\Inventory\Models\PurchaseReceipt;
use App\Modules\Inventory\Models\StockMovement;
use App\Modules\Inventory\Models\StockReservation;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderItem;
use App\Modules\Settings\Models\Setting;
use App\Modules\Settings\Services\AuditLogger;
use App\Support\Money\MoneyCalculator;
use DomainException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class InventoryService
{
    /**
     * Creates a draft purchase receipt. Draft receipts do NOT increase inventory.
     */
    public function createDraftPurchaseReceipt(array $data, User $staff): PurchaseReceipt
    {
        return DB::transaction(function () use ($data, $staff) {
            $totalCost = '0.00';

            foreach ($data['items'] as &$item) {
                $item['line_total'] = MoneyCalculator::mul($item['unit_cost'], $item['quantity']);
                $totalCost = MoneyCalculator::add($totalCost, $item['line_total']);
            }
            unset($item);

            $receipt = PurchaseReceipt::create([
                'supplier_id' => $data['supplier_id'],
                'receipt_number' => $data['receipt_number'],
                'reference_invoice' => $data['reference_invoice'] ?? null,
                'status' => 'draft',
                'total_cost' => $totalCost,
                'currency' => $data['currency'] ?? 'USD',
                'received_date' => $data['received_date'],
                'notes' => $data['notes'] ?? null,
                'created_by' => $staff->id,
            ]);

            foreach ($data['items'] as $itemData) {
                $receipt->items()->create([
                    'product_variant_id' => $itemData['product_variant_id'],
                    'batch_number' => $itemData['batch_number'],
                    'manufacture_date' => $itemData['manufacture_date'] ?? null,
                    'expiry_date' => $itemData['expiry_date'],
                    'quantity' => $itemData['quantity'],
                    'unit_cost' => $itemData['unit_cost'],
                    'line_total' => $itemData['line_total'],
                ]);
            }

            AuditLogger::log(
                'purchase_receipt.created',
                "Created draft purchase receipt {$receipt->receipt_number}",
                $receipt,
                null,
                $receipt->load('items')->toArray(),
                $staff
            );

            return $receipt->load(['supplier', 'items.variant.product']);
        });
    }

    /**
     * Confirms a draft purchase receipt, creates or updates inventory batches, and records stock movements.
     */
    public function confirmPurchaseReceipt(PurchaseReceipt $receipt, User $staff): PurchaseReceipt
    {
        return DB::transaction(function () use ($receipt, $staff) {
            $lockedReceipt = PurchaseReceipt::where('id', $receipt->id)->lockForUpdate()->firstOrFail();

            if ($lockedReceipt->status !== 'draft') {
                throw new DomainException("Only draft purchase receipts can be confirmed. Current status: {$lockedReceipt->status}");
            }

            $lockedReceipt->load('items.variant');

            foreach ($lockedReceipt->items as $item) {
                if ($item->expiry_date->format('Y-m-d') <= now()->toDateString()) {
                    throw new DomainException("Cannot receive expired stock for batch {$item->batch_number}.");
                }

                $batch = InventoryBatch::where('product_variant_id', $item->product_variant_id)
                    ->where('batch_number', $item->batch_number)
                    ->lockForUpdate()
                    ->first();

                if ($batch) {
                    $batch->received_quantity += $item->quantity;
                    $batch->remaining_quantity += $item->quantity;
                    $batch->unit_cost = $item->unit_cost;
                    $batch->expiry_date = $item->expiry_date;
                    $batch->status = 'active';
                    $batch->save();
                } else {
                    $batch = InventoryBatch::create([
                        'product_variant_id' => $item->product_variant_id,
                        'supplier_id' => $lockedReceipt->supplier_id,
                        'purchase_receipt_item_id' => $item->id,
                        'batch_number' => $item->batch_number,
                        'manufacture_date' => $item->manufacture_date,
                        'expiry_date' => $item->expiry_date,
                        'received_quantity' => $item->quantity,
                        'remaining_quantity' => $item->quantity,
                        'reserved_quantity' => 0,
                        'unit_cost' => $item->unit_cost,
                        'status' => 'active',
                    ]);
                }

                StockMovement::create([
                    'product_variant_id' => $item->product_variant_id,
                    'inventory_batch_id' => $batch->id,
                    'movement_type' => 'purchase_receive',
                    'quantity_change' => $item->quantity,
                    'remaining_after' => $batch->remaining_quantity,
                    'reserved_after' => $batch->reserved_quantity,
                    'reference_type' => PurchaseReceipt::class,
                    'reference_id' => $lockedReceipt->id,
                    'reason' => "Confirmed purchase receipt {$lockedReceipt->receipt_number}",
                    'performed_by' => $staff->id,
                ]);
            }

            $lockedReceipt->update([
                'status' => 'confirmed',
                'confirmed_by' => $staff->id,
                'confirmed_at' => now(),
            ]);

            AuditLogger::log(
                'purchase_receipt.confirmed',
                "Confirmed purchase receipt {$lockedReceipt->receipt_number}",
                $lockedReceipt,
                ['status' => 'draft'],
                ['status' => 'confirmed', 'confirmed_by' => $staff->id],
                $staff
            );

            return $lockedReceipt->fresh(['supplier', 'items.variant.product', 'items.batch']);
        });
    }

    /**
     * Manual inventory adjustment by authorized staff with mandatory reason and movement history.
     */
    public function adjustBatchStock(
        int $batchId,
        int $quantityChange,
        string $reason,
        User $staff
    ): InventoryBatch {
        if ($quantityChange === 0) {
            throw new DomainException('Quantity change cannot be zero.');
        }

        return DB::transaction(function () use ($batchId, $quantityChange, $reason, $staff) {
            $batch = InventoryBatch::where('id', $batchId)->lockForUpdate()->firstOrFail();

            $oldRemaining = $batch->remaining_quantity;
            $newRemaining = $oldRemaining + $quantityChange;

            if ($newRemaining < 0) {
                throw new DomainException('Adjustment would result in negative inventory.');
            }

            if ($newRemaining < $batch->reserved_quantity) {
                throw new DomainException("Cannot reduce remaining stock ({$newRemaining}) below currently reserved quantity ({$batch->reserved_quantity}).");
            }

            $batch->remaining_quantity = $newRemaining;
            if ($batch->remaining_quantity === 0 && $batch->reserved_quantity === 0) {
                $batch->status = 'depleted';
            } elseif ($batch->status === 'depleted' && $batch->remaining_quantity > 0) {
                $batch->status = 'active';
            }
            $batch->save();

            $movementType = $quantityChange > 0 ? 'adjustment_in' : 'adjustment_out';

            StockMovement::create([
                'product_variant_id' => $batch->product_variant_id,
                'inventory_batch_id' => $batch->id,
                'movement_type' => $movementType,
                'quantity_change' => $quantityChange,
                'remaining_after' => $batch->remaining_quantity,
                'reserved_after' => $batch->reserved_quantity,
                'reference_type' => InventoryBatch::class,
                'reference_id' => $batch->id,
                'reason' => $reason,
                'performed_by' => $staff->id,
            ]);

            AuditLogger::log(
                'inventory.adjusted',
                "Adjusted batch {$batch->batch_number} by {$quantityChange}: {$reason}",
                $batch,
                ['remaining_quantity' => $oldRemaining],
                ['remaining_quantity' => $newRemaining, 'reason' => $reason],
                $staff
            );

            return $batch->fresh(['variant.product', 'supplier']);
        });
    }

    /**
     * Allocates & reserves stock for an OrderItem using FEFO (First Expired, First Out) with row-level locking.
     * MUST be called inside an active database transaction.
     *
     * @return Collection<int, StockReservation>
     */
    public function reserveStockFEFO(Order $order, OrderItem $orderItem, int $requiredQuantity): Collection
    {
        if ($requiredQuantity <= 0) {
            throw new DomainException('Reservation quantity must be greater than zero.');
        }

        $today = now()->toDateString();

        // Lock eligible non-expired active batches for this variant ordered by expiry_date ASC (FEFO)
        $batches = InventoryBatch::where('product_variant_id', $orderItem->product_variant_id)
            ->where('status', 'active')
            ->whereDate('expiry_date', '>', $today)
            ->whereRaw('remaining_quantity > reserved_quantity')
            ->orderBy('expiry_date', 'asc')
            ->orderBy('id', 'asc')
            ->lockForUpdate()
            ->get();

        $totalAvailable = $batches->sum(fn (InventoryBatch $b) => max(0, $b->remaining_quantity - $b->reserved_quantity));

        if ($totalAvailable < $requiredQuantity) {
            $pattern = '/\s*[\[(]\s*(?:dev\s*(?:seed|sample|customer)|development\s*seed(?:\s*data)?|dev)\s*[\])]\s*/i';
            $cleanProductName = trim((string) preg_replace($pattern, ' ', (string) $orderItem->product_name_snapshot));
            $cleanVariantName = trim((string) preg_replace($pattern, ' ', (string) $orderItem->variant_name_snapshot));

            throw new DomainException(
                "Insufficient sellable stock for {$cleanProductName} ({$cleanVariantName}). Requested: {$requiredQuantity}, Available: {$totalAvailable}."
            );
        }

        $remainingToReserve = $requiredQuantity;
        $reservations = collect();

        foreach ($batches as $batch) {
            if ($remainingToReserve <= 0) {
                break;
            }

            $batchAvailable = $batch->remaining_quantity - $batch->reserved_quantity;
            if ($batchAvailable <= 0) {
                continue;
            }

            $allocate = min($remainingToReserve, $batchAvailable);
            $batch->reserved_quantity += $allocate;
            $batch->save();

            $reservation = StockReservation::create([
                'order_id' => $order->id,
                'order_item_id' => $orderItem->id,
                'product_variant_id' => $orderItem->product_variant_id,
                'inventory_batch_id' => $batch->id,
                'quantity' => $allocate,
                'status' => 'reserved',
                'reserved_at' => now(),
            ]);

            StockMovement::create([
                'product_variant_id' => $orderItem->product_variant_id,
                'inventory_batch_id' => $batch->id,
                'movement_type' => 'order_reserve',
                'quantity_change' => 0,
                'remaining_after' => $batch->remaining_quantity,
                'reserved_after' => $batch->reserved_quantity,
                'reference_type' => Order::class,
                'reference_id' => $order->id,
                'reason' => "FEFO stock reserved for order {$order->order_number} (+{$allocate} reserved)",
                'performed_by' => $order->user_id,
            ]);

            $reservations->push($reservation);
            $remainingToReserve -= $allocate;
        }

        return $reservations;
    }

    /**
     * Releases all active stock reservations for an order (e.g., on cancellation).
     */
    public function releaseOrderReservations(Order $order, ?User $actor = null, string $reason = 'Order cancelled'): void
    {
        DB::transaction(function () use ($order, $actor, $reason) {
            $reservations = StockReservation::where('order_id', $order->id)
                ->where('status', 'reserved')
                ->lockForUpdate()
                ->get();

            foreach ($reservations as $reservation) {
                $batch = InventoryBatch::where('id', $reservation->inventory_batch_id)
                    ->lockForUpdate()
                    ->first();

                if ($batch) {
                    $batch->reserved_quantity = max(0, $batch->reserved_quantity - $reservation->quantity);
                    if ($batch->remaining_quantity > 0 && $batch->status === 'depleted') {
                        $batch->status = 'active';
                    }
                    $batch->save();

                    StockMovement::create([
                        'product_variant_id' => $reservation->product_variant_id,
                        'inventory_batch_id' => $batch->id,
                        'movement_type' => 'order_release',
                        'quantity_change' => 0,
                        'remaining_after' => $batch->remaining_quantity,
                        'reserved_after' => $batch->reserved_quantity,
                        'reference_type' => Order::class,
                        'reference_id' => $order->id,
                        'reason' => "{$reason} (-{$reservation->quantity} reserved for {$order->order_number})",
                        'performed_by' => $actor?->id,
                    ]);
                }

                $reservation->update([
                    'status' => 'released',
                    'released_at' => now(),
                ]);
            }
        });
    }

    /**
     * Commits reserved stock when an order is shipped/dispatched (deducts from remaining_quantity and reserved_quantity).
     */
    public function commitOrderReservations(Order $order, ?User $actor = null): void
    {
        DB::transaction(function () use ($order, $actor) {
            $reservations = StockReservation::where('order_id', $order->id)
                ->where('status', 'reserved')
                ->lockForUpdate()
                ->get();

            foreach ($reservations as $reservation) {
                $batch = InventoryBatch::where('id', $reservation->inventory_batch_id)
                    ->lockForUpdate()
                    ->firstOrFail();

                if ($batch->remaining_quantity < $reservation->quantity) {
                    throw new DomainException("Batch {$batch->batch_number} has insufficient remaining stock to commit.");
                }

                $batch->remaining_quantity -= $reservation->quantity;
                $batch->reserved_quantity = max(0, $batch->reserved_quantity - $reservation->quantity);

                if ($batch->remaining_quantity === 0 && $batch->reserved_quantity === 0) {
                    $batch->status = 'depleted';
                }
                $batch->save();

                $reservation->update([
                    'status' => 'committed',
                    'committed_at' => now(),
                ]);

                StockMovement::create([
                    'product_variant_id' => $reservation->product_variant_id,
                    'inventory_batch_id' => $batch->id,
                    'movement_type' => 'order_commit',
                    'quantity_change' => -$reservation->quantity,
                    'remaining_after' => $batch->remaining_quantity,
                    'reserved_after' => $batch->reserved_quantity,
                    'reference_type' => Order::class,
                    'reference_id' => $order->id,
                    'reason' => "Order {$order->order_number} fulfilled from batch {$batch->batch_number}",
                    'performed_by' => $actor?->id,
                ]);
            }
        });
    }

    public function getOverviewMetrics(): array
    {
        $warningDays = Setting::expiryWarningDays();
        $today = now()->toDateString();
        $nearExpiryCutoff = now()->addDays($warningDays)->toDateString();

        $activeBatchesCount = InventoryBatch::where('status', 'active')
            ->whereDate('expiry_date', '>', $today)
            ->where('remaining_quantity', '>', 0)
            ->count();

        $nearExpiryBatches = InventoryBatch::with(['variant.product', 'supplier'])
            ->where('status', 'active')
            ->where('remaining_quantity', '>', 0)
            ->whereDate('expiry_date', '>', $today)
            ->whereDate('expiry_date', '<=', $nearExpiryCutoff)
            ->orderBy('expiry_date', 'asc')
            ->get();

        $expiredBatchesWithStock = InventoryBatch::with(['variant.product', 'supplier'])
            ->where('remaining_quantity', '>', 0)
            ->whereDate('expiry_date', '<=', $today)
            ->orderBy('expiry_date', 'asc')
            ->get();

        $variants = ProductVariant::with(['product.brand', 'batches'])->where('is_active', true)->get();
        $lowStockVariants = $variants->filter(fn (ProductVariant $v) => $v->availableQuantity() <= $v->low_stock_threshold)->values();

        return [
            'expiry_warning_days' => $warningDays,
            'active_batches_count' => $activeBatchesCount,
            'near_expiry_count' => $nearExpiryBatches->count(),
            'expired_with_stock_count' => $expiredBatchesWithStock->count(),
            'low_stock_variants_count' => $lowStockVariants->count(),
            'near_expiry_batches' => $nearExpiryBatches,
            'expired_batches' => $expiredBatchesWithStock,
            'low_stock_variants' => $lowStockVariants->map(fn (ProductVariant $v) => [
                'id' => $v->id,
                'sku' => $v->sku,
                'product_name' => $v->product?->name,
                'variant_name' => $v->variant_name,
                'available_quantity' => $v->availableQuantity(),
                'low_stock_threshold' => $v->low_stock_threshold,
            ]),
        ];
    }
}

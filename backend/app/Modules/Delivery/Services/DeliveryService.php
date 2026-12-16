<?php

namespace App\Modules\Delivery\Services;

use App\Models\User;
use App\Modules\Delivery\Models\Shipment;
use App\Modules\Delivery\Models\ShipmentStatusHistory;
use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Notifications\Jobs\SendOrderNotificationJob;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderStatusHistory;
use App\Modules\Settings\Services\AuditLogger;
use DomainException;
use Illuminate\Support\Facades\DB;

class DeliveryService
{
    public function __construct(
        private readonly InventoryService $inventoryService
    ) {}

    public function createShipment(array $data, User $staff): Shipment
    {
        return DB::transaction(function () use ($data, $staff) {
            $order = Order::where('id', $data['order_id'])->lockForUpdate()->firstOrFail();

            if (in_array($order->order_status, ['cancelled', 'returned'], true)) {
                throw new DomainException("Cannot create a shipment for a {$order->order_status} order.");
            }

            if ($order->payment_method !== 'cod' && $order->payment_status !== 'paid') {
                throw new DomainException('Online payment must be verified as paid before creating a shipment.');
            }

            $status = $data['status'] ?? 'assigned';
            $shippedAt = in_array($status, ['picked_up', 'in_transit', 'out_for_delivery', 'delivered'], true) ? now() : null;

            $shipment = Shipment::create([
                'order_id' => $order->id,
                'delivery_provider_id' => $data['delivery_provider_id'],
                'tracking_number' => $data['tracking_number'] ?? null,
                'status' => $status,
                'shipping_fee' => $data['shipping_fee'] ?? $order->shipping_fee,
                'shipped_at' => $shippedAt,
                'notes' => $data['notes'] ?? null,
                'created_by' => $staff->id,
            ]);

            ShipmentStatusHistory::create([
                'shipment_id' => $shipment->id,
                'from_status' => null,
                'to_status' => $status,
                'location' => $data['location'] ?? 'NovaTrend Phnom Penh Warehouse',
                'notes' => $data['notes'] ?? 'Shipment created and assigned to delivery provider.',
                'updated_by' => $staff->id,
            ]);

            if (! empty($shipment->tracking_number)) {
                $order->update(['tracking_number' => $shipment->tracking_number]);
            }

            if ($shippedAt && ! in_array($order->order_status, ['shipped', 'delivered'], true)) {
                $oldOrderStatus = $order->order_status;
                $order->update([
                    'order_status' => 'shipped',
                    'shipped_at' => now(),
                ]);
                $this->inventoryService->commitOrderReservations($order, $staff);

                OrderStatusHistory::create([
                    'order_id' => $order->id,
                    'from_status' => $oldOrderStatus,
                    'to_status' => 'shipped',
                    'comment' => "Shipment dispatched with tracking #{$shipment->tracking_number}",
                    'changed_by' => $staff->id,
                ]);
            }

            AuditLogger::log(
                'shipment.created',
                "Created shipment #{$shipment->id} for order {$order->order_number}",
                $shipment,
                null,
                $shipment->toArray(),
                $staff
            );

            SendOrderNotificationJob::dispatch($order->id, 'shipment_created')->afterCommit();

            return $shipment->load(['order', 'provider', 'histories']);
        });
    }

    public function updateShipmentStatus(
        Shipment $shipment,
        string $newStatus,
        User $staff,
        ?string $location = null,
        ?string $notes = null,
        ?string $trackingNumber = null
    ): Shipment {
        return DB::transaction(function () use ($shipment, $newStatus, $staff, $location, $notes, $trackingNumber) {
            $lockedShipment = Shipment::where('id', $shipment->id)->lockForUpdate()->firstOrFail();
            $order = Order::where('id', $lockedShipment->order_id)->lockForUpdate()->firstOrFail();

            $oldStatus = $lockedShipment->status;
            $updates = ['status' => $newStatus];

            if ($trackingNumber !== null) {
                $updates['tracking_number'] = $trackingNumber;
            }

            if (in_array($newStatus, ['picked_up', 'in_transit', 'out_for_delivery'], true) && ! $lockedShipment->shipped_at) {
                $updates['shipped_at'] = now();
            }

            if ($newStatus === 'delivered') {
                $updates['shipped_at'] = $lockedShipment->shipped_at ?? now();
                $updates['delivered_at'] = now();
            }

            $lockedShipment->update($updates);
            if ($trackingNumber !== null && trim($trackingNumber) !== '') {
                $order->update(['tracking_number' => trim($trackingNumber)]);
            }

            ShipmentStatusHistory::create([
                'shipment_id' => $lockedShipment->id,
                'from_status' => $oldStatus,
                'to_status' => $newStatus,
                'location' => $location,
                'notes' => $notes ?? "Shipment status updated to {$newStatus}",
                'updated_by' => $staff->id,
            ]);

            if (in_array($newStatus, ['picked_up', 'in_transit', 'out_for_delivery'], true) && ! in_array($order->order_status, ['shipped', 'delivered'], true)) {
                $oldOrderStatus = $order->order_status;
                $order->update([
                    'order_status' => 'shipped',
                    'shipped_at' => $order->shipped_at ?? now(),
                ]);
                $this->inventoryService->commitOrderReservations($order, $staff);

                OrderStatusHistory::create([
                    'order_id' => $order->id,
                    'from_status' => $oldOrderStatus,
                    'to_status' => 'shipped',
                    'comment' => "Shipment status changed to {$newStatus}",
                    'changed_by' => $staff->id,
                ]);
            } elseif ($newStatus === 'delivered' && $order->order_status !== 'delivered') {
                $oldOrderStatus = $order->order_status;
                $order->update([
                    'order_status' => 'delivered',
                    'shipped_at' => $order->shipped_at ?? now(),
                    'delivered_at' => now(),
                ]);
                $this->inventoryService->commitOrderReservations($order, $staff);

                OrderStatusHistory::create([
                    'order_id' => $order->id,
                    'from_status' => $oldOrderStatus,
                    'to_status' => 'delivered',
                    'comment' => 'Shipment marked as delivered.',
                    'changed_by' => $staff->id,
                ]);
            }

            AuditLogger::log(
                'shipment.status_updated',
                "Updated shipment #{$lockedShipment->id} status from {$oldStatus} to {$newStatus}",
                $lockedShipment,
                ['status' => $oldStatus],
                ['status' => $newStatus, 'location' => $location],
                $staff
            );

            SendOrderNotificationJob::dispatch($order->id, "shipment_{$newStatus}")->afterCommit();

            return $lockedShipment->fresh(['order', 'provider', 'histories']);
        });
    }
}

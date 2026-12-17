<?php

namespace App\Modules\Orders\Services;

use App\Models\User;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Customers\Models\Address;
use App\Modules\Delivery\Models\DeliveryProvider;
use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Notifications\Jobs\SendOrderNotificationJob;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderItem;
use App\Modules\Orders\Models\OrderStatusHistory;
use App\Modules\Payments\Services\PaymentService;
use App\Modules\Promotions\Services\CouponService;
use App\Modules\Settings\Models\Setting;
use App\Modules\Settings\Services\AuditLogger;
use App\Modules\Shopping\Services\CartService;
use App\Support\Money\MoneyCalculator;
use DomainException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class OrderService
{
    public function __construct(
        private readonly InventoryService $inventoryService,
        private readonly CouponService $couponService,
        private readonly PaymentService $paymentService,
        private readonly CartService $cartService
    ) {}

    /**
     * Complete transactional customer checkout with:
     * - Idempotency key duplicate request prevention
     * - Server-side price recalculation (never trusts frontend prices)
     * - Coupon validation
     * - FEFO inventory allocation with SELECT ... FOR UPDATE row locking
     * - Order & OrderItem historical snapshots
     * - Payment record creation & payment instructions
     */
    public function checkout(Request $request, array $validated): Order
    {
        $user = $request->user('sanctum');
        $idempotencyKey = $validated['idempotency_key'] ?? $request->header('X-Idempotency-Key');

        if ($idempotencyKey) {
            $existingOrder = Order::with(['items.product.images', 'payments', 'shipments.provider', 'statusHistories'])
                ->where('idempotency_key', $idempotencyKey)
                ->first();

            if ($existingOrder) {
                return $existingOrder;
            }
        }

        // Validate requested settlement currency (accounting currency is USD)
        if (! empty($validated['currency']) && strtoupper(trim((string) $validated['currency'])) !== 'USD') {
            $requestedCurrency = strtoupper(trim((string) $validated['currency']));
            throw new DomainException(
                "Currency '{$requestedCurrency}' is not enabled for settlement on this checkout. Confirm enabled currencies (USD/KHR) on your merchant profile with ABA PayWay support."
            );
        }

        // Resolve shipping address snapshot & selected delivery courier
        $shippingAddressSnapshot = $this->resolveShippingAddress($validated, $user);
        $deliveryProvider = $this->resolveDeliveryProvider($validated);

        return DB::transaction(function () use ($request, $validated, $user, $idempotencyKey, $shippingAddressSnapshot, $deliveryProvider) {
            if ($idempotencyKey) {
                $existingInTx = Order::with(['items.product.images', 'payments', 'shipments.provider', 'statusHistories'])
                    ->where('idempotency_key', $idempotencyKey)
                    ->lockForUpdate()
                    ->first();

                if ($existingInTx) {
                    return $existingInTx;
                }
            }

            $cart = $this->cartService->resolveCart($request, false);
            $rawItems = [];

            if (! empty($validated['items'])) {
                foreach ($validated['items'] as $row) {
                    $vid = isset($row['product_variant_id']) ? (int) $row['product_variant_id'] : 0;
                    $pid = isset($row['product_id']) ? (int) $row['product_id'] : 0;

                    if ($vid > 0 && $pid > 0) {
                        $belongs = ProductVariant::where('id', $vid)->where('product_id', $pid)->exists();
                        if (! $belongs) {
                            throw new DomainException("Variant #{$vid} does not belong to product #{$pid}.");
                        }
                    } elseif ($vid <= 0 && $pid > 0) {
                        $resolvedVariant = ProductVariant::where('product_id', $pid)
                            ->where('is_active', true)
                            ->orderBy('id')
                            ->first();
                        if (! $resolvedVariant) {
                            throw new DomainException("Product #{$pid} has no purchasable variant.");
                        }
                        $vid = $resolvedVariant->id;
                    }

                    $rawItems[$vid] = ($rawItems[$vid] ?? 0) + (int) $row['quantity'];
                }
            } else {
                if (! $cart) {
                    throw new DomainException('Your shopping cart is empty.');
                }
                $cart->load('items');
                if ($cart->items->isEmpty()) {
                    throw new DomainException('Your shopping cart has no items.');
                }
                foreach ($cart->items as $cartItem) {
                    $vid = (int) $cartItem->product_variant_id;
                    $rawItems[$vid] = ($rawItems[$vid] ?? 0) + (int) $cartItem->quantity;
                }
            }

            // Sort variant IDs in ascending order before locking to eliminate deadlocks
            ksort($rawItems);

            $subtotal = '0.00';
            $preparedItems = [];

            foreach ($rawItems as $variantId => $quantity) {
                /** @var ProductVariant|null $variant */
                $variant = ProductVariant::with(['product.brand'])
                    ->where('id', $variantId)
                    ->lockForUpdate()
                    ->first();

                if (! $variant || ! $variant->is_active || ! $variant->product || $variant->product->status !== 'active') {
                    throw new DomainException("Product variant #{$variantId} is not available for purchase.");
                }

                $unitPrice = $variant->effectivePrice();
                $lineTotal = MoneyCalculator::mul($unitPrice, $quantity);
                $subtotal = MoneyCalculator::add($subtotal, $lineTotal);

                $preparedItems[] = [
                    'variant' => $variant,
                    'quantity' => $quantity,
                    'unit_price' => $unitPrice,
                    'line_total' => $lineTotal,
                ];
            }

            // Validate coupon on the server
            $coupon = null;
            $discountTotal = '0.00';
            if (! empty($validated['coupon_code'])) {
                $couponResult = $this->couponService->validateAndCalculate(
                    $validated['coupon_code'],
                    $subtotal,
                    $user,
                    $validated['customer_email'] ?? null,
                    $validated['customer_phone'] ?? null,
                    true
                );
                $coupon = $couponResult['coupon'];
                $discountTotal = $couponResult['discount_amount'];
            }

            $shippingFee = MoneyCalculator::normalize(
                $deliveryProvider?->shipping_fee !== null
                    ? (string) $deliveryProvider->shipping_fee
                    : Setting::shippingFeeUsd()
            );
            $exchangeRate = MoneyCalculator::normalize(Setting::exchangeRate(), 4);
            $afterDiscount = MoneyCalculator::maxZero(MoneyCalculator::sub($subtotal, $discountTotal));
            $grandTotal = MoneyCalculator::add($afterDiscount, $shippingFee);
            $grandTotalKhr = MoneyCalculator::usdToKhr($grandTotal, $exchangeRate);

            $order = Order::create([
                'order_number' => $this->generateUniqueOrderNumber(),
                'idempotency_key' => $idempotencyKey,
                'user_id' => $user?->id,
                'is_guest' => $user === null,
                'customer_name' => $validated['customer_name'],
                'customer_email' => $validated['customer_email'] ?? null,
                'customer_phone' => $validated['customer_phone'] ?? null,
                'shipping_address_snapshot' => $shippingAddressSnapshot,
                'subtotal' => $subtotal,
                'discount_total' => $discountTotal,
                'shipping_fee' => $shippingFee,
                'grand_total' => $grandTotal,
                'currency' => 'USD',
                'display_currency' => $validated['display_currency'] ?? ($user?->preferred_currency ?? 'USD'),
                'exchange_rate' => $exchangeRate,
                'grand_total_khr' => $grandTotalKhr,
                'coupon_id' => $coupon?->id,
                'coupon_code_snapshot' => $coupon?->code,
                'delivery_provider_id' => $deliveryProvider?->id,
                'delivery_provider_code' => $deliveryProvider?->code,
                'delivery_provider_name' => $deliveryProvider?->name,
                'payment_method' => $validated['payment_method'],
                'order_status' => 'pending',
                'payment_status' => $validated['payment_method'] === 'cod' ? 'pending' : 'unpaid',
                'customer_notes' => $validated['customer_notes'] ?? null,
                'placed_at' => now(),
            ]);

            foreach ($preparedItems as $itemData) {
                /** @var ProductVariant $variant */
                $variant = $itemData['variant'];

                /** @var OrderItem $orderItem */
                $orderItem = $order->items()->create([
                    'product_id' => $variant->product_id,
                    'product_variant_id' => $variant->id,
                    'product_name_snapshot' => $variant->product->name,
                    'brand_name_snapshot' => $variant->product->brand?->name,
                    'variant_name_snapshot' => $variant->variant_name,
                    'sku_snapshot' => $variant->sku,
                    'attributes_snapshot' => $variant->attributes ?? [],
                    'unit_price' => $itemData['unit_price'],
                    'quantity' => $itemData['quantity'],
                    'line_total' => $itemData['line_total'],
                ]);

                // Reserve stock using FEFO with row-level lock
                $this->inventoryService->reserveStockFEFO($order, $orderItem, $itemData['quantity']);
            }

            if ($coupon) {
                $this->couponService->recordUsage($coupon, $order, $discountTotal);
            }

            OrderStatusHistory::create([
                'order_id' => $order->id,
                'from_status' => null,
                'to_status' => 'pending',
                'comment' => 'Order placed and inventory reserved via FEFO.',
                'changed_by' => $user?->id,
            ]);

            // Create payment record & gateway instructions
            $sourceCartId = ($cart && $order->payment_method === 'aba_payway') ? $cart->id : null;
            $payment = $this->paymentService->initializeOrderPayment($order, $sourceCartId);

            if ($cart && $order->payment_method !== 'aba_payway') {
                if (! empty($validated['items'])) {
                    $this->cartService->removePurchasedItems($cart, $rawItems);
                } else {
                    $cart->items()->delete();
                }
            }

            SendOrderNotificationJob::dispatch($order->id, 'order_placed')->afterCommit();

            $loaded = $order->load(['items.product.images', 'deliveryProvider', 'shipments.provider', 'statusHistories']);
            $loaded->setRelation('payments', collect([$payment]));

            return $loaded;
        });
    }

    /**
     * Validates and transitions order status, managing stock reservations and audit history.
     */
    public function updateOrderStatus(
        Order $order,
        string $newStatus,
        User $staff,
        ?string $comment = null,
        ?string $cancellationReason = null
    ): Order {
        return DB::transaction(function () use ($order, $newStatus, $staff, $comment, $cancellationReason) {
            $lockedOrder = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();
            $oldStatus = $lockedOrder->order_status;

            if ($oldStatus === $newStatus) {
                return $lockedOrder->load(['items', 'payments', 'shipments.provider', 'statusHistories']);
            }

            if (! $lockedOrder->canTransitionTo($newStatus)) {
                throw new DomainException(
                    "Invalid order status transition from '{$oldStatus}' to '{$newStatus}'."
                );
            }

            // Online payments must be paid before packing/shipping (COD is allowed with pending payment collection)
            if (in_array($newStatus, ['processing', 'packed', 'shipped', 'delivered'], true)) {
                if ($lockedOrder->payment_method !== 'cod' && $lockedOrder->payment_status !== 'paid') {
                    throw new DomainException(
                        "Cannot transition online-paid order to '{$newStatus}' before payment is verified as paid."
                    );
                }
            }

            $updates = ['order_status' => $newStatus];

            if ($newStatus === 'confirmed') {
                $updates['confirmed_at'] = now();
            } elseif ($newStatus === 'shipped') {
                $updates['shipped_at'] = now();
                $this->inventoryService->commitOrderReservations($lockedOrder, $staff);
            } elseif ($newStatus === 'delivered') {
                $updates['delivered_at'] = now();
                // Ensure any still-reserved stock is committed
                $this->inventoryService->commitOrderReservations($lockedOrder, $staff);
            } elseif ($newStatus === 'cancelled') {
                $updates['cancelled_at'] = now();
                $updates['cancellation_reason'] = $cancellationReason ?? $comment ?? 'Cancelled by administrator';
                $this->inventoryService->releaseOrderReservations($lockedOrder, $staff, $updates['cancellation_reason']);
            }

            $lockedOrder->update($updates);

            OrderStatusHistory::create([
                'order_id' => $lockedOrder->id,
                'from_status' => $oldStatus,
                'to_status' => $newStatus,
                'comment' => $comment ?? $cancellationReason ?? "Status changed from {$oldStatus} to {$newStatus}",
                'changed_by' => $staff->id,
            ]);

            AuditLogger::log(
                'order.status_changed',
                "Order {$lockedOrder->order_number} status changed from {$oldStatus} to {$newStatus}",
                $lockedOrder,
                ['order_status' => $oldStatus],
                ['order_status' => $newStatus, 'comment' => $comment],
                $staff
            );

            SendOrderNotificationJob::dispatch($lockedOrder->id, "order_{$newStatus}")->afterCommit();

            return $lockedOrder->fresh(['items', 'payments', 'deliveryProvider', 'shipments.provider', 'statusHistories']);
        });
    }

    private function resolveShippingAddress(array $validated, ?User $user): array
    {
        if (! empty($validated['address_id'])) {
            $address = Address::where('id', $validated['address_id'])->firstOrFail();
            if ($user && (int) $address->user_id !== (int) $user->id) {
                throw new DomainException('The selected delivery address does not belong to your account.');
            }
            if (! $user) {
                throw new DomainException('Guest checkout cannot use a saved customer address ID.');
            }

            return $address->toSnapshot();
        }

        $addr = $validated['shipping_address'];

        return [
            'label' => $addr['label'] ?? 'Delivery Address',
            'recipient_name' => $addr['recipient_name'],
            'recipient_phone' => $addr['recipient_phone'],
            'recipient_email' => $addr['recipient_email'] ?? ($validated['customer_email'] ?? null),
            'address_line_1' => $addr['address_line_1'],
            'address_line_2' => $addr['address_line_2'] ?? null,
            'commune' => $addr['commune'] ?? null,
            'district' => $addr['district'] ?? null,
            'city_province' => $addr['city_province'],
            'postal_code' => $addr['postal_code'] ?? null,
            'country' => $addr['country'] ?? 'Cambodia',
            'delivery_notes' => $addr['delivery_notes'] ?? null,
        ];
    }

    private function resolveDeliveryProvider(array $validated): ?DeliveryProvider
    {
        if (! empty($validated['delivery_provider_id'])) {
            $provider = DeliveryProvider::where('id', (int) $validated['delivery_provider_id'])
                ->where('is_active', true)
                ->first();
            if (! $provider) {
                throw new DomainException('Selected delivery courier is currently unavailable.');
            }

            return $provider;
        }

        if (! empty($validated['delivery_provider_code'])) {
            $code = trim((string) $validated['delivery_provider_code']);
            $provider = DeliveryProvider::where('code', $code)
                ->where('is_active', true)
                ->first();
            if (! $provider) {
                throw new DomainException("Selected delivery courier '{$code}' is currently unavailable.");
            }

            return $provider;
        }

        return DeliveryProvider::where('is_active', true)
            ->orderByRaw("CASE WHEN code = 'jnt_cambodia' THEN 0 WHEN code = 'vireak_buntham' THEN 1 ELSE 2 END")
            ->orderBy('id')
            ->first();
    }

    private function generateUniqueOrderNumber(): string
    {
        do {
            $candidate = 'NT-'.now()->format('Ymd').'-'.strtoupper(Str::random(6));
        } while (Order::where('order_number', $candidate)->exists());

        return $candidate;
    }
}

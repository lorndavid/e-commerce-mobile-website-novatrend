<?php

namespace App\Modules\Orders\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Requests\CheckoutRequest;
use App\Modules\Orders\Resources\OrderResource;
use App\Modules\Orders\Services\OrderService;
use App\Support\Money\MoneyCalculator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    public function checkout(CheckoutRequest $request, OrderService $orderService): JsonResponse
    {
        $order = $orderService->checkout($request, $request->validated());

        return ApiResponse::created(
            new OrderResource($order),
            'Order placed successfully'
        );
    }

    public function index(Request $request): JsonResponse
    {
        $orders = Order::with(['items.product.images', 'payments', 'deliveryProvider', 'shipments.provider'])
            ->where('user_id', $request->user()->id)
            ->latest('id')
            ->paginate($request->integer('per_page', 15));

        return ApiResponse::success(
            OrderResource::collection($orders),
            'Customer orders retrieved successfully'
        );
    }

    public function show(Request $request, string $orderNumber): JsonResponse
    {
        $order = Order::with(['items.product.images', 'payments', 'deliveryProvider', 'shipments.provider', 'shipments.histories', 'statusHistories'])
            ->where('order_number', $orderNumber)
            ->firstOrFail();

        $user = $request->user('sanctum');

        if ($order->user_id !== null) {
            if (! $user || ((int) $order->user_id !== (int) $user->id && ! $user->hasPermission('orders.view'))) {
                return ApiResponse::error('You are not authorized to view this order.', 403);
            }
        } else {
            // Guest order verification requires matching email or phone query param unless staff
            $isStaff = $user && $user->hasPermission('orders.view');
            if (! $isStaff) {
                $email = $request->query('email');
                $phone = $request->query('phone');
                $emailMatch = $email && $order->customer_email && strcasecmp($email, $order->customer_email) === 0;
                $phoneMatch = $phone && $order->customer_phone && $phone === $order->customer_phone;

                if (! $emailMatch && ! $phoneMatch) {
                    return ApiResponse::error('Please provide the matching customer email or phone to view this guest order.', 403);
                }
            }
        }

        return ApiResponse::success(new OrderResource($order), 'Order details retrieved successfully');
    }

    public function tracking(Request $request, string $orderNumber): JsonResponse
    {
        $order = Order::with(['items.product.images', 'deliveryProvider', 'shipments.provider', 'shipments.histories', 'statusHistories'])
            ->where('order_number', $orderNumber)
            ->firstOrFail();

        $user = $request->user('sanctum');
        if ($order->user_id !== null) {
            if (! $user || ((int) $order->user_id !== (int) $user->id && ! $user->hasPermission('orders.view'))) {
                return ApiResponse::error('You are not authorized to track this order.', 403);
            }
        }

        return ApiResponse::success([
            'order_number' => $order->order_number,
            'order_status' => $order->order_status,
            'payment_status' => $order->payment_status,
            'payment_method' => $order->payment_method,
            'delivery_provider' => ($order->delivery_provider_id || $order->delivery_provider_code || $order->delivery_provider_name) ? [
                'id' => $order->delivery_provider_id,
                'code' => $order->delivery_provider_code,
                'name' => $order->delivery_provider_name,
                'shipping_fee' => MoneyCalculator::normalize($order->shipping_fee),
                'estimated_days' => $order->deliveryProvider?->estimated_days,
                'tracking_url_template' => $order->deliveryProvider?->tracking_url_template,
            ] : null,
            'tracking_number' => $order->tracking_number ?? $order->shipments->first()?->tracking_number,
            'financials' => [
                'currency' => $order->currency,
                'subtotal' => MoneyCalculator::normalize($order->subtotal),
                'discount_total' => MoneyCalculator::normalize($order->discount_total),
                'shipping_fee' => MoneyCalculator::normalize($order->shipping_fee),
                'grand_total' => MoneyCalculator::normalize($order->grand_total),
                'formatted' => MoneyCalculator::formatPair($order->grand_total, $order->exchange_rate),
            ],
            'placed_at' => $order->placed_at?->toIso8601String(),
            'confirmed_at' => $order->confirmed_at?->toIso8601String(),
            'shipped_at' => $order->shipped_at?->toIso8601String(),
            'delivered_at' => $order->delivered_at?->toIso8601String(),
            'items' => $order->items->map(fn ($item) => [
                'id' => $item->id,
                'product_id' => $item->product_id,
                'product_variant_id' => $item->product_variant_id,
                'product_slug' => $item->relationLoaded('product') ? $item->product?->slug : null,
                'product_name' => $item->product_name_snapshot,
                'brand_name' => $item->brand_name_snapshot,
                'variant_name' => $item->variant_name_snapshot,
                'sku' => $item->sku_snapshot,
                'unit_price' => MoneyCalculator::normalize($item->unit_price),
                'quantity' => (int) $item->quantity,
                'line_total' => MoneyCalculator::normalize($item->line_total),
                'image_url' => OrderResource::resolveItemImageUrl($item),
            ]),
            'order_timeline' => $order->statusHistories->map(fn ($h) => [
                'from_status' => $h->from_status,
                'to_status' => $h->to_status,
                'comment' => $h->comment,
                'timestamp' => $h->created_at?->toIso8601String(),
            ]),
            'shipments' => $order->shipments->map(fn ($s) => [
                'id' => $s->id,
                'tracking_number' => $s->tracking_number,
                'status' => $s->status,
                'provider_name' => $s->provider?->name,
                'tracking_url' => $s->tracking_url,
                'shipped_at' => $s->shipped_at?->toIso8601String(),
                'delivered_at' => $s->delivered_at?->toIso8601String(),
                'histories' => $s->histories->map(fn ($sh) => [
                    'from_status' => $sh->from_status,
                    'to_status' => $sh->to_status,
                    'location' => $sh->location,
                    'notes' => $sh->notes,
                    'timestamp' => $sh->created_at?->toIso8601String(),
                ]),
            ]),
        ], 'Order tracking retrieved successfully');
    }
}

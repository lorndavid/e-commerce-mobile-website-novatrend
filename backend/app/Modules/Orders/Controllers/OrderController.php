<?php

namespace App\Modules\Orders\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Requests\CheckoutRequest;
use App\Modules\Orders\Resources\OrderResource;
use App\Modules\Orders\Services\OrderService;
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
        $orders = Order::with(['items', 'payments', 'shipments.provider'])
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
        $order = Order::with(['items', 'payments', 'shipments.provider', 'shipments.histories', 'statusHistories'])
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
        $order = Order::with(['shipments.provider', 'shipments.histories', 'statusHistories'])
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
            'placed_at' => $order->placed_at?->toIso8601String(),
            'confirmed_at' => $order->confirmed_at?->toIso8601String(),
            'shipped_at' => $order->shipped_at?->toIso8601String(),
            'delivered_at' => $order->delivered_at?->toIso8601String(),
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

<?php

namespace App\Modules\Orders\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Resources\OrderResource;
use App\Modules\Orders\Services\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminOrderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Order::query()->with(['items', 'payments', 'deliveryProvider', 'shipments.provider']);

        if ($request->filled('order_status')) {
            $query->where('order_status', $request->string('order_status'));
        }

        if ($request->filled('payment_status')) {
            $query->where('payment_status', $request->string('payment_status'));
        }

        if ($request->filled('payment_method')) {
            $query->where('payment_method', $request->string('payment_method'));
        }

        if ($request->filled('search')) {
            $term = '%'.$request->string('search')->toString().'%';
            $query->where(function ($q) use ($term) {
                $q->where('order_number', 'like', $term)
                    ->orWhere('customer_name', 'like', $term)
                    ->orWhere('customer_email', 'like', $term)
                    ->orWhere('customer_phone', 'like', $term);
            });
        }

        $orders = $query->latest('id')->paginate($request->integer('per_page', 20));

        return ApiResponse::success(
            OrderResource::collection($orders),
            'Admin orders retrieved successfully'
        );
    }

    public function show(Order $order): JsonResponse
    {
        $order->load(['items', 'payments.transactions', 'deliveryProvider', 'shipments.provider', 'shipments.histories', 'statusHistories', 'reservations.batch']);

        return ApiResponse::success(new OrderResource($order), 'Admin order details retrieved successfully');
    }

    public function updateStatus(Request $request, Order $order, OrderService $orderService): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:pending,confirmed,processing,packed,shipped,delivered,cancelled,returned'],
            'comment' => ['nullable', 'string', 'max:500'],
            'cancellation_reason' => ['nullable', 'string', 'max:255'],
        ]);

        $updated = $orderService->updateOrderStatus(
            $order,
            $validated['status'],
            $request->user(),
            $validated['comment'] ?? null,
            $validated['cancellation_reason'] ?? null
        );

        return ApiResponse::success(new OrderResource($updated), 'Order status updated successfully');
    }
}

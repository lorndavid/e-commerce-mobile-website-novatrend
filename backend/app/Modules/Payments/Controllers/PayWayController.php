<?php

namespace App\Modules\Payments\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Orders\Models\Order;
use App\Modules\Payments\Services\PaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PayWayController extends Controller
{
    public function prepare(Request $request, PaymentService $paymentService): JsonResponse
    {
        $validated = $request->validate([
            'order_number' => ['required', 'string', 'max:50'],
            'email' => ['nullable', 'email', 'max:150'],
            'phone' => ['nullable', 'string', 'max:30'],
        ]);

        $order = Order::with('items')->where('order_number', $validated['order_number'])->firstOrFail();
        if (! $this->canAccessOrder($request, $order, $validated['email'] ?? null, $validated['phone'] ?? null)) {
            return ApiResponse::error('You are not authorized to prepare payment for this order.', 403);
        }

        $instructions = $paymentService->preparePayWayCheckout($order);

        return ApiResponse::success([
            'order_number' => $order->order_number,
            'purchase_url' => $instructions['purchase_url'],
            'tran_id' => $instructions['tran_id'],
            'form_fields' => $instructions['form_fields'],
        ], 'ABA PayWay checkout session prepared');
    }

    public function verify(Request $request, PaymentService $paymentService): JsonResponse
    {
        $validated = $request->validate([
            'order_number' => ['required', 'string', 'max:50'],
            'tran_id' => ['nullable', 'string', 'max:50'],
            'email' => ['nullable', 'email', 'max:150'],
            'phone' => ['nullable', 'string', 'max:30'],
        ]);

        $order = Order::where('order_number', $validated['order_number'])->firstOrFail();
        if (! $this->canAccessOrder($request, $order, $validated['email'] ?? null, $validated['phone'] ?? null)) {
            return ApiResponse::error('You are not authorized to verify payment for this order.', 403);
        }

        $result = $paymentService->verifyPayWayOrderStatus($order, $validated['tran_id'] ?? null);

        return ApiResponse::success($result, $result['message']);
    }

    private function canAccessOrder(Request $request, Order $order, ?string $email, ?string $phone): bool
    {
        $user = $request->user('sanctum');

        if ($order->user_id !== null) {
            return $user !== null && ((int) $order->user_id === (int) $user->id || $user->hasPermission('orders.view'));
        }

        if ($user && $user->hasPermission('orders.view')) {
            return true;
        }

        $emailMatch = $email && $order->customer_email && strcasecmp($email, $order->customer_email) === 0;
        $phoneMatch = $phone && $order->customer_phone && $phone === $order->customer_phone;

        return (bool) ($emailMatch || $phoneMatch);
    }
}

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

    /**
     * Generates a native mobile ABA PayWay KHQR & ABA Mobile app-to-app deeplink session
     * using payment_option=abapay_khqr_deeplink per ABA PayWay's mobile integration guideline.
     */
    public function createMobileKhqr(Request $request, PaymentService $paymentService): JsonResponse
    {
        $validated = $request->validate([
            'order_number' => ['required', 'string', 'max:50'],
            'email' => ['nullable', 'email', 'max:150'],
            'phone' => ['nullable', 'string', 'max:30'],
            'lifetime' => ['nullable', 'integer', 'min:3', 'max:60'],
            'return_deeplink_scheme' => ['nullable', 'string', 'max:150'],
        ]);

        $order = Order::with('items')->where('order_number', $validated['order_number'])->firstOrFail();
        if (! $this->canAccessOrder($request, $order, $validated['email'] ?? null, $validated['phone'] ?? null)) {
            return ApiResponse::error('You are not authorized to initialize mobile payment for this order.', 403);
        }

        $session = $paymentService->createMobilePayWayKhqr(
            $order,
            (int) ($validated['lifetime'] ?? 15),
            $validated['return_deeplink_scheme'] ?? null
        );

        return ApiResponse::success($session, 'ABA PayWay mobile KHQR session created');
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

        $guestCartToken = $request->header('X-Cart-Token') ?? $request->input('guest_cart_token');
        $result = $paymentService->verifyPayWayOrderStatus(
            $order,
            $validated['tran_id'] ?? null,
            null,
            is_string($guestCartToken) ? $guestCartToken : null
        );

        return ApiResponse::success($result, $result['message']);
    }

    /**
     * On-demand past transaction details & operation history (ABA limit: 10 req/min).
     * Never use for live checkout polling — use POST /payments/aba-payway/verify instead.
     */
    public function transactionDetail(Request $request, PaymentService $paymentService): JsonResponse
    {
        $validated = $request->validate([
            'order_number' => ['required', 'string', 'max:50'],
            'tran_id' => ['nullable', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:150'],
            'phone' => ['nullable', 'string', 'max:30'],
        ]);

        $order = Order::where('order_number', $validated['order_number'])->firstOrFail();
        if (! $this->canAccessOrder($request, $order, $validated['email'] ?? null, $validated['phone'] ?? null)) {
            return ApiResponse::error('You are not authorized to view transaction details for this order.', 403);
        }

        $detail = $paymentService->getPayWayTransactionDetail($order, $validated['tran_id'] ?? null);

        return ApiResponse::success($detail, 'ABA PayWay transaction details retrieved');
    }

    /**
     * Closes an unpaid pending ABA PayWay transaction so any late scan is rejected by ABA.
     */
    public function close(Request $request, PaymentService $paymentService): JsonResponse
    {
        $validated = $request->validate([
            'order_number' => ['required', 'string', 'max:50'],
            'tran_id' => ['nullable', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:150'],
            'phone' => ['nullable', 'string', 'max:30'],
        ]);

        $order = Order::where('order_number', $validated['order_number'])->firstOrFail();
        if (! $this->canAccessOrder($request, $order, $validated['email'] ?? null, $validated['phone'] ?? null)) {
            return ApiResponse::error('You are not authorized to close payment for this order.', 403);
        }

        $result = $paymentService->closePayWayTransaction(
            $order,
            $validated['tran_id'] ?? null,
            $request->user('sanctum')
        );

        return ApiResponse::success($result, $result['message']);
    }

    /**
     * Returns cached official ABA Bank USD/KHR exchange rate with graceful fallback.
     */
    public function exchangeRate(PaymentService $paymentService): JsonResponse
    {
        $rate = $paymentService->getAbaExchangeRate(false);

        return ApiResponse::success($rate, 'Exchange rate retrieved');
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

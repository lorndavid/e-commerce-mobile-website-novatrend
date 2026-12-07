<?php

namespace App\Modules\Payments\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Orders\Models\Order;
use App\Modules\Payments\Models\Payment;
use App\Modules\Payments\Services\PaymentService;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminPaymentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Payment::query()->with(['order', 'transactions', 'verifier']);

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        if ($request->filled('payment_method')) {
            $query->where('payment_method', $request->string('payment_method'));
        }

        $payments = $query->latest('id')->paginate($request->integer('per_page', 20));

        return ApiResponse::success($payments, 'Payments retrieved successfully');
    }

    public function verify(Request $request, Payment $payment, PaymentService $paymentService): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:paid,failed,refunded,partially_refunded'],
            'provider_reference' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $verified = $paymentService->verifyPaymentManually(
            $payment,
            $request->user(),
            $validated['status'],
            $validated['provider_reference'] ?? null,
            $validated['notes'] ?? null
        );

        return ApiResponse::success($verified, 'Payment verification updated successfully');
    }

    public function syncPayWay(Request $request, Payment $payment, PaymentService $paymentService): JsonResponse
    {
        if ($payment->payment_method !== 'aba_payway') {
            throw new DomainException('Live ABA PayWay synchronization is only supported for ABA PayWay payments.');
        }

        $order = Order::where('id', $payment->order_id)->firstOrFail();
        $verification = $paymentService->verifyPayWayOrderStatus(
            $order,
            $payment->provider_reference,
            $request->user()
        );

        return ApiResponse::success([
            'verification' => $verification,
            'payment' => $payment->fresh(['order', 'transactions', 'verifier']),
        ], $verification['message']);
    }

    public function payWayDetail(Payment $payment, PaymentService $paymentService): JsonResponse
    {
        if ($payment->payment_method !== 'aba_payway') {
            throw new DomainException('ABA PayWay transaction detail is only supported for ABA PayWay payments.');
        }

        $order = Order::where('id', $payment->order_id)->firstOrFail();
        $detail = $paymentService->getPayWayTransactionDetail($order, $payment->provider_reference);

        return ApiResponse::success($detail, 'ABA PayWay transaction details retrieved');
    }

    public function closePayWay(Request $request, Payment $payment, PaymentService $paymentService): JsonResponse
    {
        if ($payment->payment_method !== 'aba_payway') {
            throw new DomainException('Close transaction is only supported for ABA PayWay payments.');
        }

        $order = Order::where('id', $payment->order_id)->firstOrFail();
        $result = $paymentService->closePayWayTransaction(
            $order,
            $payment->provider_reference,
            $request->user()
        );

        return ApiResponse::success([
            'result' => $result,
            'payment' => $payment->fresh(['order', 'transactions', 'verifier']),
        ], $result['message']);
    }

    public function refundPayWay(Request $request, Payment $payment, PaymentService $paymentService): JsonResponse
    {
        $validated = $request->validate([
            'refund_amount' => ['required', 'numeric', 'gt:0'],
            'reason' => ['nullable', 'string', 'max:300'],
        ]);

        $result = $paymentService->refundPayWayPayment(
            $payment,
            (string) $validated['refund_amount'],
            $request->user(),
            $validated['reason'] ?? null
        );

        return ApiResponse::success($result, $result['message']);
    }

    public function payWayTransactions(Request $request, PaymentService $paymentService): JsonResponse
    {
        $validated = $request->validate([
            'from_date' => ['nullable', 'string', 'max:30'],
            'to_date' => ['nullable', 'string', 'max:30'],
            'from_amount' => ['nullable', 'numeric', 'gte:0'],
            'to_amount' => ['nullable', 'numeric', 'gte:0'],
            'status' => ['nullable', 'string', 'max:120'],
            'page' => ['nullable', 'integer', 'min:1'],
            'pagination' => ['nullable', 'integer', 'min:1', 'max:1000'],
        ]);

        $list = $paymentService->listPayWayTransactions($validated);

        return ApiResponse::success($list, 'ABA PayWay transaction list retrieved');
    }

    public function uploadProof(Request $request, string $orderNumber, PaymentService $paymentService): JsonResponse
    {
        $validated = $request->validate([
            'proof_file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
            'provider_reference' => ['nullable', 'string', 'max:120'],
        ]);

        $order = Order::where('order_number', $orderNumber)->firstOrFail();
        $user = $request->user('sanctum');

        if ($order->user_id !== null && (! $user || (int) $order->user_id !== (int) $user->id)) {
            return ApiResponse::error('Forbidden.', 403);
        }

        $payment = $paymentService->uploadPaymentProof(
            $order,
            $request->file('proof_file'),
            $validated['provider_reference'] ?? null
        );

        return ApiResponse::success([
            'payment_id' => $payment->id,
            'order_number' => $order->order_number,
            'status' => $payment->status,
            'has_proof_uploaded' => true,
        ], 'Payment proof uploaded securely for verification');
    }
}

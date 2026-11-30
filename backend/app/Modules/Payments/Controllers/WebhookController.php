<?php

namespace App\Modules\Payments\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Delivery\Models\DeliveryProvider;
use App\Modules\Payments\Services\PaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WebhookController extends Controller
{
    public function abaPayWay(Request $request, PaymentService $paymentService): JsonResponse
    {
        $headers = collect($request->headers->all())
            ->mapWithKeys(fn ($v, $k) => [strtolower($k) => $v[0] ?? ''])
            ->all();

        $tx = $paymentService->processWebhookCallback('aba_payway', $request->all(), $headers);

        return ApiResponse::success([
            'transaction_id' => $tx->id,
            'provider_transaction_id' => $tx->provider_transaction_id,
            'status' => $tx->status,
        ], 'ABA PayWay webhook processed');
    }

    public function bakong(Request $request, PaymentService $paymentService): JsonResponse
    {
        $headers = collect($request->headers->all())
            ->mapWithKeys(fn ($v, $k) => [strtolower($k) => $v[0] ?? ''])
            ->all();

        $tx = $paymentService->processWebhookCallback('bakong_khqr', $request->all(), $headers);

        return ApiResponse::success([
            'transaction_id' => $tx->id,
            'provider_transaction_id' => $tx->provider_transaction_id,
            'status' => $tx->status,
        ], 'Bakong KHQR webhook processed');
    }

    public function courier(Request $request, string $provider): JsonResponse
    {
        $deliveryProvider = DeliveryProvider::where('code', $provider)->first();

        if (! $deliveryProvider) {
            return ApiResponse::error("Delivery provider '{$provider}' is not configured.", 404);
        }

        if ($deliveryProvider->integration_status !== 'active_api') {
            return ApiResponse::error(
                "Courier API webhook for '{$deliveryProvider->name}' is currently in '{$deliveryProvider->integration_status}' mode pending commercial API activation.",
                422
            );
        }

        return ApiResponse::success(null, 'Courier webhook acknowledged');
    }
}

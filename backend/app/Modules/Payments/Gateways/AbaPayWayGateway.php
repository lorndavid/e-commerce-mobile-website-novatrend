<?php

namespace App\Modules\Payments\Gateways;

use App\Modules\Orders\Models\Order;
use App\Modules\Payments\Contracts\PaymentGatewayInterface;
use App\Modules\Payments\Models\Payment;
use App\Support\Money\MoneyCalculator;
use DomainException;

class AbaPayWayGateway implements PaymentGatewayInterface
{
    public function providerName(): string
    {
        return 'aba_payway';
    }

    public function createPayment(Order $order, Payment $payment): array
    {
        $merchantId = (string) config('novatrend.payments.aba_payway.merchant_id');
        $apiUrl = (string) config('novatrend.payments.aba_payway.api_url');
        $reqTime = now()->format('YmdHis');
        $amount = MoneyCalculator::normalize($order->grand_total);
        $tranId = $order->order_number;

        $secret = (string) config('novatrend.payments.aba_payway.webhook_secret');
        $hashString = $reqTime . $merchantId . $tranId . $amount;
        $hash = base64_encode(hash_hmac('sha512', $hashString, $secret, true));

        return [
            'provider' => 'ABA PayWay',
            'merchant_id' => $merchantId,
            'checkout_url' => $apiUrl,
            'tran_id' => $tranId,
            'amount' => $amount,
            'currency' => $order->currency,
            'req_time' => $reqTime,
            'hash' => $hash,
            'instructions' => 'Complete your payment securely using ABA Mobile or Visa/Mastercard via ABA PayWay.',
        ];
    }

    public function handleCallback(array $payload, array $headers = []): array
    {
        $orderNumber = (string) ($payload['tran_id'] ?? $payload['order_number'] ?? '');
        $providerTxId = (string) ($payload['apv'] ?? $payload['provider_transaction_id'] ?? '');
        $amount = (string) ($payload['amount'] ?? '0.00');
        $currency = (string) ($payload['currency'] ?? 'USD');
        $statusCode = (string) ($payload['status'] ?? '');
        $timestamp = (int) ($payload['timestamp'] ?? 0);
        $signature = (string) ($headers['x-payway-signature'] ?? $payload['signature'] ?? '');

        if ($orderNumber === '' || $providerTxId === '' || $signature === '') {
            throw new DomainException('Missing required ABA PayWay callback fields or signature.');
        }

        // Replay protection when timestamp is supplied
        $tolerance = (int) config('novatrend.payments.webhook_tolerance_seconds', 300);
        if ($timestamp > 0 && abs(now()->timestamp - $timestamp) > $tolerance) {
            throw new DomainException('Webhook timestamp is outside the allowed replay tolerance window.');
        }

        $secret = (string) config('novatrend.payments.aba_payway.webhook_secret');
        $normalizedAmount = MoneyCalculator::normalize($amount);
        $signingPayload = "{$orderNumber}|{$providerTxId}|{$normalizedAmount}|{$currency}|{$statusCode}";
        if ($timestamp > 0) {
            $signingPayload .= "|{$timestamp}";
        }

        $expectedSignature = hash_hmac('sha256', $signingPayload, $secret);

        if (! hash_equals($expectedSignature, $signature)) {
            throw new DomainException('Invalid ABA PayWay webhook signature.');
        }

        $isPaid = in_array(strtolower($statusCode), ['0', '00', 'approved', 'paid', 'succeeded'], true);

        return [
            'verified' => true,
            'status' => $isPaid ? 'paid' : 'failed',
            'provider_transaction_id' => $providerTxId,
            'idempotency_key' => 'aba_payway:' . $providerTxId,
            'amount' => $normalizedAmount,
            'currency' => strtoupper($currency),
            'order_number' => $orderNumber,
            'failure_reason' => $isPaid ? null : ($payload['failure_reason'] ?? "ABA PayWay status: {$statusCode}"),
        ];
    }
}

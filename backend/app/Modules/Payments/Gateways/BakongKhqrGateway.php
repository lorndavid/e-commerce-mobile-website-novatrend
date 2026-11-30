<?php

namespace App\Modules\Payments\Gateways;

use App\Modules\Orders\Models\Order;
use App\Modules\Payments\Contracts\PaymentGatewayInterface;
use App\Modules\Payments\Models\Payment;
use App\Support\Money\MoneyCalculator;
use DomainException;

class BakongKhqrGateway implements PaymentGatewayInterface
{
    public function providerName(): string
    {
        return 'bakong_khqr';
    }

    public function createPayment(Order $order, Payment $payment): array
    {
        $merchantId = (string) config('novatrend.payments.bakong_khqr.merchant_id');
        $merchantName = (string) config('novatrend.payments.bakong_khqr.merchant_name');
        $amount = MoneyCalculator::normalize($order->grand_total);
        $md5Hash = md5($merchantId . '|' . $order->order_number . '|' . $amount);

        return [
            'provider' => 'Bakong KHQR',
            'bakong_account_id' => $merchantId,
            'merchant_name' => $merchantName,
            'bill_number' => $order->order_number,
            'amount_usd' => $amount,
            'amount_khr' => (string) $order->grand_total_khr,
            'khqr_md5' => $md5Hash,
            'instructions' => 'Scan the KHQR code with Bakong or any Cambodian mobile banking app.',
        ];
    }

    public function handleCallback(array $payload, array $headers = []): array
    {
        $orderNumber = (string) ($payload['bill_number'] ?? $payload['order_number'] ?? '');
        $providerTxId = (string) ($payload['bakong_hash'] ?? $payload['provider_transaction_id'] ?? '');
        $amount = (string) ($payload['amount'] ?? '0.00');
        $currency = (string) ($payload['currency'] ?? 'USD');
        $status = (string) ($payload['status'] ?? '');
        $signature = (string) ($headers['x-bakong-signature'] ?? $payload['signature'] ?? '');

        if ($orderNumber === '' || $providerTxId === '' || $signature === '') {
            throw new DomainException('Missing required Bakong KHQR callback fields or signature.');
        }

        $secret = (string) config('novatrend.payments.bakong_khqr.webhook_secret');
        $normalizedAmount = MoneyCalculator::normalize($amount);
        $signingPayload = "{$orderNumber}|{$providerTxId}|{$normalizedAmount}|{$currency}|{$status}";
        $expectedSignature = hash_hmac('sha256', $signingPayload, $secret);

        if (! hash_equals($expectedSignature, $signature)) {
            throw new DomainException('Invalid Bakong KHQR webhook signature.');
        }

        $isPaid = in_array(strtolower($status), ['0', '00', 'success', 'paid', 'succeeded', 'completed'], true);

        return [
            'verified' => true,
            'status' => $isPaid ? 'paid' : 'failed',
            'provider_transaction_id' => $providerTxId,
            'idempotency_key' => 'bakong_khqr:' . $providerTxId,
            'amount' => $normalizedAmount,
            'currency' => strtoupper($currency),
            'order_number' => $orderNumber,
            'failure_reason' => $isPaid ? null : ($payload['failure_reason'] ?? "Bakong status: {$status}"),
        ];
    }
}

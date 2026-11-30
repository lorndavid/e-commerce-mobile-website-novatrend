<?php

namespace App\Modules\Payments\Gateways;

use App\Modules\Orders\Models\Order;
use App\Modules\Payments\Contracts\PaymentGatewayInterface;
use App\Modules\Payments\Models\Payment;
use App\Support\Money\MoneyCalculator;
use DomainException;

class ManualBankTransferGateway implements PaymentGatewayInterface
{
    public function providerName(): string
    {
        return 'bank_transfer';
    }

    public function createPayment(Order $order, Payment $payment): array
    {
        return [
            'provider' => 'Manual Bank Transfer',
            'account_name' => 'NOVATREND BEAUTY CAMBODIA CO., LTD.',
            'bank_name' => 'ABA Bank Cambodia',
            'reference_code' => $order->order_number,
            'amount_usd' => MoneyCalculator::normalize($order->grand_total),
            'amount_khr' => (string) $order->grand_total_khr,
            'instructions' => "Transfer the exact order total quoting order reference {$order->order_number} and upload your payment slip for verification.",
        ];
    }

    public function handleCallback(array $payload, array $headers = []): array
    {
        throw new DomainException('Manual bank transfer does not accept automated provider webhooks.');
    }
}

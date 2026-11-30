<?php

namespace App\Modules\Payments\Gateways;

use App\Modules\Orders\Models\Order;
use App\Modules\Payments\Contracts\PaymentGatewayInterface;
use App\Modules\Payments\Models\Payment;
use App\Support\Money\MoneyCalculator;
use DomainException;

class CashOnDeliveryGateway implements PaymentGatewayInterface
{
    public function providerName(): string
    {
        return 'cod';
    }

    public function createPayment(Order $order, Payment $payment): array
    {
        return [
            'provider' => 'Cash on Delivery (COD)',
            'amount_usd' => MoneyCalculator::normalize($order->grand_total),
            'amount_khr' => (string) $order->grand_total_khr,
            'instructions' => 'Please prepare exact cash in USD or KHR (or KHQR scan upon delivery) when the courier arrives.',
        ];
    }

    public function handleCallback(array $payload, array $headers = []): array
    {
        throw new DomainException('Cash on Delivery does not accept automated provider webhooks.');
    }
}

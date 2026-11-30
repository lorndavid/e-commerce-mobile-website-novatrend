<?php

namespace App\Modules\Payments\Contracts;

use App\Modules\Orders\Models\Order;
use App\Modules\Payments\Models\Payment;

interface PaymentGatewayInterface
{
    public function providerName(): string;

    /**
     * Initializes a payment for the order and returns provider instructions / checkout payload.
     */
    public function createPayment(Order $order, Payment $payment): array;

    /**
     * Verifies a webhook callback payload & signature.
     *
     * @return array{
     *     verified: bool,
     *     status: string,
     *     provider_transaction_id: string,
     *     idempotency_key: string,
     *     amount: string,
     *     currency: string,
     *     order_number: string,
     *     failure_reason: ?string
     * }
     */
    public function handleCallback(array $payload, array $headers = []): array;
}

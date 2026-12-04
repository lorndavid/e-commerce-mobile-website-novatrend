<?php

namespace App\Modules\Payments\Services;

use App\Models\User;
use App\Modules\Notifications\Jobs\SendOrderNotificationJob;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderStatusHistory;
use App\Modules\Payments\Contracts\PaymentGatewayInterface;
use App\Modules\Payments\Gateways\AbaPayWayGateway;
use App\Modules\Payments\Gateways\BakongKhqrGateway;
use App\Modules\Payments\Gateways\CashOnDeliveryGateway;
use App\Modules\Payments\Gateways\ManualBankTransferGateway;
use App\Modules\Payments\Models\Payment;
use App\Modules\Payments\Models\PaymentTransaction;
use App\Modules\Settings\Services\AuditLogger;
use App\Support\Money\MoneyCalculator;
use DomainException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PaymentService
{
    public function resolveGateway(string $method): PaymentGatewayInterface
    {
        return match ($method) {
            'aba_payway' => new AbaPayWayGateway,
            'bakong_khqr' => new BakongKhqrGateway,
            'bank_transfer' => new ManualBankTransferGateway,
            'cod' => new CashOnDeliveryGateway,
            default => throw new DomainException("Unsupported payment method: {$method}"),
        };
    }

    public function initializeOrderPayment(Order $order): Payment
    {
        $gateway = $this->resolveGateway($order->payment_method);

        $payment = Payment::create([
            'order_id' => $order->id,
            'payment_method' => $order->payment_method,
            'provider' => $gateway->providerName(),
            'amount' => $order->grand_total,
            'currency' => $order->currency,
            'exchange_rate' => $order->exchange_rate,
            'status' => $order->payment_method === 'cod' ? 'pending' : 'unpaid',
        ]);

        $instructions = $gateway->createPayment($order, $payment);
        $tranId = $instructions['tran_id'] ?? null;

        $persistedInstructions = $instructions;
        unset($persistedInstructions['form_fields']);

        $payment->update([
            'provider_reference' => is_string($tranId) && $tranId !== '' ? $tranId : $payment->provider_reference,
            'payment_instructions' => $persistedInstructions,
        ]);

        // Attach signed browser form_fields transiently in-memory for the immediate checkout response only
        $payment->setAttribute('transient_checkout_instructions', $instructions);

        PaymentTransaction::create([
            'payment_id' => $payment->id,
            'order_id' => $order->id,
            'provider' => $gateway->providerName(),
            'transaction_type' => 'charge',
            'idempotency_key' => 'init:'.$order->order_number.':'.$payment->id,
            'amount' => $order->grand_total,
            'currency' => $order->currency,
            'status' => 'initiated',
            'payload_metadata' => $this->sanitizePayload(['instructions' => $persistedInstructions, 'tran_id' => $tranId]),
        ]);

        return $payment;
    }

    /**
     * Prepares (or refreshes) signed hosted Purchase form fields for an unpaid ABA PayWay order.
     */
    public function preparePayWayCheckout(Order $order): array
    {
        if ($order->payment_method !== 'aba_payway') {
            throw new DomainException('This order is not configured for ABA PayWay checkout.');
        }

        if ($order->order_status === 'cancelled') {
            throw new DomainException('Cannot initiate payment for a cancelled order.');
        }

        return DB::transaction(function () use ($order) {
            $lockedOrder = Order::with('items')->where('id', $order->id)->lockForUpdate()->firstOrFail();
            $payment = Payment::where('order_id', $lockedOrder->id)
                ->latest('id')
                ->lockForUpdate()
                ->first();

            if (! $payment) {
                $created = $this->initializeOrderPayment($lockedOrder);

                return $created->getAttribute('transient_checkout_instructions') ?? $created->payment_instructions;
            }

            if ($payment->status === 'paid' || $lockedOrder->payment_status === 'paid') {
                throw new DomainException('This order has already been paid.');
            }

            $gateway = new AbaPayWayGateway;
            // Generate a fresh tran_id if the previous attempt was already failed/cancelled or unset
            if (! $payment->provider_reference || $payment->status === 'failed') {
                $payment->provider_reference = $gateway->generateUniqueTranId();
            }

            $instructions = $gateway->createPayment($lockedOrder, $payment);
            $persistedInstructions = $instructions;
            unset($persistedInstructions['form_fields']);

            $payment->update([
                'provider_reference' => $instructions['tran_id'],
                'payment_instructions' => $persistedInstructions,
            ]);

            $attemptKey = 'prepare:'.$lockedOrder->order_number.':'.$instructions['tran_id'];
            if (! PaymentTransaction::where('idempotency_key', $attemptKey)->exists()) {
                PaymentTransaction::create([
                    'payment_id' => $payment->id,
                    'order_id' => $lockedOrder->id,
                    'provider' => $gateway->providerName(),
                    'transaction_type' => 'charge',
                    'idempotency_key' => $attemptKey,
                    'amount' => $lockedOrder->grand_total,
                    'currency' => $lockedOrder->currency,
                    'status' => 'initiated',
                    'payload_metadata' => $this->sanitizePayload(['tran_id' => $instructions['tran_id']]),
                ]);
            }

            return $instructions;
        });
    }

    /**
     * Calls ABA PayWay Check Transaction API server-side and updates payment/order state idempotently.
     */
    public function verifyPayWayOrderStatus(Order $order, ?string $requestedTranId = null, ?User $actor = null): array
    {
        if ($order->payment_method !== 'aba_payway') {
            throw new DomainException('Order payment method is not ABA PayWay.');
        }

        $payment = Payment::where('order_id', $order->id)->latest('id')->firstOrFail();
        $targetTranId = trim((string) ($requestedTranId ?: $payment->provider_reference ?: $order->order_number));

        if ($requestedTranId && $payment->provider_reference && $requestedTranId !== $payment->provider_reference) {
            $knownForOrder = PaymentTransaction::where('order_id', $order->id)
                ->where(function ($q) use ($requestedTranId) {
                    $q->where('provider_transaction_id', $requestedTranId)
                        ->orWhere('idempotency_key', 'like', "%:{$requestedTranId}%");
                })
                ->exists();

            if (! $knownForOrder) {
                throw new DomainException('Transaction reference does not match this order.');
            }
        }

        if ($payment->status === 'paid' && $order->payment_status === 'paid') {
            return [
                'order_number' => $order->order_number,
                'tran_id' => $targetTranId,
                'state' => 'approved',
                'payment_status' => 'paid',
                'apv' => null,
                'amount' => MoneyCalculator::normalize($order->grand_total),
                'currency' => strtoupper((string) $order->currency),
                'message' => 'Payment already verified and marked as paid.',
            ];
        }

        $gateway = new AbaPayWayGateway;
        $verification = $gateway->checkTransaction($targetTranId);

        return DB::transaction(function () use ($order, $targetTranId, $verification, $actor) {
            $lockedOrder = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();
            $lockedPayment = Payment::where('order_id', $lockedOrder->id)
                ->latest('id')
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedPayment->status === 'paid' && $lockedOrder->payment_status === 'paid') {
                $savedApv = is_array($lockedPayment->payment_instructions)
                    ? ($lockedPayment->payment_instructions['apv'] ?? null)
                    : null;

                return [
                    'order_number' => $lockedOrder->order_number,
                    'tran_id' => $targetTranId,
                    'state' => 'approved',
                    'payment_status' => 'paid',
                    'apv' => $verification['apv'] ?? $savedApv,
                    'amount' => MoneyCalculator::normalize($lockedOrder->grand_total),
                    'currency' => strtoupper((string) $lockedOrder->currency),
                    'message' => 'Payment already verified and marked as paid.',
                ];
            }

            $state = $verification['state'];

            if ($state === 'approved') {
                if ($lockedOrder->order_status === 'cancelled') {
                    throw new DomainException("Cannot accept payment for cancelled order {$lockedOrder->order_number}.");
                }

                if ($verification['currency'] && strtoupper($verification['currency']) !== strtoupper($lockedOrder->currency)) {
                    throw new DomainException(
                        "Currency mismatch for order {$lockedOrder->order_number}: expected {$lockedOrder->currency}, received {$verification['currency']}."
                    );
                }

                if ($verification['amount'] === null || MoneyCalculator::compare($verification['amount'], $lockedOrder->grand_total) !== 0) {
                    $receivedAmt = $verification['amount'] ?? 'null';
                    throw new DomainException(
                        "Payment amount mismatch for order {$lockedOrder->order_number}: expected {$lockedOrder->grand_total}, received {$receivedAmt}."
                    );
                }

                $oldPaymentStatus = $lockedPayment->status;
                $normalizedTotal = MoneyCalculator::normalize($lockedOrder->grand_total);
                $apvSuffix = $verification['apv'] ? " • APV: {$verification['apv']}" : '';

                $idempotencyKey = "verify:aba_payway:{$targetTranId}:approved";
                $tx = PaymentTransaction::where('idempotency_key', $idempotencyKey)->lockForUpdate()->first();
                if (! $tx) {
                    PaymentTransaction::create([
                        'payment_id' => $lockedPayment->id,
                        'order_id' => $lockedOrder->id,
                        'provider' => 'aba_payway',
                        'transaction_type' => 'callback',
                        'provider_transaction_id' => $verification['apv'] ?: $targetTranId,
                        'idempotency_key' => $idempotencyKey,
                        'amount' => $lockedOrder->grand_total,
                        'currency' => $lockedOrder->currency,
                        'status' => 'succeeded',
                        'payload_metadata' => $this->sanitizePayload($verification),
                        'verified_at' => now(),
                    ]);
                }

                $existingInstructions = is_array($lockedPayment->payment_instructions)
                    ? $lockedPayment->payment_instructions
                    : [];

                $lockedPayment->update([
                    'status' => 'paid',
                    'provider_reference' => $targetTranId,
                    'paid_at' => $lockedPayment->paid_at ?? now(),
                    'verified_at' => now(),
                    'verified_by' => $actor?->id ?? $lockedPayment->verified_by,
                    'payment_instructions' => array_merge($existingInstructions, [
                        'provider' => 'ABA PayWay',
                        'tran_id' => $targetTranId,
                        'apv' => $verification['apv'],
                        'verified_via' => $actor ? 'admin_payway_sync' : 'aba_payway_api',
                    ]),
                ]);

                $lockedOrder->update(['payment_status' => 'paid']);

                OrderStatusHistory::create([
                    'order_id' => $lockedOrder->id,
                    'from_status' => $lockedOrder->order_status,
                    'to_status' => $lockedOrder->order_status,
                    'comment' => "ABA PayWay payment verified (\${$normalizedTotal} USD • Ref: {$targetTranId}{$apvSuffix}).",
                    'changed_by' => $actor?->id,
                ]);

                AuditLogger::log(
                    'payment.payway_paid',
                    "ABA PayWay payment verified for order {$lockedOrder->order_number} (\${$normalizedTotal} USD{$apvSuffix})",
                    $lockedPayment,
                    ['status' => $oldPaymentStatus],
                    [
                        'status' => 'paid',
                        'order_number' => $lockedOrder->order_number,
                        'tran_id' => $targetTranId,
                        'apv' => $verification['apv'],
                        'amount' => $normalizedTotal,
                        'currency' => strtoupper((string) $lockedOrder->currency),
                    ],
                    $actor
                );

                SendOrderNotificationJob::dispatch($lockedOrder->id, 'payment_paid')->afterCommit();

                return [
                    'order_number' => $lockedOrder->order_number,
                    'tran_id' => $targetTranId,
                    'state' => 'approved',
                    'payment_status' => 'paid',
                    'apv' => $verification['apv'],
                    'amount' => $normalizedTotal,
                    'currency' => strtoupper((string) $lockedOrder->currency),
                    'message' => $verification['message'],
                ];
            }

            if (in_array($state, ['declined', 'cancelled'], true)) {
                $idempotencyKey = "verify:aba_payway:{$targetTranId}:{$state}";
                if (! PaymentTransaction::where('idempotency_key', $idempotencyKey)->exists()) {
                    PaymentTransaction::create([
                        'payment_id' => $lockedPayment->id,
                        'order_id' => $lockedOrder->id,
                        'provider' => 'aba_payway',
                        'transaction_type' => 'callback',
                        'idempotency_key' => $idempotencyKey,
                        'amount' => $lockedOrder->grand_total,
                        'currency' => $lockedOrder->currency,
                        'status' => 'failed',
                        'payload_metadata' => $this->sanitizePayload($verification),
                        'failure_reason' => $verification['message'],
                        'verified_at' => now(),
                    ]);
                }

                $lockedPayment->update(['status' => 'failed']);
                $lockedOrder->update(['payment_status' => 'failed']);

                return [
                    'order_number' => $lockedOrder->order_number,
                    'tran_id' => $targetTranId,
                    'state' => $state,
                    'payment_status' => 'failed',
                    'apv' => $verification['apv'],
                    'amount' => MoneyCalculator::normalize($lockedOrder->grand_total),
                    'currency' => strtoupper((string) $lockedOrder->currency),
                    'message' => $verification['message'],
                ];
            }

            if ($lockedPayment->status === 'unpaid') {
                $lockedPayment->update(['status' => 'pending']);
                $lockedOrder->update(['payment_status' => 'pending']);
            }

            return [
                'order_number' => $lockedOrder->order_number,
                'tran_id' => $targetTranId,
                'state' => 'pending',
                'payment_status' => $lockedOrder->payment_status,
                'apv' => $verification['apv'],
                'amount' => MoneyCalculator::normalize($lockedOrder->grand_total),
                'currency' => strtoupper((string) $lockedOrder->currency),
                'message' => $verification['message'],
            ];
        });
    }

    /**
     * Processes a verified provider webhook callback idempotently.
     */
    public function processWebhookCallback(string $providerKey, array $payload, array $headers = []): PaymentTransaction
    {
        if ($providerKey === 'aba_payway') {
            return $this->processAbaPayWayCallback($payload, $headers);
        }

        $gateway = $this->resolveGateway($providerKey);
        $verified = $gateway->handleCallback($payload, $headers);

        return DB::transaction(function () use ($gateway, $verified, $payload) {
            // Check idempotency key first
            $existingTx = PaymentTransaction::where('idempotency_key', $verified['idempotency_key'])
                ->orWhere(function ($q) use ($verified) {
                    if (! empty($verified['provider_transaction_id'])) {
                        $q->where('provider_transaction_id', $verified['provider_transaction_id']);
                    }
                })
                ->lockForUpdate()
                ->first();

            if ($existingTx) {
                return $existingTx;
            }

            $order = Order::where('order_number', $verified['order_number'])
                ->lockForUpdate()
                ->first();

            if (! $order) {
                throw new DomainException("Order {$verified['order_number']} not found for payment callback.");
            }

            if ($order->order_status === 'cancelled') {
                throw new DomainException("Cannot accept payment callback for cancelled order {$order->order_number}.");
            }

            if (strtoupper($verified['currency']) !== strtoupper($order->currency)) {
                throw new DomainException("Currency mismatch: expected {$order->currency}, received {$verified['currency']}.");
            }

            if (MoneyCalculator::compare($verified['amount'], $order->grand_total) !== 0) {
                throw new DomainException(
                    "Payment amount mismatch for order {$order->order_number}: expected {$order->grand_total}, received {$verified['amount']}."
                );
            }

            $payment = Payment::where('order_id', $order->id)
                ->latest('id')
                ->lockForUpdate()
                ->firstOrFail();

            $isSuccess = $verified['status'] === 'paid';

            $tx = PaymentTransaction::create([
                'payment_id' => $payment->id,
                'order_id' => $order->id,
                'provider' => $gateway->providerName(),
                'transaction_type' => 'callback',
                'provider_transaction_id' => $verified['provider_transaction_id'],
                'idempotency_key' => $verified['idempotency_key'],
                'amount' => $verified['amount'],
                'currency' => $verified['currency'],
                'status' => $isSuccess ? 'succeeded' : 'failed',
                'payload_metadata' => $this->sanitizePayload($payload),
                'failure_reason' => $verified['failure_reason'],
                'verified_at' => now(),
            ]);

            if ($isSuccess) {
                $payment->update([
                    'status' => 'paid',
                    'provider_reference' => $verified['provider_transaction_id'],
                    'paid_at' => now(),
                    'verified_at' => now(),
                ]);

                $order->update(['payment_status' => 'paid']);

                SendOrderNotificationJob::dispatch($order->id, 'payment_paid')->afterCommit();
            } else {
                if ($payment->status !== 'paid') {
                    $payment->update(['status' => 'failed']);
                    $order->update(['payment_status' => 'failed']);
                }
            }

            return $tx;
        });
    }

    /**
     * Manual payment verification by authorized staff (for Bank Transfer, COD cash collection, or manual confirmation).
     */
    public function verifyPaymentManually(
        Payment $payment,
        User $staff,
        string $status,
        ?string $providerReference = null,
        ?string $notes = null
    ): Payment {
        return DB::transaction(function () use ($payment, $staff, $status, $providerReference, $notes) {
            $lockedPayment = Payment::where('id', $payment->id)->lockForUpdate()->firstOrFail();
            $order = Order::where('id', $lockedPayment->order_id)->lockForUpdate()->firstOrFail();

            $oldStatus = $lockedPayment->status;

            $lockedPayment->update([
                'status' => $status,
                'provider_reference' => $providerReference ?? $lockedPayment->provider_reference,
                'paid_at' => $status === 'paid' ? ($lockedPayment->paid_at ?? now()) : $lockedPayment->paid_at,
                'verified_by' => $staff->id,
                'verified_at' => now(),
                'notes' => $notes ?? $lockedPayment->notes,
            ]);

            $order->update(['payment_status' => $status]);

            $txId = $providerReference ?: ('MANUAL-'.$lockedPayment->id.'-'.now()->timestamp);
            PaymentTransaction::create([
                'payment_id' => $lockedPayment->id,
                'order_id' => $order->id,
                'provider' => $lockedPayment->provider,
                'transaction_type' => 'manual_verify',
                'provider_transaction_id' => $txId,
                'idempotency_key' => 'manual:'.$txId.':'.Str::random(6),
                'amount' => $lockedPayment->amount,
                'currency' => $lockedPayment->currency,
                'status' => $status === 'paid' ? 'succeeded' : ($status === 'failed' ? 'failed' : 'pending'),
                'payload_metadata' => ['notes' => $notes, 'verified_by' => $staff->id],
                'failure_reason' => $status === 'failed' ? ($notes ?? 'Rejected during manual verification') : null,
                'verified_at' => now(),
            ]);

            AuditLogger::log(
                'payment.verified',
                "Verified payment #{$lockedPayment->id} for order {$order->order_number} as {$status}",
                $lockedPayment,
                ['status' => $oldStatus],
                ['status' => $status, 'provider_reference' => $providerReference, 'notes' => $notes],
                $staff
            );

            if ($status === 'paid') {
                SendOrderNotificationJob::dispatch($order->id, 'payment_paid')->afterCommit();
            }

            return $lockedPayment->fresh(['order', 'transactions', 'verifier']);
        });
    }

    /**
     * Stores a customer payment proof upload on the private disk (never publicly accessible).
     */
    public function uploadPaymentProof(Order $order, UploadedFile $file, ?string $reference = null): Payment
    {
        $payment = $order->latestPayment()->firstOrFail();

        if ($payment->status === 'paid') {
            throw new DomainException('This order payment has already been verified as paid.');
        }

        $safeExtension = strtolower($file->getClientOriginalExtension() ?: 'jpg');
        $safeFilename = 'proof_'.$order->order_number.'_'.Str::uuid().'.'.$safeExtension;
        $path = $file->storeAs('payment-proofs', $safeFilename, 'private');

        $payment->update([
            'proof_file_path' => $path,
            'provider_reference' => $reference ?? $payment->provider_reference,
            'status' => 'pending',
        ]);

        $order->update(['payment_status' => 'pending']);

        return $payment->fresh();
    }

    private function processAbaPayWayCallback(array $payload, array $headers = []): PaymentTransaction
    {
        $gateway = new AbaPayWayGateway;
        $verifiedCallback = $gateway->handleCallback($payload, $headers);
        $tranId = $verifiedCallback['tran_id'];

        $payment = Payment::where('payment_method', 'aba_payway')
            ->where('provider_reference', $tranId)
            ->latest('id')
            ->first();

        $order = $payment?->order
            ?? Order::where('order_number', $verifiedCallback['return_params'] ?: $tranId)->first();

        if (! $order) {
            throw new DomainException("Order not found for ABA PayWay callback transaction {$tranId}.");
        }

        $result = $this->verifyPayWayOrderStatus($order, $tranId);

        $idempotencyKey = "verify:aba_payway:{$tranId}:".($result['state'] === 'approved' ? 'approved' : $result['state']);
        $tx = PaymentTransaction::where('order_id', $order->id)
            ->where(function ($q) use ($idempotencyKey, $verifiedCallback) {
                $q->where('idempotency_key', $idempotencyKey);
                if (! empty($verifiedCallback['apv'])) {
                    $q->orWhere('provider_transaction_id', $verifiedCallback['apv']);
                }
            })
            ->latest('id')
            ->first();

        if ($tx) {
            return $tx;
        }

        $payment = Payment::where('order_id', $order->id)->latest('id')->firstOrFail();

        return PaymentTransaction::create([
            'payment_id' => $payment->id,
            'order_id' => $order->id,
            'provider' => 'aba_payway',
            'transaction_type' => 'callback',
            'provider_transaction_id' => $verifiedCallback['apv'],
            'idempotency_key' => 'callback:aba_payway:'.$tranId.':'.$result['state'],
            'amount' => $order->grand_total,
            'currency' => $order->currency,
            'status' => $result['state'] === 'approved' ? 'succeeded' : 'pending',
            'payload_metadata' => $this->sanitizePayload($payload),
            'verified_at' => now(),
        ]);
    }

    private function sanitizePayload(array $payload): array
    {
        $redactedKeys = [
            'secret',
            'api_key',
            'payway_api_key',
            'merchant_id',
            'payway_merchant_id',
            'private_key',
            'card_number',
            'cvv',
        ];
        $clean = [];
        foreach ($payload as $key => $value) {
            if (in_array(strtolower((string) $key), $redactedKeys, true)) {
                $clean[$key] = '[REDACTED]';
            } elseif (is_array($value)) {
                $clean[$key] = $this->sanitizePayload($value);
            } else {
                $clean[$key] = $value;
            }
        }

        return $clean;
    }
}

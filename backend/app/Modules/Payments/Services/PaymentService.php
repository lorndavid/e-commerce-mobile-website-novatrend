<?php

namespace App\Modules\Payments\Services;

use App\Models\User;
use App\Modules\Notifications\Jobs\SendOrderNotificationJob;
use App\Modules\Orders\Models\Order;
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
            'aba_payway' => new AbaPayWayGateway(),
            'bakong_khqr' => new BakongKhqrGateway(),
            'bank_transfer' => new ManualBankTransferGateway(),
            'cod' => new CashOnDeliveryGateway(),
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
        $payment->update(['payment_instructions' => $instructions]);

        PaymentTransaction::create([
            'payment_id' => $payment->id,
            'order_id' => $order->id,
            'provider' => $gateway->providerName(),
            'transaction_type' => 'charge',
            'idempotency_key' => 'init:' . $order->order_number . ':' . $payment->id,
            'amount' => $order->grand_total,
            'currency' => $order->currency,
            'status' => 'initiated',
            'payload_metadata' => ['instructions' => $instructions],
        ]);

        return $payment;
    }

    /**
     * Processes a verified provider webhook callback idempotently.
     */
    public function processWebhookCallback(string $providerKey, array $payload, array $headers = []): PaymentTransaction
    {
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

            $txId = $providerReference ?: ('MANUAL-' . $lockedPayment->id . '-' . now()->timestamp);
            PaymentTransaction::create([
                'payment_id' => $lockedPayment->id,
                'order_id' => $order->id,
                'provider' => $lockedPayment->provider,
                'transaction_type' => 'manual_verify',
                'provider_transaction_id' => $txId,
                'idempotency_key' => 'manual:' . $txId . ':' . Str::random(6),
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
        $safeFilename = 'proof_' . $order->order_number . '_' . Str::uuid() . '.' . $safeExtension;
        $path = $file->storeAs('payment-proofs', $safeFilename, 'private');

        $payment->update([
            'proof_file_path' => $path,
            'provider_reference' => $reference ?? $payment->provider_reference,
            'status' => 'pending',
        ]);

        $order->update(['payment_status' => 'pending']);

        return $payment->fresh();
    }

    private function sanitizePayload(array $payload): array
    {
        $redactedKeys = ['secret', 'api_key', 'private_key', 'card_number', 'cvv'];
        $clean = [];
        foreach ($payload as $key => $value) {
            if (in_array(strtolower((string) $key), $redactedKeys, true)) {
                $clean[$key] = '[REDACTED]';
            } else {
                $clean[$key] = $value;
            }
        }

        return $clean;
    }
}

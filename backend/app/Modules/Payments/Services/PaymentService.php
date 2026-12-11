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
use App\Modules\Shopping\Services\CartService;
use App\Support\Money\MoneyCalculator;
use DomainException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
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

    public function initializeOrderPayment(Order $order, ?int $sourceCartId = null): Payment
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
        if ($sourceCartId !== null && $sourceCartId > 0) {
            $persistedInstructions['source_cart_id'] = $sourceCartId;
        }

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

            $existingInstructions = is_array($payment->payment_instructions) ? $payment->payment_instructions : [];
            if (isset($existingInstructions['source_cart_id'])) {
                $persistedInstructions['source_cart_id'] = $existingInstructions['source_cart_id'];
            }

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
     * Generates a native mobile ABA PayWay KHQR & ABA Mobile deeplink payload
     * (payment_option=abapay_khqr_deeplink) with Base64 return_deeplink and lifetime.
     */
    public function createMobilePayWayKhqr(
        Order $order,
        int $lifetimeMinutes = 15,
        ?string $appScheme = null
    ): array {
        if ($order->payment_method !== 'aba_payway') {
            throw new DomainException('This order is not configured for ABA PayWay checkout.');
        }

        if ($order->order_status === 'cancelled') {
            throw new DomainException('Cannot initiate payment for a cancelled order.');
        }

        if ($order->payment_status === 'paid') {
            throw new DomainException('This order has already been paid.');
        }

        $gateway = new AbaPayWayGateway;
        $targetTranId = null;

        DB::transaction(function () use ($order, $gateway, &$targetTranId) {
            $lockedOrder = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();
            $payment = Payment::where('order_id', $lockedOrder->id)->latest('id')->lockForUpdate()->first();

            if (! $payment) {
                $payment = $this->initializeOrderPayment($lockedOrder);
            }

            if ($payment->status === 'paid' || $lockedOrder->payment_status === 'paid') {
                throw new DomainException('This order has already been paid.');
            }

            // Always assign a fresh unique tran_id if a prior mobile QR attempt was already dispatched
            $priorMode = is_array($payment->payment_instructions)
                ? ($payment->payment_instructions['checkout_mode'] ?? null)
                : null;
            if (! $payment->provider_reference || $payment->status === 'failed' || $priorMode === 'mobile_khqr_deeplink') {
                $targetTranId = $gateway->generateUniqueTranId();
            } else {
                $targetTranId = $payment->provider_reference;
            }
        });

        $order->loadMissing('items');
        $scheme = ($appScheme !== null && trim($appScheme) !== '')
            ? trim($appScheme)
            : 'novatrend://payway-callback';

        $session = $gateway->createMobileKhqrDeeplink(
            $order,
            (string) $targetTranId,
            $lifetimeMinutes,
            $scheme
        );

        DB::transaction(function () use ($order, $gateway, $session) {
            $payment = Payment::where('order_id', $order->id)->latest('id')->lockForUpdate()->firstOrFail();
            if ($payment->status === 'paid') {
                return;
            }

            $existingInstructions = is_array($payment->payment_instructions) ? $payment->payment_instructions : [];
            $persistedMeta = [
                'provider' => $session['provider'],
                'checkout_mode' => $session['checkout_mode'],
                'payment_option' => $session['payment_option'],
                'tran_id' => $session['tran_id'],
                'merchant_name' => $session['merchant_name'],
                'lifetime_minutes' => $session['lifetime_minutes'],
                'expires_at' => $session['expires_at'],
            ];
            if (isset($existingInstructions['source_cart_id'])) {
                $persistedMeta['source_cart_id'] = $existingInstructions['source_cart_id'];
            }

            $payment->update([
                'provider_reference' => $session['tran_id'],
                'status' => 'pending',
                'payment_instructions' => $persistedMeta,
            ]);

            if ($order->payment_status === 'unpaid') {
                $order->update(['payment_status' => 'pending']);
            }

            $attemptKey = 'mobile-khqr:'.$order->order_number.':'.$session['tran_id'];
            if (! PaymentTransaction::where('idempotency_key', $attemptKey)->exists()) {
                PaymentTransaction::create([
                    'payment_id' => $payment->id,
                    'order_id' => $order->id,
                    'provider' => $gateway->providerName(),
                    'transaction_type' => 'charge',
                    'idempotency_key' => $attemptKey,
                    'amount' => $order->grand_total,
                    'currency' => $order->currency,
                    'status' => 'pending',
                    'payload_metadata' => $this->sanitizePayload($persistedMeta),
                ]);
            }
        });

        return $session;
    }

    /**
     * Calls ABA PayWay Check Transaction API server-side and updates payment/order state idempotently.
     */
    public function verifyPayWayOrderStatus(Order $order, ?string $requestedTranId = null, ?User $actor = null, ?string $guestCartToken = null): array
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
            app(CartService::class)->clearForOrder($order, $payment, $guestCartToken);
            $savedApv = is_array($payment->payment_instructions)
                ? ($payment->payment_instructions['apv'] ?? null)
                : null;
            $savedRefunded = is_array($payment->payment_instructions)
                ? ($payment->payment_instructions['total_refunded'] ?? '0.00')
                : '0.00';

            return [
                'order_number' => $order->order_number,
                'tran_id' => $targetTranId,
                'state' => 'approved',
                'payment_status' => 'paid',
                'apv' => $savedApv,
                'amount' => MoneyCalculator::normalize($order->grand_total),
                'refund_amount' => MoneyCalculator::normalize((string) $savedRefunded),
                'currency' => strtoupper((string) $order->currency),
                'message' => 'Payment already verified and marked as paid.',
            ];
        }

        $isOlderThanSevenDays = $payment->created_at !== null && $payment->created_at->lt(now()->subDays(7));
        $gateway = new AbaPayWayGateway;
        $verification = $gateway->checkTransaction($targetTranId);

        if (($verification['not_found'] ?? false) === true && $isOlderThanSevenDays) {
            $verification['message'] = 'This transaction is older than 7 days. ABA check-transaction-2 only covers transactions created within 7 days — use Transaction Detail (transaction-detail) instead.';
        }

        return DB::transaction(function () use ($order, $targetTranId, $verification, $actor, $guestCartToken) {
            $lockedOrder = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();
            $lockedPayment = Payment::where('order_id', $lockedOrder->id)
                ->latest('id')
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedPayment->status === 'paid' && $lockedOrder->payment_status === 'paid') {
                app(CartService::class)->clearForOrder($lockedOrder, $lockedPayment, $guestCartToken);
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

                $expectedCurrency = strtoupper((string) $lockedOrder->currency);
                $originalCurrency = ! empty($verification['original_currency'])
                    ? strtoupper((string) $verification['original_currency'])
                    : null;
                $payerCurrency = ! empty($verification['currency'])
                    ? strtoupper((string) $verification['currency'])
                    : null;

                // ABA PayWay always reports `total_amount` in the original invoice currency, while
                // `payment_currency` / `payment_amount` reflect the customer's debited account
                // (e.g., paying a USD KHQR from a KHR ABA Mobile account). Reject invalid invoice
                // currency mismatches while allowing official USD <-> KHR payer auto-conversion.
                if ($originalCurrency !== null && $originalCurrency !== $expectedCurrency) {
                    throw new DomainException(
                        "Currency mismatch for order {$lockedOrder->order_number}: expected {$expectedCurrency}, received {$originalCurrency}."
                    );
                }

                $isSupportedCrossCurrency = in_array($expectedCurrency, ['USD', 'KHR'], true)
                    && $payerCurrency !== null
                    && in_array($payerCurrency, ['USD', 'KHR'], true);

                if ($payerCurrency !== null && $payerCurrency !== $expectedCurrency && ! $isSupportedCrossCurrency) {
                    throw new DomainException(
                        "Currency mismatch for order {$lockedOrder->order_number}: expected {$expectedCurrency}, received {$payerCurrency}."
                    );
                }

                if (! $this->matchesExpectedPayWayAmount($lockedOrder, $verification, $expectedCurrency, $payerCurrency)) {
                    $receivedAmt = $verification['payment_amount'] ?? $verification['amount'] ?? 'null';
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
                        'payer_payment_amount' => $verification['payment_amount'] ?? $normalizedTotal,
                        'payer_payment_currency' => $payerCurrency ?? $expectedCurrency,
                        'transaction_date' => $verification['transaction_date'] ?? null,
                        'verified_via' => $actor ? 'admin_payway_sync' : 'aba_payway_api',
                    ]),
                ]);

                $lockedOrder->update(['payment_status' => 'paid']);

                app(CartService::class)->clearForOrder($lockedOrder, $lockedPayment, $guestCartToken);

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
                    'original_amount' => $verification['original_amount'] ?? $normalizedTotal,
                    'refund_amount' => $verification['refund_amount'] ?? '0.00',
                    'discount_amount' => $verification['discount_amount'] ?? '0.00',
                    'payment_amount' => $verification['payment_amount'] ?? $normalizedTotal,
                    'transaction_date' => $verification['transaction_date'] ?? null,
                    'currency' => strtoupper((string) $lockedOrder->currency),
                    'message' => $verification['message'],
                ];
            }

            if ($state === 'refunded') {
                $refundedTotal = MoneyCalculator::normalize((string) ($verification['refund_amount'] ?? $lockedOrder->grand_total));
                $isFullRefund = MoneyCalculator::compare($refundedTotal, $lockedOrder->grand_total) >= 0;
                $newLocalStatus = $isFullRefund ? 'refunded' : 'partially_refunded';

                $existingInstructions = is_array($lockedPayment->payment_instructions)
                    ? $lockedPayment->payment_instructions
                    : [];

                $lockedPayment->update([
                    'status' => $newLocalStatus,
                    'payment_instructions' => array_merge($existingInstructions, [
                        'total_refunded' => $refundedTotal,
                        'apv' => $verification['apv'] ?? ($existingInstructions['apv'] ?? null),
                    ]),
                ]);
                $lockedOrder->update(['payment_status' => $newLocalStatus]);

                return [
                    'order_number' => $lockedOrder->order_number,
                    'tran_id' => $targetTranId,
                    'state' => 'refunded',
                    'payment_status' => $newLocalStatus,
                    'apv' => $verification['apv'],
                    'amount' => MoneyCalculator::normalize($lockedOrder->grand_total),
                    'refund_amount' => $refundedTotal,
                    'transaction_date' => $verification['transaction_date'] ?? null,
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
                'state' => $state === 'pre_auth' ? 'pre_auth' : 'pending',
                'payment_status' => $lockedOrder->payment_status,
                'apv' => $verification['apv'],
                'amount' => MoneyCalculator::normalize($lockedOrder->grand_total),
                'refund_amount' => $verification['refund_amount'] ?? '0.00',
                'transaction_date' => $verification['transaction_date'] ?? null,
                'currency' => strtoupper((string) $lockedOrder->currency),
                'message' => $verification['message'],
            ];
        });
    }

    /**
     * Retrieves past ABA PayWay transaction details & operation history via transaction-detail API.
     * NOTE: Strictly NOT for real-time checkout polling (hard ABA limit: 10 requests/minute).
     */
    public function getPayWayTransactionDetail(Order $order, ?string $requestedTranId = null): array
    {
        if ($order->payment_method !== 'aba_payway') {
            throw new DomainException('Order payment method is not ABA PayWay.');
        }

        $payment = Payment::where('order_id', $order->id)->latest('id')->firstOrFail();
        $targetTranId = $this->resolveVerifiedOrderTranId($order, $payment, $requestedTranId);

        $cacheKey = 'payway:tx_detail:'.$targetTranId;
        $detail = Cache::get($cacheKey);
        if (! is_array($detail)) {
            $gateway = new AbaPayWayGateway;
            $detail = $gateway->getTransactionDetails($targetTranId);
            Cache::put($cacheKey, $detail, now()->addSeconds(15));
        }

        return array_merge($detail, [
            'order_number' => $order->order_number,
            'order_status' => $order->order_status,
            'local_payment_status' => $payment->status,
            'local_amount' => MoneyCalculator::normalize($order->grand_total),
            'local_currency' => strtoupper((string) $order->currency),
            'rate_limit_note' => 'ABA PayWay transaction-detail is limited to 10 requests/minute and is for past transaction inspection only.',
        ]);
    }

    /**
     * Closes an open/unpaid ABA PayWay transaction via close-transaction API so late scans are rejected.
     */
    public function closePayWayTransaction(Order $order, ?string $requestedTranId = null, ?User $actor = null): array
    {
        if ($order->payment_method !== 'aba_payway') {
            throw new DomainException('Order payment method is not ABA PayWay.');
        }

        $payment = Payment::where('order_id', $order->id)->latest('id')->firstOrFail();
        if (in_array($payment->status, ['paid', 'refunded', 'partially_refunded'], true) || in_array($order->payment_status, ['paid', 'refunded', 'partially_refunded'], true)) {
            throw new DomainException('Cannot close a transaction that has already been paid. Use Refund API instead.');
        }

        $targetTranId = $this->resolveVerifiedOrderTranId($order, $payment, $requestedTranId);
        $gateway = new AbaPayWayGateway;
        $closed = $gateway->closeTransaction($targetTranId);

        return DB::transaction(function () use ($order, $targetTranId, $closed, $actor) {
            $lockedOrder = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();
            $lockedPayment = Payment::where('order_id', $lockedOrder->id)->latest('id')->lockForUpdate()->firstOrFail();

            if ($lockedPayment->status === 'paid' || $lockedOrder->payment_status === 'paid') {
                throw new DomainException('Payment completed concurrently and cannot be closed.');
            }

            $oldStatus = $lockedPayment->status;
            $existingInstructions = is_array($lockedPayment->payment_instructions)
                ? $lockedPayment->payment_instructions
                : [];

            $lockedPayment->update([
                'status' => 'failed',
                'payment_instructions' => array_merge($existingInstructions, [
                    'closed_tran_id' => $targetTranId,
                    'closed_at' => now('UTC')->toIso8601String(),
                    'closed_by' => $actor ? 'staff' : 'customer',
                ]),
            ]);

            $lockedOrder->update(['payment_status' => 'failed']);

            $idempotencyKey = "close:aba_payway:{$targetTranId}";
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
                    'payload_metadata' => $this->sanitizePayload($closed),
                    'failure_reason' => 'Transaction closed before payment completion.',
                    'verified_at' => now(),
                ]);
            }

            OrderStatusHistory::create([
                'order_id' => $lockedOrder->id,
                'from_status' => $lockedOrder->order_status,
                'to_status' => $lockedOrder->order_status,
                'comment' => "ABA PayWay transaction {$targetTranId} closed before completion.",
                'changed_by' => $actor?->id,
            ]);

            AuditLogger::log(
                'payment.payway_closed',
                "Closed open ABA PayWay transaction {$targetTranId} for order {$lockedOrder->order_number}",
                $lockedPayment,
                ['status' => $oldStatus],
                ['status' => 'failed', 'tran_id' => $targetTranId, 'code' => $closed['code']],
                $actor
            );

            return [
                'order_number' => $lockedOrder->order_number,
                'tran_id' => $targetTranId,
                'closed' => true,
                'already_missing' => (bool) ($closed['already_missing'] ?? false),
                'state' => 'cancelled',
                'payment_status' => 'failed',
                'message' => $closed['message'],
            ];
        });
    }

    /**
     * Issues a full or partial refund through ABA PayWay's RSA-encrypted Refund API (within 30 days).
     */
    public function refundPayWayPayment(
        Payment $payment,
        string $refundAmount,
        User $actor,
        ?string $reason = null
    ): array {
        if ($payment->payment_method !== 'aba_payway') {
            throw new DomainException('ABA PayWay refund is only supported for ABA PayWay payments.');
        }

        if (! in_array($payment->status, ['paid', 'partially_refunded'], true)) {
            throw new DomainException('Only completed (paid or partially refunded) ABA PayWay transactions are eligible for refund.');
        }

        $paidAnchor = $payment->paid_at ?? $payment->created_at;
        if ($paidAnchor !== null && $paidAnchor->lt(now()->subDays(30))) {
            throw new DomainException('ABA PayWay refunds must be requested within 30 days of the payment date.');
        }

        $existingInstructions = is_array($payment->payment_instructions) ? $payment->payment_instructions : [];
        $alreadyRefunded = MoneyCalculator::normalize((string) ($existingInstructions['total_refunded'] ?? '0.00'));
        $originalTotal = MoneyCalculator::normalize((string) $payment->amount);
        $remainingRefundable = MoneyCalculator::sub($originalTotal, $alreadyRefunded);
        $requested = MoneyCalculator::normalize($refundAmount);

        if (MoneyCalculator::compare($requested, '0.00') <= 0) {
            throw new DomainException('Refund amount must be greater than 0.00.');
        }

        if (MoneyCalculator::compare($requested, $remainingRefundable) > 0) {
            throw new DomainException(
                "Refund amount ({$requested}) exceeds remaining refundable balance ({$remainingRefundable} {$payment->currency})."
            );
        }

        $tranId = trim((string) ($payment->provider_reference ?? ''));
        if ($tranId === '') {
            throw new DomainException('Payment is missing an ABA PayWay tran_id reference.');
        }

        $gateway = new AbaPayWayGateway;
        $refundResult = $gateway->refundTransaction($tranId, $requested);

        return DB::transaction(function () use ($payment, $tranId, $requested, $alreadyRefunded, $originalTotal, $refundResult, $actor, $reason) {
            $lockedPayment = Payment::where('id', $payment->id)->lockForUpdate()->firstOrFail();
            $lockedOrder = Order::where('id', $lockedPayment->order_id)->lockForUpdate()->firstOrFail();

            $oldStatus = $lockedPayment->status;
            $reportedTotal = $refundResult['total_refunded'] ?? MoneyCalculator::add($alreadyRefunded, $requested);
            $newTotalRefunded = MoneyCalculator::normalize((string) $reportedTotal);
            $isFullRefund = MoneyCalculator::compare($newTotalRefunded, $originalTotal) >= 0;
            $newStatus = $isFullRefund ? 'refunded' : 'partially_refunded';

            $instructions = is_array($lockedPayment->payment_instructions) ? $lockedPayment->payment_instructions : [];
            $lockedPayment->update([
                'status' => $newStatus,
                'payment_instructions' => array_merge($instructions, [
                    'total_refunded' => $newTotalRefunded,
                    'last_refund_amount' => $requested,
                    'last_refund_at' => now('UTC')->toIso8601String(),
                    'last_refund_reason' => $reason,
                ]),
                'notes' => $reason ? trim(($lockedPayment->notes ? $lockedPayment->notes."\n" : '')."Refund {$requested}: {$reason}") : $lockedPayment->notes,
            ]);

            $lockedOrder->update(['payment_status' => $newStatus]);

            PaymentTransaction::create([
                'payment_id' => $lockedPayment->id,
                'order_id' => $lockedOrder->id,
                'provider' => 'aba_payway',
                'transaction_type' => 'refund',
                'idempotency_key' => 'refund:aba_payway:'.$tranId.':'.now('UTC')->format('YmdHis').':'.Str::random(4),
                'amount' => $requested,
                'currency' => $lockedPayment->currency,
                'status' => 'refunded',
                'payload_metadata' => $this->sanitizePayload(array_merge($refundResult, ['reason' => $reason])),
                'verified_at' => now(),
            ]);

            $reasonSuffix = $reason ? " — {$reason}" : '';
            OrderStatusHistory::create([
                'order_id' => $lockedOrder->id,
                'from_status' => $lockedOrder->order_status,
                'to_status' => $lockedOrder->order_status,
                'comment' => "ABA PayWay refund issued ({$requested} {$lockedPayment->currency}; total refunded: {$newTotalRefunded}{$reasonSuffix}).",
                'changed_by' => $actor->id,
            ]);

            AuditLogger::log(
                'payment.payway_refunded',
                "Refunded {$requested} {$lockedPayment->currency} for order {$lockedOrder->order_number} via ABA PayWay",
                $lockedPayment,
                ['status' => $oldStatus, 'total_refunded' => $alreadyRefunded],
                ['status' => $newStatus, 'refund_amount' => $requested, 'total_refunded' => $newTotalRefunded, 'tran_id' => $tranId],
                $actor
            );

            Cache::forget('payway:tx_detail:'.$tranId);

            return [
                'order_number' => $lockedOrder->order_number,
                'tran_id' => $tranId,
                'refund_amount' => $requested,
                'total_refunded' => $newTotalRefunded,
                'grand_total' => $refundResult['grand_total'] ?? $originalTotal,
                'currency' => strtoupper((string) $lockedPayment->currency),
                'payment_status' => $newStatus,
                'transaction_status' => $refundResult['transaction_status'],
                'message' => $refundResult['message'],
                'payment' => $lockedPayment->fresh(['order', 'transactions', 'verifier']),
            ];
        });
    }

    /**
     * Fetches paginated ABA PayWay outlet transactions via transaction-list-2 (max 3-day range, 50 req/min).
     */
    public function listPayWayTransactions(array $filters = []): array
    {
        $gateway = new AbaPayWayGateway;

        return $gateway->getTransactionList($filters);
    }

    /**
     * Returns the cached official ABA Bank USD->KHR exchange rate with graceful fallback
     * to the configured store default rate when credentials are unconfigured or unreachable.
     */
    public function getAbaExchangeRate(bool $forceRefresh = false): array
    {
        $cacheKey = 'payway:exchange_rate:v1';
        if (! $forceRefresh) {
            $cached = Cache::get($cacheKey);
            if (is_array($cached)) {
                return $cached;
            }
        }

        $fallbackRate = number_format(
            (float) config('novatrend.default_usd_to_khr_rate', 4100.0),
            4,
            '.',
            ''
        );

        try {
            $gateway = new AbaPayWayGateway;
            $live = $gateway->getExchangeRate();
            $payload = [
                'source' => $live['usd_to_khr_rate'] !== null ? 'aba_payway' : 'fallback_configured',
                'base_currency' => 'USD',
                'quote_currency' => 'KHR',
                'usd_to_khr_rate' => $live['usd_to_khr_rate'] ?? $fallbackRate,
                'buy_rate' => $live['buy_rate'],
                'sell_rate' => $live['sell_rate'],
                'rates' => $live['rates'],
                'fetched_at' => $live['fetched_at'],
                'cached_ttl_seconds' => 600,
            ];
            Cache::put($cacheKey, $payload, now()->addMinutes(10));

            return $payload;
        } catch (\Throwable $e) {
            return [
                'source' => 'fallback_configured',
                'base_currency' => 'USD',
                'quote_currency' => 'KHR',
                'usd_to_khr_rate' => $fallbackRate,
                'buy_rate' => null,
                'sell_rate' => null,
                'rates' => [],
                'fetched_at' => now('UTC')->toIso8601String(),
                'cached_ttl_seconds' => 0,
                'fallback_reason' => 'Using configured store rate while ABA Bank exchange-rate API is unavailable.',
            ];
        }
    }

    private function resolveVerifiedOrderTranId(Order $order, Payment $payment, ?string $requestedTranId): string
    {
        $targetTranId = trim((string) ($requestedTranId ?: $payment->provider_reference ?: $order->order_number));

        if ($requestedTranId && $payment->provider_reference && trim($requestedTranId) !== $payment->provider_reference) {
            $cleanRequested = trim($requestedTranId);
            $knownForOrder = PaymentTransaction::where('order_id', $order->id)
                ->where(function ($q) use ($cleanRequested) {
                    $q->where('provider_transaction_id', $cleanRequested)
                        ->orWhere('idempotency_key', 'like', "%:{$cleanRequested}%");
                })
                ->exists();

            if (! $knownForOrder) {
                throw new DomainException('Transaction reference does not match this order.');
            }
        }

        return $targetTranId;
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

                app(CartService::class)->clearForOrder($order, $payment);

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
                app(CartService::class)->clearForOrder($order, $lockedPayment);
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
            'merchant_auth',
            'rsa_public_key',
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

    /**
     * Strictly validates ABA PayWay check-transaction-2 amounts against the authoritative order total.
     *
     * Because NovaTrend sends `amount = grand_total - shipping_fee` and `shipping = shipping_fee`
     * on Purchase API calls (ABA charges `amount + shipping`), ABA PayWay's check-transaction-2
     * returns `total_amount` = net amount before shipping while `payment_amount` = full debited
     * total including shipping in `payment_currency`.
     */
    private function matchesExpectedPayWayAmount(
        Order $order,
        array $verification,
        string $expectedCurrency,
        ?string $payerCurrency
    ): bool {
        $grandTotal = MoneyCalculator::normalize((string) $order->grand_total);
        $shippingFee = MoneyCalculator::normalize((string) $order->shipping_fee);
        $hasSeparateShipping = MoneyCalculator::compare($shippingFee, '0.00') > 0
            && MoneyCalculator::compare($grandTotal, $shippingFee) > 0;
        $netAmount = $hasSeparateShipping
            ? MoneyCalculator::sub($grandTotal, $shippingFee)
            : $grandTotal;

        $totalAmt = $verification['amount'] ?? null;
        $paymentAmt = $verification['payment_amount'] ?? null;

        if ($totalAmt === null) {
            return false;
        }

        $totalMatchesGrand = MoneyCalculator::compare((string) $totalAmt, $grandTotal) === 0;
        $totalMatchesNet = $hasSeparateShipping
            && MoneyCalculator::compare((string) $totalAmt, $netAmount) === 0;

        $isSameCurrency = $payerCurrency === null || $payerCurrency === $expectedCurrency;

        if ($isSameCurrency) {
            if ($paymentAmt !== null) {
                $paidMatchesGrand = MoneyCalculator::compare((string) $paymentAmt, $grandTotal) === 0;

                return $paidMatchesGrand && ($totalMatchesGrand || $totalMatchesNet);
            }

            return $totalMatchesGrand;
        }

        // Cross-currency USD <-> KHR payer wallet settlement: `payment_amount` is in payerCurrency,
        // while `total_amount` is always reported in the original invoice currency.
        if ($paymentAmt !== null && MoneyCalculator::compare((string) $paymentAmt, '0.00') <= 0) {
            return false;
        }

        return $totalMatchesGrand || $totalMatchesNet;
    }
}

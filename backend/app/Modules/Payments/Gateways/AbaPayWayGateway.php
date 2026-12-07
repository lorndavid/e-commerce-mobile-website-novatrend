<?php

namespace App\Modules\Payments\Gateways;

use App\Modules\Orders\Models\Order;
use App\Modules\Payments\Contracts\PaymentGatewayInterface;
use App\Modules\Payments\Models\Payment;
use App\Support\Money\MoneyCalculator;
use Carbon\Carbon;
use DomainException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class AbaPayWayGateway implements PaymentGatewayInterface
{
    private const PLACEHOLDER_VALUES = [
        'your_payway_sandbox_merchant_id',
        'your_payway_sandbox_api_key',
        'novatrend_sandbox_merchant',
        'sandbox_aba_webhook_hmac_secret_change_me',
    ];

    public function providerName(): string
    {
        return 'aba_payway';
    }

    /**
     * Validates that server-side ABA PayWay credentials are present and not left as placeholders.
     */
    public function ensureConfigured(): array
    {
        $merchantId = trim((string) config('services.payway.merchant_id'));
        $apiKey = trim((string) config('services.payway.api_key'));
        $purchaseUrl = trim((string) config('services.payway.purchase_url'));
        $checkUrl = trim((string) config('services.payway.check_transaction_url'));

        if (
            $merchantId === ''
            || $apiKey === ''
            || in_array($merchantId, self::PLACEHOLDER_VALUES, true)
            || in_array($apiKey, self::PLACEHOLDER_VALUES, true)
        ) {
            throw new DomainException(
                'ABA PayWay merchant credentials (PAYWAY_MERCHANT_ID and PAYWAY_API_KEY) are not configured on the server. Configure sandbox credentials in backend/.env or contact ABA PayWay support.'
            );
        }

        if ($purchaseUrl === '' || $checkUrl === '') {
            throw new DomainException('ABA PayWay gateway endpoints are not configured.');
        }

        return [
            'merchant_id' => $merchantId,
            'api_key' => $apiKey,
            'purchase_url' => $purchaseUrl,
            'check_transaction_url' => $checkUrl,
            'transaction_detail_url' => trim((string) config(
                'services.payway.transaction_detail_url',
                'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/transaction-detail'
            )),
            'close_transaction_url' => trim((string) config(
                'services.payway.close_transaction_url',
                'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/close-transaction'
            )),
            'refund_url' => trim((string) config(
                'services.payway.refund_url',
                'https://checkout-sandbox.payway.com.kh/api/merchant-portal/merchant-access/online-transaction/refund'
            )),
            'transaction_list_url' => trim((string) config(
                'services.payway.transaction_list_url',
                'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/transaction-list-2'
            )),
            'exchange_rate_url' => trim((string) config(
                'services.payway.exchange_rate_url',
                'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/exchange-rate'
            )),
            'referer' => trim((string) config('services.payway.referer', '')),
        ];
    }

    public function generateUniqueTranId(): string
    {
        do {
            $candidate = 'NT'.now('UTC')->format('ymdHis').strtoupper(Str::random(4));
        } while (Payment::where('provider_reference', $candidate)->exists());

        return $candidate;
    }

    /**
     * Builds signed hosted Purchase form fields matching ABA PayWay's Purchase API v1 HMAC-SHA512 contract.
     */
    public function createPayment(Order $order, Payment $payment): array
    {
        $config = $this->ensureConfigured();
        $tranId = $payment->provider_reference ?: $this->generateUniqueTranId();
        $formFields = $this->buildSignedPurchaseFields($order, $config, $tranId, '');

        // Only append payment_gate=0 when merchant profile enables separate QR Payment API; never add to HMAC
        if ((bool) config('services.payway.enable_payment_gate', false)) {
            $formFields['payment_gate'] = '0';
        }

        return [
            'provider' => 'ABA PayWay',
            'checkout_mode' => 'hosted_plugin',
            'purchase_url' => $config['purchase_url'],
            'tran_id' => $tranId,
            'form_fields' => $formFields,
            'instructions' => 'Review your order summary and click "Open ABA PayWay Checkout" to authorize payment securely.',
        ];
    }

    /**
     * Calls ABA PayWay Purchase API server-to-server with payment_option=abapay_khqr_deeplink
     * for native mobile apps, returning official qrImage, qrString, and abapay_deeplink without
     * exposing merchant credentials or embedding web popups inside mobile screens.
     */
    public function createMobileKhqrDeeplink(
        Order $order,
        string $tranId,
        int $lifetimeMinutes = 15,
        string $appScheme = 'novatrend://payway-callback'
    ): array {
        $config = $this->ensureConfigured();
        $lifetimeClamped = max(3, min(60, $lifetimeMinutes));
        $cleanScheme = trim($appScheme) !== '' ? trim($appScheme) : 'novatrend://payway-callback';
        $returnDeeplink = base64_encode((string) json_encode([
            'android_scheme' => $cleanScheme,
            'ios_scheme' => $cleanScheme,
        ], JSON_UNESCAPED_SLASHES));

        $formFields = $this->buildSignedPurchaseFields(
            $order,
            $config,
            $tranId,
            'abapay_khqr_deeplink',
            $returnDeeplink,
            (string) $lifetimeClamped
        );

        // Omit empty optional fields in multipart payload while preserving empty values in HMAC
        // (mirrors dart_payway 2.0.0 PaywayRequestBuilder::purchase()).
        $multipart = [];
        foreach ($formFields as $key => $value) {
            $strVal = (string) $value;
            if ($strVal === '' && ! in_array($key, ['req_time', 'merchant_id', 'tran_id', 'amount', 'hash'], true)) {
                continue;
            }
            $multipart[] = [
                'name' => $key,
                'contents' => $strVal,
            ];
        }

        try {
            $response = $this->httpClient($config)
                ->asMultipart()
                ->post($config['purchase_url'], $multipart);
        } catch (ConnectionException $e) {
            throw new DomainException(
                'Unable to reach ABA PayWay mobile checkout service. Please check your connection and retry.'
            );
        }

        $body = $response->json();
        if (! is_array($body)) {
            throw new DomainException(
                "ABA PayWay mobile KHQR returned an unexpected response (HTTP {$response->status()}). Verify that abapay_khqr_deeplink is enabled on your merchant profile with ABA PayWay support."
            );
        }

        $statusBlock = $this->extractStatusBlock($body);
        $apiCode = (string) ($statusBlock['code'] ?? '');
        $apiMessage = trim((string) ($statusBlock['message'] ?? ''));

        if ((! $response->successful() && $apiCode === '') || ($apiCode !== '' && ! in_array($apiCode, ['0', '00'], true))) {
            $codeLabel = $apiCode !== '' ? "code {$apiCode}" : "HTTP {$response->status()}";
            $msgLabel = $apiMessage !== '' ? ": {$apiMessage}" : '';
            throw new DomainException(
                "ABA PayWay rejected mobile KHQR generation ({$codeLabel}{$msgLabel}). Confirm abapay_khqr_deeplink and {$order->currency} are enabled on your merchant profile with ABA PayWay support."
            );
        }

        $qrImage = trim((string) ($body['qrImage'] ?? $body['qr_image'] ?? ''));
        $qrString = trim((string) ($body['qrString'] ?? $body['qr_string'] ?? ''));
        $deeplink = trim((string) ($body['abapay_deeplink'] ?? $body['abapayDeeplink'] ?? ''));
        $checkoutQrUrl = trim((string) ($body['checkout_qr_url'] ?? $body['checkoutQrUrl'] ?? ''));
        $appStore = trim((string) ($body['app_store'] ?? ''));
        $playStore = trim((string) ($body['play_store'] ?? ''));
        $traceId = $this->nullableTrim($statusBlock['trace_id'] ?? null);

        if ($qrImage === '' && $qrString === '' && $deeplink === '' && $checkoutQrUrl === '') {
            throw new DomainException(
                'ABA PayWay did not return a KHQR code or ABA Mobile deeplink. Check that abapay_khqr_deeplink is enabled on your merchant profile with ABA PayWay support.'
            );
        }

        return [
            'provider' => 'ABA PayWay',
            'checkout_mode' => 'mobile_khqr_deeplink',
            'payment_option' => 'abapay_khqr_deeplink',
            'order_number' => $order->order_number,
            'tran_id' => (string) ($statusBlock['tran_id'] ?? $tranId),
            'trace_id' => $traceId,
            'merchant_name' => (string) config('app.name', 'NovaTrend Skin'),
            'amount' => MoneyCalculator::normalize($order->grand_total),
            'currency' => strtoupper((string) $order->currency),
            'qr_image' => $qrImage !== '' ? $qrImage : null,
            'qr_string' => $qrString !== '' ? $qrString : null,
            'abapay_deeplink' => $deeplink !== '' ? $deeplink : null,
            'checkout_qr_url' => $checkoutQrUrl !== '' ? $checkoutQrUrl : null,
            'app_store' => $appStore !== '' ? $appStore : null,
            'play_store' => $playStore !== '' ? $playStore : null,
            'lifetime_minutes' => $lifetimeClamped,
            'expires_at' => now('UTC')->addMinutes($lifetimeClamped)->toIso8601String(),
        ];
    }

    /**
     * Constructs and signs the exact 24 Purchase API fields in documented order.
     */
    private function buildSignedPurchaseFields(
        Order $order,
        array $config,
        string $tranId,
        string $paymentOption,
        string $returnDeeplink = '',
        string $lifetime = ''
    ): array {
        $currency = strtoupper((string) $order->currency);
        $enabledCurrencies = config('services.payway.enabled_currencies', ['USD']);
        if (! is_array($enabledCurrencies) || ! in_array($currency, $enabledCurrencies, true)) {
            throw new DomainException(
                "Currency '{$currency}' is not enabled for this ABA PayWay checkout configuration. Check USD/KHR merchant-profile settings with ABA PayWay support."
            );
        }

        $order->loadMissing('items');
        if ($order->items->isEmpty()) {
            throw new DomainException('Cannot initialize ABA PayWay checkout for an order without items.');
        }

        $grandTotal = MoneyCalculator::normalize($order->grand_total);
        if (MoneyCalculator::compare($grandTotal, '0.00') <= 0) {
            throw new DomainException('ABA PayWay transaction amount must be greater than 0.00.');
        }

        $reqTime = now('UTC')->format('YmdHis');

        $itemsPayload = $order->items->map(fn ($item) => [
            'name' => Str::limit((string) $item->product_name_snapshot, 100, ''),
            'quantity' => (int) $item->quantity,
            'price' => (float) MoneyCalculator::normalize($item->unit_price),
        ])->values()->all();

        $itemsEncoded = base64_encode((string) json_encode($itemsPayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

        // ABA PayWay adds `shipping` on top of `amount` (total = amount + shipping).
        // Pass grand_total net of shipping in `amount` so PayWay charges the exact authoritative grand_total.
        $shippingFee = MoneyCalculator::normalize($order->shipping_fee);
        if (MoneyCalculator::compare($grandTotal, $shippingFee) > 0) {
            $shipping = $shippingFee;
            $amount = MoneyCalculator::sub($grandTotal, $shippingFee);
        } else {
            $shipping = '0.00';
            $amount = $grandTotal;
        }

        [$firstname, $lastname] = $this->splitCustomerName((string) $order->customer_name);
        $email = trim((string) ($order->customer_email ?? ''));
        $phone = trim((string) ($order->customer_phone ?? ($order->shipping_address_snapshot['recipient_phone'] ?? '')));

        $frontendBase = rtrim((string) config('services.payway.frontend_url', 'http://localhost:3002'), '/');
        $configuredReturnUrl = trim((string) config('services.payway.return_url', ''));
        $returnUrl = $configuredReturnUrl !== '' ? base64_encode($configuredReturnUrl) : '';

        $configuredContinueUrl = trim((string) config('services.payway.continue_success_url', ''));
        $continueSuccessUrl = $configuredContinueUrl !== ''
            ? $configuredContinueUrl
            : "{$frontendBase}/checkout?payway_return=1&order=".urlencode($order->order_number).'&tran_id='.urlencode($tranId);

        $configuredCancelUrl = trim((string) config('services.payway.cancel_url', ''));
        $cancelUrl = $configuredCancelUrl !== ''
            ? $configuredCancelUrl
            : "{$frontendBase}/checkout?payway_cancel=1&order=".urlencode($order->order_number).'&tran_id='.urlencode($tranId);

        $signedFields = [
            'req_time' => $reqTime,
            'merchant_id' => $config['merchant_id'],
            'tran_id' => $tranId,
            'amount' => $amount,
            'items' => $itemsEncoded,
            'shipping' => $shipping,
            'firstname' => $firstname,
            'lastname' => $lastname,
            'email' => $email,
            'phone' => $phone,
            'type' => 'purchase',
            'payment_option' => $paymentOption,
            'return_url' => $returnUrl,
            'cancel_url' => $cancelUrl,
            'continue_success_url' => $continueSuccessUrl,
            'return_deeplink' => $returnDeeplink,
            'currency' => $currency,
            'custom_fields' => '',
            'return_params' => (string) $order->order_number,
            'payout' => '',
            'lifetime' => $lifetime,
            'additional_params' => '',
            'google_pay_token' => '',
            'skip_success_page' => '0',
        ];

        $b4hash = implode('', array_values($signedFields));
        $hash = base64_encode(hash_hmac('sha512', $b4hash, $config['api_key'], true));

        $formFields = $signedFields;
        $formFields['hash'] = $hash;

        return $formFields;
    }

    /**
     * Queries ABA PayWay Check Transaction v2 API (within 7 days, limit 600 req/s)
     * with signed req_time + merchant_id + tran_id.
     */
    public function checkTransaction(string $tranId): array
    {
        $config = $this->ensureConfigured();
        $cleanTranId = trim($tranId);
        $reqTime = now('UTC')->format('YmdHis');
        $b4hash = $reqTime.$config['merchant_id'].$cleanTranId;
        $hash = base64_encode(hash_hmac('sha512', $b4hash, $config['api_key'], true));

        try {
            $response = $this->httpClient($config)
                ->asJson()
                ->post($config['check_transaction_url'], [
                    'req_time' => $reqTime,
                    'merchant_id' => $config['merchant_id'],
                    'tran_id' => $cleanTranId,
                    'hash' => $hash,
                ]);
        } catch (ConnectionException $e) {
            throw new DomainException(
                'Unable to reach ABA PayWay verification service. Please check your connection or retry verification shortly.'
            );
        }

        $body = $response->json();
        if (! is_array($body)) {
            throw new DomainException(
                "Invalid response received from ABA PayWay verification service (HTTP {$response->status()})."
            );
        }

        $statusBlock = is_array($body['status'] ?? null) ? $body['status'] : [];
        $apiCode = (string) ($statusBlock['code'] ?? '');
        $apiMessage = trim((string) ($statusBlock['message'] ?? ''));

        if (! $response->successful() && $apiCode === '') {
            throw new DomainException(
                "ABA PayWay check-transaction failed with HTTP {$response->status()}. Check your sandbox configuration with ABA PayWay support."
            );
        }

        // Official check-transaction-2 status codes:
        // 00 = Success, 5 = Invalid hash, 6 = Transaction not found,
        // 8 = Invalid merchant profile, 11 = Internal server error, 429 = Rate limit reached
        if ($apiCode !== '' && ! in_array($apiCode, ['0', '00'], true)) {
            $lowerMsg = strtolower($apiMessage);

            if ($apiCode === '429') {
                throw new DomainException(
                    'ABA PayWay rate limit reached (code 429). Please retry verification in a moment.'
                );
            }

            if ($apiCode === '5' || $apiCode === '8' || str_contains($lowerMsg, 'signature') || str_contains($lowerMsg, 'hash') || str_contains($lowerMsg, 'merchant') || str_contains($lowerMsg, 'currency') || str_contains($lowerMsg, 'option')) {
                throw new DomainException(
                    "ABA PayWay rejected the verification request (code {$apiCode}: {$apiMessage}). Please check merchant-profile configuration (PAYWAY_MERCHANT_ID, PAYWAY_API_KEY, enabled currency/payment methods) with ABA PayWay support."
                );
            }

            if ($apiCode === '6' || str_contains($lowerMsg, 'not found') || str_contains($lowerMsg, 'invalid tran')) {
                return [
                    'state' => 'pending',
                    'tran_id' => $cleanTranId,
                    'apv' => null,
                    'amount' => null,
                    'original_amount' => null,
                    'refund_amount' => '0.00',
                    'discount_amount' => '0.00',
                    'payment_amount' => null,
                    'currency' => null,
                    'payment_status' => 'PENDING',
                    'payment_status_code' => 2,
                    'transaction_date' => null,
                    'not_found' => true,
                    'message' => 'Payment has not been completed in ABA PayWay yet.',
                ];
            }

            if ($apiCode === '11') {
                throw new DomainException(
                    'ABA PayWay reported a temporary internal server error (code 11). Please retry shortly.'
                );
            }

            throw new DomainException(
                "ABA PayWay verification returned status {$apiCode}: {$apiMessage}. Check your merchant-profile settings with ABA PayWay support if this persists."
            );
        }

        $data = is_array($body['data'] ?? null) ? $body['data'] : [];
        $paymentStatusRaw = strtoupper(trim((string) ($data['payment_status'] ?? '')));
        $paymentStatusCode = $data['payment_status_code'] ?? null;

        $state = $this->mapPaymentState($paymentStatusRaw, $paymentStatusCode);
        $rawAmount = $data['total_amount'] ?? $data['payment_amount'] ?? null;
        $normalizedAmount = $rawAmount !== null && $rawAmount !== '' ? MoneyCalculator::normalize((string) $rawAmount) : null;
        $originalAmount = isset($data['original_amount']) && $data['original_amount'] !== ''
            ? MoneyCalculator::normalize((string) $data['original_amount'])
            : null;
        $refundAmount = isset($data['refund_amount']) && $data['refund_amount'] !== ''
            ? MoneyCalculator::normalize((string) $data['refund_amount'])
            : '0.00';
        $discountAmount = isset($data['discount_amount']) && $data['discount_amount'] !== ''
            ? MoneyCalculator::normalize((string) $data['discount_amount'])
            : '0.00';
        $paymentAmount = isset($data['payment_amount']) && $data['payment_amount'] !== ''
            ? MoneyCalculator::normalize((string) $data['payment_amount'])
            : null;

        $apvClean = isset($data['apv']) ? trim((string) $data['apv']) : '';
        $currencyClean = isset($data['payment_currency']) ? strtoupper(trim((string) $data['payment_currency'])) : '';
        $originalCurrencyClean = isset($data['original_currency']) ? strtoupper(trim((string) $data['original_currency'])) : '';
        $txDateClean = isset($data['transaction_date']) ? trim((string) $data['transaction_date']) : '';

        return [
            'state' => $state,
            'tran_id' => (string) ($statusBlock['tran_id'] ?? $data['tran_id'] ?? $cleanTranId),
            'apv' => $apvClean !== '' ? $apvClean : null,
            'amount' => $normalizedAmount,
            'original_amount' => $originalAmount,
            'original_currency' => $originalCurrencyClean !== '' ? $originalCurrencyClean : null,
            'refund_amount' => $refundAmount,
            'discount_amount' => $discountAmount,
            'payment_amount' => $paymentAmount,
            'currency' => $currencyClean !== '' ? $currencyClean : null,
            'payment_status' => $paymentStatusRaw !== '' ? $paymentStatusRaw : strtoupper($state),
            'payment_status_code' => $paymentStatusCode,
            'transaction_date' => $txDateClean !== '' ? $txDateClean : null,
            'not_found' => false,
            'message' => $this->buildStateMessage($state),
        ];
    }

    /**
     * Queries ABA PayWay Get Transaction Details API (for any past transaction, including > 7 days old).
     * NOTE: Strictly NOT for real-time payment polling — hard ABA limit of 10 requests/minute.
     */
    public function getTransactionDetails(string $tranId): array
    {
        $config = $this->ensureConfigured();
        $cleanTranId = trim($tranId);
        if ($cleanTranId === '' || strlen($cleanTranId) > 20) {
            throw new DomainException('Transaction ID must be between 1 and 20 characters for ABA PayWay transaction-detail.');
        }

        $reqTime = now('UTC')->format('YmdHis');
        $b4hash = $reqTime.$config['merchant_id'].$cleanTranId;
        $hash = base64_encode(hash_hmac('sha512', $b4hash, $config['api_key'], true));

        try {
            $response = $this->httpClient($config)
                ->asJson()
                ->post($config['transaction_detail_url'], [
                    'req_time' => $reqTime,
                    'merchant_id' => $config['merchant_id'],
                    'tran_id' => $cleanTranId,
                    'hash' => $hash,
                ]);
        } catch (ConnectionException $e) {
            throw new DomainException(
                'Unable to reach ABA PayWay transaction-detail service. Please retry shortly.'
            );
        }

        $body = $response->json();
        if (! is_array($body)) {
            throw new DomainException(
                "Invalid response received from ABA PayWay transaction-detail service (HTTP {$response->status()})."
            );
        }

        $statusBlock = is_array($body['status'] ?? null) ? $body['status'] : [];
        $apiCode = (string) ($statusBlock['code'] ?? '');
        $apiMessage = trim((string) ($statusBlock['message'] ?? ''));

        if ($response->status() === 429 || $apiCode === '429') {
            throw new DomainException(
                'ABA PayWay transaction-detail rate limit reached (10 requests/minute maximum). Wait a minute and try again.'
            );
        }

        if ((! $response->successful() && $apiCode === '') || ($apiCode !== '' && ! in_array($apiCode, ['0', '00'], true))) {
            $codeLabel = $apiCode !== '' ? "code {$apiCode}" : "HTTP {$response->status()}";
            $msgLabel = $apiMessage !== '' ? ": {$apiMessage}" : '';
            throw new DomainException(
                "ABA PayWay transaction-detail request failed ({$codeLabel}{$msgLabel})."
            );
        }

        $data = is_array($body['data'] ?? null) ? $body['data'] : [];
        $paymentStatusRaw = strtoupper(trim((string) ($data['payment_status'] ?? '')));
        $paymentStatusCode = $data['payment_status_code'] ?? null;
        $operations = is_array($data['transaction_operations'] ?? null)
            ? array_values(array_filter($data['transaction_operations'], 'is_array'))
            : [];

        $state = $this->mapPaymentState($paymentStatusRaw, $paymentStatusCode);

        return [
            'tran_id' => (string) ($data['transaction_id'] ?? $data['tran_id'] ?? $statusBlock['tran_id'] ?? $cleanTranId),
            'state' => $state,
            'payment_status' => $paymentStatusRaw !== '' ? $paymentStatusRaw : strtoupper($state),
            'payment_status_code' => $paymentStatusCode,
            'apv' => $this->nullableTrim($data['apv'] ?? null),
            'original_amount' => isset($data['original_amount']) && $data['original_amount'] !== ''
                ? MoneyCalculator::normalize((string) $data['original_amount'])
                : null,
            'original_currency' => $this->nullableUpper($data['original_currency'] ?? null),
            'total_amount' => isset($data['total_amount']) && $data['total_amount'] !== ''
                ? MoneyCalculator::normalize((string) $data['total_amount'])
                : null,
            'discount_amount' => isset($data['discount_amount']) && $data['discount_amount'] !== ''
                ? MoneyCalculator::normalize((string) $data['discount_amount'])
                : '0.00',
            'refund_amount' => isset($data['refund_amount']) && $data['refund_amount'] !== ''
                ? MoneyCalculator::normalize((string) $data['refund_amount'])
                : '0.00',
            'payment_amount' => isset($data['payment_amount']) && $data['payment_amount'] !== ''
                ? MoneyCalculator::normalize((string) $data['payment_amount'])
                : null,
            'payment_currency' => $this->nullableUpper($data['payment_currency'] ?? null),
            'payment_type' => $this->nullableTrim($data['payment_type'] ?? null),
            'payer_account' => $this->nullableTrim($data['payer_account'] ?? null),
            'bank_name' => $this->nullableTrim($data['bank_name'] ?? null),
            'bank_ref' => $this->nullableTrim($data['bank_ref'] ?? null),
            'card_source' => $this->nullableTrim($data['card_source'] ?? null),
            'transaction_date' => $this->nullableTrim($data['transaction_date'] ?? null),
            'first_name' => $this->nullableTrim($data['first_name'] ?? null),
            'last_name' => $this->nullableTrim($data['last_name'] ?? null),
            'email' => $this->nullableTrim($data['email'] ?? null),
            'phone' => $this->nullableTrim($data['phone'] ?? null),
            'transaction_operations' => $operations,
        ];
    }

    /**
     * Closes/cancels a pending ABA PayWay transaction before payment completes so late scans are rejected.
     * Official status codes: 00 = Success, 1 = Wrong Hash, 5 = Transaction not found, 26 = Invalid merchant profile.
     */
    public function closeTransaction(string $tranId): array
    {
        $config = $this->ensureConfigured();
        $cleanTranId = trim($tranId);
        if ($cleanTranId === '' || strlen($cleanTranId) > 20) {
            throw new DomainException('Transaction ID must be between 1 and 20 characters for ABA PayWay close-transaction.');
        }

        $reqTime = now('UTC')->format('YmdHis');
        $b4hash = $reqTime.$config['merchant_id'].$cleanTranId;
        $hash = base64_encode(hash_hmac('sha512', $b4hash, $config['api_key'], true));

        try {
            $response = $this->httpClient($config)
                ->asJson()
                ->post($config['close_transaction_url'], [
                    'req_time' => $reqTime,
                    'merchant_id' => $config['merchant_id'],
                    'tran_id' => $cleanTranId,
                    'hash' => $hash,
                ]);
        } catch (ConnectionException $e) {
            throw new DomainException(
                'Unable to reach ABA PayWay close-transaction service. Please retry shortly.'
            );
        }

        $body = $response->json();
        if (! is_array($body)) {
            throw new DomainException(
                "Invalid response received from ABA PayWay close-transaction service (HTTP {$response->status()})."
            );
        }

        $statusBlock = is_array($body['status'] ?? null) ? $body['status'] : [];
        $apiCode = (string) ($statusBlock['code'] ?? '');
        $apiMessage = trim((string) ($statusBlock['message'] ?? ''));

        if ($apiCode === '00' || $apiCode === '0') {
            return [
                'closed' => true,
                'already_missing' => false,
                'tran_id' => (string) ($statusBlock['tran_id'] ?? $cleanTranId),
                'code' => $apiCode,
                'message' => $apiMessage !== '' ? $apiMessage : 'Transaction closed at ABA PayWay.',
            ];
        }

        if ($apiCode === '5') {
            return [
                'closed' => true,
                'already_missing' => true,
                'tran_id' => (string) ($statusBlock['tran_id'] ?? $cleanTranId),
                'code' => '5',
                'message' => 'Transaction was not found open at ABA PayWay (unstarted or already expired) and marked closed locally.',
            ];
        }

        if ($apiCode === '1' || $apiCode === '26') {
            throw new DomainException(
                "ABA PayWay rejected close-transaction (code {$apiCode}: {$apiMessage}). Check merchant-profile configuration (PAYWAY_MERCHANT_ID / PAYWAY_API_KEY) with ABA PayWay support."
            );
        }

        $codeLabel = $apiCode !== '' ? "code {$apiCode}" : "HTTP {$response->status()}";
        throw new DomainException(
            "ABA PayWay could not close transaction ({$codeLabel}: {$apiMessage})."
        );
    }

    /**
     * Issues a full or partial refund via ABA PayWay Refund API (within 30 days of completed transaction).
     * Uses RSA public key chunk encryption (117 bytes/chunk) for `merchant_auth` and HMAC-SHA512 over
     * `request_time . merchant_id . merchant_auth`.
     */
    public function refundTransaction(string $tranId, string $refundAmount): array
    {
        $config = $this->ensureConfigured();
        $cleanTranId = trim($tranId);
        if ($cleanTranId === '' || strlen($cleanTranId) > 20) {
            throw new DomainException('Transaction ID must be between 1 and 20 characters for ABA PayWay refund.');
        }

        $normalizedAmount = MoneyCalculator::normalize($refundAmount);
        if (MoneyCalculator::compare($normalizedAmount, '0.00') <= 0) {
            throw new DomainException('Refund amount must be greater than 0.00.');
        }

        $rsaPublicKey = $this->resolveRsaPublicKey();
        $dataObject = (string) json_encode([
            'mc_id' => $config['merchant_id'],
            'tran_id' => $cleanTranId,
            'refund_amount' => (float) $normalizedAmount,
        ], JSON_UNESCAPED_SLASHES);

        // Encrypt JSON payload in 117-byte chunks matching ABA PayWay's official PHP guideline
        $maxLength = 117;
        $encryptedOutput = '';
        $remaining = $dataObject;
        while ($remaining !== '') {
            $chunk = substr($remaining, 0, $maxLength);
            $remaining = substr($remaining, $maxLength);
            $encryptedChunk = '';
            if (! @openssl_public_encrypt($chunk, $encryptedChunk, $rsaPublicKey)) {
                throw new DomainException(
                    'Failed to RSA-encrypt ABA PayWay merchant_auth payload. Verify PAYWAY_RSA_PUBLIC_KEY is a valid PEM public key provided by ABA Bank.'
                );
            }
            $encryptedOutput .= $encryptedChunk;
        }

        $merchantAuth = base64_encode($encryptedOutput);
        $requestTime = now('UTC')->format('YmdHis');
        $b4hash = $requestTime.$config['merchant_id'].$merchantAuth;
        $hash = base64_encode(hash_hmac('sha512', $b4hash, $config['api_key'], true));

        try {
            $response = $this->httpClient($config)
                ->asJson()
                ->post($config['refund_url'], [
                    'request_time' => $requestTime,
                    'merchant_id' => $config['merchant_id'],
                    'merchant_auth' => $merchantAuth,
                    'hash' => $hash,
                ]);
        } catch (ConnectionException $e) {
            throw new DomainException(
                'Unable to reach ABA PayWay refund service. Please retry shortly.'
            );
        }

        $body = $response->json();
        if (! is_array($body)) {
            throw new DomainException(
                "Invalid response received from ABA PayWay refund service (HTTP {$response->status()})."
            );
        }

        $statusBlock = is_array($body['status'] ?? null) ? $body['status'] : [];
        $apiCode = (string) ($statusBlock['code'] ?? '');
        $apiMessage = trim((string) ($statusBlock['message'] ?? ''));

        if ((! $response->successful() && $apiCode === '') || ($apiCode !== '' && ! in_array($apiCode, ['0', '00'], true))) {
            $friendly = $this->mapRefundErrorCode($apiCode);
            $codeLabel = $apiCode !== '' ? "code {$apiCode}" : "HTTP {$response->status()}";
            $detail = $apiMessage !== '' ? $apiMessage : $friendly;
            throw new DomainException(
                "ABA PayWay refund rejected ({$codeLabel}: {$detail})."
            );
        }

        $grandTotal = isset($body['grand_total']) && $body['grand_total'] !== ''
            ? MoneyCalculator::normalize((string) $body['grand_total'])
            : null;
        $totalRefunded = isset($body['total_refunded']) && $body['total_refunded'] !== ''
            ? MoneyCalculator::normalize((string) $body['total_refunded'])
            : $normalizedAmount;

        return [
            'tran_id' => $cleanTranId,
            'refund_amount' => $normalizedAmount,
            'grand_total' => $grandTotal,
            'total_refunded' => $totalRefunded,
            'currency' => strtoupper(trim((string) ($body['currency'] ?? 'USD'))),
            'transaction_status' => strtoupper(trim((string) ($body['transaction_status'] ?? 'REFUNDED'))),
            'code' => $apiCode !== '' ? $apiCode : '00',
            'message' => $apiMessage !== '' ? $apiMessage : 'Refund processed successfully by ABA PayWay.',
        ];
    }

    /**
     * Queries ABA PayWay Get Transaction List v2 API (max 3-day range inclusive, max 50 req/min).
     * Exact HMAC concatenation order:
     * req_time . merchant_id . from_date . to_date . from_amount . to_amount . status . page . pagination
     */
    public function getTransactionList(array $filters = []): array
    {
        $config = $this->ensureConfigured();
        $tz = (string) config('novatrend.business_timezone', 'Asia/Phnom_Penh');
        $today = Carbon::now($tz);

        $fromDate = trim((string) ($filters['from_date'] ?? ''));
        $toDate = trim((string) ($filters['to_date'] ?? ''));

        if ($fromDate === '') {
            $fromDate = $today->copy()->startOfDay()->format('Y-m-d H:i:s');
        }
        if ($toDate === '') {
            $toDate = $today->copy()->endOfDay()->format('Y-m-d H:i:s');
        }

        try {
            $fromCarbon = Carbon::parse($fromDate, $tz);
            $toCarbon = Carbon::parse($toDate, $tz);
        } catch (\Throwable) {
            throw new DomainException('Invalid from_date or to_date format. Use YYYY-MM-DD HH:mm:ss.');
        }

        if ($toCarbon->lt($fromCarbon)) {
            throw new DomainException('to_date must be greater than or equal to from_date.');
        }

        // Official ABA rule: maximum 3 calendar days inclusive (diffInDays <= 2 calendar boundaries / <= 72h)
        if ($fromCarbon->copy()->startOfDay()->diffInDays($toCarbon->copy()->startOfDay()) > 2) {
            throw new DomainException('ABA PayWay transaction-list-2 allows a maximum date range of 3 days (including today).');
        }

        $fromDateFormatted = $fromCarbon->format('Y-m-d H:i:s');
        $toDateFormatted = $toCarbon->format('Y-m-d H:i:s');
        $fromAmount = isset($filters['from_amount']) && $filters['from_amount'] !== '' && $filters['from_amount'] !== null
            ? (string) $filters['from_amount']
            : '';
        $toAmount = isset($filters['to_amount']) && $filters['to_amount'] !== '' && $filters['to_amount'] !== null
            ? (string) $filters['to_amount']
            : '';
        // ABA PayWay transaction-list-2 API spells DECLINED as DECLINDED in query filter
        $rawStatus = trim((string) ($filters['status'] ?? ''));
        $status = $rawStatus === ''
            ? ''
            : implode(',', array_map(function (string $token): string {
                $upper = strtoupper(trim($token));

                return $upper === 'DECLINED' ? 'DECLINDED' : $upper;
            }, array_filter(explode(',', $rawStatus), fn ($t) => trim($t) !== '')));
        $page = (string) max(1, (int) ($filters['page'] ?? 1));
        $pagination = (string) max(1, min(1000, (int) ($filters['pagination'] ?? 40)));

        $reqTime = now('UTC')->format('YmdHis');
        $b4hash = $reqTime
            .$config['merchant_id']
            .$fromDateFormatted
            .$toDateFormatted
            .$fromAmount
            .$toAmount
            .$status
            .$page
            .$pagination;
        $hash = base64_encode(hash_hmac('sha512', $b4hash, $config['api_key'], true));

        try {
            $response = $this->httpClient($config)
                ->asJson()
                ->post($config['transaction_list_url'], [
                    'req_time' => $reqTime,
                    'merchant_id' => $config['merchant_id'],
                    'from_date' => $fromDateFormatted,
                    'to_date' => $toDateFormatted,
                    'from_amount' => $fromAmount,
                    'to_amount' => $toAmount,
                    'status' => $status,
                    'page' => $page,
                    'pagination' => $pagination,
                    'hash' => $hash,
                ]);
        } catch (ConnectionException $e) {
            throw new DomainException(
                'Unable to reach ABA PayWay transaction-list service. Please retry shortly.'
            );
        }

        $body = $response->json();
        if (! is_array($body)) {
            throw new DomainException(
                "Invalid response received from ABA PayWay transaction-list service (HTTP {$response->status()})."
            );
        }

        $statusBlock = is_array($body['status'] ?? null) ? $body['status'] : [];
        $apiCode = (string) ($statusBlock['code'] ?? '');
        $apiMessage = trim((string) ($statusBlock['message'] ?? ''));

        if ($response->status() === 429 || $apiCode === '429') {
            throw new DomainException(
                'ABA PayWay transaction-list rate limit exceeded (50 requests/minute). Please retry shortly.'
            );
        }

        if ((! $response->successful() && $apiCode === '') || ($apiCode !== '' && ! in_array($apiCode, ['0', '00'], true))) {
            $codeLabel = $apiCode !== '' ? "code {$apiCode}" : "HTTP {$response->status()}";
            $msgLabel = $apiMessage !== '' ? ": {$apiMessage}" : '';
            throw new DomainException(
                "ABA PayWay transaction-list request failed ({$codeLabel}{$msgLabel})."
            );
        }

        $rows = is_array($body['data'] ?? null) ? $body['data'] : [];
        $normalizedRows = array_values(array_map(function (array $row): array {
            $rawStatus = strtoupper(trim((string) ($row['payment_status'] ?? '')));
            $code = $row['payment_status_code'] ?? null;

            return [
                'transaction_id' => (string) ($row['transaction_id'] ?? ''),
                'transaction_date' => $this->nullableTrim($row['transaction_date'] ?? null),
                'apv' => $this->nullableTrim($row['apv'] ?? null),
                'payment_status' => $rawStatus !== '' ? $rawStatus : 'PENDING',
                'payment_status_code' => $code,
                'state' => $this->mapPaymentState($rawStatus, $code),
                'original_amount' => MoneyCalculator::normalize((string) ($row['original_amount'] ?? '0')),
                'original_currency' => strtoupper(trim((string) ($row['original_currency'] ?? 'USD'))),
                'total_amount' => MoneyCalculator::normalize((string) ($row['total_amount'] ?? '0')),
                'discount_amount' => MoneyCalculator::normalize((string) ($row['discount_amount'] ?? '0')),
                'refund_amount' => MoneyCalculator::normalize((string) ($row['refund_amount'] ?? '0')),
                'payment_amount' => MoneyCalculator::normalize((string) ($row['payment_amount'] ?? '0')),
                'payment_currency' => $this->nullableUpper($row['payment_currency'] ?? null),
                'payment_type' => $this->nullableTrim($row['payment_type'] ?? null),
                'payer_account' => $this->nullableTrim($row['payer_account'] ?? null),
                'bank_name' => $this->nullableTrim($row['bank_name'] ?? null),
                'bank_ref' => $this->nullableTrim($row['bank_ref'] ?? null),
                'card_source' => $this->nullableTrim($row['card_source'] ?? null),
                'first_name' => $this->nullableTrim($row['first_name'] ?? null),
                'last_name' => $this->nullableTrim($row['last_name'] ?? null),
                'email' => $this->nullableTrim($row['email'] ?? null),
                'phone' => $this->nullableTrim($row['phone'] ?? null),
            ];
        }, array_filter($rows, 'is_array')));

        return [
            'from_date' => $fromDateFormatted,
            'to_date' => $toDateFormatted,
            'page' => (string) ($body['page'] ?? $page),
            'pagination' => (string) ($body['pagination'] ?? $pagination),
            'items' => $normalizedRows,
            'request_tran_id' => $this->nullableTrim($statusBlock['tran_id'] ?? null),
        ];
    }

    /**
     * Fetches the latest official ABA Bank forex exchange rate (req_time . merchant_id).
     */
    public function getExchangeRate(): array
    {
        $config = $this->ensureConfigured();
        $reqTime = now('UTC')->format('YmdHis');
        $b4hash = $reqTime.$config['merchant_id'];
        $hash = base64_encode(hash_hmac('sha512', $b4hash, $config['api_key'], true));

        try {
            $response = $this->httpClient($config)
                ->asJson()
                ->post($config['exchange_rate_url'], [
                    'req_time' => $reqTime,
                    'merchant_id' => $config['merchant_id'],
                    'hash' => $hash,
                ]);
        } catch (ConnectionException $e) {
            throw new DomainException('Unable to reach ABA PayWay exchange-rate service.');
        }

        $body = $response->json();
        if (! is_array($body) || ! $response->successful()) {
            $code = is_array($body) ? (string) ($body['status']['code'] ?? $response->status()) : (string) $response->status();
            $msg = is_array($body) ? trim((string) ($body['status']['message'] ?? '')) : '';
            throw new DomainException("ABA PayWay exchange-rate request failed (code {$code}: {$msg}).");
        }

        $statusBlock = $this->extractStatusBlock($body);
        $apiCode = (string) ($statusBlock['code'] ?? '');
        if ($apiCode !== '' && ! in_array($apiCode, ['0', '00'], true)) {
            $apiMessage = trim((string) ($statusBlock['message'] ?? ''));
            throw new DomainException("ABA PayWay exchange-rate error (code {$apiCode}: {$apiMessage}).");
        }

        $ratesRaw = $body['exchange_rates'] ?? $body['rates'] ?? $body['data'] ?? $body;
        [$usdToKhr, $buyRate, $sellRate] = $this->extractUsdToKhrRate($ratesRaw);
        if ($usdToKhr === null && $ratesRaw !== $body) {
            [$usdToKhr, $buyRate, $sellRate] = $this->extractUsdToKhrRate($body);
        }

        return [
            'source' => 'aba_payway',
            'base_currency' => 'USD',
            'quote_currency' => 'KHR',
            'usd_to_khr_rate' => $usdToKhr,
            'buy_rate' => $buyRate,
            'sell_rate' => $sellRate,
            'rates' => is_array($ratesRaw) ? $ratesRaw : [],
            'fetched_at' => now('UTC')->toIso8601String(),
        ];
    }

    /**
     * Verifies ABA PayWay pushback callback signature (HTTP header X-PAYWAY-HMAC-SHA512 over ksort'd values).
     */
    public function handleCallback(array $payload, array $headers = []): array
    {
        $config = $this->ensureConfigured();

        $normalizedHeaders = array_change_key_case($headers, CASE_LOWER);
        $receivedSignature = trim((string) (
            $normalizedHeaders['x-payway-hmac-sha512']
            ?? $normalizedHeaders['http_x_payway_hmac_sha512']
            ?? ''
        ));

        $tranId = trim((string) ($payload['tran_id'] ?? ''));
        if ($tranId === '' || $receivedSignature === '') {
            throw new DomainException('Missing required ABA PayWay callback fields (tran_id or X-PAYWAY-HMAC-SHA512).');
        }

        $sorted = $payload;
        ksort($sorted);
        $b4hash = '';
        foreach ($sorted as $value) {
            if (is_array($value)) {
                $b4hash .= (string) json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            } else {
                $b4hash .= (string) $value;
            }
        }

        $expectedSignature = base64_encode(hash_hmac('sha512', $b4hash, $config['api_key'], true));
        if (! hash_equals($expectedSignature, $receivedSignature)) {
            throw new DomainException('Invalid ABA PayWay callback signature.');
        }

        $statusRaw = strtoupper(trim((string) ($payload['status'] ?? '')));
        $apv = trim((string) ($payload['apv'] ?? ''));

        return [
            'verified_signature' => true,
            'tran_id' => $tranId,
            'apv' => $apv !== '' ? $apv : null,
            'status_raw' => $statusRaw,
            'return_params' => isset($payload['return_params']) ? (string) $payload['return_params'] : null,
        ];
    }

    private function splitCustomerName(string $fullName): array
    {
        $parts = preg_split('/\s+/', trim($fullName)) ?: [];
        $firstname = Str::limit((string) ($parts[0] ?? 'Customer'), 50, '');
        $lastname = count($parts) > 1
            ? Str::limit(implode(' ', array_slice($parts, 1)), 50, '')
            : 'Customer';

        return [$firstname, $lastname];
    }

    /**
     * Maps official ABA PayWay payment_status & payment_status_code values:
     * 0 = APPROVED / PRE-AUTH, 2 = PENDING, 3 = DECLINED, 4 = REFUNDED, 7 = CANCELLED.
     */
    private function mapPaymentState(string $paymentStatusRaw, mixed $paymentStatusCode): string
    {
        if ($paymentStatusRaw === 'PRE-AUTH') {
            return 'pre_auth';
        }

        if ($paymentStatusRaw === 'APPROVED') {
            return 'approved';
        }

        if ($paymentStatusRaw === 'REFUNDED') {
            return 'refunded';
        }

        if (in_array($paymentStatusRaw, ['CANCELLED', 'CANCELED', 'EXPIRED'], true)) {
            return 'cancelled';
        }

        if (in_array($paymentStatusRaw, ['DECLINED', 'FAILED', 'REJECTED'], true)) {
            return 'declined';
        }

        if ($paymentStatusRaw === 'PENDING') {
            return 'pending';
        }

        return match ((string) ($paymentStatusCode ?? '')) {
            '0' => 'approved',
            '2' => 'pending',
            '3' => 'declined',
            '4' => 'refunded',
            '7' => 'cancelled',
            default => 'pending',
        };
    }

    private function buildStateMessage(string $state): string
    {
        return match ($state) {
            'approved' => 'Payment approved and verified with ABA PayWay.',
            'pre_auth' => 'Payment is pre-authorized (funds held) pending final capture in ABA PayWay.',
            'pending' => 'Payment is still pending completion at ABA PayWay.',
            'refunded' => 'Payment has been refunded in ABA PayWay.',
            'cancelled' => 'Payment was cancelled or closed before completion.',
            'declined' => 'Payment was declined by ABA PayWay. Verify card/account limits or check merchant-profile configuration with ABA support.',
            default => 'Payment status is pending verification.',
        };
    }

    private function resolveRsaPublicKey(): string
    {
        $inline = trim((string) config('services.payway.rsa_public_key', ''));
        if ($inline !== '') {
            return str_replace('\n', "\n", $inline);
        }

        $path = trim((string) config('services.payway.rsa_public_key_path', ''));
        if ($path !== '' && is_file($path) && is_readable($path)) {
            $contents = trim((string) file_get_contents($path));
            if ($contents !== '') {
                return $contents;
            }
        }

        throw new DomainException(
            'ABA PayWay Refund API requires PAYWAY_RSA_PUBLIC_KEY (or PAYWAY_RSA_PUBLIC_KEY_PATH) from ABA Bank to encrypt merchant_auth. Configure it in backend/.env and ensure Refund is enabled on your outlet.'
        );
    }

    private function mapRefundErrorCode(string $code): string
    {
        return match ($code) {
            'PTL02' => 'Invalid hash',
            'PTL04' => 'Parameter validation required',
            'PTL05' => 'Parameter invalid format',
            'PTL06' => 'request_time value is missing or incorrectly formatted',
            'PTL37' => 'Refund amount cannot exceed the original purchase amount',
            'PTL57' => 'Unable to refund this transaction',
            'PTL58' => 'Failed to process refund',
            'PTL62' => 'Invalid merchant information',
            'PTL63' => 'Merchant has no security config file',
            'PTL168' => 'Concurrent refund requests are not allowed; retry in a few seconds',
            'PTL169' => 'Settlement account is closed',
            'PTL181' => 'Available merchant balance is insufficient for refund',
            'PTL186' => 'Invalid refund amount format',
            'PTL187' => 'Refund amount is below the minimum allowed',
            default => 'Refund request rejected by ABA PayWay',
        };
    }

    /**
     * @return array{0: string|null, 1: string|null, 2: string|null}
     */
    private function extractUsdToKhrRate(mixed $raw): array
    {
        if (! is_array($raw)) {
            return [null, null, null];
        }

        $buy = null;
        $sell = null;
        $mid = null;

        // Official ABA exchange-rate format (per dart_payway 2.0.0): riel per unit keyed by 'usd'/'USD'
        $usdNode = $raw['usd'] ?? $raw['USD'] ?? null;
        if (is_array($usdNode) && (isset($usdNode['buy']) || isset($usdNode['sell']) || isset($usdNode['buy_rate']) || isset($usdNode['sell_rate']))) {
            $buy = $this->numericRateString($usdNode['buy'] ?? $usdNode['buy_rate'] ?? null);
            $sell = $this->numericRateString($usdNode['sell'] ?? $usdNode['sell_rate'] ?? null);
            $mid = $this->numericRateString($usdNode['rate'] ?? $usdNode['mid'] ?? null);
        } elseif (isset($raw['KHR']) && is_array($raw['KHR'])) {
            $buy = $this->numericRateString($raw['KHR']['buy'] ?? $raw['KHR']['buy_rate'] ?? null);
            $sell = $this->numericRateString($raw['KHR']['sell'] ?? $raw['KHR']['sell_rate'] ?? null);
            $mid = $this->numericRateString($raw['KHR']['rate'] ?? $raw['KHR']['mid'] ?? null);
        } elseif (isset($raw['USD']['KHR'])) {
            $entry = $raw['USD']['KHR'];
            if (is_array($entry)) {
                $buy = $this->numericRateString($entry['buy'] ?? $entry['buy_rate'] ?? null);
                $sell = $this->numericRateString($entry['sell'] ?? $entry['sell_rate'] ?? null);
                $mid = $this->numericRateString($entry['rate'] ?? null);
            } else {
                $mid = $this->numericRateString($entry);
            }
        } elseif (isset($raw['USD_KHR']) || isset($raw['usd_khr']) || isset($raw['KHR'])) {
            $mid = $this->numericRateString($raw['USD_KHR'] ?? $raw['usd_khr'] ?? $raw['KHR']);
        } else {
            // List of currency pair rows: [{"currency":"KHR","buy":4050,"sell":4100}] or [{"from":"USD","to":"KHR",...}]
            foreach ($raw as $entry) {
                if (! is_array($entry)) {
                    continue;
                }
                $ccy = strtoupper(trim((string) ($entry['currency'] ?? $entry['code'] ?? $entry['to_currency'] ?? $entry['to'] ?? '')));
                $from = strtoupper(trim((string) ($entry['base_currency'] ?? $entry['from_currency'] ?? $entry['from'] ?? 'USD')));
                if ($ccy === 'KHR' && ($from === '' || $from === 'USD')) {
                    $buy = $this->numericRateString($entry['buy'] ?? $entry['buy_rate'] ?? $entry['buying_rate'] ?? null);
                    $sell = $this->numericRateString($entry['sell'] ?? $entry['sell_rate'] ?? $entry['selling_rate'] ?? null);
                    $mid = $this->numericRateString($entry['rate'] ?? $entry['exchange_rate'] ?? $entry['mid'] ?? null);
                    break;
                }
            }
        }

        $effective = $sell ?? $mid ?? $buy;

        return [$effective, $buy, $sell];
    }

    private function numericRateString(mixed $value): ?string
    {
        if ($value === null || $value === '' || is_array($value) || is_object($value)) {
            return null;
        }
        $cleaned = str_replace(',', '', trim((string) $value));
        if (! is_numeric($cleaned) || (float) $cleaned <= 0) {
            return null;
        }

        return number_format((float) $cleaned, 4, '.', '');
    }

    private function nullableTrim(mixed $value): ?string
    {
        if ($value === null || is_array($value) || is_object($value)) {
            return null;
        }
        $s = trim((string) $value);

        return $s === '' ? null : $s;
    }

    private function httpClient(array $config): PendingRequest
    {
        $client = Http::timeout((int) config('services.payway.timeout_seconds', 15))
            ->acceptJson();

        $referer = trim((string) ($config['referer'] ?? ''));
        if ($referer !== '') {
            $client = $client->withHeaders(['Referer' => $referer]);
        }

        return $client;
    }

    private function extractStatusBlock(array $body): array
    {
        if (is_array($body['status'] ?? null)) {
            return $body['status'];
        }
        if (is_array($body['data']['status'] ?? null)) {
            return $body['data']['status'];
        }

        return [];
    }

    private function nullableUpper(mixed $value): ?string
    {
        $s = $this->nullableTrim($value);

        return $s === null ? null : strtoupper($s);
    }
}

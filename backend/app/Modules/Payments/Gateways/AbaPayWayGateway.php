<?php

namespace App\Modules\Payments\Gateways;

use App\Modules\Orders\Models\Order;
use App\Modules\Payments\Contracts\PaymentGatewayInterface;
use App\Modules\Payments\Models\Payment;
use App\Support\Money\MoneyCalculator;
use DomainException;
use Illuminate\Http\Client\ConnectionException;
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
     * Constructs and signs the exact 24 Purchase API fields in documented order.
     */
    private function buildSignedPurchaseFields(
        Order $order,
        array $config,
        string $tranId,
        string $paymentOption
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
            'return_deeplink' => '',
            'currency' => $currency,
            'custom_fields' => '',
            'return_params' => (string) $order->order_number,
            'payout' => '',
            'lifetime' => '',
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
     * Queries ABA PayWay Check Transaction v2 API with signed req_time + merchant_id + tran_id.
     */
    public function checkTransaction(string $tranId): array
    {
        $config = $this->ensureConfigured();
        $reqTime = now('UTC')->format('YmdHis');
        $b4hash = $reqTime.$config['merchant_id'].$tranId;
        $hash = base64_encode(hash_hmac('sha512', $b4hash, $config['api_key'], true));

        try {
            $response = Http::timeout((int) config('services.payway.timeout_seconds', 15))
                ->acceptJson()
                ->asJson()
                ->post($config['check_transaction_url'], [
                    'req_time' => $reqTime,
                    'merchant_id' => $config['merchant_id'],
                    'tran_id' => $tranId,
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

        $statusBlock = $body['status'] ?? [];
        $apiCode = (string) ($statusBlock['code'] ?? '');
        $apiMessage = trim((string) ($statusBlock['message'] ?? ''));

        if (! $response->successful() && $apiCode === '') {
            throw new DomainException(
                "ABA PayWay check-transaction failed with HTTP {$response->status()}. Check your sandbox configuration with ABA PayWay support."
            );
        }

        // Non-zero PayWay API status codes: distinguish missing/unstarted transaction vs merchant profile / signature errors
        if ($apiCode !== '' && ! in_array($apiCode, ['0', '00'], true)) {
            $lowerMsg = strtolower($apiMessage);
            if (str_contains($lowerMsg, 'not found') || str_contains($lowerMsg, 'invalid tran')) {
                return [
                    'state' => 'pending',
                    'tran_id' => $tranId,
                    'apv' => null,
                    'amount' => null,
                    'currency' => null,
                    'payment_status' => 'PENDING',
                    'payment_status_code' => null,
                    'message' => 'Payment has not been completed in ABA PayWay yet.',
                ];
            }

            if ($apiCode === '6' || str_contains($lowerMsg, 'signature') || str_contains($lowerMsg, 'hash') || str_contains($lowerMsg, 'merchant') || str_contains($lowerMsg, 'currency') || str_contains($lowerMsg, 'option')) {
                throw new DomainException(
                    "ABA PayWay rejected the verification request (code {$apiCode}: {$apiMessage}). Please check merchant-profile configuration (PAYWAY_MERCHANT_ID, PAYWAY_API_KEY, enabled currency/payment methods) with ABA PayWay support."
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
        $normalizedAmount = $rawAmount !== null ? MoneyCalculator::normalize((string) $rawAmount) : null;

        $apvClean = isset($data['apv']) ? trim((string) $data['apv']) : '';
        $currencyClean = isset($data['payment_currency']) ? strtoupper(trim((string) $data['payment_currency'])) : '';

        return [
            'state' => $state,
            'tran_id' => (string) ($statusBlock['tran_id'] ?? $data['tran_id'] ?? $tranId),
            'apv' => $apvClean !== '' ? $apvClean : null,
            'amount' => $normalizedAmount,
            'currency' => $currencyClean !== '' ? $currencyClean : null,
            'payment_status' => $paymentStatusRaw !== '' ? $paymentStatusRaw : strtoupper($state),
            'payment_status_code' => $paymentStatusCode,
            'message' => $this->buildStateMessage($state),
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

    private function mapPaymentState(string $paymentStatusRaw, mixed $paymentStatusCode): string
    {
        if ($paymentStatusRaw === 'APPROVED' || $paymentStatusCode === 0 || $paymentStatusCode === '0') {
            return 'approved';
        }

        if ($paymentStatusRaw === 'PENDING' || $paymentStatusCode === 2 || $paymentStatusCode === '2') {
            return 'pending';
        }

        if (in_array($paymentStatusRaw, ['CANCELLED', 'CANCELED', 'EXPIRED'], true) || $paymentStatusCode === 3 || $paymentStatusCode === '3') {
            return 'cancelled';
        }

        if (in_array($paymentStatusRaw, ['DECLINED', 'FAILED', 'REJECTED', 'REFUNDED'], true) || $paymentStatusCode === 1 || $paymentStatusCode === '1') {
            return 'declined';
        }

        return 'pending';
    }

    private function buildStateMessage(string $state): string
    {
        return match ($state) {
            'approved' => 'Payment approved and verified with ABA PayWay.',
            'pending' => 'Payment is still pending completion at ABA PayWay.',
            'cancelled' => 'Payment was cancelled before completion.',
            'declined' => 'Payment was declined by ABA PayWay. Verify card/account limits or check merchant-profile configuration with ABA support.',
            default => 'Payment status is pending verification.',
        };
    }
}

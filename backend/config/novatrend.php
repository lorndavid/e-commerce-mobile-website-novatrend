<?php

return [
    'business_location' => 'Cambodia',
    'business_timezone' => env('APP_BUSINESS_TIMEZONE', 'Asia/Phnom_Penh'),
    'default_currency' => env('DEFAULT_CURRENCY', 'USD'),
    'display_currencies' => explode(',', env('DISPLAY_CURRENCIES', 'USD,KHR')),
    'supported_locales' => explode(',', env('APP_SUPPORTED_LOCALES', 'en,km')),
    'default_usd_to_khr_rate' => env('DEFAULT_USD_TO_KHR_RATE', '4100.0000'),
    'default_shipping_fee_usd' => env('DEFAULT_SHIPPING_FEE_USD', '2.00'),
    'default_expiry_warning_days' => (int) env('DEFAULT_EXPIRY_WARNING_DAYS', 90),
    'payments' => [
        'aba_payway' => [
            'merchant_id' => env('ABA_PAYWAY_MERCHANT_ID', 'novatrend_sandbox_merchant'),
            'api_url' => env('ABA_PAYWAY_API_URL', 'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/purchase'),
            'webhook_secret' => env('ABA_PAYWAY_WEBHOOK_SECRET', 'sandbox_aba_webhook_hmac_secret_change_me'),
        ],
        'bakong_khqr' => [
            'merchant_id' => env('BAKONG_KHQR_MERCHANT_ID', 'novatrend@bakong'),
            'merchant_name' => env('BAKONG_KHQR_MERCHANT_NAME', 'NovaTrend Cambodia'),
            'webhook_secret' => env('BAKONG_KHQR_WEBHOOK_SECRET', 'sandbox_bakong_webhook_hmac_secret_change_me'),
        ],
        'webhook_tolerance_seconds' => (int) env('WEBHOOK_TIMESTAMP_TOLERANCE_SECONDS', 300),
    ],
];

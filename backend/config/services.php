<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'payway' => [
        'merchant_id' => env('PAYWAY_MERCHANT_ID', ''),
        'api_key' => env('PAYWAY_API_KEY', ''),
        'purchase_url' => env(
            'PAYWAY_PURCHASE_URL',
            'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/purchase'
        ),
        'check_transaction_url' => env(
            'PAYWAY_CHECK_TRANSACTION_URL',
            'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/check-transaction-2'
        ),
        'transaction_detail_url' => env(
            'PAYWAY_TRANSACTION_DETAIL_URL',
            'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/transaction-detail'
        ),
        'close_transaction_url' => env(
            'PAYWAY_CLOSE_TRANSACTION_URL',
            'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/close-transaction'
        ),
        'refund_url' => env(
            'PAYWAY_REFUND_URL',
            'https://checkout-sandbox.payway.com.kh/api/merchant-portal/merchant-access/online-transaction/refund'
        ),
        'transaction_list_url' => env(
            'PAYWAY_TRANSACTION_LIST_URL',
            'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/transaction-list-2'
        ),
        'exchange_rate_url' => env(
            'PAYWAY_EXCHANGE_RATE_URL',
            'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/exchange-rate'
        ),
        'rsa_public_key' => env('PAYWAY_RSA_PUBLIC_KEY', ''),
        'rsa_public_key_path' => env('PAYWAY_RSA_PUBLIC_KEY_PATH', ''),
        'referer' => env('PAYWAY_REFERER', ''),
        'enabled_currencies' => array_values(array_filter(array_map(
            fn (string $c) => strtoupper(trim($c)),
            explode(',', (string) env('PAYWAY_ENABLED_CURRENCIES', 'USD'))
        ))),
        'enable_payment_gate' => filter_var(env('PAYWAY_ENABLE_PAYMENT_GATE', false), FILTER_VALIDATE_BOOL),
        'frontend_url' => env('FRONTEND_URL', 'http://localhost:3002'),
        'return_url' => env('PAYWAY_RETURN_URL', ''),
        'continue_success_url' => env('PAYWAY_CONTINUE_SUCCESS_URL', ''),
        'cancel_url' => env('PAYWAY_CANCEL_URL', ''),
        'timeout_seconds' => (int) env('PAYWAY_HTTP_TIMEOUT', 15),
    ],

    'google' => [
        'client_id' => trim((string) env('GOOGLE_CLIENT_ID', '')),
        'client_secret' => trim((string) env('GOOGLE_CLIENT_SECRET', '')),
        'android_client_id' => trim((string) env('GOOGLE_ANDROID_CLIENT_ID', '')),
        'ios_client_id' => trim((string) env('GOOGLE_IOS_CLIENT_ID', '')),
        'redirect_uri' => trim((string) env(
            'GOOGLE_REDIRECT_URI',
            rtrim((string) env('APP_URL', 'http://localhost:8080'), '/').'/api/v1/auth/google/callback'
        )),
        'allowed_redirect_uris' => array_values(array_filter(array_map(
            fn (string $u) => trim($u),
            explode(',', (string) env(
                'GOOGLE_ALLOWED_REDIRECT_URIS',
                implode(',', [
                    rtrim((string) env('FRONTEND_URL', 'http://localhost:3002'), '/').'/login',
                    rtrim((string) env('FRONTEND_URL', 'http://localhost:3002'), '/').'/register',
                    'http://localhost:3003',
                    'http://127.0.0.1:3003',
                    'novatrend://auth-callback',
                ])
            ))
        ))),
        'jwks_url' => env('GOOGLE_JWKS_URL', 'https://www.googleapis.com/oauth2/v3/certs'),
        'token_url' => env('GOOGLE_TOKEN_URL', 'https://oauth2.googleapis.com/token'),
        'gmail_only' => filter_var(env('GOOGLE_GMAIL_ONLY', false), FILTER_VALIDATE_BOOL),
        'timeout_seconds' => (int) env('GOOGLE_HTTP_TIMEOUT', 15),
    ],

    'telegram' => [
        'enabled' => filter_var(env('TELEGRAM_BOT_ENABLED', false), FILTER_VALIDATE_BOOL),
        'bot_token' => trim((string) env('TELEGRAM_BOT_TOKEN', '')),
        'personal_chat_id' => trim((string) env('TELEGRAM_PERSONAL_CHAT_ID', '')),
        'group_id' => trim((string) env('TELEGRAM_GROUP_ID', '')),
        'channel_id' => trim((string) env('TELEGRAM_CHANNEL_ID', '')),
        'webhook_secret' => trim((string) env('TELEGRAM_WEBHOOK_SECRET', '')),
        'api_base_url' => rtrim((string) env('TELEGRAM_API_BASE_URL', 'https://api.telegram.org'), '/'),
        'timeout_seconds' => (int) env('TELEGRAM_HTTP_TIMEOUT', 10),
    ],

];

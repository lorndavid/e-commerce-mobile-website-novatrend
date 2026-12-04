<?php

return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],
    'allowed_methods' => ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    'allowed_origins' => array_values(array_filter(
        array_map(
            'trim',
            explode(
                ',',
                (string) env('CORS_ALLOWED_ORIGINS', env('FRONTEND_URL', 'http://localhost:3002').','.env('ADMIN_URL', 'http://localhost:3001'))
            )
        ),
        static fn (string $origin): bool => $origin !== '' && $origin !== '*'
    )),
    'allowed_origins_patterns' => [],
    'allowed_headers' => [
        'Accept',
        'Authorization',
        'Content-Type',
        'Origin',
        'X-Requested-With',
        'X-Cart-Token',
        'X-Idempotency-Key',
        'X-XSRF-TOKEN',
    ],
    'exposed_headers' => ['X-Cart-Token', 'X-Idempotency-Key'],
    'max_age' => 86400,
    'supports_credentials' => true,
];

<?php

use App\Http\Responses\ApiResponse;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return ApiResponse::success([
        'service' => config('app.name', 'NovaTrend Beauty Cambodia'),
        'status' => 'online',
        'version' => 'v1',
        'endpoints' => [
            'health' => '/api/v1/health',
            'home' => '/api/v1/home',
            'docs' => '/api/v1/docs',
        ],
    ], 'NovaTrend API server is online');
});

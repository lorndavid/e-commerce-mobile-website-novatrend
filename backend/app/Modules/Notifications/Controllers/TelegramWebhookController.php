<?php

namespace App\Modules\Notifications\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Notifications\Services\TelegramBotService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TelegramWebhookController extends Controller
{
    public function handle(Request $request, TelegramBotService $telegram): JsonResponse
    {
        $secretHeader = $request->header('X-Telegram-Bot-Api-Secret-Token');
        if (! $telegram->verifyWebhookSecret($secretHeader)) {
            return ApiResponse::error('Invalid Telegram webhook secret token.', 403);
        }

        $result = $telegram->processWebhookUpdate($request->all());

        return ApiResponse::success($result, 'Telegram webhook processed');
    }
}

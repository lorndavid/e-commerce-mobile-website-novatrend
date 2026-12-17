<?php

namespace App\Modules\Settings\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Notifications\Services\TelegramBotService;
use App\Modules\Settings\Models\Setting;
use App\Modules\Settings\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class AdminTelegramController extends Controller
{
    public function show(TelegramBotService $telegram): JsonResponse
    {
        return ApiResponse::success(
            array_merge($telegram->getMaskedPublicConfig(), [
                'webhook_status' => $telegram->getWebhookStatus(),
            ]),
            'Telegram bot configuration retrieved successfully'
        );
    }

    public function update(Request $request, TelegramBotService $telegram): JsonResponse
    {
        $validated = $request->validate([
            'enabled' => ['required', 'boolean'],
            'bot_token' => ['nullable', 'string', 'max:255'],
            'clear_bot_token' => ['nullable', 'boolean'],
            'personal_chat_id' => ['nullable', 'string', 'max:255'],
            'group_id' => ['nullable', 'string', 'max:255'],
            'channel_id' => ['nullable', 'string', 'max:255'],
            'notify_on_placed' => ['sometimes', 'boolean'],
            'notify_on_paid' => ['sometimes', 'boolean'],
        ]);

        DB::transaction(function () use ($validated, $request) {
            $pairs = [
                'telegram_enabled' => [
                    'value' => $validated['enabled'] ? '1' : '0',
                    'type' => 'boolean',
                    'description' => 'Enable Telegram order bot notifications & actions',
                ],
                'telegram_personal_chat_id' => [
                    'value' => trim((string) ($validated['personal_chat_id'] ?? '')),
                    'type' => 'string',
                    'description' => 'Admin personal Telegram chat ID',
                ],
                'telegram_group_id' => [
                    'value' => trim((string) ($validated['group_id'] ?? '')),
                    'type' => 'string',
                    'description' => 'Team operations Telegram group chat ID',
                ],
                'telegram_channel_id' => [
                    'value' => trim((string) ($validated['channel_id'] ?? '')),
                    'type' => 'string',
                    'description' => 'Order broadcast Telegram channel ID or @username',
                ],
            ];

            if (array_key_exists('notify_on_placed', $validated)) {
                $pairs['telegram_notify_on_placed'] = [
                    'value' => $validated['notify_on_placed'] ? '1' : '0',
                    'type' => 'boolean',
                    'description' => 'Auto-send Telegram order card when customer places an order',
                ];
            }

            if (array_key_exists('notify_on_paid', $validated)) {
                $pairs['telegram_notify_on_paid'] = [
                    'value' => $validated['notify_on_paid'] ? '1' : '0',
                    'type' => 'boolean',
                    'description' => 'Update or send Telegram order card when ABA PayWay payment is verified',
                ];
            }

            if (! empty($validated['clear_bot_token'])) {
                $pairs['telegram_bot_token'] = [
                    'value' => '',
                    'type' => 'string',
                    'description' => 'Telegram Bot API Token from @BotFather',
                ];
            } elseif (! empty($validated['bot_token']) && trim($validated['bot_token']) !== '') {
                $pairs['telegram_bot_token'] = [
                    'value' => trim($validated['bot_token']),
                    'type' => 'string',
                    'description' => 'Telegram Bot API Token from @BotFather',
                ];
            }

            foreach ($pairs as $key => $meta) {
                Setting::updateOrCreate(
                    ['key' => $key],
                    [
                        'value' => $meta['value'],
                        'type' => $meta['type'],
                        'group' => 'telegram',
                        'description' => $meta['description'],
                        'is_public' => false,
                    ]
                );
                Cache::forget("setting:{$key}");
            }

            AuditLogger::log(
                'telegram.settings_updated',
                'Updated Telegram Bot order notification settings',
                null,
                null,
                [
                    'enabled' => (bool) $validated['enabled'],
                    'has_personal' => ! empty($validated['personal_chat_id']),
                    'has_group' => ! empty($validated['group_id']),
                    'has_channel' => ! empty($validated['channel_id']),
                    'token_updated' => ! empty($validated['bot_token']) || ! empty($validated['clear_bot_token']),
                ],
                $request->user()
            );
        });

        return ApiResponse::success(
            $telegram->getMaskedPublicConfig(),
            'Telegram settings saved successfully'
        );
    }

    public function test(TelegramBotService $telegram): JsonResponse
    {
        $results = $telegram->sendTestMessages();

        return ApiResponse::success(
            ['results' => $results],
            'Telegram test notification executed'
        );
    }

    public function registerWebhook(Request $request, TelegramBotService $telegram): JsonResponse
    {
        $validated = $request->validate([
            'webhook_url' => ['nullable', 'url:https', 'max:255'],
        ]);

        $res = $telegram->registerWebhook($validated['webhook_url'] ?? null);

        return ApiResponse::success($res, 'Telegram webhook registered');
    }

    public function deleteWebhook(Request $request, TelegramBotService $telegram): JsonResponse
    {
        $res = $telegram->deleteWebhook((bool) $request->boolean('drop_pending_updates', false));

        return ApiResponse::success($res, 'Telegram webhook disabled');
    }

    public function pollUpdates(TelegramBotService $telegram): JsonResponse
    {
        $res = $telegram->pollAndProcessUpdates();

        return ApiResponse::success($res, 'Telegram updates synced');
    }
}

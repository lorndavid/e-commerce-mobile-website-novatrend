<?php

namespace App\Modules\Settings\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Settings\Models\Setting;
use App\Modules\Settings\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class AdminSettingController extends Controller
{
    private const SENSITIVE_KEYS = [
        'telegram_bot_token',
        'telegram_webhook_secret',
    ];

    public function index(): JsonResponse
    {
        $settings = Setting::orderBy('group')->orderBy('key')->get()->map(function (Setting $setting) {
            if (in_array($setting->key, self::SENSITIVE_KEYS, true) && ! empty($setting->value)) {
                $copy = $setting->replicate();
                $copy->id = $setting->id;
                $copy->value = '[CONFIGURED]';

                return $copy;
            }

            return $setting;
        });

        return ApiResponse::success($settings, 'Settings retrieved successfully');
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'settings' => ['required', 'array', 'min:1'],
            'settings.*.key' => ['required', 'string', 'max:100'],
            'settings.*.value' => ['nullable'],
            'settings.*.type' => ['nullable', 'string', 'in:string,decimal,integer,boolean,json'],
            'settings.*.group' => ['nullable', 'string', 'max:50'],
            'settings.*.description' => ['nullable', 'string', 'max:255'],
            'settings.*.is_public' => ['nullable', 'boolean'],
        ]);

        $updated = DB::transaction(function () use ($validated, $request) {
            $results = [];
            foreach ($validated['settings'] as $item) {
                $existing = Setting::where('key', $item['key'])->first();
                $oldVal = $existing?->value;

                $val = is_array($item['value'] ?? null)
                    ? json_encode($item['value'])
                    : (string) ($item['value'] ?? '');

                $setting = Setting::updateOrCreate(
                    ['key' => $item['key']],
                    [
                        'value' => $val,
                        'type' => $item['type'] ?? ($existing?->type ?? 'string'),
                        'group' => $item['group'] ?? ($existing?->group ?? 'general'),
                        'description' => $item['description'] ?? $existing?->description,
                        'is_public' => $item['is_public'] ?? ($existing?->is_public ?? false),
                    ]
                );

                Cache::forget("setting:{$setting->key}");

                AuditLogger::log(
                    'setting.updated',
                    "Updated setting {$setting->key}",
                    $setting,
                    ['value' => $oldVal],
                    ['value' => $setting->value],
                    $request->user()
                );

                $results[] = $setting;
            }

            return $results;
        });

        return ApiResponse::success($updated, 'Settings updated successfully');
    }
}

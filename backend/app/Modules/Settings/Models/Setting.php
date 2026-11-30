<?php

namespace App\Modules\Settings\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class Setting extends Model
{
    protected $fillable = [
        'key',
        'value',
        'type',
        'group',
        'description',
        'is_public',
    ];

    protected function casts(): array
    {
        return [
            'is_public' => 'boolean',
        ];
    }

    public static function getValue(string $key, mixed $default = null): mixed
    {
        try {
            $setting = Cache::remember("setting:{$key}", 300, function () use ($key) {
                return self::where('key', $key)->first();
            });
        } catch (\Throwable) {
            $setting = null;
        }

        if (! $setting) {
            return $default;
        }

        return match ($setting->type) {
            'integer' => (int) $setting->value,
            'boolean' => filter_var($setting->value, FILTER_VALIDATE_BOOLEAN),
            'json' => json_decode((string) $setting->value, true),
            default => $setting->value,
        };
    }

    public static function exchangeRate(): string
    {
        return (string) self::getValue('usd_to_khr_rate', config('novatrend.default_usd_to_khr_rate', '4100.0000'));
    }

    public static function shippingFeeUsd(): string
    {
        return (string) self::getValue('default_shipping_fee_usd', config('novatrend.default_shipping_fee_usd', '2.00'));
    }

    public static function expiryWarningDays(): int
    {
        return (int) self::getValue('expiry_warning_days', config('novatrend.default_expiry_warning_days', 90));
    }
}

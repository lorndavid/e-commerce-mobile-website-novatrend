<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('delivery_providers', function (Blueprint $table) {
            if (! Schema::hasColumn('delivery_providers', 'shipping_fee')) {
                $table->decimal('shipping_fee', 12, 2)->default(1.50)->after('integration_status');
            }
            if (! Schema::hasColumn('delivery_providers', 'estimated_days')) {
                $table->string('estimated_days', 60)->default('1–3 business days')->after('shipping_fee');
            }
            if (! Schema::hasColumn('delivery_providers', 'description')) {
                $table->string('description', 255)->nullable()->after('estimated_days');
            }
        });

        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'delivery_provider_id')) {
                $table->foreignId('delivery_provider_id')
                    ->nullable()
                    ->after('coupon_code_snapshot')
                    ->constrained('delivery_providers')
                    ->nullOnDelete();
            }
            if (! Schema::hasColumn('orders', 'delivery_provider_code')) {
                $table->string('delivery_provider_code', 60)->nullable()->after('delivery_provider_id');
            }
            if (! Schema::hasColumn('orders', 'delivery_provider_name')) {
                $table->string('delivery_provider_name', 150)->nullable()->after('delivery_provider_code');
            }
            if (! Schema::hasColumn('orders', 'tracking_number')) {
                $table->string('tracking_number', 100)->nullable()->after('delivery_provider_name');
            }
            if (! Schema::hasColumn('orders', 'telegram_messages')) {
                $table->json('telegram_messages')->nullable()->after('cancelled_at');
            }
        });

        // Normalize core Cambodian couriers ($1.50 flat rate, non-API manual dispatch)
        $now = now();
        $couriers = [
            [
                'code' => 'jnt_cambodia',
                'name' => 'J&T Express Cambodia',
                'contact_phone' => '+85523901555',
                'contact_email' => 'support@jtexpress.com.kh',
                'tracking_url_template' => 'https://www.jtexpress.com.kh/trajectoryQuery?waybillNo={tracking_number}',
                'integration_status' => 'manual',
                'shipping_fee' => '1.50',
                'estimated_days' => '1–2 business days',
                'description' => 'Doorstep parcel delivery across Phnom Penh & 25 provinces.',
                'is_active' => true,
            ],
            [
                'code' => 'vireak_buntham',
                'name' => 'Vireak Buntham Express',
                'contact_phone' => '+85581911911',
                'contact_email' => 'support@vireakbuntham.com',
                'tracking_url_template' => null,
                'integration_status' => 'manual',
                'shipping_fee' => '1.50',
                'estimated_days' => '1–3 business days',
                'description' => 'VET express branch pickup & nationwide courier delivery.',
                'is_active' => true,
            ],
        ];

        foreach ($couriers as $courier) {
            $existing = DB::table('delivery_providers')->where('code', $courier['code'])->first();
            if ($existing) {
                DB::table('delivery_providers')
                    ->where('id', $existing->id)
                    ->update([
                        'name' => $courier['name'],
                        'shipping_fee' => $courier['shipping_fee'],
                        'estimated_days' => $courier['estimated_days'],
                        'description' => $courier['description'],
                        'is_active' => true,
                        'updated_at' => $now,
                    ]);
            } else {
                DB::table('delivery_providers')->insert(array_merge($courier, [
                    'created_at' => $now,
                    'updated_at' => $now,
                ]));
            }
        }

        // Update legacy $2.00 default fee setting to $1.50
        DB::table('settings')
            ->where('key', 'default_shipping_fee_usd')
            ->where('value', '2.00')
            ->update(['value' => '1.50', 'updated_at' => $now]);

        // Ensure Telegram integration setting rows exist
        $telegramSettings = [
            ['key' => 'telegram_enabled', 'value' => '0', 'type' => 'boolean', 'group' => 'telegram', 'description' => 'Enable Telegram order bot notifications & actions', 'is_public' => false],
            ['key' => 'telegram_bot_token', 'value' => '', 'type' => 'string', 'group' => 'telegram', 'description' => 'Telegram Bot API Token from @BotFather', 'is_public' => false],
            ['key' => 'telegram_personal_chat_id', 'value' => '', 'type' => 'string', 'group' => 'telegram', 'description' => 'Admin personal Telegram chat ID', 'is_public' => false],
            ['key' => 'telegram_group_id', 'value' => '', 'type' => 'string', 'group' => 'telegram', 'description' => 'Team operations Telegram group chat ID', 'is_public' => false],
            ['key' => 'telegram_channel_id', 'value' => '', 'type' => 'string', 'group' => 'telegram', 'description' => 'Order broadcast Telegram channel ID or @username', 'is_public' => false],
            ['key' => 'telegram_notify_on_placed', 'value' => '1', 'type' => 'boolean', 'group' => 'telegram', 'description' => 'Auto-send Telegram order card when customer places an order', 'is_public' => false],
            ['key' => 'telegram_notify_on_paid', 'value' => '1', 'type' => 'boolean', 'group' => 'telegram', 'description' => 'Update or send Telegram order card when ABA PayWay payment is verified', 'is_public' => false],
            ['key' => 'telegram_webhook_secret', 'value' => Str::random(36), 'type' => 'string', 'group' => 'telegram', 'description' => 'Secret token sent by Telegram webhook header', 'is_public' => false],
        ];

        foreach ($telegramSettings as $row) {
            if (! DB::table('settings')->where('key', $row['key'])->exists()) {
                DB::table('settings')->insert(array_merge($row, [
                    'created_at' => $now,
                    'updated_at' => $now,
                ]));
            }
        }
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (Schema::hasColumn('orders', 'delivery_provider_id')) {
                $table->dropConstrainedForeignId('delivery_provider_id');
            }
            $cols = array_filter([
                Schema::hasColumn('orders', 'delivery_provider_code') ? 'delivery_provider_code' : null,
                Schema::hasColumn('orders', 'delivery_provider_name') ? 'delivery_provider_name' : null,
                Schema::hasColumn('orders', 'tracking_number') ? 'tracking_number' : null,
                Schema::hasColumn('orders', 'telegram_messages') ? 'telegram_messages' : null,
            ]);
            if ($cols) {
                $table->dropColumn($cols);
            }
        });

        Schema::table('delivery_providers', function (Blueprint $table) {
            $cols = array_filter([
                Schema::hasColumn('delivery_providers', 'shipping_fee') ? 'shipping_fee' : null,
                Schema::hasColumn('delivery_providers', 'estimated_days') ? 'estimated_days' : null,
                Schema::hasColumn('delivery_providers', 'description') ? 'description' : null,
            ]);
            if ($cols) {
                $table->dropColumn($cols);
            }
        });
    }
};

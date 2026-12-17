<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Orders\Models\Order;
use App\Modules\Settings\Models\Setting;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class TelegramAndDeliveryCourierTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_public_delivery_providers_expose_jnt_and_vireak_buntham_at_150_and_checkout_persists_selection(): void
    {
        $providersResp = $this->getJson('/api/v1/delivery-providers');
        $providersResp->assertStatus(200);
        $codes = collect($providersResp->json('data'))->pluck('code')->all();
        $this->assertContains('jnt_cambodia', $codes);
        $this->assertContains('vireak_buntham', $codes);

        foreach ($providersResp->json('data') as $provider) {
            $this->assertSame('1.50', $provider['shipping_fee']);
        }

        $homeResp = $this->getJson('/api/v1/home');
        $homeResp->assertStatus(200);
        $this->assertNotEmpty($homeResp->json('data.delivery_providers'));

        $variant = ProductVariant::where('sku', 'NT-COSRX-SNAIL96-100ML')->firstOrFail();

        // Select Vireak Buntham Express explicitly at checkout ($15.50 + $1.50 = $17.00)
        $checkoutResp = $this->postJson('/api/v1/checkout', [
            'customer_name' => 'Nary Chea',
            'customer_phone' => '+85512998877',
            'shipping_address' => [
                'recipient_name' => 'Nary Chea',
                'recipient_phone' => '+85512998877',
                'address_line_1' => 'Street 2004',
                'city_province' => 'Phnom Penh',
            ],
            'delivery_provider_code' => 'vireak_buntham',
            'payment_method' => 'cod',
            'items' => [
                ['product_variant_id' => $variant->id, 'quantity' => 1],
            ],
        ]);

        $checkoutResp->assertStatus(201)
            ->assertJsonPath('data.delivery_provider.code', 'vireak_buntham')
            ->assertJsonPath('data.delivery_provider.name', 'Vireak Buntham Express')
            ->assertJsonPath('data.financials.shipping_fee', '1.50')
            ->assertJsonPath('data.financials.grand_total', '17.00');

        $orderNumber = $checkoutResp->json('data.order_number');
        $this->getJson("/api/v1/orders/{$orderNumber}/tracking")
            ->assertStatus(200)
            ->assertJsonPath('data.delivery_provider.code', 'vireak_buntham')
            ->assertJsonPath('data.delivery_provider.name', 'Vireak Buntham Express');
    }

    public function test_admin_telegram_settings_test_auto_broadcast_and_inline_confirm_cancel_callbacks(): void
    {
        $superAdmin = User::where('email', 'admin@novatrend.local')->firstOrFail();
        $variant = ProductVariant::where('sku', 'NT-COSRX-SNAIL96-100ML')->firstOrFail();
        $stockBefore = $variant->availableQuantity();

        $msgSeq = 100;
        Http::fake([
            'api.telegram.org/*' => function ($request) use (&$msgSeq) {
                $url = $request->url();
                if (str_contains($url, '/getWebhookInfo')) {
                    return Http::response(['ok' => true, 'result' => ['url' => '']], 200);
                }
                if (str_contains($url, '/answerCallbackQuery')) {
                    return Http::response(['ok' => true, 'result' => true], 200);
                }
                if (str_contains($url, '/sendMessage')) {
                    $msgSeq++;
                    $chatId = $request->data()['chat_id'] ?? 111222;

                    return Http::response([
                        'ok' => true,
                        'result' => [
                            'message_id' => $msgSeq,
                            'chat' => ['id' => is_numeric($chatId) ? (int) $chatId : -100777666],
                        ],
                    ], 200);
                }

                return Http::response(['ok' => true, 'result' => ['message_id' => 201]], 200);
            },
        ]);

        // 1. Admin saves Telegram token, personal chat ID, group ID, channel ID
        $saveResp = $this->actingAs($superAdmin, 'sanctum')
            ->putJson('/api/v1/admin/telegram/settings', [
                'enabled' => true,
                'bot_token' => '987654321:AAFakeTelegramBotTokenForTests',
                'personal_chat_id' => '111222',
                'group_id' => '-100888999',
                'channel_id' => '@novatrend_orders',
                'notify_on_placed' => true,
                'notify_on_paid' => true,
            ]);

        $saveResp->assertStatus(200)
            ->assertJsonPath('data.enabled', true)
            ->assertJsonPath('data.bot_token_configured', true)
            ->assertJsonPath('data.personal_chat_id', '111222')
            ->assertJsonPath('data.group_id', '-100888999')
            ->assertJsonPath('data.channel_id', '@novatrend_orders')
            ->assertJsonPath('data.targets_count', 3);

        // Token must stay masked cleanly on GET settings
        $this->assertStringNotContainsString('987654321:AAFakeTelegramBotTokenForTests', $saveResp->getContent());
        $getResp = $this->actingAs($superAdmin, 'sanctum')->getJson('/api/v1/admin/telegram/settings');
        $getResp->assertStatus(200)->assertJsonPath('data.bot_token_configured', true);
        $this->assertStringNotContainsString('987654321:AAFakeTelegramBotTokenForTests', $getResp->getContent());

        // 2. Test delivery across personal chat, group, and channel
        $testResp = $this->actingAs($superAdmin, 'sanctum')->postJson('/api/v1/admin/telegram/test');
        $testResp->assertStatus(200);
        $this->assertCount(3, $testResp->json('data.results'));
        $this->assertTrue($testResp->json('data.results.0.ok'));
        $this->assertTrue($testResp->json('data.results.1.ok'));
        $this->assertTrue($testResp->json('data.results.2.ok'));

        // 3. Place Order #1 -> auto-sends to all 3 Telegram targets with inline Confirm & Cancel buttons
        $order1Resp = $this->postJson('/api/v1/checkout', [
            'customer_name' => 'Sokha Tel',
            'customer_phone' => '+85512345678',
            'shipping_address' => [
                'recipient_name' => 'Sokha Tel',
                'recipient_phone' => '+85512345678',
                'address_line_1' => 'Street 51',
                'city_province' => 'Phnom Penh',
            ],
            'delivery_provider_code' => 'vireak_buntham',
            'payment_method' => 'cod',
            'items' => [
                ['product_variant_id' => $variant->id, 'quantity' => 1],
            ],
        ]);
        $order1Resp->assertStatus(201);
        $order1Id = $order1Resp->json('data.id');
        $order1 = Order::findOrFail($order1Id);
        $this->assertCount(3, $order1->telegram_messages ?? []);

        Http::assertSent(function ($request) use ($order1Id) {
            if (! str_contains($request->url(), '/sendMessage')) {
                return false;
            }
            $d = $request->data();
            $text = (string) ($d['text'] ?? '');
            $keyboard = $d['reply_markup']['inline_keyboard'][0] ?? [];
            if (! str_contains($text, 'Vireak Buntham Express')) {
                return false;
            }

            return ($keyboard[0]['callback_data'] ?? '') === "ord:confirm:{$order1Id}"
                && ($keyboard[1]['callback_data'] ?? '') === "ord:cancel:{$order1Id}";
        });

        // 4. Reject Telegram webhook with missing/forged secret token
        $this->postJson('/api/v1/webhooks/telegram', ['update_id' => 1])
            ->assertStatus(403);

        // 5. Accept Confirm button click from configured Group chat
        $secret = (string) Setting::getValue('telegram_webhook_secret');
        $confirmWebhook = $this->withHeader('X-Telegram-Bot-Api-Secret-Token', $secret)
            ->postJson('/api/v1/webhooks/telegram', [
                'update_id' => 9001,
                'callback_query' => [
                    'id' => 'cbq-confirm-1',
                    'from' => ['id' => 111222, 'username' => 'sokha_admin'],
                    'message' => [
                        'message_id' => 202,
                        'chat' => ['id' => -100888999, 'type' => 'supergroup'],
                    ],
                    'data' => "ord:confirm:{$order1Id}",
                ],
            ]);

        $confirmWebhook->assertStatus(200)
            ->assertJsonPath('data.handled', true)
            ->assertJsonPath('data.new_status', 'confirmed');
        $this->assertSame('confirmed', $order1->fresh()->order_status);

        // 6. Place Order #2 & click Cancel via Telegram -> releases FEFO reserved stock back to available inventory
        $order2Resp = $this->postJson('/api/v1/checkout', [
            'customer_name' => 'Dara Cancel',
            'customer_phone' => '+85512999000',
            'shipping_address' => [
                'recipient_name' => 'Dara Cancel',
                'recipient_phone' => '+85512999000',
                'address_line_1' => 'Street 200',
                'city_province' => 'Siem Reap',
            ],
            'delivery_provider_code' => 'jnt_cambodia',
            'payment_method' => 'cod',
            'items' => [
                ['product_variant_id' => $variant->id, 'quantity' => 2],
            ],
        ]);
        $order2Resp->assertStatus(201);
        $order2Id = $order2Resp->json('data.id');
        $this->assertSame($stockBefore - 3, $variant->fresh()->availableQuantity());

        $cancelWebhook = $this->withHeader('X-Telegram-Bot-Api-Secret-Token', $secret)
            ->postJson('/api/v1/webhooks/telegram', [
                'update_id' => 9002,
                'callback_query' => [
                    'id' => 'cbq-cancel-2',
                    'from' => ['id' => 111222, 'username' => 'sokha_admin'],
                    'message' => [
                        'message_id' => 301,
                        'chat' => ['id' => 111222, 'type' => 'private'],
                    ],
                    'data' => "ord:cancel:{$order2Id}",
                ],
            ]);

        $cancelWebhook->assertStatus(200)
            ->assertJsonPath('data.handled', true)
            ->assertJsonPath('data.new_status', 'cancelled');
        $this->assertSame('cancelled', Order::findOrFail($order2Id)->order_status);
        $this->assertSame($stockBefore - 1, $variant->fresh()->availableQuantity());

        // 7. Re-clicking already-confirmed order callback clears Telegram spinner idempotently
        $dupClick = $this->withHeader('X-Telegram-Bot-Api-Secret-Token', $secret)
            ->postJson('/api/v1/webhooks/telegram', [
                'update_id' => 9003,
                'callback_query' => [
                    'id' => 'cbq-confirm-dup',
                    'from' => ['id' => 111222, 'username' => 'sokha_admin'],
                    'message' => [
                        'message_id' => 105,
                        'chat' => ['id' => -100888999, 'type' => 'supergroup'],
                    ],
                    'data' => "ord:confirm:{$order1Id}",
                ],
            ]);

        $dupClick->assertStatus(200)
            ->assertJsonPath('data.handled', true)
            ->assertJsonPath('data.already_in_status', true);

        // 8. Admin clicks "🚚 Mark Shipped" in Telegram on confirmed order -> creates VET shipment, commits stock, updates buttons to "🏠 Mark Delivered"
        $shipWebhook = $this->withHeader('X-Telegram-Bot-Api-Secret-Token', $secret)
            ->postJson('/api/v1/webhooks/telegram', [
                'update_id' => 9004,
                'callback_query' => [
                    'id' => 'cbq-ship-1',
                    'from' => ['id' => 111222, 'username' => 'sokha_admin'],
                    'message' => [
                        'message_id' => 105,
                        'chat' => ['id' => -100888999, 'type' => 'supergroup'],
                    ],
                    'data' => "ord:ship:{$order1Id}",
                ],
            ]);

        $shipWebhook->assertStatus(200)
            ->assertJsonPath('data.handled', true)
            ->assertJsonPath('data.new_status', 'shipped');
        $shippedOrder1 = $order1->fresh(['shipments']);
        $this->assertSame('shipped', $shippedOrder1->order_status);
        $this->assertStringStartsWith('VET-', (string) $shippedOrder1->tracking_number);
        $this->assertCount(1, $shippedOrder1->shipments);

        Http::assertSent(function ($request) use ($order1Id) {
            if (! str_contains($request->url(), '/editMessageText')) {
                return false;
            }
            $keyboard = $request->data()['reply_markup']['inline_keyboard'][0] ?? [];

            return count($keyboard) === 1
                && ($keyboard[0]['callback_data'] ?? '') === "ord:deliver:{$order1Id}";
        });

        // 9. Admin clicks "🏠 Mark Delivered" in Telegram -> marks shipment & order delivered, clears buttons
        $deliverWebhook = $this->withHeader('X-Telegram-Bot-Api-Secret-Token', $secret)
            ->postJson('/api/v1/webhooks/telegram', [
                'update_id' => 9005,
                'callback_query' => [
                    'id' => 'cbq-deliver-1',
                    'from' => ['id' => 111222, 'username' => 'sokha_admin'],
                    'message' => [
                        'message_id' => 105,
                        'chat' => ['id' => -100888999, 'type' => 'supergroup'],
                    ],
                    'data' => "ord:deliver:{$order1Id}",
                ],
            ]);

        $deliverWebhook->assertStatus(200)
            ->assertJsonPath('data.handled', true)
            ->assertJsonPath('data.new_status', 'delivered');
        $deliveredOrder1 = $order1->fresh(['shipments']);
        $this->assertSame('delivered', $deliveredOrder1->order_status);
        $this->assertNotNull($deliveredOrder1->delivered_at);
        $this->assertSame('delivered', $deliveredOrder1->shipments->first()?->status);

        Http::assertSent(function ($request) use ($deliveredOrder1) {
            if (! str_contains($request->url(), '/editMessageText')) {
                return false;
            }
            $data = $request->data();
            $text = (string) ($data['text'] ?? '');
            $buttons = $data['reply_markup']['inline_keyboard'] ?? null;

            return str_contains($text, 'ORDER DELIVERED')
                && str_contains($text, (string) $deliveredOrder1->tracking_number)
                && is_array($buttons)
                && count($buttons) === 0;
        });

        // Verify public tracking API reflects Delivered + tracking #
        $this->getJson("/api/v1/orders/{$deliveredOrder1->order_number}/tracking")
            ->assertStatus(200)
            ->assertJsonPath('data.order_status', 'delivered')
            ->assertJsonPath('data.tracking_number', $deliveredOrder1->tracking_number);

        // 10. Admin settings exposes webhook_status cleanly
        $statusResp = $this->actingAs($superAdmin, 'sanctum')->getJson('/api/v1/admin/telegram/settings');
        $statusResp->assertStatus(200)
            ->assertJsonPath('data.webhook_status.has_webhook', false);
    }
}

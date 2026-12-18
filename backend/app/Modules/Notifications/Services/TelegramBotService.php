<?php

namespace App\Modules\Notifications\Services;

use App\Models\User;
use App\Modules\Delivery\Models\DeliveryProvider;
use App\Modules\Delivery\Services\DeliveryService;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Services\OrderService;
use App\Modules\Settings\Models\Setting;
use DomainException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class TelegramBotService
{
    public const SENSITIVE_KEYS = [
        'telegram_bot_token',
        'telegram_webhook_secret',
    ];

    /**
     * Resolve effective Telegram configuration (DB Settings override env fallbacks).
     */
    public function getConfig(): array
    {
        $enabled = Setting::where('key', 'telegram_enabled')->exists()
            ? (bool) Setting::getValue('telegram_enabled', false)
            : (bool) config('services.telegram.enabled', false);

        $botToken = trim((string) Setting::getValue('telegram_bot_token', ''));
        if ($botToken === '') {
            $botToken = trim((string) config('services.telegram.bot_token', ''));
        }

        $personalChatId = trim((string) Setting::getValue('telegram_personal_chat_id', ''));
        if ($personalChatId === '') {
            $personalChatId = trim((string) config('services.telegram.personal_chat_id', ''));
        }

        $groupId = trim((string) Setting::getValue('telegram_group_id', ''));
        if ($groupId === '') {
            $groupId = trim((string) config('services.telegram.group_id', ''));
        }

        $channelId = trim((string) Setting::getValue('telegram_channel_id', ''));
        if ($channelId === '') {
            $channelId = trim((string) config('services.telegram.channel_id', ''));
        }

        $notifyOnPlaced = Setting::where('key', 'telegram_notify_on_placed')->exists()
            ? (bool) Setting::getValue('telegram_notify_on_placed', true)
            : true;

        $notifyOnPaid = Setting::where('key', 'telegram_notify_on_paid')->exists()
            ? (bool) Setting::getValue('telegram_notify_on_paid', true)
            : true;

        $webhookSecret = trim((string) Setting::getValue('telegram_webhook_secret', ''));
        if ($webhookSecret === '') {
            $webhookSecret = trim((string) config('services.telegram.webhook_secret', ''));
        }
        if ($webhookSecret === '') {
            $webhookSecret = Str::random(36);
            Setting::updateOrCreate(
                ['key' => 'telegram_webhook_secret'],
                [
                    'value' => $webhookSecret,
                    'type' => 'string',
                    'group' => 'telegram',
                    'description' => 'Secret token sent by Telegram webhook header',
                    'is_public' => false,
                ]
            );
            Cache::forget('setting:telegram_webhook_secret');
        }

        return [
            'enabled' => $enabled,
            'bot_token' => $botToken,
            'personal_chat_id' => $personalChatId,
            'group_id' => $groupId,
            'channel_id' => $channelId,
            'notify_on_placed' => $notifyOnPlaced,
            'notify_on_paid' => $notifyOnPaid,
            'webhook_secret' => $webhookSecret,
            'api_base_url' => rtrim((string) config('services.telegram.api_base_url', 'https://api.telegram.org'), '/'),
            'timeout_seconds' => max(3, (int) config('services.telegram.timeout_seconds', 10)),
        ];
    }

    /**
     * Return safe masked Telegram settings for the Admin UI.
     */
    public function getMaskedPublicConfig(): array
    {
        $cfg = $this->getConfig();
        $token = $cfg['bot_token'];
        $masked = '';
        if ($token !== '') {
            $masked = strlen($token) > 10
                ? substr($token, 0, 6).'••••••'.substr($token, -4)
                : '••••••';
        }

        $appUrl = rtrim((string) config('app.url', 'http://localhost:8080'), '/');

        return [
            'enabled' => $cfg['enabled'],
            'bot_token_configured' => $token !== '',
            'bot_token_masked' => $masked,
            'personal_chat_id' => $cfg['personal_chat_id'],
            'group_id' => $cfg['group_id'],
            'channel_id' => $cfg['channel_id'],
            'notify_on_placed' => $cfg['notify_on_placed'],
            'notify_on_paid' => $cfg['notify_on_paid'],
            'webhook_url' => "{$appUrl}/api/v1/webhooks/telegram",
            'webhook_secret_configured' => $cfg['webhook_secret'] !== '',
            'targets_count' => count($this->resolveTargets($cfg)),
        ];
    }

    /**
     * Resolve deduplicated target destinations from Personal Chat, Group, and Channel IDs.
     *
     * @return array<int, array{target: string, chat_id: string}>
     */
    public function resolveTargets(?array $config = null): array
    {
        $cfg = $config ?? $this->getConfig();
        $sources = [
            'personal' => $cfg['personal_chat_id'],
            'group' => $cfg['group_id'],
            'channel' => $cfg['channel_id'],
        ];

        $targets = [];
        $seen = [];

        foreach ($sources as $targetType => $raw) {
            foreach (explode(',', (string) $raw) as $part) {
                $chatId = trim($part);
                if ($chatId === '') {
                    continue;
                }
                $key = strtolower($chatId);
                if (isset($seen[$key])) {
                    continue;
                }
                $seen[$key] = true;
                $targets[] = [
                    'target' => $targetType,
                    'chat_id' => $chatId,
                ];
            }
        }

        return $targets;
    }

    /**
     * Check whether an incoming Telegram webhook secret matches the configured secret.
     */
    public function verifyWebhookSecret(?string $incomingHeader): bool
    {
        $expected = $this->getConfig()['webhook_secret'];
        if ($expected === '' || ! is_string($incomingHeader) || $incomingHeader === '') {
            return false;
        }

        return hash_equals($expected, $incomingHeader);
    }

    /**
     * Handle an order lifecycle event from SendOrderNotificationJob.
     */
    public function notifyOrderEvent(Order $order, string $eventType): void
    {
        $cfg = $this->getConfig();
        if (! $cfg['enabled'] || $cfg['bot_token'] === '') {
            return;
        }

        $targets = $this->resolveTargets($cfg);
        if (empty($targets)) {
            return;
        }

        $order->loadMissing(['items', 'payments', 'deliveryProvider', 'shipments.provider']);
        $tracked = is_array($order->telegram_messages) ? $order->telegram_messages : [];

        if ($eventType === 'order_placed') {
            if (! $cfg['notify_on_placed']) {
                return;
            }
            if (! empty($tracked)) {
                $this->syncOrderMessages($order, $cfg);
                return;
            }

            $sent = $this->broadcastOrderCard($order, $cfg, $targets);
            if (! empty($sent)) {
                $order->forceFill(['telegram_messages' => $sent])->saveQuietly();
            }

            return;
        }

        if ($eventType === 'payment_paid') {
            if (! $cfg['notify_on_paid']) {
                return;
            }
            if (empty($tracked)) {
                $sent = $this->broadcastOrderCard($order, $cfg, $targets);
                if (! empty($sent)) {
                    $order->forceFill(['telegram_messages' => $sent])->saveQuietly();
                }

                return;
            }

            $this->syncOrderMessages($order, $cfg);

            return;
        }

        if (! empty($tracked)) {
            $this->syncOrderMessages($order, $cfg);
        }
    }

    /**
     * Format clean HTML message + inline confirm/cancel buttons for an order.
     *
     * @return array{text: string, reply_markup: array<string, mixed>}
     */
    public function buildOrderCard(Order $order): array
    {
        $order->loadMissing(['items', 'payments', 'deliveryProvider', 'shipments.provider']);

        $status = strtolower((string) $order->order_status);
        $paymentStatus = strtolower((string) $order->payment_status);

        $header = match ($status) {
            'confirmed' => '✅ <b>ORDER CONFIRMED</b>',
            'processing' => '⚙️ <b>ORDER PROCESSING</b>',
            'packed' => '📦 <b>ORDER PACKED</b>',
            'shipped' => '🚚 <b>ORDER SHIPPED</b>',
            'delivered' => '🏠 <b>ORDER DELIVERED</b>',
            'cancelled' => '❌ <b>ORDER CANCELLED</b>',
            'returned' => '↩️ <b>ORDER RETURNED</b>',
            default => '🛍️ <b>NEW NOVATREND ORDER</b>',
        };

        $courierName = $order->delivery_provider_name
            ?? $order->deliveryProvider?->name
            ?? $order->shipments->first()?->provider?->name
            ?? 'Standard Delivery';
        $trackingNo = $order->tracking_number ?? $order->shipments->first()?->tracking_number;

        $paymentLabel = match ($order->payment_method) {
            'aba_payway' => 'ABA PayWay (KHQR / Card)',
            'cod' => 'Cash on Delivery (COD)',
            'bakong_khqr' => 'Bakong KHQR',
            default => strtoupper((string) $order->payment_method),
        };

        $addr = is_array($order->shipping_address_snapshot) ? $order->shipping_address_snapshot : [];
        $addressLine = trim(implode(', ', array_filter([
            $addr['address_line_1'] ?? null,
            $addr['district'] ?? null,
            $addr['city_province'] ?? null,
        ])));

        $lines = [
            $header,
            'Order: <code>'.$this->esc($order->order_number).'</code>',
            '',
            '<b>Track Status:</b> '.ucfirst($status).'  •  <b>Payment:</b> '.ucfirst($paymentStatus),
            '<b>Method:</b> '.$this->esc($paymentLabel),
            '<b>Delivery:</b> '.$this->esc($courierName).' ($'.$this->esc(number_format((float) $order->shipping_fee, 2)).')',
        ];

        if (! empty($trackingNo)) {
            $lines[] = '<b>Tracking #:</b> <code>'.$this->esc($trackingNo).'</code>';
        }

        $lines[] = '';
        $lines[] = '<b>Customer:</b> '.$this->esc($order->customer_name);
        if (! empty($order->customer_phone)) {
            $lines[] = '<b>Phone:</b> <code>'.$this->esc($order->customer_phone).'</code>';
        }
        if ($addressLine !== '') {
            $lines[] = '<b>Address:</b> '.$this->esc($addressLine);
        }

        $lines[] = '';
        $lines[] = '<b>Items:</b>';
        foreach ($order->items as $item) {
            $pattern = '/\s*[\[(]\s*(?:dev\s*(?:seed|sample|customer)|development\s*seed(?:\s*data)?|dev)\s*[\])]\s*/i';
            $productName = trim((string) preg_replace($pattern, ' ', (string) $item->product_name_snapshot));
            $variantName = trim((string) preg_replace($pattern, ' ', (string) $item->variant_name_snapshot));
            $lines[] = sprintf(
                '• %s (%s) × %d — <b>$%s</b>',
                $this->esc($productName),
                $this->esc($variantName),
                (int) $item->quantity,
                number_format((float) $item->line_total, 2)
            );
        }

        $lines[] = '';
        $lines[] = 'Subtotal: $'.number_format((float) $order->subtotal, 2);
        if ((float) $order->discount_total > 0) {
            $lines[] = 'Discount: -$'.number_format((float) $order->discount_total, 2);
        }
        $lines[] = 'Delivery ('.$this->esc($courierName).'): $'.number_format((float) $order->shipping_fee, 2);
        $lines[] = sprintf(
            '<b>Grand Total: $%s (%s ៛)</b>',
            number_format((float) $order->grand_total, 2),
            number_format((float) $order->grand_total_khr, 0)
        );

        if ($status === 'cancelled' && ! empty($order->cancellation_reason)) {
            $lines[] = '';
            $lines[] = '<b>Reason:</b> '.$this->esc($order->cancellation_reason);
        }

        if ($order->placed_at) {
            $lines[] = '';
            $lines[] = '<i>Placed '.$order->placed_at->timezone('Asia/Phnom_Penh')->format('d M Y, H:i').' ICT</i>';
        }
        if ($order->shipped_at) {
            $lines[] = '<i>Shipped '.$order->shipped_at->timezone('Asia/Phnom_Penh')->format('d M Y, H:i').' ICT</i>';
        }
        if ($order->delivered_at) {
            $lines[] = '<i>Delivered '.$order->delivered_at->timezone('Asia/Phnom_Penh')->format('d M Y, H:i').' ICT</i>';
        }

        $buttons = [];
        $row = [];
        if ($order->canTransitionTo('confirmed')) {
            $row[] = [
                'text' => '✅ Confirm Order',
                'callback_data' => "ord:confirm:{$order->id}",
            ];
        } elseif (in_array($status, ['confirmed', 'processing', 'packed'], true)) {
            if ($order->payment_method === 'cod' || $paymentStatus === 'paid') {
                $row[] = [
                    'text' => '🚚 Mark Shipped',
                    'callback_data' => "ord:ship:{$order->id}",
                ];
            }
        } elseif ($status === 'shipped') {
            $row[] = [
                'text' => '🏠 Mark Delivered',
                'callback_data' => "ord:deliver:{$order->id}",
            ];
        }

        if ($order->canTransitionTo('cancelled') && $status !== 'shipped') {
            $row[] = [
                'text' => '❌ Cancel Order',
                'callback_data' => "ord:cancel:{$order->id}",
            ];
        }
        if (! empty($row)) {
            $buttons[] = $row;
        }

        return [
            'text' => implode("\n", $lines),
            'reply_markup' => [
                'inline_keyboard' => $buttons,
            ],
        ];
    }

    /**
     * Broadcast an order card to all configured Telegram destinations.
     *
     * @param  array<int, array{target: string, chat_id: string}>  $targets
     * @return array<int, array{target: string, chat_id: string, message_id: int}>
     */
    private function broadcastOrderCard(Order $order, array $cfg, array $targets): array
    {
        $card = $this->buildOrderCard($order);
        $saved = [];

        foreach ($targets as $item) {
            $resp = $this->callApi($cfg, 'sendMessage', [
                'chat_id' => $item['chat_id'],
                'text' => $card['text'],
                'parse_mode' => 'HTML',
                'disable_web_page_preview' => true,
                'reply_markup' => $card['reply_markup'],
            ]);

            $msgId = $resp['result']['message_id'] ?? null;
            if (($resp['ok'] ?? false) && is_numeric($msgId)) {
                $saved[] = [
                    'target' => $item['target'],
                    'chat_id' => (string) ($resp['result']['chat']['id'] ?? $item['chat_id']),
                    'message_id' => (int) $msgId,
                ];
            } else {
                Log::warning('Telegram sendMessage failed', [
                    'order_number' => $order->order_number,
                    'target' => $item['target'],
                    'chat_id' => $item['chat_id'],
                    'error' => $resp['description'] ?? 'Unknown Telegram API error',
                ]);
            }
        }

        return $saved;
    }

    /**
     * Edit all tracked Telegram messages for an order when status/payment/shipment updates.
     */
    public function syncOrderMessages(Order $order, ?array $config = null): void
    {
        $cfg = $config ?? $this->getConfig();
        if (! $cfg['enabled'] || $cfg['bot_token'] === '') {
            return;
        }

        $tracked = is_array($order->telegram_messages) ? $order->telegram_messages : [];
        if (empty($tracked)) {
            return;
        }

        $card = $this->buildOrderCard($order);

        foreach ($tracked as $msg) {
            $chatId = $msg['chat_id'] ?? null;
            $messageId = $msg['message_id'] ?? null;
            if (! $chatId || ! $messageId) {
                continue;
            }

            $this->callApi($cfg, 'editMessageText', [
                'chat_id' => $chatId,
                'message_id' => (int) $messageId,
                'text' => $card['text'],
                'parse_mode' => 'HTML',
                'disable_web_page_preview' => true,
                'reply_markup' => $card['reply_markup'],
            ]);
        }
    }

    /**
     * Send test verification messages to every configured Telegram destination.
     *
     * @return array<int, array<string, mixed>>
     */
    public function sendTestMessages(): array
    {
        $cfg = $this->getConfig();
        if ($cfg['bot_token'] === '') {
            throw new DomainException('Please configure a Telegram Bot Token first.');
        }

        $targets = $this->resolveTargets($cfg);
        if (empty($targets)) {
            throw new DomainException('Enter at least one Personal Chat ID, Group ID, or Channel ID.');
        }

        $text = implode("\n", [
            '🌿 <b>NovaTrend Skin — Telegram Bot Connected</b>',
            '',
            'Orders with <b>J&amp;T Express Cambodia ($1.50)</b> &amp; <b>Vireak Buntham Express ($1.50)</b> will appear here automatically with inline Confirm, Cancel, Ship &amp; Deliver buttons.',
            '<i>Sent at '.now('Asia/Phnom_Penh')->format('d M Y, H:i:s').' ICT</i>',
        ]);

        $results = [];
        foreach ($targets as $item) {
            $resp = $this->callApi($cfg, 'sendMessage', [
                'chat_id' => $item['chat_id'],
                'text' => $text,
                'parse_mode' => 'HTML',
            ]);

            $results[] = [
                'target' => $item['target'],
                'chat_id' => $item['chat_id'],
                'ok' => (bool) ($resp['ok'] ?? false),
                'message_id' => $resp['result']['message_id'] ?? null,
                'error' => ($resp['ok'] ?? false) ? null : ($resp['description'] ?? 'Delivery failed'),
            ];
        }

        return $results;
    }

    /**
     * Query Telegram getWebhookInfo safely to inspect live webhook vs polling mode.
     *
     * @return array{ok: bool, has_webhook: bool, webhook_url: string, webhook_host: ?string, pending_update_count: int, last_error_message: ?string}
     */
    public function getWebhookStatus(): array
    {
        $cfg = $this->getConfig();
        if ($cfg['bot_token'] === '') {
            return [
                'ok' => false,
                'has_webhook' => false,
                'webhook_url' => '',
                'webhook_host' => null,
                'pending_update_count' => 0,
                'last_error_message' => 'Bot token not configured',
            ];
        }

        $quickCfg = $cfg;
        $quickCfg['timeout_seconds'] = 12;
        $resp = $this->callApi($quickCfg, 'getWebhookInfo', []);
        $result = is_array($resp['result'] ?? null) ? $resp['result'] : [];
        $url = trim((string) ($result['url'] ?? ''));

        return [
            'ok' => (bool) ($resp['ok'] ?? false),
            'has_webhook' => $url !== '',
            'webhook_url' => $url,
            'webhook_host' => $url !== '' ? (parse_url($url, PHP_URL_HOST) ?: null) : null,
            'pending_update_count' => (int) ($result['pending_update_count'] ?? 0),
            'last_error_message' => ! empty($result['last_error_message'])
                ? (string) $result['last_error_message']
                : null,
        ];
    }

    /**
     * Disable any registered Telegram webhook so real-time local getUpdates long-polling works.
     */
    public function deleteWebhook(bool $dropPendingUpdates = false): array
    {
        $cfg = $this->getConfig();
        if ($cfg['bot_token'] === '') {
            throw new DomainException('Please configure and save your Telegram Bot Token first.');
        }

        $resp = $this->callApi($cfg, 'deleteWebhook', [
            'drop_pending_updates' => $dropPendingUpdates,
        ]);

        if (! ($resp['ok'] ?? false)) {
            throw new DomainException($resp['description'] ?? 'Telegram rejected deleting webhook.');
        }

        return [
            'ok' => true,
            'description' => $resp['description'] ?? 'Webhook disabled; real-time local polling active.',
        ];
    }

    /**
     * Register the Laravel webhook URL with Telegram Bot API.
     */
    public function registerWebhook(?string $customUrl = null): array
    {
        $cfg = $this->getConfig();
        if ($cfg['bot_token'] === '') {
            throw new DomainException('Please configure and save your Telegram Bot Token first.');
        }

        $appUrl = rtrim((string) config('app.url', 'http://localhost:8080'), '/');
        $webhookUrl = $customUrl ? trim($customUrl) : "{$appUrl}/api/v1/webhooks/telegram";

        $resp = $this->callApi($cfg, 'setWebhook', [
            'url' => $webhookUrl,
            'secret_token' => $cfg['webhook_secret'],
            'allowed_updates' => ['callback_query', 'message'],
        ]);

        if (! ($resp['ok'] ?? false)) {
            throw new DomainException($resp['description'] ?? 'Telegram rejected webhook registration.');
        }

        return [
            'ok' => true,
            'webhook_url' => $webhookUrl,
            'description' => $resp['description'] ?? 'Webhook registered successfully',
        ];
    }

    /**
     * Pull pending Telegram button clicks via getUpdates (supports short HTTP checks and real-time long polling).
     */
    public function pollAndProcessUpdates(int $longPollSeconds = 0): array
    {
        $cfg = $this->getConfig();
        if ($cfg['bot_token'] === '') {
            throw new DomainException('Please configure a Telegram Bot Token first.');
        }

        $timeout = max(0, min(25, $longPollSeconds));
        $lock = Cache::lock('telegram:poll:active', $timeout + 15);
        if (! $lock->get()) {
            return [
                'fetched' => 0,
                'processed' => [],
                'live_listener_active' => true,
            ];
        }

        try {
            $offset = (int) Setting::getValue('telegram_last_update_id', 0);
            $params = [
                'limit' => 50,
                'allowed_updates' => ['callback_query'],
            ];
            if ($timeout > 0) {
                $params['timeout'] = $timeout;
            }
            if ($offset > 0) {
                $params['offset'] = $offset + 1;
            }

            $callCfg = $cfg;
            if ($timeout > 0) {
                $callCfg['timeout_seconds'] = max((int) $cfg['timeout_seconds'], $timeout + 10);
            }

            $resp = $this->callApi($callCfg, 'getUpdates', $params);
            if (! ($resp['ok'] ?? false)) {
                $errorCode = (int) ($resp['error_code'] ?? 0);
                if ($errorCode === 409) {
                    if ($timeout > 0) {
                        return [
                            'fetched' => 0,
                            'processed' => [],
                            'webhook_active' => true,
                        ];
                    }

                    throw new DomainException(
                        'An HTTPS webhook is currently active on this Telegram bot. Disable the webhook for local live polling or wait for webhook callbacks.'
                    );
                }

                throw new DomainException($resp['description'] ?? 'Unable to fetch updates from Telegram.');
            }

            $updates = is_array($resp['result'] ?? null) ? $resp['result'] : [];
            $processed = [];
            $maxUpdateId = $offset;

            foreach ($updates as $update) {
                if (! is_array($update)) {
                    continue;
                }
                $uid = (int) ($update['update_id'] ?? 0);
                if ($uid > $maxUpdateId) {
                    $maxUpdateId = $uid;
                }
                $res = $this->processWebhookUpdate($update);
                $processed[] = $res;
            }

            if ($maxUpdateId > $offset) {
                Setting::updateOrCreate(
                    ['key' => 'telegram_last_update_id'],
                    [
                        'value' => (string) $maxUpdateId,
                        'type' => 'integer',
                        'group' => 'telegram',
                        'description' => 'Last processed Telegram getUpdates offset ID',
                        'is_public' => false,
                    ]
                );
                Cache::forget('setting:telegram_last_update_id');
            }

            return [
                'fetched' => count($updates),
                'processed' => $processed,
                'live_listener_active' => false,
            ];
        } finally {
            optional($lock)->release();
        }
    }

    /**
     * Process an incoming Telegram webhook update (inline Confirm / Cancel callback buttons).
     */
    public function processWebhookUpdate(array $update): array
    {
        $callback = $update['callback_query'] ?? null;
        if (! is_array($callback)) {
            return ['handled' => false, 'reason' => 'No callback_query in update'];
        }

        $cfg = $this->getConfig();
        if ($cfg['bot_token'] === '') {
            return ['handled' => false, 'reason' => 'Telegram bot token not configured'];
        }

        $callbackId = (string) ($callback['id'] ?? '');
        $data = (string) ($callback['data'] ?? '');
        $chatId = isset($callback['message']['chat']['id']) ? (string) $callback['message']['chat']['id'] : '';
        $messageId = isset($callback['message']['message_id']) ? (int) $callback['message']['message_id'] : 0;
        $chatUsername = isset($callback['message']['chat']['username']) ? '@'.ltrim((string) $callback['message']['chat']['username'], '@') : '';
        $fromId = isset($callback['from']['id']) ? (string) $callback['from']['id'] : '';
        $actorUsername = ! empty($callback['from']['username'])
            ? '@'.$callback['from']['username']
            : trim((string) ($callback['from']['first_name'] ?? 'Admin'));

        if (! preg_match('/^ord:(confirm|cancel|ship|deliver):(\d+)$/', $data, $matches)) {
            Log::info('Telegram callback ignored (unsupported payload)', [
                'chat_id' => $chatId,
                'from_id' => $fromId,
                'data' => $data,
            ]);
            if ($this->isAuthorizedCallbackSource($cfg, $chatId, $chatUsername, $fromId)) {
                $this->callApi($cfg, 'answerCallbackQuery', [
                    'callback_query_id' => $callbackId,
                    'text' => 'Unsupported button action.',
                ]);
            }

            return ['handled' => false, 'reason' => 'Unsupported callback_data'];
        }

        $action = $matches[1];
        $orderId = (int) $matches[2];
        $order = Order::find($orderId);

        if (! $order) {
            Log::warning('Telegram callback order not found', [
                'order_id' => $orderId,
                'chat_id' => $chatId,
            ]);
            if ($this->isAuthorizedCallbackSource($cfg, $chatId, $chatUsername, $fromId)) {
                $this->callApi($cfg, 'answerCallbackQuery', [
                    'callback_query_id' => $callbackId,
                    'text' => "Order #{$orderId} was not found.",
                    'show_alert' => true,
                ]);
            }

            return ['handled' => false, 'reason' => 'Order not found'];
        }

        // Verify interaction originated from configured destinations or a bot-tracked card for this order
        if (! $this->isAuthorizedCallbackSource($cfg, $chatId, $chatUsername, $fromId, $order, $messageId)) {
            Log::warning('Telegram callback rejected (unauthorized chat)', [
                'order_number' => $order->order_number,
                'chat_id' => $chatId,
                'from_id' => $fromId,
                'message_id' => $messageId,
            ]);
            $this->callApi($cfg, 'answerCallbackQuery', [
                'callback_query_id' => $callbackId,
                'text' => 'Unauthorized chat. Configure this chat ID in NovaTrend Admin Settings.',
                'show_alert' => true,
            ]);

            return ['handled' => false, 'reason' => 'Unauthorized chat source'];
        }

        $targetStatus = match ($action) {
            'confirm' => 'confirmed',
            'ship' => 'shipped',
            'deliver' => 'delivered',
            default => 'cancelled',
        };
        if (strtolower((string) $order->order_status) === $targetStatus) {
            $this->callApi($cfg, 'answerCallbackQuery', [
                'callback_query_id' => $callbackId,
                'text' => "✅ Order {$order->order_number} is already {$targetStatus}.",
                'show_alert' => false,
            ]);
            $this->syncOrderMessages($order->fresh(['items', 'payments', 'deliveryProvider', 'shipments.provider']), $cfg);

            return [
                'handled' => true,
                'order_number' => $order->order_number,
                'new_status' => $order->order_status,
                'already_in_status' => true,
            ];
        }

        $staff = $this->resolveActionStaffUser();
        if (! $staff) {
            $this->callApi($cfg, 'answerCallbackQuery', [
                'callback_query_id' => $callbackId,
                'text' => 'No active staff account found to record status transition.',
                'show_alert' => true,
            ]);

            return ['handled' => false, 'reason' => 'No staff actor available'];
        }

        try {
            $toast = '';
            if ($action === 'ship') {
                $updated = $this->markOrderShippedFromTelegram($order, $staff, $actorUsername);
                $waybill = $updated->tracking_number ?: $updated->shipments->first()?->tracking_number;
                $toast = $waybill
                    ? "🚚 Order {$updated->order_number} shipped (#{$waybill})!"
                    : "🚚 Order {$updated->order_number} marked shipped!";
            } elseif ($action === 'deliver') {
                $updated = $this->markOrderDeliveredFromTelegram($order, $staff, $actorUsername);
                $toast = "🏠 Order {$updated->order_number} delivered!";
            } else {
                $comment = $action === 'confirm'
                    ? "Order confirmed via Telegram Bot ({$actorUsername})"
                    : "Order cancelled via Telegram Bot ({$actorUsername})";

                $updated = app(OrderService::class)->updateOrderStatus(
                    $order,
                    $targetStatus,
                    $staff,
                    $comment,
                    $action === 'cancel' ? "Cancelled via Telegram Bot ({$actorUsername})" : null
                );

                $toast = $action === 'confirm'
                    ? "✅ Order {$updated->order_number} confirmed!"
                    : "❌ Order {$updated->order_number} cancelled & stock released.";
            }

            $this->callApi($cfg, 'answerCallbackQuery', [
                'callback_query_id' => $callbackId,
                'text' => $toast,
                'show_alert' => false,
            ]);

            // Sync all tracked messages immediately across DM, Group & Channel
            $this->syncOrderMessages($updated, $cfg);

            Log::info('Telegram callback processed order transition', [
                'order_number' => $updated->order_number,
                'new_status' => $updated->order_status,
                'actor' => $actorUsername,
            ]);

            return [
                'handled' => true,
                'order_number' => $updated->order_number,
                'new_status' => $updated->order_status,
                'tracking_number' => $updated->tracking_number,
            ];
        } catch (DomainException $e) {
            $this->callApi($cfg, 'answerCallbackQuery', [
                'callback_query_id' => $callbackId,
                'text' => $e->getMessage(),
                'show_alert' => true,
            ]);
            // Still sync card so stale buttons disappear if already updated in web admin
            $this->syncOrderMessages($order->fresh(['items', 'payments', 'deliveryProvider', 'shipments.provider']), $cfg);

            return [
                'handled' => false,
                'order_number' => $order->order_number,
                'reason' => $e->getMessage(),
            ];
        }
    }

    private function markOrderShippedFromTelegram(Order $order, User $staff, string $actorUsername): Order
    {
        $currentStatus = strtolower((string) $order->order_status);
        if (! in_array($currentStatus, ['confirmed', 'processing', 'packed'], true)) {
            throw new DomainException("Confirm order {$order->order_number} before marking as shipped.");
        }

        if ($order->payment_method !== 'cod' && $order->payment_status !== 'paid') {
            throw new DomainException('Online payment must be verified as paid before shipping.');
        }

        $deliveryService = app(DeliveryService::class);
        $existingShipment = $order->shipments()->latest('id')->first();
        $trackingNo = trim((string) ($existingShipment?->tracking_number ?: $order->tracking_number ?: $this->generateWaybillNumber($order)));

        if ($existingShipment) {
            $deliveryService->updateShipmentStatus(
                $existingShipment,
                'in_transit',
                $staff,
                'Phnom Penh Courier Dispatch',
                "Shipment dispatched via Telegram Bot ({$actorUsername})",
                $trackingNo
            );
        } else {
            $providerId = $order->delivery_provider_id
                ?? DeliveryProvider::where('is_active', true)->orderBy('id')->value('id');

            if ($providerId) {
                $deliveryService->createShipment([
                    'order_id' => $order->id,
                    'delivery_provider_id' => $providerId,
                    'tracking_number' => $trackingNo,
                    'status' => 'in_transit',
                    'shipping_fee' => $order->shipping_fee,
                    'location' => 'NovaTrend Phnom Penh Warehouse',
                    'notes' => "Shipment dispatched via Telegram Bot ({$actorUsername})",
                ], $staff);
            } else {
                $orderService = app(OrderService::class);
                if (in_array($currentStatus, ['confirmed', 'processing'], true)) {
                    $order = $orderService->updateOrderStatus($order, 'packed', $staff, "Packed for dispatch via Telegram Bot ({$actorUsername})");
                }
                $orderService->updateOrderStatus($order, 'shipped', $staff, "Dispatched via Telegram Bot ({$actorUsername})");
            }
        }

        return $order->fresh(['items', 'payments', 'deliveryProvider', 'shipments.provider']);
    }

    private function markOrderDeliveredFromTelegram(Order $order, User $staff, string $actorUsername): Order
    {
        $currentStatus = strtolower((string) $order->order_status);
        if ($currentStatus !== 'shipped') {
            throw new DomainException("Mark order {$order->order_number} as shipped before marking delivered.");
        }

        $existingShipment = $order->shipments()->latest('id')->first();
        if ($existingShipment) {
            app(DeliveryService::class)->updateShipmentStatus(
                $existingShipment,
                'delivered',
                $staff,
                'Customer Delivery Address',
                "Delivered via Telegram Bot ({$actorUsername})"
            );
        } else {
            app(OrderService::class)->updateOrderStatus(
                $order,
                'delivered',
                $staff,
                "Order delivered via Telegram Bot ({$actorUsername})"
            );
        }

        return $order->fresh(['items', 'payments', 'deliveryProvider', 'shipments.provider']);
    }

    private function generateWaybillNumber(Order $order): string
    {
        $code = strtolower((string) ($order->delivery_provider_code ?? $order->deliveryProvider?->code ?? ''));
        $prefix = match ($code) {
            'jnt_cambodia' => 'JNT',
            'vireak_buntham' => 'VET',
            default => strtoupper(substr(preg_replace('/[^a-zA-Z0-9]/', '', $code), 0, 3) ?: 'NTR'),
        };

        $orderRef = trim((string) $order->order_number);
        if (str_starts_with($orderRef, 'NT-')) {
            return $prefix.'-'.substr($orderRef, 3);
        }

        return "{$prefix}-{$orderRef}";
    }

    private function isAuthorizedCallbackSource(
        array $cfg,
        string $chatId,
        string $chatUsername,
        string $fromId,
        ?Order $order = null,
        int $messageId = 0
    ): bool {
        $configured = array_map(fn ($t) => strtolower($t['chat_id']), $this->resolveTargets($cfg));

        if (! empty($configured)) {
            foreach ([$chatId, $chatUsername, $fromId] as $candidate) {
                $norm = strtolower(trim($candidate));
                if ($norm !== '' && in_array($norm, $configured, true)) {
                    return true;
                }
            }
        }

        // Also accept clicks originating directly from a tracked message sent by our bot for this order
        if ($order && $chatId !== '' && $messageId > 0 && is_array($order->telegram_messages)) {
            foreach ($order->telegram_messages as $tracked) {
                $trackedChat = (string) ($tracked['chat_id'] ?? '');
                $trackedMsgId = (int) ($tracked['message_id'] ?? 0);
                if ($trackedMsgId === $messageId && $trackedChat !== '' && strtolower($trackedChat) === strtolower($chatId)) {
                    return true;
                }
            }
        }

        return false;
    }

    private function resolveActionStaffUser(): ?User
    {
        return User::query()
            ->where('user_type', 'staff')
            ->where('status', 'active')
            ->orderBy('id')
            ->first();
    }

    private function callApi(array $cfg, string $method, array $payload): array
    {
        $url = "{$cfg['api_base_url']}/bot{$cfg['bot_token']}/{$method}";
        $timeoutSeconds = max(12, (int) ($cfg['timeout_seconds'] ?? 15));

        try {
            $response = Http::timeout($timeoutSeconds)
                ->connectTimeout(10)
                ->withOptions([
                    'curl' => [
                        CURLOPT_IPRESOLVE => CURL_IPRESOLVE_V4,
                    ],
                ])
                ->retry(2, 250, fn ($exception) => $exception instanceof ConnectionException, throw: false)
                ->acceptJson()
                ->post($url, $payload);

            $json = $response->json();

            return is_array($json) ? $json : [
                'ok' => false,
                'description' => "HTTP {$response->status()} returned non-JSON response",
            ];
        } catch (\Throwable $e) {
            Log::warning("Telegram API call '{$method}' exception: {$e->getMessage()}");

            return [
                'ok' => false,
                'description' => $e->getMessage(),
            ];
        }
    }

    private function esc(?string $val): string
    {
        return htmlspecialchars((string) $val, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}

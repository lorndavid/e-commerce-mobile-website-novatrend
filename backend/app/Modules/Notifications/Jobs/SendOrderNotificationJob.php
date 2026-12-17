<?php

namespace App\Modules\Notifications\Jobs;

use App\Modules\Notifications\Services\TelegramBotService;
use App\Modules\Orders\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SendOrderNotificationJob implements ShouldBeUnique, ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public int $uniqueFor = 120;

    public function __construct(
        public readonly int $orderId,
        public readonly string $eventType
    ) {
        $this->afterCommit();
    }

    public function uniqueId(): string
    {
        return "order_notification:{$this->orderId}:{$this->eventType}";
    }

    public function handle(): void
    {
        $order = Order::find($this->orderId);
        if (! $order) {
            return;
        }

        if ($order->user_id) {
            DB::table('notifications')->insert([
                'id' => (string) Str::uuid(),
                'type' => 'App\\Notifications\\OrderEventNotification',
                'notifiable_type' => 'App\\Models\\User',
                'notifiable_id' => $order->user_id,
                'data' => json_encode([
                    'event' => $this->eventType,
                    'order_id' => $order->id,
                    'order_number' => $order->order_number,
                    'order_status' => $order->order_status,
                    'payment_status' => $order->payment_status,
                    'grand_total' => $order->grand_total,
                    'currency' => $order->currency,
                ]),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        app(TelegramBotService::class)->notifyOrderEvent($order, $this->eventType);
    }
}

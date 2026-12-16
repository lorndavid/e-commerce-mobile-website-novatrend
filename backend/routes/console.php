<?php

use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Notifications\Jobs\CheckInventoryAlertsJob;
use App\Modules\Notifications\Services\TelegramBotService;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderStatusHistory;
use App\Modules\Payments\Models\Payment;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('orders:release-expired-reservations {--minutes=30}', function (InventoryService $inventoryService) {
    $minutes = max(10, (int) $this->option('minutes'));
    $cutoff = now()->subMinutes($minutes);

    $staleOrders = Order::where('order_status', 'pending')
        ->where('payment_method', '!=', 'cod')
        ->whereIn('payment_status', ['unpaid', 'pending', 'failed'])
        ->where('created_at', '<', $cutoff)
        ->get();

    $releasedCount = 0;

    foreach ($staleOrders as $order) {
        $hasProofOrPaid = Payment::where('order_id', $order->id)
            ->where(function ($q) {
                $q->where('status', 'paid')
                    ->orWhereNotNull('proof_file_path');
            })
            ->exists();

        if ($hasProofOrPaid) {
            continue;
        }

        DB::transaction(function () use ($order, $inventoryService, $minutes, &$releasedCount) {
            $locked = Order::where('id', $order->id)->lockForUpdate()->first();
            if (! $locked || $locked->order_status !== 'pending' || $locked->payment_status === 'paid') {
                return;
            }

            $reason = "Auto-cancelled unpaid online order after {$minutes} minutes to release reserved stock.";
            $inventoryService->releaseOrderReservations($locked, null, $reason);

            $locked->update([
                'order_status' => 'cancelled',
                'payment_status' => $locked->payment_status === 'pending' ? 'failed' : $locked->payment_status,
                'cancelled_at' => now(),
                'cancellation_reason' => $reason,
            ]);

            Payment::where('order_id', $locked->id)
                ->whereIn('status', ['unpaid', 'pending'])
                ->update(['status' => 'failed']);

            OrderStatusHistory::create([
                'order_id' => $locked->id,
                'from_status' => 'pending',
                'to_status' => 'cancelled',
                'comment' => $reason,
                'changed_by' => null,
            ]);

            $releasedCount++;
        });
    }

    $this->info("Released reservations for {$releasedCount} expired unpaid orders.");
})->purpose('Cancel abandoned unpaid online orders and release their FEFO stock reservations');

// Periodic scheduled checks for near-expiry (90 days default) and low-stock inventory batches
Schedule::job(new CheckInventoryAlertsJob)->dailyAt('08:00')->timezone('Asia/Phnom_Penh');
Schedule::command('orders:release-expired-reservations --minutes=30')->everyFiveMinutes();

Artisan::command('telegram:listen {--once : Process one short poll cycle and exit}', function (TelegramBotService $telegram) {
    $once = (bool) $this->option('once');
    $emit = function (string $line): void {
        fwrite(STDOUT, '['.now('Asia/Phnom_Penh')->format('H:i:s')."] {$line}\n");
        @fflush(STDOUT);
    };
    $emit($once
        ? 'Checking Telegram bot callback updates once...'
        : 'Starting NovaTrend real-time Telegram callback listener (IPv4 long polling)...');

    while (true) {
        try {
            $cfg = $telegram->getConfig();
            if (! $cfg['enabled'] || $cfg['bot_token'] === '') {
                if ($once) {
                    $emit('Telegram bot is disabled or bot token is not set.');
                    break;
                }
                sleep(5);
                continue;
            }

            $result = $telegram->pollAndProcessUpdates($once ? 0 : 15);
            if (! empty($result['webhook_active'])) {
                $emit('Webhook active on Telegram; pausing live polling for 15s.');
                if ($once) {
                    break;
                }
                sleep(15);
                continue;
            }

            foreach ($result['processed'] ?? [] as $item) {
                $ord = $item['order_number'] ?? 'unknown';
                $status = $item['new_status'] ?? ($item['reason'] ?? 'skipped');
                $emit("Callback update -> {$ord} ({$status})");
            }
        } catch (\Throwable $e) {
            $emit('Telegram listener warning: '.$e->getMessage());
            if ($once) {
                break;
            }
            sleep(3);
        }

        if ($once) {
            break;
        }
    }
})->purpose('Continuously listen for Telegram Confirm/Cancel callback button clicks when no HTTPS webhook is active');

Schedule::command('telegram:listen --once')->everyMinute()->withoutOverlapping();

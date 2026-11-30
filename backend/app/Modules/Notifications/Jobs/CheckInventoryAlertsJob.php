<?php

namespace App\Modules\Notifications\Jobs;

use App\Models\User;
use App\Modules\Inventory\Models\InventoryBatch;
use App\Modules\Inventory\Services\InventoryService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CheckInventoryAlertsJob implements ShouldBeUnique, ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public function handle(InventoryService $inventoryService): void
    {
        // Mark newly expired batches as expired automatically
        InventoryBatch::where('status', 'active')
            ->whereDate('expiry_date', '<=', now()->toDateString())
            ->update(['status' => 'expired']);

        $metrics = $inventoryService->getOverviewMetrics();

        if ($metrics['near_expiry_count'] === 0 && $metrics['low_stock_variants_count'] === 0) {
            return;
        }

        $staffUsers = User::where('user_type', 'staff')
            ->where('status', 'active')
            ->get();

        foreach ($staffUsers as $staff) {
            DB::table('notifications')->insert([
                'id' => (string) Str::uuid(),
                'type' => 'App\\Notifications\\InventoryAlertNotification',
                'notifiable_type' => User::class,
                'notifiable_id' => $staff->id,
                'data' => json_encode([
                    'near_expiry_count' => $metrics['near_expiry_count'],
                    'expired_with_stock_count' => $metrics['expired_with_stock_count'],
                    'low_stock_variants_count' => $metrics['low_stock_variants_count'],
                    'checked_at' => now()->toIso8601String(),
                ]),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
}

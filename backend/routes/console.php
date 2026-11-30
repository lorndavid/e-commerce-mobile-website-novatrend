<?php

use App\Modules\Notifications\Jobs\CheckInventoryAlertsJob;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Periodic scheduled checks for near-expiry (90 days default) and low-stock inventory batches
Schedule::job(new CheckInventoryAlertsJob())->dailyAt('08:00')->timezone('Asia/Phnom_Penh');

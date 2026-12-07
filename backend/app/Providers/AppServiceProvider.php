<?php

namespace App\Providers;

use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Policies\ProductPolicy;
use App\Modules\Customers\Models\Address;
use App\Modules\Customers\Policies\AddressPolicy;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Policies\OrderPolicy;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Gate::policy(Address::class, AddressPolicy::class);
        Gate::policy(Product::class, ProductPolicy::class);
        Gate::policy(Order::class, OrderPolicy::class);

        RateLimiter::for('api', function (Request $request) {
            return Limit::perMinute(300)->by($request->user()?->id ?: $request->ip());
        });

        RateLimiter::for('auth', function (Request $request) {
            return Limit::perMinute(10)->by($request->ip());
        });

        RateLimiter::for('checkout', function (Request $request) {
            return Limit::perMinute(15)->by($request->user()?->id ?: $request->ip());
        });

        // ABA check-transaction-2 supports 600 req/s; allow responsive 2.5s auto-verify polling
        RateLimiter::for('payment-verify', function (Request $request) {
            return Limit::perMinute(120)->by($request->user()?->id ?: $request->ip());
        });

        // Hard ABA PayWay Transaction Detail API limit: 10 requests/minute (cannot be increased)
        RateLimiter::for('payway-detail', function (Request $request) {
            return Limit::perMinute(10)->by('payway-detail-global');
        });

        // Hard ABA PayWay Transaction List v2 API limit: 50 requests/minute
        RateLimiter::for('payway-list', function (Request $request) {
            return Limit::perMinute(50)->by('payway-list-global');
        });

        RateLimiter::for('payway-close', function (Request $request) {
            return Limit::perMinute(20)->by($request->user()?->id ?: $request->ip());
        });

        RateLimiter::for('payway-fx', function (Request $request) {
            return Limit::perMinute(60)->by($request->user()?->id ?: $request->ip());
        });
    }
}

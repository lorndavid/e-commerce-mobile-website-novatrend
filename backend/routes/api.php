<?php

use App\Http\Responses\ApiResponse;
use App\Modules\Authentication\Controllers\AuthController;
use App\Modules\Authentication\Controllers\GoogleAuthController;
use App\Modules\Catalog\Controllers\AdminBannerController;
use App\Modules\Catalog\Controllers\AdminBrandController;
use App\Modules\Catalog\Controllers\AdminCategoryController;
use App\Modules\Catalog\Controllers\AdminMediaController;
use App\Modules\Catalog\Controllers\AdminPageController;
use App\Modules\Catalog\Controllers\AdminProductController;
use App\Modules\Catalog\Controllers\PublicCatalogController;
use App\Modules\Customers\Controllers\AddressController;
use App\Modules\Customers\Controllers\AdminCustomerController;
use App\Modules\Delivery\Controllers\AdminDeliveryProviderController;
use App\Modules\Delivery\Controllers\AdminShipmentController;
use App\Modules\Inventory\Controllers\AdminInventoryController;
use App\Modules\Notifications\Controllers\TelegramWebhookController;
use App\Modules\Orders\Controllers\AdminOrderController;
use App\Modules\Orders\Controllers\OrderController;
use App\Modules\Payments\Controllers\AdminPaymentController;
use App\Modules\Payments\Controllers\PayWayController;
use App\Modules\Payments\Controllers\WebhookController;
use App\Modules\Promotions\Controllers\AdminCouponController;
use App\Modules\Reports\Controllers\AdminReportController;
use App\Modules\Settings\Controllers\AdminSettingController;
use App\Modules\Settings\Controllers\AdminTelegramController;
use App\Modules\Settings\Controllers\OpenApiController;
use App\Modules\Settings\Models\ActivityLog;
use App\Modules\Shopping\Controllers\CartController;
use App\Modules\Shopping\Controllers\WishlistController;
use App\Modules\Suppliers\Controllers\AdminSupplierController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware(['throttle:api'])->group(function () {
    // Health & OpenAPI Documentation
    Route::get('/health', function () {
        return ApiResponse::success([
            'service' => config('app.name'),
            'version' => 'v1',
            'location' => config('novatrend.business_location'),
            'timezone' => config('novatrend.business_timezone'),
            'default_currency' => config('novatrend.default_currency'),
            'display_currencies' => config('novatrend.display_currencies'),
            'supported_locales' => config('novatrend.supported_locales'),
        ], 'NovaTrend API v1 is healthy');
    });
    Route::get('/docs', [OpenApiController::class, 'spec']);

    // Public Customer Catalog APIs
    Route::get('/catalog/pulse', [PublicCatalogController::class, 'pulse'])->middleware('cdn.cache:0,0,0');
    Route::middleware('cdn.cache:60,300,600')->group(function () {
        Route::get('/home', [PublicCatalogController::class, 'home']);
        Route::get('/products', [PublicCatalogController::class, 'products']);
        Route::get('/products/{slug}', [PublicCatalogController::class, 'productShow']);
        Route::get('/categories', [PublicCatalogController::class, 'categories']);
        Route::get('/categories/{slug}', [PublicCatalogController::class, 'categoryShow']);
        Route::get('/brands', [PublicCatalogController::class, 'brands']);
        Route::get('/brands/{slug}', [PublicCatalogController::class, 'brandShow']);
        Route::get('/banners', [PublicCatalogController::class, 'banners']);
        Route::get('/pages', [PublicCatalogController::class, 'pages']);
        Route::get('/pages/{slug}', [PublicCatalogController::class, 'pageShow']);
        Route::get('/delivery-providers', [PublicCatalogController::class, 'deliveryProviders']);
    });

    // Authentication APIs
    Route::prefix('auth')->group(function () {
        Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:auth');
        Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:auth');
        Route::get('/google/config', [GoogleAuthController::class, 'config']);
        Route::post('/google', [GoogleAuthController::class, 'authenticate'])->middleware('throttle:auth');
        Route::get('/google/redirect', [GoogleAuthController::class, 'redirect'])->middleware('throttle:auth');
        Route::get('/google/callback', [GoogleAuthController::class, 'callback']);
        Route::post('/google/exchange', [GoogleAuthController::class, 'exchange'])->middleware('throttle:auth');
        Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:auth');
        Route::post('/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:auth');

        Route::middleware('auth:sanctum')->group(function () {
            Route::post('/logout', [AuthController::class, 'logout']);
            Route::get('/me', [AuthController::class, 'me']);
        });
    });

    // Shopping Cart (Supports both Guest X-Cart-Token and Authenticated Sanctum user)
    Route::get('/cart', [CartController::class, 'show']);
    Route::post('/cart/items', [CartController::class, 'addItem']);
    Route::patch('/cart/items/{id}', [CartController::class, 'updateItem']);
    Route::delete('/cart/items/{id}', [CartController::class, 'removeItem']);

    // Checkout & Guest/Customer Order Lookup & Tracking
    Route::post('/checkout', [OrderController::class, 'checkout'])->middleware('throttle:checkout');
    Route::post('/payments/aba-payway/prepare', [PayWayController::class, 'prepare'])->middleware('throttle:checkout');
    Route::post('/payments/aba-payway/mobile-khqr', [PayWayController::class, 'createMobileKhqr'])->middleware('throttle:checkout');
    Route::post('/payments/aba-payway/verify', [PayWayController::class, 'verify'])->middleware('throttle:payment-verify');
    Route::post('/payments/aba-payway/transaction-detail', [PayWayController::class, 'transactionDetail'])->middleware('throttle:payway-detail');
    Route::post('/payments/aba-payway/close', [PayWayController::class, 'close'])->middleware('throttle:payway-close');
    Route::get('/payments/aba-payway/exchange-rate', [PayWayController::class, 'exchangeRate'])->middleware('throttle:payway-fx');
    Route::get('/orders/{orderNumber}', [OrderController::class, 'show'])->middleware('cdn.cache:0,0,0');
    Route::get('/orders/{orderNumber}/tracking', [OrderController::class, 'tracking'])->middleware('cdn.cache:0,0,0');
    Route::post('/orders/{orderNumber}/payment-proof', [AdminPaymentController::class, 'uploadProof']);

    // Authenticated Customer APIs (Wishlist, Addresses, Order History)
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/wishlist', [WishlistController::class, 'show']);
        Route::post('/wishlist/items', [WishlistController::class, 'addItem']);
        Route::delete('/wishlist/items/{id}', [WishlistController::class, 'removeItem']);

        Route::get('/orders', [OrderController::class, 'index']);

        Route::get('/addresses', [AddressController::class, 'index']);
        Route::post('/addresses', [AddressController::class, 'store']);
        Route::patch('/addresses/{address}', [AddressController::class, 'update']);
        Route::delete('/addresses/{address}', [AddressController::class, 'destroy']);
    });

    // Payment & Courier Webhooks
    Route::prefix('webhooks')->group(function () {
        Route::post('/aba-payway', [WebhookController::class, 'abaPayWay']);
        Route::post('/bakong', [WebhookController::class, 'bakong']);
        Route::post('/telegram', [TelegramWebhookController::class, 'handle']);
        Route::post('/couriers/{provider}', [WebhookController::class, 'courier']);
    });

    // Admin APIs (Protected by Sanctum + EnsureAdminAccess + Permission Middleware)
    Route::prefix('admin')->middleware(['auth:sanctum', 'admin'])->group(function () {
        Route::get('/live-summary', [AdminReportController::class, 'liveSummary']);
        Route::get('/dashboard', [AdminReportController::class, 'dashboard'])
            ->middleware('permission:dashboard.view');

        // Products CRUD
        Route::get('/products', [AdminProductController::class, 'index'])
            ->middleware('permission:products.view,products.manage');
        Route::get('/products/{product}', [AdminProductController::class, 'show'])
            ->middleware('permission:products.view,products.manage');
        Route::post('/products', [AdminProductController::class, 'store'])
            ->middleware('permission:products.manage');
        Route::match(['put', 'patch'], '/products/{product}', [AdminProductController::class, 'update'])
            ->middleware('permission:products.manage');
        Route::delete('/products/{product}', [AdminProductController::class, 'destroy'])
            ->middleware('permission:products.manage');

        // Categories CRUD
        Route::apiResource('categories', AdminCategoryController::class)
            ->middleware('permission:categories.manage');

        // Brands CRUD
        Route::apiResource('brands', AdminBrandController::class)
            ->middleware('permission:brands.manage');

        // Banners & Storefront CMS Studio (Banners, Copy & Sections, Pages, Media Library)
        Route::apiResource('banners', AdminBannerController::class)
            ->middleware('permission:banners.manage');
        Route::get('/cms-settings', [AdminBannerController::class, 'cmsSettings'])
            ->middleware('permission:banners.manage,settings.manage');
        Route::patch('/cms-settings', [AdminBannerController::class, 'updateCmsSettings'])
            ->middleware('permission:banners.manage,settings.manage');
        Route::apiResource('pages', AdminPageController::class)
            ->middleware('permission:banners.manage');
        Route::apiResource('media', AdminMediaController::class)
            ->only(['index', 'store', 'update', 'destroy'])
            ->parameters(['media' => 'media'])
            ->middleware('permission:banners.manage,products.manage');

        // Customers CRUD
        Route::get('/customers', [AdminCustomerController::class, 'index'])
            ->middleware('permission:customers.view,customers.manage');
        Route::get('/customers/{customer}', [AdminCustomerController::class, 'show'])
            ->middleware('permission:customers.view,customers.manage');
        Route::post('/customers', [AdminCustomerController::class, 'store'])
            ->middleware('permission:customers.manage,staff.manage');
        Route::match(['put', 'patch'], '/customers/{customer}', [AdminCustomerController::class, 'update'])
            ->middleware('permission:customers.manage,staff.manage');
        Route::delete('/customers/{customer}', [AdminCustomerController::class, 'destroy'])
            ->middleware('permission:customers.manage,staff.manage');

        // Suppliers CRUD
        Route::apiResource('suppliers', AdminSupplierController::class)
            ->middleware('permission:suppliers.manage');

        // Coupons CRUD
        Route::apiResource('coupons', AdminCouponController::class)
            ->middleware('permission:coupons.manage');

        // Delivery Providers CRUD
        Route::apiResource('delivery-providers', AdminDeliveryProviderController::class)
            ->middleware('permission:delivery_providers.manage');

        // Orders Management
        Route::get('/orders', [AdminOrderController::class, 'index'])
            ->middleware('permission:orders.view,orders.manage');
        Route::get('/orders/{order}', [AdminOrderController::class, 'show'])
            ->middleware('permission:orders.view,orders.manage');
        Route::patch('/orders/{order}/status', [AdminOrderController::class, 'updateStatus'])
            ->middleware('permission:orders.manage');

        // Inventory & Purchase Receipts
        Route::get('/inventory/overview', [AdminInventoryController::class, 'overview'])
            ->middleware('permission:inventory.view,inventory.adjust');
        Route::get('/inventory/batches', [AdminInventoryController::class, 'batches'])
            ->middleware('permission:inventory.view,inventory.adjust');
        Route::post('/inventory/adjustments', [AdminInventoryController::class, 'adjust'])
            ->middleware('permission:inventory.adjust');
        Route::get('/inventory/movements', [AdminInventoryController::class, 'movements'])
            ->middleware('permission:inventory.view,inventory.adjust');
        Route::get('/purchase-receipts', [AdminInventoryController::class, 'purchaseReceipts'])
            ->middleware('permission:purchase_receipts.manage,purchase_receipts.confirm,inventory.view');
        Route::post('/purchase-receipts', [AdminInventoryController::class, 'storePurchaseReceipt'])
            ->middleware('permission:purchase_receipts.manage');
        Route::post('/purchase-receipts/{purchaseReceipt}/confirm', [AdminInventoryController::class, 'confirmPurchaseReceipt'])
            ->middleware('permission:purchase_receipts.confirm');

        // Payments Verification & Official ABA PayWay Gateway Operations
        Route::get('/payments', [AdminPaymentController::class, 'index'])
            ->middleware('permission:payments.view,payments.verify');
        Route::get('/payments/payway-transactions', [AdminPaymentController::class, 'payWayTransactions'])
            ->middleware(['permission:payments.view,payments.verify', 'throttle:payway-list']);
        Route::post('/payments/{payment}/verify', [AdminPaymentController::class, 'verify'])
            ->middleware('permission:payments.verify');
        Route::post('/payments/{payment}/sync-payway', [AdminPaymentController::class, 'syncPayWay'])
            ->middleware('permission:payments.view,payments.verify');
        Route::get('/payments/{payment}/payway-detail', [AdminPaymentController::class, 'payWayDetail'])
            ->middleware(['permission:payments.view,payments.verify', 'throttle:payway-detail']);
        Route::post('/payments/{payment}/close-payway', [AdminPaymentController::class, 'closePayWay'])
            ->middleware(['permission:payments.verify', 'throttle:payway-close']);
        Route::post('/payments/{payment}/refund-payway', [AdminPaymentController::class, 'refundPayWay'])
            ->middleware('permission:payments.verify');

        // Delivery Shipments
        Route::get('/shipments', [AdminShipmentController::class, 'index'])
            ->middleware('permission:shipments.manage');
        Route::post('/shipments', [AdminShipmentController::class, 'store'])
            ->middleware('permission:shipments.manage');
        Route::patch('/shipments/{shipment}/status', [AdminShipmentController::class, 'updateStatus'])
            ->middleware('permission:shipments.manage');

        // Reports
        Route::get('/reports/sales', [AdminReportController::class, 'sales'])
            ->middleware('permission:reports.view');
        Route::get('/reports/inventory', [AdminReportController::class, 'inventory'])
            ->middleware('permission:reports.view');
        Route::get('/reports/products', [AdminReportController::class, 'products'])
            ->middleware('permission:reports.view');

        // Settings
        Route::get('/admin-logs', function () {
            return ApiResponse::success(
                ActivityLog::with('actor:id,name,email')->latest('id')->paginate(30),
                'Activity logs retrieved'
            );
        })->middleware('permission:settings.manage');

        Route::get('/settings', [AdminSettingController::class, 'index'])
            ->middleware('permission:settings.manage');
        Route::patch('/settings', [AdminSettingController::class, 'update'])
            ->middleware('permission:settings.manage');

        Route::prefix('telegram')->middleware('permission:settings.manage')->group(function () {
            Route::get('/settings', [AdminTelegramController::class, 'show']);
            Route::put('/settings', [AdminTelegramController::class, 'update']);
            Route::post('/test', [AdminTelegramController::class, 'test']);
            Route::post('/webhook/register', [AdminTelegramController::class, 'registerWebhook']);
            Route::delete('/webhook', [AdminTelegramController::class, 'deleteWebhook']);
            Route::post('/poll', [AdminTelegramController::class, 'pollUpdates']);
        });
    });
});

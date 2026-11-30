<?php

namespace App\Modules\Settings\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use Illuminate\Http\JsonResponse;

class OpenApiController extends Controller
{
    public function spec(): JsonResponse
    {
        return response()->json([
            'openapi' => '3.0.3',
            'info' => [
                'title' => 'NovaTrend Cambodia B2C Beauty E-Commerce REST API',
                'version' => '1.0.0',
                'description' => 'Modular Monolith REST API serving Customer Storefront (React), Admin Dashboard (React), and Mobile App (Flutter/Dart). Default accounting currency: USD; display currencies: USD and KHR.',
                'contact' => [
                    'name' => 'NovaTrend Engineering',
                    'email' => 'engineering@novatrend.com.kh',
                ],
            ],
            'servers' => [
                ['url' => config('app.url') . '/api/v1', 'description' => 'NovaTrend API v1'],
            ],
            'components' => [
                'securitySchemes' => [
                    'BearerAuth' => [
                        'type' => 'http',
                        'scheme' => 'bearer',
                        'bearerFormat' => 'Sanctum Token',
                    ],
                ],
            ],
            'paths' => [
                '/health' => ['get' => ['summary' => 'API Health & Locale/Currency Metadata', 'tags' => ['System']]],
                '/home' => ['get' => ['summary' => 'Storefront home page aggregation (banners, featured brands, categories, featured products, new arrivals)', 'tags' => ['Catalog']]],
                '/products' => ['get' => ['summary' => 'List & filter active products (search, category, brand, min_price, max_price, skin_type, skin_concern, sort, is_featured)', 'tags' => ['Catalog']]],
                '/products/{slug}' => ['get' => ['summary' => 'Get product details with variants, beauty details, and FEFO stock availability', 'tags' => ['Catalog']]],
                '/categories' => ['get' => ['summary' => 'List active product categories tree', 'tags' => ['Catalog']]],
                '/categories/{slug}' => ['get' => ['summary' => 'Get category details and paginated products', 'tags' => ['Catalog']]],
                '/brands' => ['get' => ['summary' => 'List international beauty brands', 'tags' => ['Catalog']]],
                '/brands/{slug}' => ['get' => ['summary' => 'Get brand details and paginated products', 'tags' => ['Catalog']]],
                '/banners' => ['get' => ['summary' => 'List active promotional banners', 'tags' => ['Catalog']]],
                '/auth/register' => ['post' => ['summary' => 'Register customer account (email or phone required) and merge guest cart', 'tags' => ['Authentication']]],
                '/auth/login' => ['post' => ['summary' => 'Authenticate customer or staff member and issue Sanctum token', 'tags' => ['Authentication']]],
                '/auth/logout' => ['post' => ['summary' => 'Revoke current Sanctum access token', 'tags' => ['Authentication'], 'security' => [['BearerAuth' => []]]]],
                '/auth/forgot-password' => ['post' => ['summary' => 'Request password reset token', 'tags' => ['Authentication']]],
                '/auth/reset-password' => ['post' => ['summary' => 'Reset password using token', 'tags' => ['Authentication']]],
                '/auth/me' => ['get' => ['summary' => 'Retrieve authenticated user profile, roles, and permissions', 'tags' => ['Authentication'], 'security' => [['BearerAuth' => []]]]],
                '/cart' => ['get' => ['summary' => 'Get guest (X-Cart-Token) or authenticated customer cart', 'tags' => ['Shopping']]],
                '/cart/items' => ['post' => ['summary' => 'Add product variant to cart with stock check', 'tags' => ['Shopping']]],
                '/cart/items/{id}' => [
                    'patch' => ['summary' => 'Update cart item quantity', 'tags' => ['Shopping']],
                    'delete' => ['summary' => 'Remove item from cart', 'tags' => ['Shopping']],
                ],
                '/wishlist' => ['get' => ['summary' => 'Get authenticated customer wishlist', 'tags' => ['Shopping'], 'security' => [['BearerAuth' => []]]]],
                '/wishlist/items' => ['post' => ['summary' => 'Add product/variant to wishlist', 'tags' => ['Shopping'], 'security' => [['BearerAuth' => []]]]],
                '/wishlist/items/{id}' => ['delete' => ['summary' => 'Remove item from wishlist', 'tags' => ['Shopping'], 'security' => [['BearerAuth' => []]]]],
                '/addresses' => [
                    'get' => ['summary' => 'List customer delivery addresses', 'tags' => ['Customer'], 'security' => [['BearerAuth' => []]]],
                    'post' => ['summary' => 'Create delivery address', 'tags' => ['Customer'], 'security' => [['BearerAuth' => []]]],
                ],
                '/addresses/{id}' => [
                    'patch' => ['summary' => 'Update delivery address', 'tags' => ['Customer'], 'security' => [['BearerAuth' => []]]],
                    'delete' => ['summary' => 'Delete delivery address', 'tags' => ['Customer'], 'security' => [['BearerAuth' => []]]],
                ],
                '/checkout' => ['post' => ['summary' => 'Transactional guest or customer checkout with server price recalculation, coupon validation, FEFO stock reservation, and payment creation', 'tags' => ['Orders']]],
                '/orders' => ['get' => ['summary' => 'List authenticated customer order history', 'tags' => ['Orders'], 'security' => [['BearerAuth' => []]]]],
                '/orders/{orderNumber}' => ['get' => ['summary' => 'Get order invoice snapshot and status', 'tags' => ['Orders']]],
                '/orders/{orderNumber}/tracking' => ['get' => ['summary' => 'Get order fulfillment timeline and courier shipment tracking', 'tags' => ['Orders']]],
                '/orders/{orderNumber}/payment-proof' => ['post' => ['summary' => 'Upload private bank transfer payment proof', 'tags' => ['Payments']]],
                '/admin/dashboard' => ['get' => ['summary' => 'Admin overview metrics, recent orders, and audit logs', 'tags' => ['Admin'], 'security' => [['BearerAuth' => []]]]],
                '/admin/products' => ['get' => ['summary' => 'List all products', 'tags' => ['Admin Catalog']], 'post' => ['summary' => 'Create product with beauty details & variants', 'tags' => ['Admin Catalog']]],
                '/admin/categories' => ['get' => ['summary' => 'List categories', 'tags' => ['Admin Catalog']], 'post' => ['summary' => 'Create category', 'tags' => ['Admin Catalog']]],
                '/admin/brands' => ['get' => ['summary' => 'List brands', 'tags' => ['Admin Catalog']], 'post' => ['summary' => 'Create brand', 'tags' => ['Admin Catalog']]],
                '/admin/customers' => ['get' => ['summary' => 'List customers/staff', 'tags' => ['Admin Customers']], 'post' => ['summary' => 'Create customer/staff', 'tags' => ['Admin Customers']]],
                '/admin/suppliers' => ['get' => ['summary' => 'List suppliers', 'tags' => ['Admin Inventory']], 'post' => ['summary' => 'Create supplier', 'tags' => ['Admin Inventory']]],
                '/admin/coupons' => ['get' => ['summary' => 'List coupons', 'tags' => ['Admin Promotions']], 'post' => ['summary' => 'Create coupon', 'tags' => ['Admin Promotions']]],
                '/admin/delivery-providers' => ['get' => ['summary' => 'List delivery providers', 'tags' => ['Admin Delivery']], 'post' => ['summary' => 'Create delivery provider', 'tags' => ['Admin Delivery']]],
                '/admin/orders' => ['get' => ['summary' => 'List and filter all orders', 'tags' => ['Admin Orders']]],
                '/admin/orders/{id}' => ['get' => ['summary' => 'Get full order details with reservations and transactions', 'tags' => ['Admin Orders']]],
                '/admin/orders/{id}/status' => ['patch' => ['summary' => 'Transition order status and commit/release stock reservations', 'tags' => ['Admin Orders']]],
                '/admin/inventory/overview' => ['get' => ['summary' => 'Inventory metrics, near-expiry (90d), expired, and low-stock alerts', 'tags' => ['Admin Inventory']]],
                '/admin/inventory/batches' => ['get' => ['summary' => 'List inventory batches ordered by FEFO expiry', 'tags' => ['Admin Inventory']]],
                '/admin/inventory/adjustments' => ['post' => ['summary' => 'Record manual stock adjustment with reason and audit trail', 'tags' => ['Admin Inventory']]],
                '/admin/inventory/movements' => ['get' => ['summary' => 'Immutable stock movement history ledger', 'tags' => ['Admin Inventory']]],
                '/admin/purchase-receipts' => ['post' => ['summary' => 'Create draft purchase receipt', 'tags' => ['Admin Inventory']]],
                '/admin/purchase-receipts/{id}/confirm' => ['post' => ['summary' => 'Confirm purchase receipt, create batches, and increase available stock', 'tags' => ['Admin Inventory']]],
                '/admin/payments' => ['get' => ['summary' => 'List payments and transactions', 'tags' => ['Admin Payments']]],
                '/admin/payments/{id}/verify' => ['post' => ['summary' => 'Manually verify or reject payment', 'tags' => ['Admin Payments']]],
                '/admin/shipments' => ['get' => ['summary' => 'List shipments', 'tags' => ['Admin Delivery']], 'post' => ['summary' => 'Create shipment for order', 'tags' => ['Admin Delivery']]],
                '/admin/shipments/{id}/status' => ['patch' => ['summary' => 'Update shipment tracking status and record history', 'tags' => ['Admin Delivery']]],
                '/admin/reports/sales' => ['get' => ['summary' => 'Sales revenue report by date range and payment method', 'tags' => ['Admin Reports']]],
                '/admin/reports/inventory' => ['get' => ['summary' => 'Inventory valuation and expiry report', 'tags' => ['Admin Reports']]],
                '/admin/reports/products' => ['get' => ['summary' => 'Top selling product variants report', 'tags' => ['Admin Reports']]],
                '/admin/settings' => ['get' => ['summary' => 'List configurable settings', 'tags' => ['Admin Settings']], 'patch' => ['summary' => 'Update exchange rate, shipping fee, and system settings', 'tags' => ['Admin Settings']]],
                '/webhooks/aba-payway' => ['post' => ['summary' => 'Verified idempotent ABA PayWay webhook endpoint', 'tags' => ['Webhooks']]],
                '/webhooks/bakong' => ['post' => ['summary' => 'Verified idempotent Bakong KHQR webhook endpoint', 'tags' => ['Webhooks']]],
                '/webhooks/couriers/{provider}' => ['post' => ['summary' => 'Courier webhook endpoint', 'tags' => ['Webhooks']]],
            ],
        ]);
    }
}

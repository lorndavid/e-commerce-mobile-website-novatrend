<?php

namespace App\Modules\Reports\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Models\User;
use App\Modules\Catalog\Models\Product;
use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderItem;
use App\Modules\Payments\Models\Payment;
use App\Modules\Settings\Models\ActivityLog;
use App\Modules\Settings\Models\Setting;
use App\Support\Money\MoneyCalculator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminReportController extends Controller
{
    public function dashboard(InventoryService $inventoryService): JsonResponse
    {
        $totalRevenue = (string) Order::where('payment_status', 'paid')
            ->whereNotIn('order_status', ['cancelled', 'returned'])
            ->sum('grand_total');

        $totalOrders = Order::count();
        $pendingOrders = Order::where('order_status', 'pending')->count();
        $totalCustomers = User::where('user_type', 'customer')->count();
        $totalProducts = Product::where('status', 'active')->count();
        $inventoryMetrics = $inventoryService->getOverviewMetrics();
        $rate = Setting::exchangeRate();

        $recentOrders = Order::latest('id')->take(10)->get([
            'id',
            'order_number',
            'customer_name',
            'grand_total',
            'currency',
            'payment_method',
            'order_status',
            'payment_status',
            'placed_at',
        ]);

        $recentAuditLogs = ActivityLog::with('actor:id,name,email')
            ->latest('id')
            ->take(10)
            ->get();

        $pendingAbaPaymentsCount = Payment::where('payment_method', 'aba_payway')
            ->whereIn('status', ['unpaid', 'pending'])
            ->whereHas('order', fn ($q) => $q->whereNotIn('order_status', ['cancelled', 'returned']))
            ->count();

        $pendingAbaPayments = Payment::with('order:id,order_number,customer_name,order_status')
            ->where('payment_method', 'aba_payway')
            ->whereIn('status', ['unpaid', 'pending'])
            ->whereHas('order', fn ($q) => $q->whereNotIn('order_status', ['cancelled', 'returned']))
            ->latest('id')
            ->take(5)
            ->get()
            ->map(fn ($p) => [
                'id' => $p->id,
                'order_id' => $p->order_id,
                'order_number' => $p->order?->order_number,
                'customer_name' => $p->order?->customer_name,
                'amount' => MoneyCalculator::normalize($p->amount),
                'currency' => $p->currency,
                'status' => $p->status,
                'provider_reference' => $p->provider_reference,
                'created_at' => $p->created_at?->toIso8601String(),
            ]);

        $paidAbaOrdersCount = Order::where('payment_method', 'aba_payway')
            ->where('payment_status', 'paid')
            ->whereNotIn('order_status', ['cancelled', 'returned'])
            ->count();

        $recentPaidPayments = Payment::with('order:id,order_number,customer_name')
            ->where('status', 'paid')
            ->latest('paid_at')
            ->take(5)
            ->get()
            ->map(fn ($p) => [
                'id' => $p->id,
                'order_id' => $p->order_id,
                'order_number' => $p->order?->order_number,
                'customer_name' => $p->order?->customer_name,
                'payment_method' => $p->payment_method,
                'amount' => MoneyCalculator::normalize($p->amount),
                'currency' => $p->currency,
                'provider_reference' => $p->provider_reference,
                'apv' => is_array($p->payment_instructions) ? ($p->payment_instructions['apv'] ?? null) : null,
                'paid_at' => $p->paid_at?->toIso8601String(),
            ]);

        return ApiResponse::success([
            'summary' => [
                'total_revenue_usd' => MoneyCalculator::normalize($totalRevenue),
                'total_revenue_formatted' => MoneyCalculator::formatPair($totalRevenue, $rate),
                'total_orders' => $totalOrders,
                'pending_orders' => $pendingOrders,
                'pending_aba_payments_count' => $pendingAbaPaymentsCount,
                'paid_aba_orders_count' => $paidAbaOrdersCount,
                'total_customers' => $totalCustomers,
                'active_products' => $totalProducts,
                'low_stock_variants_count' => $inventoryMetrics['low_stock_variants_count'],
                'near_expiry_batches_count' => $inventoryMetrics['near_expiry_count'],
            ],
            'recent_orders' => $recentOrders,
            'pending_aba_payments' => $pendingAbaPayments,
            'recent_paid_payments' => $recentPaidPayments,
            'recent_activity_logs' => $recentAuditLogs,
        ], 'Admin dashboard summary retrieved successfully');
    }

    public function sales(Request $request): JsonResponse
    {
        $from = $request->date('from')?->startOfDay() ?? now()->subDays(30)->startOfDay();
        $to = $request->date('to')?->endOfDay() ?? now()->endOfDay();

        $ordersQuery = Order::whereBetween('placed_at', [$from, $to])
            ->whereNotIn('order_status', ['cancelled', 'returned']);

        $grossSales = (string) (clone $ordersQuery)->sum('subtotal');
        $discounts = (string) (clone $ordersQuery)->sum('discount_total');
        $shipping = (string) (clone $ordersQuery)->sum('shipping_fee');
        $netRevenue = (string) (clone $ordersQuery)->sum('grand_total');
        $paidRevenue = (string) (clone $ordersQuery)->where('payment_status', 'paid')->sum('grand_total');
        $ordersCount = (clone $ordersQuery)->count();

        $dailyBreakdown = Order::selectRaw('DATE(placed_at) as date, COUNT(*) as orders_count, SUM(grand_total) as total_usd')
            ->whereBetween('placed_at', [$from, $to])
            ->whereNotIn('order_status', ['cancelled', 'returned'])
            ->groupBy(DB::raw('DATE(placed_at)'))
            ->orderBy('date', 'asc')
            ->get();

        $byPaymentMethod = Order::selectRaw('payment_method, COUNT(*) as orders_count, SUM(grand_total) as total_usd')
            ->whereBetween('placed_at', [$from, $to])
            ->whereNotIn('order_status', ['cancelled', 'returned'])
            ->groupBy('payment_method')
            ->get();

        return ApiResponse::success([
            'period' => [
                'from' => $from->toDateString(),
                'to' => $to->toDateString(),
            ],
            'totals' => [
                'orders_count' => $ordersCount,
                'gross_sales_usd' => MoneyCalculator::normalize($grossSales),
                'discounts_usd' => MoneyCalculator::normalize($discounts),
                'shipping_fees_usd' => MoneyCalculator::normalize($shipping),
                'net_order_value_usd' => MoneyCalculator::normalize($netRevenue),
                'collected_paid_revenue_usd' => MoneyCalculator::normalize($paidRevenue),
            ],
            'by_payment_method' => $byPaymentMethod,
            'daily_breakdown' => $dailyBreakdown,
        ], 'Sales report retrieved successfully');
    }

    public function inventory(InventoryService $inventoryService): JsonResponse
    {
        $metrics = $inventoryService->getOverviewMetrics();

        $totalValuation = DB::table('inventory_batches')
            ->where('status', 'active')
            ->whereDate('expiry_date', '>', now()->toDateString())
            ->selectRaw('COALESCE(SUM(remaining_quantity * unit_cost), 0) as total_cost_value')
            ->value('total_cost_value');

        return ApiResponse::success([
            'total_active_stock_cost_valuation_usd' => MoneyCalculator::normalize((string) $totalValuation),
            'overview' => $metrics,
        ], 'Inventory report retrieved successfully');
    }

    public function products(Request $request): JsonResponse
    {
        $topSelling = OrderItem::selectRaw(
            'product_variant_id, product_name_snapshot, variant_name_snapshot, sku_snapshot, SUM(quantity) as total_units_sold, SUM(line_total) as total_revenue_usd'
        )
            ->whereHas('order', fn ($q) => $q->whereNotIn('order_status', ['cancelled', 'returned']))
            ->groupBy('product_variant_id', 'product_name_snapshot', 'variant_name_snapshot', 'sku_snapshot')
            ->orderByDesc('total_units_sold')
            ->limit($request->integer('limit', 20))
            ->get();

        return ApiResponse::success([
            'top_selling_variants' => $topSelling,
        ], 'Product performance report retrieved successfully');
    }

    public function liveSummary(InventoryService $inventoryService): JsonResponse
    {
        $inventoryMetrics = $inventoryService->getOverviewMetrics();
        $pendingOrders = Order::where('order_status', 'pending')->count();
        $pendingAbaPayments = Payment::where('payment_method', 'aba_payway')
            ->whereIn('status', ['unpaid', 'pending'])
            ->whereHas('order', fn ($q) => $q->whereNotIn('order_status', ['cancelled', 'returned']))
            ->count();

        $latestOrder = Order::latest('id')->first(['id', 'order_number', 'grand_total', 'payment_method', 'placed_at']);
        $latestPaidPayment = Payment::with('order:id,order_number')
            ->where('status', 'paid')
            ->latest('paid_at')
            ->first(['id', 'order_id', 'amount', 'currency', 'paid_at']);

        return ApiResponse::success([
            'pending_orders' => $pendingOrders,
            'pending_aba_payments' => $pendingAbaPayments,
            'low_stock_variants_count' => $inventoryMetrics['low_stock_variants_count'],
            'near_expiry_batches_count' => $inventoryMetrics['near_expiry_count'],
            'latest_order_id' => $latestOrder?->id,
            'latest_order_number' => $latestOrder?->order_number,
            'latest_paid_payment_id' => $latestPaidPayment?->id,
            'latest_paid_order_number' => $latestPaidPayment?->order?->order_number,
            'latest_activity_id' => ActivityLog::max('id'),
            'server_time' => now()->toIso8601String(),
        ], 'Live operations summary retrieved successfully');
    }
}

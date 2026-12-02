import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  DollarSign,
  ShoppingCart,
  Clock,
  Users,
  AlertTriangle,
  CalendarClock,
  Plus,
  FileSpreadsheet,
  ArrowRight,
  Package,
} from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { ErrorState, TableSkeleton } from '../../components/feedback/FeedbackComponents';
import { dashboardApi } from '../../services/dashboard-api';
import { reportsApi } from '../../services/reports-api';
import { inventoryApi } from '../../services/inventory-api';
import { extractApiError } from '../../services/api-client';
import { useAdminCurrency } from '../../hooks/useAdminCurrency';
import { useAdminTranslation } from '../../hooks/useAdminTranslation';
import { usePermissions } from '../../hooks/usePermissions';
import { useDashboardEntrance } from '../../hooks/useAdminMotion';
import { daysUntilExpiry, formatPhnomPenhDate, formatPhnomPenhDateTime } from '../../utils/date';

type Granularity = 'daily' | 'weekly' | 'monthly';
type ChartMetric = 'revenue' | 'orders';

function getIsoWeekKey(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function DashboardOverviewPage() {
  const { t } = useAdminTranslation();
  const { formatMoney } = useAdminCurrency();
  const { hasAnyPermission } = usePermissions();
  const rootRef = useRef<HTMLDivElement>(null);

  const [daysWindow, setDaysWindow] = useState<7 | 30 | 90>(30);
  const [granularity, setGranularity] = useState<Granularity>('daily');
  const [chartMetric, setChartMetric] = useState<ChartMetric>('revenue');

  const fromDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - daysWindow);
    return d.toISOString().slice(0, 10);
  }, [daysWindow]);
  const toDate = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const {
    data: dashboard,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => dashboardApi.getOverview(),
    refetchInterval: 8_000,
  });

  const canViewReports = hasAnyPermission(['reports.view']);
  const canViewInventory = hasAnyPermission(['inventory.view', 'inventory.adjust']);

  const { data: salesReport } = useQuery({
    queryKey: ['admin-sales-report', fromDate, toDate],
    queryFn: () => reportsApi.getSalesReport({ from: fromDate, to: toDate }),
    enabled: canViewReports,
  });

  const { data: productReport } = useQuery({
    queryKey: ['admin-products-report-top5'],
    queryFn: () => reportsApi.getProductsReport(5),
    enabled: canViewReports,
  });

  const { data: inventoryOverview } = useQuery({
    queryKey: ['admin-inventory-overview'],
    queryFn: () => inventoryApi.getOverview(),
    enabled: canViewInventory,
  });

  useDashboardEntrance(rootRef, [Boolean(dashboard)]);

  const chartData = useMemo(() => {
    const raw = salesReport?.daily_breakdown ?? [];
    if (granularity === 'daily') {
      return raw.map((row) => ({
        label: row.date,
        revenue: Number(row.total_usd || 0),
        orders: Number(row.orders_count || 0),
      }));
    }

    const grouped = new Map<string, { label: string; revenue: number; orders: number }>();
    for (const row of raw) {
      const key =
        granularity === 'monthly' ? row.date.slice(0, 7) : getIsoWeekKey(row.date);
      const existing = grouped.get(key) ?? { label: key, revenue: 0, orders: 0 };
      existing.revenue = Number((existing.revenue + Number(row.total_usd || 0)).toFixed(2));
      existing.orders += Number(row.orders_count || 0);
      grouped.set(key, existing);
    }
    return Array.from(grouped.values());
  }, [salesReport, granularity]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title={t.dashboard.title} subtitle={t.dashboard.subtitle} />
        <TableSkeleton rows={6} />
      </div>
    );
  }

  if (isError || !dashboard) {
    return (
      <div className="space-y-6">
        <PageHeader title={t.dashboard.title} subtitle={t.dashboard.subtitle} />
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      </div>
    );
  }

  const { summary, recent_orders, recent_activity_logs } = dashboard;
  const lowStockRows = (inventoryOverview?.low_stock_variants ?? []).slice(0, 4);
  const outOfStockCount = (inventoryOverview?.low_stock_variants ?? []).filter(
    (v) => v.available_quantity === 0
  ).length;
  const expiringRows = [
    ...(inventoryOverview?.expired_batches ?? []),
    ...(inventoryOverview?.near_expiry_batches ?? []),
  ].slice(0, 4);

  return (
    <div ref={rootRef} className="space-y-6">
      <PageHeader
        title={t.dashboard.title}
        subtitle={t.dashboard.subtitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {/* Compact Date Range Selector */}
            <div
              role="group"
              aria-label="Dashboard analytics period"
              className="flex border border-[#E5E9E5] bg-white text-xs font-medium"
            >
              {([7, 30, 90] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDaysWindow(d)}
                  className={`h-9 px-3 transition-colors ${
                    daysWindow === d
                      ? 'bg-[#164A36] text-white'
                      : 'text-[#606760] hover:bg-[#F4F7F5] hover:text-[#111111]'
                  }`}
                >
                  {d}D
                </button>
              ))}
            </div>

            {hasAnyPermission(['purchase_receipts.manage']) && (
              <Link
                to="/admin/purchases"
                className="inline-flex h-9 items-center gap-1.5 border border-[#E5E9E5] bg-white px-3.5 text-xs font-medium uppercase tracking-[0.06em] text-[#111111] transition-colors hover:border-[#164A36] hover:bg-[#F4F7F5]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#164A36]" />
                <span>{t.dashboard.newPurchaseReceipt}</span>
              </Link>
            )}

            {hasAnyPermission(['products.manage']) && (
              <Link
                to="/admin/products"
                className="inline-flex h-9 items-center gap-1.5 bg-[#164A36] px-3.5 text-xs font-medium uppercase tracking-[0.06em] text-white transition-colors hover:bg-[#103D2D]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.dashboard.addProduct}</span>
              </Link>
            )}
          </div>
        }
      />

      {/* 6 Compact Operational KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label={t.dashboard.kpiSales}
          value={formatMoney(summary.total_revenue_formatted ?? summary.total_revenue_usd)}
          subValue={`Accounting: $${summary.total_revenue_usd} USD`}
          icon={<DollarSign className="h-4 w-4" />}
          tone="success"
        />
        <StatCard
          label={t.dashboard.kpiOrders}
          value={summary.total_orders}
          subValue={`${summary.active_products} active products`}
          icon={<ShoppingCart className="h-4 w-4" />}
        />
        <StatCard
          label={t.dashboard.kpiPendingOrders}
          value={summary.pending_orders}
          subValue="Awaiting confirmation"
          icon={<Clock className="h-4 w-4" />}
          tone={summary.pending_orders > 0 ? 'warning' : 'default'}
        />
        <StatCard
          label={t.dashboard.kpiCustomers}
          value={summary.total_customers}
          subValue="Registered accounts"
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label={t.dashboard.kpiLowStock}
          value={summary.low_stock_variants_count}
          subValue="At or below threshold"
          icon={<AlertTriangle className="h-4 w-4" />}
          tone={summary.low_stock_variants_count > 0 ? 'warning' : 'default'}
        />
        <StatCard
          label={t.dashboard.kpiExpiringBatches}
          value={summary.near_expiry_batches_count}
          subValue="Within expiry window"
          icon={<CalendarClock className="h-4 w-4" />}
          tone={summary.near_expiry_batches_count > 0 ? 'danger' : 'default'}
        />
      </div>

      {/* Analytics Chart + Best Sellers */}
      {canViewReports && (
        <div data-dash-section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-8">
            <CardHeader
              title={`Sales Analytics (${fromDate} to ${toDate})`}
              subtitle={`Net Order Value: ${formatMoney(
                salesReport?.totals?.net_order_value_usd ?? '0.00'
              )} across ${salesReport?.totals?.orders_count ?? 0} order(s)`}
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex border border-[#E5E9E5] text-[11px] font-medium">
                    {(['revenue', 'orders'] as const).map((metric) => (
                      <button
                        key={metric}
                        type="button"
                        onClick={() => setChartMetric(metric)}
                        className={`px-2.5 py-1 capitalize transition-colors ${
                          chartMetric === metric
                            ? 'bg-[#164A36] text-white'
                            : 'bg-white text-[#606760] hover:text-[#111111]'
                        }`}
                      >
                        {metric}
                      </button>
                    ))}
                  </div>

                  <div className="flex border border-[#E5E9E5] text-[11px] font-medium">
                    {(['daily', 'weekly', 'monthly'] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGranularity(g)}
                        className={`px-2.5 py-1 capitalize transition-colors ${
                          granularity === g
                            ? 'bg-[#111111] text-white'
                            : 'bg-white text-[#606760] hover:text-[#111111]'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
              }
            />

            <CardBody>
              <div className="h-64 w-full">
                {chartData.length === 0 ? (
                  <div className="flex h-full items-center justify-center border border-dashed border-[#E5E9E5] bg-[#F7F8F7] text-xs text-[#606760]">
                    No sales transactions recorded in this date window yet.
                  </div>
                ) : chartMetric === 'revenue' ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E9E5" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#606760' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#606760' }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        name="Revenue (USD)"
                        stroke="#164A36"
                        strokeWidth={2}
                        fill="#164A36"
                        fillOpacity={0.12}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E9E5" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#606760' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#606760' }} />
                      <Tooltip />
                      <Bar dataKey="orders" name="Orders" fill="#2F7655" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </CardBody>
          </Card>

          {/* Best Sellers */}
          <Card className="lg:col-span-4">
            <CardHeader
              title={t.dashboard.topProducts}
              action={
                <Link
                  to="/admin/reports/products"
                  className="text-xs font-medium text-[#164A36] hover:underline"
                >
                  Full Report
                </Link>
              }
            />
            <CardBody className="py-2">
              {(productReport?.top_selling_variants ?? []).length === 0 ? (
                <p className="py-10 text-center text-xs text-[#606760]">
                  No completed product sales yet.
                </p>
              ) : (
                <div className="divide-y divide-[#E5E9E5]">
                  {(productReport?.top_selling_variants ?? []).map((item) => (
                    <div
                      key={item.product_variant_id}
                      className="flex items-center justify-between gap-3 py-3 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center border border-[#E5E9E5] bg-[#F7F8F7] text-[#606760]">
                          <Package className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[#111111]">
                            {item.product_name_snapshot}
                          </p>
                          <p className="truncate text-[11px] text-[#606760]">
                            {item.variant_name_snapshot} • {item.total_units_sold} sold
                          </p>
                        </div>
                      </div>
                      <span className="tabular-nums shrink-0 font-semibold text-[#164A36]">
                        {formatMoney(item.total_revenue_usd)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      )}

      {/* Recent Orders + Inventory Alerts */}
      <div data-dash-section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title={t.dashboard.recentOrders}
            action={
              hasAnyPermission(['orders.view', 'orders.manage']) && (
                <Link
                  to="/admin/orders"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#164A36] hover:underline"
                >
                  <span>View All</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E9E5] bg-[#F7F8F7] text-[11px] font-medium uppercase tracking-[0.06em] text-[#606760]">
                <tr>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Date (ICT)</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E5]">
                {recent_orders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-[#606760]">
                      No orders placed yet.
                    </td>
                  </tr>
                ) : (
                  recent_orders.map((ord) => (
                    <tr key={ord.id} className="transition-colors hover:bg-[#F4F7F5]/65">
                      <td className="px-4 py-3 font-mono font-medium text-[#164A36]">
                        {ord.order_number}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#111111]">
                        {ord.customer_name}
                      </td>
                      <td className="px-4 py-3 text-[#606760]">
                        {formatPhnomPenhDateTime(ord.placed_at)}
                      </td>
                      <td className="tabular-nums px-4 py-3 font-medium text-[#111111]">
                        {formatMoney(ord.grand_total)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge status={ord.payment_status} />
                          {ord.payment_method && (
                            <span className="text-[10px] font-medium uppercase tracking-wider text-[#606760]">
                              {ord.payment_method === 'aba_payway'
                                ? 'ABA PayWay'
                                : ord.payment_method}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={ord.order_status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/admin/orders?search=${encodeURIComponent(ord.order_number)}`}
                          className="text-xs font-medium text-[#164A36] hover:underline"
                        >
                          Manage
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Inventory & FEFO Batch Alerts */}
        <Card className="lg:col-span-5">
          <CardHeader
            title={t.dashboard.inventoryHealth}
            subtitle={
              inventoryOverview
                ? `${outOfStockCount} out of stock • ${inventoryOverview.near_expiry_count} near expiry`
                : 'Stock & FEFO threshold monitor'
            }
            action={
              canViewInventory && (
                <Link
                  to="/admin/inventory/batches"
                  className="text-xs font-medium text-[#164A36] hover:underline"
                >
                  Inspect Batches
                </Link>
              )
            }
          />
          <CardBody className="space-y-4">
            {!canViewInventory ? (
              <p className="py-8 text-center text-xs text-[#606760]">
                Inventory alert details require inventory view permission.
              </p>
            ) : lowStockRows.length === 0 && expiringRows.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#606760]">
                All active product variants and batches are healthy.
              </p>
            ) : (
              <>
                {lowStockRows.length > 0 && (
                  <div>
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#606760]">
                      Low & Out-of-Stock Variants
                    </p>
                    <div className="divide-y divide-[#E5E9E5] border border-[#E5E9E5]">
                      {lowStockRows.map((v) => (
                        <div
                          key={v.id}
                          className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[#111111]">{v.product_name}</p>
                            <p className="truncate text-[11px] text-[#606760]">
                              {v.variant_name} • {v.sku}
                            </p>
                          </div>
                          <StatusBadge
                            status={v.available_quantity === 0 ? 'out_of_stock' : 'low_stock'}
                            label={
                              v.available_quantity === 0
                                ? 'Out of stock'
                                : `${v.available_quantity} left`
                            }
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {expiringRows.length > 0 && (
                  <div>
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#606760]">
                      Expiring & Expired FEFO Batches
                    </p>
                    <div className="divide-y divide-[#E5E9E5] border border-[#E5E9E5]">
                      {expiringRows.map((b) => {
                        const days = daysUntilExpiry(b.expiry_date);
                        return (
                          <div
                            key={b.id}
                            className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium text-[#111111]">
                                {b.variant?.product?.name ?? b.batch_number}
                              </p>
                              <p className="truncate font-mono text-[11px] text-[#606760]">
                                {b.batch_number} • Exp: {formatPhnomPenhDate(b.expiry_date)}
                              </p>
                            </div>
                            <StatusBadge
                              status={days <= 0 ? 'expired' : 'near_expiry'}
                              label={days <= 0 ? 'Expired' : `${days}d left`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Recent Staff Activity */}
      {recent_activity_logs.length > 0 && (
        <Card>
          <CardHeader
            title={t.dashboard.recentAudit}
            action={
              hasAnyPermission(['settings.manage']) && (
                <Link
                  to="/admin/activity-logs"
                  className="text-xs font-medium text-[#164A36] hover:underline"
                >
                  Full Audit Log
                </Link>
              )
            }
          />
          <div className="grid grid-cols-1 divide-y divide-[#E5E9E5] md:grid-cols-2 md:divide-x md:divide-y-0">
            {recent_activity_logs.slice(0, 4).map((log) => (
              <div key={log.id} className="px-5 py-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-medium text-[#164A36]">
                    {log.action}
                  </span>
                  <span className="text-[11px] text-[#858B85]">
                    {formatPhnomPenhDateTime(log.created_at)}
                  </span>
                </div>
                <p className="mt-1 text-[#111111]">{log.description}</p>
                {log.actor && (
                  <p className="mt-0.5 text-[11px] text-[#606760]">By: {log.actor.name}</p>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

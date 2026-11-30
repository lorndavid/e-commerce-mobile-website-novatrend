import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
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
  CreditCard,
  ArrowRight,
} from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ErrorState, TableSkeleton } from '../../components/feedback/FeedbackComponents';
import { dashboardApi } from '../../services/dashboard-api';
import { reportsApi } from '../../services/reports-api';
import { extractApiError } from '../../services/api-client';
import { useAdminCurrency } from '../../hooks/useAdminCurrency';
import { useAdminTranslation } from '../../hooks/useAdminTranslation';
import { usePermissions } from '../../hooks/usePermissions';
import { formatPhnomPenhDateTime } from '../../utils/date';

export function DashboardOverviewPage() {
  const { t } = useAdminTranslation();
  const { formatMoney } = useAdminCurrency();
  const { hasAnyPermission } = usePermissions();

  const [daysWindow, setDaysWindow] = useState<7 | 30 | 90>(30);
  const fromDate = (() => {
    const d = new Date();
    d.setDate(d.getDate() - daysWindow);
    return d.toISOString().slice(0, 10);
  })();
  const toDate = new Date().toISOString().slice(0, 10);

  const {
    data: dashboard,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => dashboardApi.getOverview(),
  });

  const canViewReports = hasAnyPermission(['reports.view']);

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
  const chartData = (salesReport?.daily_breakdown ?? []).map((row) => ({
    date: row.date,
    revenue: Number(row.total_usd || 0),
    orders: Number(row.orders_count || 0),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.dashboard.title}
        subtitle={t.dashboard.subtitle}
        actions={
          <div className="flex flex-wrap gap-2">
            {hasAnyPermission(['products.manage']) && (
              <Link
                to="/admin/products"
                className="inline-flex h-9 items-center gap-1.5 bg-[#164A36] px-3.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#103D2D]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.dashboard.addProduct}</span>
              </Link>
            )}
            {hasAnyPermission(['purchase_receipts.manage']) && (
              <Link
                to="/admin/purchases"
                className="inline-flex h-9 items-center gap-1.5 border border-[#E5E8E3] bg-white px-3.5 text-xs font-semibold uppercase tracking-wider text-[#171A17] hover:border-[#164A36]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#164A36]" />
                <span>{t.dashboard.newPurchaseReceipt}</span>
              </Link>
            )}
            {hasAnyPermission(['orders.view', 'orders.manage']) && (
              <Link
                to="/admin/orders?status=pending"
                className="inline-flex h-9 items-center gap-1.5 border border-[#E5E8E3] bg-white px-3.5 text-xs font-semibold uppercase tracking-wider text-[#171A17] hover:border-[#164A36]"
              >
                <Clock className="h-3.5 w-3.5 text-amber-700" />
                <span>{t.dashboard.reviewPendingOrders}</span>
              </Link>
            )}
            {hasAnyPermission(['payments.view', 'payments.verify']) && (
              <Link
                to="/admin/payments"
                className="inline-flex h-9 items-center gap-1.5 border border-[#E5E8E3] bg-white px-3.5 text-xs font-semibold uppercase tracking-wider text-[#171A17] hover:border-[#164A36]"
              >
                <CreditCard className="h-3.5 w-3.5 text-[#164A36]" />
                <span>{t.dashboard.verifyPayments}</span>
              </Link>
            )}
          </div>
        }
      />

      {/* 6 Top KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label={t.dashboard.kpiSales}
          value={formatMoney(summary.total_revenue_formatted ?? summary.total_revenue_usd)}
          subValue={`Accounting: $${summary.total_revenue_usd} USD`}
          icon={<DollarSign className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          label={t.dashboard.kpiOrders}
          value={summary.total_orders}
          subValue={`${summary.active_products} active catalog products`}
          icon={<ShoppingCart className="h-5 w-5" />}
        />
        <StatCard
          label={t.dashboard.kpiPendingOrders}
          value={summary.pending_orders}
          subValue="Awaiting confirmation"
          icon={<Clock className="h-5 w-5" />}
          tone={summary.pending_orders > 0 ? 'warning' : 'default'}
        />
        <StatCard
          label={t.dashboard.kpiCustomers}
          value={summary.total_customers}
          subValue="Registered accounts"
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          label={t.dashboard.kpiLowStock}
          value={summary.low_stock_variants_count}
          subValue="At or below threshold"
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={summary.low_stock_variants_count > 0 ? 'warning' : 'default'}
        />
        <StatCard
          label={t.dashboard.kpiExpiringBatches}
          value={summary.near_expiry_batches_count}
          subValue="Within expiry warning window"
          icon={<CalendarClock className="h-5 w-5" />}
          tone={summary.near_expiry_batches_count > 0 ? 'danger' : 'default'}
        />
      </div>

      {/* Sales Chart & Top Products */}
      {canViewReports && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="border border-[#E5E8E3] bg-white p-5 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E8E3] pb-4">
              <div>
                <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171A17]">
                  Revenue Performance ({fromDate} to {toDate})
                </h2>
                <p className="mt-0.5 text-xs text-[#666E67]">
                  Net Order Value:{' '}
                  <strong>{formatMoney(salesReport?.totals?.net_order_value_usd ?? '0.00')}</strong>{' '}
                  across {salesReport?.totals?.orders_count ?? 0} order(s)
                </p>
              </div>
              <div className="flex border border-[#E5E8E3] text-xs font-semibold">
                {([7, 30, 90] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDaysWindow(d)}
                    className={`px-3 py-1 ${
                      daysWindow === d
                        ? 'bg-[#164A36] text-white'
                        : 'bg-white text-[#666E67] hover:text-[#171A17]'
                    }`}
                  >
                    {d}D
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 h-64 w-full">
              {chartData.length === 0 ? (
                <div className="flex h-full items-center justify-center bg-[#F7F8F6] text-xs text-[#666E67]">
                  No sales transactions recorded in this date window yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E8E3" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name="Revenue (USD)"
                      stroke="#164A36"
                      fill="#164A36"
                      fillOpacity={0.14}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Top Products */}
          <div className="border border-[#E5E8E3] bg-white p-5 lg:col-span-4">
            <div className="flex items-center justify-between border-b border-[#E5E8E3] pb-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171A17]">
                {t.dashboard.topProducts}
              </h2>
              <Link
                to="/admin/reports/products"
                className="text-xs font-semibold text-[#164A36] hover:underline"
              >
                Full Report
              </Link>
            </div>

            <div className="mt-4 divide-y divide-[#E5E8E3]">
              {(productReport?.top_selling_variants ?? []).length === 0 ? (
                <p className="py-8 text-center text-xs text-[#666E67]">
                  No completed product sales yet.
                </p>
              ) : (
                (productReport?.top_selling_variants ?? []).map((item) => (
                  <div
                    key={item.product_variant_id}
                    className="flex items-center justify-between py-3 text-xs"
                  >
                    <div className="pr-3">
                      <p className="font-semibold text-[#171A17]">
                        {item.product_name_snapshot}
                      </p>
                      <p className="text-[#666E67]">
                        {item.variant_name_snapshot} • {item.total_units_sold} units
                      </p>
                    </div>
                    <span className="font-semibold text-[#164A36]">
                      {formatMoney(item.total_revenue_usd)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Recent Orders & Recent Staff Audit Logs */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Orders Table */}
        <div className="border border-[#E5E8E3] bg-white lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E5E8E3] px-5 py-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171A17]">
              {t.dashboard.recentOrders}
            </h2>
            {hasAnyPermission(['orders.view', 'orders.manage']) && (
              <Link
                to="/admin/orders"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#164A36] hover:underline"
              >
                <span>View All</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E8E3] bg-[#F0F2EE] text-[11px] font-semibold uppercase text-[#666E67]">
                <tr>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Placed (ICT)</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E8E3]">
                {recent_orders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[#666E67]">
                      No orders placed yet.
                    </td>
                  </tr>
                ) : (
                  recent_orders.map((ord) => (
                    <tr key={ord.id} className="hover:bg-[#F7F8F6]">
                      <td className="px-4 py-3 font-mono font-semibold text-[#164A36]">
                        <Link to="/admin/orders">{ord.order_number}</Link>
                      </td>
                      <td className="px-4 py-3 font-medium text-[#171A17]">
                        {ord.customer_name}
                      </td>
                      <td className="px-4 py-3 text-[#666E67]">
                        {formatPhnomPenhDateTime(ord.placed_at)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#171A17]">
                        {formatMoney(ord.grand_total)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={ord.payment_status} />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={ord.order_status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Audit Trail */}
        <div className="border border-[#E5E8E3] bg-white lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#E5E8E3] px-5 py-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171A17]">
              {t.dashboard.recentAudit}
            </h2>
            {hasAnyPermission(['settings.manage']) && (
              <Link
                to="/admin/activity-logs"
                className="text-xs font-semibold text-[#164A36] hover:underline"
              >
                Full Audit Log
              </Link>
            )}
          </div>

          <div className="divide-y divide-[#E5E8E3] px-5">
            {recent_activity_logs.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#666E67]">
                No administrative actions logged yet.
              </p>
            ) : (
              recent_activity_logs.map((log) => (
                <div key={log.id} className="py-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold text-[#164A36]">
                      {log.action}
                    </span>
                    <span className="text-[11px] text-[#929892]">
                      {formatPhnomPenhDateTime(log.created_at)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#171A17]">{log.description}</p>
                  {log.actor && (
                    <p className="mt-0.5 text-[11px] text-[#666E67]">
                      By: {log.actor.name}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

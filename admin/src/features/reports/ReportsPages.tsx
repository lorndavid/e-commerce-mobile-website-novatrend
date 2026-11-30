import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { FormField, TextInput } from '../../components/forms/FormControls';
import { ErrorState, TableSkeleton } from '../../components/feedback/FeedbackComponents';
import { reportsApi } from '../../services/reports-api';
import { extractApiError } from '../../services/api-client';
import { useAdminCurrency } from '../../hooks/useAdminCurrency';
import { daysUntilExpiry, formatPhnomPenhDate } from '../../utils/date';

export function SalesReportPage() {
  const { formatMoney } = useAdminCurrency();
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-report-sales', from, to],
    queryFn: () => reportsApi.getSalesReport({ from, to }),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Sales & Revenue Analytics" />
        <TableSkeleton rows={5} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Sales & Revenue Analytics" />
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      </div>
    );
  }

  const ordersCount = data.totals.orders_count || 0;
  const netVal = Number(data.totals.net_order_value_usd || 0);
  const avgOrderVal = ordersCount > 0 ? (netVal / ordersCount).toFixed(2) : '0.00';

  const chartData = (data.daily_breakdown ?? []).map((d) => ({
    date: d.date,
    revenue: Number(d.total_usd || 0),
    orders: Number(d.orders_count || 0),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales & Revenue Report"
        subtitle="Real-time accounting metrics in USD with configurable KHR conversion."
      />

      {/* Date Range Filter */}
      <div className="flex flex-wrap items-end gap-4 border border-[#E5E8E3] bg-white p-4">
        <FormField label="From Date" htmlFor="rep-from">
          <TextInput
            id="rep-from"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </FormField>
        <FormField label="To Date" htmlFor="rep-to">
          <TextInput
            id="rep-to"
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </FormField>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Completed Orders"
          value={ordersCount}
          subValue={`${data.period.from} to ${data.period.to}`}
        />
        <StatCard
          label="Gross Product Sales"
          value={formatMoney(data.totals.gross_sales_usd)}
          subValue={`$${data.totals.gross_sales_usd} USD`}
        />
        <StatCard
          label="Coupon Discounts"
          value={formatMoney(data.totals.discounts_usd)}
          subValue={`-$${data.totals.discounts_usd} USD`}
        />
        <StatCard
          label="Net Order Value"
          value={formatMoney(data.totals.net_order_value_usd)}
          subValue={`Avg Order: ${formatMoney(avgOrderVal)}`}
          tone="success"
        />
        <StatCard
          label="Collected Paid Revenue"
          value={formatMoney(data.totals.collected_paid_revenue_usd)}
          subValue={`$${data.totals.collected_paid_revenue_usd} USD`}
          tone="success"
        />
      </div>

      {/* Chart & Payment Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="border border-[#E5E8E3] bg-white p-5 lg:col-span-8">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-[#171A17]">
            Daily Order Revenue (USD)
          </h2>
          <div className="h-64 w-full">
            {chartData.length === 0 ? (
              <div className="flex h-full items-center justify-center bg-[#F7F8F6] text-xs text-[#666E67]">
                No daily orders in selected period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E8E3" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="revenue" name="Revenue (USD)" fill="#164A36" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="border border-[#E5E8E3] bg-white p-5 lg:col-span-4">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-[#171A17]">
            Revenue by Payment Method
          </h2>
          <div className="divide-y divide-[#E5E8E3] text-xs">
            {data.by_payment_method.length === 0 ? (
              <p className="py-6 text-center text-[#666E67]">No payment breakdown yet.</p>
            ) : (
              data.by_payment_method.map((pm) => (
                <div
                  key={pm.payment_method}
                  className="flex items-center justify-between py-3"
                >
                  <div>
                    <p className="font-semibold uppercase text-[#171A17]">
                      {pm.payment_method.replace('_', ' ')}
                    </p>
                    <p className="text-[#666E67]">{pm.orders_count} order(s)</p>
                  </div>
                  <span className="font-semibold text-[#164A36]">
                    {formatMoney(pm.total_usd)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function InventoryReportPage() {
  const { formatMoney } = useAdminCurrency();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-report-inventory'],
    queryFn: () => reportsApi.getInventoryReport(),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Inventory Valuation & Expiry Report" />
        <TableSkeleton rows={5} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Inventory Valuation & Expiry Report" />
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      </div>
    );
  }

  const { overview } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory Valuation & Expiry Report"
        subtitle="Calculated from active non-expired batches (remaining_quantity × unit_cost)."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active Stock Cost Valuation"
          value={formatMoney(data.total_active_stock_cost_valuation_usd)}
          subValue={`$${data.total_active_stock_cost_valuation_usd} USD at cost`}
          tone="success"
        />
        <StatCard
          label="Active Non-Expired Batches"
          value={overview.active_batches_count}
          subValue={`Warning window: ${overview.expiry_warning_days} days`}
        />
        <StatCard
          label="Near-Expiry Batches"
          value={overview.near_expiry_count}
          tone={overview.near_expiry_count > 0 ? 'warning' : 'default'}
        />
        <StatCard
          label="Low-Stock Variants"
          value={overview.low_stock_variants_count}
          tone={overview.low_stock_variants_count > 0 ? 'warning' : 'default'}
        />
      </div>

      {/* Near Expiry Table */}
      <div className="border border-[#E5E8E3] bg-white">
        <div className="border-b border-[#E5E8E3] px-5 py-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171A17]">
            Near-Expiry & Expired Batch Audit
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E8E3] bg-[#F0F2EE] text-[11px] font-semibold uppercase text-[#666E67]">
              <tr>
                <th className="px-4 py-3">Batch #</th>
                <th className="px-4 py-3">Product & Variant</th>
                <th className="px-4 py-3">Expiry Date</th>
                <th className="px-4 py-3">Remaining Qty</th>
                <th className="px-4 py-3">Unit Cost</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E8E3]">
              {[...overview.near_expiry_batches, ...overview.expired_batches].length ===
              0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#666E67]">
                    All active batches have healthy shelf life (&gt;
                    {overview.expiry_warning_days} days).
                  </td>
                </tr>
              ) : (
                [...overview.near_expiry_batches, ...overview.expired_batches].map(
                  (b) => (
                    <tr key={b.id} className="hover:bg-[#F7F8F6]">
                      <td className="px-4 py-3 font-mono font-semibold text-[#171A17]">
                        {b.batch_number}
                      </td>
                      <td className="px-4 py-3">
                        {b.variant?.product?.name} ({b.variant?.variant_name})
                      </td>
                      <td className="px-4 py-3">
                        {formatPhnomPenhDate(b.expiry_date)} ({daysUntilExpiry(b.expiry_date)}
                        d)
                      </td>
                      <td className="px-4 py-3 font-semibold">{b.remaining_quantity}</td>
                      <td className="px-4 py-3">{formatMoney(b.unit_cost)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          status={
                            daysUntilExpiry(b.expiry_date) <= 0
                              ? 'expired'
                              : 'near_expiry'
                          }
                        />
                      </td>
                    </tr>
                  )
                )
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function ProductReportPage() {
  const { formatMoney } = useAdminCurrency();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-report-products'],
    queryFn: () => reportsApi.getProductsReport(25),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Product Performance Report" />
        <TableSkeleton rows={5} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Product Performance Report" />
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      </div>
    );
  }

  const rows = data.top_selling_variants ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Product & Variant Performance Report"
        subtitle="Ranked by total units sold and revenue across non-cancelled orders."
      />

      <div className="border border-[#E5E8E3] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E8E3] bg-[#F0F2EE] text-[11px] font-semibold uppercase text-[#666E67]">
              <tr>
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Product Name</th>
                <th className="px-4 py-3">Variant (Size / Shade)</th>
                <th className="px-4 py-3">Units Sold</th>
                <th className="px-4 py-3">Total Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E8E3]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#666E67]">
                    No product sales recorded yet.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={`${r.product_variant_id}-${idx}`} className="hover:bg-[#F7F8F6]">
                    <td className="px-4 py-3 font-bold text-[#164A36]">#{idx + 1}</td>
                    <td className="px-4 py-3 font-mono text-[#666E67]">{r.sku_snapshot}</td>
                    <td className="px-4 py-3 font-semibold text-[#171A17]">
                      {r.product_name_snapshot}
                    </td>
                    <td className="px-4 py-3 text-[#666E67]">{r.variant_name_snapshot}</td>
                    <td className="px-4 py-3 font-bold text-[#171A17]">
                      {r.total_units_sold}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#164A36]">
                      {formatMoney(r.total_revenue_usd)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

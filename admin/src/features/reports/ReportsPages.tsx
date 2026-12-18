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
import { Download } from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { FormField, TextInput } from '../../components/forms/FormControls';
import { ErrorState, TableSkeleton } from '../../components/feedback/FeedbackComponents';
import { reportsApi } from '../../services/reports-api';
import { extractApiError } from '../../services/api-client';
import { useAdminCurrency } from '../../hooks/useAdminCurrency';
import { daysUntilExpiry, formatPhnomPenhDate } from '../../utils/date';
import { cleanCatalogLabel } from '../../utils/catalog';

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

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
        <PageHeader title="Sales Reports" />
        <TableSkeleton rows={5} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Sales Reports" />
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

  const handleExport = () => {
    downloadCsv(
      `novatrend-sales-${from}-to-${to}.csv`,
      ['Date', 'Orders Count', 'Total USD'],
      (data.daily_breakdown ?? []).map((d) => [d.date, d.orders_count, d.total_usd])
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Reports"
        subtitle="Real-time accounting metrics in USD with configurable KHR conversion."
        actions={
          <Button
            variant="secondary"
            leftIcon={<Download className="h-3.5 w-3.5 text-[#164A36]" />}
            onClick={handleExport}
          >
            Export CSV
          </Button>
        }
      />

      {/* Date Range Filter */}
      <div className="flex flex-wrap items-end gap-4 border border-[#E5E9E5] bg-white p-4">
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
        <Card className="lg:col-span-8">
          <CardHeader title="Daily Order Revenue (USD)" />
          <CardBody>
            <div className="h-64 w-full">
              {chartData.length === 0 ? (
                <div className="flex h-full items-center justify-center border border-dashed border-[#E5E9E5] bg-[#F7F8F7] text-xs text-[#606760]">
                  No daily orders in selected period.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E9E5" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#606760' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#606760' }} />
                    <Tooltip />
                    <Bar dataKey="revenue" name="Revenue (USD)" fill="#164A36" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardBody>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader title="Revenue by Payment Method" />
          <CardBody className="py-2">
            <div className="divide-y divide-[#E5E9E5] text-xs">
              {data.by_payment_method.length === 0 ? (
                <p className="py-8 text-center text-[#606760]">No payment breakdown yet.</p>
              ) : (
                data.by_payment_method.map((pm) => (
                  <div
                    key={pm.payment_method}
                    className="flex items-center justify-between py-3"
                  >
                    <div>
                      <p className="font-medium uppercase text-[#111111]">
                        {pm.payment_method.replace('_', ' ')}
                      </p>
                      <p className="text-[#606760]">{pm.orders_count} order(s)</p>
                    </div>
                    <span className="tabular-nums font-semibold text-[#164A36]">
                      {formatMoney(pm.total_usd)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </CardBody>
        </Card>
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
        <PageHeader title="Inventory Reports" />
        <TableSkeleton rows={5} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Inventory Reports" />
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      </div>
    );
  }

  const { overview } = data;
  const auditBatches = [...overview.near_expiry_batches, ...overview.expired_batches];

  const handleExport = () => {
    downloadCsv(
      'novatrend-inventory-expiry-report.csv',
      ['Batch Number', 'Product', 'Variant', 'Expiry Date', 'Remaining Qty', 'Unit Cost USD'],
      auditBatches.map((b) => [
        b.batch_number,
        b.variant?.product?.name ?? '',
        b.variant?.variant_name ?? '',
        b.expiry_date,
        b.remaining_quantity,
        b.unit_cost,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory Reports"
        subtitle="Calculated from active non-expired batches (remaining_quantity × unit_cost)."
        actions={
          <Button
            variant="secondary"
            leftIcon={<Download className="h-3.5 w-3.5 text-[#164A36]" />}
            onClick={handleExport}
          >
            Export CSV
          </Button>
        }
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
      <Card>
        <CardHeader title="Near-Expiry & Expired Batch Audit" />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E9E5] bg-[#F7F8F7] text-[11px] font-medium uppercase tracking-[0.06em] text-[#606760]">
              <tr>
                <th className="px-4 py-3">Batch #</th>
                <th className="px-4 py-3">Product & Variant</th>
                <th className="px-4 py-3">Expiry Date</th>
                <th className="px-4 py-3">Remaining Qty</th>
                <th className="px-4 py-3">Unit Cost</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9E5]">
              {auditBatches.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#606760]">
                    All active batches have healthy shelf life (&gt;
                    {overview.expiry_warning_days} days).
                  </td>
                </tr>
              ) : (
                auditBatches.map((b) => (
                  <tr key={b.id} className="transition-colors hover:bg-[#F4F7F5]/65">
                    <td className="px-4 py-3 font-mono font-medium text-[#111111]">
                      {b.batch_number}
                    </td>
                    <td className="px-4 py-3">
                      {b.variant?.product?.name} ({b.variant?.variant_name})
                    </td>
                    <td className="px-4 py-3 text-[#606760]">
                      {formatPhnomPenhDate(b.expiry_date)} ({daysUntilExpiry(b.expiry_date)}d)
                    </td>
                    <td className="tabular-nums px-4 py-3 font-medium">
                      {b.remaining_quantity}
                    </td>
                    <td className="tabular-nums px-4 py-3">{formatMoney(b.unit_cost)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        status={
                          daysUntilExpiry(b.expiry_date) <= 0 ? 'expired' : 'near_expiry'
                        }
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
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
        <PageHeader title="Product Reports" />
        <TableSkeleton rows={5} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Product Reports" />
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      </div>
    );
  }

  const rows = data.top_selling_variants ?? [];

  const handleExport = () => {
    downloadCsv(
      'novatrend-product-performance.csv',
      ['Rank', 'SKU', 'Product', 'Variant', 'Units Sold', 'Total Revenue USD'],
      rows.map((r, idx) => [
        idx + 1,
        r.sku_snapshot,
        cleanCatalogLabel(r.product_name_snapshot),
        cleanCatalogLabel(r.variant_name_snapshot),
        r.total_units_sold,
        r.total_revenue_usd,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Product Reports"
        subtitle="Ranked by total units sold and revenue across non-cancelled orders."
        actions={
          <Button
            variant="secondary"
            leftIcon={<Download className="h-3.5 w-3.5 text-[#164A36]" />}
            onClick={handleExport}
          >
            Export CSV
          </Button>
        }
      />

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E9E5] bg-[#F7F8F7] text-[11px] font-medium uppercase tracking-[0.06em] text-[#606760]">
              <tr>
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Product Name</th>
                <th className="px-4 py-3">Variant (Size / Shade)</th>
                <th className="px-4 py-3">Units Sold</th>
                <th className="px-4 py-3 text-right">Total Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9E5]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#606760]">
                    No product sales recorded yet.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr
                    key={`${r.product_variant_id}-${idx}`}
                    className="transition-colors hover:bg-[#F4F7F5]/65"
                  >
                    <td className="tabular-nums px-4 py-3 font-semibold text-[#164A36]">
                      #{idx + 1}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#606760]">{r.sku_snapshot}</td>
                    <td className="px-4 py-3 font-medium text-[#111111]">
                      {cleanCatalogLabel(r.product_name_snapshot)}
                    </td>
                    <td className="px-4 py-3 text-[#606760]">{cleanCatalogLabel(r.variant_name_snapshot)}</td>
                    <td className="tabular-nums px-4 py-3 font-medium text-[#111111]">
                      {r.total_units_sold}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-semibold text-[#164A36]">
                      {formatMoney(r.total_revenue_usd)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

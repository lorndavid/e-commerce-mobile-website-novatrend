import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Boxes,
  AlertTriangle,
  CalendarClock,
  XCircle,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { SelectInput, TextInput } from '../../components/forms/FormControls';
import { ErrorState, TableSkeleton } from '../../components/feedback/FeedbackComponents';
import { inventoryApi } from '../../services/inventory-api';
import { productApi } from '../../services/product-api';
import { extractApiError } from '../../services/api-client';
import { formatPhnomPenhDate, daysUntilExpiry } from '../../utils/date';

export function InventoryOverviewPage() {
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');

  const {
    data: overview,
    isLoading: overviewLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-inventory-overview'],
    queryFn: () => inventoryApi.getOverview(),
  });

  const { data: productsData, isLoading: productsLoading } = useQuery({
    queryKey: ['admin-products-inventory', search],
    queryFn: () => productApi.getProducts({ search: search || undefined, per_page: 50 }),
  });

  if (overviewLoading || productsLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Inventory Health Overview" />
        <TableSkeleton rows={6} />
      </div>
    );
  }

  if (isError || !overview) {
    return (
      <div className="space-y-6">
        <PageHeader title="Inventory Health Overview" />
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      </div>
    );
  }

  const allVariants = (productsData?.products ?? []).flatMap((p) =>
    (p.variants ?? []).map((v) => ({
      ...v,
      productName: p.name,
      brandName: p.brand?.name ?? '—',
      categoryName: p.category?.name ?? '—',
    }))
  );

  const totalVariantsCount = allVariants.length;
  const totalAvailableUnits = allVariants.reduce(
    (sum, v) => sum + (v.available_quantity ?? 0),
    0
  );
  const outOfStockCount = allVariants.filter((v) => (v.available_quantity ?? 0) === 0).length;

  const filteredVariants = allVariants.filter((v) => {
    if (stockFilter === 'low') {
      return v.available_quantity > 0 && v.available_quantity <= (v.low_stock_threshold ?? 5);
    }
    if (stockFilter === 'out') {
      return v.available_quantity === 0;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory Health & Variant Stock Overview"
        subtitle={`FEFO (First Expired, First Out) batch-controlled inventory • Near-expiry warning window: ${overview.expiry_warning_days} days.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/admin/inventory/batches"
              className="inline-flex h-9 items-center gap-1.5 bg-[#164A36] px-3.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#103D2D]"
            >
              <span>Manage Batches & Adjustments</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/admin/purchases"
              className="inline-flex h-9 items-center border border-[#E5E8E3] bg-white px-3.5 text-xs font-semibold uppercase tracking-wider text-[#171A17] hover:border-[#164A36]"
            >
              Receive Stock (PO)
            </Link>
          </div>
        }
      />

      {/* 6 Inventory Health KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Total Tracked Variants"
          value={totalVariantsCount}
          subValue={`${overview.active_batches_count} active batches`}
          icon={<Boxes className="h-5 w-5" />}
        />
        <StatCard
          label="Available Sellable Units"
          value={totalAvailableUnits}
          subValue="Non-expired active stock"
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          label="Low Stock Variants"
          value={overview.low_stock_variants_count}
          subValue="At or below threshold"
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={overview.low_stock_variants_count > 0 ? 'warning' : 'default'}
        />
        <StatCard
          label="Out of Stock Variants"
          value={outOfStockCount}
          subValue="0 sellable units"
          icon={<XCircle className="h-5 w-5" />}
          tone={outOfStockCount > 0 ? 'danger' : 'default'}
        />
        <StatCard
          label={`Near Expiry (≤${overview.expiry_warning_days}d)`}
          value={overview.near_expiry_count}
          subValue="Batches approaching expiry"
          icon={<CalendarClock className="h-5 w-5" />}
          tone={overview.near_expiry_count > 0 ? 'warning' : 'default'}
        />
        <StatCard
          label="Expired Batches w/ Stock"
          value={overview.expired_with_stock_count}
          subValue="Excluded from FEFO sales"
          icon={<XCircle className="h-5 w-5" />}
          tone={overview.expired_with_stock_count > 0 ? 'danger' : 'default'}
        />
      </div>

      {/* Near Expiry & Low Stock Alert Panels */}
      {(overview.near_expiry_batches.length > 0 || overview.low_stock_variants.length > 0) && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="border border-amber-300 bg-amber-50/40 p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-amber-900">
              Near-Expiry Batch Warnings (≤{overview.expiry_warning_days} Days)
            </h2>
            {overview.near_expiry_batches.length === 0 ? (
              <p className="mt-2 text-xs text-[#666E67]">
                No active batches are currently within the near-expiry window.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-amber-200/70 text-xs">
                {overview.near_expiry_batches.slice(0, 5).map((b) => (
                  <div key={b.id} className="flex items-center justify-between py-2">
                    <div>
                      <p className="font-semibold text-[#171A17]">
                        Batch {b.batch_number} — {b.variant?.product?.name} (
                        {b.variant?.variant_name})
                      </p>
                      <p className="text-[#666E67]">
                        Remaining: {b.remaining_quantity} units • Expires:{' '}
                        {formatPhnomPenhDate(b.expiry_date)} ({daysUntilExpiry(b.expiry_date)}d)
                      </p>
                    </div>
                    <StatusBadge status="near_expiry" label={`${daysUntilExpiry(b.expiry_date)}d left`} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border border-[#E5E8E3] bg-white p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#171A17]">
              Low-Stock Replenishment Alerts
            </h2>
            {overview.low_stock_variants.length === 0 ? (
              <p className="mt-2 text-xs text-[#666E67]">
                All product variants are above their low-stock thresholds.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[#E5E8E3] text-xs">
                {overview.low_stock_variants.slice(0, 5).map((v) => (
                  <div key={v.id} className="flex items-center justify-between py-2">
                    <div>
                      <p className="font-semibold text-[#171A17]">
                        {v.product_name} — {v.variant_name}
                      </p>
                      <p className="font-mono text-[11px] text-[#666E67]">
                        SKU: {v.sku} • Threshold: {v.low_stock_threshold}
                      </p>
                    </div>
                    <span className="font-semibold text-amber-800">
                      {v.available_quantity} unit(s) left
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Variants Stock Table (Read-only figures; adjustments happen via Batch Adjustments) */}
      <div className="border border-[#E5E8E3] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E8E3] p-4">
          <TextInput
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product or variant SKU..."
            className="max-w-xs"
          />
          <SelectInput
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value as 'all' | 'low' | 'out')}
            className="max-w-xs"
          >
            <option value="all">All Stock Levels</option>
            <option value="low">Low Stock Only</option>
            <option value="out">Out of Stock Only</option>
          </SelectInput>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E8E3] bg-[#F0F2EE] text-[11px] font-semibold uppercase text-[#666E67]">
              <tr>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Product & Variant</th>
                <th className="px-4 py-3">Brand</th>
                <th className="px-4 py-3">Low-Stock Threshold</th>
                <th className="px-4 py-3">Available Quantity (FEFO)</th>
                <th className="px-4 py-3">Stock Health</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E8E3]">
              {filteredVariants.map((v) => {
                const avail = v.available_quantity ?? 0;
                const thresh = v.low_stock_threshold ?? 5;
                const health =
                  avail === 0 ? 'out_of_stock' : avail <= thresh ? 'low_stock' : 'in_stock';

                return (
                  <tr key={v.id} className="hover:bg-[#F7F8F6]">
                    <td className="px-4 py-3 font-mono font-semibold text-[#171A17]">
                      {v.sku}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#171A17]">{v.productName}</p>
                      <p className="text-[#666E67]">{v.variant_name}</p>
                    </td>
                    <td className="px-4 py-3 text-[#666E67]">{v.brandName}</td>
                    <td className="px-4 py-3 text-[#666E67]">{thresh} units</td>
                    <td className="px-4 py-3 font-semibold text-[#171A17]">
                      {avail} units
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={health} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

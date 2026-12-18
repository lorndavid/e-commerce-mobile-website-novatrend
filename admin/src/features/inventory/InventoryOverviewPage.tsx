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
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { DataTable, type DataColumn } from '../../components/tables/DataTable';
import { SelectInput, TextInput } from '../../components/forms/FormControls';
import { ErrorState, TableSkeleton } from '../../components/feedback/FeedbackComponents';
import { inventoryApi } from '../../services/inventory-api';
import { productApi } from '../../services/product-api';
import { extractApiError } from '../../services/api-client';
import { formatPhnomPenhDate, daysUntilExpiry } from '../../utils/date';
import { cleanCatalogLabel } from '../../utils/catalog';
import type { ProductVariant } from '../../types/admin';

interface EnrichedVariantRow extends ProductVariant {
  productName: string;
  brandName: string;
  categoryName: string;
}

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
        <PageHeader title="Inventory Overview" />
        <TableSkeleton rows={6} />
      </div>
    );
  }

  if (isError || !overview) {
    return (
      <div className="space-y-6">
        <PageHeader title="Inventory Overview" />
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      </div>
    );
  }

  const allVariants: EnrichedVariantRow[] = (productsData?.products ?? []).flatMap((p) =>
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

  const columns: DataColumn<EnrichedVariantRow>[] = [
    {
      key: 'sku',
      header: 'SKU',
      render: (v) => <span className="font-mono font-medium text-[#111111]">{v.sku}</span>,
    },
    {
      key: 'product',
      header: 'Product & Variant',
      render: (v) => (
        <div>
          <p className="font-medium text-[#111111]">{v.productName}</p>
          <p className="text-[11px] text-[#606760]">{v.variant_name}</p>
        </div>
      ),
    },
    {
      key: 'brand',
      header: 'Brand',
      render: (v) => <span className="text-[#606760]">{v.brandName}</span>,
    },
    {
      key: 'threshold',
      header: 'Threshold',
      render: (v) => (
        <span className="tabular-nums text-[#606760]">{v.low_stock_threshold ?? 5} units</span>
      ),
    },
    {
      key: 'available',
      header: 'Available (FEFO)',
      render: (v) => (
        <span className="tabular-nums font-semibold text-[#111111]">
          {v.available_quantity ?? 0} units
        </span>
      ),
    },
    {
      key: 'health',
      header: 'Stock Status',
      render: (v) => {
        const avail = v.available_quantity ?? 0;
        const thresh = v.low_stock_threshold ?? 5;
        const health = avail === 0 ? 'out_of_stock' : avail <= thresh ? 'low_stock' : 'in_stock';
        return <StatusBadge status={health} />;
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory Overview"
        subtitle={`FEFO batch-controlled stock levels • Near-expiry warning window: ${overview.expiry_warning_days} days.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/admin/purchases"
              className="inline-flex h-9 items-center border border-[#E5E9E5] bg-white px-3.5 text-xs font-medium uppercase tracking-[0.06em] text-[#111111] transition-colors hover:border-[#164A36] hover:bg-[#F4F7F5]"
            >
              Receive Stock (PO)
            </Link>
            <Link
              to="/admin/inventory/batches"
              className="inline-flex h-9 items-center gap-1.5 bg-[#164A36] px-3.5 text-xs font-medium uppercase tracking-[0.06em] text-white transition-colors hover:bg-[#103D2D]"
            >
              <span>Manage Batches</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        }
      />

      {/* 6 Inventory Health KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Tracked Variants"
          value={totalVariantsCount}
          subValue={`${overview.active_batches_count} active batches`}
          icon={<Boxes className="h-4 w-4" />}
        />
        <StatCard
          label="Available Units"
          value={totalAvailableUnits}
          subValue="Non-expired stock"
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="success"
        />
        <StatCard
          label="Low Stock"
          value={overview.low_stock_variants_count}
          subValue="At or below threshold"
          icon={<AlertTriangle className="h-4 w-4" />}
          tone={overview.low_stock_variants_count > 0 ? 'warning' : 'default'}
        />
        <StatCard
          label="Out of Stock"
          value={outOfStockCount}
          subValue="0 sellable units"
          icon={<XCircle className="h-4 w-4" />}
          tone={outOfStockCount > 0 ? 'danger' : 'default'}
        />
        <StatCard
          label={`Near Expiry (≤${overview.expiry_warning_days}d)`}
          value={overview.near_expiry_count}
          subValue="Approaching expiry"
          icon={<CalendarClock className="h-4 w-4" />}
          tone={overview.near_expiry_count > 0 ? 'warning' : 'default'}
        />
        <StatCard
          label="Expired w/ Stock"
          value={overview.expired_with_stock_count}
          subValue="Excluded from FEFO"
          icon={<XCircle className="h-4 w-4" />}
          tone={overview.expired_with_stock_count > 0 ? 'danger' : 'default'}
        />
      </div>

      {/* Near Expiry & Low Stock Alert Panels */}
      {(overview.near_expiry_batches.length > 0 || overview.low_stock_variants.length > 0) && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="border-amber-300 bg-amber-50/30">
            <CardHeader
              title={`Near-Expiry Batch Warnings (≤${overview.expiry_warning_days} Days)`}
              className="border-amber-200/70"
            />
            <CardBody className="py-2">
              {overview.near_expiry_batches.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#606760]">
                  No active batches are currently within the near-expiry window.
                </p>
              ) : (
                <div className="divide-y divide-amber-200/60 text-xs">
                  {overview.near_expiry_batches.slice(0, 5).map((b) => (
                    <div key={b.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#111111]">
                          Batch {b.batch_number} — {b.variant?.product?.name} (
                          {b.variant?.variant_name})
                        </p>
                        <p className="text-[11px] text-[#606760]">
                          Remaining: {b.remaining_quantity} • Expires:{' '}
                          {formatPhnomPenhDate(b.expiry_date)}
                        </p>
                      </div>
                      <StatusBadge
                        status="near_expiry"
                        label={`${daysUntilExpiry(b.expiry_date)}d left`}
                      />
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Low-Stock Replenishment Alerts" />
            <CardBody className="py-2">
              {overview.low_stock_variants.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#606760]">
                  All product variants are above their low-stock thresholds.
                </p>
              ) : (
                <div className="divide-y divide-[#E5E9E5] text-xs">
                  {overview.low_stock_variants.slice(0, 5).map((v) => (
                    <div key={v.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#111111]">
                          {cleanCatalogLabel(v.product_name)} — {cleanCatalogLabel(v.variant_name)}
                        </p>
                        <p className="font-mono text-[11px] text-[#606760]">
                          SKU: {v.sku} • Threshold: {v.low_stock_threshold}
                        </p>
                      </div>
                      <StatusBadge
                        status={v.available_quantity === 0 ? 'out_of_stock' : 'low_stock'}
                        label={`${v.available_quantity} left`}
                      />
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#E5E9E5] bg-white p-4">
        <TextInput
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search product or variant SKU..."
          aria-label="Search inventory variants"
          className="max-w-xs"
        />
        <SelectInput
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value as 'all' | 'low' | 'out')}
          aria-label="Filter by stock level"
          className="max-w-xs"
        >
          <option value="all">All Stock Levels</option>
          <option value="low">Low Stock Only</option>
          <option value="out">Out of Stock Only</option>
        </SelectInput>
      </div>

      <DataTable
        data={filteredVariants}
        columns={columns}
        keyExtractor={(v) => v.id}
        emptyTitle="No matching variants"
        emptyDescription="Clear your SKU search or stock threshold filter."
        mobileCardRender={(v) => {
          const avail = v.available_quantity ?? 0;
          const thresh = v.low_stock_threshold ?? 5;
          const health = avail === 0 ? 'out_of_stock' : avail <= thresh ? 'low_stock' : 'in_stock';
          return (
            <div className="space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-[#111111]">{v.productName}</p>
                  <p className="text-[11px] text-[#606760]">
                    {v.variant_name} • <span className="font-mono">{v.sku}</span>
                  </p>
                </div>
                <StatusBadge status={health} />
              </div>
              <div className="flex justify-between border-t border-[#E5E9E5] pt-2 text-[11px] text-[#606760]">
                <span>Threshold: {thresh}</span>
                <span className="tabular-nums font-semibold text-[#111111]">
                  Available: {avail} units
                </span>
              </div>
            </div>
          );
        }}
      />
    </div>
  );
}

import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Sliders, CalendarClock } from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Overlays';
import { DataTable, type DataColumn } from '../../components/tables/DataTable';
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
} from '../../components/forms/FormControls';
import { batchApi } from '../../services/batch-api';
import { inventoryApi } from '../../services/inventory-api';
import { extractApiError } from '../../services/api-client';
import { usePermissions } from '../../hooks/usePermissions';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import {
  daysUntilExpiry,
  formatPhnomPenhDate,
  formatPhnomPenhDateTime,
} from '../../utils/date';
import type { InventoryBatch, StockMovement } from '../../types/admin';

type ExpiryFilterMode = 'all' | 'expired' | '30d' | '60d' | '90d';

export function BatchesExpiryPage() {
  const { hasPermission } = usePermissions();
  const canAdjust = hasPermission('inventory.adjust');
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [expiryMode, setExpiryMode] = useState<ExpiryFilterMode>('all');
  const [page, setPage] = useState(1);

  const [adjustingBatch, setAdjustingBatch] = useState<InventoryBatch | null>(null);
  const [quantityChange, setQuantityChange] = useState<string>('-1');
  const [reason, setReason] = useState('');

  const expiryDays =
    expiryMode === '30d' ? 30 : expiryMode === '60d' ? 60 : expiryMode === '90d' ? 90 : undefined;

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-batches', { search, statusFilter, expiryMode, page }],
    queryFn: () =>
      batchApi.getBatches({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        expiry_days: expiryDays,
        expired: expiryMode === 'expired' ? true : undefined,
        page,
      }),
  });

  const adjustMutation = useMutation({
    mutationFn: async () => {
      if (!adjustingBatch) return;
      const change = Number(quantityChange);
      if (!change || change === 0) {
        throw new Error('Quantity change cannot be zero.');
      }
      if (reason.trim().length < 5) {
        throw new Error('Please enter a detailed adjustment reason (at least 5 characters).');
      }
      return inventoryApi.adjustStock({
        inventory_batch_id: adjustingBatch.id,
        quantity_change: change,
        reason: reason.trim(),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-batches'] });
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin-movements'] });
      setAdjustingBatch(null);
      setReason('');
      pushToast({
        type: 'success',
        title: 'Batch stock adjusted and stock movement logged',
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Stock adjustment rejected',
        description: extractApiError(err),
      });
    },
  });

  const handleAdjustSubmit = (e: FormEvent) => {
    e.preventDefault();
    adjustMutation.mutate();
  };

  const filteredBatches = useMemo(() => {
    const raw = data?.batches ?? [];
    if (expiryMode === '30d') {
      return raw.filter((b) => {
        const d = daysUntilExpiry(b.expiry_date);
        return d > 0 && d <= 30;
      });
    }
    if (expiryMode === '60d') {
      return raw.filter((b) => {
        const d = daysUntilExpiry(b.expiry_date);
        return d > 0 && d <= 60;
      });
    }
    if (expiryMode === '90d') {
      return raw.filter((b) => {
        const d = daysUntilExpiry(b.expiry_date);
        return d > 0 && d <= 90;
      });
    }
    return raw;
  }, [data, expiryMode]);

  const getExpiryBadge = (expiryDateStr: string) => {
    const days = daysUntilExpiry(expiryDateStr);
    if (days <= 0) {
      return <StatusBadge status="expired" label={`Expired (${Math.abs(days)}d ago)`} />;
    }
    if (days <= 30) {
      return <StatusBadge status="expiring_30d" label={`${days}d left (≤30d)`} />;
    }
    if (days <= 60) {
      return <StatusBadge status="expiring_60d" label={`${days}d left (≤60d)`} />;
    }
    if (days <= 90) {
      return <StatusBadge status="expiring_90d" label={`${days}d left (≤90d)`} />;
    }
    return <StatusBadge status="healthy" label={`${days}d shelf life`} />;
  };

  const columns: DataColumn<InventoryBatch>[] = [
    {
      key: 'product',
      header: 'Product & Variant',
      render: (b) => (
        <div>
          <p className="font-medium text-[#111111]">
            {b.variant?.product?.name ?? `Variant #${b.product_variant_id}`}
          </p>
          <p className="text-[11px] text-[#606760]">
            {b.variant?.variant_name} • <span className="font-mono">{b.variant?.sku}</span>
          </p>
        </div>
      ),
    },
    {
      key: 'batch_number',
      header: 'Batch #',
      render: (b) => (
        <span className="font-mono font-medium text-[#111111]">{b.batch_number}</span>
      ),
    },
    {
      key: 'supplier',
      header: 'Supplier',
      render: (b) => <span className="text-[#606760]">{b.supplier?.name ?? '—'}</span>,
    },
    {
      key: 'expiry',
      header: 'Expiry Date',
      render: (b) => (
        <div>
          <p className="font-medium text-[#111111]">
            {formatPhnomPenhDate(b.expiry_date)}
          </p>
          <div className="mt-1">{getExpiryBadge(b.expiry_date)}</div>
        </div>
      ),
    },
    {
      key: 'remaining',
      header: 'Remaining',
      render: (b) => <span className="tabular-nums text-[#111111]">{b.remaining_quantity}</span>,
    },
    {
      key: 'reserved',
      header: 'Reserved',
      render: (b) => (
        <span className="tabular-nums text-amber-800">{b.reserved_quantity}</span>
      ),
    },
    {
      key: 'available',
      header: 'Available',
      render: (b) => {
        const days = daysUntilExpiry(b.expiry_date);
        const isExpired = days <= 0 || b.status === 'expired';
        const available = isExpired
          ? 0
          : Math.max(0, b.remaining_quantity - b.reserved_quantity);
        return <span className="tabular-nums font-semibold text-[#164A36]">{available}</span>;
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (b) => {
        const days = daysUntilExpiry(b.expiry_date);
        const isExpired = days <= 0 || b.status === 'expired';
        return <StatusBadge status={isExpired ? 'expired' : b.status} />;
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (b) =>
        canAdjust ? (
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Sliders className="h-3.5 w-3.5 text-[#164A36]" />}
            onClick={() => {
              setAdjustingBatch(b);
              setQuantityChange('-1');
              setReason('');
            }}
          >
            Adjust
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stock Batches & Expiry (FEFO)"
        subtitle="Batches are ordered by Earliest Expiry First (FEFO). Expired batches are automatically excluded from customer checkout."
      />

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 border border-[#E5E9E5] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <TextInput
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search product, SKU, batch #..."
          aria-label="Search batches"
        />

        <SelectInput
          value={expiryMode}
          onChange={(e) => {
            setExpiryMode(e.target.value as ExpiryFilterMode);
            setPage(1);
          }}
          aria-label="Filter by expiry window"
        >
          <option value="all">All Expiry Windows</option>
          <option value="expired">Expired</option>
          <option value="30d">Expiring within 30 days</option>
          <option value="60d">Expiring within 60 days</option>
          <option value="90d">Expiring within 90 days</option>
        </SelectInput>

        <SelectInput
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by batch status"
        >
          <option value="">All Batch Statuses</option>
          <option value="active">Active</option>
          <option value="depleted">Depleted</option>
          <option value="expired">Expired</option>
        </SelectInput>

        <div className="flex items-center gap-2 text-xs text-[#606760]">
          <CalendarClock className="h-4 w-4 shrink-0 text-[#164A36]" />
          <span>Available = Remaining − Reserved (0 if expired)</span>
        </div>
      </div>

      <DataTable
        data={filteredBatches}
        columns={columns}
        keyExtractor={(b) => b.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={extractApiError(error)}
        onRetry={() => refetch()}
        emptyTitle="No inventory batches found"
        emptyDescription="Confirm a Purchase Receipt or clear active batch filters."
        pagination={{
          currentPage: data?.meta?.current_page ?? 1,
          lastPage: data?.meta?.last_page ?? 1,
          total: data?.meta?.total,
          onPageChange: setPage,
        }}
        mobileCardRender={(b) => {
          const days = daysUntilExpiry(b.expiry_date);
          const isExpired = days <= 0 || b.status === 'expired';
          const available = isExpired
            ? 0
            : Math.max(0, b.remaining_quantity - b.reserved_quantity);
          return (
            <div className="space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono font-medium text-[#164A36]">{b.batch_number}</p>
                  <p className="font-medium text-[#111111]">
                    {b.variant?.product?.name ?? `Variant #${b.product_variant_id}`}
                  </p>
                  <p className="text-[11px] text-[#606760]">
                    Exp: {formatPhnomPenhDate(b.expiry_date)}
                  </p>
                </div>
                {getExpiryBadge(b.expiry_date)}
              </div>
              <div className="flex items-center justify-between border-t border-[#E5E9E5] pt-2">
                <span className="tabular-nums text-[#606760]">
                  Rem: {b.remaining_quantity} • Res: {b.reserved_quantity} •{' '}
                  <strong className="text-[#164A36]">Avail: {available}</strong>
                </span>
                {canAdjust && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setAdjustingBatch(b);
                      setQuantityChange('-1');
                      setReason('');
                    }}
                  >
                    Adjust
                  </Button>
                )}
              </div>
            </div>
          );
        }}
      />

      {/* Audited Stock Adjustment Modal */}
      <Modal
        isOpen={adjustingBatch !== null}
        onClose={() => setAdjustingBatch(null)}
        title={
          adjustingBatch
            ? `Adjust Stock — Batch ${adjustingBatch.batch_number}`
            : 'Batch Stock Adjustment'
        }
      >
        {adjustingBatch && (
          <form onSubmit={handleAdjustSubmit} className="space-y-4 text-xs">
            <div className="border border-[#E5E9E5] bg-[#F7F8F7] p-3.5">
              <p className="font-medium text-[#111111]">
                {adjustingBatch.variant?.product?.name} ({adjustingBatch.variant?.variant_name})
              </p>
              <p className="tabular-nums mt-1 text-[#606760]">
                Remaining: <strong>{adjustingBatch.remaining_quantity}</strong> • Reserved:{' '}
                <strong>{adjustingBatch.reserved_quantity}</strong>
              </p>
            </div>

            <FormField
              label="Quantity Change (+ to add, - to deduct)"
              htmlFor="adj-qty"
              hint="Cannot reduce remaining stock below reserved quantity or below zero."
              required
            >
              <TextInput
                id="adj-qty"
                type="number"
                required
                value={quantityChange}
                onChange={(e) => setQuantityChange(e.target.value)}
              />
            </FormField>

            <FormField
              label="Mandatory Audit Reason (Min 5 chars)"
              htmlFor="adj-reason"
              required
            >
              <TextareaInput
                id="adj-reason"
                rows={3}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Damaged packaging during warehouse inspection or expiry write-off"
              />
            </FormField>

            <div className="flex justify-end gap-2.5 border-t border-[#E5E9E5] pt-4">
              <Button variant="secondary" onClick={() => setAdjustingBatch(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={adjustMutation.isPending}>
                {adjustMutation.isPending ? 'Recording...' : 'Confirm Adjustment'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

export function StockMovementsPage() {
  const [movementType, setMovementType] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-movements', { movementType, page }],
    queryFn: () =>
      inventoryApi.getMovements({
        movement_type: movementType || undefined,
        page,
      }),
  });

  const movements = data?.movements ?? [];

  const columns: DataColumn<StockMovement>[] = [
    {
      key: 'date',
      header: 'Date (ICT)',
      render: (m) => (
        <span className="text-[#606760]">{formatPhnomPenhDateTime(m.created_at)}</span>
      ),
    },
    {
      key: 'product',
      header: 'Product & Variant',
      render: (m) => (
        <div>
          <p className="font-medium text-[#111111]">
            {m.variant?.product?.name ?? `Variant #${m.product_variant_id}`}
          </p>
          <p className="text-[11px] text-[#606760]">
            {m.variant?.variant_name} ({m.variant?.sku})
          </p>
        </div>
      ),
    },
    {
      key: 'batch',
      header: 'Batch',
      render: (m) => (
        <span className="font-mono font-medium text-[#111111]">
          {m.batch?.batch_number ?? `#${m.inventory_batch_id}`}
        </span>
      ),
    },
    {
      key: 'movement_type',
      header: 'Movement Type',
      render: (m) => <StatusBadge status={m.movement_type} />,
    },
    {
      key: 'quantity',
      header: 'Qty Change',
      render: (m) => (
        <span
          className={`tabular-nums font-mono font-semibold ${
            m.quantity_change > 0
              ? 'text-[#164A36]'
              : m.quantity_change < 0
              ? 'text-red-700'
              : 'text-[#606760]'
          }`}
        >
          {m.quantity_change > 0 ? `+${m.quantity_change}` : m.quantity_change}
        </span>
      ),
    },
    {
      key: 'after',
      header: 'Remaining / Reserved',
      render: (m) => (
        <span className="tabular-nums text-[#111111]">
          {m.remaining_after} / {m.reserved_after}
        </span>
      ),
    },
    {
      key: 'reference_reason',
      header: 'Reference / Reason',
      render: (m) => (
        <span className="text-[#606760]">
          {m.reason ?? (m.reference_type ? `${m.reference_type} #${m.reference_id}` : '—')}
        </span>
      ),
    },
    {
      key: 'staff',
      header: 'Staff',
      render: (m) => (
        <span className="text-[#606760]">{m.performer?.name ?? 'System / Checkout'}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stock Movements"
        subtitle="Auditable ledger of all purchase receipts, FEFO order reservations, releases, fulfillments, and manual adjustments."
      />

      <div className="border border-[#E5E9E5] bg-white p-4">
        <SelectInput
          value={movementType}
          onChange={(e) => {
            setMovementType(e.target.value);
            setPage(1);
          }}
          className="max-w-xs"
          aria-label="Filter by movement type"
        >
          <option value="">All Movement Types</option>
          <option value="purchase_receive">Purchase Receipt (+)</option>
          <option value="order_reserve">Order FEFO Reservation</option>
          <option value="order_release">Order Reservation Release</option>
          <option value="order_commit">Order Shipped / Committed (-)</option>
          <option value="return_in">Customer Return In (+)</option>
          <option value="adjustment_in">Manual Adjustment In (+)</option>
          <option value="adjustment_out">Manual Adjustment Out (-)</option>
        </SelectInput>
      </div>

      <DataTable
        data={movements}
        columns={columns}
        keyExtractor={(m) => m.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={extractApiError(error)}
        onRetry={() => refetch()}
        emptyTitle="No stock movements found"
        emptyDescription="Stock movement entries are recorded automatically on every inventory mutation."
        pagination={{
          currentPage: data?.meta?.current_page ?? 1,
          lastPage: data?.meta?.last_page ?? 1,
          total: data?.meta?.total,
          onPageChange: setPage,
        }}
        mobileCardRender={(m) => (
          <div className="space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium text-[#111111]">
                  {m.variant?.product?.name ?? `Variant #${m.product_variant_id}`}
                </p>
                <p className="font-mono text-[11px] text-[#606760]">
                  {m.batch?.batch_number ?? `#${m.inventory_batch_id}`} •{' '}
                  {formatPhnomPenhDateTime(m.created_at)}
                </p>
              </div>
              <span
                className={`tabular-nums font-mono font-semibold ${
                  m.quantity_change > 0 ? 'text-[#164A36]' : 'text-red-700'
                }`}
              >
                {m.quantity_change > 0 ? `+${m.quantity_change}` : m.quantity_change}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-[#E5E9E5] pt-2">
              <StatusBadge status={m.movement_type} />
              <span className="text-[11px] text-[#606760]">
                {m.performer?.name ?? 'System'}
              </span>
            </div>
          </div>
        )}
      />
    </div>
  );
}

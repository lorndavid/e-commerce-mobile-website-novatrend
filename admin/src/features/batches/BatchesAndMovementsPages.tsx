import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Sliders, CalendarClock } from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Overlays';
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
} from '../../components/forms/FormControls';
import { Pagination } from '../../components/tables/Pagination';
import { EmptyState, ErrorState, TableSkeleton } from '../../components/feedback/FeedbackComponents';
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
import type { InventoryBatch } from '../../types/admin';

export function BatchesExpiryPage() {
  const { hasPermission } = usePermissions();
  const canAdjust = hasPermission('inventory.adjust');
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('');
  const [expiryMode, setExpiryMode] = useState<'all' | 'near_expiry' | 'expired'>('all');
  const [page, setPage] = useState(1);

  const [adjustingBatch, setAdjustingBatch] = useState<InventoryBatch | null>(null);
  const [quantityChange, setQuantityChange] = useState<string>('-1');
  const [reason, setReason] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-batches', { statusFilter, expiryMode, page }],
    queryFn: () =>
      batchApi.getBatches({
        status: statusFilter || undefined,
        near_expiry: expiryMode === 'near_expiry' ? true : undefined,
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

  const batches = data?.batches ?? [];

  const getExpiryBadge = (expiryDateStr: string) => {
    const days = daysUntilExpiry(expiryDateStr);
    if (days <= 0) {
      return <StatusBadge status="expired" label={`Expired (${Math.abs(days)}d ago)`} />;
    }
    if (days <= 30) {
      return <StatusBadge status="expiring_30d" label={`Expiring in ${days}d (≤30d)`} />;
    }
    if (days <= 60) {
      return <StatusBadge status="expiring_60d" label={`Expiring in ${days}d (≤60d)`} />;
    }
    if (days <= 90) {
      return <StatusBadge status="expiring_90d" label={`Expiring in ${days}d (≤90d)`} />;
    }
    return <StatusBadge status="healthy" label={`${days}d shelf life`} />;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Batch & Expiry Management (FEFO)"
        subtitle="Batches are ordered by Earliest Expiry First (FEFO). Expired batches are automatically excluded from customer checkout."
      />

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 border border-[#E5E8E3] bg-white p-4 sm:grid-cols-3">
        <SelectInput
          value={expiryMode}
          onChange={(e) => {
            setExpiryMode(e.target.value as 'all' | 'near_expiry' | 'expired');
            setPage(1);
          }}
          aria-label="Filter by expiry window"
        >
          <option value="all">All Expiry Windows</option>
          <option value="near_expiry">Near Expiry (≤90 Days)</option>
          <option value="expired">Expired Batches Only</option>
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

        <div className="flex items-center gap-2 text-xs text-[#666E67]">
          <CalendarClock className="h-4 w-4 text-[#164A36]" />
          <span>Available = Remaining − Reserved (0 if expired)</span>
        </div>
      </div>

      {/* Batches Table */}
      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : isError ? (
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      ) : batches.length === 0 ? (
        <EmptyState
          title="No inventory batches found"
          description="Confirm a Purchase Receipt or clear active batch filters."
        />
      ) : (
        <div className="border border-[#E5E8E3] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E8E3] bg-[#F0F2EE] text-[11px] font-semibold uppercase text-[#666E67]">
                <tr>
                  <th className="px-4 py-3">Batch #</th>
                  <th className="px-4 py-3">Product & Variant</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Mfg / Expiry Date</th>
                  <th className="px-4 py-3">Expiry Health</th>
                  <th className="px-4 py-3">Remaining</th>
                  <th className="px-4 py-3">Reserved</th>
                  <th className="px-4 py-3">Available</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E8E3]">
                {batches.map((b) => {
                  const days = daysUntilExpiry(b.expiry_date);
                  const isExpired = days <= 0 || b.status === 'expired';
                  const available = isExpired
                    ? 0
                    : Math.max(0, b.remaining_quantity - b.reserved_quantity);

                  return (
                    <tr
                      key={b.id}
                      className={`hover:bg-[#F7F8F6] ${isExpired ? 'bg-red-50/30' : ''}`}
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-[#171A17]">
                        {b.batch_number}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#171A17]">
                          {b.variant?.product?.name ?? `Variant #${b.product_variant_id}`}
                        </p>
                        <p className="text-[#666E67]">
                          {b.variant?.variant_name} • SKU: {b.variant?.sku}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[#666E67]">
                        {b.supplier?.name ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#171A17]">
                          Exp: {formatPhnomPenhDate(b.expiry_date)}
                        </p>
                        {b.manufacture_date && (
                          <p className="text-[11px] text-[#929892]">
                            Mfg: {formatPhnomPenhDate(b.manufacture_date)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">{getExpiryBadge(b.expiry_date)}</td>
                      <td className="px-4 py-3 font-medium text-[#171A17]">
                        {b.remaining_quantity}
                      </td>
                      <td className="px-4 py-3 text-amber-800">{b.reserved_quantity}</td>
                      <td className="px-4 py-3 font-bold text-[#164A36]">{available}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={isExpired ? 'expired' : b.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canAdjust && (
                          <button
                            type="button"
                            onClick={() => {
                              setAdjustingBatch(b);
                              setQuantityChange('-1');
                              setReason('');
                            }}
                            className="inline-flex items-center gap-1 border border-[#E5E8E3] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#171A17] hover:border-[#164A36]"
                          >
                            <Sliders className="h-3.5 w-3.5 text-[#164A36]" />
                            <span>Adjust</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={data?.meta?.current_page ?? 1}
            lastPage={data?.meta?.last_page ?? 1}
            total={data?.meta?.total}
            onPageChange={setPage}
          />
        </div>
      )}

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
            <div className="border border-[#E5E8E3] bg-[#F7F8F6] p-3.5">
              <p className="font-semibold text-[#171A17]">
                {adjustingBatch.variant?.product?.name} ({adjustingBatch.variant?.variant_name})
              </p>
              <p className="mt-1 text-[#666E67]">
                Current Remaining: <strong>{adjustingBatch.remaining_quantity}</strong> •
                Reserved: <strong>{adjustingBatch.reserved_quantity}</strong>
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

            <div className="flex justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={() => setAdjustingBatch(null)}
                className="border border-[#E5E8E3] px-4 py-2 text-xs font-semibold uppercase"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={adjustMutation.isPending}
                className="bg-[#164A36] px-5 py-2 text-xs font-semibold uppercase text-white"
              >
                {adjustMutation.isPending ? 'Recording Movement...' : 'Confirm Adjustment'}
              </button>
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Immutable Stock Movement Ledger"
        subtitle="Auditable history of all purchase receipts, FEFO order reservations, releases, fulfillments, and manual adjustments."
      />

      <div className="border border-[#E5E8E3] bg-white p-4">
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
          <option value="adjustment_in">Manual Adjustment In (+)</option>
          <option value="adjustment_out">Manual Adjustment Out (-)</option>
        </SelectInput>
      </div>

      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : isError ? (
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      ) : movements.length === 0 ? (
        <EmptyState
          title="No stock movements found"
          description="Stock movement entries are recorded automatically on every inventory mutation."
        />
      ) : (
        <div className="border border-[#E5E8E3] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E8E3] bg-[#F0F2EE] text-[11px] font-semibold uppercase text-[#666E67]">
                <tr>
                  <th className="px-4 py-3">Timestamp (ICT)</th>
                  <th className="px-4 py-3">Product & Variant</th>
                  <th className="px-4 py-3">Batch #</th>
                  <th className="px-4 py-3">Movement Type</th>
                  <th className="px-4 py-3">Qty Change</th>
                  <th className="px-4 py-3">Remaining / Reserved After</th>
                  <th className="px-4 py-3">Reason / Reference</th>
                  <th className="px-4 py-3">Staff / Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E8E3]">
                {movements.map((m) => (
                  <tr key={m.id} className="hover:bg-[#F7F8F6]">
                    <td className="px-4 py-3 text-[#666E67]">
                      {formatPhnomPenhDateTime(m.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#171A17]">
                        {m.variant?.product?.name ?? `Variant #${m.product_variant_id}`}
                      </p>
                      <p className="text-[#666E67]">
                        {m.variant?.variant_name} ({m.variant?.sku})
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-[#171A17]">
                      {m.batch?.batch_number ?? `#${m.inventory_batch_id}`}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={m.movement_type} />
                    </td>
                    <td className="px-4 py-3 font-mono font-bold">
                      <span
                        className={
                          m.quantity_change > 0
                            ? 'text-[#164A36]'
                            : m.quantity_change < 0
                            ? 'text-red-700'
                            : 'text-[#666E67]'
                        }
                      >
                        {m.quantity_change > 0 ? `+${m.quantity_change}` : m.quantity_change}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#171A17]">
                      Rem: <strong>{m.remaining_after}</strong> • Res:{' '}
                      <strong>{m.reserved_after}</strong>
                    </td>
                    <td className="px-4 py-3 text-[#666E67]">{m.reason ?? '—'}</td>
                    <td className="px-4 py-3 text-[#666E67]">
                      {m.performer?.name ?? 'System / Checkout'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={data?.meta?.current_page ?? 1}
            lastPage={data?.meta?.last_page ?? 1}
            total={data?.meta?.total}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Truck, RefreshCw } from 'lucide-react';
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
import { deliveryApi } from '../../services/delivery-api';
import { orderApi } from '../../services/order-api';
import { extractApiError } from '../../services/api-client';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import { formatPhnomPenhDateTime } from '../../utils/date';
import type { AdminShipmentRecord } from '../../types/admin';

export function DeliveryShipmentsPage() {
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [trackingSearch, setTrackingSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [orderId, setOrderId] = useState<number>(0);
  const [providerId, setProviderId] = useState<number>(0);
  const [trackingNumber, setTrackingNumber] = useState('');
  const [initialStatus, setInitialStatus] =
    useState<AdminShipmentRecord['status']>('assigned');
  const [location, setLocation] = useState('NovaTrend Phnom Penh Warehouse');
  const [notes, setNotes] = useState('');

  const [updatingShipment, setUpdatingShipment] =
    useState<AdminShipmentRecord | null>(null);
  const [nextShipmentStatus, setNextShipmentStatus] =
    useState<AdminShipmentRecord['status']>('in_transit');

  const { data: providers = [] } = useQuery({
    queryKey: ['admin-delivery-providers'],
    queryFn: () => deliveryApi.getDeliveryProviders(),
  });

  const { data: ordersData } = useQuery({
    queryKey: ['admin-orders-for-shipment'],
    queryFn: () => orderApi.getOrders(),
  });
  const eligibleOrders = (ordersData?.orders ?? []).filter(
    (o) => !['cancelled', 'returned'].includes(o.order_status)
  );

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-shipments', { trackingSearch, statusFilter, page }],
    queryFn: () =>
      deliveryApi.getShipments({
        tracking_number: trackingSearch || undefined,
        status: statusFilter || undefined,
        page,
      }),
  });

  const createShipmentMutation = useMutation({
    mutationFn: async () => {
      const targetOrder = orderId || eligibleOrders[0]?.id;
      const targetProvider = providerId || providers[0]?.id;
      if (!targetOrder || !targetProvider) {
        throw new Error('Select both an order and a delivery provider.');
      }
      return deliveryApi.createShipment({
        order_id: Number(targetOrder),
        delivery_provider_id: Number(targetProvider),
        tracking_number: trackingNumber.trim() || undefined,
        status: initialStatus,
        location: location.trim() || undefined,
        notes: notes.trim() || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-shipments'] });
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      setCreateModalOpen(false);
      setTrackingNumber('');
      pushToast({
        type: 'success',
        title: 'Shipment created and assigned to courier',
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Unable to create shipment',
        description: extractApiError(err),
      });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async () => {
      if (!updatingShipment) return;
      return deliveryApi.updateShipmentStatus(updatingShipment.id, {
        status: nextShipmentStatus,
        tracking_number: trackingNumber.trim() || undefined,
        location: location.trim() || undefined,
        notes: notes.trim() || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-shipments'] });
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      setUpdatingShipment(null);
      pushToast({
        type: 'success',
        title: 'Shipment status and tracking timeline updated',
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Update failed',
        description: extractApiError(err),
      });
    },
  });

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    createShipmentMutation.mutate();
  };

  const handleUpdateSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateStatusMutation.mutate();
  };

  const shipments = data?.shipments ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Delivery Providers & Courier Shipments"
        subtitle="Dispatch packed orders via Cambodian third-party delivery partners and record tracking milestones."
        actions={
          <button
            type="button"
            onClick={() => {
              setOrderId(eligibleOrders[0]?.id ?? 0);
              setProviderId(providers[0]?.id ?? 0);
              setTrackingNumber(`KH-TRK-${Date.now().toString().slice(-6)}`);
              setCreateModalOpen(true);
            }}
            className="inline-flex h-10 items-center gap-2 bg-[#164A36] px-4 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#103D2D]"
          >
            <Plus className="h-4 w-4" />
            <span>Create Shipment</span>
          </button>
        }
      />

      {/* Configured Cambodian Courier Partners */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {providers.map((p) => (
          <div key={p.id} className="border border-[#E5E8E3] bg-white p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#171A17]">
                <Truck className="h-4 w-4 text-[#164A36]" />
                <span>{p.name}</span>
              </span>
              <StatusBadge status={p.integration_status} />
            </div>
            <p className="mt-1.5 font-mono text-[11px] text-[#666E67]">
              Code: {p.code} • Phone: {p.contact_phone ?? '—'}
            </p>
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 border border-[#E5E8E3] bg-white p-4 sm:grid-cols-2">
        <TextInput
          type="search"
          value={trackingSearch}
          onChange={(e) => {
            setTrackingSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search tracking number..."
        />
        <SelectInput
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Shipment Statuses</option>
          <option value="assigned">Assigned</option>
          <option value="picked_up">Picked Up</option>
          <option value="in_transit">In Transit</option>
          <option value="out_for_delivery">Out for Delivery</option>
          <option value="delivered">Delivered</option>
          <option value="failed">Failed</option>
          <option value="returned">Returned</option>
        </SelectInput>
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : isError ? (
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      ) : shipments.length === 0 ? (
        <EmptyState
          title="No shipments recorded yet"
          description="Create a shipment for a confirmed order to begin courier tracking."
        />
      ) : (
        <div className="border border-[#E5E8E3] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E8E3] bg-[#F0F2EE] text-[11px] font-semibold uppercase text-[#666E67]">
                <tr>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Delivery Provider</th>
                  <th className="px-4 py-3">Tracking Number</th>
                  <th className="px-4 py-3">Shipped / Delivered (ICT)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E8E3]">
                {shipments.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F7F8F6]">
                    <td className="px-4 py-3 font-mono font-semibold text-[#164A36]">
                      {s.order?.order_number ?? `Order #${s.order_id}`}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#171A17]">
                      {s.provider?.name ?? `Provider #${s.delivery_provider_id}`}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-[#171A17]">
                      {s.tracking_number ?? 'Unassigned'}
                    </td>
                    <td className="px-4 py-3 text-[#666E67]">
                      <div>Shipped: {formatPhnomPenhDateTime(s.shipped_at)}</div>
                      {s.delivered_at && (
                        <div>Delivered: {formatPhnomPenhDateTime(s.delivered_at)}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={s.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setUpdatingShipment(s);
                          setNextShipmentStatus(s.status);
                          setTrackingNumber(s.tracking_number ?? '');
                          setLocation('Phnom Penh Hub');
                          setNotes('');
                        }}
                        className="inline-flex items-center gap-1 border border-[#E5E8E3] bg-white px-3 py-1.5 font-semibold text-[#171A17] hover:border-[#164A36]"
                      >
                        <RefreshCw className="h-3.5 w-3.5 text-[#164A36]" />
                        <span>Update Status</span>
                      </button>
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

      {/* Create Shipment Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Create Courier Shipment"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <FormField label="Select Order" htmlFor="shp-order" required>
            <SelectInput
              id="shp-order"
              value={orderId || eligibleOrders[0]?.id || ''}
              onChange={(e) => setOrderId(Number(e.target.value))}
            >
              {eligibleOrders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.order_number} — {o.customer.name} ({o.order_status} /{' '}
                  {o.payment_method})
                </option>
              ))}
            </SelectInput>
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Delivery Provider" htmlFor="shp-provider" required>
              <SelectInput
                id="shp-provider"
                value={providerId || providers[0]?.id || ''}
                onChange={(e) => setProviderId(Number(e.target.value))}
              >
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Waybill / Tracking Number" htmlFor="shp-track">
              <TextInput
                id="shp-track"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                placeholder="JNT-KH-2026001"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Initial Shipment Status" htmlFor="shp-status">
              <SelectInput
                id="shp-status"
                value={initialStatus}
                onChange={(e) =>
                  setInitialStatus(e.target.value as AdminShipmentRecord['status'])
                }
              >
                <option value="assigned">Assigned to Courier</option>
                <option value="picked_up">Picked Up (Commits FEFO Stock)</option>
                <option value="in_transit">In Transit (Commits FEFO Stock)</option>
              </SelectInput>
            </FormField>

            <FormField label="Origin / Sorting Hub Location" htmlFor="shp-loc">
              <TextInput
                id="shp-loc"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </FormField>
          </div>

          <FormField label="Dispatch Notes" htmlFor="shp-notes">
            <TextareaInput
              id="shp-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setCreateModalOpen(false)}
              className="border border-[#E5E8E3] px-4 py-2 text-xs font-semibold uppercase"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createShipmentMutation.isPending}
              className="bg-[#164A36] px-5 py-2 text-xs font-semibold uppercase text-white"
            >
              Create Shipment
            </button>
          </div>
        </form>
      </Modal>

      {/* Update Shipment Status Modal */}
      <Modal
        isOpen={updatingShipment !== null}
        onClose={() => setUpdatingShipment(null)}
        title={
          updatingShipment
            ? `Update Shipment #${updatingShipment.id} (${
                updatingShipment.order?.order_number ?? ''
              })`
            : 'Update Shipment'
        }
      >
        {updatingShipment && (
          <form onSubmit={handleUpdateSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="New Shipment Status" htmlFor="upd-shp-status" required>
                <SelectInput
                  id="upd-shp-status"
                  value={nextShipmentStatus}
                  onChange={(e) =>
                    setNextShipmentStatus(
                      e.target.value as AdminShipmentRecord['status']
                    )
                  }
                >
                  <option value="assigned">Assigned</option>
                  <option value="picked_up">Picked Up</option>
                  <option value="in_transit">In Transit</option>
                  <option value="out_for_delivery">Out for Delivery</option>
                  <option value="delivered">Delivered</option>
                  <option value="failed">Delivery Failed</option>
                  <option value="returned">Returned to Warehouse</option>
                </SelectInput>
              </FormField>

              <FormField label="Tracking Number" htmlFor="upd-shp-track">
                <TextInput
                  id="upd-shp-track"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                />
              </FormField>
            </div>

            <FormField label="Current Hub / Delivery Location" htmlFor="upd-shp-loc">
              <TextInput
                id="upd-shp-loc"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </FormField>

            <FormField label="Tracking Update Note" htmlFor="upd-shp-notes">
              <TextareaInput
                id="upd-shp-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </FormField>

            <div className="flex justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={() => setUpdatingShipment(null)}
                className="border border-[#E5E8E3] px-4 py-2 text-xs font-semibold uppercase"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updateStatusMutation.isPending}
                className="bg-[#164A36] px-5 py-2 text-xs font-semibold uppercase text-white"
              >
                Save Tracking Update
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

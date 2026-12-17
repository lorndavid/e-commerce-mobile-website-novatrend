import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Truck, RefreshCw, Clock, Edit3, Trash2 } from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ConfirmDialog, Modal } from '../../components/ui/Overlays';
import { DataTable, type DataColumn } from '../../components/tables/DataTable';
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
} from '../../components/forms/FormControls';
import { deliveryApi } from '../../services/delivery-api';
import { orderApi } from '../../services/order-api';
import { extractApiError } from '../../services/api-client';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import { formatPhnomPenhDateTime } from '../../utils/date';
import type { AdminShipmentRecord, DeliveryProvider } from '../../types/admin';

export function DeliveryShipmentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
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

  // Delivery Provider CRUD states
  const [providerModalOpen, setProviderModalOpen] = useState(false);
  const [editingProvider, setEditingProvider] = useState<DeliveryProvider | null>(null);
  const [deletingProvider, setDeletingProvider] = useState<DeliveryProvider | null>(null);
  const [providerName, setProviderName] = useState('');
  const [providerCode, setProviderCode] = useState('');
  const [providerPhone, setProviderPhone] = useState('');
  const [providerEmail, setProviderEmail] = useState('');
  const [trackingUrlTemplate, setTrackingUrlTemplate] = useState('');
  const [providerStatus, setProviderStatus] =
    useState<DeliveryProvider['integration_status']>('manual');
  const [providerShippingFee, setProviderShippingFee] = useState('1.50');
  const [providerEstimatedDays, setProviderEstimatedDays] = useState('1–3 business days');
  const [providerActive, setProviderActive] = useState(true);

  useEffect(() => {
    const createParam = searchParams.get('create');
    const orderParam = Number(searchParams.get('order_id') ?? '0');
    const providerParam = Number(searchParams.get('provider_id') ?? '0');
    if (createParam === '1' || orderParam > 0) {
      if (orderParam > 0) setOrderId(orderParam);
      if (providerParam > 0) setProviderId(providerParam);
      setCreateModalOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('create');
      next.delete('order_id');
      next.delete('provider_id');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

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

  const openUpdate = (s: AdminShipmentRecord) => {
    setUpdatingShipment(s);
    setNextShipmentStatus(s.status);
    setTrackingNumber(s.tracking_number ?? '');
    setLocation('Phnom Penh Hub');
    setNotes('');
  };

  const openCreateProvider = () => {
    setEditingProvider(null);
    setProviderName('');
    setProviderCode('');
    setProviderPhone('');
    setProviderEmail('');
    setTrackingUrlTemplate('');
    setProviderStatus('manual');
    setProviderShippingFee('1.50');
    setProviderEstimatedDays('1–3 business days');
    setProviderActive(true);
    setProviderModalOpen(true);
  };

  const openEditProvider = (p: DeliveryProvider) => {
    setEditingProvider(p);
    setProviderName(p.name);
    setProviderCode(p.code);
    setProviderPhone(p.contact_phone ?? '');
    setProviderEmail(p.contact_email ?? '');
    setTrackingUrlTemplate(p.tracking_url_template ?? '');
    setProviderStatus(p.integration_status);
    setProviderShippingFee(p.shipping_fee ?? '1.50');
    setProviderEstimatedDays(p.estimated_days ?? '1–3 business days');
    setProviderActive(p.is_active);
    setProviderModalOpen(true);
  };

  const saveProviderMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: providerName.trim(),
        code: providerCode.trim(),
        contact_phone: providerPhone.trim() || null,
        contact_email: providerEmail.trim() || null,
        tracking_url_template: trackingUrlTemplate.trim() || null,
        integration_status: providerStatus,
        shipping_fee: providerShippingFee.trim() || '1.50',
        estimated_days: providerEstimatedDays.trim() || '1–3 business days',
        is_active: providerActive,
      };
      if (editingProvider) {
        return deliveryApi.updateDeliveryProvider(editingProvider.id, payload);
      }
      return deliveryApi.createDeliveryProvider(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-delivery-providers'] });
      setProviderModalOpen(false);
      pushToast({
        type: 'success',
        title: editingProvider ? 'Delivery provider updated' : 'Delivery provider created',
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Unable to save courier provider',
        description: extractApiError(err),
      });
    },
  });

  const deleteProviderMutation = useMutation({
    mutationFn: (id: number) => deliveryApi.deleteDeliveryProvider(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-delivery-providers'] });
      setDeletingProvider(null);
      pushToast({ type: 'info', title: 'Delivery provider deleted' });
    },
    onError: (err) => {
      setDeletingProvider(null);
      pushToast({
        type: 'error',
        title: 'Unable to delete courier provider',
        description: extractApiError(err),
      });
    },
  });

  const shipments = data?.shipments ?? [];

  const columns: DataColumn<AdminShipmentRecord>[] = [
    {
      key: 'order_number',
      header: 'Order #',
      render: (s) => (
        <span className="font-mono font-medium text-[#164A36]">
          {s.order?.order_number ?? `Order #${s.order_id}`}
        </span>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (s) => (
        <div>
          <p className="font-medium text-[#111111]">{s.order?.customer_name ?? '—'}</p>
          {s.order?.customer_phone && (
            <p className="text-[11px] text-[#606760]">{s.order.customer_phone}</p>
          )}
        </div>
      ),
    },
    {
      key: 'provider',
      header: 'Delivery Provider',
      render: (s) => s.provider?.name ?? `Provider #${s.delivery_provider_id}`,
    },
    {
      key: 'tracking',
      header: 'Tracking #',
      render: (s) => (
        <span className="font-mono font-medium text-[#111111]">
          {s.tracking_number ?? 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (s) => <StatusBadge status={s.status} />,
    },
    {
      key: 'last_update',
      header: 'Last Update (ICT)',
      render: (s) => (
        <div className="text-[#606760]">
          <div>
            {s.delivered_at
              ? `Delivered: ${formatPhnomPenhDateTime(s.delivered_at)}`
              : s.shipped_at
              ? `Shipped: ${formatPhnomPenhDateTime(s.shipped_at)}`
              : 'Pending dispatch'}
          </div>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (s) => (
        <Button
          size="sm"
          variant="secondary"
          leftIcon={<RefreshCw className="h-3.5 w-3.5 text-[#164A36]" />}
          onClick={() => openUpdate(s)}
        >
          Update / Timeline
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Delivery & Shipments"
        subtitle="Dispatch packed orders via Cambodian third-party delivery partners and record tracking milestones."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={openCreateProvider}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Add Courier
            </Button>
            <Button
              onClick={() => {
                setOrderId(eligibleOrders[0]?.id ?? 0);
                setProviderId(providers[0]?.id ?? 0);
                setTrackingNumber(`KH-TRK-${Date.now().toString().slice(-6)}`);
                setCreateModalOpen(true);
              }}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Create Shipment
            </Button>
          </div>
        }
      />

      {/* Configured Cambodian Courier Partners */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {providers.map((p) => (
          <div key={p.id} className="border border-[#E5E9E5] bg-white p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#111111]">
                <Truck className="h-4 w-4 text-[#164A36]" />
                <span>{p.name}</span>
              </span>
              <StatusBadge status={p.integration_status} />
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] text-[#606760]">
                ${p.shipping_fee ?? '1.50'} · {p.estimated_days ?? '1–3 days'} · {p.code}
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={`Edit ${p.name}`}
                  onClick={() => openEditProvider(p)}
                  className="p-1 text-[#606760] hover:text-[#164A36]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${p.name}`}
                  onClick={() => setDeletingProvider(p)}
                  className="p-1 text-[#606760] hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 border border-[#E5E9E5] bg-white p-4 sm:grid-cols-2">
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

      <DataTable
        data={shipments}
        columns={columns}
        keyExtractor={(s) => s.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={extractApiError(error)}
        onRetry={() => refetch()}
        emptyTitle="No shipments recorded yet"
        emptyDescription="Create a shipment for a confirmed order to begin courier tracking."
        pagination={{
          currentPage: data?.meta?.current_page ?? 1,
          lastPage: data?.meta?.last_page ?? 1,
          total: data?.meta?.total,
          onPageChange: setPage,
        }}
        mobileCardRender={(s) => (
          <div className="space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono font-medium text-[#164A36]">
                  {s.order?.order_number ?? `Order #${s.order_id}`}
                </p>
                <p className="mt-0.5 font-medium text-[#111111]">
                  {s.provider?.name ?? `Provider #${s.delivery_provider_id}`}
                </p>
                <p className="font-mono text-[11px] text-[#606760]">
                  {s.tracking_number ?? 'Unassigned'}
                </p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => openUpdate(s)}>
                Update
              </Button>
            </div>
            <div className="flex items-center justify-between border-t border-[#E5E9E5] pt-2">
              <span className="text-[11px] text-[#606760]">{s.order?.customer_name ?? '—'}</span>
              <StatusBadge status={s.status} />
            </div>
          </div>
        )}
      />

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

          <div className="flex justify-end gap-2.5 border-t border-[#E5E9E5] pt-4">
            <Button variant="secondary" onClick={() => setCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createShipmentMutation.isPending}>
              Create Shipment
            </Button>
          </div>
        </form>
      </Modal>

      {/* Update Shipment & View Timeline Modal */}
      <Modal
        isOpen={updatingShipment !== null}
        onClose={() => setUpdatingShipment(null)}
        title={
          updatingShipment
            ? `Shipment #${updatingShipment.id} (${
                updatingShipment.order?.order_number ?? ''
              })`
            : 'Update Shipment'
        }
      >
        {updatingShipment && (
          <div className="space-y-6">
            {updatingShipment.histories && updatingShipment.histories.length > 0 && (
              <div>
                <h3 className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#606760]">
                  Shipment Tracking Timeline
                </h3>
                <ol className="space-y-2.5 border-l-2 border-[#164A36] pl-4 text-xs">
                  {updatingShipment.histories.map((h) => (
                    <li key={h.id}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-medium uppercase text-[#111111]">
                          <Clock className="h-3 w-3 text-[#164A36]" />
                          <span>
                            {h.from_status ? `${h.from_status} → ` : ''}
                            {h.to_status}
                          </span>
                        </span>
                        <span className="text-[11px] text-[#858B85]">
                          {formatPhnomPenhDateTime(h.created_at)}
                        </span>
                      </div>
                      {(h.location || h.notes) && (
                        <p className="mt-0.5 text-[11px] text-[#606760]">
                          {h.location ? `${h.location}` : ''}
                          {h.location && h.notes ? ' — ' : ''}
                          {h.notes ?? ''}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            <form onSubmit={handleUpdateSubmit} className="space-y-4 border-t border-[#E5E9E5] pt-4">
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

              <div className="flex justify-end gap-2.5 pt-2">
                <Button variant="secondary" onClick={() => setUpdatingShipment(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={updateStatusMutation.isPending}>
                  Save Tracking Update
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      {/* Delivery Provider Create / Edit Modal */}
      <Modal
        isOpen={providerModalOpen}
        onClose={() => setProviderModalOpen(false)}
        title={
          editingProvider
            ? `Edit Courier: ${editingProvider.name}`
            : 'Add Delivery Provider'
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveProviderMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Courier Name" htmlFor="dp-name" required>
              <TextInput
                id="dp-name"
                required
                value={providerName}
                onChange={(e) => setProviderName(e.target.value)}
                placeholder="J&T Express Cambodia"
              />
            </FormField>
            <FormField label="Courier Code" htmlFor="dp-code" required>
              <TextInput
                id="dp-code"
                required
                value={providerCode}
                onChange={(e) => setProviderCode(e.target.value)}
                placeholder="jnt-kh"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Contact Phone" htmlFor="dp-phone">
              <TextInput
                id="dp-phone"
                value={providerPhone}
                onChange={(e) => setProviderPhone(e.target.value)}
                placeholder="+855 23 ..."
              />
            </FormField>
            <FormField label="Contact Email" htmlFor="dp-email">
              <TextInput
                id="dp-email"
                type="email"
                value={providerEmail}
                onChange={(e) => setProviderEmail(e.target.value)}
              />
            </FormField>
          </div>

          <FormField
            label="Tracking URL Template"
            htmlFor="dp-track-url"
            hint="Optional template with {tracking} placeholder (e.g. https://track.jtexpress.com.kh/{tracking})."
          >
            <TextInput
              id="dp-track-url"
              value={trackingUrlTemplate}
              onChange={(e) => setTrackingUrlTemplate(e.target.value)}
              placeholder="https://track.example.com/{tracking}"
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Flat Delivery Fee (USD)" htmlFor="dp-fee" required>
              <TextInput
                id="dp-fee"
                type="number"
                step="0.01"
                min="0"
                required
                value={providerShippingFee}
                onChange={(e) => setProviderShippingFee(e.target.value)}
              />
            </FormField>
            <FormField label="Estimated Delivery Window" htmlFor="dp-days">
              <TextInput
                id="dp-days"
                value={providerEstimatedDays}
                onChange={(e) => setProviderEstimatedDays(e.target.value)}
                placeholder="1–3 business days"
              />
            </FormField>
          </div>

          <FormField label="Integration Mode" htmlFor="dp-mode">
            <SelectInput
              id="dp-mode"
              value={providerStatus}
              onChange={(e) =>
                setProviderStatus(
                  e.target.value as DeliveryProvider['integration_status']
                )
              }
            >
              <option value="manual">Manual Waybill</option>
              <option value="api_ready">API Ready</option>
              <option value="active_api">Active API</option>
            </SelectInput>
          </FormField>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#111111]">
            <input
              type="checkbox"
              checked={providerActive}
              onChange={(e) => setProviderActive(e.target.checked)}
              className="h-4 w-4 accent-[#164A36]"
            />
            <span>Courier available for shipment dispatch</span>
          </label>

          <div className="flex justify-end gap-2.5 border-t border-[#E5E9E5] pt-4">
            <Button variant="secondary" onClick={() => setProviderModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveProviderMutation.isPending}>
              Save Courier
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingProvider)}
        onClose={() => setDeletingProvider(null)}
        onConfirm={() => deletingProvider && deleteProviderMutation.mutate(deletingProvider.id)}
        title="Delete Delivery Provider"
        description={`Confirm deletion of "${deletingProvider?.name ?? ''}"?`}
        confirmLabel="Delete Courier"
        tone="danger"
        isPending={deleteProviderMutation.isPending}
      />
    </div>
  );
}

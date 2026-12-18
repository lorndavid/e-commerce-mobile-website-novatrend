import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Eye,
  Printer,
  AlertTriangle,
  Truck,
  CreditCard,
  RefreshCw,
  CheckCircle2,
  Check,
  X,
} from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Drawer } from '../../components/ui/Overlays';
import { DataTable, type DataColumn } from '../../components/tables/DataTable';
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
} from '../../components/forms/FormControls';
import { TableSkeleton } from '../../components/feedback/FeedbackComponents';
import { ALLOWED_ORDER_TRANSITIONS, orderApi } from '../../services/order-api';
import { paymentApi } from '../../services/payment-api';
import { extractApiError } from '../../services/api-client';
import { useAdminCurrency } from '../../hooks/useAdminCurrency';
import { usePermissions } from '../../hooks/usePermissions';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import { useAdminUiStore } from '../../stores/admin-ui-store';
import { formatPhnomPenhDateTime } from '../../utils/date';
import { cleanCatalogLabel } from '../../utils/catalog';
import type { AdminOrderRecord, OrderStatusType } from '../../types/admin';

export function OrdersManagementPage() {
  const navigate = useNavigate();
  const { formatMoney } = useAdminCurrency();
  const { hasPermission } = usePermissions();
  const canManageOrders = hasPermission('orders.manage');
  const liveSyncEnabled = useAdminUiStore((s) => s.liveSyncEnabled);
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState(() => searchParams.get('search') ?? '');
  const [orderStatusFilter, setOrderStatusFilter] = useState(
    () => searchParams.get('status') ?? ''
  );
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('');
  const [page, setPage] = useState(1);

  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatusType | ''>('');
  const [statusComment, setStatusComment] = useState('');
  const [cancellationReason, setCancellationReason] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: [
      'admin-orders',
      { search, orderStatusFilter, paymentStatusFilter, paymentMethodFilter, page },
    ],
    queryFn: () =>
      orderApi.getOrders({
        search: search || undefined,
        order_status: orderStatusFilter || undefined,
        payment_status: paymentStatusFilter || undefined,
        payment_method: paymentMethodFilter || undefined,
        page,
      }),
    refetchInterval: liveSyncEnabled ? 4_000 : false,
  });

  const { data: orderDetail, isLoading: detailLoading } = useQuery({
    queryKey: ['admin-order-detail', selectedOrderId],
    queryFn: () => orderApi.getOrder(selectedOrderId!),
    enabled: selectedOrderId !== null,
    refetchInterval: liveSyncEnabled ? 4_000 : false,
  });

  const syncPayWayMutation = useMutation({
    mutationFn: (paymentId: number) => paymentApi.syncPayWay(paymentId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-order-detail', selectedOrderId] });
      queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      pushToast({
        type: res.verification.state === 'approved' ? 'success' : 'info',
        title:
          res.verification.state === 'approved'
            ? `ABA PayWay Verified PAID${res.verification.apv ? ` (APV: ${res.verification.apv})` : ''}`
            : `ABA PayWay Status: ${res.verification.state.toUpperCase()}`,
        description: res.verification.message,
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'ABA PayWay sync failed',
        description: extractApiError(err),
      });
    },
  });

  const transitionMutation = useMutation({
    mutationFn: async () => {
      if (!selectedOrderId || !nextStatus) return;
      if (nextStatus === 'cancelled' && !cancellationReason.trim()) {
        throw new Error('Please provide a cancellation reason to release FEFO stock reservations.');
      }
      return orderApi.updateOrderStatus(selectedOrderId, {
        status: nextStatus,
        comment: statusComment.trim() || undefined,
        cancellation_reason:
          nextStatus === 'cancelled' ? cancellationReason.trim() : undefined,
      });
    },
    onSuccess: (updated) => {
      if (!updated) return;
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      queryClient.setQueryData(['admin-order-detail', selectedOrderId], updated);
      setNextStatus('');
      setStatusComment('');
      setCancellationReason('');
      pushToast({
        type: 'success',
        title: `Order ${updated.order_number} transitioned to ${updated.order_status.toUpperCase()}`,
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Status transition rejected',
        description: extractApiError(err),
      });
    },
  });

  const quickActionMutation = useMutation({
    mutationFn: ({
      orderId,
      status,
      reason,
    }: {
      orderId: number;
      status: 'confirmed' | 'cancelled';
      reason?: string;
    }) =>
      orderApi.updateOrderStatus(orderId, {
        status,
        comment:
          status === 'confirmed'
            ? 'Confirmed by Admin'
            : reason || 'Cancelled by Admin',
        cancellation_reason:
          status === 'cancelled' ? reason || 'Cancelled by Admin' : undefined,
      }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      if (selectedOrderId === updated.id) {
        queryClient.setQueryData(['admin-order-detail', selectedOrderId], updated);
      }
      pushToast({
        type: 'success',
        title: `Order ${updated.order_number} marked ${updated.order_status.toUpperCase()}`,
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Action failed',
        description: extractApiError(err),
      });
    },
  });

  const orders = data?.orders ?? [];
  const allowedNextStatuses = orderDetail
    ? ALLOWED_ORDER_TRANSITIONS[orderDetail.order_status] ?? []
    : [];

  const inspectOrder = (order: AdminOrderRecord) => {
    setSelectedOrderId(order.id);
    setNextStatus('');
    setStatusComment('');
    setCancellationReason('');
  };

  const columns: DataColumn<AdminOrderRecord>[] = [
    {
      key: 'order_number',
      header: 'Order #',
      render: (order) => (
        <div className="flex items-center gap-2">
          <span className="font-mono font-medium text-[#164A36]">{order.order_number}</span>
          {order.is_guest && (
            <span className="bg-[#F7F8F7] border border-[#E5E9E5] px-1.5 py-0.5 text-[10px] uppercase text-[#606760]">
              Guest
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (order) => (
        <div>
          <p className="font-medium text-[#111111]">{order.customer.name}</p>
          <p className="text-[11px] text-[#606760]">
            {order.customer.phone ?? order.customer.email ?? '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Placed (ICT)',
      render: (order) => (
        <span className="text-[#606760]">{formatPhnomPenhDateTime(order.placed_at)}</span>
      ),
    },
    {
      key: 'items',
      header: 'Items',
      render: (order) => (
        <span className="tabular-nums text-[#111111]">
          {order.items?.length ?? 0} item(s)
        </span>
      ),
    },
    {
      key: 'total',
      header: 'Grand Total',
      render: (order) => (
        <span className="tabular-nums font-semibold text-[#111111]">
          {formatMoney(order.financials.formatted ?? order.financials.grand_total)}
        </span>
      ),
    },
    {
      key: 'delivery',
      header: 'Delivery Courier',
      render: (order) => {
        const courierName =
          order.delivery_provider?.name ??
          order.shipments?.[0]?.provider?.name ??
          'Standard Delivery';
        const tracking =
          order.tracking_number ?? order.shipments?.[0]?.tracking_number;
        return (
          <div>
            <p className="font-medium text-[#111111]">{courierName}</p>
            <p className="text-[11px] tabular-nums text-[#606760]">
              ${order.financials.shipping_fee}
              {tracking ? ` · #${tracking}` : ''}
            </p>
          </div>
        );
      },
    },
    {
      key: 'payment',
      header: 'Payment Status',
      render: (order) => (
        <div className="flex flex-col items-start gap-1">
          <StatusBadge status={order.payment_status} />
          <span className="text-[10px] uppercase tracking-wider text-[#858B85]">
            {order.payment_method.replace('_', ' ')}
          </span>
        </div>
      ),
    },
    {
      key: 'order_status',
      header: 'Order Status',
      render: (order) => <StatusBadge status={order.order_status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (order) => (
        <div className="flex items-center justify-end gap-1.5">
          {canManageOrders && order.order_status === 'pending' && (
            <>
              <Button
                size="sm"
                disabled={quickActionMutation.isPending}
                leftIcon={<Check className="h-3.5 w-3.5" />}
                onClick={() =>
                  quickActionMutation.mutate({ orderId: order.id, status: 'confirmed' })
                }
              >
                Confirm
              </Button>
              <Button
                size="sm"
                variant="danger"
                disabled={quickActionMutation.isPending}
                leftIcon={<X className="h-3.5 w-3.5" />}
                onClick={() =>
                  quickActionMutation.mutate({
                    orderId: order.id,
                    status: 'cancelled',
                    reason: 'Cancelled by Admin from Orders queue',
                  })
                }
              >
                Cancel
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Eye className="h-3.5 w-3.5 text-[#164A36]" />}
            onClick={() => inspectOrder(order)}
          >
            Inspect
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders"
        subtitle="Review customer orders, verify independent payment and order statuses, and inspect invoice snapshots."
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
          placeholder="Search order #, customer, phone..."
          aria-label="Search orders"
        />

        <SelectInput
          value={orderStatusFilter}
          onChange={(e) => {
            setOrderStatusFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by order status"
        >
          <option value="">All Order Statuses</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="processing">Processing</option>
          <option value="packed">Packed</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
          <option value="returned">Returned</option>
        </SelectInput>

        <SelectInput
          value={paymentStatusFilter}
          onChange={(e) => {
            setPaymentStatusFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by payment status"
        >
          <option value="">All Payment Statuses</option>
          <option value="unpaid">Unpaid</option>
          <option value="pending">Pending Verification</option>
          <option value="paid">Paid</option>
          <option value="partially_refunded">Partially Refunded</option>
          <option value="failed">Failed</option>
          <option value="refunded">Refunded</option>
        </SelectInput>

        <SelectInput
          value={paymentMethodFilter}
          onChange={(e) => {
            setPaymentMethodFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by payment method"
        >
          <option value="">All Payment Methods</option>
          <option value="aba_payway">ABA PayWay</option>
          <option value="bakong_khqr">Bakong KHQR</option>
          <option value="bank_transfer">Bank Transfer</option>
          <option value="cod">Cash on Delivery (COD)</option>
        </SelectInput>
      </div>

      <DataTable
        data={orders}
        columns={columns}
        keyExtractor={(o) => o.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={extractApiError(error)}
        onRetry={() => refetch()}
        emptyTitle="No matching orders found"
        emptyDescription="Try clearing your search or status filters."
        pagination={{
          currentPage: data?.meta?.current_page ?? 1,
          lastPage: data?.meta?.last_page ?? 1,
          total: data?.meta?.total,
          onPageChange: setPage,
        }}
        mobileCardRender={(order) => (
          <div className="space-y-3 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono font-medium text-[#164A36]">{order.order_number}</p>
                <p className="mt-0.5 font-medium text-[#111111]">{order.customer.name}</p>
                <p className="text-[11px] text-[#606760]">
                  {formatPhnomPenhDateTime(order.placed_at)}
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<Eye className="h-3.5 w-3.5 text-[#164A36]" />}
                onClick={() => inspectOrder(order)}
              >
                Inspect
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E9E5] pt-2.5">
              <div>
                <span className="tabular-nums font-semibold text-[#111111]">
                  {formatMoney(order.financials.formatted ?? order.financials.grand_total)}
                </span>
                <p className="text-[11px] text-[#606760]">
                  {order.delivery_provider?.name ??
                    order.shipments?.[0]?.provider?.name ??
                    'Standard Delivery'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge status={order.payment_status} label={`Pay: ${order.payment_status}`} />
                <StatusBadge status={order.order_status} />
              </div>
            </div>
            {canManageOrders && order.order_status === 'pending' && (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="flex-1"
                  disabled={quickActionMutation.isPending}
                  leftIcon={<Check className="h-3.5 w-3.5" />}
                  onClick={() =>
                    quickActionMutation.mutate({ orderId: order.id, status: 'confirmed' })
                  }
                >
                  Confirm
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  className="flex-1"
                  disabled={quickActionMutation.isPending}
                  leftIcon={<X className="h-3.5 w-3.5" />}
                  onClick={() =>
                    quickActionMutation.mutate({
                      orderId: order.id,
                      status: 'cancelled',
                      reason: 'Cancelled by Admin from mobile view',
                    })
                  }
                >
                  Cancel
                </Button>
              </div>
            )}
          </div>
        )}
      />

      {/* Order Detail & Status Transition Drawer */}
      <Drawer
        isOpen={selectedOrderId !== null}
        onClose={() => setSelectedOrderId(null)}
        title={orderDetail ? `Order ${orderDetail.order_number}` : 'Order Inspection'}
        subtitle="Customer, shipping, payment, delivery, and status audit snapshot"
        widthClass="max-w-2xl"
      >
        {detailLoading || !orderDetail ? (
          <TableSkeleton rows={5} />
        ) : (
          <div className="space-y-6 text-xs">
            {/* Independent Order & Payment Status Badges */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E9E5] pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  status={orderDetail.order_status}
                  label={`Order: ${orderDetail.order_status}`}
                />
                <StatusBadge
                  status={orderDetail.payment_status}
                  label={`Payment: ${orderDetail.payment_status}`}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canManageOrders && orderDetail.order_status === 'pending' && (
                  <>
                    <Button
                      size="sm"
                      disabled={quickActionMutation.isPending}
                      leftIcon={<Check className="h-3.5 w-3.5" />}
                      onClick={() =>
                        quickActionMutation.mutate({
                          orderId: orderDetail.id,
                          status: 'confirmed',
                        })
                      }
                    >
                      Confirm Order
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={quickActionMutation.isPending}
                      leftIcon={<X className="h-3.5 w-3.5" />}
                      onClick={() =>
                        quickActionMutation.mutate({
                          orderId: orderDetail.id,
                          status: 'cancelled',
                          reason: 'Cancelled by Admin from order inspection',
                        })
                      }
                    >
                      Cancel Order
                    </Button>
                  </>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<Printer className="h-3.5 w-3.5" />}
                  onClick={() => window.print()}
                >
                  Print Invoice
                </Button>
              </div>
            </div>

            {/* Customer & Shipping Snapshot */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="border border-[#E5E9E5] bg-[#F7F8F7] p-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#606760]">
                  Customer Information
                </h3>
                <p className="mt-2 font-medium text-[#111111]">{orderDetail.customer.name}</p>
                <p className="mt-0.5 text-[#606760]">
                  Phone: {orderDetail.customer.phone ?? '—'}
                </p>
                <p className="mt-0.5 text-[#606760]">
                  Email: {orderDetail.customer.email ?? '—'}
                </p>
              </div>

              <div className="border border-[#E5E9E5] bg-[#F7F8F7] p-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#606760]">
                  Shipping Destination
                </h3>
                <p className="mt-2 font-medium text-[#111111]">
                  {orderDetail.shipping_address.recipient_name} (
                  {orderDetail.shipping_address.recipient_phone})
                </p>
                <p className="mt-0.5 text-[#606760]">
                  {orderDetail.shipping_address.address_line_1},{' '}
                  {orderDetail.shipping_address.commune} {orderDetail.shipping_address.district},{' '}
                  {orderDetail.shipping_address.city_province}
                </p>
                {orderDetail.shipping_address.delivery_notes && (
                  <p className="mt-1 italic text-[#606760]">
                    Note: {orderDetail.shipping_address.delivery_notes}
                  </p>
                )}
              </div>
            </div>

            {/* Payment & Delivery Details */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="border border-[#E5E9E5] bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#606760]">
                    <CreditCard className="h-3.5 w-3.5 text-[#164A36]" />
                    <span>Payment Details</span>
                  </h3>
                  {orderDetail.payment_method === 'aba_payway' && (
                    <span className="inline-flex items-center rounded bg-[#004466] px-1.5 py-0.5 text-[9px] font-extrabold tracking-[0.06em] text-white">
                      ABA<span className="text-[#E1232E]">&apos;</span>
                      <span className="ml-0.5 text-[#00B2E3]">PAYWAY</span>
                    </span>
                  )}
                </div>

                <p className="mt-2 font-medium uppercase text-[#111111]">
                  {orderDetail.payment_method.replace('_', ' ')}
                </p>

                {orderDetail.payments?.[0] && (
                  <>
                    <p className="mt-0.5 font-mono text-[11px] text-[#606760]">
                      Ref: {orderDetail.payments[0].provider_reference ?? 'Pending reference'}
                    </p>
                    {Boolean(
                      orderDetail.payments[0].payment_instructions &&
                        typeof orderDetail.payments[0].payment_instructions.apv === 'string' &&
                        orderDetail.payments[0].payment_instructions.apv
                    ) && (
                      <p className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#164A36]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>
                          APV: {String(orderDetail.payments[0].payment_instructions?.apv)}
                        </span>
                      </p>
                    )}

                    {orderDetail.payment_method === 'aba_payway' &&
                      orderDetail.payment_status !== 'paid' && (
                        <div className="mt-3">
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={syncPayWayMutation.isPending}
                            leftIcon={
                              <RefreshCw
                                className={`h-3 w-3 text-[#004466] ${
                                  syncPayWayMutation.isPending ? 'animate-spin' : ''
                                }`}
                              />
                            }
                            onClick={() => syncPayWayMutation.mutate(orderDetail.payments![0].id)}
                          >
                            {syncPayWayMutation.isPending
                              ? 'Checking ABA...'
                              : 'Sync ABA PayWay Status'}
                          </Button>
                        </div>
                      )}
                  </>
                )}
              </div>

              <div className="border border-[#E5E9E5] bg-white p-4">
                <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#606760]">
                  <Truck className="h-3.5 w-3.5 text-[#164A36]" />
                  <span>Delivery Details</span>
                </h3>
                {orderDetail.shipments && orderDetail.shipments.length > 0 ? (
                  <>
                    <p className="mt-2 font-medium text-[#111111]">
                      {orderDetail.shipments[0].provider?.name ??
                        orderDetail.delivery_provider?.name ??
                        'Courier Assigned'}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#606760]">
                      Tracking: {orderDetail.shipments[0].tracking_number ?? 'Pending waybill'}
                    </p>
                    <div className="mt-3">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate('/admin/delivery')}
                      >
                        Manage Shipment
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="mt-2 font-medium text-[#111111]">
                      {orderDetail.delivery_provider?.name ?? 'Standard Delivery'} ($
                      {orderDetail.financials.shipping_fee})
                    </p>
                    <p className="mt-0.5 text-[#606760]">
                      Customer selected courier — awaiting warehouse dispatch.
                    </p>
                    {!['cancelled', 'returned'].includes(orderDetail.order_status) && (
                      <div className="mt-3">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            navigate(
                              `/admin/delivery?create=1&order_id=${orderDetail.id}${
                                orderDetail.delivery_provider?.id
                                  ? `&provider_id=${orderDetail.delivery_provider.id}`
                                  : ''
                              }`
                            )
                          }
                        >
                          Create Shipment
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Order Items Snapshot */}
            <div>
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#606760]">
                Product List (Historical Invoice Snapshot)
              </h3>
              <div className="divide-y divide-[#E5E9E5] border border-[#E5E9E5]">
                {orderDetail.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-3.5">
                    <div>
                      <p className="font-medium text-[#111111]">
                        {cleanCatalogLabel(item.product_name)}
                      </p>
                      <p className="text-[#606760]">
                        {cleanCatalogLabel(item.variant_name)} • SKU:{' '}
                        <span className="font-mono">{item.sku}</span>
                      </p>
                      <p className="tabular-nums text-[#606760]">
                        ${item.unit_price} × {item.quantity}
                      </p>
                    </div>
                    <span className="tabular-nums font-semibold text-[#111111]">
                      {formatMoney(item.line_total)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Financial Totals */}
            <div className="border border-[#E5E9E5] bg-[#F7F8F7] p-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#606760]">
                Order Totals (Exchange Rate: {orderDetail.financials.exchange_rate})
              </h3>
              <dl className="mt-2.5 space-y-1.5">
                <div className="flex justify-between">
                  <dt className="text-[#606760]">Subtotal</dt>
                  <dd className="tabular-nums">${orderDetail.financials.subtotal}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#606760]">
                    Discount {orderDetail.coupon_code ? `(${orderDetail.coupon_code})` : ''}
                  </dt>
                  <dd className="tabular-nums text-[#164A36]">
                    -${orderDetail.financials.discount_total}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#606760]">Shipping Fee</dt>
                  <dd className="tabular-nums">${orderDetail.financials.shipping_fee}</dd>
                </div>
                <div className="flex justify-between border-t border-[#E5E9E5] pt-2 text-sm font-semibold text-[#111111]">
                  <dt>Grand Total</dt>
                  <dd className="tabular-nums">
                    {orderDetail.financials.formatted.formatted_usd} /{' '}
                    {orderDetail.financials.formatted.formatted_khr}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Allowed Order Status Transition Control */}
            {canManageOrders && allowedNextStatuses.length > 0 && (
              <div className="border border-[#164A36]/25 bg-white p-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#164A36]">
                  Transition Order Status
                </h3>
                <p className="mt-1 text-[11px] text-[#606760]">
                  Payment status is managed independently in the Payments module. Online-paid orders require verified payment before packing or shipping.
                </p>

                <div className="mt-3 space-y-3">
                  <FormField label="Select Allowed Target Status" htmlFor="ord-next-status">
                    <SelectInput
                      id="ord-next-status"
                      value={nextStatus}
                      onChange={(e) =>
                        setNextStatus(e.target.value as OrderStatusType | '')
                      }
                    >
                      <option value="">Choose next status...</option>
                      {allowedNextStatuses.map((st) => (
                        <option key={st} value={st}>
                          {st.toUpperCase()}
                        </option>
                      ))}
                    </SelectInput>
                  </FormField>

                  {nextStatus === 'cancelled' && (
                    <div className="space-y-2 border border-red-200 bg-red-50 p-3">
                      <p className="flex items-center gap-1.5 font-medium text-red-800">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>
                          Cancelling this order releases FEFO batch reservations back to available stock.
                        </span>
                      </p>
                      <FormField
                        label="Mandatory Cancellation Reason"
                        htmlFor="ord-cancel-reason"
                        required
                      >
                        <TextInput
                          id="ord-cancel-reason"
                          required
                          value={cancellationReason}
                          onChange={(e) => setCancellationReason(e.target.value)}
                          placeholder="e.g. Customer requested cancellation before dispatch"
                        />
                      </FormField>
                    </div>
                  )}

                  <FormField label="Audit Note / Comment (Optional)" htmlFor="ord-comment">
                    <TextareaInput
                      id="ord-comment"
                      rows={2}
                      value={statusComment}
                      onChange={(e) => setStatusComment(e.target.value)}
                    />
                  </FormField>

                  <Button
                    variant={nextStatus === 'cancelled' ? 'danger' : 'primary'}
                    disabled={!nextStatus || transitionMutation.isPending}
                    onClick={() => transitionMutation.mutate()}
                    className="w-full"
                  >
                    {transitionMutation.isPending
                      ? 'Updating Order...'
                      : `Confirm Transition to ${nextStatus.toUpperCase() || '...'}`}
                  </Button>
                </div>
              </div>
            )}

            {/* Order Status Timeline */}
            {orderDetail.status_histories && orderDetail.status_histories.length > 0 && (
              <div>
                <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#606760]">
                  Order Status Audit Timeline
                </h3>
                <ol className="space-y-2.5 border-l-2 border-[#164A36] pl-4">
                  {orderDetail.status_histories.map((h) => (
                    <li key={h.id}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium uppercase text-[#111111]">
                          {h.from_status ? `${h.from_status} → ` : ''}
                          {h.to_status}
                        </span>
                        <span className="text-[11px] text-[#858B85]">
                          {formatPhnomPenhDateTime(h.created_at)}
                        </span>
                      </div>
                      {h.comment && <p className="text-[#606760]">{h.comment}</p>}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}

import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Printer, AlertTriangle } from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Drawer } from '../../components/ui/Overlays';
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
} from '../../components/forms/FormControls';
import { Pagination } from '../../components/tables/Pagination';
import { EmptyState, ErrorState, TableSkeleton } from '../../components/feedback/FeedbackComponents';
import { ALLOWED_ORDER_TRANSITIONS, orderApi } from '../../services/order-api';
import { extractApiError } from '../../services/api-client';
import { useAdminCurrency } from '../../hooks/useAdminCurrency';
import { usePermissions } from '../../hooks/usePermissions';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import { formatPhnomPenhDateTime } from '../../utils/date';
import type { OrderStatusType } from '../../types/admin';

export function OrdersManagementPage() {
  const { formatMoney } = useAdminCurrency();
  const { hasPermission } = usePermissions();
  const canManageOrders = hasPermission('orders.manage');
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState('');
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
  });

  const { data: orderDetail, isLoading: detailLoading } = useQuery({
    queryKey: ['admin-order-detail', selectedOrderId],
    queryFn: () => orderApi.getOrder(selectedOrderId!),
    enabled: selectedOrderId !== null,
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

  const orders = data?.orders ?? [];
  const allowedNextStatuses = orderDetail
    ? ALLOWED_ORDER_TRANSITIONS[orderDetail.order_status] ?? []
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Orders & Fulfillment"
        subtitle="Review customer orders, inspect historical invoice snapshots, and execute validated status transitions."
      />

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 border border-[#E5E8E3] bg-white p-4 sm:grid-cols-4">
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

      {/* Orders Table */}
      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : isError ? (
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      ) : orders.length === 0 ? (
        <EmptyState
          title="No matching orders found"
          description="Try clearing your search or status filters."
        />
      ) : (
        <div className="border border-[#E5E8E3] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E8E3] bg-[#F0F2EE] text-[11px] font-semibold uppercase text-[#666E67]">
                <tr>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Date (ICT)</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Grand Total</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Order Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E8E3]">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#F7F8F6]">
                    <td className="px-4 py-3 font-mono font-semibold text-[#164A36]">
                      {order.order_number}
                      {order.is_guest && (
                        <span className="ml-1.5 bg-[#F0F2EE] px-1.5 py-0.5 font-sans text-[10px] uppercase text-[#666E67]">
                          Guest
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#171A17]">{order.customer.name}</p>
                      <p className="text-[11px] text-[#666E67]">
                        {order.customer.phone ?? order.customer.email}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-[#666E67]">
                      {formatPhnomPenhDateTime(order.placed_at)}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#171A17]">
                      {order.items?.length ?? 0} item(s)
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#171A17]">
                      {formatMoney(order.financials.formatted ?? order.financials.grand_total)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge status={order.payment_status} />
                        <span className="text-[10px] uppercase text-[#666E67]">
                          {order.payment_method.replace('_', ' ')}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={order.order_status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOrderId(order.id);
                          setNextStatus('');
                        }}
                        className="inline-flex items-center gap-1.5 border border-[#E5E8E3] bg-white px-3 py-1.5 text-xs font-semibold text-[#171A17] hover:border-[#164A36]"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#164A36]" />
                        <span>Inspect</span>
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

      {/* Order Detail & Status Transition Drawer */}
      <Drawer
        isOpen={selectedOrderId !== null}
        onClose={() => setSelectedOrderId(null)}
        title={orderDetail ? `Order ${orderDetail.order_number}` : 'Order Inspection'}
        widthClass="max-w-2xl"
      >
        {detailLoading || !orderDetail ? (
          <TableSkeleton rows={5} />
        ) : (
          <div className="space-y-6 text-xs">
            {/* Top Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E8E3] pb-4">
              <div className="flex items-center gap-2">
                <StatusBadge status={orderDetail.order_status} />
                <StatusBadge
                  status={orderDetail.payment_status}
                  label={`Payment: ${orderDetail.payment_status}`}
                />
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 border border-[#E5E8E3] bg-white px-3 py-1.5 font-semibold text-[#171A17] hover:border-[#164A36]"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print Invoice</span>
              </button>
            </div>

            {/* Customer & Shipping Snapshot */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="border border-[#E5E8E3] bg-[#F7F8F6] p-4">
                <h3 className="font-semibold uppercase tracking-wider text-[#171A17]">
                  Customer Snapshot
                </h3>
                <p className="mt-2 font-semibold text-[#171A17]">
                  {orderDetail.customer.name}
                </p>
                <p className="mt-0.5 text-[#666E67]">
                  Phone: {orderDetail.customer.phone ?? '—'}
                </p>
                <p className="mt-0.5 text-[#666E67]">
                  Email: {orderDetail.customer.email ?? '—'}
                </p>
              </div>

              <div className="border border-[#E5E8E3] bg-[#F7F8F6] p-4">
                <h3 className="font-semibold uppercase tracking-wider text-[#171A17]">
                  Delivery Address Snapshot
                </h3>
                <p className="mt-2 font-semibold text-[#171A17]">
                  {orderDetail.shipping_address.recipient_name} (
                  {orderDetail.shipping_address.recipient_phone})
                </p>
                <p className="mt-0.5 text-[#666E67]">
                  {orderDetail.shipping_address.address_line_1},{' '}
                  {orderDetail.shipping_address.commune}{' '}
                  {orderDetail.shipping_address.district},{' '}
                  {orderDetail.shipping_address.city_province}
                </p>
                {orderDetail.shipping_address.delivery_notes && (
                  <p className="mt-1 italic text-[#666E67]">
                    Note: {orderDetail.shipping_address.delivery_notes}
                  </p>
                )}
              </div>
            </div>

            {/* Order Items Snapshot */}
            <div>
              <h3 className="mb-2 font-semibold uppercase tracking-wider text-[#171A17]">
                Purchased Items (Historical Price Snapshot)
              </h3>
              <div className="divide-y divide-[#E5E8E3] border border-[#E5E8E3]">
                {orderDetail.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3.5"
                  >
                    <div>
                      <p className="font-semibold text-[#171A17]">{item.product_name}</p>
                      <p className="text-[#666E67]">
                        {item.variant_name} • SKU: <span className="font-mono">{item.sku}</span>
                      </p>
                      <p className="text-[#666E67]">
                        ${item.unit_price} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-semibold text-[#171A17]">
                      {formatMoney(item.line_total)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Financial Totals */}
            <div className="border border-[#E5E8E3] bg-[#F7F8F6] p-4">
              <h3 className="font-semibold uppercase tracking-wider text-[#171A17]">
                Order Financials (Exchange Rate: {orderDetail.financials.exchange_rate})
              </h3>
              <dl className="mt-2 space-y-1.5">
                <div className="flex justify-between">
                  <dt className="text-[#666E67]">Subtotal</dt>
                  <dd>${orderDetail.financials.subtotal}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#666E67]">
                    Discount {orderDetail.coupon_code ? `(${orderDetail.coupon_code})` : ''}
                  </dt>
                  <dd className="text-[#164A36]">-${orderDetail.financials.discount_total}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#666E67]">Shipping Fee</dt>
                  <dd>${orderDetail.financials.shipping_fee}</dd>
                </div>
                <div className="flex justify-between border-t border-[#E5E8E3] pt-2 text-sm font-bold text-[#171A17]">
                  <dt>Grand Total</dt>
                  <dd>
                    {orderDetail.financials.formatted.formatted_usd} /{' '}
                    {orderDetail.financials.formatted.formatted_khr}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Allowed Order Status Transition Control */}
            {canManageOrders && allowedNextStatuses.length > 0 && (
              <div className="border border-[#164A36]/30 bg-white p-4">
                <h3 className="font-semibold uppercase tracking-wider text-[#164A36]">
                  Transition Order Status
                </h3>
                <p className="mt-1 text-[11px] text-[#666E67]">
                  Note: Payment status is managed independently in the Payments module. Online-paid orders require verified payment before packing or shipping.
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
                      <p className="flex items-center gap-1.5 font-semibold text-red-800">
                        <AlertTriangle className="h-4 w-4" />
                        <span>
                          Cancelling this order will release all FEFO batch reservations back to available stock.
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

                  <button
                    type="button"
                    disabled={!nextStatus || transitionMutation.isPending}
                    onClick={() => transitionMutation.mutate()}
                    className={`h-10 w-full text-xs font-semibold uppercase tracking-wider text-white disabled:opacity-50 ${
                      nextStatus === 'cancelled'
                        ? 'bg-red-700 hover:bg-red-800'
                        : 'bg-[#164A36] hover:bg-[#103D2D]'
                    }`}
                  >
                    {transitionMutation.isPending
                      ? 'Updating Order...'
                      : `Confirm Transition to ${nextStatus.toUpperCase() || '...'}`}
                  </button>
                </div>
              </div>
            )}

            {/* Order Status Timeline */}
            {orderDetail.status_histories && orderDetail.status_histories.length > 0 && (
              <div>
                <h3 className="mb-2 font-semibold uppercase tracking-wider text-[#171A17]">
                  Order Status Audit Timeline
                </h3>
                <ol className="space-y-2.5 border-l-2 border-[#164A36] pl-4">
                  {orderDetail.status_histories.map((h) => (
                    <li key={h.id}>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold uppercase text-[#171A17]">
                          {h.from_status ? `${h.from_status} → ` : ''}
                          {h.to_status}
                        </span>
                        <span className="text-[11px] text-[#929892]">
                          {formatPhnomPenhDateTime(h.created_at)}
                        </span>
                      </div>
                      {h.comment && <p className="text-[#666E67]">{h.comment}</p>}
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

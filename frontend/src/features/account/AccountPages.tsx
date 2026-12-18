import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Package,
  MapPin,
  Plus,
  Trash2,
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  ShoppingBag,
  Receipt,
  X,
} from 'lucide-react';
import { PageMeta } from '../../components/common/PageMeta';
import { FormField, Input, Select, Textarea } from '../../components/common/FormControls';
import { Pagination } from '../../components/common/Pagination';
import { EmptyState } from '../../components/feedback/EmptyState';
import { ErrorState } from '../../components/feedback/ErrorState';
import { useAuthStore } from '../../stores/auth-store';
import { usePreferencesStore } from '../../stores/preferences-store';
import { useToastStore } from '../../stores/toast-store';
import { useCurrency } from '../../hooks/useCurrency';
import { orderApi } from '../../services/order-api';
import { checkoutApi } from '../../services/checkout-api';
import { cartApi } from '../../services/cart-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { cleanCatalogLabel, handleImageFallback, resolveOrderItemImage } from '../../utils/visuals';
import type { CustomerAddress, OrderRecord, PayWayTransactionDetail } from '../../types/api';

const CAMBODIA_PROVINCES = [
  'Phnom Penh',
  'Siem Reap',
  'Preah Sihanouk',
  'Battambang',
  'Kampong Cham',
  'Kandal',
  'Kampot',
  'Kep',
  'Banteay Meanchey',
  'Kampong Chhnang',
  'Kampong Speu',
  'Kampong Thom',
  'Koh Kong',
  'Kratie',
  'Mondulkiri',
  'Oddar Meanchey',
  'Pailin',
  'Preah Vihear',
  'Prey Veng',
  'Pursat',
  'Ratanakiri',
  'Stung Treng',
  'Svay Rieng',
  'Takeo',
  'Tboung Khmum',
];

type OrderFilterTab = 'all' | 'active' | 'paid' | 'delivered';

export function AccountOverviewPage() {
  const user = useAuthStore((s) => s.user);
  const { formatPrice } = useCurrency();

  const { data: ordersData } = useQuery({
    queryKey: ['my-orders', 1],
    queryFn: () => orderApi.getMyOrders(1),
  });

  const { data: addresses = [] } = useQuery({
    queryKey: ['my-addresses'],
    queryFn: () => checkoutApi.getAddresses(),
  });

  const recentOrders = ordersData?.orders?.slice(0, 3) ?? [];

  return (
    <div className="space-y-6">
      <PageMeta title="My Account" noindex canonicalPath="/my-account" />

      <div className="rounded-2xl border border-[#E7EBE7] bg-white p-6">
        <h1 className="font-display text-2xl font-bold text-[#171B18]">
          Welcome back, {user?.name}
        </h1>
        <p className="mt-1 text-xs text-[#626B64]">
          Manage your delivery addresses, track your orders, and customize your shopping preferences.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div className="rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-4">
            <span className="text-[11px] font-medium text-[#626B64]">Total Orders</span>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#171B18]">
              {ordersData?.meta?.total ?? recentOrders.length}
            </p>
          </div>
          <div className="rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-4">
            <span className="text-[11px] font-medium text-[#626B64]">Saved Addresses</span>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#171B18]">
              {addresses.length}
            </p>
          </div>
          <div className="rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-4">
            <span className="text-[11px] font-medium text-[#626B64]">Account Status</span>
            <p className="mt-1 text-base font-bold capitalize text-[#164A36]">
              {user?.status ?? 'Active'}
            </p>
          </div>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="rounded-2xl border border-[#E7EBE7] bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#171B18]">Recent Orders</h2>
          <Link
            to="/my-account/orders"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#164A36] hover:underline"
          >
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <p className="mt-4 text-xs text-[#626B64]">You have not placed any orders yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {recentOrders.map((order) => (
              <div
                key={order.id}
                className="rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Link
                      to={`/my-account/orders/${order.order_number}`}
                      className="font-mono text-sm font-bold text-[#164A36] hover:underline"
                    >
                      {order.order_number}
                    </Link>
                    <p className="mt-0.5 text-[#626B64]">
                      Placed {new Date(order.placed_at).toLocaleDateString()} ·{' '}
                      {order.items.length} {order.items.length === 1 ? 'item' : 'items'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                        order.payment_status === 'paid'
                          ? 'bg-[#E9F5EE] text-[#164A36]'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      ● {order.payment_status}
                    </span>
                    <span className="rounded-full border border-[#E7EBE7] bg-white px-2.5 py-0.5 text-[11px] font-semibold capitalize">
                      ● {order.order_status}
                    </span>
                    <span className="font-bold tabular-nums text-[#171B18]">
                      {formatPrice(order.financials.formatted ?? order.financials.grand_total)}
                    </span>
                  </div>
                </div>
                {order.items.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-[#E7EBE7] pt-3">
                    {order.items.slice(0, 3).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2 rounded-lg border border-[#E7EBE7] bg-white px-2 py-1"
                      >
                        <img
                          src={resolveOrderItemImage(item)}
                          alt={cleanCatalogLabel(item.product_name)}
                          onError={handleImageFallback}
                          className="h-7 w-7 rounded object-cover"
                        />
                        <span className="max-w-[160px] truncate text-[11px] font-medium text-[#171B18]">
                          {cleanCatalogLabel(item.product_name)} ×{item.quantity}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AccountProfilePage() {
  const user = useAuthStore((s) => s.user);
  const language = usePreferencesStore((s) => s.language);
  const setLanguage = usePreferencesStore((s) => s.setLanguage);
  const pushToast = useToastStore((s) => s.pushToast);

  return (
    <div className="rounded-2xl border border-[#E7EBE7] bg-white p-6">
      <PageMeta title="Profile & Preferences" noindex canonicalPath="/my-account/profile" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-xl font-bold text-[#171B18]">
          Profile &amp; Shopping Preferences
        </h1>
        {user?.has_google_linked && (
          <span className="rounded-full border border-[#E7EBE7] bg-[#F1F6F3] px-3 py-1 text-[11px] font-semibold text-[#164A36]">
            Google Account Connected
          </span>
        )}
      </div>

      <dl className="mt-6 grid grid-cols-1 gap-4 border-b border-[#E7EBE7] pb-6 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#929A93]">
            Full Name
          </dt>
          <dd className="mt-1 font-medium text-[#171B18]">{user?.name}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#929A93]">
            Email Address
          </dt>
          <dd className="mt-1 font-medium text-[#171B18]">{user?.email ?? 'Not set'}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#929A93]">
            Phone Number
          </dt>
          <dd className="mt-1 font-medium text-[#171B18]">{user?.phone ?? 'Not set'}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#929A93]">
            Account Role
          </dt>
          <dd className="mt-1 font-medium capitalize text-[#171B18]">{user?.user_type}</dd>
        </div>
      </dl>

      <div className="mt-6 space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-[#171B18]">
          Display Preferences
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pref-lang" className="block text-xs font-medium text-[#626B64]">
              Preferred Language
            </label>
            <select
              id="pref-lang"
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value as 'en' | 'km');
                pushToast({ type: 'success', title: 'Language preference updated' });
              }}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#E7EBE7] bg-white px-3 text-sm text-[#171B18] focus:border-[#164A36] focus:outline-none"
            >
              <option value="en">English (EN)</option>
              <option value="km">ភាសាខ្មែរ (ខ្មែរ)</option>
            </select>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#626B64]">Store Currency</span>
            <div className="mt-1.5 flex h-10 items-center rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] px-3 text-sm font-medium text-[#171B18]">
              US Dollar (USD $)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AbaDetailDialog({
  detail,
  onClose,
}: {
  detail: PayWayTransactionDetail | null;
  onClose: () => void;
}) {
  if (!detail) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ABA PayWay Transaction Detail"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#E7EBE7] bg-white p-6 text-xs shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E7EBE7] pb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#004466]">
              ABA PayWay Receipt
            </p>
            <h3 className="mt-0.5 font-mono text-sm font-bold text-[#171B18]">
              {detail.tran_id}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail"
            className="rounded-full p-1 text-[#626B64] hover:bg-[#F7F9F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-4">
          <div>
            <dt className="text-[#626B64]">Gateway Status</dt>
            <dd className="mt-0.5 font-bold text-[#164A36]">{detail.payment_status}</dd>
          </div>
          <div>
            <dt className="text-[#626B64]">Approval Code (APV)</dt>
            <dd className="mt-0.5 font-mono font-bold text-[#171B18]">{detail.apv ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-[#626B64]">Paid Amount</dt>
            <dd className="mt-0.5 font-bold tabular-nums">${detail.total_amount}</dd>
          </div>
          <div>
            <dt className="text-[#626B64]">Transaction Date</dt>
            <dd className="mt-0.5 text-[#171B18]">{detail.transaction_date ?? '—'}</dd>
          </div>
        </dl>

        {detail.transaction_operations && detail.transaction_operations.length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#626B64]">
              Operations
            </p>
            <div className="divide-y divide-[#E7EBE7] rounded-xl border border-[#E7EBE7]">
              {detail.transaction_operations.map((op, i) => (
                <div key={i} className="flex items-center justify-between p-2.5">
                  <div>
                    <p className="font-semibold text-[#171B18]">
                      {op.transaction_type ?? 'PURCHASE'} · {op.status ?? ''}
                    </p>
                    <p className="font-mono text-[11px] text-[#626B64]">
                      {op.bank_ref ?? '—'}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums">${op.amount ?? '0.00'}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function AccountOrdersPage() {
  const { formatPrice } = useCurrency();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  const [page, setPage] = useState(1);
  const [filterTab, setFilterTab] = useState<OrderFilterTab>('all');
  const [abaDetailModal, setAbaDetailModal] = useState<PayWayTransactionDetail | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['my-orders', page],
    queryFn: () => orderApi.getMyOrders(page),
    refetchInterval: (query) => {
      const orders = query.state.data?.orders ?? [];
      const hasActive = orders.some(
        (o) => !['delivered', 'cancelled', 'returned'].includes(o.order_status.toLowerCase())
      );
      return hasActive ? 5_000 : false;
    },
  });

  const buyAgainMutation = useMutation({
    mutationFn: async (order: OrderRecord) => {
      let latest = null;
      for (const item of order.items) {
        if (item.product_variant_id) {
          latest = await cartApi.addItem(item.product_variant_id, Math.max(1, item.quantity));
        }
      }
      return latest;
    },
    onSuccess: (updated) => {
      if (updated) queryClient.setQueryData(['cart'], updated);
      void queryClient.invalidateQueries({ queryKey: ['cart'] });
      pushToast({ type: 'success', title: 'Items added to your shopping bag' });
      navigate('/cart');
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Some items could not be re-ordered',
        description: extractApiErrorMessage(err),
      });
    },
  });

  const abaDetailMutation = useMutation({
    mutationFn: (order: OrderRecord) =>
      checkoutApi.getPayWayTransactionDetail({
        order_number: order.order_number,
        tran_id: order.payments?.[0]?.provider_reference ?? undefined,
        email: order.customer.email ?? undefined,
        phone: order.customer.phone ?? undefined,
      }),
    onSuccess: (detail) => {
      setAbaDetailModal(detail);
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'ABA detail unavailable',
        description: extractApiErrorMessage(err),
      });
    },
  });

  const handleCopyRef = async (ref: string) => {
    try {
      await navigator.clipboard?.writeText(ref);
      pushToast({ type: 'success', title: 'Order number copied' });
    } catch {
      // ignore
    }
  };

  const allOrders = data?.orders ?? [];
  const filteredOrders = allOrders.filter((order) => {
    if (filterTab === 'active') {
      return !['delivered', 'cancelled', 'returned'].includes(order.order_status.toLowerCase());
    }
    if (filterTab === 'paid') {
      return order.payment_status === 'paid';
    }
    if (filterTab === 'delivered') {
      return order.order_status === 'delivered';
    }
    return true;
  });

  const filterTabs: { id: OrderFilterTab; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'active', label: 'Active' },
    { id: 'paid', label: 'Paid' },
    { id: 'delivered', label: 'Delivered' },
  ];

  return (
    <div className="rounded-2xl border border-[#E7EBE7] bg-white p-4 sm:p-6">
      <PageMeta title="Order History" noindex canonicalPath="/my-account/orders" />
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#171B18] sm:text-2xl">Order History</h1>
          <p className="mt-0.5 text-xs leading-relaxed text-[#626B64]">
            Review purchased skincare items, verify ABA payments, and track shipments.
          </p>
        </div>
        {allOrders.length > 0 && (
          <span className="rounded-full bg-[#F1F6F3] px-3 py-1 text-xs font-semibold tabular-nums text-[#164A36]">
            {data?.meta?.total ?? allOrders.length} total
          </span>
        )}
      </div>

      {/* Underline Filter Pills matching Mobile */}
      <div className="scrollbar-hide flex items-center gap-2 overflow-x-auto border-b border-[#E7EBE7] pb-4">
        {filterTabs.map((tab) => {
          const active = filterTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`min-h-[38px] shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors sm:min-h-0 ${
                active
                  ? 'border-[#164A36] bg-[#164A36] text-white'
                  : 'border-[#E7EBE7] bg-white text-[#626B64] hover:border-[#164A36] hover:text-[#171B18]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="mt-5">
        {isLoading ? (
          <div className="h-44 animate-pulse rounded-2xl border border-[#E7EBE7] bg-[#F7F9F7]" />
        ) : isError ? (
          <ErrorState message={extractApiErrorMessage(error)} onRetry={() => refetch()} />
        ) : filteredOrders.length === 0 ? (
          <EmptyState
            title="No orders match this view"
            description="Orders placed via ABA PayWay or Cash on Delivery appear here immediately."
          />
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => {
              const isPaid = order.payment_status === 'paid';
              const needsAbaPayment =
                order.payment_method === 'aba_payway' &&
                !isPaid &&
                order.order_status !== 'cancelled';

              return (
                <div
                  key={order.id}
                  className="overflow-hidden rounded-2xl border border-[#E7EBE7] bg-white"
                >
                  {/* Order Top Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7EBE7] bg-[#F7F9F7] px-4 py-3.5 sm:px-5">
                    <div>
                      <div className="flex items-center gap-2">
                        <Package className="h-4 w-4 text-[#164A36]" />
                        <Link
                          to={`/my-account/orders/${order.order_number}`}
                          className="font-mono text-sm font-bold text-[#164A36] hover:underline"
                        >
                          {order.order_number}
                        </Link>
                        <button
                          type="button"
                          onClick={() => void handleCopyRef(order.order_number)}
                          aria-label={`Copy ${order.order_number}`}
                          className="rounded p-0.5 text-[#929A93] hover:text-[#164A36]"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#626B64]">
                        {new Date(order.placed_at).toLocaleString()} ·{' '}
                        {order.payment_method === 'aba_payway' ? 'ABA KHQR' : 'Cash on Delivery'}
                        {(order.delivery_provider?.name || order.shipments?.[0]?.provider?.name)
                          ? ` · ${order.delivery_provider?.name ?? order.shipments?.[0]?.provider?.name}`
                          : ''}
                        {order.shipping_address?.city_province
                          ? ` · ${order.shipping_address.city_province}`
                          : ''}
                      </p>
                    </div>

                    <span className="text-base font-bold tabular-nums text-[#171B18]">
                      {formatPrice(order.financials.formatted ?? order.financials.grand_total)}
                    </span>
                  </div>

                  {/* Purchased Items List inside the Order Card */}
                  {order.items.length > 0 && (
                    <div className="divide-y divide-[#E7EBE7] px-4 sm:px-5">
                      {order.items.slice(0, 3).map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 py-3 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <img
                              src={resolveOrderItemImage(item)}
                              alt={cleanCatalogLabel(item.product_name)}
                              onError={handleImageFallback}
                              className="h-12 w-10 shrink-0 rounded-lg border border-[#E7EBE7] bg-[#F7F9F7] object-cover"
                            />
                            <div className="min-w-0">
                              {item.product_slug ? (
                                <Link
                                  to={`/products/${item.product_slug}`}
                                  className="block truncate font-semibold text-[#171B18] hover:text-[#164A36]"
                                >
                                  {cleanCatalogLabel(item.product_name)}
                                </Link>
                              ) : (
                                <p className="truncate font-semibold text-[#171B18]">
                                  {cleanCatalogLabel(item.product_name)}
                                </p>
                              )}
                              <p className="truncate text-[#626B64]">
                                {cleanCatalogLabel(item.variant_name)} × {item.quantity}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 font-semibold tabular-nums text-[#171B18]">
                            {formatPrice(item.line_total)}
                          </span>
                        </div>
                      ))}
                      {order.items.length > 3 && (
                        <div className="py-2 text-center text-[11px] font-medium text-[#626B64]">
                          +{order.items.length - 3} more purchased item(s)
                        </div>
                      )}
                    </div>
                  )}

                  {/* Footer Status & Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E7EBE7] bg-[#FCFDFB] px-4 py-3 sm:px-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                          isPaid
                            ? 'bg-[#E9F5EE] text-[#164A36]'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {isPaid ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        <span>{order.payment_status}</span>
                      </span>
                      <span className="rounded-full border border-[#E7EBE7] bg-white px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#171B18]">
                        {order.order_status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {order.payment_method === 'aba_payway' &&
                        order.payments?.[0]?.provider_reference && (
                          <button
                            type="button"
                            disabled={abaDetailMutation.isPending}
                            onClick={() => abaDetailMutation.mutate(order)}
                            className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-[#004466] hover:bg-[#F1F6F3]"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            <span>ABA Detail</span>
                          </button>
                        )}
                      <button
                        type="button"
                        disabled={buyAgainMutation.isPending}
                        onClick={() => buyAgainMutation.mutate(order)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#E7EBE7] bg-white px-3 py-1 text-xs font-semibold text-[#171B18] transition-colors hover:border-[#164A36]"
                      >
                        <ShoppingBag className="h-3 w-3 text-[#164A36]" />
                        <span>Buy Again</span>
                      </button>
                      {needsAbaPayment && (
                        <Link
                          to={`/checkout?payway_return=1&order=${encodeURIComponent(order.order_number)}&tran_id=${encodeURIComponent(order.payments?.[0]?.provider_reference ?? '')}`}
                          className="rounded-full bg-[#005A7C] px-3.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#004466]"
                        >
                          Pay / Verify
                        </Link>
                      )}
                      <Link
                        to={`/track-order?orderNumber=${encodeURIComponent(order.order_number)}`}
                        className="rounded-full bg-[#164A36] px-3.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#103D2D]"
                      >
                        Track
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}

            {data?.meta && (data.meta.last_page ?? 1) > 1 && (
              <Pagination
                currentPage={data.meta.current_page ?? 1}
                lastPage={data.meta.last_page ?? 1}
                onPageChange={setPage}
              />
            )}
          </div>
        )}
      </div>

      <AbaDetailDialog detail={abaDetailModal} onClose={() => setAbaDetailModal(null)} />
    </div>
  );
}

export function AccountOrderDetailPage() {
  const { orderNumber = '' } = useParams<{ orderNumber: string }>();
  const { formatPrice } = useCurrency();

  const { data: order, isLoading, isError, error } = useQuery({
    queryKey: ['order-detail', orderNumber],
    queryFn: () => orderApi.getOrderByNumber(orderNumber),
    enabled: Boolean(orderNumber),
  });

  if (isLoading) {
    return <div className="h-64 animate-pulse rounded-2xl border border-[#E7EBE7] bg-white" />;
  }

  if (isError || !order) {
    return <ErrorState message={extractApiErrorMessage(error)} />;
  }

  return (
    <div className="space-y-6 rounded-2xl border border-[#E7EBE7] bg-white p-6">
      <PageMeta title={`Order ${order.order_number}`} noindex />

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E7EBE7] pb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#626B64]">
            Order Reference
          </p>
          <h1 className="font-mono text-xl font-bold text-[#171B18]">{order.order_number}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
              order.payment_status === 'paid'
                ? 'bg-[#E9F5EE] text-[#164A36]'
                : 'bg-amber-50 text-amber-800'
            }`}
          >
            Payment: {order.payment_status}
          </span>
          <span className="rounded-full bg-[#164A36] px-3 py-1 text-xs font-semibold capitalize text-white">
            {order.order_status}
          </span>
          <Link
            to={`/track-order?orderNumber=${encodeURIComponent(order.order_number)}`}
            className="rounded-full border border-[#164A36] px-3.5 py-1 text-xs font-semibold text-[#164A36] transition-colors hover:bg-[#164A36] hover:text-white"
          >
            Track Shipment
          </Link>
        </div>
      </div>

      {/* Historical Order Item Snapshots */}
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-[#171B18]">
          Purchased Items ({order.items.length})
        </h2>
        <div className="mt-3 divide-y divide-[#E7EBE7] overflow-hidden rounded-xl border border-[#E7EBE7]">
          {order.items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 p-4 text-xs">
              <div className="flex min-w-0 items-center gap-3.5">
                <img
                  src={resolveOrderItemImage(item)}
                  alt={cleanCatalogLabel(item.product_name)}
                  onError={handleImageFallback}
                  className="h-14 w-12 shrink-0 rounded-lg border border-[#E7EBE7] bg-[#F7F9F7] object-cover"
                />
                <div className="min-w-0">
                  {item.product_slug ? (
                    <Link
                      to={`/products/${item.product_slug}`}
                      className="block truncate font-semibold text-[#171B18] hover:text-[#164A36]"
                    >
                      {cleanCatalogLabel(item.product_name)}
                    </Link>
                  ) : (
                    <p className="truncate font-semibold text-[#171B18]">
                      {cleanCatalogLabel(item.product_name)}
                    </p>
                  )}
                  <p className="mt-0.5 text-[#626B64]">
                    {cleanCatalogLabel(item.variant_name)} • SKU: {item.sku} • Qty: {item.quantity}{' '}
                    × ${item.unit_price}
                  </p>
                </div>
              </div>
              <p className="shrink-0 font-semibold tabular-nums text-[#171B18]">
                {formatPrice(item.line_total)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Address & Totals */}
      <div className="grid grid-cols-1 gap-6 pt-2 sm:grid-cols-2">
        <div className="rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-4 text-xs">
          <h3 className="font-semibold uppercase tracking-[0.1em] text-[#171B18]">
            Delivery Address Snapshot
          </h3>
          <p className="mt-2 font-semibold text-[#171B18]">
            {order.shipping_address.recipient_name} ({order.shipping_address.recipient_phone})
          </p>
          <p className="mt-1 text-[#626B64]">
            {order.shipping_address.address_line_1}, {order.shipping_address.commune}{' '}
            {order.shipping_address.district}, {order.shipping_address.city_province}
          </p>
        </div>

        <div className="rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-4 text-xs">
          <h3 className="font-semibold uppercase tracking-[0.1em] text-[#171B18]">
            Financial Summary
          </h3>
          <dl className="mt-2 space-y-1.5">
            <div className="flex justify-between">
              <dt className="text-[#626B64]">Subtotal</dt>
              <dd className="tabular-nums">{formatPrice(order.financials.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#626B64]">Discount</dt>
              <dd className="tabular-nums text-[#164A36]">
                -{formatPrice(order.financials.discount_total)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#626B64]">Shipping Fee</dt>
              <dd className="tabular-nums">{formatPrice(order.financials.shipping_fee)}</dd>
            </div>
            <div className="flex justify-between border-t border-[#E7EBE7] pt-2 text-sm font-bold text-[#171B18]">
              <dt>Grand Total</dt>
              <dd className="tabular-nums">{order.financials.formatted.formatted_usd}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}

export function AccountAddressesPage() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const [label, setLabel] = useState('Home');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [commune, setCommune] = useState('');
  const [district, setDistrict] = useState('');
  const [cityProvince, setCityProvince] = useState('Phnom Penh');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [isDefault, setIsDefault] = useState(false);

  const { data: addresses = [], isLoading } = useQuery({
    queryKey: ['my-addresses'],
    queryFn: () => checkoutApi.getAddresses(),
  });

  const resetForm = () => {
    setEditingId(null);
    setLabel('Home');
    setRecipientName('');
    setRecipientPhone('');
    setAddressLine1('');
    setCommune('');
    setDistrict('');
    setCityProvince('Phnom Penh');
    setDeliveryNotes('');
    setIsDefault(false);
    setShowForm(false);
  };

  const openCreate = () => {
    resetForm();
    setIsDefault(addresses.length === 0);
    setShowForm(true);
  };

  const openEdit = (addr: CustomerAddress) => {
    setEditingId(addr.id);
    setLabel(addr.label || 'Home');
    setRecipientName(addr.recipient_name);
    setRecipientPhone(addr.recipient_phone);
    setAddressLine1(addr.address_line_1);
    setCommune(addr.commune ?? '');
    setDistrict(addr.district ?? '');
    setCityProvince(addr.city_province || 'Phnom Penh');
    setDeliveryNotes(addr.delivery_notes ?? '');
    setIsDefault(addr.is_default);
    setShowForm(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        label: label.trim() || 'Home',
        recipient_name: recipientName.trim(),
        recipient_phone: recipientPhone.trim(),
        recipient_email: null,
        address_line_1: addressLine1.trim(),
        address_line_2: null,
        commune: commune.trim() || null,
        district: district.trim() || null,
        city_province: cityProvince,
        postal_code: null,
        country: 'Cambodia',
        delivery_notes: deliveryNotes.trim() || null,
        is_default: isDefault,
      };
      if (editingId !== null) {
        return checkoutApi.updateAddress(editingId, payload);
      }
      return checkoutApi.createAddress(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-addresses'] });
      pushToast({
        type: 'success',
        title: editingId !== null ? 'Delivery address updated' : 'Delivery address saved',
      });
      resetForm();
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Unable to save address',
        description: extractApiErrorMessage(err),
      });
    },
  });

  const setDefaultMutation = useMutation({
    mutationFn: (id: number) => checkoutApi.updateAddress(id, { is_default: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-addresses'] });
      pushToast({ type: 'success', title: 'Default delivery address updated' });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Could not set default address',
        description: extractApiErrorMessage(err),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => checkoutApi.deleteAddress(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-addresses'] });
      setConfirmDeleteId(null);
      pushToast({ type: 'info', title: 'Address deleted' });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  return (
    <div className="rounded-2xl border border-[#E7EBE7] bg-white p-6">
      <PageMeta title="Delivery Addresses" noindex canonicalPath="/my-account/addresses" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#171B18]">
            Saved Delivery Addresses
          </h1>
          <p className="mt-0.5 text-xs text-[#626B64]">
            Pre-fill Cambodia delivery destinations seamlessly during Web &amp; Mobile checkout.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (showForm ? resetForm() : openCreate())}
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#164A36] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#103D2D]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{showForm ? 'Close Form' : 'Add Address'}</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-4 rounded-2xl border border-[#E7EBE7] bg-[#F7F9F7] p-5"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Label" htmlFor="addr-label" required>
              <Input
                id="addr-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                required
              />
            </FormField>
            <FormField label="Recipient Name" htmlFor="addr-name" required>
              <Input
                id="addr-name"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                required
              />
            </FormField>
            <FormField label="Phone Number" htmlFor="addr-phone" required>
              <Input
                id="addr-phone"
                value={recipientPhone}
                onChange={(e) => setRecipientPhone(e.target.value)}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="City / Province" htmlFor="addr-city" required>
              <Select
                id="addr-city"
                value={cityProvince}
                onChange={(e) => setCityProvince(e.target.value)}
              >
                {CAMBODIA_PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="District / Khan" htmlFor="addr-district">
              <Input
                id="addr-district"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
              />
            </FormField>
            <FormField label="Commune / Sangkat" htmlFor="addr-commune">
              <Input
                id="addr-commune"
                value={commune}
                onChange={(e) => setCommune(e.target.value)}
              />
            </FormField>
          </div>

          <FormField label="Street & House Address" htmlFor="addr-line1" required>
            <Input
              id="addr-line1"
              value={addressLine1}
              onChange={(e) => setAddressLine1(e.target.value)}
              required
            />
          </FormField>

          <FormField label="Delivery Notes" htmlFor="addr-notes">
            <Textarea
              id="addr-notes"
              rows={2}
              value={deliveryNotes}
              onChange={(e) => setDeliveryNotes(e.target.value)}
            />
          </FormField>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#171B18]">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-4 w-4 rounded accent-[#164A36]"
            />
            <span>Set as default delivery address</span>
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="rounded-full border border-[#E7EBE7] bg-white px-5 py-2 text-xs font-semibold text-[#171B18]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="rounded-full bg-[#164A36] px-6 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#103D2D]"
            >
              {editingId !== null ? 'Update Address' : 'Save Address'}
            </button>
          </div>
        </form>
      )}

      <div className="mt-6">
        {isLoading ? (
          <div className="h-32 animate-pulse rounded-2xl border border-[#E7EBE7] bg-[#F7F9F7]" />
        ) : addresses.length === 0 ? (
          <p className="text-xs text-[#626B64]">No saved delivery addresses yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E7EBE7] bg-[#F7F9F7] p-4 text-xs"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 font-bold uppercase text-[#164A36]">
                      <MapPin className="h-3.5 w-3.5" />
                      <span>{addr.label}</span>
                    </span>
                    {addr.is_default && (
                      <span className="rounded-full bg-[#164A36] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-white">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="mt-2 font-semibold text-[#171B18]">
                    {addr.recipient_name} • {addr.recipient_phone}
                  </p>
                  <p className="mt-1 text-[#626B64]">
                    {addr.address_line_1}
                    {addr.commune ? `, ${addr.commune}` : ''}
                    {addr.district ? `, ${addr.district}` : ''}, {addr.city_province}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E7EBE7] pt-3">
                  <div>
                    {!addr.is_default && (
                      <button
                        type="button"
                        disabled={setDefaultMutation.isPending}
                        onClick={() => setDefaultMutation.mutate(addr.id)}
                        className="font-semibold text-[#164A36] hover:underline"
                      >
                        Set Default
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openEdit(addr)}
                      className="inline-flex items-center gap-1 font-medium text-[#171B18] hover:text-[#164A36]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>

                    {confirmDeleteId === addr.id ? (
                      <span className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(addr.id)}
                          className="font-semibold text-[#B42318] underline"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-[#626B64]"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(addr.id)}
                        className="inline-flex items-center gap-1 text-[#B42318] hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

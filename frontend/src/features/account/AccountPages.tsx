import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Package, MapPin, Plus, Trash2, ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import { PageMeta } from '../../components/common/PageMeta';
import { FormField, Input, Textarea } from '../../components/common/FormControls';
import { EmptyState } from '../../components/feedback/EmptyState';
import { ErrorState } from '../../components/feedback/ErrorState';
import { useAuthStore } from '../../stores/auth-store';
import { usePreferencesStore } from '../../stores/preferences-store';
import { useToastStore } from '../../stores/toast-store';
import { useCurrency } from '../../hooks/useCurrency';
import { orderApi } from '../../services/order-api';
import { checkoutApi } from '../../services/checkout-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { cleanCatalogLabel, handleImageFallback, resolveOrderItemImage } from '../../utils/visuals';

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
      <PageMeta title="My Account" />

      <div className="border border-[#E7EAE7] bg-white p-5">
        <h1 className="text-lg font-medium text-[#111111]">
          Welcome, {user?.name}
        </h1>
        <p className="mt-1 text-xs text-[#5F665F]">
          Manage your delivery addresses, track your orders, and customize your shopping preferences.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div className="border border-[#E7EAE7] bg-[#FAFBFA] p-3.5">
            <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#5F665F]">
              Total Orders
            </span>
            <p className="mt-1 text-xl font-medium text-[#111111]">
              {ordersData?.meta?.total ?? recentOrders.length}
            </p>
          </div>
          <div className="border border-[#E7EAE7] bg-[#FAFBFA] p-3.5">
            <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#5F665F]">
              Saved Addresses
            </span>
            <p className="mt-1 text-xl font-medium text-[#111111]">{addresses.length}</p>
          </div>
          <div className="border border-[#E7EAE7] bg-[#FAFBFA] p-3.5">
            <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#5F665F]">
              Account Status
            </span>
            <p className="mt-1 text-sm font-medium uppercase text-[#164A36]">
              {user?.status ?? 'Active'}
            </p>
          </div>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="border border-[#E7EAE7] bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium uppercase tracking-[0.12em] text-[#111111]">
            Recent Orders
          </h2>
          <Link
            to="/my-account/orders"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#164A36] hover:underline"
          >
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <p className="mt-4 text-xs text-[#5F665F]">You have not placed any orders yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {recentOrders.map((order) => (
              <div
                key={order.id}
                className="rounded-xl border border-[#E7EAE7] bg-[#FAFBFA] p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Link
                      to={`/my-account/orders/${order.order_number}`}
                      className="font-mono text-sm font-semibold text-[#164A36] hover:underline"
                    >
                      {order.order_number}
                    </Link>
                    <p className="text-[#5F665F]">
                      Placed {new Date(order.placed_at).toLocaleDateString()} ·{' '}
                      {order.items.length} {order.items.length === 1 ? 'item' : 'items'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                        order.payment_status === 'paid'
                          ? 'bg-[#E9F5EE] text-[#164A36]'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {order.payment_status}
                    </span>
                    <span className="rounded-full border border-[#E7EAE7] bg-white px-2.5 py-0.5 text-[11px] font-medium uppercase">
                      {order.order_status}
                    </span>
                    <span className="font-semibold text-[#111111]">
                      {formatPrice(order.financials.formatted ?? order.financials.grand_total)}
                    </span>
                  </div>
                </div>
                {order.items.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-2 border-t border-[#E7EAE7] pt-2.5">
                    {order.items.slice(0, 3).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2 rounded-lg border border-[#E7EAE7] bg-white px-2 py-1"
                      >
                        <img
                          src={resolveOrderItemImage(item)}
                          alt={cleanCatalogLabel(item.product_name)}
                          onError={handleImageFallback}
                          className="h-7 w-7 rounded object-cover"
                        />
                        <span className="max-w-[160px] truncate text-[11px] font-medium text-[#111111]">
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
    <div className="border border-[#E7EAE7] bg-white p-6">
      <PageMeta title="Profile & Preferences" />
      <h1 className="text-xl font-medium text-[#111111]">Profile & Shopping Preferences</h1>

      <dl className="mt-6 grid grid-cols-1 gap-4 border-b border-[#E7EAE7] pb-6 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs uppercase tracking-[0.12em] text-[#858B85]">Full Name</dt>
          <dd className="mt-1 font-medium text-[#111111]">{user?.name}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-[0.12em] text-[#858B85]">Email Address</dt>
          <dd className="mt-1 font-medium text-[#111111]">{user?.email ?? 'Not set'}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-[0.12em] text-[#858B85]">Phone Number</dt>
          <dd className="mt-1 font-medium text-[#111111]">{user?.phone ?? 'Not set'}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-[0.12em] text-[#858B85]">Account Role</dt>
          <dd className="mt-1 font-medium capitalize text-[#111111]">{user?.user_type}</dd>
        </div>
      </dl>

      <div className="mt-6 space-y-4">
        <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-[#111111]">
          Display Preferences
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pref-lang" className="block text-xs font-medium text-[#5F665F]">
              Preferred Language
            </label>
            <select
              id="pref-lang"
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value as 'en' | 'km');
                pushToast({ type: 'success', title: 'Language preference updated' });
              }}
              className="mt-1.5 h-10 w-full border border-[#E7EAE7] bg-white px-3 text-sm text-[#111111] focus:border-[#164A36] focus:outline-none"
            >
              <option value="en">English (EN)</option>
              <option value="km">ភាសាខ្មែរ (KH)</option>
            </select>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#5F665F]">Store Currency</span>
            <div className="mt-1.5 flex h-10 items-center border border-[#E7EAE7] bg-[#FAFBFA] px-3 text-sm font-medium text-[#111111]">
              US Dollar (USD $)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AccountOrdersPage() {
  const { formatPrice } = useCurrency();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['my-orders'],
    queryFn: () => orderApi.getMyOrders(1),
  });

  const orders = data?.orders ?? [];

  return (
    <div className="rounded-2xl border border-[#E7EAE7] bg-white p-5 sm:p-6">
      <PageMeta title="Order History" />
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7EAE7] pb-4">
        <div>
          <h1 className="text-xl font-semibold text-[#111111]">My Orders & Purchased Items</h1>
          <p className="mt-0.5 text-xs text-[#5F665F]">
            Review products you have bought, payment status, and live delivery updates.
          </p>
        </div>
        {orders.length > 0 && (
          <span className="rounded-full bg-[#F1F6F3] px-3 py-1 text-xs font-semibold text-[#164A36]">
            {data?.meta?.total ?? orders.length} {orders.length === 1 ? 'order' : 'orders'}
          </span>
        )}
      </div>

      <div className="mt-5">
        {isLoading ? (
          <div className="h-44 animate-pulse rounded-xl border border-[#E7EAE7] bg-[#FAFBFA]" />
        ) : isError ? (
          <ErrorState message={extractApiErrorMessage(error)} onRetry={() => refetch()} />
        ) : orders.length === 0 ? (
          <EmptyState
            title="No orders yet"
            description="When you place an order, your purchased skincare items and tracking updates will appear here."
          />
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const isPaid = order.payment_status === 'paid';
              const needsAbaPayment =
                order.payment_method === 'aba_payway' && !isPaid && order.order_status !== 'cancelled';

              return (
                <div
                  key={order.id}
                  className="overflow-hidden rounded-2xl border border-[#E7EAE7] bg-white shadow-[0_6px_18px_-14px_rgba(17,17,17,0.16)]"
                >
                  {/* Order Top Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7EAE7] bg-[#FAFBFA] px-4 py-3.5 sm:px-5">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <Package className="h-4 w-4 text-[#164A36]" />
                        <Link
                          to={`/my-account/orders/${order.order_number}`}
                          className="font-mono text-sm font-semibold text-[#164A36] hover:underline"
                        >
                          {order.order_number}
                        </Link>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#5F665F]">
                        Placed {new Date(order.placed_at).toLocaleString()} •{' '}
                        {order.payment_method === 'aba_payway' ? 'ABA PayWay' : 'Cash on Delivery'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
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
                      <span className="rounded-full border border-[#E7EAE7] bg-white px-2.5 py-0.5 text-[11px] font-medium uppercase text-[#111111]">
                        {order.order_status}
                      </span>
                      <span className="ml-1 text-sm font-bold text-[#111111]">
                        {formatPrice(order.financials.formatted ?? order.financials.grand_total)}
                      </span>
                    </div>
                  </div>

                  {/* Purchased Items List inside the Order Card */}
                  {order.items.length > 0 && (
                    <div className="divide-y divide-[#E7EAE7] px-4 sm:px-5">
                      {order.items.slice(0, 3).map((item) => (
                        <div key={item.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                          <div className="flex min-w-0 items-center gap-3">
                            <img
                              src={resolveOrderItemImage(item)}
                              alt={cleanCatalogLabel(item.product_name)}
                              onError={handleImageFallback}
                              className="h-12 w-10 shrink-0 rounded-lg border border-[#E7EAE7] bg-[#FAFBFA] object-cover"
                            />
                            <div className="min-w-0">
                              {item.product_slug ? (
                                <Link
                                  to={`/products/${item.product_slug}`}
                                  className="block truncate font-semibold text-[#111111] hover:text-[#164A36]"
                                >
                                  {cleanCatalogLabel(item.product_name)}
                                </Link>
                              ) : (
                                <p className="truncate font-semibold text-[#111111]">
                                  {cleanCatalogLabel(item.product_name)}
                                </p>
                              )}
                              <p className="truncate text-[#5F665F]">
                                {cleanCatalogLabel(item.variant_name)} • Qty {item.quantity} × ${item.unit_price}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 font-semibold text-[#111111]">
                            {formatPrice(item.line_total)}
                          </span>
                        </div>
                      ))}
                      {order.items.length > 3 && (
                        <div className="py-2 text-center text-[11px] font-medium text-[#5F665F]">
                          +{order.items.length - 3} more purchased item(s)
                        </div>
                      )}
                    </div>
                  )}

                  {/* Footer Actions */}
                  <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E7EAE7] bg-[#FCFDFB] px-4 py-3 sm:px-5">
                    {needsAbaPayment && (
                      <Link
                        to={`/checkout?payway_return=1&order=${encodeURIComponent(order.order_number)}&tran_id=${encodeURIComponent(order.payments?.[0]?.provider_reference ?? '')}`}
                        className="rounded-full bg-[#005A7C] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#004466]"
                      >
                        Complete / Verify Payment
                      </Link>
                    )}
                    <Link
                      to={`/track-order?orderNumber=${encodeURIComponent(order.order_number)}`}
                      className="rounded-full border border-[#E7EAE7] bg-white px-4 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:border-[#164A36]"
                    >
                      Track Order
                    </Link>
                    <Link
                      to={`/my-account/orders/${order.order_number}`}
                      className="rounded-full bg-[#164A36] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#103D2D]"
                    >
                      View Details
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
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
    return <div className="h-64 animate-pulse border border-[#E7EAE7] bg-[#FAFBFA]" />;
  }

  if (isError || !order) {
    return <ErrorState message={extractApiErrorMessage(error)} />;
  }

  return (
    <div className="space-y-6 rounded-2xl border border-[#E7EAE7] bg-white p-5 sm:p-6">
      <PageMeta title={`Order ${order.order_number}`} />

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E7EAE7] pb-4">
        <div>
          <p className="text-xs uppercase tracking-[0.12em] text-[#5F665F]">Order Reference</p>
          <h1 className="font-mono text-xl font-semibold text-[#111111]">{order.order_number}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold uppercase ${
              order.payment_status === 'paid'
                ? 'bg-[#E9F5EE] text-[#164A36]'
                : 'bg-amber-50 text-amber-800'
            }`}
          >
            Payment: {order.payment_status}
          </span>
          <span className="rounded-full bg-[#164A36] px-3 py-1 text-xs font-semibold uppercase text-white">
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
        <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#111111]">
          Purchased Items ({order.items.length})
        </h2>
        <div className="mt-3 divide-y divide-[#E7EAE7] overflow-hidden rounded-xl border border-[#E7EAE7]">
          {order.items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 p-4 text-xs">
              <div className="flex min-w-0 items-center gap-3.5">
                <img
                  src={resolveOrderItemImage(item)}
                  alt={cleanCatalogLabel(item.product_name)}
                  onError={handleImageFallback}
                  className="h-14 w-12 shrink-0 rounded-lg border border-[#E7EAE7] bg-[#FAFBFA] object-cover"
                />
                <div className="min-w-0">
                  {item.product_slug ? (
                    <Link
                      to={`/products/${item.product_slug}`}
                      className="block truncate font-semibold text-[#111111] hover:text-[#164A36]"
                    >
                      {cleanCatalogLabel(item.product_name)}
                    </Link>
                  ) : (
                    <p className="truncate font-semibold text-[#111111]">
                      {cleanCatalogLabel(item.product_name)}
                    </p>
                  )}
                  <p className="mt-0.5 text-[#5F665F]">
                    {cleanCatalogLabel(item.variant_name)} • SKU: {item.sku} • Qty: {item.quantity} × ${item.unit_price}
                  </p>
                </div>
              </div>
              <p className="shrink-0 font-semibold text-[#111111]">{formatPrice(item.line_total)}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Address & Totals */}
      <div className="grid grid-cols-1 gap-6 pt-4 sm:grid-cols-2">
        <div className="border border-[#E7EAE7] bg-[#FAFBFA] p-4 text-xs">
          <h3 className="font-medium uppercase tracking-[0.12em] text-[#111111]">
            Delivery Address Snapshot
          </h3>
          <p className="mt-2 font-medium text-[#111111]">
            {order.shipping_address.recipient_name} ({order.shipping_address.recipient_phone})
          </p>
          <p className="mt-1 text-[#5F665F]">
            {order.shipping_address.address_line_1}, {order.shipping_address.commune}{' '}
            {order.shipping_address.district}, {order.shipping_address.city_province}
          </p>
        </div>

        <div className="border border-[#E7EAE7] bg-[#FAFBFA] p-4 text-xs">
          <h3 className="font-medium uppercase tracking-[0.12em] text-[#111111]">
            Financial Summary
          </h3>
          <dl className="mt-2 space-y-1.5">
            <div className="flex justify-between">
              <dt className="text-[#5F665F]">Subtotal</dt>
              <dd>{formatPrice(order.financials.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#5F665F]">Discount</dt>
              <dd>-{formatPrice(order.financials.discount_total)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#5F665F]">Shipping Fee</dt>
              <dd>{formatPrice(order.financials.shipping_fee)}</dd>
            </div>
            <div className="flex justify-between border-t border-[#E7EAE7] pt-2 text-sm font-medium text-[#111111]">
              <dt>Grand Total</dt>
              <dd>{order.financials.formatted.formatted_usd}</dd>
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

  const [label, setLabel] = useState('Home');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [commune, setCommune] = useState('');
  const [district, setDistrict] = useState('');
  const [cityProvince, setCityProvince] = useState('Phnom Penh');
  const [deliveryNotes, setDeliveryNotes] = useState('');

  const { data: addresses = [], isLoading } = useQuery({
    queryKey: ['my-addresses'],
    queryFn: () => checkoutApi.getAddresses(),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      checkoutApi.createAddress({
        label,
        recipient_name: recipientName,
        recipient_phone: recipientPhone,
        recipient_email: null,
        address_line_1: addressLine1,
        address_line_2: null,
        commune: commune || null,
        district: district || null,
        city_province: cityProvince,
        postal_code: null,
        country: 'Cambodia',
        delivery_notes: deliveryNotes || null,
        is_default: addresses.length === 0,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-addresses'] });
      setShowForm(false);
      setRecipientName('');
      setRecipientPhone('');
      setAddressLine1('');
      pushToast({ type: 'success', title: 'Delivery address saved' });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Unable to save address',
        description: extractApiErrorMessage(err),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => checkoutApi.deleteAddress(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-addresses'] });
      pushToast({ type: 'info', title: 'Address deleted' });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <div className="border border-[#E7EAE7] bg-white p-6">
      <PageMeta title="Delivery Addresses" />
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-medium text-[#111111]">Saved Delivery Addresses</h1>
        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 bg-[#164A36] px-4 py-2 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#103D2D]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Address</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-4 border border-[#E7EAE7] bg-[#FAFBFA] p-5"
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
              <Input
                id="addr-city"
                value={cityProvince}
                onChange={(e) => setCityProvince(e.target.value)}
                required
              />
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

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="border border-[#E7EAE7] bg-white px-4 py-2 text-xs font-medium uppercase tracking-[0.12em] text-[#111111]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="bg-[#164A36] px-5 py-2 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#103D2D]"
            >
              Save Address
            </button>
          </div>
        </form>
      )}

      <div className="mt-6">
        {isLoading ? (
          <div className="h-32 animate-pulse border border-[#E7EAE7] bg-[#FAFBFA]" />
        ) : addresses.length === 0 ? (
          <p className="text-xs text-[#5F665F]">No saved delivery addresses yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className="flex flex-col justify-between border border-[#E7EAE7] bg-[#FAFBFA] p-4 text-xs"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 font-medium uppercase text-[#164A36]">
                      <MapPin className="h-3.5 w-3.5" />
                      <span>{addr.label}</span>
                    </span>
                    {addr.is_default && (
                      <span className="bg-[#164A36] px-2 py-0.5 text-[10px] font-medium uppercase text-white">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="mt-2 font-medium text-[#111111]">
                    {addr.recipient_name} • {addr.recipient_phone}
                  </p>
                  <p className="mt-1 text-[#5F665F]">
                    {addr.address_line_1}, {addr.commune} {addr.district}, {addr.city_province}
                  </p>
                </div>

                <div className="mt-4 flex justify-end border-t border-[#E7EAE7] pt-3">
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(addr.id)}
                    className="inline-flex items-center gap-1 text-[#B91C1C] hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Package, MapPin, Plus, Trash2, ArrowRight } from 'lucide-react';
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
    <div className="space-y-8">
      <PageMeta title="My Account" />

      <div className="border border-[#E8EAE5] bg-white p-6">
        <h1 className="text-xl font-semibold text-[#171A17]">
          Welcome, {user?.name}
        </h1>
        <p className="mt-1 text-xs text-[#686E68]">
          Manage your delivery addresses, track your orders, and customize your shopping preferences.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="border border-[#E8EAE5] bg-[#F8F8F4] p-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#686E68]">
              Total Orders
            </span>
            <p className="mt-1 text-2xl font-semibold text-[#171A17]">
              {ordersData?.meta?.total ?? recentOrders.length}
            </p>
          </div>
          <div className="border border-[#E8EAE5] bg-[#F8F8F4] p-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#686E68]">
              Saved Addresses
            </span>
            <p className="mt-1 text-2xl font-semibold text-[#171A17]">{addresses.length}</p>
          </div>
          <div className="border border-[#E8EAE5] bg-[#F8F8F4] p-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#686E68]">
              Account Status
            </span>
            <p className="mt-1 text-sm font-semibold uppercase text-[#164A36]">
              {user?.status ?? 'Active'}
            </p>
          </div>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="border border-[#E8EAE5] bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold uppercase tracking-wider text-[#171A17]">
            Recent Orders
          </h2>
          <Link
            to="/my-account/orders"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#164A36] hover:underline"
          >
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <p className="mt-4 text-xs text-[#686E68]">You have not placed any orders yet.</p>
        ) : (
          <div className="mt-4 divide-y divide-[#E8EAE5]">
            {recentOrders.map((order) => (
              <div
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-4 py-3 text-xs"
              >
                <div>
                  <Link
                    to={`/my-account/orders/${order.order_number}`}
                    className="font-mono text-sm font-semibold text-[#164A36] hover:underline"
                  >
                    {order.order_number}
                  </Link>
                  <p className="text-[#686E68]">
                    Placed {new Date(order.placed_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="border border-[#E8EAE5] bg-[#F8F8F4] px-2.5 py-1 font-semibold uppercase">
                    {order.order_status}
                  </span>
                  <span className="font-semibold text-[#171A17]">
                    {formatPrice(order.financials.formatted ?? order.financials.grand_total)}
                  </span>
                </div>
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
  const currency = usePreferencesStore((s) => s.currency);
  const setLanguage = usePreferencesStore((s) => s.setLanguage);
  const setCurrency = usePreferencesStore((s) => s.setCurrency);
  const pushToast = useToastStore((s) => s.pushToast);

  return (
    <div className="border border-[#E8EAE5] bg-white p-6">
      <PageMeta title="Profile & Preferences" />
      <h1 className="text-xl font-semibold text-[#171A17]">Profile & Shopping Preferences</h1>

      <dl className="mt-6 grid grid-cols-1 gap-4 border-b border-[#E8EAE5] pb-6 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs uppercase tracking-wider text-[#929892]">Full Name</dt>
          <dd className="mt-1 font-medium text-[#171A17]">{user?.name}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wider text-[#929892]">Email Address</dt>
          <dd className="mt-1 font-medium text-[#171A17]">{user?.email ?? 'Not set'}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wider text-[#929892]">Phone Number</dt>
          <dd className="mt-1 font-medium text-[#171A17]">{user?.phone ?? 'Not set'}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wider text-[#929892]">Account Role</dt>
          <dd className="mt-1 font-medium capitalize text-[#171A17]">{user?.user_type}</dd>
        </div>
      </dl>

      <div className="mt-6 space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171A17]">
          Display Preferences
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pref-lang" className="block text-xs font-medium text-[#686E68]">
              Preferred Language
            </label>
            <select
              id="pref-lang"
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value as 'en' | 'km');
                pushToast({ type: 'success', title: 'Language preference updated' });
              }}
              className="mt-1.5 h-10 w-full border border-[#E8EAE5] bg-white px-3 text-sm"
            >
              <option value="en">English (EN)</option>
              <option value="km">ភាសាខ្មែរ (KH)</option>
            </select>
          </div>

          <div>
            <label htmlFor="pref-curr" className="block text-xs font-medium text-[#686E68]">
              Display Currency
            </label>
            <select
              id="pref-curr"
              value={currency}
              onChange={(e) => {
                setCurrency(e.target.value as 'USD' | 'KHR');
                pushToast({ type: 'success', title: 'Currency preference updated' });
              }}
              className="mt-1.5 h-10 w-full border border-[#E8EAE5] bg-white px-3 text-sm"
            >
              <option value="USD">US Dollar (USD $)</option>
              <option value="KHR">Cambodian Riel (KHR ៛)</option>
            </select>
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
    <div className="border border-[#E8EAE5] bg-white p-6">
      <PageMeta title="Order History" />
      <h1 className="text-xl font-semibold text-[#171A17]">Order History</h1>

      <div className="mt-6">
        {isLoading ? (
          <div className="h-40 animate-pulse bg-[#F8F8F4]" />
        ) : isError ? (
          <ErrorState message={extractApiErrorMessage(error)} onRetry={() => refetch()} />
        ) : orders.length === 0 ? (
          <EmptyState
            title="No orders yet"
            description="When you place an order, your invoice snapshots and tracking updates will appear here."
          />
        ) : (
          <div className="divide-y divide-[#E8EAE5]">
            {orders.map((order) => (
              <div
                key={order.id}
                className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-3">
                    <Package className="h-4 w-4 text-[#164A36]" />
                    <Link
                      to={`/my-account/orders/${order.order_number}`}
                      className="font-mono text-sm font-semibold text-[#164A36] hover:underline"
                    >
                      {order.order_number}
                    </Link>
                  </div>
                  <p className="mt-1 text-xs text-[#686E68]">
                    Placed on {new Date(order.placed_at).toLocaleString()} • Payment:{' '}
                    <span className="uppercase">{order.payment_method}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span className="border border-[#E8EAE5] bg-[#F8F8F4] px-2.5 py-1 text-xs font-semibold uppercase">
                    Order: {order.order_status}
                  </span>
                  <span className="border border-[#E8EAE5] bg-[#F4F1E9] px-2.5 py-1 text-xs font-semibold uppercase text-[#164A36]">
                    Payment: {order.payment_status}
                  </span>
                  <span className="text-sm font-semibold text-[#171A17]">
                    {formatPrice(order.financials.formatted ?? order.financials.grand_total)}
                  </span>
                  <Link
                    to={`/my-account/orders/${order.order_number}`}
                    className="border border-[#164A36] px-3 py-1.5 text-xs font-semibold text-[#164A36] hover:bg-[#164A36] hover:text-white"
                  >
                    View Details
                  </Link>
                </div>
              </div>
            ))}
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
    return <div className="h-64 animate-pulse border border-[#E8EAE5] bg-[#F8F8F4]" />;
  }

  if (isError || !order) {
    return <ErrorState message={extractApiErrorMessage(error)} />;
  }

  return (
    <div className="space-y-6 border border-[#E8EAE5] bg-white p-6">
      <PageMeta title={`Order ${order.order_number}`} />

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E8EAE5] pb-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-[#686E68]">Order Reference</p>
          <h1 className="font-mono text-xl font-bold text-[#171A17]">{order.order_number}</h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="bg-[#164A36] px-3 py-1 text-xs font-semibold uppercase text-white">
            {order.order_status}
          </span>
          <Link
            to={`/track-order?orderNumber=${encodeURIComponent(order.order_number)}`}
            className="border border-[#164A36] px-3 py-1 text-xs font-semibold uppercase text-[#164A36]"
          >
            Track Shipment
          </Link>
        </div>
      </div>

      {/* Historical Order Item Snapshots */}
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#171A17]">
          Purchased Items (Historical Invoice Snapshot)
        </h2>
        <div className="mt-3 divide-y divide-[#E8EAE5] border border-[#E8EAE5]">
          {order.items.map((item) => (
            <div key={item.id} className="flex items-center justify-between p-4 text-xs">
              <div>
                <p className="font-semibold text-[#171A17]">{item.product_name}</p>
                <p className="text-[#686E68]">
                  {item.variant_name} • SKU: {item.sku} • Qty: {item.quantity}
                </p>
              </div>
              <p className="font-semibold text-[#171A17]">{formatPrice(item.line_total)}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Address & Totals */}
      <div className="grid grid-cols-1 gap-6 pt-4 sm:grid-cols-2">
        <div className="border border-[#E8EAE5] bg-[#F8F8F4] p-4 text-xs">
          <h3 className="font-semibold uppercase tracking-wider text-[#171A17]">
            Delivery Address Snapshot
          </h3>
          <p className="mt-2 font-medium text-[#171A17]">
            {order.shipping_address.recipient_name} ({order.shipping_address.recipient_phone})
          </p>
          <p className="mt-1 text-[#686E68]">
            {order.shipping_address.address_line_1}, {order.shipping_address.commune}{' '}
            {order.shipping_address.district}, {order.shipping_address.city_province}
          </p>
        </div>

        <div className="border border-[#E8EAE5] bg-[#F8F8F4] p-4 text-xs">
          <h3 className="font-semibold uppercase tracking-wider text-[#171A17]">
            Financial Summary
          </h3>
          <dl className="mt-2 space-y-1.5">
            <div className="flex justify-between">
              <dt className="text-[#686E68]">Subtotal</dt>
              <dd>{formatPrice(order.financials.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#686E68]">Discount</dt>
              <dd>-{formatPrice(order.financials.discount_total)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#686E68]">Shipping Fee</dt>
              <dd>{formatPrice(order.financials.shipping_fee)}</dd>
            </div>
            <div className="flex justify-between border-t border-[#E8EAE5] pt-2 text-sm font-semibold text-[#171A17]">
              <dt>Grand Total</dt>
              <dd>
                {order.financials.formatted.formatted_usd} (
                {order.financials.formatted.formatted_khr})
              </dd>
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
    <div className="border border-[#E8EAE5] bg-white p-6">
      <PageMeta title="Delivery Addresses" />
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-[#171A17]">Saved Delivery Addresses</h1>
        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 bg-[#164A36] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Address</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-4 border border-[#E8EAE5] bg-[#F8F8F4] p-5"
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
              className="border border-[#E8EAE5] bg-white px-4 py-2 text-xs font-semibold uppercase"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="bg-[#164A36] px-5 py-2 text-xs font-semibold uppercase text-white"
            >
              Save Address
            </button>
          </div>
        </form>
      )}

      <div className="mt-6">
        {isLoading ? (
          <div className="h-32 animate-pulse bg-[#F8F8F4]" />
        ) : addresses.length === 0 ? (
          <p className="text-xs text-[#686E68]">No saved delivery addresses yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className="flex flex-col justify-between border border-[#E8EAE5] bg-[#F8F8F4] p-4 text-xs"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 font-semibold uppercase text-[#164A36]">
                      <MapPin className="h-3.5 w-3.5" />
                      <span>{addr.label}</span>
                    </span>
                    {addr.is_default && (
                      <span className="bg-[#164A36] px-2 py-0.5 text-[10px] font-semibold uppercase text-white">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="mt-2 font-semibold text-[#171A17]">
                    {addr.recipient_name} • {addr.recipient_phone}
                  </p>
                  <p className="mt-1 text-[#686E68]">
                    {addr.address_line_1}, {addr.commune} {addr.district}, {addr.city_province}
                  </p>
                </div>

                <div className="mt-4 flex justify-end border-t border-[#E8EAE5] pt-3">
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

import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShopPage } from '../features/catalog/ShopPage';
import { OrderTrackingPage } from '../features/orders/OrderTrackingPage';
import { AccountAddressesPage } from '../features/account/AccountPages';
import { productApi } from '../services/product-api';
import { brandApi } from '../services/brand-api';
import { categoryApi } from '../services/category-api';
import { orderApi } from '../services/order-api';
import { checkoutApi } from '../services/checkout-api';
import { recordRecentDeviceOrder } from '../utils/recentOrders';

function renderWithQuery(ui: React.ReactNode, route = '/') {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Storefront Mobile Parity & Enhanced Workflows', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('renders Discovery Mosaic and Shop by Skin Type in ShopPage', async () => {
    vi.spyOn(brandApi, 'getBrands').mockResolvedValue([]);
    vi.spyOn(categoryApi, 'getCategories').mockResolvedValue([
      {
        id: 1,
        parent_id: null,
        name: 'Serums',
        slug: 'serums',
        description: null,
        image: null,
        sort_order: 1,
        status: 'active',
        children: [],
      },
    ]);
    const getProductsSpy = vi.spyOn(productApi, 'getProducts').mockResolvedValue({
      products: [],
      meta: { current_page: 1, last_page: 1, total: 21 },
    });

    renderWithQuery(<ShopPage />, '/shop');

    expect(await screen.findByText('All Products (21)')).toBeInTheDocument();
    expect(screen.getByText('Shop by Skin Type')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Acne-Prone/i })[0]);

    await waitFor(() => {
      expect(getProductsSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          skin_type: 'acne-prone',
        })
      );
    });
  });

  it('renders 4-stage delivery stepper, recent device chips, and clean timeline in OrderTrackingPage', async () => {
    recordRecentDeviceOrder({
      order_number: 'NT-20261214-TRACK1',
      grand_total: '34.00',
      placed_at: '2026-12-14T10:00:00Z',
    });

    vi.spyOn(orderApi, 'trackOrder').mockResolvedValue({
      order_number: 'NT-20261214-TRACK1',
      order_status: 'shipped',
      payment_status: 'paid',
      placed_at: '2026-12-14T10:00:00Z',
      confirmed_at: '2026-12-14T10:05:00Z',
      shipped_at: '2026-12-14T12:00:00Z',
      delivered_at: null,
      order_timeline: [
        {
          from_status: null,
          to_status: 'pending',
          comment: 'Order placed and inventory reserved via FEFO.',
          timestamp: '2026-12-14T10:00:00Z',
        },
        {
          from_status: 'pending',
          to_status: 'pending',
          comment: 'ABA PayWay payment verified ($34.00 USD • APV: 212140).',
          timestamp: '2026-12-14T10:01:00Z',
        },
      ],
      shipments: [],
    });

    renderWithQuery(<OrderTrackingPage />, '/track-order');

    expect(screen.getByText('Recent on this device')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /NT-20261214-TRACK1/i }));

    expect(await screen.findByLabelText('Delivery progress')).toBeInTheDocument();
    expect(screen.getByText('Placed')).toBeInTheDocument();
    expect(screen.getByText('Shipped')).toBeInTheDocument();
    expect(screen.getByText('Order Placed')).toBeInTheDocument();
    expect(screen.getByText('Payment Verified')).toBeInTheDocument();
    expect(screen.queryByText(/via FEFO/i)).not.toBeInTheDocument();
  });

  it('supports Edit, Set Default, and Confirm Delete in AccountAddressesPage', async () => {
    vi.spyOn(checkoutApi, 'getAddresses').mockResolvedValue([
      {
        id: 11,
        label: 'Home',
        recipient_name: 'Sophea',
        recipient_phone: '+85512000111',
        recipient_email: null,
        address_line_1: 'St 271',
        address_line_2: null,
        commune: 'Boeng Salang',
        district: 'Tuol Kouk',
        city_province: 'Phnom Penh',
        postal_code: null,
        country: 'Cambodia',
        delivery_notes: null,
        is_default: false,
      },
    ]);
    const updateSpy = vi.spyOn(checkoutApi, 'updateAddress').mockResolvedValue({
      id: 11,
      label: 'Office',
      recipient_name: 'Sophea',
      recipient_phone: '+85512000111',
      recipient_email: null,
      address_line_1: 'St 271',
      address_line_2: null,
      commune: null,
      district: null,
      city_province: 'Phnom Penh',
      postal_code: null,
      country: 'Cambodia',
      delivery_notes: null,
      is_default: true,
    });
    const deleteSpy = vi.spyOn(checkoutApi, 'deleteAddress').mockResolvedValue(undefined);

    renderWithQuery(<AccountAddressesPage />);

    expect(await screen.findByText('Home')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Set Default/i }));
    await waitFor(() => expect(updateSpy).toHaveBeenCalledWith(11, { is_default: true }));

    fireEvent.click(screen.getByRole('button', { name: /Edit/i }));
    fireEvent.change(screen.getByLabelText(/Label/i), { target: { value: 'Office' } });
    fireEvent.click(screen.getByRole('button', { name: /Update Address/i }));
    await waitFor(() =>
      expect(updateSpy).toHaveBeenCalledWith(
        11,
        expect.objectContaining({
          label: 'Office',
        })
      )
    );

    fireEvent.click(screen.getByRole('button', { name: /Delete/i }));
    fireEvent.click(await screen.findByRole('button', { name: /^Confirm$/i }));
    await waitFor(() => expect(deleteSpy).toHaveBeenCalledWith(11));
  });
});

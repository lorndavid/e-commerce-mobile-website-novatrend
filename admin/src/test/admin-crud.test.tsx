import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useAdminAuthStore } from '../stores/admin-auth-store';
import { useAdminUiStore } from '../stores/admin-ui-store';
import { AdminLayout } from '../app/layouts/AdminLayout';
import { BannersManagementPage } from '../features/banners/BannersManagementPage';
import { PaymentsManagementPage } from '../features/payments/PaymentsManagementPage';
import { CustomersManagementPage } from '../features/customers/CustomersManagementPage';
import { ProductsManagementPage } from '../features/products/ProductsManagementPage';
import { bannerApi } from '../services/banner-api';
import { cmsApi } from '../services/cms-api';
import { paymentApi } from '../services/payment-api';
import { customerApi } from '../services/customer-api';
import { productApi } from '../services/product-api';
import { categoryApi } from '../services/category-api';
import { brandApi } from '../services/brand-api';
import { dashboardApi } from '../services/dashboard-api';
import { inventoryApi } from '../services/inventory-api';
import { orderApi } from '../services/order-api';
import type { StaffUser } from '../types/admin';

vi.mock('../services/banner-api', () => ({
  bannerApi: {
    getBanners: vi.fn(),
    createBanner: vi.fn(),
    updateBanner: vi.fn(),
    deleteBanner: vi.fn(),
    getCmsSettings: vi.fn(),
    updateCmsSettings: vi.fn(),
  },
}));

vi.mock('../services/cms-api', () => ({
  cmsApi: {
    getPages: vi.fn(),
    createPage: vi.fn(),
    updatePage: vi.fn(),
    deletePage: vi.fn(),
    getMedia: vi.fn(),
    uploadMedia: vi.fn(),
    updateMedia: vi.fn(),
    deleteMedia: vi.fn(),
  },
}));

vi.mock('../services/payment-api', () => ({
  paymentApi: {
    getPayments: vi.fn(),
    verifyPayment: vi.fn(),
    syncPayWay: vi.fn(),
    getPayWayDetail: vi.fn(),
    closePayWay: vi.fn(),
    refundPayWay: vi.fn(),
    getPayWayGatewayList: vi.fn(),
  },
}));

vi.mock('../services/customer-api', () => ({
  customerApi: {
    getCustomers: vi.fn(),
    getCustomerDetail: vi.fn(),
    createCustomer: vi.fn(),
    updateCustomer: vi.fn(),
    updateCustomerStatus: vi.fn(),
    deleteCustomer: vi.fn(),
  },
}));

vi.mock('../services/product-api', () => ({
  productApi: {
    getProducts: vi.fn(),
    createProduct: vi.fn(),
    updateProduct: vi.fn(),
    deleteProduct: vi.fn(),
  },
}));

vi.mock('../services/category-api', () => ({
  categoryApi: {
    getCategories: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    deleteCategory: vi.fn(),
  },
}));

vi.mock('../services/brand-api', () => ({
  brandApi: {
    getBrands: vi.fn(),
    createBrand: vi.fn(),
    updateBrand: vi.fn(),
    deleteBrand: vi.fn(),
  },
}));

vi.mock('../services/dashboard-api', () => ({
  dashboardApi: {
    getOverview: vi.fn(),
    getLiveSummary: vi.fn(),
  },
}));

vi.mock('../services/inventory-api', () => ({
  inventoryApi: {
    getOverview: vi.fn(),
    adjustStock: vi.fn(),
    getMovements: vi.fn(),
  },
}));

vi.mock('../services/order-api', () => ({
  ALLOWED_ORDER_TRANSITIONS: {},
  orderApi: {
    getOrders: vi.fn(),
    getOrderDetail: vi.fn(),
    updateOrderStatus: vi.fn(),
  },
}));

const superAdmin: StaffUser = {
  id: 1,
  name: 'Sokha Admin',
  email: 'admin@novatrend.com',
  phone: '+85512000001',
  user_type: 'staff',
  status: 'active',
  preferred_language: 'en',
  preferred_currency: 'USD',
  roles: ['super-admin'],
  permissions: [
    'dashboard.view',
    'products.view',
    'products.manage',
    'categories.manage',
    'brands.manage',
    'banners.manage',
    'orders.view',
    'orders.manage',
    'payments.view',
    'payments.verify',
    'customers.manage',
    'inventory.view',
  ],
};

function createClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
}

describe('NovaTrend Admin CRUD & Real-Time Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAdminAuthStore.setState({ user: superAdmin, accessToken: 'tok-123' });
    useAdminUiStore.setState({
      language: 'en',
      currency: 'USD',
      liveSyncEnabled: true,
      lastSyncedAt: null,
    });

    vi.mocked(dashboardApi.getLiveSummary).mockResolvedValue({
      pending_aba_payments: 2,
      pending_manual_payments: 1,
      pending_orders: 3,
      low_stock_variants_count: 1,
      near_expiry_batches_count: 0,
      unread_count: 7,
      latest_order_id: 99,
      latest_payment_id: 44,
      server_time: '2026-12-14T12:00:00Z',
    } as never);
    vi.mocked(dashboardApi.getOverview).mockResolvedValue({
      summary: {
        today_orders_count: 4,
        today_revenue_usd: '120.00',
        month_revenue_usd: '2400.00',
        pending_orders: 3,
        pending_payments: 3,
        pending_aba_payments_count: 2,
        total_customers: 50,
        active_products: 21,
        low_stock_variants_count: 1,
        near_expiry_batches_count: 0,
        expired_batches_count: 0,
      },
      recent_paid_payments: [],
      recent_orders: [],
      exchange_rate: '4100.0000',
    } as never);
    vi.mocked(inventoryApi.getOverview).mockResolvedValue({
      low_stock_variants: [],
      near_expiry_batches: [],
      expired_batches: [],
      stock_valuation: { total_cost_value: '0.00', total_retail_value: '0.00' },
    } as never);
  });

  it('supports Banner CMS Studio, Home Sections, Pages, and Media Library workflows', async () => {
    vi.mocked(bannerApi.getBanners).mockResolvedValue({
      banners: [
        {
          id: 1,
          title: 'Calm Botanical Glow',
          badge_text: 'AUTHENTIC K-BEAUTY',
          subtitle: 'Hero Editorial',
          highlight_text: 'Panthenol B5',
          image_path: '/images/hero.jpg',
          image_url: '/images/hero.jpg',
          link_url: '/shop?category=skincare',
          cta_label: 'Shop Collection',
          secondary_cta_label: 'Explore Brands',
          secondary_cta_url: '/brands',
          text_alignment: 'left',
          show_text_overlay: true,
          overlay_opacity: 45,
          position: 'home_hero',
          sort_order: 1,
          is_active: true,
          starts_at: null,
          ends_at: null,
        },
      ],
      meta: { current_page: 1, last_page: 1, total: 1 },
    });
    vi.mocked(bannerApi.createBanner).mockResolvedValue({
      id: 2,
      title: 'K-Beauty Barrier Week',
      badge_text: 'NEW LAUNCH',
      subtitle: 'Fresh Harvest',
      highlight_text: 'Centella 100%',
      image_path: '/images/kbeauty.jpg',
      image_url: '/images/kbeauty.jpg',
      link_url: '/shop',
      cta_label: 'Shop Serums',
      secondary_cta_label: null,
      secondary_cta_url: null,
      text_alignment: 'left',
      show_text_overlay: true,
      overlay_opacity: 45,
      position: 'home_hero',
      sort_order: 2,
      is_active: true,
      starts_at: null,
      ends_at: null,
    });
    vi.mocked(bannerApi.getCmsSettings).mockResolvedValue({
      announcement_text: 'Free Delivery in Phnom Penh over $50',
      announcement_text_km: '',
      closing_tag: 'DISCOVER THE FORMULATION',
      closing_headline: 'Pure efficacy for daily ritual.',
      home_sections: [
        { key: 'hero', label: 'Single-Image Hero Stage', visible: true, title: '', subtitle: '' },
        { key: 'best_sellers', label: 'Customer Favorites', visible: true, title: '', subtitle: '' },
      ],
    });
    vi.mocked(bannerApi.updateCmsSettings).mockResolvedValue({
      announcement_text: 'Botanical Weekend • Free Shipping over $35',
      announcement_text_km: '',
      closing_tag: 'DISCOVER THE FORMULATION',
      closing_headline: 'Pure efficacy for daily ritual.',
    });
    vi.mocked(cmsApi.getPages).mockResolvedValue({
      pages: [
        {
          id: 1,
          slug: 'about',
          eyebrow: 'OUR STANDARD',
          title: 'About NovaTrend',
          title_km: 'អំពី NovaTrend',
          meta_description: null,
          content: 'Clinical skincare in Phnom Penh.',
          content_km: null,
          locale: 'en',
          is_published: true,
        },
      ],
      meta: { current_page: 1, last_page: 1, total: 1 },
    });
    vi.mocked(cmsApi.updatePage).mockResolvedValue({
      id: 1,
      slug: 'about',
      eyebrow: 'OUR STANDARD',
      title: 'About NovaTrend Updated',
      title_km: 'អំពី NovaTrend',
      meta_description: null,
      content: 'Clinical skincare in Phnom Penh.',
      content_km: null,
      locale: 'en',
      is_published: true,
    });
    vi.mocked(cmsApi.getMedia).mockResolvedValue({
      assets: [
        {
          id: 10,
          filename: 'hero-serum.jpg',
          disk: 'public',
          path: 'banners/hero-serum.jpg',
          url: '/storage/banners/hero-serum.jpg',
          mime_type: 'image/jpeg',
          size_bytes: 204800,
          width: 2560,
          height: 1000,
          folder: 'banners',
          alt_text: 'Hero Serum',
        },
      ],
      meta: { current_page: 1, last_page: 1, total: 1 },
    });

    const qc = createClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <BannersManagementPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText('Calm Botanical Glow')).toBeInTheDocument();
    expect(screen.getAllByText(/2560 × 1000 px/).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Add Banner/i }));

    fireEvent.change(screen.getByLabelText(/Headline Title/i), {
      target: { value: 'K-Beauty Barrier Week' },
    });
    fireEvent.change(screen.getByLabelText(/Eyebrow Badge Text/i), {
      target: { value: 'NEW LAUNCH' },
    });
    fireEvent.change(screen.getByLabelText(/Image URL or Storage Path/i), {
      target: { value: 'https://cdn.example.com/kbeauty.jpg' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Banner/i }));

    await waitFor(() => {
      expect(bannerApi.createBanner).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'K-Beauty Barrier Week',
          badge_text: 'NEW LAUNCH',
          show_text_overlay: true,
          text_alignment: 'left',
          position: 'home_hero',
          is_active: true,
        })
      );
    });

    // Switch to Storefront Copy CMS & Home Sections tab
    fireEvent.click(screen.getByRole('button', { name: /Storefront Copy CMS/i }));
    const announcementInput = await screen.findByLabelText(/Announcement Bar Text \(English\)/i);
    fireEvent.change(announcementInput, {
      target: { value: 'Botanical Weekend • Free Shipping over $35' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save CMS Copy/i }));

    await waitFor(() => {
      expect(bannerApi.updateCmsSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          announcement_text: 'Botanical Weekend • Free Shipping over $35',
        })
      );
    });

    // Switch to Pages & Policies tab
    fireEvent.click(screen.getByRole('button', { name: /Pages & Policies/i }));
    expect(await screen.findByText('About NovaTrend')).toBeInTheDocument();
    const pageTitleInput = await screen.findByLabelText(/Page Headline \(English\)/i);
    fireEvent.change(pageTitleInput, { target: { value: 'About NovaTrend Updated' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Page/i }));
    await waitFor(() => {
      expect(cmsApi.updatePage).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ title: 'About NovaTrend Updated' })
      );
    });

    // Switch to Media Library tab
    fireEvent.click(screen.getByRole('button', { name: /Media Library/i }));
    expect(await screen.findByText('hero-serum.jpg')).toBeInTheDocument();
    expect(screen.getByText('2560×1000')).toBeInTheDocument();
  });

  it('supports ABA Detail inspect, Close ABA Tx, and RSA Refund in PaymentsManagementPage', async () => {
    vi.mocked(paymentApi.getPayments).mockResolvedValue({
      payments: [
        {
          id: 51,
          order_id: 201,
          payment_method: 'aba_payway',
          provider: 'aba_payway',
          amount: '24.50',
          currency: 'USD',
          status: 'pending',
          provider_reference: 'NT261214PENDING',
          notes: null,
          paid_at: null,
          verified_at: null,
          order: {
            id: 201,
            order_number: 'NT-20261214-PEND51',
            customer_name: 'Sophea Lin',
            order_status: 'pending',
            grand_total: '24.50',
          },
        },
        {
          id: 52,
          order_id: 202,
          payment_method: 'aba_payway',
          provider: 'aba_payway',
          amount: '38.00',
          currency: 'USD',
          status: 'paid',
          provider_reference: 'NT261214PAID52',
          notes: null,
          paid_at: '2026-12-14T10:00:00Z',
          verified_at: '2026-12-14T10:00:05Z',
          payment_instructions: { apv: 'APV-9090' },
          order: {
            id: 202,
            order_number: 'NT-20261214-PAID52',
            customer_name: 'Ratanak Keo',
            order_status: 'confirmed',
            grand_total: '38.00',
          },
        },
      ],
      meta: { current_page: 1, last_page: 1, total: 2 },
    });
    vi.mocked(paymentApi.getPayWayDetail).mockResolvedValue({
      payment: {
        id: 51,
        order_id: 201,
        payment_method: 'aba_payway',
        provider: 'aba_payway',
        amount: '24.50',
        currency: 'USD',
        status: 'paid',
        provider_reference: 'NT261214PENDING',
      } as never,
      detail: {
        tran_id: 'NT261214PENDING',
        payment_status: 'APPROVED',
        apv: 'APV-9090',
        total_amount: '38.00',
        refund_amount: '0.00',
        transaction_operations: [
          {
            transaction_type: 'PURCHASE',
            status: 'COMPLETED',
            amount: '38.00',
            bank_ref: 'ABA-OP-1',
            created_date: '2026-12-14 10:00:00',
          },
        ],
      } as never,
    });
    vi.mocked(paymentApi.closePayWay).mockResolvedValue({
      payment: {
        id: 51,
        order_id: 201,
        payment_method: 'aba_payway',
        provider: 'aba_payway',
        amount: '24.50',
        currency: 'USD',
        status: 'failed',
        provider_reference: 'NT261214PENDING',
      } as never,
      message: 'ABA transaction closed',
    } as never);
    vi.mocked(paymentApi.refundPayWay).mockResolvedValue({
      payment: {
        id: 52,
        order_id: 202,
        payment_method: 'aba_payway',
        provider: 'aba_payway',
        amount: '38.00',
        currency: 'USD',
        status: 'refunded',
        provider_reference: 'NT261214PAID52',
      } as never,
      refund_amount: '38.00',
      message: 'Refunded',
    } as never);

    const qc = createClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <PaymentsManagementPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect((await screen.findAllByText('NT-20261214-PAID52')).length).toBeGreaterThan(0);

    const detailButtons = screen.getAllByRole('button', { name: /^Detail$/i });
    fireEvent.click(detailButtons[0]);

    await waitFor(() => {
      expect(paymentApi.getPayWayDetail).toHaveBeenCalledWith(51);
    });
    expect(await screen.findByText(/Gateway Operations Ledger/i)).toBeInTheDocument();
    expect(screen.getByText(/PURCHASE · COMPLETED/i)).toBeInTheDocument();

    // Open Review on the pending payment and trigger Close ABA Tx
    const reviewButtons = screen.getAllByRole('button', { name: /^Review$/i });
    fireEvent.click(reviewButtons[0]);
    fireEvent.click(await screen.findByRole('button', { name: /Close ABA Tx/i }));
    const confirmCloseBtns = await screen.findAllByRole('button', { name: /^Close ABA Tx$/i });
    fireEvent.click(confirmCloseBtns[confirmCloseBtns.length - 1]);

    await waitFor(() => {
      expect(paymentApi.closePayWay).toHaveBeenCalledWith(51);
    });

    // Open Review on the paid payment and trigger Issue ABA Refund
    const refreshedReviewButtons = screen.getAllByRole('button', { name: /^Review$/i });
    fireEvent.click(refreshedReviewButtons[1]);
    fireEvent.click(await screen.findByRole('button', { name: /Issue ABA Refund/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Submit ABA Refund/i }));

    await waitFor(() => {
      expect(paymentApi.refundPayWay).toHaveBeenCalledWith(52, {
        amount: '38.00',
        reason: undefined,
      });
    });
  });

  it('supports Customer Create & Delete CRUD in CustomersManagementPage', async () => {
    vi.mocked(customerApi.getCustomers).mockResolvedValue({
      customers: [
        {
          id: 71,
          name: 'Dara Sok',
          email: 'dara@novatrend.kh',
          phone: '+85512998877',
          user_type: 'customer',
          status: 'active',
          preferred_language: 'en',
          preferred_currency: 'USD',
          roles: [],
          permissions: [],
        },
      ],
      meta: { current_page: 1, last_page: 1, total: 1 },
    });
    vi.mocked(customerApi.createCustomer).mockResolvedValue({
      id: 72,
      name: 'Nary Chan',
      email: 'nary@novatrend.kh',
      phone: '+85515998877',
      user_type: 'customer',
      status: 'active',
      preferred_language: 'km',
      preferred_currency: 'USD',
      roles: [],
      permissions: [],
    });
    vi.mocked(customerApi.deleteCustomer).mockResolvedValue(undefined);
    vi.mocked(orderApi.getOrders).mockResolvedValue({
      orders: [],
      meta: { current_page: 1, last_page: 1, total: 0 },
    });

    const qc = createClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <CustomersManagementPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect((await screen.findAllByText('Dara Sok')).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Add Customer/i }));
    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Nary Chan' } });
    fireEvent.change(screen.getByLabelText(/^Email$/i), { target: { value: 'nary@novatrend.kh' } });
    fireEvent.change(screen.getByLabelText(/^Password/i), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Customer/i }));

    await waitFor(() => {
      expect(customerApi.createCustomer).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Nary Chan',
          email: 'nary@novatrend.kh',
        })
      );
    });

    const deleteBtns = screen.getAllByRole('button', { name: 'Delete Dara Sok' });
    fireEvent.click(deleteBtns[0]);
    fireEvent.click(await screen.findByRole('button', { name: /^Delete Customer$/i }));

    await waitFor(() => {
      expect(customerApi.deleteCustomer).toHaveBeenCalledWith(71);
    });
  });

  it('toggles structured skin chips and sends sync_variants in ProductsManagementPage', async () => {
    vi.mocked(productApi.getProducts).mockResolvedValue({
      products: [],
      meta: { current_page: 1, last_page: 1, total: 0 },
    });
    vi.mocked(categoryApi.getCategories).mockResolvedValue({
      categories: [
        {
          id: 1,
          parent_id: null,
          name: 'Skincare',
          slug: 'skincare',
          description: null,
          image: null,
          sort_order: 1,
          status: 'active',
          children: [
            {
              id: 2,
              parent_id: 1,
              name: 'Serums & Essences',
              slug: 'serums-essences',
              description: null,
              image: null,
              sort_order: 1,
              status: 'active',
            },
          ],
        },
      ],
      meta: { current_page: 1, last_page: 1, total: 2 },
    });
    vi.mocked(brandApi.getBrands).mockResolvedValue({
      brands: [
        {
          id: 3,
          name: 'COSRX',
          slug: 'cosrx',
          country: 'South Korea',
          logo: null,
          description: null,
          official_website: null,
          status: 'active',
        },
      ],
      meta: { current_page: 1, last_page: 1, total: 1 },
    });
    vi.mocked(productApi.createProduct).mockResolvedValue({
      id: 99,
      name: 'Niacinamide 10% Serum',
      slug: 'niacinamide-10-serum',
      sku: 'COS-NIA-01',
      short_description: null,
      description: null,
      manufacturer: null,
      country_of_origin: 'South Korea',
      status: 'active',
      is_featured: true,
      variants: [],
    });

    const qc = createClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <ProductsManagementPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    fireEvent.click(await screen.findByRole('button', { name: /Add Product/i }));
    fireEvent.change(screen.getByLabelText(/Product Name/i), {
      target: { value: 'Niacinamide 10% Serum' },
    });
    fireEvent.change(screen.getByLabelText(/Master SKU/i), {
      target: { value: 'COS-NIA-01' },
    });

    // Switch to Formulation tab & select oily skin chip
    fireEvent.click(screen.getByRole('button', { name: /Skin Types & Formulation/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'oily' }));

    fireEvent.click(screen.getByRole('button', { name: /Save Product$/i }));

    await waitFor(() => {
      expect(productApi.createProduct).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Niacinamide 10% Serum',
          sku: 'COS-NIA-01',
          sync_variants: false,
          details: expect.objectContaining({
            skin_types: expect.arrayContaining(['oily']),
          }),
        })
      );
    });
  });

  it('toggles Live/Paused sync and triggers Sync now in AdminLayout topbar', async () => {
    const qc = createClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/admin/banners']}>
          <Routes>
            <Route element={<AdminLayout />}>
              <Route path="/admin/banners" element={<div>Banners Child</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText('Banners Child')).toBeInTheDocument();
    expect(screen.getAllByText('Banners & Hero').length).toBeGreaterThan(0);

    const toggleBtn = screen.getByTitle('Pause 4s auto-sync');
    fireEvent.click(toggleBtn);
    expect(useAdminUiStore.getState().liveSyncEnabled).toBe(false);
    expect(await screen.findByText('Paused')).toBeInTheDocument();

    const syncNowBtn = screen.getByRole('button', { name: /Sync now/i });
    fireEvent.click(syncNowBtn);
    await waitFor(() => {
      expect(useAdminUiStore.getState().lastSyncedAt).not.toBeNull();
    });
  });
});

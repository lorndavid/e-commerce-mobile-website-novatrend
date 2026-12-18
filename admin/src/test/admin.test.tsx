import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { formatAdminMoney } from '../utils/currency';
import { daysUntilExpiry } from '../utils/date';
import { cleanCatalogLabel } from '../utils/catalog';
import { isAuthorizedStaffUser } from '../services/auth-api';
import { ALLOWED_ORDER_TRANSITIONS } from '../services/order-api';
import { dashboardApi } from '../services/dashboard-api';
import { paymentApi } from '../services/payment-api';
import { useAdminAuthStore } from '../stores/admin-auth-store';
import { useAdminUiStore } from '../stores/admin-ui-store';
import { AdminLayout, RequirePermission } from '../app/layouts/AdminLayout';
import { AdminLoginPage } from '../features/authentication/AdminLoginPage';
import { DashboardOverviewPage } from '../features/dashboard/DashboardOverviewPage';
import { PaymentsManagementPage } from '../features/payments/PaymentsManagementPage';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ErrorState, EmptyState } from '../components/feedback/FeedbackComponents';
import type { StaffUser } from '../types/admin';

const orderStaffUser: StaffUser = {
  id: 3,
  name: 'Order Staff Member',
  email: 'orders@novatrend.local',
  phone: '+85512000003',
  user_type: 'staff',
  status: 'active',
  preferred_language: 'en',
  preferred_currency: 'USD',
  roles: ['order-staff'],
  permissions: [
    'dashboard.view',
    'orders.view',
    'orders.manage',
    'payments.view',
    'payments.verify',
    'shipments.manage',
    'customers.view',
  ],
};

const customerOnlyUser: StaffUser = {
  id: 99,
  name: 'Retail Customer',
  email: 'customer@novatrend.local',
  phone: '+85512888999',
  user_type: 'customer',
  status: 'active',
  preferred_language: 'en',
  preferred_currency: 'USD',
  roles: ['customer'],
  permissions: [],
};

function renderWithAdminProviders(ui: React.ReactNode, initialEntries = ['/admin/dashboard']) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('NovaTrend Admin Console Verification Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(dashboardApi, 'getOverview').mockResolvedValue({
      summary: {
        total_revenue_usd: '0.00',
        total_revenue_formatted: {
          usd: '0.00',
          khr: '0',
          formatted_usd: '$0.00',
          formatted_khr: '0 ៛',
          exchange_rate: '4100.0000',
        },
        total_orders: 0,
        pending_orders: 0,
        pending_aba_payments_count: 0,
        paid_aba_orders_count: 0,
        total_customers: 0,
        active_products: 0,
        low_stock_variants_count: 0,
        near_expiry_batches_count: 0,
      },
      recent_orders: [],
      pending_aba_payments: [],
      recent_paid_payments: [],
      recent_activity_logs: [],
    });
    useAdminAuthStore.setState({ user: null, accessToken: null });
    useAdminUiStore.setState({
      sidebarCollapsed: false,
      language: 'en',
      currency: 'USD',
      exchangeRate: '4100.0000',
    });
  });

  it('blocks customer-only accounts from admin access while permitting staff accounts', () => {
    expect(isAuthorizedStaffUser(customerOnlyUser)).toBe(false);
    expect(isAuthorizedStaffUser(orderStaffUser)).toBe(true);
  });

  it('redirects unauthenticated or customer users to /admin/login', () => {
    useAdminAuthStore.setState({ user: customerOnlyUser, accessToken: 'cust-token' });

    renderWithAdminProviders(
      <Routes>
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route path="dashboard" element={<div>Secret Dashboard</div>} />
        </Route>
      </Routes>,
      ['/admin/dashboard']
    );

    expect(screen.getByText('Staff Sign In')).toBeInTheDocument();
    expect(screen.queryByText('Secret Dashboard')).not.toBeInTheDocument();
  });

  it('filters sidebar navigation items based on authenticated staff permissions', () => {
    useAdminAuthStore.setState({ user: orderStaffUser, accessToken: 'staff-token' });

    renderWithAdminProviders(
      <Routes>
        <Route path="/admin" element={<AdminLayout />}>
          <Route path="dashboard" element={<div>Dashboard Content</div>} />
        </Route>
      </Routes>,
      ['/admin/dashboard']
    );

    // Order Staff has orders.view, payments.verify, shipments.manage
    expect(screen.getByText('Orders')).toBeInTheDocument();
    expect(screen.getByText('Payments')).toBeInTheDocument();
    expect(screen.getByText('Delivery & Shipments')).toBeInTheDocument();

    // Order Staff does NOT have suppliers.manage, staff.manage, or settings.manage
    expect(screen.queryByText('Suppliers')).not.toBeInTheDocument();
    expect(screen.queryByText('Staff & Roles')).not.toBeInTheDocument();
    expect(screen.queryByText('Settings')).not.toBeInTheDocument();
  });

  it('enforces RequirePermission guard and renders 403 restriction message for unauthorized modules', () => {
    useAdminAuthStore.setState({ user: orderStaffUser, accessToken: 'staff-token' });

    renderWithAdminProviders(
      <RequirePermission permissions={['staff.manage']}>
        <div>Super Admin Staff Panel</div>
      </RequirePermission>
    );

    expect(screen.getByText(/Access Restricted \(HTTP 403\)/i)).toBeInTheDocument();
    expect(screen.queryByText('Super Admin Staff Panel')).not.toBeInTheDocument();
  });

  it('supports switching admin interface between English and Khmer and USD/KHR', () => {
    useAdminAuthStore.setState({ user: orderStaffUser, accessToken: 'staff-token' });

    renderWithAdminProviders(
      <Routes>
        <Route path="/admin" element={<AdminLayout />}>
          <Route path="dashboard" element={<div>Operational Body</div>} />
        </Route>
      </Routes>,
      ['/admin/dashboard']
    );

    act(() => {
      useAdminUiStore.getState().setLanguage('km');
    });
    expect(screen.getByText('ការកម្មង់ទិញ')).toBeInTheDocument();

    expect(formatAdminMoney('29.90', 'USD', '4100.0000')).toBe('$29.90');
    expect(formatAdminMoney('29.90', 'KHR', '4100.0000')).toBe('122,590 ៛');
  });

  it('validates allowed order status transitions and batch expiry calculations', () => {
    expect(ALLOWED_ORDER_TRANSITIONS.pending).toEqual(['confirmed', 'cancelled']);
    expect(ALLOWED_ORDER_TRANSITIONS.cancelled).toEqual([]);

    const future30 = new Date();
    future30.setDate(future30.getDate() + 30);
    expect(daysUntilExpiry(future30.toISOString())).toBe(30);
  });

  it('renders semantic StatusBadge, EmptyState, and ErrorState with retry action', () => {
    let retried = false;
    renderWithAdminProviders(
      <div>
        <StatusBadge status="near_expiry" label="45d left" />
        <EmptyState title="No batches" description="Confirm a receipt" />
        <ErrorState
          message="Failed to fetch batches"
          onRetry={() => {
            retried = true;
          }}
        />
      </div>
    );

    expect(screen.getByText('45d left')).toBeInTheDocument();
    expect(screen.getByText('No batches')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(retried).toBe(true);
  });

  it('renders ABA PayWay KHQR payments and triggers live Sync ABA verification from Admin Payments', async () => {
    vi.restoreAllMocks();
    useAdminAuthStore.setState({ user: orderStaffUser, accessToken: 'staff-token' });

    vi.spyOn(paymentApi, 'getPayments').mockResolvedValue({
      payments: [
        {
          id: 77,
          order_id: 12,
          payment_method: 'aba_payway',
          provider: 'aba_payway',
          amount: '55.00',
          currency: 'USD',
          status: 'pending',
          provider_reference: 'NT261130150000KHQR',
          paid_at: null,
          verified_at: null,
          order: {
            id: 12,
            order_number: 'NT-20261130-E2E77',
            customer_name: 'Sophea Chan',
            grand_total: '55.00',
            order_status: 'pending',
          },
          transactions: [],
        },
      ],
      meta: { current_page: 1, last_page: 1, total: 1 },
    });

    const syncSpy = vi.spyOn(paymentApi, 'syncPayWay').mockResolvedValue({
      verification: {
        order_number: 'NT-20261130-E2E77',
        tran_id: 'NT261130150000KHQR',
        state: 'approved',
        payment_status: 'paid',
        apv: 'APV-889900',
        amount: '55.00',
        currency: 'USD',
        message: 'Payment approved and verified with ABA PayWay.',
      },
      payment: {
        id: 77,
        order_id: 12,
        payment_method: 'aba_payway',
        provider: 'aba_payway',
        amount: '55.00',
        currency: 'USD',
        status: 'paid',
        provider_reference: 'NT261130150000KHQR',
        payment_instructions: { apv: 'APV-889900' },
        paid_at: '2026-11-30T15:05:00Z',
        verified_at: '2026-11-30T15:05:00Z',
        order: {
          id: 12,
          order_number: 'NT-20261130-E2E77',
          customer_name: 'Sophea Chan',
          grand_total: '55.00',
          order_status: 'pending',
        },
        transactions: [],
      },
    });

    renderWithAdminProviders(<PaymentsManagementPage />, ['/admin/payments']);

    const matches = await screen.findAllByText('NT-20261130-E2E77');
    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Live ABA PayWay Sync (4s)')).toBeInTheDocument();

    const syncButtons = screen.getAllByRole('button', { name: /Sync ABA/i });
    fireEvent.click(syncButtons[0]);

    await waitFor(() => expect(syncSpy).toHaveBeenCalledWith(77));
  });

  it('displays live ABA PayWay Monitor on DashboardOverviewPage and supports 1-click Sync ABA', async () => {
    useAdminAuthStore.setState({ user: orderStaffUser, accessToken: 'tok-live-dash' });

    vi.spyOn(dashboardApi, 'getOverview').mockResolvedValue({
      summary: {
        total_revenue_usd: '55.00',
        total_revenue_formatted: {
          usd: '55.00',
          khr: '225500',
          formatted_usd: '$55.00',
          formatted_khr: '225,500 ៛',
          exchange_rate: '4100.0000',
        },
        total_orders: 2,
        pending_orders: 1,
        pending_aba_payments_count: 1,
        paid_aba_orders_count: 1,
        total_customers: 2,
        active_products: 5,
        low_stock_variants_count: 0,
        near_expiry_batches_count: 0,
      },
      recent_orders: [],
      pending_aba_payments: [
        {
          id: 88,
          order_id: 21,
          order_number: 'NT-20261204-LIVE88',
          customer_name: 'Bopha Keo',
          amount: '24.50',
          currency: 'USD',
          status: 'pending',
          provider_reference: 'NT261204LIVE88',
          created_at: '2026-12-04T08:30:00Z',
        },
      ],
      recent_paid_payments: [
        {
          id: 87,
          order_id: 20,
          order_number: 'NT-20261204-PAID87',
          customer_name: 'Sophea Chan',
          payment_method: 'aba_payway',
          amount: '55.00',
          currency: 'USD',
          provider_reference: 'NT261204PAID87',
          apv: 'APV-445566',
          paid_at: '2026-12-04T08:15:00Z',
        },
      ],
      recent_activity_logs: [],
    });

    const dashSyncSpy = vi.spyOn(paymentApi, 'syncPayWay').mockResolvedValue({
      verification: {
        order_number: 'NT-20261204-LIVE88',
        tran_id: 'NT261204LIVE88',
        state: 'approved',
        payment_status: 'paid',
        apv: 'APV-991122',
        amount: '24.50',
        currency: 'USD',
        message: 'Payment approved and verified with ABA PayWay.',
      },
      payment: {
        id: 88,
        order_id: 21,
        payment_method: 'aba_payway',
        provider: 'aba_payway',
        amount: '24.50',
        currency: 'USD',
        status: 'paid',
        provider_reference: 'NT261204LIVE88',
        paid_at: '2026-12-04T08:31:00Z',
        verified_at: '2026-12-04T08:31:00Z',
      },
    });

    renderWithAdminProviders(<DashboardOverviewPage />, ['/admin/dashboard']);

    expect(await screen.findByText('Real-Time ABA PayWay Monitor')).toBeInTheDocument();
    expect(screen.getByText('Live Sync (4s)')).toBeInTheDocument();
    expect(screen.getByText('NT-20261204-LIVE88')).toBeInTheDocument();
    expect(screen.getByText(/APV APV-445566/)).toBeInTheDocument();

    const syncButtons = screen.getAllByRole('button', { name: /Sync ABA/i });
    fireEvent.click(syncButtons[0]);

    await waitFor(() => expect(dashSyncSpy).toHaveBeenCalledWith(88));
  });

  it('strips all Dev Seed, Dev Sample, and DEVELOPMENT SEED DATA markers cleanly', () => {
    expect(cleanCatalogLabel('Nu Zero Cushion SPF24 PA++ [Dev Seed]')).toBe(
      'Nu Zero Cushion SPF24 PA++'
    );
    expect(cleanCatalogLabel('COSRX (Dev Sample)')).toBe('COSRX');
    expect(cleanCatalogLabel('[DEV SEED] Korean dermatological skincare brand.')).toBe(
      'Korean dermatological skincare brand.'
    );
    expect(cleanCatalogLabel('[DEVELOPMENT SEED DATA] Deep barrier cream.')).toBe(
      'Deep barrier cream.'
    );
    expect(cleanCatalogLabel('NovaTrend Super Admin (Dev)')).toBe('NovaTrend Super Admin');
    expect(cleanCatalogLabel('NovaTrend Beauty Cambodia (Dev Seed)')).toBe(
      'NovaTrend Beauty Cambodia'
    );
  });
});

import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { formatAdminMoney } from '../utils/currency';
import { daysUntilExpiry } from '../utils/date';
import { isAuthorizedStaffUser } from '../services/auth-api';
import { ALLOWED_ORDER_TRANSITIONS } from '../services/order-api';
import { useAdminAuthStore } from '../stores/admin-auth-store';
import { useAdminUiStore } from '../stores/admin-ui-store';
import { AdminLayout, RequirePermission } from '../app/layouts/AdminLayout';
import { AdminLoginPage } from '../features/authentication/AdminLoginPage';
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
});

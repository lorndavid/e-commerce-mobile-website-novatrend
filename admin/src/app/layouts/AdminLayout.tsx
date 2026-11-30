import { useState, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Layers,
  Award,
  ShoppingCart,
  CreditCard,
  Users,
  Boxes,
  CalendarClock,
  ArrowLeftRight,
  Factory,
  FileSpreadsheet,
  Truck,
  TicketPercent,
  BarChart3,
  PieChart,
  TrendingUp,
  UserCog,
  Settings,
  ScrollText,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  LogOut,
  X,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { usePermissions } from '../../hooks/usePermissions';
import { useAdminTranslation } from '../../hooks/useAdminTranslation';
import { useAdminCurrency } from '../../hooks/useAdminCurrency';
import { useAdminUiStore } from '../../stores/admin-ui-store';
import { useAdminAuthStore } from '../../stores/admin-auth-store';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import { authApi, isAuthorizedStaffUser } from '../../services/auth-api';
import { ToastContainer } from '../../components/feedback/FeedbackComponents';

interface NavItemConfig {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  permissions?: string[];
  end?: boolean;
}

interface NavGroupConfig {
  groupTitle: string;
  items: NavItemConfig[];
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[#E5E8E3] pb-5 sm:flex-row sm:items-center">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[#171A17] sm:text-2xl">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-xs text-[#666E67]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function RequirePermission({
  permissions,
  children,
}: {
  permissions?: string[];
  children: ReactNode;
}) {
  const { hasAnyPermission } = usePermissions();

  if (!hasAnyPermission(permissions)) {
    return (
      <div className="border border-red-200 bg-white p-8 text-center">
        <h2 className="text-base font-semibold text-[#171A17]">
          Access Restricted (HTTP 403)
        </h2>
        <p className="mt-1.5 text-xs text-[#666E67]">
          Your staff role does not include permission to access this module. Contact a Super Administrator if you require access.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}

export function AdminLayout() {
  const { t, language, setLanguage } = useAdminTranslation();
  const { currency, setCurrency } = useAdminCurrency();
  const { user, hasAnyPermission } = usePermissions();
  const sidebarCollapsed = useAdminUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useAdminUiStore((s) => s.toggleSidebar);
  const clearSession = useAdminAuthStore((s) => s.clearSession);
  const pushToast = useAdminToastStore((s) => s.pushToast);

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  if (!user || !isAuthorizedStaffUser(user)) {
    return <Navigate to="/admin/login" replace />;
  }

  const navGroups: NavGroupConfig[] = [
    {
      groupTitle: t.navGroups.overview,
      items: [
        {
          label: t.nav.dashboard,
          to: '/admin/dashboard',
          icon: LayoutDashboard,
          permissions: ['dashboard.view'],
        },
      ],
    },
    {
      groupTitle: t.navGroups.catalog,
      items: [
        {
          label: t.nav.products,
          to: '/admin/products',
          icon: Package,
          permissions: ['products.view', 'products.manage'],
        },
        {
          label: t.nav.categories,
          to: '/admin/categories',
          icon: Layers,
          permissions: ['categories.manage'],
        },
        {
          label: t.nav.brands,
          to: '/admin/brands',
          icon: Award,
          permissions: ['brands.manage'],
        },
      ],
    },
    {
      groupTitle: t.navGroups.sales,
      items: [
        {
          label: t.nav.orders,
          to: '/admin/orders',
          icon: ShoppingCart,
          permissions: ['orders.view', 'orders.manage'],
        },
        {
          label: t.nav.payments,
          to: '/admin/payments',
          icon: CreditCard,
          permissions: ['payments.view', 'payments.verify'],
        },
        {
          label: t.nav.customers,
          to: '/admin/customers',
          icon: Users,
          permissions: ['customers.view', 'customers.manage'],
        },
      ],
    },
    {
      groupTitle: t.navGroups.inventory,
      items: [
        {
          label: t.nav.inventoryOverview,
          to: '/admin/inventory',
          icon: Boxes,
          permissions: ['inventory.view', 'inventory.adjust'],
          end: true,
        },
        {
          label: t.nav.stockBatches,
          to: '/admin/inventory/batches',
          icon: CalendarClock,
          permissions: ['inventory.view', 'inventory.adjust'],
        },
        {
          label: t.nav.stockMovements,
          to: '/admin/inventory/movements',
          icon: ArrowLeftRight,
          permissions: ['inventory.view', 'inventory.adjust'],
        },
        {
          label: t.nav.suppliers,
          to: '/admin/suppliers',
          icon: Factory,
          permissions: ['suppliers.manage'],
        },
        {
          label: t.nav.purchaseReceipts,
          to: '/admin/purchases',
          icon: FileSpreadsheet,
          permissions: ['purchase_receipts.manage', 'purchase_receipts.confirm'],
        },
      ],
    },
    {
      groupTitle: t.navGroups.fulfillment,
      items: [
        {
          label: t.nav.delivery,
          to: '/admin/delivery',
          icon: Truck,
          permissions: ['shipments.manage', 'delivery_providers.manage'],
        },
      ],
    },
    {
      groupTitle: t.navGroups.marketing,
      items: [
        {
          label: t.nav.promotions,
          to: '/admin/promotions',
          icon: TicketPercent,
          permissions: ['coupons.manage'],
        },
      ],
    },
    {
      groupTitle: t.navGroups.analytics,
      items: [
        {
          label: t.nav.salesReports,
          to: '/admin/reports/sales',
          icon: TrendingUp,
          permissions: ['reports.view'],
        },
        {
          label: t.nav.inventoryReports,
          to: '/admin/reports/inventory',
          icon: PieChart,
          permissions: ['reports.view'],
        },
        {
          label: t.nav.productReports,
          to: '/admin/reports/products',
          icon: BarChart3,
          permissions: ['reports.view'],
        },
      ],
    },
    {
      groupTitle: t.navGroups.system,
      items: [
        {
          label: t.nav.staffRoles,
          to: '/admin/staff',
          icon: UserCog,
          permissions: ['staff.manage'],
        },
        {
          label: t.nav.settings,
          to: '/admin/settings',
          icon: Settings,
          permissions: ['settings.manage'],
        },
        {
          label: t.nav.activityLogs,
          to: '/admin/activity-logs',
          icon: ScrollText,
          permissions: ['settings.manage'],
        },
      ],
    },
  ];

  // Filter sidebar groups strictly to what the authenticated staff member is permitted to access
  const permittedGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => hasAnyPermission(item.permissions)),
    }))
    .filter((group) => group.items.length > 0);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore token error
    }
    clearSession();
    queryClient.clear();
    pushToast({ type: 'info', title: 'Signed out of Admin Console' });
    navigate('/admin/login');
  };

  const renderSidebarLinks = (collapsed: boolean, closeMobile?: () => void) => (
    <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {permittedGroups.map((group) => (
        <div key={group.groupTitle}>
          {!collapsed && (
            <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#929892]">
              {group.groupTitle}
            </p>
          )}
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={closeMobile}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-2.5 py-2 text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-[#164A36] text-white'
                        : 'text-[#171A17] hover:bg-[#F0F2EE] hover:text-[#164A36]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  const pathSegments = location.pathname
    .split('/')
    .filter(Boolean)
    .filter((s) => s !== 'admin');

  return (
    <div className="flex min-h-screen bg-[#F7F8F6] text-[#171A17]">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Admin Sidebar Navigation"
        className={`hidden shrink-0 flex-col border-r border-[#E5E8E3] bg-white transition-all duration-200 lg:flex ${
          sidebarCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="flex h-15 items-center justify-between border-b border-[#E5E8E3] px-4">
          {!sidebarCollapsed && (
            <Link to="/admin/dashboard" className="leading-none">
              <span className="block text-sm font-bold tracking-[0.14em] text-[#164A36]">
                {t.appTitle}
              </span>
              <span className="mt-0.5 block text-[9px] font-semibold tracking-[0.2em] text-[#666E67]">
                {t.appSubtitle}
              </span>
            </Link>
          )}
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="inline-flex h-8 w-8 items-center justify-center text-[#666E67] hover:text-[#171A17]"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {renderSidebarLinks(sidebarCollapsed)}

        {/* Staff Profile Footer */}
        <div className="border-t border-[#E5E8E3] p-3">
          {!sidebarCollapsed && (
            <div className="mb-2 px-2">
              <p className="truncate text-xs font-semibold text-[#171A17]">{user.name}</p>
              <p className="truncate text-[11px] uppercase text-[#164A36]">
                {user.roles?.join(', ') || 'Staff'}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 px-2 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>{t.nav.signOut}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex bg-black/45 lg:hidden">
          <div className="flex h-full w-64 flex-col border-r border-[#E5E8E3] bg-white">
            <div className="flex h-15 items-center justify-between border-b border-[#E5E8E3] px-4">
              <span className="text-sm font-bold tracking-[0.14em] text-[#164A36]">
                {t.appTitle}
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-8 w-8 items-center justify-center text-[#666E67]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSidebarLinks(false, () => setMobileDrawerOpen(false))}
            <div className="border-t border-[#E5E8E3] p-4">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 text-xs font-semibold text-red-700"
              >
                <LogOut className="h-4 w-4" />
                <span>{t.nav.signOut}</span>
              </button>
            </div>
          </div>
          <div
            className="flex-1"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-15 items-center justify-between border-b border-[#E5E8E3] bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open mobile menu"
              className="inline-flex h-9 w-9 items-center justify-center text-[#171A17] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#666E67]">
              <Link to="/admin/dashboard" className="hover:text-[#164A36]">
                Admin
              </Link>
              {pathSegments.map((seg, idx) => (
                <span key={`${seg}-${idx}`} className="flex items-center gap-1.5">
                  <span>/</span>
                  <span className="font-medium capitalize text-[#171A17]">
                    {seg.replace(/-/g, ' ')}
                  </span>
                </span>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Language Toggle EN / KH */}
            <div
              role="group"
              aria-label="Admin language selector"
              className="flex border border-[#E5E8E3] text-[11px] font-semibold"
            >
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2 py-1 ${
                  language === 'en' ? 'bg-[#164A36] text-white' : 'bg-white text-[#666E67]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('km')}
                className={`px-2 py-1 ${
                  language === 'km' ? 'bg-[#164A36] text-white' : 'bg-white text-[#666E67]'
                }`}
              >
                ខ្មែរ
              </button>
            </div>

            {/* Currency Toggle USD / KHR */}
            <div
              role="group"
              aria-label="Admin currency selector"
              className="flex border border-[#E5E8E3] text-[11px] font-semibold"
            >
              <button
                type="button"
                onClick={() => setCurrency('USD')}
                className={`px-2 py-1 ${
                  currency === 'USD' ? 'bg-[#164A36] text-white' : 'bg-white text-[#666E67]'
                }`}
              >
                USD
              </button>
              <button
                type="button"
                onClick={() => setCurrency('KHR')}
                className={`px-2 py-1 ${
                  currency === 'KHR' ? 'bg-[#164A36] text-white' : 'bg-white text-[#666E67]'
                }`}
              >
                KHR
              </button>
            </div>

            <div className="hidden items-center gap-2 border-l border-[#E5E8E3] pl-3 text-xs sm:flex">
              <span className="font-semibold text-[#171A17]">{user.name}</span>
              <span className="bg-[#F0F2EE] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#164A36]">
                {user.roles?.[0] ?? 'staff'}
              </span>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}

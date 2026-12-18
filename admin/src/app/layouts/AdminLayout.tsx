import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
  Bot,
  ScrollText,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  LogOut,
  X,
  Bell,
  Search,
  ChevronDown,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Image as ImageIcon,
  RefreshCw,
  Pause,
  Play,
} from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { usePermissions } from '../../hooks/usePermissions';
import { useAdminTranslation } from '../../hooks/useAdminTranslation';
import { useAdminCurrency } from '../../hooks/useAdminCurrency';
import { useOverlayMotion, usePageEntrance } from '../../hooks/useAdminMotion';
import { useAdminUiStore } from '../../stores/admin-ui-store';
import { useAdminAuthStore } from '../../stores/admin-auth-store';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import { authApi, isAuthorizedStaffUser } from '../../services/auth-api';
import { dashboardApi } from '../../services/dashboard-api';
import { ToastContainer } from '../../components/feedback/FeedbackComponents';
import { cleanCatalogLabel } from '../../utils/catalog';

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
    <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[#E5E9E5] pb-5 sm:flex-row sm:items-center">
      <div>
        <h1 className="text-xl font-medium tracking-[-0.02em] text-[#111111] sm:text-2xl">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-xs text-[#606760]">{subtitle}</p>}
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
        <h2 className="text-base font-medium text-[#111111]">
          Access Restricted (HTTP 403)
        </h2>
        <p className="mt-1.5 text-xs text-[#606760]">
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
  const liveSyncEnabled = useAdminUiStore((s) => s.liveSyncEnabled);
  const toggleLiveSync = useAdminUiStore((s) => s.toggleLiveSync);
  const lastSyncedAt = useAdminUiStore((s) => s.lastSyncedAt);
  const clearSession = useAdminAuthStore((s) => s.clearSession);
  const pushToast = useAdminToastStore((s) => s.pushToast);

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [manualSyncing, setManualSyncing] = useState(false);

  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  const mainContentRef = useRef<HTMLDivElement>(null);
  const headerMenusRef = useRef<HTMLDivElement>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const isStaffSession = Boolean(user && isAuthorizedStaffUser(user));
  const canViewDashboard = Boolean(isStaffSession && hasAnyPermission(['dashboard.view']));

  const { data: liveSummary } = useQuery({
    queryKey: ['admin-live-summary'],
    queryFn: () => dashboardApi.getLiveSummary(),
    enabled: isStaffSession,
    staleTime: 2_500,
    refetchInterval: liveSyncEnabled ? 4_000 : false,
  });

  const { data: liveDashboard } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => dashboardApi.getOverview(),
    enabled: canViewDashboard,
    staleTime: 2_500,
    refetchInterval: liveSyncEnabled ? 4_000 : false,
  });

  const seenPaidPaymentIdsRef = useRef<Set<number> | null>(null);
  const seenOrderIdsRef = useRef<Set<number> | null>(null);

  // Real-time storefront order arrival detector for Admin staff
  useEffect(() => {
    const recentOrders = liveDashboard?.recent_orders;
    if (!recentOrders) return;

    if (seenOrderIdsRef.current === null) {
      seenOrderIdsRef.current = new Set(recentOrders.map((o) => o.id));
      return;
    }

    let newOrderDetected = false;
    for (const ord of recentOrders) {
      if (!seenOrderIdsRef.current.has(ord.id)) {
        seenOrderIdsRef.current.add(ord.id);
        newOrderDetected = true;
        const methodLabel =
          ord.payment_method === 'aba_payway'
            ? 'ABA PayWay'
            : (ord.payment_method ?? 'cod').toUpperCase();
        pushToast({
          type: 'info',
          title: `New Order ${ord.order_number}`,
          description: `${ord.customer_name} • $${ord.grand_total} ${ord.currency} via ${methodLabel}`,
        });
      }
    }

    if (newOrderDetected) {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-order-detail'] });
      queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      queryClient.invalidateQueries({ queryKey: ['admin-sales-report'] });
      queryClient.invalidateQueries({ queryKey: ['admin-report-sales'] });
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin-live-summary'] });
    }
  }, [liveDashboard?.recent_orders, pushToast, queryClient]);

  // Real-time ABA PayWay & online payment arrival detector for Admin staff
  useEffect(() => {
    const recentPaid = liveDashboard?.recent_paid_payments;
    if (!recentPaid) return;

    if (seenPaidPaymentIdsRef.current === null) {
      seenPaidPaymentIdsRef.current = new Set(recentPaid.map((p) => p.id));
      return;
    }

    let newlyPaidDetected = false;
    for (const paid of recentPaid) {
      if (!seenPaidPaymentIdsRef.current.has(paid.id)) {
        seenPaidPaymentIdsRef.current.add(paid.id);
        newlyPaidDetected = true;
        const methodLabel =
          paid.payment_method === 'aba_payway'
            ? 'ABA PayWay'
            : paid.payment_method.toUpperCase();
        pushToast({
          type: 'success',
          title: `${methodLabel} Payment Received!`,
          description: `Order ${paid.order_number ?? `#${paid.order_id}`} • $${paid.amount} ${paid.currency}${
            paid.apv ? ` (APV: ${paid.apv})` : ''
          }`,
        });
      }
    }

    if (newlyPaidDetected) {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-order-detail'] });
      queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      queryClient.invalidateQueries({ queryKey: ['admin-sales-report'] });
      queryClient.invalidateQueries({ queryKey: ['admin-report-sales'] });
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin-live-summary'] });
    }
  }, [liveDashboard?.recent_paid_payments, pushToast, queryClient]);

  usePageEntrance(mainContentRef, [location.pathname]);
  useOverlayMotion(mobileDrawerRef, mobileDrawerOpen, 'drawer');

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (headerMenusRef.current && !headerMenusRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
        setProfileOpen(false);
        setSearchFocused(false);
      }
    };
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAlertsOpen(false);
        setProfileOpen(false);
        setSearchFocused(false);
        setMobileDrawerOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutsideClick);
    window.addEventListener('keydown', onEscape);
    return () => {
      window.removeEventListener('mousedown', onOutsideClick);
      window.removeEventListener('keydown', onEscape);
    };
  }, []);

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
        {
          label: t.nav.banners,
          to: '/admin/banners',
          icon: ImageIcon,
          permissions: ['banners.manage'],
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
          label: t.nav.telegramBot,
          to: '/admin/telegram',
          icon: Bot,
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

  const permittedFlatItems = useMemo(
    () => permittedGroups.flatMap((g) => g.items),
    [permittedGroups]
  );

  const quickJumpMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return permittedFlatItems
      .filter((item) => item.label.toLowerCase().includes(q))
      .slice(0, 6);
  }, [searchQuery, permittedFlatItems]);

  const effectivePendingOrders =
    liveSummary?.pending_orders ?? liveDashboard?.summary?.pending_orders ?? 0;
  const effectivePendingAba =
    liveSummary?.pending_aba_payments ??
    liveDashboard?.summary?.pending_aba_payments_count ??
    0;
  const effectiveLowStock =
    liveSummary?.low_stock_variants_count ??
    liveDashboard?.summary?.low_stock_variants_count ??
    0;
  const effectiveNearExpiry =
    liveSummary?.near_expiry_batches_count ??
    liveDashboard?.summary?.near_expiry_batches_count ??
    0;

  const alertCount =
    effectivePendingOrders + effectivePendingAba + effectiveLowStock + effectiveNearExpiry;

  const handleManualSyncNow = async () => {
    setManualSyncing(true);
    try {
      await queryClient.invalidateQueries();
      useAdminUiStore.getState().markSynced();
      pushToast({ type: 'success', title: 'Live data synchronized across modules' });
    } finally {
      setManualSyncing(false);
    }
  };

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
            <p className="mb-1.5 px-2.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#858B85]">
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
                    `flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-[#164A36] text-white'
                        : 'text-[#111111] hover:bg-[#F4F7F5] hover:text-[#164A36]'
                    } ${collapsed ? 'justify-center' : ''}`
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
    <div className="flex min-h-screen bg-[#F7F8F7] text-[#111111]">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Admin Sidebar Navigation"
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[#E5E9E5] bg-white transition-all duration-200 lg:flex ${
          sidebarCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div
          className={`flex h-14 items-center border-b border-[#E5E9E5] px-4 ${
            sidebarCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {!sidebarCollapsed && (
            <Link to="/admin/dashboard" className="leading-none">
              <span className="block text-sm font-semibold tracking-[0.14em] text-[#164A36]">
                {t.appTitle}
              </span>
              <span className="mt-1 block text-[9px] font-medium uppercase tracking-[0.18em] text-[#858B85]">
                {t.appSubtitle}
              </span>
            </Link>
          )}
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="inline-flex h-8 w-8 items-center justify-center text-[#606760] transition-colors hover:bg-[#F4F7F5] hover:text-[#111111]"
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
        <div className="border-t border-[#E5E9E5] p-3">
          {!sidebarCollapsed && (
            <div className="mb-2 px-2">
              <p className="truncate text-xs font-medium text-[#111111]">{cleanCatalogLabel(user.name)}</p>
              <p className="truncate text-[10px] font-medium uppercase tracking-wider text-[#2F7655]">
                {user.roles?.join(', ') || 'Staff'}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title={sidebarCollapsed ? t.nav.signOut : undefined}
            className={`flex w-full items-center gap-2.5 px-2 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 ${
              sidebarCollapsed ? 'justify-center' : ''
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>{t.nav.signOut}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex bg-[#111111]/40 lg:hidden">
          <div
            ref={mobileDrawerRef}
            className="flex h-full w-64 flex-col border-r border-[#E5E9E5] bg-white shadow-xl"
          >
            <div className="flex h-14 items-center justify-between border-b border-[#E5E9E5] px-4">
              <div>
                <span className="block text-sm font-semibold tracking-[0.14em] text-[#164A36]">
                  {t.appTitle}
                </span>
                <span className="block text-[9px] font-medium uppercase tracking-[0.18em] text-[#858B85]">
                  {t.appSubtitle}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-8 w-8 items-center justify-center text-[#606760] hover:text-[#111111]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSidebarLinks(false, () => setMobileDrawerOpen(false))}
            <div className="border-t border-[#E5E9E5] p-4">
              <div className="mb-2">
                <p className="truncate text-xs font-medium text-[#111111]">{cleanCatalogLabel(user.name)}</p>
                <p className="truncate text-[10px] uppercase tracking-wider text-[#2F7655]">
                  {user.roles?.join(', ') || 'Staff'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 py-1.5 text-xs font-medium text-red-700"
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
        {/* Compact White Topbar */}
        <header
          ref={headerMenusRef}
          className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#E5E9E5] bg-white px-4 sm:px-6"
        >
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open mobile menu"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center text-[#111111] hover:bg-[#F4F7F5] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-xs text-[#606760]">
              <Link to="/admin/dashboard" className="shrink-0 transition-colors hover:text-[#164A36]">
                Admin
              </Link>
              {pathSegments.map((seg, idx) => (
                <span key={`${seg}-${idx}`} className="flex min-w-0 items-center gap-1.5">
                  <span className="text-[#858B85]">/</span>
                  <span className="truncate font-medium capitalize text-[#111111]">
                    {seg.replace(/-/g, ' ')}
                  </span>
                </span>
              ))}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {/* Module Quick Jump Search */}
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#858B85]" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to module..."
                aria-label="Jump to admin module"
                className="h-8 w-44 border border-[#E5E9E5] bg-[#F7F8F7] pl-8 pr-3 text-xs text-[#111111] placeholder:text-[#858B85] transition-colors focus:w-56 focus:border-[#164A36] focus:bg-white focus:outline-none"
              />

              {searchFocused && quickJumpMatches.length > 0 && (
                <div className="absolute right-0 z-40 mt-1.5 w-60 border border-[#E5E9E5] bg-white py-1 shadow-md">
                  {quickJumpMatches.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.to}
                        type="button"
                        onClick={() => {
                          navigate(item.to);
                          setSearchQuery('');
                          setSearchFocused(false);
                        }}
                        className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs text-[#111111] hover:bg-[#F4F7F5]"
                      >
                        <Icon className="h-3.5 w-3.5 text-[#164A36]" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Live Sync Toggle + Manual Sync Now */}
            <div className="hidden items-center border border-[#E5E9E5] bg-white text-[11px] sm:flex">
              <button
                type="button"
                onClick={toggleLiveSync}
                title={liveSyncEnabled ? 'Pause 4s auto-sync' : 'Resume 4s auto-sync'}
                className={`inline-flex h-8 items-center gap-1.5 px-2.5 font-medium transition-colors ${
                  liveSyncEnabled
                    ? 'bg-[#F1F6F3] text-[#164A36]'
                    : 'bg-white text-[#606760] hover:text-[#111111]'
                }`}
              >
                {liveSyncEnabled ? (
                  <>
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#164A36] opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-[#164A36]" />
                    </span>
                    <span>Live</span>
                    <Pause className="h-3 w-3 opacity-70" />
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3 text-[#164A36]" />
                    <span>Paused</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleManualSyncNow}
                disabled={manualSyncing}
                aria-label="Sync now"
                title={
                  lastSyncedAt
                    ? `Sync now (last synced ${new Date(lastSyncedAt).toLocaleTimeString()})`
                    : 'Sync all modules now'
                }
                className="inline-flex h-8 w-8 items-center justify-center border-l border-[#E5E9E5] text-[#606760] transition-colors hover:bg-[#F4F7F5] hover:text-[#164A36]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${manualSyncing ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Operational Notifications */}
            {(canViewDashboard || Boolean(liveSummary)) && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setAlertsOpen((prev) => !prev);
                    setProfileOpen(false);
                  }}
                  aria-label="Operational alerts"
                  aria-expanded={alertsOpen}
                  className="relative inline-flex h-8 w-8 items-center justify-center border border-[#E5E9E5] bg-white text-[#606760] transition-colors hover:border-[#164A36] hover:text-[#111111]"
                >
                  <Bell className="h-3.5 w-3.5" />
                  {alertCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center bg-[#164A36] px-1 text-[9px] font-semibold text-white">
                      {alertCount > 99 ? '99+' : alertCount}
                    </span>
                  )}
                </button>

                {alertsOpen && (
                  <div className="absolute right-0 z-40 mt-1.5 w-72 border border-[#E5E9E5] bg-white p-3 shadow-md">
                    <p className="border-b border-[#E5E9E5] pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#111111]">
                      Live Operational Alerts
                    </p>
                    {alertCount === 0 && (liveDashboard?.recent_paid_payments?.length ?? 0) === 0 ? (
                      <p className="py-4 text-center text-xs text-[#606760]">
                        All monitored queues are clear.
                      </p>
                    ) : (
                      <div className="mt-2 space-y-2 text-xs">
                        {effectivePendingAba > 0 && (
                            <Link
                              to="/admin/payments?method=aba_payway"
                              onClick={() => setAlertsOpen(false)}
                              className="flex items-start gap-2.5 p-2 hover:bg-[#F4F7F5]"
                            >
                              <CreditCard className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#004466]" />
                              <div>
                                <p className="font-medium text-[#111111]">
                                  {effectivePendingAba} Awaiting ABA
                                  PayWay Scan
                                </p>
                                <p className="text-[11px] text-[#606760]">
                                  Live KHQR session open
                                </p>
                              </div>
                            </Link>
                          )}
                        {effectivePendingOrders > 0 && (
                          <Link
                            to="/admin/orders?status=pending"
                            onClick={() => setAlertsOpen(false)}
                            className="flex items-start gap-2.5 p-2 hover:bg-[#F4F7F5]"
                          >
                            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                            <div>
                              <p className="font-medium text-[#111111]">
                                {effectivePendingOrders} Pending Order(s)
                              </p>
                              <p className="text-[11px] text-[#606760]">Review & confirm queue</p>
                            </div>
                          </Link>
                        )}
                        {effectiveLowStock > 0 && (
                          <Link
                            to="/admin/inventory"
                            onClick={() => setAlertsOpen(false)}
                            className="flex items-start gap-2.5 p-2 hover:bg-[#F4F7F5]"
                          >
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                            <div>
                              <p className="font-medium text-[#111111]">
                                {effectiveLowStock} Low Stock Variant(s)
                              </p>
                              <p className="text-[11px] text-[#606760]">Below reorder threshold</p>
                            </div>
                          </Link>
                        )}
                        {effectiveNearExpiry > 0 && (
                          <Link
                            to="/admin/inventory/batches"
                            onClick={() => setAlertsOpen(false)}
                            className="flex items-start gap-2.5 p-2 hover:bg-[#F4F7F5]"
                          >
                            <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-700" />
                            <div>
                              <p className="font-medium text-[#111111]">
                                {effectiveNearExpiry} Expiring Batch(es)
                              </p>
                              <p className="text-[11px] text-[#606760]">Inspect FEFO queue</p>
                            </div>
                          </Link>
                        )}

                        {liveDashboard?.recent_paid_payments &&
                          liveDashboard.recent_paid_payments.length > 0 && (
                            <div className="border-t border-[#E5E9E5] pt-2">
                              <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#164A36]">
                                Recent Verified Payments
                              </p>
                              {liveDashboard.recent_paid_payments.slice(0, 3).map((paid) => (
                                <Link
                                  key={paid.id}
                                  to="/admin/payments"
                                  onClick={() => setAlertsOpen(false)}
                                  className="flex items-start gap-2 p-2 hover:bg-[#F4F7F5]"
                                >
                                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#164A36]" />
                                  <div className="min-w-0">
                                    <p className="truncate font-medium text-[#111111]">
                                      {paid.order_number} • ${paid.amount}
                                    </p>
                                    <p className="truncate font-mono text-[10px] text-[#606760]">
                                      {paid.payment_method === 'aba_payway'
                                        ? `ABA PayWay${paid.apv ? ` • APV ${paid.apv}` : ''}`
                                        : paid.payment_method}
                                    </p>
                                  </div>
                                </Link>
                              ))}
                            </div>
                          )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Language Toggle EN / KH */}
            <div
              role="group"
              aria-label="Admin language selector"
              className="flex border border-[#E5E9E5] text-[11px] font-medium"
            >
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2 py-1 transition-colors ${
                  language === 'en'
                    ? 'bg-[#164A36] text-white'
                    : 'bg-white text-[#606760] hover:text-[#111111]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('km')}
                className={`px-2 py-1 transition-colors ${
                  language === 'km'
                    ? 'bg-[#164A36] text-white'
                    : 'bg-white text-[#606760] hover:text-[#111111]'
                }`}
              >
                ខ្មែរ
              </button>
            </div>

            {/* Currency Toggle USD / KHR */}
            <div
              role="group"
              aria-label="Admin currency selector"
              className="hidden border border-[#E5E9E5] text-[11px] font-medium sm:flex"
            >
              <button
                type="button"
                onClick={() => setCurrency('USD')}
                className={`px-2 py-1 transition-colors ${
                  currency === 'USD'
                    ? 'bg-[#164A36] text-white'
                    : 'bg-white text-[#606760] hover:text-[#111111]'
                }`}
              >
                USD
              </button>
              <button
                type="button"
                onClick={() => setCurrency('KHR')}
                className={`px-2 py-1 transition-colors ${
                  currency === 'KHR'
                    ? 'bg-[#164A36] text-white'
                    : 'bg-white text-[#606760] hover:text-[#111111]'
                }`}
              >
                KHR
              </button>
            </div>

            {/* Staff User Profile Menu */}
            <div className="relative border-l border-[#E5E9E5] pl-2 sm:pl-3">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setAlertsOpen(false);
                }}
                aria-expanded={profileOpen}
                className="flex items-center gap-2 text-xs transition-colors hover:text-[#164A36]"
              >
                <div className="flex h-7 w-7 items-center justify-center bg-[#F1F6F3] text-[11px] font-semibold uppercase text-[#164A36]">
                  {cleanCatalogLabel(user.name).slice(0, 2)}
                </div>
                <span className="hidden font-medium text-[#111111] sm:inline">{cleanCatalogLabel(user.name)}</span>
                <ChevronDown className="hidden h-3.5 w-3.5 text-[#858B85] sm:inline" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 z-40 mt-2 w-56 border border-[#E5E9E5] bg-white p-3 shadow-md">
                  <div className="border-b border-[#E5E9E5] pb-2.5">
                    <p className="text-xs font-medium text-[#111111]">{cleanCatalogLabel(user.name)}</p>
                    <p className="truncate text-[11px] text-[#606760]">
                      {user.email ?? user.phone}
                    </p>
                    <span className="mt-1.5 inline-block bg-[#F1F6F3] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#164A36]">
                      {user.roles?.[0] ?? 'staff'}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-col gap-1 text-xs">
                    <div className="flex items-center justify-between py-1 sm:hidden">
                      <span className="text-[#606760]">Currency</span>
                      <div className="flex border border-[#E5E9E5] text-[10px] font-medium">
                        <button
                          type="button"
                          onClick={() => setCurrency('USD')}
                          className={`px-1.5 py-0.5 ${
                            currency === 'USD' ? 'bg-[#164A36] text-white' : 'text-[#606760]'
                          }`}
                        >
                          USD
                        </button>
                        <button
                          type="button"
                          onClick={() => setCurrency('KHR')}
                          className={`px-1.5 py-0.5 ${
                            currency === 'KHR' ? 'bg-[#164A36] text-white' : 'text-[#606760]'
                          }`}
                        >
                          KHR
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 py-1.5 text-left font-medium text-red-700 hover:underline"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>{t.nav.signOut}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div ref={mainContentRef} className="mx-auto max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}

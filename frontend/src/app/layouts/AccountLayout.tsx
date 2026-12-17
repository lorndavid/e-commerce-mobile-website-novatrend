import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  User,
  Package,
  MapPin,
  LogOut,
  ChevronRight,
  Truck,
  PhoneCall,
  ShieldCheck,
  RotateCcw,
  FileText,
  Info,
  Globe,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Container } from '../../components/common/Container';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { PageMeta } from '../../components/common/PageMeta';
import { NovaBrandWordmark } from '../../components/brand/NovaBrandWordmark';
import { useAuthStore } from '../../stores/auth-store';
import { usePreferencesStore } from '../../stores/preferences-store';
import { useToastStore } from '../../stores/toast-store';
import { authApi } from '../../services/auth-api';

function GuestAccountHub() {
  const language = usePreferencesStore((s) => s.language);
  const setLanguage = usePreferencesStore((s) => s.setLanguage);

  const guestLinks = [
    { label: 'Track your order', to: '/track-order', icon: Truck },
    { label: 'Contact Us', to: '/contact', icon: PhoneCall },
    { label: 'Shipping Policy', to: '/policies/shipping', icon: FileText },
    { label: 'Return & Refund Policy', to: '/policies/returns', icon: RotateCcw },
    { label: 'Privacy Policy', to: '/policies/privacy', icon: ShieldCheck },
    { label: 'About NovaTrend', to: '/about', icon: Info },
  ];

  return (
    <div className="bg-[#FCFDFB] py-6 sm:py-10">
      <PageMeta title="Account" noindex canonicalPath="/my-account" />
      <Container>
        <div className="mx-auto max-w-md space-y-6">
          <div className="rounded-2xl border border-[#E7EBE7] bg-white p-6 text-center">
            <div className="flex justify-center">
              <NovaBrandWordmark />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#626B64]">
              Sign in with Email or Google to view order history, saved Cambodia addresses, and synced wishlist.
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <Link
                to="/login"
                className="flex h-11 w-full items-center justify-center rounded-xl bg-[#164A36] text-xs font-semibold text-white transition-colors hover:bg-[#103D2D]"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="flex h-10 w-full items-center justify-center rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] text-xs font-semibold text-[#171B18] transition-colors hover:border-[#164A36]"
              >
                Create Account
              </Link>
            </div>
          </div>

          <nav
            aria-label="Guest Account Menu"
            className="divide-y divide-[#E7EBE7] overflow-hidden rounded-2xl border border-[#E7EBE7] bg-white"
          >
            {guestLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="flex items-center justify-between px-5 py-3.5 text-sm font-medium text-[#171B18] transition-colors hover:bg-[#F7F9F7] hover:text-[#164A36]"
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4 text-[#626B64]" />
                    <span>{item.label}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-[#929A93]" />
                </Link>
              );
            })}
          </nav>

          <div className="rounded-2xl border border-[#E7EBE7] bg-white p-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Globe className="h-4 w-4 text-[#164A36]" />
                <div>
                  <p className="text-xs font-semibold text-[#171B18]">Language / ភាសា</p>
                  <p className="text-[11px] text-[#626B64]">Prices lock cleanly in USD</p>
                </div>
              </div>
              <div className="flex rounded-full border border-[#E7EBE7] bg-[#F7F9F7] p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`rounded-full px-3 py-1 transition-colors ${
                    language === 'en' ? 'bg-[#164A36] text-white' : 'text-[#626B64]'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('km')}
                  className={`rounded-full px-3 py-1 transition-colors ${
                    language === 'km' ? 'bg-[#164A36] text-white' : 'text-[#626B64]'
                  }`}
                >
                  ខ្មែរ
                </button>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
}

export function AccountLayout() {
  const user = useAuthStore((s) => s.user);
  const clearSession = useAuthStore((s) => s.clearSession);
  const pushToast = useToastStore((s) => s.pushToast);
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  if (!user) {
    if (location.pathname === '/my-account' || location.pathname === '/my-account/') {
      return <GuestAccountHub />;
    }
    return <Navigate to="/login" replace />;
  }

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore if token already expired
    }
    clearSession();
    queryClient.clear();
    pushToast({ type: 'info', title: 'Signed out successfully' });
    navigate('/');
  };

  const links = [
    { to: '/my-account', label: 'Overview', icon: User, end: true },
    { to: '/my-account/profile', label: 'Profile & Preferences', icon: User, end: false },
    { to: '/my-account/orders', label: 'Order History', icon: Package, end: false },
    { to: '/my-account/addresses', label: 'Delivery Addresses', icon: MapPin, end: false },
  ];

  return (
    <div className="bg-[#FCFDFB] py-5 sm:py-8">
      <Container>
        <Breadcrumbs items={[{ label: 'My Account' }]} />

        <div className="mt-2 grid grid-cols-1 gap-5 sm:mt-3 sm:gap-6 lg:grid-cols-12">
          <aside className="lg:col-span-3">
            <div className="rounded-2xl border border-[#E7EBE7] bg-white p-4">
              <div className="flex items-center justify-between gap-3 border-b border-[#E7EBE7] pb-3.5 lg:pb-4">
                <div className="flex min-w-0 items-center gap-3">
                  {user.avatar_url ? (
                    <img
                      src={user.avatar_url}
                      alt={user.name}
                      className="h-11 w-11 shrink-0 rounded-full border border-[#E7EBE7] object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F1F6F3] text-sm font-bold text-[#164A36]">
                      {user.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#171B18]">{user.name}</p>
                    <p className="truncate text-xs text-[#626B64]">{user.email ?? user.phone}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign Out"
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border border-[#E7EBE7] px-3 text-xs font-semibold text-[#B42318] transition-colors hover:border-[#B42318] lg:hidden"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Out</span>
                </button>
              </div>

              <nav
                aria-label="Account Navigation"
                className="scrollbar-hide mt-3 flex flex-row gap-1.5 overflow-x-auto pb-0.5 lg:mt-4 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0"
              >
                {links.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) =>
                        `flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold transition-colors lg:rounded-xl lg:px-3 lg:py-2.5 ${
                          isActive
                            ? 'bg-[#164A36] text-white'
                            : 'bg-[#F7F9F7] text-[#171B18] hover:bg-[#F1F6F3] lg:bg-transparent lg:hover:bg-[#F7F9F7]'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}

                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-2 hidden items-center gap-2.5 border-t border-[#E7EBE7] px-3 pt-3 text-left text-xs font-semibold text-[#B42318] hover:underline lg:flex"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </button>
              </nav>
            </div>
          </aside>

          <div className="lg:col-span-9">
            <Outlet />
          </div>
        </div>
      </Container>
    </div>
  );
}

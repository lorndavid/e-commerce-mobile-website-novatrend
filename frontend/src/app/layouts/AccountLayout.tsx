import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { User, Package, MapPin, LogOut } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Container } from '../../components/common/Container';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { useAuthStore } from '../../stores/auth-store';
import { useToastStore } from '../../stores/toast-store';
import { authApi } from '../../services/auth-api';

export function AccountLayout() {
  const user = useAuthStore((s) => s.user);
  const clearSession = useAuthStore((s) => s.clearSession);
  const pushToast = useToastStore((s) => s.pushToast);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  if (!user) {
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
    <div className="py-8 sm:py-12">
      <Container>
        <Breadcrumbs items={[{ label: 'My Account' }]} />

        <div className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <aside className="lg:col-span-3">
            <div className="border border-[#E8EAE5] bg-[#F8F8F4] p-5">
              <div className="border-b border-[#E8EAE5] pb-4">
                <p className="text-xs uppercase tracking-wider text-[#686E68]">Signed in as</p>
                <p className="mt-1 text-base font-semibold text-[#171A17]">{user.name}</p>
                <p className="text-xs text-[#686E68]">{user.email ?? user.phone}</p>
              </div>

              <nav aria-label="Account Navigation" className="mt-4 flex flex-col gap-1">
                {links.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold uppercase tracking-wider transition-colors ${
                          isActive
                            ? 'bg-[#164A36] text-white'
                            : 'text-[#171A17] hover:bg-white'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}

                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-2 flex items-center gap-2.5 border-t border-[#E8EAE5] px-3 pt-3 text-left text-xs font-semibold uppercase tracking-wider text-[#B91C1C] hover:underline"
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

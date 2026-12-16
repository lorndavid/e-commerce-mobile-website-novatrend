import { Link, useLocation } from 'react-router-dom';
import { Home, LayoutGrid, ShoppingBag, Truck, User } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { cartApi } from '../../services/cart-api';
import { useTranslation } from '../../hooks/useTranslation';
import { prefetchShopPath } from '../../utils/prefetch';

export function MobileBottomNav() {
  const location = useLocation();
  const queryClient = useQueryClient();
  const { language } = useTranslation();

  // Hide on pages that render their own sticky primary action bar (PDP purchase bar / Checkout)
  const hideOnRoute =
    /^\/products\/[^/]+/.test(location.pathname) || location.pathname.startsWith('/checkout');

  const { data: cart } = useQuery({
    queryKey: ['cart'],
    queryFn: () => cartApi.getCart(),
    staleTime: 30_000,
    enabled: !hideOnRoute,
  });

  if (hideOnRoute) return null;

  const cartCount = cart?.items_count ?? 0;

  const items = [
    {
      to: '/',
      label: language === 'km' ? 'ដើម' : 'Home',
      icon: Home,
      active: location.pathname === '/',
    },
    {
      to: '/shop',
      label: language === 'km' ? 'ហាង' : 'Shop',
      icon: LayoutGrid,
      active: location.pathname.startsWith('/shop') || location.pathname.startsWith('/brands'),
    },
    {
      to: '/cart',
      label: language === 'km' ? 'កន្ត្រក' : 'Bag',
      icon: ShoppingBag,
      badge: cartCount,
      active: location.pathname.startsWith('/cart'),
    },
    {
      to: '/track-order',
      label: language === 'km' ? 'តាមដាន' : 'Orders',
      icon: Truck,
      active: location.pathname.startsWith('/track-order'),
    },
    {
      to: '/my-account',
      label: language === 'km' ? 'គណនី' : 'Account',
      icon: User,
      active:
        location.pathname.startsWith('/my-account') ||
        location.pathname === '/login' ||
        location.pathname === '/register',
    },
  ];

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E7EBE7] bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_-16px_rgba(16,61,45,0.2)] md:hidden"
    >
      <div className="grid h-[62px] grid-cols-5 items-stretch">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              state={{ scrollToTop: true }}
              onTouchStart={() => prefetchShopPath(queryClient, item.to)}
              onFocus={() => prefetchShopPath(queryClient, item.to)}
              className={`relative flex flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                item.active ? 'text-[#164A36]' : 'text-[#626B64] hover:text-[#171B18]'
              }`}
            >
              {item.active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-[2.5px] w-7 rounded-b-full bg-[#164A36]"
                />
              )}
              <span className="relative inline-flex items-center justify-center">
                <Icon className={`h-5 w-5 transition-transform ${item.active ? 'scale-105 stroke-[2.2]' : ''}`} />
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#164A36] px-1 text-[10px] font-bold tabular-nums text-white">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </span>
              <span
                className={`max-w-full truncate text-[11px] leading-tight ${
                  item.active ? 'font-bold text-[#164A36]' : 'font-medium'
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  Heart,
  ShoppingBag,
  User,
  X,
  ChevronDown,
  LayoutGrid,
  ArrowUpRight,
  Sparkles,
} from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Container } from '../common/Container';
import { Drawer } from '../common/Drawer';
import { NovaBrandWordmark } from '../brand/NovaBrandWordmark';
import { useTranslation } from '../../hooks/useTranslation';
import { useAuthStore } from '../../stores/auth-store';
import { cartApi } from '../../services/cart-api';
import { wishlistApi } from '../../services/wishlist-api';
import { prefetchShopPath } from '../../utils/prefetch';

const QUICK_SEARCH_SUGGESTIONS = [
  { label: 'Sunscreen SPF50+', to: '/shop?category=sunscreen-spf' },
  { label: 'Snail Mucin', to: '/shop?search=Snail' },
  { label: 'Serums & Essences', to: '/shop?category=serums-essences' },
  { label: 'Oily & Acne Care', to: '/shop?skin_type=acne-prone' },
  { label: 'Sensitive Skin', to: '/shop?skin_type=sensitive' },
] as const;

export function Header() {
  const { t, language, setLanguage } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const warmPath = (to: string) => {
    prefetchShopPath(queryClient, to);
  };

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const { data: cart } = useQuery({
    queryKey: ['cart'],
    queryFn: () => cartApi.getCart(),
    staleTime: 30_000,
  });

  const { data: wishlist } = useQuery({
    queryKey: ['wishlist', user?.id],
    queryFn: () => wishlistApi.getWishlist(),
    enabled: Boolean(user),
    staleTime: 30_000,
  });

  const cartCount = cart?.items_count ?? 0;
  const wishlistCount = wishlist?.items?.length ?? 0;

  const navItems = [
    { label: t.nav.home, to: '/' },
    { label: t.nav.shop, to: '/shop' },
    { label: t.nav.brands, to: '/brands' },
    { label: t.nav.skincare, to: '/shop?category=skincare' },
    { label: t.nav.makeup, to: '/shop?category=makeup-cosmetics' },
    { label: t.nav.newArrivals, to: '/shop?sort=newest' },
    { label: t.nav.bestSellers, to: '/shop?is_featured=true' },
    { label: t.announcement.trackOrder, to: '/track-order' },
  ];

  const isNavItemActive = (to: string): boolean => {
    const currentFull = `${location.pathname}${location.search}`;
    if (to === '/') return location.pathname === '/';
    if (to === '/shop') return location.pathname === '/shop' && !location.search;
    if (to === '/brands') return location.pathname.startsWith('/brands');
    if (to === '/track-order') return location.pathname.startsWith('/track-order');
    return currentFull === to;
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    if (trimmed) {
      navigate(`/shop?search=${encodeURIComponent(trimmed)}`, { state: { scrollToTop: true } });
    } else {
      navigate('/shop', { state: { scrollToTop: true } });
    }
  };

  const handleQuickNavigate = (to: string) => {
    setSearchOpen(false);
    setMobileMenuOpen(false);
    navigate(to, { state: { scrollToTop: true } });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E7EBE7] bg-white/95 backdrop-blur-md">
      <Container className="grid h-14 grid-cols-12 items-center gap-1 sm:gap-2 lg:h-[64px]">
        {/* Left Navigation Group */}
        <div className="col-span-3 flex items-center gap-2 sm:col-span-4 sm:gap-3.5 lg:col-span-5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-transparent px-2.5 text-xs font-semibold text-[#171B18] transition-colors hover:border-[#E7EBE7] hover:bg-[#F7F9F7] hover:text-[#164A36]"
          >
            <LayoutGrid className="h-4 w-4 text-[#164A36]" />
            <span className="hidden sm:inline">Menu</span>
          </button>

          <span aria-hidden="true" className="hidden h-3.5 w-px bg-[#E7EBE7] md:inline-block" />

          <nav aria-label="Main Navigation" className="hidden items-center gap-1 md:flex lg:gap-1.5">
            <Link
              to="/shop"
              state={{ scrollToTop: true }}
              onMouseEnter={() => warmPath('/shop')}
              onFocus={() => warmPath('/shop')}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors ${
                isNavItemActive('/shop')
                  ? 'bg-[#F1F6F3] text-[#164A36]'
                  : 'text-[#171B18] hover:text-[#164A36]'
              }`}
            >
              <span>{t.nav.shop}</span>
              <ChevronDown className="h-3 w-3 opacity-70" />
            </Link>

            <Link
              to="/brands"
              state={{ scrollToTop: true }}
              onMouseEnter={() => warmPath('/brands')}
              onFocus={() => warmPath('/brands')}
              className={`rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors ${
                isNavItemActive('/brands')
                  ? 'bg-[#F1F6F3] text-[#164A36]'
                  : 'text-[#171B18] hover:text-[#164A36]'
              }`}
            >
              {t.nav.brands}
            </Link>

            <Link
              to="/shop?category=skincare"
              state={{ scrollToTop: true }}
              onMouseEnter={() => warmPath('/shop?category=skincare')}
              onFocus={() => warmPath('/shop?category=skincare')}
              className={`hidden rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors xl:inline-block ${
                isNavItemActive('/shop?category=skincare')
                  ? 'bg-[#F1F6F3] text-[#164A36]'
                  : 'text-[#171B18] hover:text-[#164A36]'
              }`}
            >
              {t.nav.skincare}
            </Link>

            <Link
              to="/track-order"
              state={{ scrollToTop: true }}
              className={`rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors ${
                isNavItemActive('/track-order')
                  ? 'bg-[#F1F6F3] text-[#164A36]'
                  : 'text-[#171B18] hover:text-[#164A36]'
              }`}
            >
              {t.announcement.trackOrder}
            </Link>
          </nav>
        </div>

        {/* Center Brand Wordmark */}
        <div className="col-span-5 flex justify-center sm:col-span-4 lg:col-span-2">
          <Link
            to="/"
            state={{ scrollToTop: true }}
            onMouseEnter={() => warmPath('/')}
            onClick={() => window.scrollTo({ top: 0, left: 0, behavior: 'smooth' })}
            aria-label="NovaTrend Skin Home"
          >
            <NovaBrandWordmark compact />
          </Link>
        </div>

        {/* Right Actions: EN/KM Toggle (mobile + desktop), Search, Account, Wishlist, Bag */}
        <div className="col-span-4 flex items-center justify-end gap-1 sm:gap-2 lg:col-span-5">
          <div
            role="group"
            aria-label="Language selector"
            className="flex items-center overflow-hidden rounded-full border border-[#E7EBE7] bg-[#F7F9F7] p-0.5 text-[11px] font-semibold"
          >
            <button
              type="button"
              onClick={() => setLanguage('en')}
              aria-pressed={language === 'en'}
              className={`rounded-full px-2 py-0.5 transition-colors sm:px-2.5 ${
                language === 'en'
                  ? 'bg-[#164A36] text-white'
                  : 'text-[#626B64] hover:text-[#171B18]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('km')}
              aria-pressed={language === 'km'}
              className={`rounded-full px-2 py-0.5 transition-colors sm:px-2.5 ${
                language === 'km'
                  ? 'bg-[#164A36] text-white'
                  : 'text-[#626B64] hover:text-[#171B18]'
              }`}
            >
              ខ្មែរ
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label="Toggle search bar"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#171B18] transition-colors hover:bg-[#F1F6F3] hover:text-[#164A36]"
          >
            {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          </button>

          <Link
            to="/my-account"
            state={{ scrollToTop: true }}
            aria-label={t.nav.account}
            className="hidden h-10 w-10 items-center justify-center rounded-full text-[#171B18] transition-colors hover:bg-[#F1F6F3] hover:text-[#164A36] md:inline-flex"
          >
            <User className="h-4 w-4" />
          </Link>

          <Link
            to="/wishlist"
            state={{ scrollToTop: true }}
            aria-label={t.nav.wishlist}
            className="relative hidden h-10 w-10 items-center justify-center rounded-full text-[#171B18] transition-colors hover:bg-[#F1F6F3] hover:text-[#164A36] sm:inline-flex"
          >
            <Heart className="h-4 w-4" />
            {wishlistCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#2F7655] px-1 text-[10px] font-semibold text-white">
                {wishlistCount}
              </span>
            )}
          </Link>

          <Link
            to="/cart"
            state={{ scrollToTop: true }}
            aria-label={`${t.nav.cart} (${cartCount})`}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-[#171B18] transition-colors hover:bg-[#F1F6F3] hover:text-[#164A36]"
          >
            <ShoppingBag className="h-4 w-4" />
            <span
              data-testid="cart-badge-count"
              className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#164A36] px-1 text-[10px] font-semibold text-white transition-transform duration-200"
            >
              {cartCount}
            </span>
          </Link>

          <Link
            to="/shop"
            state={{ scrollToTop: true }}
            onMouseEnter={() => warmPath('/shop')}
            className="hidden h-9 items-center gap-1 rounded-full bg-[#164A36] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#103D2D] md:inline-flex"
          >
            <span>Shop Now</span>
          </Link>
        </div>
      </Container>

      {/* Expandable Search Bar with Guided One-Tap Chips */}
      {searchOpen && (
        <div className="border-t border-[#E7EBE7] bg-[#F7F9F7] py-3">
          <Container className="space-y-2.5">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#929A93]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.nav.searchPlaceholder}
                  autoFocus
                  className="min-h-[44px] w-full rounded-xl border border-[#E7EBE7] bg-white pl-10 pr-3 text-base text-[#171B18] placeholder:text-[#929A93] focus:border-[#164A36] focus:outline-none sm:h-10 sm:min-h-[40px] sm:text-sm"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] shrink-0 rounded-xl bg-[#164A36] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#103D2D] sm:h-10 sm:min-h-[40px]"
              >
                {t.shop.search}
              </button>
            </form>

            <div className="scrollbar-hide flex items-center gap-2 overflow-x-auto pb-0.5">
              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#626B64]">
                <Sparkles className="h-3 w-3 text-[#164A36]" />
                <span>Popular:</span>
              </span>
              {QUICK_SEARCH_SUGGESTIONS.map((item) => (
                <button
                  key={item.to}
                  type="button"
                  onMouseEnter={() => warmPath(item.to)}
                  onClick={() => handleQuickNavigate(item.to)}
                  className="shrink-0 rounded-full border border-[#E7EBE7] bg-white px-3 py-1.5 text-xs font-medium text-[#171B18] transition-colors hover:border-[#164A36] hover:text-[#164A36]"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </Container>
        </div>
      )}

      {/* Full Navigation Drawer */}
      <Drawer
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title="NOVATREND"
        side="left"
      >
        <div className="flex flex-col gap-6">
          <form onSubmit={handleSearchSubmit} className="flex w-full items-center gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.nav.searchPlaceholder}
              className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[#E7EBE7] px-3.5 text-base text-[#171B18] focus:border-[#164A36] focus:outline-none sm:text-sm"
            />
            <button
              type="submit"
              className="min-h-[44px] shrink-0 rounded-xl bg-[#164A36] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#103D2D]"
            >
              Go
            </button>
          </form>

          <nav aria-label="Mobile Navigation" className="flex flex-col divide-y divide-[#E7EBE7]">
            {navItems.map((item) => {
              const active = isNavItemActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  state={{ scrollToTop: true }}
                  onMouseEnter={() => warmPath(item.to)}
                  onFocus={() => warmPath(item.to)}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex min-h-[46px] items-center justify-between py-3 text-sm font-semibold transition-colors ${
                    active ? 'text-[#164A36]' : 'text-[#171B18] hover:text-[#164A36]'
                  }`}
                >
                  <span>{item.label}</span>
                  <ArrowUpRight className="h-4 w-4 opacity-60" />
                </Link>
              );
            })}
          </nav>

          {/* Concise Storefront Quick Guide inside Mobile Drawer */}
          <div className="rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-3.5">
            <p className="text-xs font-semibold text-[#164A36]">How NovaTrend Cambodia Works</p>
            <p className="mt-1 text-xs leading-relaxed text-[#626B64]">
              100% owned stock stored in Phnom Penh with FEFO batch verification, instant ABA PayWay or Cash on Delivery across 25 provinces.
            </p>
          </div>

          <div className="space-y-1 border-t border-[#E7EBE7] pt-4 text-sm">
            <Link
              to="/my-account"
              state={{ scrollToTop: true }}
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-[44px] items-center gap-3 rounded-lg px-1 text-[#171B18] hover:text-[#164A36]"
            >
              <User className="h-4 w-4 text-[#164A36]" />
              <span className="font-medium">{user ? user.name : t.nav.account}</span>
            </Link>
            <Link
              to="/wishlist"
              state={{ scrollToTop: true }}
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-[44px] items-center gap-3 rounded-lg px-1 text-[#171B18] hover:text-[#164A36]"
            >
              <Heart className="h-4 w-4 text-[#164A36]" />
              <span className="font-medium">
                {t.nav.wishlist} ({wishlistCount})
              </span>
            </Link>
            <Link
              to="/about"
              state={{ scrollToTop: true }}
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-[44px] items-center gap-3 rounded-lg px-1 text-[#626B64] hover:text-[#164A36]"
            >
              <span>{t.footer.aboutUs}</span>
            </Link>
          </div>

          <div className="border-t border-[#E7EBE7] pt-4">
            <p className="mb-2.5 text-xs font-semibold text-[#626B64]">
              Language / ភាសា
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`min-h-[42px] rounded-xl border text-xs font-semibold ${
                  language === 'en'
                    ? 'border-[#164A36] bg-[#164A36] text-white'
                    : 'border-[#E7EBE7] bg-white text-[#171B18]'
                }`}
              >
                English (EN)
              </button>
              <button
                type="button"
                onClick={() => setLanguage('km')}
                className={`min-h-[42px] rounded-xl border text-xs font-semibold ${
                  language === 'km'
                    ? 'border-[#164A36] bg-[#164A36] text-white'
                    : 'border-[#E7EBE7] bg-white text-[#171B18]'
                }`}
              >
                ភាសាខ្មែរ (ខ្មែរ)
              </button>
            </div>
          </div>
        </div>
      </Drawer>
    </header>
  );
}

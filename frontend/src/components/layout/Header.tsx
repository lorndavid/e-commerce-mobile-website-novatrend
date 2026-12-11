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
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Container } from '../common/Container';
import { Drawer } from '../common/Drawer';
import { useTranslation } from '../../hooks/useTranslation';
import { useAuthStore } from '../../stores/auth-store';
import { cartApi } from '../../services/cart-api';
import { wishlistApi } from '../../services/wishlist-api';

export function Header() {
  const { t, language, setLanguage } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const location = useLocation();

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
  ];

  const isNavItemActive = (to: string): boolean => {
    const currentFull = `${location.pathname}${location.search}`;
    if (to === '/') return location.pathname === '/';
    if (to === '/shop') return location.pathname === '/shop' && !location.search;
    if (to === '/brands') return location.pathname.startsWith('/brands');
    return currentFull === to;
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    if (trimmed) {
      navigate(`/shop?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/shop');
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E7EAE7] bg-white/95 backdrop-blur-md">
      <Container className="grid h-14 grid-cols-12 items-center gap-2 lg:h-[62px]">
        {/* Left Navigation Group (matching video: ∷ Menu | Products ⌄ | About | Brands) */}
        <div className="col-span-4 flex items-center gap-2 sm:gap-3.5 lg:col-span-5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F1F6F3] hover:text-[#164A36]"
          >
            <LayoutGrid className="h-3.5 w-3.5 text-[#164A36]" />
            <span className="font-medium">Menu</span>
          </button>

          <span aria-hidden="true" className="hidden h-3.5 w-px bg-[#E7EAE7] sm:inline-block" />

          <nav aria-label="Main Navigation" className="hidden items-center gap-1 md:flex lg:gap-1.5">
            <Link
              to="/shop"
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                isNavItemActive('/shop')
                  ? 'bg-[#F1F6F3] text-[#164A36]'
                  : 'text-[#111111] hover:text-[#164A36]'
              }`}
            >
              <span>{t.nav.shop}</span>
              <ChevronDown className="h-3 w-3 opacity-70" />
            </Link>

            <Link
              to="/brands"
              className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                isNavItemActive('/brands')
                  ? 'bg-[#F1F6F3] text-[#164A36]'
                  : 'text-[#111111] hover:text-[#164A36]'
              }`}
            >
              {t.nav.brands}
            </Link>

            <Link
              to="/shop?category=skincare"
              className={`hidden rounded-full px-2.5 py-1 text-xs font-medium transition-colors xl:inline-block ${
                isNavItemActive('/shop?category=skincare')
                  ? 'bg-[#F1F6F3] text-[#164A36]'
                  : 'text-[#111111] hover:text-[#164A36]'
              }`}
            >
              {t.nav.skincare}
            </Link>

            <Link
              to="/about"
              className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                location.pathname === '/about'
                  ? 'bg-[#F1F6F3] text-[#164A36]'
                  : 'text-[#111111] hover:text-[#164A36]'
              }`}
            >
              About
            </Link>
          </nav>
        </div>

        {/* Center Brand Wordmark (matching video centered SOFTCARE logo) */}
        <div className="col-span-4 flex justify-center lg:col-span-2">
          <Link
            to="/"
            className="font-display text-xl font-extrabold uppercase tracking-[0.04em] text-[#111111] transition-colors hover:text-[#164A36] sm:text-2xl"
          >
            NOVATREND
          </Link>
        </div>

        {/* Right Actions + Solid Forest Green "Shop Now" Pill (matching video right bar) */}
        <div className="col-span-4 flex items-center justify-end gap-1 sm:gap-2 lg:col-span-5">
          <Link
            to="/shop?is_featured=true"
            className="hidden rounded-full px-2.5 py-1 text-xs font-medium text-[#111111] transition-colors hover:text-[#164A36] xl:inline-block"
          >
            {t.nav.bestSellers}
          </Link>

          {/* Desktop Language Switch EN / KH */}
          <div
            role="group"
            aria-label="Language selector"
            className="hidden items-center overflow-hidden rounded-full border border-[#E7EAE7] bg-[#FAFBFA] p-0.5 text-[10px] font-medium lg:flex"
          >
            <button
              type="button"
              onClick={() => setLanguage('en')}
              aria-pressed={language === 'en'}
              className={`rounded-full px-2 py-0.5 transition-colors ${
                language === 'en'
                  ? 'bg-[#164A36] text-white'
                  : 'text-[#5F665F] hover:text-[#111111]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('km')}
              aria-pressed={language === 'km'}
              className={`rounded-full px-2 py-0.5 transition-colors ${
                language === 'km'
                  ? 'bg-[#164A36] text-white'
                  : 'text-[#5F665F] hover:text-[#111111]'
              }`}
            >
              ខ្មែរ
            </button>
          </div>

          {/* Search Toggle */}
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label="Toggle search bar"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#111111] transition-colors hover:bg-[#F1F6F3] hover:text-[#164A36]"
          >
            {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          </button>

          {/* Desktop Account Link */}
          <Link
            to={user ? '/my-account' : '/login'}
            aria-label={t.nav.account}
            className="hidden h-8 w-8 items-center justify-center rounded-full text-[#111111] transition-colors hover:bg-[#F1F6F3] hover:text-[#164A36] sm:inline-flex"
          >
            <User className="h-4 w-4" />
          </Link>

          {/* Desktop Wishlist Link */}
          <Link
            to="/wishlist"
            aria-label={t.nav.wishlist}
            className="relative hidden h-8 w-8 items-center justify-center rounded-full text-[#111111] transition-colors hover:bg-[#F1F6F3] hover:text-[#164A36] sm:inline-flex"
          >
            <Heart className="h-4 w-4" />
            {wishlistCount > 0 && (
              <span className="absolute right-0 top-0 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#2F7655] px-1 text-[10px] font-semibold text-white">
                {wishlistCount}
              </span>
            )}
          </Link>

          {/* Cart Link */}
          <Link
            to="/cart"
            aria-label={`${t.nav.cart} (${cartCount})`}
            className="relative inline-flex h-8 w-8 items-center justify-center rounded-full text-[#111111] transition-colors hover:bg-[#F1F6F3] hover:text-[#164A36]"
          >
            <ShoppingBag className="h-4 w-4" />
            <span
              data-testid="cart-badge-count"
              className="absolute right-0 top-0 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#164A36] px-1 text-[10px] font-semibold text-white transition-transform duration-200"
            >
              {cartCount}
            </span>
          </Link>

          {/* Video-style "Shop Now" Pill CTA on Far Right (Forest Green) */}
          <Link
            to="/shop"
            className="hidden h-9 items-center gap-1 rounded-full bg-[#164A36] px-4 text-xs font-semibold text-white shadow-xs transition-all hover:bg-[#103D2D] md:inline-flex"
          >
            <span>Shop Now</span>
          </Link>
        </div>
      </Container>

      {/* Expandable Search Bar */}
      {searchOpen && (
        <div className="border-t border-[#E7EAE7] bg-[#FAFBFA] py-2.5">
          <Container>
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#858B85]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.nav.searchPlaceholder}
                  autoFocus
                  className="h-9 w-full rounded-lg border border-[#E7EAE7] bg-white pl-9 pr-3 text-xs text-[#111111] placeholder:text-[#858B85] focus:border-[#164A36] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="h-9 rounded-full bg-[#164A36] px-5 text-[11px] font-medium uppercase tracking-wider text-white transition-colors hover:bg-[#103D2D]"
              >
                {t.shop.search}
              </button>
            </form>
          </Container>
        </div>
      )}

      {/* Full Navigation Drawer (triggered by ∷ Menu button) */}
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
              className="h-10 min-w-0 flex-1 rounded-lg border border-[#E7EAE7] px-3 text-sm text-[#111111] focus:border-[#164A36] focus:outline-none"
            />
            <button
              type="submit"
              className="h-10 shrink-0 rounded-lg bg-[#164A36] px-4 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-[#103D2D]"
            >
              Go
            </button>
          </form>

          <nav aria-label="Mobile Navigation" className="flex flex-col divide-y divide-[#E7EAE7]">
            {navItems.map((item) => {
              const active = isNavItemActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between py-3 text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${
                    active ? 'text-[#164A36]' : 'text-[#111111] hover:text-[#164A36]'
                  }`}
                >
                  <span>{item.label}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
                </Link>
              );
            })}
          </nav>

          <div className="space-y-3 border-t border-[#E7EAE7] pt-5 text-sm">
            <Link
              to={user ? '/my-account' : '/login'}
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 py-1.5 text-[#111111] hover:text-[#164A36]"
            >
              <User className="h-4 w-4" />
              <span>{user ? user.name : t.nav.signIn}</span>
            </Link>
            <Link
              to="/wishlist"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 py-1.5 text-[#111111] hover:text-[#164A36]"
            >
              <Heart className="h-4 w-4" />
              <span>
                {t.nav.wishlist} ({wishlistCount})
              </span>
            </Link>
            <Link
              to="/track-order"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 py-1.5 text-[#5F665F] hover:text-[#164A36]"
            >
              <span>{t.announcement.trackOrder}</span>
            </Link>
          </div>

          <div className="border-t border-[#E7EAE7] pt-5">
            <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[#858B85]">
              Language
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`h-9 rounded-lg border text-xs font-medium ${
                  language === 'en'
                    ? 'border-[#164A36] bg-[#164A36] text-white'
                    : 'border-[#E7EAE7] bg-white text-[#111111]'
                }`}
              >
                English (EN)
              </button>
              <button
                type="button"
                onClick={() => setLanguage('km')}
                className={`h-9 rounded-lg border text-xs font-medium ${
                  language === 'km'
                    ? 'border-[#164A36] bg-[#164A36] text-white'
                    : 'border-[#E7EAE7] bg-white text-[#111111]'
                }`}
              >
                ភាសាខ្មែរ (KH)
              </button>
            </div>
          </div>
        </div>
      </Drawer>
    </header>
  );
}

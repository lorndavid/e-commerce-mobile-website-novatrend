import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Search, Heart, ShoppingBag, User, Menu, X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Container } from '../common/Container';
import { Drawer } from '../common/Drawer';
import { useTranslation } from '../../hooks/useTranslation';
import { useCurrency } from '../../hooks/useCurrency';
import { useAuthStore } from '../../stores/auth-store';
import { cartApi } from '../../services/cart-api';
import { wishlistApi } from '../../services/wishlist-api';

export function Header() {
  const { t, language, setLanguage } = useTranslation();
  const { currency, setCurrency } = useCurrency();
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
    <header className="sticky top-0 z-40 border-b border-[#E7EAE7] bg-white">
      <Container className="flex h-16 items-center justify-between gap-4 lg:h-[72px]">
        {/* Left: Brand Logo */}
        <div className="flex items-center gap-2">
          <Link
            to="/"
            className="flex flex-col leading-none text-[#111111] transition-opacity hover:opacity-85"
          >
            <span className="text-lg font-semibold tracking-[0.18em] text-[#164A36] uppercase sm:text-xl">
              NOVATREND
            </span>
          </Link>
        </div>

        {/* Center: Desktop Navigation */}
        <nav
          aria-label="Main Navigation"
          className="hidden items-center gap-5 lg:flex xl:gap-7"
        >
          {navItems.map((item) => {
            const active = isNavItemActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`group relative py-2 text-[12px] font-medium tracking-[0.05em] uppercase transition-colors duration-200 ${
                  active ? 'text-[#164A36]' : 'text-[#111111] hover:text-[#164A36]'
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`absolute bottom-0 left-0 h-[1.5px] w-full origin-left bg-[#164A36] transition-transform duration-200 ${
                    active ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                  }`}
                />
              </Link>
            );
          })}
        </nav>

        {/* Right: Utilities */}
        <div className="flex items-center gap-1 sm:gap-2">
          {/* Desktop Language Switch EN / KH */}
          <div
            role="group"
            aria-label="Language selector"
            className="hidden items-center border border-[#E7EAE7] text-[11px] font-medium lg:flex"
          >
            <button
              type="button"
              onClick={() => setLanguage('en')}
              aria-pressed={language === 'en'}
              className={`px-2 py-1 transition-colors ${
                language === 'en'
                  ? 'bg-[#164A36] text-white'
                  : 'bg-white text-[#5F665F] hover:text-[#111111]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('km')}
              aria-pressed={language === 'km'}
              className={`px-2 py-1 transition-colors ${
                language === 'km'
                  ? 'bg-[#164A36] text-white'
                  : 'bg-white text-[#5F665F] hover:text-[#111111]'
              }`}
            >
              ខ្មែរ
            </button>
          </div>

          {/* Desktop Currency Switch USD / KHR */}
          <div
            role="group"
            aria-label="Currency selector"
            className="hidden items-center border border-[#E7EAE7] text-[11px] font-medium lg:flex"
          >
            <button
              type="button"
              onClick={() => setCurrency('USD')}
              aria-pressed={currency === 'USD'}
              className={`px-2 py-1 transition-colors ${
                currency === 'USD'
                  ? 'bg-[#164A36] text-white'
                  : 'bg-white text-[#5F665F] hover:text-[#111111]'
              }`}
            >
              USD
            </button>
            <button
              type="button"
              onClick={() => setCurrency('KHR')}
              aria-pressed={currency === 'KHR'}
              className={`px-2 py-1 transition-colors ${
                currency === 'KHR'
                  ? 'bg-[#164A36] text-white'
                  : 'bg-white text-[#5F665F] hover:text-[#111111]'
              }`}
            >
              KHR
            </button>
          </div>

          {/* Search Toggle (Visible on Mobile & Desktop) */}
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label="Toggle search bar"
            className="inline-flex h-10 w-10 items-center justify-center text-[#111111] transition-colors hover:text-[#164A36]"
          >
            {searchOpen ? <X className="h-[18px] w-[18px]" /> : <Search className="h-[18px] w-[18px]" />}
          </button>

          {/* Desktop Account Link */}
          <Link
            to={user ? '/my-account' : '/login'}
            aria-label={t.nav.account}
            className="hidden h-10 w-10 items-center justify-center text-[#111111] transition-colors hover:text-[#164A36] lg:inline-flex"
          >
            <User className="h-[18px] w-[18px]" />
          </Link>

          {/* Desktop Wishlist Link */}
          <Link
            to="/wishlist"
            aria-label={t.nav.wishlist}
            className="relative hidden h-10 w-10 items-center justify-center text-[#111111] transition-colors hover:text-[#164A36] lg:inline-flex"
          >
            <Heart className="h-[18px] w-[18px]" />
            {wishlistCount > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#2F7655] px-1 text-[10px] font-semibold text-white">
                {wishlistCount}
              </span>
            )}
          </Link>

          {/* Cart Link (Visible on Mobile & Desktop) */}
          <Link
            to="/cart"
            aria-label={`${t.nav.cart} (${cartCount})`}
            className="relative inline-flex h-10 w-10 items-center justify-center text-[#111111] transition-colors hover:text-[#164A36]"
          >
            <ShoppingBag className="h-[18px] w-[18px]" />
            <span
              data-testid="cart-badge-count"
              className="absolute right-1 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#164A36] px-1 text-[10px] font-semibold text-white transition-transform duration-200"
            >
              {cartCount}
            </span>
          </Link>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex h-10 w-10 items-center justify-center text-[#111111] transition-colors hover:text-[#164A36] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </Container>

      {/* Expandable Search Bar */}
      {searchOpen && (
        <div className="border-t border-[#E7EAE7] bg-[#FAFBFA] py-3.5">
          <Container>
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#858B85]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.nav.searchPlaceholder}
                  autoFocus
                  className="h-11 w-full border border-[#E7EAE7] bg-white pl-10 pr-4 text-sm text-[#111111] placeholder:text-[#858B85] focus:border-[#164A36] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="h-11 bg-[#164A36] px-6 text-xs font-medium uppercase tracking-wider text-white transition-colors hover:bg-[#103D2D]"
              >
                {t.shop.search}
              </button>
            </form>
          </Container>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      <Drawer
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title="NOVATREND"
        side="right"
      >
        <div className="flex flex-col gap-6">
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.nav.searchPlaceholder}
              className="h-10 flex-1 border border-[#E7EAE7] px-3 text-sm text-[#111111] focus:border-[#164A36] focus:outline-none"
            />
            <button
              type="submit"
              className="bg-[#164A36] px-3.5 text-xs font-medium uppercase text-white"
            >
              Go
            </button>
          </form>

          <nav aria-label="Mobile Navigation" className="flex flex-col divide-y divide-[#E7EAE7]">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={`py-3 text-sm font-medium transition-colors ${
                  isNavItemActive(item.to) ? 'text-[#164A36]' : 'text-[#111111] hover:text-[#164A36]'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/wishlist"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between py-3 text-sm font-medium text-[#111111] hover:text-[#164A36]"
            >
              <span>{t.nav.wishlist}</span>
              {wishlistCount > 0 && (
                <span className="bg-[#F1F6F3] px-2 py-0.5 text-xs font-medium text-[#164A36]">
                  {wishlistCount}
                </span>
              )}
            </Link>
            <Link
              to="/track-order"
              onClick={() => setMobileMenuOpen(false)}
              className="py-3 text-sm font-medium text-[#111111] hover:text-[#164A36]"
            >
              {t.announcement.trackOrder}
            </Link>
          </nav>

          {/* Mobile Language & Currency Controls */}
          <div className="space-y-3 border-t border-[#E7EAE7] pt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#5F665F]">Language</span>
              <div className="flex border border-[#E7EAE7]">
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`px-3 py-1 font-medium ${
                    language === 'en' ? 'bg-[#164A36] text-white' : 'bg-white text-[#111111]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('km')}
                  className={`px-3 py-1 font-medium ${
                    language === 'km' ? 'bg-[#164A36] text-white' : 'bg-white text-[#111111]'
                  }`}
                >
                  ភាសាខ្មែរ
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#5F665F]">Currency</span>
              <div className="flex border border-[#E7EAE7]">
                <button
                  type="button"
                  onClick={() => setCurrency('USD')}
                  className={`px-3 py-1 font-medium ${
                    currency === 'USD' ? 'bg-[#164A36] text-white' : 'bg-white text-[#111111]'
                  }`}
                >
                  USD ($)
                </button>
                <button
                  type="button"
                  onClick={() => setCurrency('KHR')}
                  className={`px-3 py-1 font-medium ${
                    currency === 'KHR' ? 'bg-[#164A36] text-white' : 'bg-white text-[#111111]'
                  }`}
                >
                  KHR (៛)
                </button>
              </div>
            </div>
          </div>

          <div className="border-t border-[#E7EAE7] pt-4">
            <Link
              to={user ? '/my-account' : '/login'}
              onClick={() => setMobileMenuOpen(false)}
              className="block w-full bg-[#164A36] py-3 text-center text-xs font-medium uppercase tracking-wider text-white transition-colors hover:bg-[#103D2D]"
            >
              {user ? t.nav.myAccount : t.nav.signIn}
            </Link>
          </div>
        </div>
      </Drawer>
    </header>
  );
}

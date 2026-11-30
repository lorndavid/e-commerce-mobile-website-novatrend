import { useState, type FormEvent } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Search,
  Heart,
  ShoppingBag,
  User,
  Menu,
  X,
} from 'lucide-react';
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
    <header className="sticky top-0 z-40 border-b border-[#E8EAE5] bg-white/95 backdrop-blur-sm">
      <Container className="flex h-16 items-center justify-between gap-4 lg:h-20">
        {/* Left: Mobile Menu Trigger + Brand Logo */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex h-10 w-10 items-center justify-center text-[#171A17] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link
            to="/"
            className="flex flex-col leading-none tracking-tight text-[#164A36]"
          >
            <span className="text-xl font-bold tracking-[0.14em] uppercase sm:text-2xl">
              NOVATREND
            </span>
            <span className="mt-0.5 text-[9px] font-medium tracking-[0.24em] text-[#686E68] uppercase">
              CAMBODIA BEAUTY
            </span>
          </Link>
        </div>

        {/* Center: Desktop Navigation */}
        <nav aria-label="Main Navigation" className="hidden items-center gap-6 lg:flex xl:gap-7">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `relative py-1 text-xs font-medium uppercase tracking-[0.08em] transition-colors ${
                  isActive && !item.to.includes('?')
                    ? 'text-[#164A36] after:absolute after:bottom-0 after:left-0 after:h-[1.5px] after:w-full after:bg-[#164A36]'
                    : 'text-[#171A17] hover:text-[#164A36]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Right: Utilities (Search, Lang, Currency, Account, Wishlist, Cart) */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Language Switch EN / KH */}
          <div
            role="group"
            aria-label="Language selector"
            className="hidden items-center border border-[#E8EAE5] text-[11px] font-semibold sm:flex"
          >
            <button
              type="button"
              onClick={() => setLanguage('en')}
              aria-pressed={language === 'en'}
              className={`px-2 py-1 transition-colors ${
                language === 'en'
                  ? 'bg-[#164A36] text-white'
                  : 'bg-white text-[#686E68] hover:text-[#171A17]'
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
                  : 'bg-white text-[#686E68] hover:text-[#171A17]'
              }`}
            >
              ខ្មែរ
            </button>
          </div>

          {/* Currency Switch USD / KHR */}
          <div
            role="group"
            aria-label="Currency selector"
            className="hidden items-center border border-[#E8EAE5] text-[11px] font-semibold sm:flex"
          >
            <button
              type="button"
              onClick={() => setCurrency('USD')}
              aria-pressed={currency === 'USD'}
              className={`px-2 py-1 transition-colors ${
                currency === 'USD'
                  ? 'bg-[#164A36] text-white'
                  : 'bg-white text-[#686E68] hover:text-[#171A17]'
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
                  : 'bg-white text-[#686E68] hover:text-[#171A17]'
              }`}
            >
              KHR
            </button>
          </div>

          {/* Search Toggle */}
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label="Toggle search bar"
            className="inline-flex h-10 w-10 items-center justify-center text-[#171A17] transition-colors hover:text-[#164A36]"
          >
            {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
          </button>

          {/* Account Link */}
          <Link
            to={user ? '/my-account' : '/login'}
            aria-label={t.nav.account}
            className="inline-flex h-10 w-10 items-center justify-center text-[#171A17] transition-colors hover:text-[#164A36]"
          >
            <User className="h-5 w-5" />
          </Link>

          {/* Wishlist Link */}
          <Link
            to="/wishlist"
            aria-label={t.nav.wishlist}
            className="relative inline-flex h-10 w-10 items-center justify-center text-[#171A17] transition-colors hover:text-[#164A36]"
          >
            <Heart className="h-5 w-5" />
            {wishlistCount > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#2F7655] px-1 text-[10px] font-bold text-white">
                {wishlistCount}
              </span>
            )}
          </Link>

          {/* Cart Link */}
          <Link
            to="/cart"
            aria-label={`${t.nav.cart} (${cartCount})`}
            className="relative inline-flex h-10 w-10 items-center justify-center text-[#171A17] transition-colors hover:text-[#164A36]"
          >
            <ShoppingBag className="h-5 w-5" />
            <span
              data-testid="cart-badge-count"
              className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#164A36] px-1 text-[10px] font-bold text-white"
            >
              {cartCount}
            </span>
          </Link>
        </div>
      </Container>

      {/* Expandable Search Bar */}
      {searchOpen && (
        <div className="border-t border-[#E8EAE5] bg-[#F8F8F4] py-3.5">
          <Container>
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#929892]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.nav.searchPlaceholder}
                  autoFocus
                  className="h-11 w-full border border-[#E8EAE5] bg-white pl-10 pr-4 text-sm text-[#171A17] placeholder:text-[#929892] focus:border-[#164A36] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="h-11 bg-[#164A36] px-6 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-[#103D2D]"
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
        side="left"
      >
        <div className="flex flex-col gap-6">
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.nav.searchPlaceholder}
              className="h-10 flex-1 border border-[#E8EAE5] px-3 text-sm"
            />
            <button
              type="submit"
              className="bg-[#164A36] px-3.5 text-xs font-semibold uppercase text-white"
            >
              Go
            </button>
          </form>

          <nav aria-label="Mobile Navigation" className="flex flex-col divide-y divide-[#E8EAE5]">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className="py-3 text-sm font-medium text-[#171A17] transition-colors hover:text-[#164A36]"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Mobile Language & Currency Controls */}
          <div className="space-y-3 border-t border-[#E8EAE5] pt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#686E68]">Language</span>
              <div className="flex border border-[#E8EAE5]">
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`px-3 py-1 font-semibold ${
                    language === 'en' ? 'bg-[#164A36] text-white' : 'bg-white text-[#171A17]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('km')}
                  className={`px-3 py-1 font-semibold ${
                    language === 'km' ? 'bg-[#164A36] text-white' : 'bg-white text-[#171A17]'
                  }`}
                >
                  ភាសាខ្មែរ
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#686E68]">Currency</span>
              <div className="flex border border-[#E8EAE5]">
                <button
                  type="button"
                  onClick={() => setCurrency('USD')}
                  className={`px-3 py-1 font-semibold ${
                    currency === 'USD' ? 'bg-[#164A36] text-white' : 'bg-white text-[#171A17]'
                  }`}
                >
                  USD ($)
                </button>
                <button
                  type="button"
                  onClick={() => setCurrency('KHR')}
                  className={`px-3 py-1 font-semibold ${
                    currency === 'KHR' ? 'bg-[#164A36] text-white' : 'bg-white text-[#171A17]'
                  }`}
                >
                  KHR (៛)
                </button>
              </div>
            </div>
          </div>

          <div className="border-t border-[#E8EAE5] pt-4">
            <Link
              to={user ? '/my-account' : '/login'}
              onClick={() => setMobileMenuOpen(false)}
              className="block w-full bg-[#164A36] py-3 text-center text-xs font-semibold uppercase tracking-wider text-white"
            >
              {user ? t.nav.myAccount : t.nav.signIn}
            </Link>
          </div>
        </div>
      </Drawer>
    </header>
  );
}

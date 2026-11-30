import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, ShieldCheck } from 'lucide-react';
import { Container } from '../common/Container';
import { useTranslation } from '../../hooks/useTranslation';
import { useToastStore } from '../../stores/toast-store';

export function Footer() {
  const { t } = useTranslation();
  const pushToast = useToastStore((s) => s.pushToast);
  const [email, setEmail] = useState('');

  const handleNewsletter = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    pushToast({
      type: 'success',
      title: t.home.newsletterSuccess,
      description: email,
    });
    setEmail('');
  };

  return (
    <footer className="border-t border-[#E7EAE7] bg-[#FAFBFA] text-[#111111]">
      <Container className="py-14 lg:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Col 1: Brand Identity & Contact */}
          <div className="lg:col-span-4">
            <Link to="/" className="inline-block text-lg font-semibold tracking-[0.18em] text-[#164A36]">
              NOVATREND
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#5F665F]">
              {t.footer.Tagline}
            </p>
            <div className="mt-5 space-y-2 text-xs text-[#5F665F]">
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#164A36]" />
                <span>Street 51, Boeung Keng Kang 1, Phnom Penh, Cambodia</span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-[#164A36]" />
                <span>+855 (0) 23 999 888</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[#164A36]" />
                <span>concierge@novatrend.com.kh</span>
              </p>
            </div>
          </div>

          {/* Col 2: Shop Links */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#111111]">
              {t.footer.shopHeading}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#5F665F]">
              <li>
                <Link to="/shop" className="transition-colors hover:text-[#164A36]">
                  {t.nav.shop}
                </Link>
              </li>
              <li>
                <Link to="/brands" className="transition-colors hover:text-[#164A36]">
                  {t.nav.brands}
                </Link>
              </li>
              <li>
                <Link to="/shop?category=skincare" className="transition-colors hover:text-[#164A36]">
                  {t.nav.skincare}
                </Link>
              </li>
              <li>
                <Link to="/shop?category=makeup-cosmetics" className="transition-colors hover:text-[#164A36]">
                  {t.nav.makeup}
                </Link>
              </li>
              <li>
                <Link to="/shop?sort=newest" className="transition-colors hover:text-[#164A36]">
                  {t.nav.newArrivals}
                </Link>
              </li>
              <li>
                <Link to="/shop?is_featured=true" className="transition-colors hover:text-[#164A36]">
                  {t.nav.bestSellers}
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Customer Care & Policies */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#111111]">
              {t.footer.companyHeading}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#5F665F]">
              <li>
                <Link to="/about" className="transition-colors hover:text-[#164A36]">
                  {t.footer.aboutUs}
                </Link>
              </li>
              <li>
                <Link to="/contact" className="transition-colors hover:text-[#164A36]">
                  {t.footer.contactUs}
                </Link>
              </li>
              <li>
                <Link to="/track-order" className="transition-colors hover:text-[#164A36]">
                  {t.announcement.trackOrder}
                </Link>
              </li>
              <li>
                <Link to="/policies/shipping" className="transition-colors hover:text-[#164A36]">
                  {t.footer.shippingPolicy}
                </Link>
              </li>
              <li>
                <Link to="/policies/returns" className="transition-colors hover:text-[#164A36]">
                  {t.footer.returnPolicy}
                </Link>
              </li>
              <li>
                <Link to="/policies/privacy" className="transition-colors hover:text-[#164A36]">
                  {t.footer.privacyPolicy}
                </Link>
              </li>
              <li>
                <Link to="/policies/terms" className="transition-colors hover:text-[#164A36]">
                  {t.footer.termsOfService}
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Newsletter & Payment Methods */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#111111]">
              {t.home.newsletterTitle}
            </h3>
            <p className="mt-3 text-xs leading-relaxed text-[#5F665F]">
              {t.home.newsletterSubtitle}
            </p>
            <form onSubmit={handleNewsletter} className="mt-4 flex flex-col gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.home.newsletterPlaceholder}
                aria-label={t.home.newsletterPlaceholder}
                className="h-10 border border-[#E7EAE7] bg-white px-3 text-xs text-[#111111] placeholder:text-[#858B85] focus:border-[#164A36] focus:outline-none"
              />
              <button
                type="submit"
                className="h-10 bg-[#164A36] px-4 text-xs font-medium uppercase tracking-wider text-white transition-colors hover:bg-[#103D2D]"
              >
                {t.home.newsletterCta}
              </button>
            </form>

            <div className="mt-6 border-t border-[#E7EAE7] pt-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#5F665F]">
                Supported Cambodia Payments
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-medium text-[#111111]">
                <span className="border border-[#E7EAE7] bg-white px-2.5 py-1">ABA PayWay</span>
                <span className="border border-[#E7EAE7] bg-white px-2.5 py-1">Bakong KHQR</span>
                <span className="border border-[#E7EAE7] bg-white px-2.5 py-1">Bank Transfer</span>
                <span className="border border-[#E7EAE7] bg-white px-2.5 py-1">Cash on Delivery</span>
              </div>
            </div>
          </div>
        </div>
      </Container>

      <div className="border-t border-[#E7EAE7] bg-white py-4">
        <Container className="flex flex-col items-center justify-between gap-2 text-xs text-[#5F665F] sm:flex-row">
          <p>
            © {new Date().getFullYear()} NovaTrend Beauty Cambodia. {t.footer.rights}
          </p>
          <p className="flex items-center gap-1.5 text-[11px]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#164A36]" />
            <span>FEFO Batch-Controlled Inventory • USD & KHR Supported</span>
          </p>
        </Container>
      </div>
    </footer>
  );
}

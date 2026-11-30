import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, ShieldCheck } from 'lucide-react';
import { Container } from '../common/Container';
import { useTranslation } from '../../hooks/useTranslation';

export function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="border-t border-[#E7EAE7] bg-[#FAFBFA] text-[#111111]">
      <Container className="py-9 lg:py-11">
        <div className="grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-12">
          {/* Col 1: Brand Identity & Contact */}
          <div className="lg:col-span-4">
            <Link to="/" className="inline-block text-base font-semibold tracking-[0.16em] text-[#164A36]">
              NOVATREND
            </Link>
            <p className="mt-2.5 max-w-sm text-xs leading-relaxed text-[#5F665F]">
              {t.footer.Tagline}
            </p>
            <div className="mt-4 space-y-1.5 text-xs text-[#5F665F]">
              <p className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-[#164A36]" />
                <span>Street 51, Boeung Keng Kang 1, Phnom Penh, Cambodia</span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-[#164A36]" />
                <span>+855 (0) 23 999 888</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-[#164A36]" />
                <span>concierge@novatrend.com.kh</span>
              </p>
            </div>
          </div>

          {/* Col 2: Shop Links */}
          <div className="lg:col-span-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#111111]">
              {t.footer.shopHeading}
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[#5F665F]">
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
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#111111]">
              {t.footer.companyHeading}
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[#5F665F]">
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

          {/* Col 4: Supported Payment Methods */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#111111]">
              Supported Cambodia Payments
            </h3>
            <div className="mt-4 flex flex-wrap gap-1.5 text-[11px] font-medium text-[#111111]">
                <span className="rounded-full border border-[#E7EAE7] bg-white px-3 py-1">ABA PayWay</span>
                <span className="rounded-full border border-[#E7EAE7] bg-white px-3 py-1">Bakong KHQR</span>
                <span className="rounded-full border border-[#E7EAE7] bg-white px-3 py-1">Bank Transfer</span>
                <span className="rounded-full border border-[#E7EAE7] bg-white px-3 py-1">Cash on Delivery</span>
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
            <span>FEFO Batch-Controlled Inventory • USD Pricing</span>
          </p>
        </Container>
      </div>
    </footer>
  );
}

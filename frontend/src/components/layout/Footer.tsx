import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react';
import { Container } from '../common/Container';
import { NovaBrandWordmark } from '../brand/NovaBrandWordmark';
import { useTranslation } from '../../hooks/useTranslation';
import { useRestrainedParallax } from '../../hooks/useGsapReveal';
import { handleImageFallback } from '../../utils/visuals';
import { productApi } from '../../services/product-api';

const FOOTER_SHOWCASE_BANNER = '/images/footer-novatrend-ritual.jpg';

const ABA_BADGE_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHYAAABGCAYAAAAZ3WC8AAAACXBIWXMAAAsTAAALEwEAmpwYAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAOdEVYdFNvZnR3YXJlAEZpZ21hnrGWYwAABXBJREFUeAHtnUFs21QYx7+4XaGrGEVakXqApgck2kvX9MLG0NohrYIdknFCFLFOiHMzwWGIQxMxCSQ0kV5BiPRQVC40O4A0DlvKRm8rAYl1J9rusgNI6w60kwYJ/jty+/zi1HYUY/fT95OS2i/2s+W/v//73udUSZDO25fGzfcMGUaaKJEkIcbUKlSjCj2u5mnx0w31k8TuUibbS0/1zJotWRIOHrVqgTp28lQsbGG1LixEPXL4hrl6jIQDjBnBxvYExDWsdUSqiMoAU8N/u2etJXrzUpK6OtZJ4EM1MWFQZyJHAi+MfzKGmf2OkMAMI40xVsZWdiSSBgksEWGZIsIyRYRligjLFBGWKSIsU0RYpoiwTBFhmSLCMkWEZYoIyxQRlikiLFNEWKYYVKttksCNikEJKpHAiwSErRoiLDcSh/Id9NtPGzRyCv/r8BIJDKjN0fzHi/XkyejMme8VEg46FTK6cljoqK+WH9Hoq9+aiVQ3SeQeUMxINbouUDGn/JS3ynQuSdXHOar/SqX8BGmssWY0JTLMPKl4uax+8h/PQu2eQaPBwQAAAABJRU5ErkJggg==';

const KHQR_BADGE_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHYAAABGCAYAAAAZ3WC8AAAACXBIWXMAAAsTAAALEwEAmpwYAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAOdEVYdFNvZnR3YXJlAEZpZ21hnrGWYwAABQ5JREFUeAHtnU9sFFUYwL/3WsqfsktJ/ZMUYrbRhGKM9oBytSZ4kxJIvOhB40UuhAv1AEqReBAvLRe4GDjYI6TtxQPG9ijBw5oYsUmTbQ0FNUJot1jo7s7jfbPM8Dow3dnZN9PdL98vaTvTfX2d6W/ee9/3zTYjIEAh98a7IOGQFHJQ7+aAaVqUgrwAlXec0pneuT/nzNeEt1HI5bqkzJwGIY4D03ooNeI4bVpw/j7uumKrUrNTeq8fmNZFj2DHkQMoV+J+daSy1JZHO5SyctrdLPT15WSpowAMGRzhDEhZ2jQMDC0ceUiCEm8BQwq9vg5KXlsJIiAngSEJiyUKiyUKiyUKiyUKiyUKiyUKiyUKiyUKiyUKiyUKiyUKiyUKiyUKiyUKiyUKiyVKO1jgldnf/O0HVyfg7tBXoW3bdvXAy2PfQ/vuHv97d7/4Eh5cmYzVn8eW/fvgJd2v3+eQ7vPq5Jo22WOfQ/aTj0FmMxCH8q3bsKyPZ+n8xUjtN+tj2n7kIGx+523/fJ2lIjy8fgNWrk09c3w2sSI2KlGkJkXXqROu1EbA4+46dhSUllO8PBbaDoV2f3t2zXl64EW17cB77scO3dfi+QuJCE5tKt5Iqcj2I4Ngi851+kJZwfMMA9t0nzsLXSdPgG1SGbEbLRWRmafTb3nhNtzTUzV+jQKOwJ2nhvw+zL5MUOoOPd2bVKfcCVi9OeOO1nb9t9iqR2vn4YN+m+yn1Znk/jffgS0SF9sMUoPg+vvo+q+R25dvTbpSdp4cCm2D52lKxYvm348+c9dlk9U/ZuB/LRunYIwJUDSCcvGYVn6aAhskOhU3o1SkEnGkmpS0kPV48eKIvx0m1QRf+/uDD92R7IGzgsjEC+yCJDZim1VqEC9yfR5Ll8agdHOmVhduRN6xd4+/X0uqB0bI/x09Dj3TP7r7+LfCvmyM2kTEtopUBKNclBtGlFRr64EBfxtTmShSPbAtRsXemrvt/YHmFGtbKuaA3ee+rtlOZrOwUXTs7fO3MViql4e/3PDF4vnawLrYLfvXHpibpzUwUvECad9tL1VJAmEUPFYjTN1BzJ+JWzwJYl2sUyyuSQc6Dw/CshYbJ2BpFWSDAQ+u43+9Zvd/46yLXbn2s1437vihP444nJr/0QFFHLmYAixfmajZruP1PZBpsLJEiUSCJ5x+ERtyywsLkUpulYV9LNYgsXTHptwkWbr8A4SFXXHWy+eB6+YLF0b8YgRSz82EOCRaeWoFuRjFRolkKzrnjAvmq/d0ZmBWmjDNQpKSm/hNAJS7aBy8J7dtV+0ieVLE+d0Y4Cw2IAHzVbdwYVzQKDcbqC3bIpW7O80mF2+pYd64SVeLqulU+IdZ4gueR72kKTe1+7Fh0/IdXS9VxfjTXFTMNMy7XRYVs8CC54EBXbDvqHhyk56WU31rTNjItVX4Xo/ipTGIizvCjXpysOCCt+XqIY2Rm/p7noJyMf9MQ673e8sxg7agXBO8aOrtO2m5Yv7VNxUw5OB3KRKFxRKFxRKFxRKFxRKFxRKFxRKFxRKFxRKFxRKFxRKFxRKFxRKFxRKFxRKFxRKFxRJFKoB5YEiBjx+V+tM4MKQQIPISpMNiieE44ozsnf19Wm+PAkOF0d65/JwbPDkVOYwPlQWmtcEHA6NLeBIV4xOC8UnBwCO3lRn1nvaMOyL4aqGvPydLzrBSol8IxY8gbWIUiHml1DhIOd47m582X3sMp6RA5DZ8tKMAAAAASUVORK5CYII=';

export function Footer() {
  const { t } = useTranslation();
  const footerRef = useRef<HTMLElement>(null);
  const { data: homeData } = useQuery({
    queryKey: ['home'],
    queryFn: productApi.getHome,
    enabled: false,
  });

  useRestrainedParallax(footerRef, []);

  const closingTag = homeData?.cms?.closing_tag?.trim() || 'GLOW STARTS HERE';
  const closingHeadline =
    homeData?.cms?.closing_headline?.trim() ||
    'Gentle botanical care backed by verified batch freshness.';

  return (
    <footer ref={footerRef} className="border-t border-[#E7EBE7] bg-[#0A261B] text-white">
      {/* Editorial Botanical Ritual Closing Banner */}
      <div className="relative flex min-h-[430px] flex-col justify-between overflow-hidden pt-8 sm:min-h-[520px] sm:pt-14">
        <div className="pointer-events-none absolute -inset-x-3 top-0 -bottom-6 z-0">
          <img
            src={FOOTER_SHOWCASE_BANNER}
            alt="NovaTrend Botanical Skincare Ritual"
            loading="lazy"
            onError={handleImageFallback}
            className="nt-cinema-bg h-full w-full origin-top object-cover object-[50%_6%]"
          />
        </div>

        <div
          aria-hidden="true"
          className="nt-light-sweep pointer-events-none absolute -inset-y-16 left-1/3 z-1 w-1/3 bg-gradient-to-r from-transparent via-white/12 to-transparent blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-1 bg-[radial-gradient(circle_at_50%_30%,transparent_24%,rgba(8,29,20,0.68)_88%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-1 h-72 bg-gradient-to-t from-[#071B13] via-[#092419]/88 to-transparent"
        />

        <Container className="relative z-10 flex flex-1 flex-col justify-between pb-24 md:pb-6">
          <div className="flex items-center justify-between gap-3">
            <NovaBrandWordmark theme="dark" />
            <div className="flex items-center gap-2 text-xs text-white/85">
              <span>Phnom Penh, Cambodia</span>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 items-end gap-7 sm:mt-20 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8ED6B3]">
                {closingTag}
              </p>
              <h2 className="mt-2 text-2xl font-bold leading-[1.2] tracking-[-0.02em] text-white sm:text-3xl">
                {closingHeadline}
              </h2>
              <p className="mt-2.5 max-w-md text-[13px] leading-relaxed text-[#F1F6F3]/85 sm:text-xs">
                {t.footer.Tagline}
              </p>
            </div>

            <div className="hidden lg:col-span-3 lg:block" />

            <div className="space-y-4 lg:col-span-4">
              <div className="space-y-3">
                <Link
                  to="/shop"
                  state={{ scrollToTop: true }}
                  className="group flex min-h-[42px] items-center justify-between border-b border-white/35 pb-2 text-sm font-medium tracking-wide text-white transition-colors hover:border-white sm:min-h-0 sm:text-xs"
                >
                  <span>Explore Complete Collection</span>
                  <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:h-3.5 sm:w-3.5" />
                </Link>
                <Link
                  to="/track-order"
                  className="group flex min-h-[42px] items-center justify-between border-b border-white/20 pb-2 text-sm font-medium tracking-wide text-[#F1F6F3]/90 transition-colors hover:border-white hover:text-white sm:min-h-0 sm:text-xs"
                >
                  <span>{t.announcement.trackOrder}</span>
                  <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:h-3.5 sm:w-3.5" />
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <span className="whitespace-nowrap text-xs font-semibold uppercase tracking-[0.12em] text-[#F1F6F3]/90 sm:text-[11px]">
                  We Accept
                </span>
                <div className="flex items-center gap-2.5">
                  <img
                    src={ABA_BADGE_DATA_URL}
                    alt="ABA"
                    className="h-7 w-auto object-contain"
                  />
                  <img
                    src={KHQR_BADGE_DATA_URL}
                    alt="PayKHQR"
                    className="h-7 w-auto object-contain"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Crawl-Friendly Categories & Customer Sitelinks + Legal Row */}
          <div className="mt-8 border-t border-white/15 pt-5 sm:mt-10">
            <nav
              aria-label="Popular Categories"
              className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-white/10 pb-4 text-xs text-white/80"
            >
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8ED6B3]">
                Categories
              </span>
              <Link to="/shop?category=skincare" state={{ scrollToTop: true }} className="transition-colors hover:text-white">
                Skincare
              </Link>
              <Link to="/shop?category=serums-essences" state={{ scrollToTop: true }} className="transition-colors hover:text-white">
                Serums &amp; Essences
              </Link>
              <Link to="/shop?category=cleansers-toners" state={{ scrollToTop: true }} className="transition-colors hover:text-white">
                Cleansers &amp; Toners
              </Link>
              <Link to="/shop?category=moisturizers" state={{ scrollToTop: true }} className="transition-colors hover:text-white">
                Moisturizers
              </Link>
              <Link to="/shop?category=sunscreen-spf" state={{ scrollToTop: true }} className="transition-colors hover:text-white">
                Sunscreen &amp; SPF
              </Link>
              <Link to="/shop?category=makeup-cosmetics" state={{ scrollToTop: true }} className="transition-colors hover:text-white">
                Makeup &amp; Cosmetics
              </Link>
            </nav>

            <nav
              aria-label="Footer Quick Links"
              className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-[13px] font-medium text-white/90 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-5 sm:text-xs"
            >
              <Link to="/" state={{ scrollToTop: true }} className="py-0.5 transition-colors hover:text-[#8ED6B3]">
                {t.nav.home}
              </Link>
              <Link to="/shop" state={{ scrollToTop: true }} className="py-0.5 transition-colors hover:text-[#8ED6B3]">
                {t.nav.shop}
              </Link>
              <Link to="/brands" state={{ scrollToTop: true }} className="py-0.5 transition-colors hover:text-[#8ED6B3]">
                {t.nav.brands}
              </Link>
              <Link to="/login" state={{ scrollToTop: true }} className="py-0.5 transition-colors hover:text-[#8ED6B3]">
                Login
              </Link>
              <Link to="/cart" state={{ scrollToTop: true }} className="py-0.5 transition-colors hover:text-[#8ED6B3]">
                Shopping Bag
              </Link>
              <Link to="/track-order" state={{ scrollToTop: true }} className="py-0.5 transition-colors hover:text-[#8ED6B3]">
                {t.announcement.trackOrder}
              </Link>
              <Link to="/about" className="py-0.5 transition-colors hover:text-[#8ED6B3]">
                {t.footer.aboutUs}
              </Link>
              <Link to="/contact" className="py-0.5 transition-colors hover:text-[#8ED6B3]">
                {t.footer.contactUs}
              </Link>
              <Link to="/policies/shipping" className="py-0.5 transition-colors hover:text-[#8ED6B3]">
                {t.footer.shippingPolicy}
              </Link>
              <Link to="/policies/returns" className="py-0.5 transition-colors hover:text-[#8ED6B3]">
                {t.footer.returnPolicy}
              </Link>
            </nav>

            <div className="mt-5 flex flex-col items-start justify-between gap-2.5 border-t border-white/10 pt-4 text-xs text-white/75 sm:flex-row sm:items-center sm:text-[11px]">
              <p>© {new Date().getFullYear()} NovaTrend Skin. {t.footer.rights}</p>
              <div className="flex items-center gap-4">
                <Link to="/policies/terms" className="transition-colors hover:text-white">
                  {t.footer.termsOfService}
                </Link>
                <Link to="/policies/privacy" className="transition-colors hover:text-white">
                  {t.footer.privacyPolicy}
                </Link>
              </div>
            </div>
          </div>
        </Container>
      </div>
    </footer>
  );
}

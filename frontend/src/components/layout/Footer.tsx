import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { Container } from '../common/Container';
import { useTranslation } from '../../hooks/useTranslation';
import { useRestrainedParallax, useScrollReveal } from '../../hooks/useGsapReveal';
import { handleImageFallback } from '../../utils/visuals';

const FOOTER_SHOWCASE_BANNER = '/images/footer-novatrend-ritual.jpg';

const ABA_BADGE_DATA_URL =
  'data:image/png;base64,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';

const KHQR_BADGE_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHYAAABGCAYAAAAZ3WC8AAAACXBIWXMAAAsTAAALEwEAmpwYAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAOdEVYdFNvZnR3YXJlAEZpZ21hnrGWYwAABQ5JREFUeAHtnU9sFFUYwL/3WsqfsktJ/ZMUYrbRhGKM9oBytSZ4kxJIvOhB40UuhAv1AEqReBAvLRe4GDjYI6TtxQPG9ijBw5oYsUmTbQ0FNUJot1jo7s7jfbPM8Dow3dnZN9PdL98vaTvTfX2d6W/ee9/3zTYjIEAh98a7IOGQFHJQ7+aAaVqUgrwAlXec0pneuT/nzNeEt1HI5bqkzJwGIY4D03ooNeI4bVpw/j7uumKrUrNTeq8fmNZFj2DHkQMoV+J+daSy1JZHO5SyctrdLPT15WSpowAMGRzhDEhZ2jQMDC0ceUiCEm8BQwq9vg5KXlsJIiAngSEJiyUKiyUKiyUKiyUKiyUKiyUKiyUKiyUKiyUKiyUKiyUKiyUKiyUKiyUKiyUKiyVKO1jgldnf/O0HVyfg7tBXoW3bdvXAy2PfQ/vuHv97d7/4Eh5cmYzVn8eW/fvgJd2v3+eQ7vPq5Jo22WOfQ/aTj0FmMxCH8q3bsKyPZ+n8xUjtN+tj2n7kIGx+523/fJ2lIjy8fgNWrk09c3w2sSI2KlGkJkXXqROu1EbA4+46dhSUllO8PBbaDoV2f3t2zXl64EW17cB77scO3dfi+QuJCE5tKt5Iqcj2I4Ngi851+kJZwfMMA9t0nzsLXSdPgG1SGbEbLRWRmafTb3nhNtzTUzV+jQKOwJ2nhvw+zL5MUOoOPd2bVKfcCVi9OeOO1nb9t9iqR2vn4YN+m+yn1Znk/jffgS0SF9sMUoPg+vvo+q+R25dvTbpSdp4cCm2D52lKxYvm348+c9dlk9U/ZuB/LRunYIwJUDSCcvGYVn6aAhskOhU3o1SkEnGkmpS0kPV48eKIvx0m1QRf+/uDD92R7IGzgsjEC+yCJDZim1VqEC9yfR5Ll8agdHOmVhduRN6xd4+/X0uqB0bI/x09Dj3TP7r7+LfCvmyM2kTEtopUBKNclBtGlFRr64EBfxtTmShSPbAtRsXemrvt/YHmFGtbKuaA3ee+rtlOZrOwUXTs7fO3MViql4e/3PDF4vnawLrYLfvXHpibpzUwUvECad9tL1VJAmEUPFYjTN1BzJ+JWzwJYl2sUyyuSQc6Dw/CshYbJ2BpFWSDAQ+u43+9Zvd/46yLXbn2s1437vihP444nJr/0QFFHLmYAixfmajZruP1PZBpsLJEiUSCJ5x+ERtyywsLkUpulYV9LNYgsXTHptwkWbr8A4SFXXHWy+eB6+YLF0b8YgRSz82EOCRaeWoFuRjFRolkKzrnjAvmq/d0ZmBWmjDNQpKSm/hNAJS7aBy8J7dtV+0ieVLE+d0Y4Cw2IAHzVbdwYVzQKDcbqC3bIpW7O80mF2+pYd64SVeLqulU+IdZ4gueR72kKTe1+7Fh0/IdXS9VxfjTXFTMNMy7XRYVs8CC54EBXbDvqHhyk56WU31rTNjItVX4Xo/ipTGIizvCjXpysOCCt+XqIY2Rm/p7noJyMf9MQ673e8sxg7agXBO8aOrtO2m5Yv7VNxUw5OB3KRKFxRKFxRKFxRKFxRKFxRKFxRKFxRKFxRKFxRKFxRKFxRKFxRKFxRKFxRKFxRKFxRJFKoB5YEiBjx+V+tM4MKQQIPISpMNiieE44ozsnf19Wm+PAkOF0d65/JwbPDkVOYwPlQWmtcEHA6NLeBIV4xOC8UnBwCO3lRn1nvaMOyL4aqGvPydLzrBSol8IxY8gbWIUiHml1DhIOd47m582X3sMp6RA5DZ8tKMAAAAASUVORK5CYII=';

export function Footer() {
  const { t } = useTranslation();
  const footerRef = useRef<HTMLElement>(null);

  useScrollReveal(footerRef, []);
  useRestrainedParallax(footerRef, []);

  return (
    <footer ref={footerRef} className="border-t border-[#164A36]/25 bg-[#0D3223] text-white">
      {/* Full-Bleed Cinematic Editorial Closing Stage matching video frames 00:18 - 00:22 */}
      <div className="relative flex min-h-[540px] flex-col justify-between overflow-hidden pt-12 sm:min-h-[620px] sm:pt-16 lg:min-h-[680px]">
        {/* Full-Bleed Animated Studio Backdrop (Model Presenting Golden NOVATREND Serum) */}
        <div className="pointer-events-none absolute -inset-3 z-0">
          <img
            data-parallax="22"
            src={FOOTER_SHOWCASE_BANNER}
            alt="NovaTrend Custom Crafted Skincare Ritual"
            loading="lazy"
            onError={handleImageFallback}
            className="nt-cinema-bg h-full w-full object-cover object-[50%_18%]"
          />
        </div>

        {/* Soft Studio Light Shimmer + Edge Readability Vignettes */}
        <div
          aria-hidden="true"
          className="nt-light-sweep pointer-events-none absolute -inset-y-16 left-1/3 z-1 w-1/3 bg-gradient-to-r from-transparent via-white/18 to-transparent blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-1 bg-[radial-gradient(circle_at_50%_36%,transparent_24%,rgba(9,32,23,0.62)_85%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-1 h-56 bg-gradient-to-t from-[#081F16]/92 via-[#0D3223]/48 to-transparent"
        />

        <Container className="relative z-10 flex flex-1 flex-col justify-between">
          {/* Top Row: Follow Us on Top-Left (matching 00:18-00:19) */}
          <div data-reveal className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-[#F1F6F3]/90">Follow Us</p>
              <div className="mt-2.5 flex items-center gap-2">
                {[
                  { label: 'f', href: '/about', title: 'Facebook' },
                  { label: 'IG', href: '/about', title: 'Instagram' },
                  { label: 'X', href: '/about', title: 'X' },
                  { label: 'KH', href: '/contact', title: 'Cambodia Concierge' },
                ].map((item) => (
                  <Link
                    key={item.label}
                    to={item.href}
                    aria-label={item.title}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-white/35 bg-white/8 text-[11px] font-semibold text-white backdrop-blur-xs transition-colors hover:border-white hover:bg-white hover:text-[#164A36]"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* Lower-Middle Split: Left Headline + Open Center Model Stage + Right Actions & We Accept */}
          <div
            data-reveal
            className="mt-28 grid grid-cols-1 items-end gap-8 sm:mt-36 lg:mt-44 lg:grid-cols-12"
          >
            {/* Left Column: Ritual Headline */}
            <div className="lg:col-span-5">
              <h2 className="font-display text-3xl font-bold uppercase leading-[0.95] tracking-wide text-white drop-shadow-[0_4px_18px_rgba(8,31,22,0.5)] sm:text-4xl lg:text-[44px]">
                GLOW BRIGHTER WITH
                <br />A CUSTOM CRAFTED
                <br />
                SKINCARE RITUAL
              </h2>
            </div>

            {/* Center Spacer preserving unobstructed view of model & serum bottle */}
            <div className="hidden lg:col-span-3 lg:block" />

            {/* Right Column: Direct Catalog Link + Inline Transparent "We Accept" */}
            <div className="space-y-5 lg:col-span-4">
              <Link
                to="/shop"
                className="group flex items-center justify-between border-b border-white/55 pb-2.5 text-xs font-medium tracking-wide text-white transition-colors hover:border-white"
              >
                <span>Explore Complete Catalog</span>
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>

              <div className="flex flex-wrap items-center gap-3 bg-transparent">
                <span className="whitespace-nowrap text-xs font-semibold uppercase tracking-[0.14em] text-[#F1F6F3]/90">
                  We Accept
                </span>
                <div className="flex items-center gap-2.5">
                  <img
                    src={ABA_BADGE_DATA_URL}
                    alt="ABA"
                    className="h-8 w-auto object-contain"
                  />
                  <img
                    src={KHQR_BADGE_DATA_URL}
                    alt="PayKHQR"
                    className="h-8 w-auto object-contain"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 5-Link Navigation Bar above Giant Wordmark (matching video frame 00:20 - 00:21) */}
          <div className="mt-8 grid grid-cols-2 gap-3 border-t border-white/20 pt-5 text-xs font-medium text-[#F1F6F3] sm:grid-cols-5">
            <Link to="/" className="inline-flex items-center gap-1 transition-colors hover:text-white">
              <span>{t.nav.home}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1 transition-colors hover:text-white"
            >
              <span>{t.nav.shop}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/shop?category=skincare"
              className="inline-flex items-center gap-1 transition-colors hover:text-white"
            >
              <span>Solutions</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/about"
              className="inline-flex items-center gap-1 transition-colors hover:text-white"
            >
              <span>{t.footer.aboutUs}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center gap-1 transition-colors hover:text-white"
            >
              <span>{t.footer.contactUs}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Container>

        {/* Giant Edge-to-Edge Display Brand Wordmark matching "SOFTCARE" in video 00:20-00:21 */}
        <div
          data-reveal
          className="pointer-events-none relative z-10 select-none overflow-hidden px-2 pt-2"
        >
          <p
            aria-hidden="true"
            className="font-display text-center text-[17.5vw] font-extrabold uppercase leading-[0.78] tracking-[-0.025em] text-white drop-shadow-[0_6px_24px_rgba(8,31,22,0.5)] sm:text-[15.5vw] lg:text-[196px]"
          >
            NOVATREND
          </p>
        </div>
      </div>

      {/* Bottom Legal & Policy Strip */}
      <div className="border-t border-white/15 bg-[#081F16] py-3.5 text-[11px] text-[#F1F6F3]/75">
        <Container className="flex flex-col items-center justify-between gap-2 sm:flex-row">
          <p>
            © {new Date().getFullYear()} NovaTrend Beauty Cambodia. {t.footer.rights}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/policies/terms" className="hover:text-white">
              {t.footer.termsOfService}
            </Link>
            <Link to="/policies/privacy" className="hover:text-white">
              {t.footer.privacyPolicy}
            </Link>
            <Link to="/policies/shipping" className="hover:text-white">
              {t.footer.shippingPolicy}
            </Link>
            <span className="inline-flex items-center gap-1 text-[#F1F6F3]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>FEFO • USD</span>
            </span>
          </div>
        </Container>
      </div>
    </footer>
  );
}

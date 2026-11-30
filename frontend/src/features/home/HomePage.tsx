import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Truck,
  CalendarClock,
  BookOpen,
} from 'lucide-react';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { ProductGrid } from '../../components/product/ProductGrid';
import { ProductGridSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { productApi } from '../../services/product-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { resolveCategoryImage } from '../../utils/visuals';
import { useTranslation } from '../../hooks/useTranslation';
import { useGsapReveal } from '../../hooks/useGsapReveal';
import { useToastStore } from '../../stores/toast-store';

export function HomePage() {
  const { t } = useTranslation();
  const pushToast = useToastStore((s) => s.pushToast);
  const pageRef = useRef<HTMLDivElement>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['home'],
    queryFn: () => productApi.getHome(),
  });

  useGsapReveal(pageRef, [Boolean(data)]);

  const flattenedCategories =
    data?.categories?.flatMap((cat) => [cat, ...(cat.children ?? [])]) ?? [];

  const handleNewsletterSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    pushToast({
      type: 'success',
      title: t.home.newsletterSuccess,
      description: newsletterEmail,
    });
    setNewsletterEmail('');
  };

  return (
    <div ref={pageRef}>
      <PageMeta
        title="International Beauty, Skincare & Cosmetics"
        description="Authentic international skincare and cosmetics in Cambodia. Batch-verified inventory with FEFO expiry protection."
      />

      {/* 1. HERO CAMPAIGN SECTION */}
      <section className="border-b border-[#E8EAE5] bg-[#F4F1E9]">
        <Container className="py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div data-gsap-reveal className="lg:col-span-6">
              <p className="inline-flex items-center gap-2 border border-[#164A36]/20 bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#164A36]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t.home.heroTag}</span>
              </p>

              <h1 className="mt-5 text-3xl font-semibold leading-[1.15] tracking-tight text-[#171A17] sm:text-4xl lg:text-5xl">
                {t.home.heroTitle}
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#686E68]">
                {t.home.heroSubtitle}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to="/shop"
                  className="inline-flex h-12 items-center gap-2.5 bg-[#164A36] px-7 text-xs font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#103D2D]"
                >
                  <span>{t.home.shopNow}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/brands"
                  className="inline-flex h-12 items-center border border-[#171A17] bg-transparent px-7 text-xs font-semibold uppercase tracking-[0.12em] text-[#171A17] transition-colors hover:bg-[#171A17] hover:text-white"
                >
                  {t.home.exploreBrands}
                </Link>
              </div>
            </div>

            <div data-gsap-reveal className="lg:col-span-6">
              <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#E8EAE5] bg-white">
                <img
                  src="https://images.unsplash.com/photo-1612817288484-6f916006741a?auto=format&fit=crop&w=1400&q=85"
                  alt="NovaTrend Cambodia International Skincare Campaign"
                  className="h-full w-full object-cover object-center"
                />
                <div className="absolute bottom-4 left-4 right-4 border border-[#E8EAE5] bg-white/95 p-4 backdrop-blur-sm sm:right-auto sm:max-w-xs">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-[#164A36]">
                    FEFO BATCH ASSURANCE
                  </p>
                  <p className="mt-1 text-xs text-[#686E68]">
                    Every skincare bottle is batch-logged with verified expiry dates before dispatch.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 2. BRAND HIGHLIGHTS */}
      <section className="border-b border-[#E8EAE5] bg-white py-12 lg:py-16">
        <Container>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-[#171A17] sm:text-2xl">
                {t.home.brandsTitle}
              </h2>
              <p className="mt-1 text-sm text-[#686E68]">{t.home.brandsSubtitle}</p>
            </div>
            <Link
              to="/brands"
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#164A36] hover:underline"
            >
              <span>{t.home.viewAllBrands}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {(data?.featured_brands ?? []).map((brand) => (
              <Link
                key={brand.id}
                to={`/brands/${brand.slug}`}
                className="group flex flex-col justify-between border border-[#E8EAE5] bg-[#F8F8F4] p-5 transition-colors hover:border-[#164A36] hover:bg-white"
              >
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-[#686E68]">
                    {brand.country}
                  </span>
                  <h3 className="mt-1.5 text-base font-semibold tracking-tight text-[#171A17] group-hover:text-[#164A36]">
                    {brand.name.replace(' (Dev Sample)', '')}
                  </h3>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#164A36]">
                  <span>View Collection</span>
                  <ArrowRight className="h-3 w-3" />
                </span>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      {/* 3. SHOP BY CATEGORY */}
      <section className="border-b border-[#E8EAE5] bg-[#F8F8F4] py-14 lg:py-18">
        <Container>
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-[#171A17] sm:text-2xl">
              {t.home.categoriesTitle}
            </h2>
            <p className="mt-1 text-sm text-[#686E68]">{t.home.categoriesSubtitle}</p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {flattenedCategories.slice(0, 4).map((category) => (
              <Link
                key={category.id}
                to={`/shop?category=${category.slug}`}
                className="group relative flex flex-col overflow-hidden border border-[#E8EAE5] bg-white"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#F4F1E9]">
                  <img
                    src={resolveCategoryImage(category.slug, category.image)}
                    alt={category.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex items-center justify-between p-4">
                  <div>
                    <h3 className="text-sm font-semibold text-[#171A17] group-hover:text-[#164A36]">
                      {category.name}
                    </h3>
                    {category.description && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-[#686E68]">
                        {category.description}
                      </p>
                    )}
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#164A36]" />
                </div>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      {/* 4. BEST SELLERS / FEATURED ESSENTIALS */}
      <section className="border-b border-[#E8EAE5] bg-white py-14 lg:py-18">
        <Container>
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-[#171A17] sm:text-2xl">
                {t.home.bestSellersTitle}
              </h2>
              <p className="mt-1 text-sm text-[#686E68]">{t.home.bestSellersSubtitle}</p>
            </div>
            <Link
              to="/shop?is_featured=true"
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#164A36] hover:underline"
            >
              <span>{t.home.shopNow}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {isLoading ? (
            <ProductGridSkeleton count={4} />
          ) : isError ? (
            <ErrorState message={extractApiErrorMessage(error)} onRetry={() => refetch()} />
          ) : (
            <ProductGrid
              products={
                data?.featured_products && data.featured_products.length > 0
                  ? data.featured_products
                  : data?.new_arrivals ?? []
              }
            />
          )}
        </Container>
      </section>

      {/* 5. NEW ARRIVALS */}
      <section className="border-b border-[#E8EAE5] bg-[#F8F8F4] py-14 lg:py-18">
        <Container>
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-[#171A17] sm:text-2xl">
                {t.home.newArrivalsTitle}
              </h2>
              <p className="mt-1 text-sm text-[#686E68]">{t.home.newArrivalsSubtitle}</p>
            </div>
            <Link
              to="/shop?sort=newest"
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#164A36] hover:underline"
            >
              <span>{t.nav.newArrivals}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {isLoading ? (
            <ProductGridSkeleton count={4} />
          ) : isError ? (
            <ErrorState message={extractApiErrorMessage(error)} onRetry={() => refetch()} />
          ) : (
            <ProductGrid products={data?.new_arrivals ?? []} />
          )}
        </Container>
      </section>

      {/* 6. FEATURED SKINCARE COLLECTION & PROMOTIONAL CAMPAIGN */}
      <section className="border-b border-[#E8EAE5] bg-white py-14 lg:py-18">
        <Container>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Skincare Collection Banner */}
            <div className="flex flex-col justify-between border border-[#E8EAE5] bg-[#F4F1E9] p-8 sm:p-10 lg:col-span-7">
              <div>
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#164A36]">
                  {t.home.skincareCollectionTag}
                </span>
                <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[#171A17] sm:text-3xl">
                  {t.home.skincareCollectionTitle}
                </h2>
                <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#686E68]">
                  {t.home.skincareCollectionText}
                </p>
              </div>
              <div className="mt-8">
                <Link
                  to="/shop?category=skincare"
                  className="inline-flex h-11 items-center gap-2 bg-[#164A36] px-6 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-[#103D2D]"
                >
                  <span>{t.home.exploreSkincare}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Promotional Campaign Card */}
            <div className="flex flex-col justify-between bg-[#103D2D] p-8 text-white sm:p-10 lg:col-span-5">
              <div>
                <span className="inline-block border border-white/25 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-[#F4F1E9]">
                  {t.home.promoTag}
                </span>
                <h2 className="mt-4 text-2xl font-semibold tracking-tight">
                  {t.home.promoTitle}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#F4F1E9]/85">
                  {t.home.promoSubtitle}
                </p>
              </div>
              <div className="mt-8 flex items-center justify-between border-t border-white/15 pt-5">
                <div>
                  <span className="text-[10px] uppercase tracking-widest text-[#F4F1E9]/70">
                    COUPON CODE
                  </span>
                  <p className="font-mono text-lg font-bold tracking-wider text-white">
                    WELCOME10
                  </p>
                </div>
                <Link
                  to="/shop"
                  className="bg-white px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#103D2D] transition-colors hover:bg-[#F4F1E9]"
                >
                  {t.home.shopNow}
                </Link>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 7. BEAUTY BENEFITS / TRUST SECTION */}
      <section className="border-b border-[#E8EAE5] bg-[#F8F8F4] py-14 lg:py-16">
        <Container>
          <h2 className="text-center text-xl font-semibold tracking-tight text-[#171A17] sm:text-2xl">
            {t.home.trustTitle}
          </h2>
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="border border-[#E8EAE5] bg-white p-6">
              <ShieldCheck className="h-7 w-7 text-[#164A36]" />
              <h3 className="mt-4 text-base font-semibold text-[#171A17]">{t.home.trust1Title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#686E68]">{t.home.trust1Desc}</p>
            </div>
            <div className="border border-[#E8EAE5] bg-white p-6">
              <CalendarClock className="h-7 w-7 text-[#164A36]" />
              <h3 className="mt-4 text-base font-semibold text-[#171A17]">{t.home.trust2Title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#686E68]">{t.home.trust2Desc}</p>
            </div>
            <div className="border border-[#E8EAE5] bg-white p-6">
              <Truck className="h-7 w-7 text-[#164A36]" />
              <h3 className="mt-4 text-base font-semibold text-[#171A17]">{t.home.trust3Title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#686E68]">{t.home.trust3Desc}</p>
            </div>
          </div>
        </Container>
      </section>

      {/* 8. EDITORIAL BEAUTY CONTENT & NEWSLETTER */}
      <section className="bg-white py-14 lg:py-18">
        <Container>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#164A36]">
                <BookOpen className="h-3.5 w-3.5" />
                <span>{t.home.editorialTag}</span>
              </span>
              <h2 className="mt-2 text-xl font-semibold tracking-tight text-[#171A17] sm:text-2xl">
                {t.home.editorialTitle}
              </h2>

              <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
                <article className="border border-[#E8EAE5] bg-[#F8F8F4] p-6">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-[#2F7655]">
                    HYDRATION SCIENCE
                  </span>
                  <h3 className="mt-2 text-base font-semibold text-[#171A17]">
                    {t.home.editorial1Title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#686E68]">
                    {t.home.editorial1Desc}
                  </p>
                  <Link
                    to="/shop?skin_concern=dryness"
                    className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#164A36]"
                  >
                    <span>Shop Hydrating Serums</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </article>

                <article className="border border-[#E8EAE5] bg-[#F8F8F4] p-6">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-[#2F7655]">
                    UV PROTECTION
                  </span>
                  <h3 className="mt-2 text-base font-semibold text-[#171A17]">
                    {t.home.editorial2Title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#686E68]">
                    {t.home.editorial2Desc}
                  </p>
                  <Link
                    to="/shop?category=sunscreen-spf"
                    className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#164A36]"
                  >
                    <span>Shop Daily SPF</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </article>
              </div>
            </div>

            <div className="flex flex-col justify-center border border-[#E8EAE5] bg-[#F4F1E9] p-8 lg:col-span-5">
              <h3 className="text-lg font-semibold text-[#171A17]">{t.home.newsletterTitle}</h3>
              <p className="mt-2 text-sm text-[#686E68]">{t.home.newsletterSubtitle}</p>
              <form onSubmit={handleNewsletterSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder={t.home.newsletterPlaceholder}
                  aria-label={t.home.newsletterPlaceholder}
                  className="h-11 flex-1 border border-[#E8EAE5] bg-white px-3.5 text-sm text-[#171A17] focus:border-[#164A36] focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-11 bg-[#164A36] px-6 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-[#103D2D]"
                >
                  {t.home.newsletterCta}
                </button>
              </form>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}

import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, PackageCheck, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { productApi } from '../../services/product-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { useTranslation } from '../../hooks/useTranslation';
import { useCurrency } from '../../hooks/useCurrency';
import { useHeroEntrance, useRestrainedParallax, useScrollReveal } from '../../hooks/useGsapReveal';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { ProductGrid } from '../../components/product/ProductGrid';
import { ErrorState } from '../../components/feedback/ErrorState';
import { ProductGridSkeleton } from '../../components/feedback/LoadingSkeleton';
import {
  cleanCatalogLabel,
  handleImageFallback,
  resolveCategoryImage,
  resolveProductImage,
} from '../../utils/visuals';

const EDITORIAL_COLLECTION_IMAGE =
  'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=900&q=80';

export function HomePage() {
  const { t } = useTranslation();
  const { formatPrice } = useCurrency();
  const pageRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['home'],
    queryFn: () => productApi.getHome(),
  });

  useHeroEntrance(heroRef, []);
  useScrollReveal(pageRef, [Boolean(data)]);
  useRestrainedParallax(pageRef, [Boolean(data)]);

  const heroPicks = (
    data?.featured_products?.length ? data.featured_products : data?.new_arrivals ?? []
  ).slice(0, 2);

  const displayCategories = (() => {
    const roots = data?.categories ?? [];
    const flattened = roots.flatMap((cat) => [cat, ...(cat.children ?? [])]);
    const unique = flattened.filter(
      (cat, idx, arr) => arr.findIndex((other) => other.slug === cat.slug) === idx
    );
    return unique.slice(0, 8);
  })();

  return (
    <div ref={pageRef} className="bg-white text-[#111111]">
      <PageMeta
        title="Authentic International Beauty & Skincare in Cambodia"
        description={t.home.heroSubtitle}
      />

      {/* Modern Compact Beauty Hero + Curated Product Spotlight */}
      <section
        ref={heroRef}
        className="border-b border-[#E7EAE7] bg-gradient-to-b from-[#F1F6F3]/65 via-white to-white"
      >
        <Container className="py-7 sm:py-9 lg:py-10">
          <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-10">
            <div className="space-y-4 lg:col-span-6">
              <span
                data-hero-stagger
                className="inline-flex items-center gap-1.5 rounded-full border border-[#164A36]/15 bg-[#F1F6F3] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#164A36]"
              >
                <Sparkles className="h-3 w-3" />
                <span>{t.home.heroTag}</span>
              </span>

              <h1
                data-hero-stagger
                className="text-2xl font-semibold leading-[1.15] tracking-[-0.025em] text-[#111111] sm:text-3xl lg:text-[36px]"
              >
                {t.home.heroTitle}
              </h1>

              <p
                data-hero-stagger
                className="max-w-md text-xs leading-relaxed text-[#5F665F] sm:text-sm"
              >
                {t.home.heroSubtitle}
              </p>

              <div data-hero-stagger className="flex flex-wrap items-center gap-2.5 pt-0.5">
                <Link
                  to="/shop"
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[#164A36] px-6 text-[11px] font-medium uppercase tracking-[0.1em] text-white shadow-sm transition-all hover:bg-[#103D2D] hover:shadow"
                >
                  <span>{t.home.shopNow}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  to="/brands"
                  className="inline-flex h-10 items-center rounded-full border border-[#E7EAE7] bg-white px-5 text-[11px] font-medium uppercase tracking-[0.1em] text-[#111111] transition-colors hover:border-[#164A36] hover:text-[#164A36]"
                >
                  {t.home.exploreBrands}
                </Link>
              </div>

              <div
                data-hero-stagger
                className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#E7EAE7]/80 pt-3.5 text-[11px] text-[#5F665F]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#164A36]" />
                  <span>{t.home.trust1Title}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <PackageCheck className="h-3.5 w-3.5 text-[#164A36]" />
                  <span>{t.home.trust2Title}</span>
                </span>
              </div>
            </div>

            {/* Compact Live Featured Product Spotlight */}
            <div data-hero-media className="space-y-3 lg:col-span-6">
              {isLoading ? (
                <div className="grid grid-cols-2 gap-3">
                  {[0, 1].map((idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-[#E7EAE7] bg-white p-2.5 shadow-sm"
                    >
                      <div className="aspect-[4/3] animate-pulse rounded-xl bg-[#FAFBFA]" />
                      <div className="mt-2.5 space-y-1.5 px-1">
                        <div className="h-2.5 w-16 animate-pulse rounded bg-[#E7EAE7]" />
                        <div className="h-3.5 w-full animate-pulse rounded bg-[#E7EAE7]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : heroPicks.length > 0 ? (
                <div className="grid grid-cols-2 gap-3">
                  {heroPicks.map((item, idx) => {
                    const variant =
                      item.variants?.find((v) => v.in_stock && v.available_quantity > 0) ??
                      item.variants?.[0];
                    const imgUrl = resolveProductImage(item, variant?.id);
                    const priceText = variant
                      ? formatPrice(variant.pricing ?? variant.effective_price)
                      : null;

                    return (
                      <Link
                        key={item.id}
                        to={`/products/${item.slug}`}
                        className="group flex flex-col overflow-hidden rounded-2xl border border-[#E7EAE7] bg-white p-2.5 shadow-[0_8px_24px_-16px_rgba(17,17,17,0.14)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#164A36]/40 hover:shadow-[0_14px_28px_-14px_rgba(22,74,54,0.2)]"
                      >
                        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#FAFBFA]">
                          <img
                            src={imgUrl}
                            alt={cleanCatalogLabel(item.name)}
                            onError={handleImageFallback}
                            className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.05]"
                          />
                          <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-[#164A36] shadow-sm backdrop-blur-sm">
                            {idx === 0 ? 'Editor Pick' : 'Best Seller'}
                          </span>
                          {priceText && (
                            <span className="absolute right-2 top-2 rounded-full bg-[#111111]/85 px-2 py-0.5 text-[10px] font-semibold text-white">
                              {priceText}
                            </span>
                          )}
                        </div>

                        <div className="px-1 pb-0.5 pt-2.5">
                          {item.brand && (
                            <p className="truncate text-[9px] font-medium uppercase tracking-[0.1em] text-[#5F665F]">
                              {cleanCatalogLabel(item.brand.name)}
                            </p>
                          )}
                          <div className="mt-0.5 flex items-center justify-between gap-2">
                            <p className="truncate text-xs font-medium text-[#111111] transition-colors group-hover:text-[#164A36]">
                              {cleanCatalogLabel(item.name)}
                            </p>
                            <ArrowRight className="h-3 w-3 shrink-0 text-[#858B85] transition-transform group-hover:translate-x-0.5 group-hover:text-[#164A36]" />
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7EAE7] bg-white px-3.5 py-2">
                <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#5F665F]">
                  Quick Browse
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <Link
                    to="/shop?category=skincare"
                    className="rounded-full border border-[#E7EAE7] bg-[#FAFBFA] px-2.5 py-1 text-[11px] font-medium text-[#111111] transition-colors hover:border-[#164A36] hover:bg-[#F1F6F3] hover:text-[#164A36]"
                  >
                    {t.nav.skincare}
                  </Link>
                  <Link
                    to="/shop?category=makeup-cosmetics"
                    className="rounded-full border border-[#E7EAE7] bg-[#FAFBFA] px-2.5 py-1 text-[11px] font-medium text-[#111111] transition-colors hover:border-[#164A36] hover:bg-[#F1F6F3] hover:text-[#164A36]"
                  >
                    {t.nav.makeup}
                  </Link>
                  <Link
                    to="/shop?sort=newest"
                    className="rounded-full border border-[#E7EAE7] bg-[#FAFBFA] px-2.5 py-1 text-[11px] font-medium text-[#111111] transition-colors hover:border-[#164A36] hover:bg-[#F1F6F3] hover:text-[#164A36]"
                  >
                    {t.nav.newArrivals}
                  </Link>
                  <Link
                    to="/shop?is_featured=true"
                    className="rounded-full border border-[#E7EAE7] bg-[#FAFBFA] px-2.5 py-1 text-[11px] font-medium text-[#111111] transition-colors hover:border-[#164A36] hover:bg-[#F1F6F3] hover:text-[#164A36]"
                  >
                    {t.nav.bestSellers}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* International Beauty Brands */}
      {data && data.featured_brands.length > 0 && (
        <section className="border-b border-[#E7EAE7] bg-[#FAFBFA]/70 py-7 sm:py-9">
          <Container>
            <div
              data-reveal
              className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between"
            >
              <div>
                <h2 className="text-lg font-semibold tracking-[-0.02em] text-[#111111] sm:text-xl">
                  {t.home.brandsTitle}
                </h2>
                <p className="mt-1 text-xs text-[#5F665F]">{t.home.brandsSubtitle}</p>
              </div>
              <Link
                to="/brands"
                className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium uppercase tracking-[0.1em] text-[#164A36] transition-colors hover:bg-[#F1F6F3]"
              >
                {t.home.viewAllBrands}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div
              data-reveal-grid
              className={`grid grid-cols-2 gap-3 sm:grid-cols-3 ${
                data.featured_brands.length === 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-6'
              }`}
            >
              {data.featured_brands.map((brand) => (
                <Link
                  key={brand.id}
                  data-reveal-item
                  to={`/brands/${brand.slug}`}
                  className="group flex min-h-[68px] flex-col items-center justify-center rounded-xl border border-[#E7EAE7] bg-white px-3 py-3 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-[#164A36]/50 hover:bg-[#F1F6F3]/40 hover:shadow-sm"
                >
                  <span className="text-xs font-medium tracking-wide text-[#111111] transition-colors group-hover:text-[#164A36]">
                    {cleanCatalogLabel(brand.name)}
                  </span>
                  <span className="mt-1 text-[10px] uppercase tracking-[0.1em] text-[#858B85]">
                    {brand.country}
                  </span>
                </Link>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* Shop by Category */}
      {displayCategories.length > 0 && (
        <section className="border-b border-[#E7EAE7] bg-white py-8 sm:py-10">
          <Container>
            <div
              data-reveal
              className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between"
            >
              <div>
                <h2 className="text-lg font-semibold tracking-[-0.02em] text-[#111111] sm:text-xl">
                  {t.home.categoriesTitle}
                </h2>
                <p className="mt-1 max-w-xl text-xs text-[#5F665F]">
                  {t.home.categoriesSubtitle}
                </p>
              </div>
              <Link
                to="/shop"
                className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium uppercase tracking-[0.1em] text-[#164A36] transition-colors hover:bg-[#F1F6F3]"
              >
                {t.home.viewAll}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div
              data-reveal-grid
              className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
            >
              {displayCategories.map((cat) => (
                <Link
                  key={cat.id}
                  data-reveal-item
                  to={`/shop?category=${encodeURIComponent(cat.slug)}`}
                  className="group block overflow-hidden rounded-xl border border-[#E7EAE7] bg-white transition-all duration-300 hover:-translate-y-0.5 hover:border-[#164A36]/40 hover:shadow-[0_10px_24px_-12px_rgba(22,74,54,0.16)]"
                >
                  <div className="aspect-[16/10] overflow-hidden bg-[#FAFBFA]">
                    <img
                      src={resolveCategoryImage(cat.slug, cat.image)}
                      alt={cat.name}
                      loading="lazy"
                      onError={handleImageFallback}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                    />
                  </div>
                  <div className="flex items-center justify-between border-t border-[#E7EAE7] px-3.5 py-2.5">
                    <span className="truncate text-xs font-medium text-[#111111] transition-colors group-hover:text-[#164A36]">
                      {cat.name}
                    </span>
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FAFBFA] text-[#858B85] transition-colors group-hover:bg-[#F1F6F3] group-hover:text-[#164A36]">
                      <ArrowRight className="h-3 w-3 transition-transform duration-300 group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* Customer Favorites / Featured Products */}
      <section className="border-b border-[#E7EAE7] bg-[#FAFBFA]/70 py-8 sm:py-10">
        <Container>
          <div
            data-reveal
            className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between"
          >
            <div>
              <h2 className="text-lg font-semibold tracking-[-0.02em] text-[#111111] sm:text-xl">
                {t.home.bestSellersTitle}
              </h2>
              <p className="mt-1 text-xs text-[#5F665F]">{t.home.bestSellersSubtitle}</p>
            </div>
            <Link
              to="/shop?sort=featured"
              className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium uppercase tracking-[0.1em] text-[#164A36] transition-colors hover:bg-[#F1F6F3]"
            >
              {t.home.viewAll}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {isLoading ? (
            <ProductGridSkeleton count={4} />
          ) : isError ? (
            <ErrorState message={extractApiErrorMessage(error)} onRetry={() => refetch()} />
          ) : (
            <div data-reveal-grid>
              <ProductGrid products={data?.featured_products ?? []} />
            </div>
          )}
        </Container>
      </section>

      {/* Editorial Collection Split + Subtle Forest Offer */}
      <section className="border-b border-[#E7EAE7] bg-white py-8 sm:py-10">
        <Container>
          <div className="grid grid-cols-1 items-center gap-6 rounded-2xl border border-[#E7EAE7] bg-[#F1F6F3]/50 p-5 sm:p-7 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-5">
              <div
                data-reveal-image
                className="aspect-[16/10] overflow-hidden rounded-xl border border-[#E7EAE7] bg-white shadow-sm"
              >
                <img
                  data-parallax="14"
                  src={EDITORIAL_COLLECTION_IMAGE}
                  alt={t.home.skincareCollectionTitle}
                  loading="lazy"
                  onError={handleImageFallback}
                  className="h-full w-full object-cover will-change-transform"
                />
              </div>
            </div>

            <div data-reveal className="space-y-4 lg:col-span-7">
              <span className="inline-block rounded-full bg-white px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#2F7655]">
                {t.home.skincareCollectionTag}
              </span>
              <h2 className="text-xl font-semibold leading-tight tracking-[-0.02em] text-[#111111] sm:text-2xl">
                {t.home.skincareCollectionTitle}
              </h2>
              <p className="text-xs leading-relaxed text-[#5F665F] sm:text-sm">
                {t.home.skincareCollectionText}
              </p>

              <div className="rounded-xl border border-[#164A36]/15 bg-white p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#164A36]">
                  {t.home.promoTag}
                </p>
                <p className="mt-1 text-sm font-medium text-[#111111]">{t.home.promoTitle}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#5F665F]">
                  {t.home.promoSubtitle}
                </p>
              </div>

              <div>
                <Link
                  to="/shop?category=skincare"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#164A36] px-5 text-[11px] font-medium uppercase tracking-[0.1em] text-white shadow-sm transition-colors hover:bg-[#103D2D]"
                >
                  {t.home.exploreSkincare}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* Just Arrived */}
      {data && data.new_arrivals.length > 0 && (
        <section className="border-b border-[#E7EAE7] bg-[#FAFBFA]/70 py-8 sm:py-10">
          <Container>
            <div
              data-reveal
              className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between"
            >
              <div>
                <h2 className="text-lg font-semibold tracking-[-0.02em] text-[#111111] sm:text-xl">
                  {t.home.newArrivalsTitle}
                </h2>
                <p className="mt-1 text-xs text-[#5F665F]">{t.home.newArrivalsSubtitle}</p>
              </div>
              <Link
                to="/shop?sort=newest"
                className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium uppercase tracking-[0.1em] text-[#164A36] transition-colors hover:bg-[#F1F6F3]"
              >
                {t.home.viewAll}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div data-reveal-grid>
              <ProductGrid products={data.new_arrivals} />
            </div>
          </Container>
        </section>
      )}

      {/* Authenticity & Operational Trust Section */}
      <section className="border-b border-[#E7EAE7] bg-white py-8 sm:py-10">
        <Container>
          <div data-reveal className="mb-5 max-w-xl">
            <h2 className="text-lg font-semibold tracking-[-0.02em] text-[#111111] sm:text-xl">
              {t.home.trustTitle}
            </h2>
          </div>

          <div data-reveal-grid className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div
              data-reveal-item
              className="rounded-xl border border-[#E7EAE7] bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#164A36]/40 hover:shadow-sm"
            >
              <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#F1F6F3] text-[#164A36]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-medium text-[#111111]">{t.home.trust1Title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5F665F]">{t.home.trust1Desc}</p>
            </div>

            <div
              data-reveal-item
              className="rounded-xl border border-[#E7EAE7] bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#164A36]/40 hover:shadow-sm"
            >
              <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#F1F6F3] text-[#164A36]">
                <PackageCheck className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-medium text-[#111111]">{t.home.trust2Title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5F665F]">{t.home.trust2Desc}</p>
            </div>

            <div
              data-reveal-item
              className="rounded-xl border border-[#E7EAE7] bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#164A36]/40 hover:shadow-sm"
            >
              <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#F1F6F3] text-[#164A36]">
                <Truck className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-medium text-[#111111]">{t.home.trust3Title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5F665F]">{t.home.trust3Desc}</p>
            </div>
          </div>
        </Container>
      </section>

      {/* Beauty Journal Highlights */}
      <section className="border-b border-[#E7EAE7] bg-[#FAFBFA]/70 py-8 sm:py-10">
        <Container>
          <div data-reveal className="mb-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#2F7655]">
              {t.home.editorialTag}
            </p>
            <h2 className="mt-1 text-lg font-semibold tracking-[-0.02em] text-[#111111] sm:text-xl">
              {t.home.editorialTitle}
            </h2>
          </div>

          <div data-reveal-grid className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Link
              data-reveal-item
              to="/shop?category=serums-essences"
              className="group rounded-xl border border-[#E7EAE7] bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#164A36]/40 hover:shadow-sm"
            >
              <span className="inline-block rounded-full bg-[#F1F6F3] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#164A36]">
                01 • HUMIDITY CARE
              </span>
              <h3 className="mt-2.5 text-base font-medium leading-snug text-[#111111] transition-colors group-hover:text-[#164A36]">
                {t.home.editorial1Title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#5F665F]">{t.home.editorial1Desc}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.1em] text-[#164A36]">
                {t.home.exploreSkincare}
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>

            <Link
              data-reveal-item
              to="/shop?category=sunscreen-spf"
              className="group rounded-xl border border-[#E7EAE7] bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#164A36]/40 hover:shadow-sm"
            >
              <span className="inline-block rounded-full bg-[#F1F6F3] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#164A36]">
                02 • UV PROTECTION
              </span>
              <h3 className="mt-2.5 text-base font-medium leading-snug text-[#111111] transition-colors group-hover:text-[#164A36]">
                {t.home.editorial2Title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#5F665F]">{t.home.editorial2Desc}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.1em] text-[#164A36]">
                {t.home.exploreSkincare}
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          </div>
        </Container>
      </section>
    </div>
  );
}

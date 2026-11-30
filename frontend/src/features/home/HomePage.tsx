import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, PackageCheck, ShieldCheck, Truck } from 'lucide-react';
import { productApi } from '../../services/product-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { useTranslation } from '../../hooks/useTranslation';
import { useHeroEntrance, useRestrainedParallax, useScrollReveal } from '../../hooks/useGsapReveal';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { ProductGrid } from '../../components/product/ProductGrid';
import { ErrorState } from '../../components/feedback/ErrorState';
import { ProductGridSkeleton } from '../../components/feedback/LoadingSkeleton';
import { resolveCategoryImage } from '../../utils/visuals';

const HERO_FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1616394584738-fc6e612e71b9?auto=format&fit=crop&w=1200&q=85';
const EDITORIAL_COLLECTION_IMAGE =
  'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=1100&q=85';

export function HomePage() {
  const { t } = useTranslation();
  const pageRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['home'],
    queryFn: () => productApi.getHome(),
  });

  useHeroEntrance(heroRef, []);
  useScrollReveal(pageRef, [Boolean(data)]);
  useRestrainedParallax(pageRef, [Boolean(data)]);

  const heroBanner = data?.banners?.find((b) => b.position === 'hero') ?? data?.banners?.[0];
  const heroImageUrl = heroBanner?.image_url || HERO_FALLBACK_IMAGE;

  const displayCategories = (() => {
    const roots = data?.categories ?? [];
    const flattened = roots.flatMap((cat) => [cat, ...(cat.children ?? [])]);
    const unique = flattened.filter(
      (cat, idx, arr) => arr.findIndex((other) => other.slug === cat.slug) === idx
    );
    return unique.slice(0, 8);
  })();

  const handleNewsletter = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      setSubscribed(true);
      setEmail('');
    }
  };

  return (
    <div ref={pageRef} className="bg-white text-[#111111]">
      <PageMeta
        title="Authentic International Beauty & Skincare in Cambodia"
        description={t.home.heroSubtitle}
      />

      {/* Hero Section */}
      <section ref={heroRef} className="border-b border-[#E7EAE7] bg-white">
        <Container className="py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="space-y-6 lg:col-span-6">
              <p
                data-hero-stagger
                className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#2F7655]"
              >
                {t.home.heroTag}
              </p>

              <h1
                data-hero-stagger
                className="text-3xl font-medium leading-[1.1] tracking-[-0.025em] text-[#111111] sm:text-5xl lg:text-[54px]"
              >
                {t.home.heroTitle}
              </h1>

              <p
                data-hero-stagger
                className="max-w-xl text-base leading-relaxed text-[#5F665F] sm:text-[17px]"
              >
                {t.home.heroSubtitle}
              </p>

              <div data-hero-stagger className="flex flex-wrap items-center gap-3.5 pt-1">
                <Link
                  to="/shop"
                  className="inline-flex items-center gap-2 bg-[#164A36] px-7 py-3.5 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#103D2D]"
                >
                  {t.home.shopNow}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  to="/brands"
                  className="inline-flex items-center gap-2 border border-[#164A36] bg-white px-7 py-3.5 text-xs font-medium uppercase tracking-[0.12em] text-[#164A36] transition-colors hover:bg-[#F1F6F3]"
                >
                  {t.home.exploreBrands}
                </Link>
              </div>

              <div
                data-hero-stagger
                className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#E7EAE7] pt-5 text-xs text-[#5F665F]"
              >
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#164A36]" />
                  {t.home.trust1Title}
                </span>
                <span className="inline-flex items-center gap-2">
                  <PackageCheck className="h-4 w-4 text-[#164A36]" />
                  {t.home.trust2Title}
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div
                data-hero-media
                className="relative aspect-[4/5] overflow-hidden border border-[#E7EAE7] bg-[#FAFBFA] sm:aspect-[5/4] lg:aspect-[4/5]"
              >
                <img
                  data-parallax="18"
                  src={heroImageUrl}
                  alt={heroBanner?.title || t.home.heroTitle}
                  className="h-full w-full object-cover object-center will-change-transform"
                />
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* International Beauty Brands */}
      {data && data.featured_brands.length > 0 && (
        <section className="border-b border-[#E7EAE7] bg-[#FAFBFA] py-14 sm:py-18">
          <Container>
            <div
              data-reveal
              className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
            >
              <div>
                <h2 className="text-2xl font-medium tracking-[-0.02em] text-[#111111] sm:text-3xl">
                  {t.home.brandsTitle}
                </h2>
                <p className="mt-1.5 text-sm text-[#5F665F]">{t.home.brandsSubtitle}</p>
              </div>
              <Link
                to="/brands"
                className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.12em] text-[#164A36] transition-colors hover:text-[#103D2D]"
              >
                {t.home.viewAllBrands}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div
              data-reveal-grid
              className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6"
            >
              {data.featured_brands.map((brand) => (
                <Link
                  key={brand.id}
                  data-reveal-item
                  to={`/brands/${brand.slug}`}
                  className="group flex min-h-[100px] flex-col items-center justify-center border border-[#E7EAE7] bg-white px-4 py-5 text-center transition-colors hover:border-[#164A36] hover:bg-[#F4F7F5]"
                >
                  <span className="text-sm font-medium tracking-wide text-[#111111] transition-colors group-hover:text-[#164A36]">
                    {brand.name}
                  </span>
                  <span className="mt-1.5 text-[11px] uppercase tracking-[0.12em] text-[#858B85]">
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
        <section className="border-b border-[#E7EAE7] bg-white py-16 sm:py-20">
          <Container>
            <div
              data-reveal
              className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
            >
              <div>
                <h2 className="text-2xl font-medium tracking-[-0.02em] text-[#111111] sm:text-3xl">
                  {t.home.categoriesTitle}
                </h2>
                <p className="mt-1.5 max-w-2xl text-sm text-[#5F665F]">
                  {t.home.categoriesSubtitle}
                </p>
              </div>
              <Link
                to="/shop"
                className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.12em] text-[#164A36] transition-colors hover:text-[#103D2D]"
              >
                {t.home.viewAll}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div
              data-reveal-grid
              className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4"
            >
              {displayCategories.map((cat) => (
                <Link
                  key={cat.id}
                  data-reveal-item
                  to={`/shop?category=${encodeURIComponent(cat.slug)}`}
                  className="group block border border-[#E7EAE7] bg-white transition-colors hover:border-[#164A36]"
                >
                  <div className="aspect-[4/5] overflow-hidden bg-[#FAFBFA]">
                    <img
                      src={resolveCategoryImage(cat.slug, cat.image)}
                      alt={cat.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="flex items-center justify-between border-t border-[#E7EAE7] px-4 py-3.5">
                    <span className="text-sm font-medium text-[#111111] transition-colors group-hover:text-[#164A36]">
                      {cat.name}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#858B85] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-[#164A36]" />
                  </div>
                </Link>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* Customer Favorites / Featured Products */}
      <section className="border-b border-[#E7EAE7] bg-[#FAFBFA] py-16 sm:py-20">
        <Container>
          <div
            data-reveal
            className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
          >
            <div>
              <h2 className="text-2xl font-medium tracking-[-0.02em] text-[#111111] sm:text-3xl">
                {t.home.bestSellersTitle}
              </h2>
              <p className="mt-1.5 text-sm text-[#5F665F]">{t.home.bestSellersSubtitle}</p>
            </div>
            <Link
              to="/shop?sort=featured"
              className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.12em] text-[#164A36] transition-colors hover:text-[#103D2D]"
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
      <section className="border-b border-[#E7EAE7] bg-white py-16 sm:py-20">
        <Container>
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-6">
              <div
                data-reveal-image
                className="aspect-[5/4] overflow-hidden border border-[#E7EAE7] bg-[#FAFBFA]"
              >
                <img
                  data-parallax="22"
                  src={EDITORIAL_COLLECTION_IMAGE}
                  alt={t.home.skincareCollectionTitle}
                  loading="lazy"
                  className="h-full w-full object-cover will-change-transform"
                />
              </div>
            </div>

            <div data-reveal className="space-y-6 lg:col-span-6">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#2F7655]">
                {t.home.skincareCollectionTag}
              </p>
              <h2 className="text-3xl font-medium leading-tight tracking-[-0.02em] text-[#111111] sm:text-4xl">
                {t.home.skincareCollectionTitle}
              </h2>
              <p className="text-sm leading-relaxed text-[#5F665F] sm:text-base">
                {t.home.skincareCollectionText}
              </p>

              <div className="border border-[#E7EAE7] bg-[#F1F6F3] p-5">
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#164A36]">
                  {t.home.promoTag}
                </p>
                <p className="mt-1.5 text-base font-medium text-[#111111]">{t.home.promoTitle}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#5F665F]">
                  {t.home.promoSubtitle}
                </p>
              </div>

              <div>
                <Link
                  to="/shop?category=skincare"
                  className="inline-flex items-center gap-2 bg-[#164A36] px-7 py-3.5 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#103D2D]"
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
        <section className="border-b border-[#E7EAE7] bg-[#FAFBFA] py-16 sm:py-20">
          <Container>
            <div
              data-reveal
              className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
            >
              <div>
                <h2 className="text-2xl font-medium tracking-[-0.02em] text-[#111111] sm:text-3xl">
                  {t.home.newArrivalsTitle}
                </h2>
                <p className="mt-1.5 text-sm text-[#5F665F]">{t.home.newArrivalsSubtitle}</p>
              </div>
              <Link
                to="/shop?sort=newest"
                className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.12em] text-[#164A36] transition-colors hover:text-[#103D2D]"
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
      <section className="border-b border-[#E7EAE7] bg-white py-16 sm:py-20">
        <Container>
          <div data-reveal className="mb-10 max-w-2xl">
            <h2 className="text-2xl font-medium tracking-[-0.02em] text-[#111111] sm:text-3xl">
              {t.home.trustTitle}
            </h2>
          </div>

          <div data-reveal-grid className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div data-reveal-item className="border border-[#E7EAE7] bg-white p-7">
              <div className="mb-5 inline-flex h-10 w-10 items-center justify-center bg-[#F1F6F3] text-[#164A36]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="text-base font-medium text-[#111111]">{t.home.trust1Title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5F665F]">{t.home.trust1Desc}</p>
            </div>

            <div data-reveal-item className="border border-[#E7EAE7] bg-white p-7">
              <div className="mb-5 inline-flex h-10 w-10 items-center justify-center bg-[#F1F6F3] text-[#164A36]">
                <PackageCheck className="h-5 w-5" />
              </div>
              <h3 className="text-base font-medium text-[#111111]">{t.home.trust2Title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5F665F]">{t.home.trust2Desc}</p>
            </div>

            <div data-reveal-item className="border border-[#E7EAE7] bg-white p-7">
              <div className="mb-5 inline-flex h-10 w-10 items-center justify-center bg-[#F1F6F3] text-[#164A36]">
                <Truck className="h-5 w-5" />
              </div>
              <h3 className="text-base font-medium text-[#111111]">{t.home.trust3Title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5F665F]">{t.home.trust3Desc}</p>
            </div>
          </div>
        </Container>
      </section>

      {/* Beauty Journal Highlights */}
      <section className="border-b border-[#E7EAE7] bg-[#FAFBFA] py-16 sm:py-20">
        <Container>
          <div data-reveal className="mb-10">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#2F7655]">
              {t.home.editorialTag}
            </p>
            <h2 className="mt-2 text-2xl font-medium tracking-[-0.02em] text-[#111111] sm:text-3xl">
              {t.home.editorialTitle}
            </h2>
          </div>

          <div data-reveal-grid className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Link
              data-reveal-item
              to="/shop?category=serums-essences"
              className="group border border-[#E7EAE7] bg-white p-8 transition-colors hover:border-[#164A36]"
            >
              <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#2F7655]">
                01 • HUMIDITY CARE
              </span>
              <h3 className="mt-3 text-xl font-medium leading-snug text-[#111111] transition-colors group-hover:text-[#164A36]">
                {t.home.editorial1Title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#5F665F]">{t.home.editorial1Desc}</p>
              <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.12em] text-[#164A36]">
                {t.home.exploreSkincare}
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>

            <Link
              data-reveal-item
              to="/shop?category=sunscreen-spf"
              className="group border border-[#E7EAE7] bg-white p-8 transition-colors hover:border-[#164A36]"
            >
              <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#2F7655]">
                02 • UV PROTECTION
              </span>
              <h3 className="mt-3 text-xl font-medium leading-snug text-[#111111] transition-colors group-hover:text-[#164A36]">
                {t.home.editorial2Title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#5F665F]">{t.home.editorial2Desc}</p>
              <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.12em] text-[#164A36]">
                {t.home.exploreSkincare}
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          </div>
        </Container>
      </section>

      {/* Private List Newsletter */}
      <section className="bg-[#F1F6F3] py-16 sm:py-20">
        <Container className="max-w-3xl text-center">
          <div data-reveal className="space-y-4">
            <h2 className="text-2xl font-medium tracking-[-0.02em] text-[#111111] sm:text-3xl">
              {t.home.newsletterTitle}
            </h2>
            <p className="mx-auto max-w-xl text-sm leading-relaxed text-[#5F665F]">
              {t.home.newsletterSubtitle}
            </p>

            {subscribed ? (
              <div className="mx-auto mt-6 inline-flex items-center gap-2 border border-[#164A36] bg-white px-5 py-3 text-sm text-[#164A36]">
                <CheckCircle2 className="h-4 w-4" />
                {t.home.newsletterSuccess}
              </div>
            ) : (
              <form
                onSubmit={handleNewsletter}
                className="mx-auto mt-6 flex max-w-md flex-col gap-3 sm:flex-row"
              >
                <label htmlFor="newsletter-email" className="sr-only">
                  {t.home.newsletterPlaceholder}
                </label>
                <input
                  id="newsletter-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.home.newsletterPlaceholder}
                  className="h-11 flex-1 border border-[#E7EAE7] bg-white px-4 text-sm text-[#111111] placeholder:text-[#858B85] focus:border-[#164A36] focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-11 bg-[#164A36] px-6 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#103D2D]"
                >
                  {t.home.newsletterCta}
                </button>
              </form>
            )}
          </div>
        </Container>
      </section>
    </div>
  );
}

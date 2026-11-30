import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Droplets,
  ShieldCheck,
  ShoppingBag,
  Star,
} from 'lucide-react';
import { productApi } from '../../services/product-api';
import { cartApi } from '../../services/cart-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { useToastStore } from '../../stores/toast-store';
import { useTranslation } from '../../hooks/useTranslation';
import { useCurrency } from '../../hooks/useCurrency';
import {
  useHeroEntrance,
  useRestrainedParallax,
  useScrollReveal,
} from '../../hooks/useGsapReveal';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { WishlistButton } from '../../components/product/WishlistButton';
import { ErrorState } from '../../components/feedback/ErrorState';
import {
  cleanCatalogLabel,
  handleImageFallback,
  resolveProductImage,
} from '../../utils/visuals';
import type { Product } from '../../types/api';

const HERO_STUDIO_BANNER = '/images/hero-novatrend-skin.jpg';
const GLOW_PORTRAIT_IMAGE =
  'https://images.unsplash.com/photo-1596755389378-c31d21fd1273?auto=format&fit=crop&w=950&q=85';
const BENEFITS_MAIN_IMAGE =
  'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=950&q=85';
const BENEFITS_CARD_IMAGE =
  'https://images.unsplash.com/photo-1512290923902-8a9f81dc236c?auto=format&fit=crop&w=800&q=85';

interface FormulaSlide {
  id: string;
  title: string;
  image: string;
  contourMode: 'dot' | 'jawline' | 'cheek';
}

const FORMULA_SLIDES: FormulaSlide[] = [
  {
    id: 'panthenol-b5',
    title: 'Panthenol B5 + Centella Complex',
    image:
      'https://images.unsplash.com/photo-1515377905703-c4788e51af15?auto=format&fit=crop&w=900&q=85',
    contourMode: 'dot',
  },
  {
    id: 'peptide-lift',
    title: 'Bio-Peptide Sculpting Formula',
    image:
      'https://images.unsplash.com/photo-1596755389378-c31d21fd1273?auto=format&fit=crop&w=900&q=85',
    contourMode: 'jawline',
  },
  {
    id: 'ceramide-lock',
    title: 'Multi-Layer Ceramide NP Essence',
    image:
      'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=900&q=85',
    contourMode: 'cheek',
  },
];

interface CustomerReview {
  id: string;
  name: string;
  role: string;
  quote: string;
  avatar: string;
  rating: number;
}

const CUSTOMER_REVIEWS: CustomerReview[] = [
  {
    id: 'rev-1',
    name: 'EMMA CRISTINE',
    role: 'Casual Gym-goer',
    quote:
      'After years of sensitive skin struggles, this gentle, science-backed brand transformed my entire routine.',
    avatar:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=500&q=80',
    rating: 5,
  },
  {
    id: 'rev-2',
    name: 'SAKURA TANAKA',
    role: 'Casual Gym-goer',
    quote:
      'Luxurious texture and scent with real results; dark spots faded, confidence fully restored.',
    avatar:
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=500&q=80',
    rating: 5,
  },
  {
    id: 'rev-3',
    name: 'AIKO MATSUMOTO',
    role: 'Skincare Enthusiast',
    quote:
      'Smoother texture, fewer breakouts, and authentic FEFO batch-verified bottles delivered right to my door.',
    avatar:
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=500&q=80',
    rating: 5,
  },
];

function QuickCartSquareButton({
  variantId,
  inStock,
  productSlug,
}: {
  variantId?: number;
  inStock: boolean;
  productSlug: string;
}) {
  const { t } = useTranslation();
  const pushToast = useToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();
  const [added, setAdded] = useState(false);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!variantId) throw new Error('Variant unavailable');
      return cartApi.addItem(variantId, 1);
    },
    onSuccess: (updatedCart) => {
      queryClient.setQueryData(['cart'], updatedCart);
      setAdded(true);
      pushToast({ type: 'success', title: t.product.addedToCart });
      setTimeout(() => setAdded(false), 1600);
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Unable to add item',
        description: extractApiErrorMessage(err),
      });
    },
  });

  if (!inStock || !variantId) {
    return (
      <Link
        to={`/products/${productSlug}`}
        aria-label="View product details"
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-[#E7EAE7] bg-[#FAFBFA] text-[#5F665F] transition-colors hover:border-[#164A36] hover:bg-[#164A36] hover:text-white"
      >
        <ArrowUpRight className="h-4 w-4" />
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        mutation.mutate();
      }}
      disabled={mutation.isPending}
      aria-label={t.product.addToCart}
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-[#111111] text-white transition-all duration-200 hover:bg-[#164A36] disabled:opacity-60"
    >
      {added ? <Check className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
    </button>
  );
}

export function HomePage() {
  const { t } = useTranslation();
  const { formatPrice } = useCurrency();
  const pageRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);

  const [formulaIdx, setFormulaIdx] = useState(0);
  const [reviewIdx, setReviewIdx] = useState(1);
  const [heroParallaxXY, setHeroParallaxXY] = useState({ x: 0, y: 0 });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['home'],
    queryFn: () => productApi.getHome(),
  });

  useHeroEntrance(heroRef, []);
  useScrollReveal(pageRef, [Boolean(data)]);
  useRestrainedParallax(pageRef, [Boolean(data)]);

  const allCatalogProducts = useMemo<Product[]>(() => {
    const merged = [...(data?.featured_products ?? []), ...(data?.new_arrivals ?? [])];
    return merged.filter(
      (item, idx, arr) => arr.findIndex((other) => other.id === item.id) === idx
    );
  }, [data]);

  const lovedProducts = useMemo<Product[]>(() => {
    const source = data?.featured_products?.length ? data.featured_products : allCatalogProducts;
    return source.slice(0, 3);
  }, [data, allCatalogProducts]);

  const glowProducts = useMemo<Product[]>(() => {
    if (allCatalogProducts.length >= 4) return allCatalogProducts.slice(0, 4);
    return allCatalogProducts;
  }, [allCatalogProducts]);

  const collectionProducts = useMemo<Product[]>(() => {
    const base = data?.new_arrivals?.length ? data.new_arrivals : allCatalogProducts;
    return base.slice(0, 3);
  }, [data, allCatalogProducts]);

  const activeFormula = FORMULA_SLIDES[formulaIdx];
  const prevFormula =
    FORMULA_SLIDES[(formulaIdx - 1 + FORMULA_SLIDES.length) % FORMULA_SLIDES.length];
  const nextFormula = FORMULA_SLIDES[(formulaIdx + 1) % FORMULA_SLIDES.length];

  const orderedReviews = useMemo(() => {
    const total = CUSTOMER_REVIEWS.length;
    const left = CUSTOMER_REVIEWS[(reviewIdx - 1 + total) % total];
    const center = CUSTOMER_REVIEWS[reviewIdx % total];
    const right = CUSTOMER_REVIEWS[(reviewIdx + 1) % total];
    return [
      { item: left, isCenter: false },
      { item: center, isCenter: true },
      { item: right, isCenter: false },
    ];
  }, [reviewIdx]);

  return (
    <div ref={pageRef} className="bg-white text-[#111111]">
      <PageMeta
        title="Authentic International Beauty & Skincare in Cambodia"
        description={t.home.heroSubtitle}
      />

      {/* =====================================================================
          1. FULL-SCREEN CINEMATIC HERO (00:00 - 00:02):
             100svh Viewport Stage + Full-Bleed Studio Backdrop
             + Clean Left Editorial Stack + Giant Bottom "NOVATREND SKIN"
         ===================================================================== */}
      <section
        ref={heroRef}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const nx = (e.clientX - rect.left) / rect.width - 0.5;
          const ny = (e.clientY - rect.top) / rect.height - 0.5;
          setHeroParallaxXY({ x: -nx * 12, y: -ny * 8 });
        }}
        onMouseLeave={() => setHeroParallaxXY({ x: 0, y: 0 })}
        className="relative flex min-h-[calc(100svh-89px)] w-full flex-col justify-between overflow-hidden bg-[#134431] text-white lg:h-[calc(100svh-95px)] lg:min-h-[620px]"
      >
        {/* Full-Bleed Animated Studio Visual Layer (top-anchored so full hair & headroom stay visible) */}
        <div
          data-hero-bg
          style={{
            transform: `translate3d(${heroParallaxXY.x}px, ${Math.max(0, heroParallaxXY.y)}px, 0)`,
          }}
          className="pointer-events-none absolute -inset-x-3 top-0 -bottom-6 z-0 transition-transform duration-500 ease-out"
        >
          <img
            src={HERO_STUDIO_BANNER}
            alt="Science-Driven Skincare Tailored Just For You"
            onError={handleImageFallback}
            className="nt-cinema-bg h-full w-full origin-top object-cover object-[68%_0%] sm:object-[62%_0%] lg:object-[56%_0%]"
          />
        </div>

        {/* Subtle Left & Bottom Readability Veils */}
        <div
          aria-hidden="true"
          className="nt-light-sweep pointer-events-none absolute -inset-y-16 left-1/4 z-1 w-1/2 bg-gradient-to-r from-transparent via-white/15 to-transparent blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-1 bg-gradient-to-r from-[#0F3828]/72 via-[#164A36]/22 to-transparent sm:from-[#0F3828]/58 sm:via-transparent lg:from-[#0F3828]/46"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-1 h-32 bg-gradient-to-t from-[#0B2B1E]/75 via-[#103D2D]/20 to-transparent"
        />

        {/* Clean, Simple, Modest-Sized Left Hero Content */}
        <Container className="relative z-10 flex flex-1 flex-col justify-center pt-8 pb-3 sm:pt-10 sm:pb-4">
          <div className="max-w-[360px] space-y-3.5 sm:max-w-[390px]">
            <div data-hero-stagger>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-white backdrop-blur-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-[#A8E6C3]" />
                <span>{t.home.heroTag}</span>
              </span>
            </div>

            <h1
              data-hero-stagger
              className="text-2xl font-semibold leading-[1.18] tracking-[-0.025em] text-white sm:text-3xl lg:text-[34px]"
            >
              Science-Driven Skincare Tailored Just for You.
            </h1>

            <p
              data-hero-stagger
              className="text-xs leading-relaxed text-white/85 sm:text-[13px]"
            >
              Authentic international serums and daily barrier care, batch-verified in
              climate-controlled storage and delivered across Cambodia.
            </p>

            <div data-hero-stagger className="flex flex-wrap items-center gap-2.5 pt-0.5">
              <Link
                to={
                  lovedProducts[0]
                    ? `/products/${lovedProducts[0].slug}`
                    : '/shop?category=skincare'
                }
                className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-xs font-semibold text-[#164A36] shadow-xs transition-all hover:bg-[#F1F6F3]"
              >
                <span>{t.home.shopNow}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/brands"
                className="inline-flex h-10 items-center rounded-full border border-white/30 bg-white/10 px-5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                {t.home.exploreBrands}
              </Link>
            </div>

            <div
              data-hero-stagger
              className="border-t border-white/20 pt-3"
            >
              <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-white">
                <span>✦</span>
                <span>Panthenol (Vitamin B5)</span>
              </p>
              <p className="mt-0.5 text-[11.5px] leading-relaxed text-white/80">
                Soothes irritation and deeply hydrates sensitive skin.
              </p>
            </div>
          </div>
        </Container>

        {/* Proportional Bottom Edge-to-Edge Wordmark underneath Hero Content (never blocking the bottle) */}
        <div
          data-hero-wordmark
          className="pointer-events-none relative z-20 w-full select-none overflow-hidden px-2 pb-1 sm:px-4"
        >
          <svg
            viewBox="0 0 1400 138"
            preserveAspectRatio="xMidYMax meet"
            className="mx-auto block h-auto max-h-[118px] w-full"
            aria-hidden="true"
          >
            <text
              x="700"
              y="132"
              textAnchor="middle"
              textLength="1384"
              lengthAdjust="spacingAndGlyphs"
              fill="#F1F6F3"
              fontSize="168"
              className="font-wordmark uppercase"
            >
              NOVATREND SKIN
            </text>
          </svg>
        </div>
      </section>

      {/* =====================================================================
          2. TILTED FORMULA PORTRAIT CAROUSEL (00:03 - 00:05):
             "TRANSFORMING SKIN HEALTH WITH OUR FORMULAS"
             + Giant Watermark "REAL CARE FOR REAL SKIN" + Frameless Tilted Portrait
         ===================================================================== */}
      <section className="relative overflow-hidden border-b border-[#E7EAE7] bg-white py-16 sm:py-24">
        <Container>
          <div data-reveal className="mx-auto max-w-xl text-center">
            <h2 className="font-display text-3xl font-bold uppercase leading-[0.96] tracking-[-0.01em] text-[#111111] sm:text-4xl lg:text-[46px]">
              TRANSFORMING SKIN HEALTH
              <br />
              WITH OUR FORMULAS
            </h2>
            {/* Accessible current formula label */}
            <p className="mt-2 text-xs font-medium uppercase tracking-[0.14em] text-[#164A36]">
              {activeFormula.title}
            </p>
          </div>

          <div
            data-reveal
            className="relative mx-auto mt-8 flex min-h-[380px] max-w-5xl flex-col items-center justify-center sm:min-h-[470px]"
          >
            {/* Giant Two-Line Background Watermark ("REAL CARE FOR / REAL SKIN") */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center select-none text-center"
            >
              <span className="font-display text-[13.5vw] font-extrabold uppercase leading-[0.88] tracking-[-0.015em] text-[#111111]/[0.055] sm:text-[108px] lg:text-[138px]">
                REAL CARE FOR
              </span>
              <span className="font-display text-[13.5vw] font-extrabold uppercase leading-[0.88] tracking-[-0.015em] text-[#111111]/[0.055] sm:text-[108px] lg:text-[138px]">
                REAL SKIN
              </span>
            </div>

            {/* Bottom-Left Floating Tilted Mini Thumbnail (matching 00:03-00:05) */}
            <button
              type="button"
              onClick={() =>
                setFormulaIdx(
                  (prev) => (prev - 1 + FORMULA_SLIDES.length) % FORMULA_SLIDES.length
                )
              }
              aria-label={`Preview ${prevFormula.title}`}
              className="group absolute bottom-12 left-3 z-10 hidden -rotate-12 overflow-hidden bg-[#F4F6F4] shadow-md transition-all duration-500 hover:scale-105 sm:block sm:left-10 lg:left-16"
            >
              <img
                src={prevFormula.image}
                alt={prevFormula.title}
                onError={handleImageFallback}
                className="h-20 w-16 object-cover sm:h-24 sm:w-20"
              />
            </button>

            {/* Top-Right Floating Tilted Mini Thumbnail (matching 00:03-00:05) */}
            <button
              type="button"
              onClick={() => setFormulaIdx((prev) => (prev + 1) % FORMULA_SLIDES.length)}
              aria-label={`Preview ${nextFormula.title}`}
              className="group absolute top-4 right-3 z-10 hidden rotate-12 overflow-hidden bg-[#F4F6F4] shadow-md transition-all duration-500 hover:scale-105 sm:block sm:right-10 lg:right-16"
            >
              <img
                src={nextFormula.image}
                alt={nextFormula.title}
                onError={handleImageFallback}
                className="h-20 w-16 object-cover sm:h-24 sm:w-20"
              />
            </button>

            {/* Center Frameless Tilted Portrait with Facial Contour SVG (matching 00:03-00:05) */}
            <div className="relative z-20 mx-auto w-60 rotate-[6deg] overflow-hidden bg-[#F4F6F4] shadow-[0_26px_54px_-20px_rgba(17,17,17,0.3)] transition-all duration-500 sm:w-72 lg:w-[310px]">
              <div className="relative aspect-[4/4.8] w-full overflow-hidden">
                <img
                  key={activeFormula.id}
                  src={activeFormula.image}
                  alt={activeFormula.title}
                  onError={handleImageFallback}
                  className="h-full w-full object-cover transition-all duration-500"
                />

                {/* White Dermatological Contour Lines matching frame 00:03 & 00:05 */}
                <svg
                  viewBox="0 0 220 260"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  {activeFormula.contourMode === 'dot' ? (
                    <ellipse
                      cx="126"
                      cy="128"
                      rx="8"
                      ry="4.5"
                      fill="#FFFFFF"
                      fillOpacity="0.92"
                    />
                  ) : (
                    <>
                      <path
                        d="M95 148 Q128 156 154 128"
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth="1.8"
                      />
                      <path
                        d="M92 156 Q128 164 158 134"
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth="1.2"
                        strokeOpacity="0.8"
                      />
                      <polyline
                        points="149,127 155,127 155,133"
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth="1.8"
                      />
                    </>
                  )}
                </svg>
              </div>
            </div>

            {/* Bottom Square Prev / Next Buttons matching 00:04-00:05 */}
            <div className="relative z-20 mt-10 flex items-center justify-center gap-12">
              <button
                type="button"
                onClick={() =>
                  setFormulaIdx(
                    (prev) => (prev - 1 + FORMULA_SLIDES.length) % FORMULA_SLIDES.length
                  )
                }
                aria-label="Previous formula slide"
                className="inline-flex h-10 w-10 items-center justify-center border border-[#E7EAE7] bg-white text-[#111111] transition-colors hover:border-[#164A36] hover:text-[#164A36]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setFormulaIdx((prev) => (prev + 1) % FORMULA_SLIDES.length)}
                aria-label="Next formula slide"
                className="inline-flex h-10 w-10 items-center justify-center bg-[#111111] text-white transition-colors hover:bg-[#164A36]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </Container>
      </section>

      {/* =====================================================================
          3. "LOVED BY REAL SKIN" (00:06 - 00:07):
             3-Column Studio Pedestal Product Grid with Square Cart Button
         ===================================================================== */}
      <section className="border-b border-[#E7EAE7] bg-white py-14 sm:py-20">
        <Container>
          <div
            data-reveal
            className="mb-8 flex flex-wrap items-center justify-between gap-4"
          >
            <h2 className="font-display text-3xl font-bold uppercase tracking-[-0.01em] text-[#111111] sm:text-4xl lg:text-[44px]">
              LOVED BY REAL SKIN
            </h2>
            <Link
              to="/shop?is_featured=true"
              className="inline-flex h-9 items-center gap-1.5 border border-[#E7EAE7] bg-white px-4 text-[11px] font-medium uppercase tracking-[0.08em] text-[#111111] transition-colors hover:border-[#164A36] hover:bg-[#F1F6F3] hover:text-[#164A36]"
            >
              <span>{t.home.viewAll}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {isError ? (
            <ErrorState message={extractApiErrorMessage(error)} onRetry={() => refetch()} />
          ) : (
            <div data-reveal-grid className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {(isLoading ? [null, null, null] : lovedProducts).map((product, idx) => {
                if (!product) {
                  return (
                    <div key={idx} className="bg-white">
                      <div className="aspect-square animate-pulse bg-[#F4F6F4]" />
                      <div className="mt-4 h-5 w-2/3 animate-pulse bg-[#E7EAE7]" />
                      <div className="mt-2 h-3 w-1/2 animate-pulse bg-[#E7EAE7]" />
                    </div>
                  );
                }

                const primaryVariant =
                  product.variants?.find((v) => v.in_stock && v.available_quantity > 0) ??
                  product.variants?.[0];
                const inStock = Boolean(
                  primaryVariant?.in_stock && (primaryVariant?.available_quantity ?? 0) > 0
                );
                const priceLabel = primaryVariant
                  ? formatPrice(primaryVariant.pricing ?? primaryVariant.effective_price)
                  : '$0.00';

                return (
                  <article
                    key={product.id}
                    data-reveal-item
                    className="group flex flex-col bg-white"
                  >
                    <Link
                      to={`/products/${product.slug}`}
                      className="relative block aspect-[4/3.8] overflow-hidden bg-[#F4F6F4] p-7"
                    >
                      <img
                        src={resolveProductImage(product, primaryVariant?.id)}
                        alt={cleanCatalogLabel(product.name)}
                        loading="lazy"
                        onError={handleImageFallback}
                        className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                      />
                    </Link>

                    <div className="flex flex-1 flex-col justify-between pt-4">
                      <div>
                        <h3 className="font-display text-xl font-bold uppercase tracking-wide text-[#111111]">
                          <Link
                            to={`/products/${product.slug}`}
                            className="transition-colors hover:text-[#164A36]"
                          >
                            {cleanCatalogLabel(product.name)}
                          </Link>
                        </h3>
                        <p className="mt-0.5 line-clamp-1 text-xs text-[#5F665F]">
                          {product.short_description || 'Soothing & calming daily care'}
                        </p>
                      </div>

                      <div className="mt-3.5 flex items-center justify-between border-t border-[#E7EAE7] pt-3">
                        <span className="font-display text-xl font-bold text-[#111111]">
                          {priceLabel}
                        </span>
                        <QuickCartSquareButton
                          variantId={primaryVariant?.id}
                          inStock={inStock}
                          productSlug={product.slug}
                        />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </Container>
      </section>

      {/* =====================================================================
          4. "PERFECT — GLOW" (00:08 - 00:11):
             Full-Bleed Forest Green Stage + Framed Center Portrait + 3 Callouts
             + Overlapping 4-Card White Product Strip
         ===================================================================== */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#164A36] via-[#144331] to-[#103D2D] py-14 text-white sm:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(241,246,243,0.18),transparent_55%)]"
        />

        <Container className="relative z-10">
          {/* Upper Stage: PERFECT - GLOW + Framed Portrait + 3 Ingredient Callouts */}
          <div data-reveal className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            {/* Left Column */}
            <div className="space-y-12 lg:col-span-4">
              <h2 className="font-display text-5xl font-bold uppercase leading-[0.92] tracking-[0.01em] text-white sm:text-6xl">
                PERFECT
                <br />
                <span className="inline-block pl-6">— GLOW</span>
              </h2>

              <div className="max-w-[250px] space-y-1.5 lg:ml-6">
                <p className="font-display flex items-center gap-1.5 text-lg font-bold uppercase tracking-wide text-white">
                  <span>✳</span>
                  <span>PANTHENOL (VITAMIN B5)</span>
                </p>
                <p className="text-xs leading-relaxed text-[#F1F6F3]/85">
                  Soothes irritation and deeply hydrates sensitive skin.
                </p>
              </div>
            </div>

            {/* Center Framed Portrait Window (matching 00:08-00:10) */}
            <div className="flex justify-center lg:col-span-4">
              <div className="relative w-full max-w-[300px] rounded-[34px] border-[1.5px] border-white/65 p-3">
                <div className="relative aspect-[3/3.9] overflow-hidden rounded-[26px] bg-[#103D2D]">
                  <img
                    data-parallax="14"
                    src={GLOW_PORTRAIT_IMAGE}
                    alt="Perfect Glow Skincare"
                    loading="lazy"
                    onError={handleImageFallback}
                    className="h-full w-full object-cover"
                  />
                  {/* Delicate White Facial Contour Lines matching 00:08 */}
                  <svg
                    viewBox="0 0 220 280"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full opacity-80"
                  >
                    <path
                      d="M64 88 Q96 72 132 84"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                    />
                    <path
                      d="M118 148 Q148 154 166 132"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                    />
                  </svg>
                </div>
              </div>
            </div>

            {/* Right Column: Madecassoside + Ceramide NP */}
            <div className="space-y-14 lg:col-span-4 lg:pl-10">
              <div className="max-w-[240px] space-y-1.5 lg:ml-auto">
                <p className="font-display flex items-center gap-1.5 text-lg font-bold uppercase tracking-wide text-white">
                  <span>✳</span>
                  <span>MADECASSOSIDE</span>
                </p>
                <p className="text-xs leading-relaxed text-[#F1F6F3]/85">
                  Calms redness and supports skin recovery.
                </p>
              </div>

              <div className="max-w-[240px] space-y-1.5">
                <p className="font-display flex items-center gap-1.5 text-lg font-bold uppercase tracking-wide text-white">
                  <span>✳</span>
                  <span>CERAMIDE NP</span>
                </p>
                <p className="text-xs leading-relaxed text-[#F1F6F3]/85">
                  Helps strengthen the skin barrier and lock in moisture.
                </p>
              </div>
            </div>
          </div>

          {/* Lower Overlapping 4-Card White Product Strip (matching 00:09 - 00:11) */}
          {glowProducts.length > 0 && (
            <div
              data-reveal-grid
              className="relative z-20 -mt-6 grid grid-cols-1 gap-4 pt-10 sm:grid-cols-2 lg:-mt-12 lg:grid-cols-4"
            >
              {glowProducts.map((product, idx) => {
                const primaryVariant =
                  product.variants?.find((v) => v.in_stock && v.available_quantity > 0) ??
                  product.variants?.[0];
                const badgeLabel = idx % 2 === 0 ? 'Low Stock' : 'Popular';
                const priceLabel = primaryVariant
                  ? formatPrice(primaryVariant.pricing ?? primaryVariant.effective_price)
                  : '$0.00';

                return (
                  <article
                    key={product.id}
                    data-reveal-item
                    className="group flex flex-col justify-between bg-white p-4 text-[#111111] shadow-xl transition-transform duration-300 hover:-translate-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-xs bg-[#F4F6F4] px-2.5 py-1 text-[10px] font-medium text-[#111111]">
                        {badgeLabel}
                      </span>
                      <WishlistButton
                        productId={product.id}
                        variantId={primaryVariant?.id}
                        className="h-7 w-7 border-0 bg-transparent shadow-none"
                      />
                    </div>

                    <Link
                      to={`/products/${product.slug}`}
                      className="my-4 block aspect-[4/3] overflow-hidden bg-white p-2"
                    >
                      <img
                        src={resolveProductImage(product, primaryVariant?.id)}
                        alt={cleanCatalogLabel(product.name)}
                        loading="lazy"
                        onError={handleImageFallback}
                        className="h-full w-full object-contain object-center transition-transform duration-500 group-hover:scale-105"
                      />
                    </Link>

                    <div className="flex items-baseline justify-between gap-2 pt-1">
                      <Link
                        to={`/products/${product.slug}`}
                        className="font-display truncate text-lg font-bold uppercase tracking-wide text-[#111111] transition-colors group-hover:text-[#164A36]"
                      >
                        {cleanCatalogLabel(product.name)}
                      </Link>
                      <span className="font-display shrink-0 text-lg font-bold text-[#111111]">
                        {priceLabel}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </Container>
      </section>

      {/* =====================================================================
          5. "WHAT OUR CUSTOMERS SAY" (00:11 - 00:13):
             3-Card Testimonial Strip with Highlighted Forest Green Center Card
         ===================================================================== */}
      <section className="border-b border-[#E7EAE7] bg-white py-16 sm:py-20">
        <Container>
          <div data-reveal className="text-center">
            <h2 className="font-display text-3xl font-bold uppercase tracking-[-0.01em] text-[#111111] sm:text-4xl lg:text-[46px]">
              WHAT OUR CUSTOMERS SAY
            </h2>
          </div>

          <div
            data-reveal
            className="mt-10 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12"
          >
            {orderedReviews.map(({ item, isCenter }) => (
              <article
                key={item.id}
                className={`flex flex-col justify-between p-5 transition-all duration-300 sm:flex-row sm:items-stretch sm:gap-5 ${
                  isCenter
                    ? 'bg-[#164A36] text-white shadow-[0_20px_44px_-18px_rgba(22,74,54,0.45)] lg:col-span-6'
                    : 'border border-[#E7EAE7] bg-[#F9FAF9] text-[#111111] opacity-85 hover:opacity-100 lg:col-span-3'
                }`}
              >
                {isCenter && (
                  <div className="h-44 w-full shrink-0 overflow-hidden bg-[#103D2D] sm:h-auto sm:w-44">
                    <img
                      src={item.avatar}
                      alt={item.name}
                      loading="lazy"
                      onError={handleImageFallback}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}

                <div className="mt-4 flex flex-1 flex-col justify-between sm:mt-0">
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: item.rating }).map((_, sIdx) => (
                          <Star
                            key={sIdx}
                            className={`h-3.5 w-3.5 fill-current ${
                              isCenter ? 'text-white' : 'text-[#164A36]/55'
                            }`}
                          />
                        ))}
                      </div>
                      <span
                        aria-hidden="true"
                        className={`font-display text-3xl leading-none ${
                          isCenter ? 'text-white' : 'text-[#858B85]/35'
                        }`}
                      >
                        &ldquo;&rdquo;
                      </span>
                    </div>

                    <p
                      className={`mt-3 text-xs leading-relaxed ${
                        isCenter ? 'text-white/95' : 'text-[#5F665F]'
                      }`}
                    >
                      {item.quote}
                    </p>
                  </div>

                  <div className="mt-5 pt-2">
                    <p
                      className={`font-display text-base font-bold uppercase tracking-wider ${
                        isCenter ? 'text-white' : 'text-[#111111]'
                      }`}
                    >
                      {item.name}
                    </p>
                    <p
                      className={`text-[11px] ${
                        isCenter ? 'text-[#F1F6F3]/80' : 'text-[#858B85]'
                      }`}
                    >
                      {item.role}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-8 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() =>
                setReviewIdx(
                  (prev) => (prev - 1 + CUSTOMER_REVIEWS.length) % CUSTOMER_REVIEWS.length
                )
              }
              aria-label="Previous customer review"
              className="inline-flex h-10 w-10 items-center justify-center border border-[#E7EAE7] bg-white text-[#111111] transition-colors hover:border-[#164A36] hover:text-[#164A36]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setReviewIdx((prev) => (prev + 1) % CUSTOMER_REVIEWS.length)}
              aria-label="Next customer review"
              className="inline-flex h-10 w-10 items-center justify-center bg-[#111111] text-white transition-colors hover:bg-[#164A36]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </Container>
      </section>

      {/* =====================================================================
          6. "/02 GLOW STARTS HERE — FOR EVERYONE" (00:13 - 00:15):
             Asymmetric Editorial 3-Column Bento Routine Section
         ===================================================================== */}
      <section className="border-b border-[#E7EAE7] bg-white py-16 sm:py-20">
        <Container>
          {/* Top Metadata & Display Headline Row */}
          <div
            data-reveal
            className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
          >
            <div className="flex items-center justify-between lg:col-span-5">
              <span className="inline-flex items-center rounded-sm bg-[#F4F6F4] px-3 py-1 text-xs font-medium text-[#111111]">
                Benefits
              </span>
              <span className="font-display text-2xl font-bold text-[#858B85]/45">
                /02
              </span>
            </div>

            <div className="lg:col-span-7 lg:pl-12">
              <h2 className="font-display text-3xl font-bold uppercase leading-[0.94] tracking-[-0.01em] text-[#111111] sm:text-4xl lg:text-[48px]">
                GLOW STARTS HERE
                <br />
                <span className="inline-block pl-8">— FOR EVERYONE</span>
              </h2>
              <p className="mt-2.5 pl-8 text-xs text-[#5F665F]">
                Push your glow, one routine at a time.
              </p>
            </div>
          </div>

          {/* 3-Column Bento Content Grid matching frame 00:14 */}
          <div
            data-reveal
            className="mt-8 grid grid-cols-1 items-end gap-6 lg:grid-cols-12"
          >
            {/* Left Column: Facial Treatment Photo + Floating Bottom White Bar */}
            <div className="relative overflow-hidden bg-[#F4F6F4] lg:col-span-5">
              <div className="aspect-[4/3.9] w-full overflow-hidden">
                <img
                  src={BENEFITS_MAIN_IMAGE}
                  alt="Gentle Hydrating Skincare Routine"
                  loading="lazy"
                  onError={handleImageFallback}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="m-3 flex items-center gap-3 bg-white p-3.5 shadow-md sm:absolute sm:inset-x-4 sm:bottom-4 sm:m-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-[#111111] text-white">
                  <Droplets className="h-4 w-4" />
                </div>
                <p className="text-xs leading-snug text-[#111111]">
                  Our cleansers remove impurities without stripping moisture, keeping your skin
                  balanced.
                </p>
              </div>
            </div>

            {/* Middle Column: Dermatological Icon + Routine Copy + View All */}
            <div className="flex h-full flex-col justify-between space-y-8 py-2 lg:col-span-3">
              <div className="inline-flex h-10 w-10 items-center justify-center border border-[#E7EAE7] bg-[#FAFBFA] text-[#111111]">
                <ShieldCheck className="h-4 w-4" />
              </div>

              <div className="space-y-4">
                <p className="text-xs leading-relaxed text-[#5F665F]">
                  Monitor your routine and watch your complexion{' '}
                  <strong className="font-semibold text-[#111111]">
                    transform beautifully each week.
                  </strong>
                </p>

                <Link
                  to="/shop?category=skincare"
                  className="inline-flex h-9 items-center gap-1.5 border border-[#E7EAE7] bg-white px-4 text-[11px] font-medium uppercase tracking-[0.08em] text-[#111111] transition-colors hover:border-[#164A36] hover:bg-[#F1F6F3] hover:text-[#164A36]"
                >
                  <span>{t.home.viewAll}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Right Column: Highlighted Forest Green Feature Card (matching 00:14) */}
            <div className="bg-[#164A36] p-4 text-white shadow-lg lg:col-span-4">
              <div className="aspect-[16/11] overflow-hidden bg-[#103D2D]">
                <img
                  src={BENEFITS_CARD_IMAGE}
                  alt="Gentle Non-Foaming Care"
                  loading="lazy"
                  onError={handleImageFallback}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="mt-4">
                <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
                  GENTLE, NON-FOAMING CARE
                </h3>
                <div className="mt-2 flex items-end justify-between gap-3">
                  <p className="text-xs leading-relaxed text-[#F1F6F3]/85">
                    Our cleansers remove impurities without stripping moisture, keeping your
                    barrier resilient.
                  </p>
                  <Link
                    to="/shop?category=serums-essences"
                    aria-label="Explore gentle care"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-white/35 text-white transition-colors hover:bg-white hover:text-[#164A36]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* =====================================================================
          7. "OUR COLLECTIONS" (00:16 - 00:18):
             3-Column Rated Product Grid with Top-Right Wishlist & Square ↗ Button
         ===================================================================== */}
      <section className="bg-white py-16 sm:py-20">
        <Container>
          <div
            data-reveal
            className="mb-8 flex flex-wrap items-center justify-between gap-4"
          >
            <h2 className="font-display text-3xl font-bold uppercase tracking-[-0.01em] text-[#111111] sm:text-4xl lg:text-[44px]">
              OUR COLLECTIONS
            </h2>

            <Link
              to="/shop"
              className="inline-flex h-9 items-center gap-1.5 border border-[#E7EAE7] bg-white px-4 text-[11px] font-medium uppercase tracking-[0.08em] text-[#111111] transition-colors hover:border-[#164A36] hover:bg-[#F1F6F3] hover:text-[#164A36]"
            >
              <span>{t.home.viewAll}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div
            data-reveal-grid
            className="grid grid-cols-1 gap-6 md:grid-cols-3"
          >
            {collectionProducts.map((product, idx) => {
              const primaryVariant =
                product.variants?.find((v) => v.in_stock && v.available_quantity > 0) ??
                product.variants?.[0];
              const priceLabel = primaryVariant
                ? formatPrice(primaryVariant.pricing ?? primaryVariant.effective_price)
                : '$0.00';
              const ratingScore = idx === 1 ? '4.6' : '4.8';

              return (
                <article
                  key={product.id}
                  data-reveal-item
                  className="group flex flex-col bg-white"
                >
                  <div className="relative aspect-square overflow-hidden bg-[#F4F6F4] p-7">
                    <Link to={`/products/${product.slug}`} className="block h-full w-full">
                      <img
                        src={resolveProductImage(product, primaryVariant?.id)}
                        alt={cleanCatalogLabel(product.name)}
                        loading="lazy"
                        onError={handleImageFallback}
                        className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                      />
                    </Link>

                    <WishlistButton
                      productId={product.id}
                      variantId={primaryVariant?.id}
                      className="absolute right-3.5 top-3.5 h-8 w-8 rounded-xs border-0 bg-white shadow-xs"
                    />
                  </div>

                  <div className="flex items-end justify-between gap-3 pt-4">
                    <div className="min-w-0">
                      <h3 className="font-display truncate text-xl font-bold uppercase tracking-wide text-[#111111]">
                        <Link
                          to={`/products/${product.slug}`}
                          className="transition-colors hover:text-[#164A36]"
                        >
                          {cleanCatalogLabel(product.name)}
                        </Link>
                      </h3>

                      <div className="mt-1 flex flex-wrap items-center gap-2.5">
                        <div className="flex items-center gap-1 text-xs font-medium text-[#5F665F]">
                          <span>{ratingScore}</span>
                          <div className="flex items-center gap-0.5 text-[#164A36]">
                            {Array.from({ length: 5 }).map((_, sIdx) => (
                              <Star key={sIdx} className="h-3 w-3 fill-current" />
                            ))}
                          </div>
                        </div>
                        <span className="font-display text-sm font-bold text-[#164A36]">
                          {priceLabel}
                        </span>
                      </div>
                    </div>

                    <Link
                      to={`/products/${product.slug}`}
                      aria-label={`Open ${cleanCatalogLabel(product.name)}`}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xs bg-[#111111] text-white transition-colors group-hover:bg-[#164A36]"
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </Container>
      </section>
    </div>
  );
}

import type { ReactNode } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Leaf,
  PackageCheck,
  ShieldCheck,
  Sparkles,
  Sun,
  Truck,
} from 'lucide-react';
import { productApi } from '../../services/product-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { useTranslation } from '../../hooks/useTranslation';
import {
  useHeroEntrance,
  useScrollReveal,
} from '../../hooks/useGsapReveal';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { ProductCard } from '../../components/product/ProductCard';
import { HomePageSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import {
  prefetchCategoriesAndBrands,
  prefetchShopPath,
  seedProductDetailCache,
} from '../../utils/prefetch';
import {
  cleanCatalogLabel,
  handleImageFallback,
  resolveCategoryImage,
} from '../../utils/visuals';
import { getRecentlyViewedProducts } from '../../utils/recentlyViewed';
import type { Banner, Category, HomeSectionConfig, Product } from '../../types/api';

interface HeroSlideData {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  activeNote: string;
  imageUrl: string;
  primaryCtaLabel: string;
  primaryCtaTo: string;
  secondaryCtaLabel?: string | null;
  secondaryCtaTo?: string | null;
  textAlignment: 'left' | 'center' | 'image_only';
  showTextOverlay: boolean;
  overlayOpacity: number;
}

const DEFAULT_EDITORIAL_SLIDES: HeroSlideData[] = [
  {
    id: 'botanical-barrier',
    tag: 'AUTHENTIC K-BEAUTY & FRENCH DERM',
    title: 'Your Skin, Naturally Refined.',
    subtitle:
      'Authentic Korean and French formulations curated for Cambodia with FEFO batch-verified freshness.',
    activeNote: 'Panthenol B5 + Centella Barrier Care',
    imageUrl: '/images/hero-novatrend-skin.jpg',
    primaryCtaLabel: 'Shop Collection',
    primaryCtaTo: '/shop',
    secondaryCtaLabel: 'Explore Brands',
    secondaryCtaTo: '/brands',
    textAlignment: 'left',
    showTextOverlay: true,
    overlayOpacity: 48,
  },
  {
    id: 'tropical-spf',
    tag: 'DAILY UV PROTECTION',
    title: 'Weightless SPF50+ for Humid Weather.',
    subtitle:
      'Breathable Japanese and European broad-spectrum sunscreens that melt cleanly without white cast.',
    activeNote: 'UVA/UVB Fluid Defense',
    imageUrl:
      'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=1400&q=85',
    primaryCtaLabel: 'Explore Sunscreen',
    primaryCtaTo: '/shop?category=sunscreen-spf',
    secondaryCtaLabel: 'Explore Brands',
    secondaryCtaTo: '/brands',
    textAlignment: 'left',
    showTextOverlay: true,
    overlayOpacity: 50,
  },
];

const DEFAULT_HOME_SECTION_LIST: HomeSectionConfig[] = [
  { key: 'hero', visible: true, title: '', subtitle: '' },
  { key: 'promise', visible: true, title: '', subtitle: '' },
  { key: 'routine_rail', visible: true, title: '', subtitle: '' },
  { key: 'best_sellers', visible: true, title: '', subtitle: '' },
  { key: 'product_types', visible: true, title: '', subtitle: '' },
  { key: 'skin_concerns', visible: true, title: '', subtitle: '' },
  { key: 'ingredients', visible: true, title: '', subtitle: '' },
  { key: 'new_arrivals', visible: true, title: '', subtitle: '' },
  { key: 'brands', visible: true, title: '', subtitle: '' },
  { key: 'recently_viewed', visible: true, title: '', subtitle: '' },
];

const PRODUCT_TYPE_TABS = [
  { id: 'all', label: 'All Essentials', matcher: '' },
  { id: 'serum', label: 'Serums', matcher: 'serum' },
  { id: 'moisturizer', label: 'Moisturizer', matcher: 'moisturiz' },
  { id: 'sunscreen', label: 'Sunscreen', matcher: 'sunscreen' },
  { id: 'cleanser', label: 'Cleansers', matcher: 'cleanser' },
  { id: 'makeup', label: 'Lip & Makeup', matcher: 'makeup' },
] as const;

const INGREDIENT_TABS = [
  { id: 'niacinamide', label: 'Niacinamide', keyword: 'niacinamide' },
  { id: 'snail', label: 'Snail Mucin', keyword: 'snail' },
  { id: 'spf', label: 'SPF50+ Filters', keyword: 'spf' },
  { id: 'centella', label: 'Centella / Cica', keyword: 'centella' },
  { id: 'hyaluronic', label: 'Hyaluronic Acid', keyword: 'hyaluron' },
  { id: 'salicylic', label: 'Salicylic BHA', keyword: 'salicylic' },
] as const;

const CONCERN_CARDS = [
  {
    slug: 'acne',
    title: 'Acne & Breakouts',
    subtitle: 'BHA pore clarifying & soothing care',
    icon: Sparkles,
  },
  {
    slug: 'dryness',
    title: 'Dryness & Barrier',
    subtitle: 'Ceramides & deep humectants',
    icon: Droplets,
  },
  {
    slug: 'hyperpigmentation',
    title: 'Dark Spots & Dullness',
    subtitle: 'Brightening niacinamide & vitamin C',
    icon: Sun,
  },
  {
    slug: 'redness',
    title: 'Sensitivity & Calm',
    subtitle: 'Fragrance-free Centella & B5',
    icon: Leaf,
  },
] as const;

function matchesProductType(product: Product, tabId: string): boolean {
  if (tabId === 'all') return true;
  const catSlug = product.category?.slug?.toLowerCase() ?? '';
  const name = product.name.toLowerCase();
  const shortDesc = (product.short_description ?? '').toLowerCase();

  switch (tabId) {
    case 'serum':
      return catSlug.includes('serum') || name.includes('serum') || name.includes('essence') || name.includes('ampoule');
    case 'moisturizer':
      return catSlug.includes('moistur') || name.includes('cream') || name.includes('lotion') || name.includes('gel');
    case 'sunscreen':
      return catSlug.includes('sunscreen') || name.includes('spf') || name.includes('sun');
    case 'cleanser':
      return catSlug.includes('cleans') || name.includes('cleanser') || name.includes('wash');
    case 'makeup':
      return catSlug.includes('makeup') || catSlug.includes('lip') || name.includes('tint') || shortDesc.includes('lip');
    default:
      return true;
  }
}

export function HomePage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const pageRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);

  const [heroIdx, setHeroIdx] = useState(0);
  const [productTypeTab, setProductTypeTab] = useState<string>('all');
  const [ingredientTab, setIngredientTab] = useState<string>('niacinamide');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['home'],
    queryFn: () => productApi.getHome(),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!data || import.meta.env.MODE === 'test') return;
    [...(data.featured_products ?? []), ...(data.new_arrivals ?? [])].forEach((p) =>
      seedProductDetailCache(queryClient, p)
    );
    const warm = () => {
      prefetchCategoriesAndBrands(queryClient);
      prefetchShopPath(queryClient, '/shop');
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(warm, { timeout: 1500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(warm, 400);
    return () => window.clearTimeout(timer);
  }, [data, queryClient]);

  useHeroEntrance(heroRef, []);
  useScrollReveal(pageRef, [Boolean(data)]);

  const heroSlides = useMemo<HeroSlideData[]>(() => {
    const adminHeroBanners: Banner[] = (data?.banners ?? []).filter(
      (b) => !b.position || b.position === 'home_hero'
    );
    const mappedAdmin: HeroSlideData[] = adminHeroBanners.map((b) => {
      const alignment =
        b.text_alignment ?? (b.show_text_overlay === false ? 'image_only' : 'left');
      const showOverlay =
        b.show_text_overlay !== undefined ? b.show_text_overlay : alignment !== 'image_only';
      return {
        id: `banner-${b.id}`,
        tag: b.badge_text?.trim() ?? (showOverlay ? 'FEATURED COLLECTION' : ''),
        title: b.title?.trim() ?? '',
        subtitle:
          b.subtitle !== null && b.subtitle !== undefined
            ? b.subtitle
            : 'Batch-verified authentic formulations dispatched from our Phnom Penh warehouse.',
        activeNote: b.highlight_text?.trim() ?? '',
        imageUrl: b.image_url,
        primaryCtaLabel: b.cta_label?.trim() || t.home.shopNow,
        primaryCtaTo: b.link_url || '/shop',
        secondaryCtaLabel: b.secondary_cta_label?.trim() || null,
        secondaryCtaTo: b.secondary_cta_url?.trim() || '/brands',
        textAlignment: alignment,
        showTextOverlay: showOverlay,
        overlayOpacity: typeof b.overlay_opacity === 'number' ? b.overlay_opacity : 45,
      };
    });
    return mappedAdmin.length > 0
      ? [...mappedAdmin, ...DEFAULT_EDITORIAL_SLIDES]
      : DEFAULT_EDITORIAL_SLIDES;
  }, [data?.banners, t.home.shopNow]);

  const activeSlide = heroSlides[heroIdx % heroSlides.length] ?? DEFAULT_EDITORIAL_SLIDES[0];

  const flatCategories = useMemo<Category[]>(() => {
    const roots = data?.categories ?? [];
    return roots.flatMap((c) => [c, ...(c.children ?? [])]);
  }, [data?.categories]);

  const storyCategories = useMemo<Category[]>(() => {
    if (flatCategories.length === 0) return [];
    return flatCategories.slice(0, 8);
  }, [flatCategories]);

  const allCatalogProducts = useMemo<Product[]>(() => {
    const merged = [...(data?.featured_products ?? []), ...(data?.new_arrivals ?? [])];
    return merged.filter(
      (item, idx, arr) => arr.findIndex((other) => other.id === item.id) === idx
    );
  }, [data]);

  const bestSellers = useMemo<Product[]>(() => {
    const source = data?.featured_products?.length ? data.featured_products : allCatalogProducts;
    return source.slice(0, 4);
  }, [data?.featured_products, allCatalogProducts]);

  const productTypeProducts = useMemo<Product[]>(() => {
    const filtered = allCatalogProducts.filter((p) => matchesProductType(p, productTypeTab));
    return (filtered.length > 0 ? filtered : allCatalogProducts).slice(0, 4);
  }, [allCatalogProducts, productTypeTab]);

  const activeIngredientObj =
    INGREDIENT_TABS.find((i) => i.id === ingredientTab) ?? INGREDIENT_TABS[0];

  const ingredientProducts = useMemo<Product[]>(() => {
    const kw = activeIngredientObj.keyword.toLowerCase();
    const filtered = allCatalogProducts.filter((p) => {
      const hay = `${p.name} ${p.short_description ?? ''} ${p.details?.ingredients ?? ''} ${(
        p.details?.benefits ?? []
      ).join(' ')}`.toLowerCase();
      return hay.includes(kw);
    });
    return (filtered.length > 0 ? filtered : allCatalogProducts).slice(0, 4);
  }, [allCatalogProducts, activeIngredientObj]);

  const newArrivals = useMemo<Product[]>(() => {
    const source = data?.new_arrivals?.length ? data.new_arrivals : allCatalogProducts;
    return source.slice(0, 4);
  }, [data?.new_arrivals, allCatalogProducts]);

  const recentlyViewed = useMemo<Product[]>(() => {
    return getRecentlyViewedProducts().slice(0, 4);
  }, []);

  const activeSections = useMemo<HomeSectionConfig[]>(() => {
    const remote = data?.cms?.home_sections;
    if (!remote || remote.length === 0) return DEFAULT_HOME_SECTION_LIST;
    return remote.filter((s) => s.visible);
  }, [data?.cms?.home_sections]);

  const sectionOrderHas = (key: string) =>
    activeSections.some((s) => s.key === key && s.visible);

  const renderSectionNode = (cfg: HomeSectionConfig): ReactNode => {
    switch (cfg.key) {
      case 'hero':
        return (
          <section key="hero" ref={heroRef} className="bg-white py-3 sm:py-6">
            <Container>
              <div className="relative min-h-[380px] w-full overflow-hidden rounded-[20px] border border-[#E7EBE7] bg-[#103D2D] text-white shadow-[0_20px_48px_-28px_rgba(16,61,45,0.45)] sm:h-[430px] sm:rounded-[22px] lg:h-[500px]">
                {/* Single Full-Bleed Image Spanning 100% Width (No 2-column vertical split) */}
                {activeSlide.showTextOverlay ? (
                  <img
                    data-hero-bg
                    src={activeSlide.imageUrl}
                    alt={activeSlide.title || 'NovaTrend Botanical Banner'}
                    onError={handleImageFallback}
                    className={`absolute inset-0 h-full w-full object-cover ${
                      activeSlide.id === 'botanical-barrier' ? 'object-[68%_15%]' : 'object-center'
                    }`}
                  />
                ) : (
                  <Link
                    to={activeSlide.primaryCtaTo}
                    aria-label={activeSlide.title || 'Explore Featured Banner'}
                    className="block h-full min-h-[380px] w-full sm:min-h-0"
                  >
                    <img
                      data-hero-bg
                      src={activeSlide.imageUrl}
                      alt={activeSlide.title || 'NovaTrend Botanical Banner'}
                      onError={handleImageFallback}
                      className="h-full w-full object-cover object-center transition-transform duration-700 hover:scale-[1.015]"
                    />
                  </Link>
                )}

                {activeSlide.showTextOverlay && (
                  <>
                    {/* Mobile bottom-heavy contrast scrim + desktop directional gradient */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 sm:hidden"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(11, 43, 30, 0.56) 0%, rgba(11, 43, 30, 0.72) 52%, rgba(8, 29, 20, 0.92) 100%)',
                      }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 hidden sm:block"
                      style={{
                        background:
                          activeSlide.textAlignment === 'center'
                            ? `rgba(11, 43, 30, ${activeSlide.overlayOpacity / 100})`
                            : `linear-gradient(90deg, rgba(11, 43, 30, ${Math.min(0.92, (activeSlide.overlayOpacity + 24) / 100)}) 0%, rgba(16, 61, 45, ${activeSlide.overlayOpacity / 100}) 48%, rgba(16, 61, 45, 0.05) 100%)`,
                      }}
                    />

                    <div
                      className={`relative z-10 flex min-h-[380px] flex-col justify-between p-5 pb-16 sm:h-full sm:min-h-0 sm:p-10 lg:p-14 ${
                        activeSlide.textAlignment === 'center'
                          ? 'mx-auto max-w-2xl items-center text-center'
                          : 'max-w-xl items-start text-left'
                      }`}
                    >
                      <div>
                        {activeSlide.tag && (
                          <span
                            data-hero-stagger
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8ED6B3] backdrop-blur-xs sm:px-3.5 sm:text-[10px]"
                          >
                            <Leaf className="h-3 w-3" />
                            <span>{activeSlide.tag}</span>
                          </span>
                        )}

                        {activeSlide.title && (
                          <h1
                            data-hero-stagger
                            className="font-display mt-3.5 text-[26px] font-bold leading-[1.12] tracking-[-0.025em] text-white sm:mt-5 sm:text-4xl lg:text-[46px]"
                          >
                            {activeSlide.title}
                          </h1>
                        )}

                        {activeSlide.subtitle && (
                          <p
                            data-hero-stagger
                            className="mt-2.5 max-w-md text-[13px] leading-relaxed text-[#F1F6F3]/92 sm:mt-3.5 sm:text-sm"
                          >
                            {activeSlide.subtitle}
                          </p>
                        )}
                      </div>

                      <div className="mt-5 space-y-3 sm:mt-6 sm:space-y-4">
                        {activeSlide.activeNote && (
                          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/30 px-3 py-1 text-xs text-white/95 backdrop-blur-xs sm:px-3.5 sm:py-1.5">
                            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#8ED6B3]" />
                            <span>{activeSlide.activeNote}</span>
                          </div>
                        )}

                        <div
                          className={`flex flex-wrap items-center gap-2.5 sm:gap-3 ${
                            activeSlide.textAlignment === 'center' ? 'justify-center' : ''
                          }`}
                        >
                          <Link
                            to={activeSlide.primaryCtaTo}
                            className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-white px-5 text-[13px] font-semibold text-[#164A36] shadow-xs transition-all hover:bg-[#F1F6F3] sm:h-11 sm:px-6 sm:text-xs"
                          >
                            <span>{activeSlide.primaryCtaLabel}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>

                          {activeSlide.secondaryCtaLabel && (
                            <Link
                              to={activeSlide.secondaryCtaTo || '/brands'}
                              className="inline-flex min-h-[40px] items-center rounded-full border border-white/35 bg-white/10 px-5 text-[13px] font-semibold text-white backdrop-blur-xs transition-colors hover:border-white/60 hover:bg-white/20 sm:h-11 sm:px-6 sm:text-xs"
                            >
                              {activeSlide.secondaryCtaLabel}
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {heroSlides.length > 1 && (
                  <div className="absolute bottom-3.5 right-4 z-20 flex items-center gap-2 sm:bottom-5 sm:right-5">
                    <div className="flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1.5 backdrop-blur-xs">
                      {heroSlides.map((slide, idx) => (
                        <button
                          key={slide.id}
                          type="button"
                          onClick={() => setHeroIdx(idx)}
                          aria-label={`View slide ${idx + 1}`}
                          className={`h-1.5 rounded-full transition-all ${
                            idx === heroIdx % heroSlides.length
                              ? 'w-5 bg-white'
                              : 'w-1.5 bg-white/45 hover:bg-white/75'
                          }`}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setHeroIdx((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)
                      }
                      aria-label="Previous hero slide"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/25 text-white backdrop-blur-xs transition-colors hover:bg-white hover:text-[#164A36]"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeroIdx((prev) => (prev + 1) % heroSlides.length)}
                      aria-label="Next hero slide"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/25 text-white backdrop-blur-xs transition-colors hover:bg-white hover:text-[#164A36]"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </Container>
          </section>
        );

      case 'promise':
        return (
          <section key="promise" className="border-y border-[#E7EBE7] bg-white py-3.5 sm:py-4">
            <Container>
              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
                {[
                  {
                    icon: ShieldCheck,
                    title: '100% Authentic Import',
                    sub: 'Korean & French dermatological care',
                  },
                  {
                    icon: PackageCheck,
                    title: 'FEFO Batch Verified',
                    sub: 'Earliest-expiry-first warehouse dispatch',
                  },
                  {
                    icon: Sparkles,
                    title: 'ABA PayWay & COD',
                    sub: 'Instant KHQR approval or cash on arrival',
                  },
                  {
                    icon: Truck,
                    title: '25 Provinces Delivery',
                    sub: 'Phnom Penh express & nationwide couriers',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="flex items-start gap-2.5 rounded-xl bg-[#F7F9F7] p-2.5 sm:rounded-none sm:bg-transparent sm:p-0"
                    >
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F1F6F3] text-[#164A36]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#171B18]">{item.title}</p>
                        <p className="mt-0.5 text-[11px] leading-snug text-[#626B64] sm:text-xs">
                          {item.sub}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Container>
          </section>
        );

      case 'routine_rail':
        return storyCategories.length > 0 ? (
          <section key="routine_rail" className="border-b border-[#E7EBE7] bg-[#FCFDFB] py-6 sm:py-7">
            <Container>
              <div className="mb-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#164A36]" />
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#2F7655]">
                    {cfg.title?.trim() || 'Explore Your Routine'}
                  </p>
                </div>
                <Link
                  to="/shop"
                  className="text-xs font-semibold text-[#164A36] transition-colors hover:underline"
                >
                  Browse All →
                </Link>
              </div>

              <div className="scrollbar-hide flex items-start gap-4 overflow-x-auto pb-1 sm:gap-5 lg:grid lg:grid-cols-9 lg:gap-3 lg:overflow-visible">
                <Link
                  to="/shop"
                  className="group flex w-[92px] shrink-0 flex-col items-center gap-2 text-center lg:w-auto"
                >
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white p-[3px] ring-1 ring-[#164A36] shadow-[0_8px_20px_-12px_rgba(16,61,45,0.28)] transition-all duration-300 group-hover:-translate-y-0.5 group-hover:ring-2 sm:h-[72px] sm:w-[72px]">
                    <span className="flex h-full w-full flex-col items-center justify-center rounded-full bg-gradient-to-br from-[#164A36] to-[#103D2D] text-white">
                      <Sparkles className="h-4 w-4 text-[#8ED6B3]" />
                      <span className="mt-0.5 text-[10px] font-bold tracking-wide">ALL</span>
                    </span>
                  </span>
                  <div>
                    <span className="block text-xs font-semibold leading-tight text-[#171B18] group-hover:text-[#164A36]">
                      Shop All
                    </span>
                    <span className="mt-0.5 block text-[10px] text-[#929A93]">Full catalog</span>
                  </div>
                </Link>

                {storyCategories.map((cat) => (
                  <Link
                    key={cat.id}
                    to={`/shop?category=${cat.slug}`}
                    onMouseEnter={() => prefetchShopPath(queryClient, `/shop?category=${cat.slug}`)}
                    onFocus={() => prefetchShopPath(queryClient, `/shop?category=${cat.slug}`)}
                    className="group flex w-[92px] shrink-0 flex-col items-center gap-2 text-center lg:w-auto"
                  >
                    <span className="h-16 w-16 overflow-hidden rounded-full bg-white p-[3px] ring-1 ring-[#D7DED8] shadow-[0_6px_16px_-12px_rgba(23,27,24,0.22)] transition-all duration-300 group-hover:-translate-y-0.5 group-hover:ring-2 group-hover:ring-[#164A36] sm:h-[72px] sm:w-[72px]">
                      <img
                        src={resolveCategoryImage(cat.slug, cat.image)}
                        alt={cat.name}
                        onError={handleImageFallback}
                        className="h-full w-full rounded-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </span>
                    <div className="px-0.5">
                      <span className="line-clamp-2 text-xs font-medium leading-tight text-[#171B18] transition-colors group-hover:text-[#164A36]">
                        {cat.name}
                      </span>
                      {typeof cat.products_count === 'number' && cat.products_count > 0 && (
                        <span className="mt-0.5 block text-[10px] tabular-nums text-[#929A93]">
                          {cat.products_count} items
                        </span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </Container>
          </section>
        ) : null;

      case 'best_sellers':
        return (
          <section key="best_sellers" data-reveal className="py-8 sm:py-14">
            <Container>
              <div className="mb-5 flex items-end justify-between gap-4 sm:mb-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#2F7655] sm:text-[11px]">
                    {cfg.subtitle?.trim() || 'Curated Favorites'}
                  </p>
                  <h2 className="font-display mt-1 text-xl font-bold text-[#171B18] sm:text-3xl">
                    {cfg.title?.trim() || t.home.bestSellersTitle}
                  </h2>
                </div>
                <Link
                  to="/shop?is_featured=true"
                  className="shrink-0 text-xs font-semibold text-[#164A36] hover:underline"
                >
                  {t.home.viewAll} →
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                {bestSellers.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              <div className="mt-6 flex justify-center sm:mt-7">
                <Link
                  to="/shop?is_featured=true"
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[#171B18] bg-white px-7 text-xs font-semibold text-[#171B18] transition-colors hover:bg-[#171B18] hover:text-white sm:h-10 sm:rounded-lg"
                >
                  Explore all
                </Link>
              </div>
            </Container>
          </section>
        );

      case 'product_types':
        return (
          <div key="product_types">
            <section data-reveal className="border-t border-[#E7EBE7] bg-white py-8 sm:py-14">
              <Container>
                <div className="mb-4 sm:mb-5">
                  <h2 className="font-display text-xl font-bold text-[#171B18] sm:text-3xl">
                    {cfg.title?.trim() || 'Shop by Product Type'}
                  </h2>
                </div>

                <div
                  role="tablist"
                  aria-label="Shop by product type"
                  className="scrollbar-hide mb-5 flex items-center gap-5 overflow-x-auto border-b border-[#E7EBE7] sm:mb-6 sm:gap-6"
                >
                  {PRODUCT_TYPE_TABS.map((tab) => {
                    const active = productTypeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setProductTypeTab(tab.id)}
                        className={`min-h-[42px] shrink-0 border-b-2 pb-2 text-[13px] font-medium transition-colors sm:min-h-0 sm:pb-2.5 sm:text-sm ${
                          active
                            ? 'border-[#164A36] font-semibold text-[#171B18]'
                            : 'border-transparent text-[#626B64] hover:text-[#171B18]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                  {productTypeProducts.map((product) => (
                    <ProductCard key={`${productTypeTab}-${product.id}`} product={product} />
                  ))}
                </div>

                <div className="mt-6 flex justify-center sm:mt-7">
                  <Link
                    to="/shop"
                    className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[#171B18] bg-white px-7 text-xs font-semibold text-[#171B18] transition-colors hover:bg-[#171B18] hover:text-white sm:h-10 sm:rounded-lg"
                  >
                    View all
                  </Link>
                </div>
              </Container>
            </section>

            {(data?.categories?.length ?? 0) > 0 && sectionOrderHas('routine_rail') && (
              <section data-reveal className="border-t border-[#E7EBE7] bg-[#FCFDFB] py-8 sm:py-14">
                <Container>
                  <div className="mb-5 flex items-end justify-between gap-4 sm:mb-6">
                    <div>
                      <h2 className="font-display text-xl font-bold text-[#171B18] sm:text-3xl">
                        {t.home.categoriesTitle}
                      </h2>
                      <p className="mt-1 text-xs text-[#626B64] sm:text-sm">
                        {t.home.categoriesSubtitle}
                      </p>
                    </div>
                    <Link
                      to="/shop"
                      className="shrink-0 text-xs font-semibold text-[#164A36] hover:underline"
                    >
                      {t.home.viewAll} →
                    </Link>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                    {data!.categories.map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/shop?category=${cat.slug}`}
                        className="group overflow-hidden rounded-[14px] border border-[#E7EBE7] bg-white transition-all hover:border-[#164A36]/50"
                      >
                        <div className="relative aspect-square overflow-hidden bg-[#F7F9F7]">
                          <img
                            src={resolveCategoryImage(cat.slug, cat.image)}
                            alt={cat.name}
                            onError={handleImageFallback}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
                          <span className="absolute inset-x-3 bottom-3 text-sm font-semibold text-white">
                            {cat.name}
                          </span>
                        </div>
                        <div className="flex items-center justify-between px-3 py-2.5 text-xs text-[#626B64] sm:px-3.5">
                          <span>{cat.products_count ?? 0} items</span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#164A36] transition-transform group-hover:translate-x-0.5" />
                        </div>
                      </Link>
                    ))}
                  </div>
                </Container>
              </section>
            )}
          </div>
        );

      case 'ingredients':
        return (
          <section key="ingredients" data-reveal className="border-t border-[#E7EBE7] bg-white py-8 sm:py-14">
            <Container>
              <div className="mb-4 sm:mb-5">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#2F7655] sm:text-[11px]">
                  {cfg.subtitle?.trim() || 'Clinical Science'}
                </p>
                <h2 className="font-display mt-1 text-xl font-bold text-[#171B18] sm:text-3xl">
                  {cfg.title?.trim() || 'Shop by Active Ingredient'}
                </h2>
              </div>

              <div
                role="tablist"
                aria-label="Shop by active ingredient"
                className="scrollbar-hide mb-5 flex items-center gap-5 overflow-x-auto border-b border-[#E7EBE7] sm:mb-6 sm:gap-6"
              >
                {INGREDIENT_TABS.map((tab) => {
                  const active = ingredientTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setIngredientTab(tab.id)}
                      className={`min-h-[42px] shrink-0 border-b-2 pb-2 text-[13px] font-medium transition-colors sm:min-h-0 sm:pb-2.5 sm:text-sm ${
                        active
                          ? 'border-[#164A36] font-semibold text-[#171B18]'
                          : 'border-transparent text-[#626B64] hover:text-[#171B18]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                {ingredientProducts.map((product) => (
                  <ProductCard key={`${ingredientTab}-${product.id}`} product={product} />
                ))}
              </div>
            </Container>
          </section>
        );

      case 'skin_concerns':
        return (
          <section key="skin_concerns" data-reveal className="border-t border-[#E7EBE7] bg-[#FCFDFB] py-8 sm:py-14">
            <Container>
              <div className="mb-5 flex items-end justify-between gap-4 sm:mb-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#2F7655] sm:text-[11px]">
                    {cfg.subtitle?.trim() || 'Targeted Solutions'}
                  </p>
                  <h2 className="font-display mt-1 text-xl font-bold text-[#171B18] sm:text-3xl">
                    {cfg.title?.trim() || 'Shop by Skin Concern'}
                  </h2>
                </div>
                <Link to="/shop" className="shrink-0 text-xs font-semibold text-[#164A36] hover:underline">
                  Full Discovery →
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {CONCERN_CARDS.map((card) => {
                  const Icon = card.icon;
                  return (
                    <Link
                      key={card.slug}
                      to={`/shop?skin_concern=${card.slug}`}
                      className="group flex items-start gap-3.5 rounded-[14px] border border-[#E7EBE7] bg-white p-4 transition-colors hover:border-[#164A36]"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F1F6F3] text-[#164A36] transition-colors group-hover:bg-[#164A36] group-hover:text-white">
                        <Icon className="h-4.5 w-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#171B18]">{card.title}</p>
                        <p className="mt-0.5 text-xs text-[#626B64]">{card.subtitle}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </Container>
          </section>
        );

      case 'new_arrivals':
        return (
          <section key="new_arrivals" data-reveal className="border-t border-[#E7EBE7] bg-white py-8 sm:py-14">
            <Container>
              <div className="mb-5 flex items-end justify-between gap-4 sm:mb-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#2F7655] sm:text-[11px]">
                    {cfg.subtitle?.trim() || 'Freshly Stocked Batches'}
                  </p>
                  <h2 className="font-display mt-1 text-xl font-bold text-[#171B18] sm:text-3xl">
                    {cfg.title?.trim() || t.home.newArrivalsTitle}
                  </h2>
                </div>
                <Link
                  to="/shop?sort=newest"
                  className="shrink-0 text-xs font-semibold text-[#164A36] hover:underline"
                >
                  {t.home.viewAll} →
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                {newArrivals.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </Container>
          </section>
        );

      case 'recently_viewed':
        return recentlyViewed.length > 0 ? (
          <section key="recently_viewed" data-reveal className="border-t border-[#E7EBE7] bg-[#FCFDFB] py-8 sm:py-12">
            <Container>
              <h2 className="font-display mb-4 text-xl font-bold text-[#171B18] sm:mb-5 sm:text-2xl">
                {cfg.title?.trim() || 'Recently Viewed'}
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                {recentlyViewed.map((product) => (
                  <ProductCard key={`recent-${product.id}`} product={product} />
                ))}
              </div>
            </Container>
          </section>
        ) : null;

      case 'brands':
        return (data?.featured_brands?.length ?? 0) > 0 ? (
          <section key="brands" data-reveal className="border-t border-[#E7EBE7] bg-white py-8 sm:py-12">
            <Container>
              <div className="mb-5 flex items-end justify-between gap-4 sm:mb-6">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#171B18] sm:text-3xl">
                    {cfg.title?.trim() || t.home.brandsTitle}
                  </h2>
                  <p className="mt-1 text-xs text-[#626B64] sm:text-sm">
                    {cfg.subtitle?.trim() || t.home.brandsSubtitle}
                  </p>
                </div>
                <Link
                  to="/brands"
                  className="shrink-0 text-xs font-semibold text-[#164A36] hover:underline"
                >
                  {t.home.viewAllBrands} →
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-6">
                {data!.featured_brands.slice(0, 12).map((brand) => {
                  const label = cleanCatalogLabel(brand.name);
                  return (
                    <Link
                      key={brand.id}
                      to={`/brands/${brand.slug}`}
                      className="flex flex-col items-center justify-center rounded-[14px] border border-[#E7EBE7] bg-[#F7F9F7] p-3.5 text-center transition-colors hover:border-[#164A36] hover:bg-white sm:p-4"
                    >
                      <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-[#E7EBE7] bg-white text-xs font-bold text-[#164A36]">
                        {brand.logo ? (
                          <img
                            src={brand.logo}
                            alt={label}
                            className="h-full w-full object-contain p-1"
                          />
                        ) : (
                          label.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <p className="mt-2 max-w-full truncate text-xs font-semibold text-[#171B18]">{label}</p>
                      <p className="mt-0.5 text-[11px] text-[#626B64] sm:text-[10px]">{brand.country}</p>
                    </Link>
                  );
                })}
              </div>
            </Container>
          </section>
        ) : null;

      default:
        return null;
    }
  };

  const aboveFoldKeys = new Set(['hero', 'promise', 'routine_rail']);
  const topSections = activeSections.filter((s) => aboveFoldKeys.has(s.key));
  const catalogSections = activeSections.filter((s) => !aboveFoldKeys.has(s.key));

  return (
    <div ref={pageRef} className="bg-[#FCFDFB] text-[#171B18]">
      <PageMeta
        rawTitle
        title="NovaTrend — Authentic Korean & French Skincare in Cambodia"
        description="Shop authentic K-Beauty, French derm skincare, serums, cleansers, sunscreens, and cosmetics at NovaTrend Cambodia. Pay with ABA KHQR or Cash on Delivery with $1.50 J&T Express & Vireak Buntham delivery."
        canonicalPath="/"
      />

      {isLoading ? (
        <HomePageSkeleton />
      ) : isError ? (
        <Container className="py-12">
          <ErrorState message={extractApiErrorMessage(error)} onRetry={() => refetch()} />
        </Container>
      ) : (
        <>
          {topSections.map((cfg) => renderSectionNode(cfg))}
          {catalogSections.map((cfg) => renderSectionNode(cfg))}
        </>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  ChevronDown,
  Droplets,
  Leaf,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Wind,
  X,
} from 'lucide-react';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { Pagination } from '../../components/common/Pagination';
import { Drawer } from '../../components/common/Drawer';
import { ProductGrid } from '../../components/product/ProductGrid';
import { ProductGridSkeleton, ShopPageSkeleton } from '../../components/feedback/LoadingSkeleton';
import { EmptyState } from '../../components/feedback/EmptyState';
import { ErrorState } from '../../components/feedback/ErrorState';
import { productApi, type ProductQueryFilters } from '../../services/product-api';
import { brandApi } from '../../services/brand-api';
import { categoryApi } from '../../services/category-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { useTranslation } from '../../hooks/useTranslation';
import { cleanCatalogLabel, handleImageFallback, resolveCategoryImage } from '../../utils/visuals';
import { buildShopProductsQueryKey, prefetchShopPath } from '../../utils/prefetch';
import { buildCollectionSchema } from '../../utils/seo';

const SKIN_TYPES = [
  { value: 'oily', label: 'Oily', subtitle: 'Oil-control & light gel', icon: Wind },
  { value: 'dry', label: 'Dry', subtitle: 'Deep hydration & ceramide', icon: Droplets },
  { value: 'sensitive', label: 'Sensitive', subtitle: 'Fragrance-free & calm', icon: Leaf },
  { value: 'acne-prone', label: 'Acne-Prone', subtitle: 'BHA pore clarifying', icon: Sparkles },
  { value: 'combination', label: 'Combination', subtitle: 'Balanced hydration', icon: Sun },
  { value: 'normal', label: 'Normal', subtitle: 'Daily radiance care', icon: Shield },
] as const;

const SKIN_CONCERNS = [
  { value: 'acne', label: 'Acne & Breakouts' },
  { value: 'dryness', label: 'Dryness & Dehydration' },
  { value: 'dullness', label: 'Dullness' },
  { value: 'redness', label: 'Redness & Sensitivity' },
  { value: 'sun_damage', label: 'Sun Damage & UV' },
  { value: 'hyperpigmentation', label: 'Hyperpigmentation' },
  { value: 'aging', label: 'Fine Lines & Aging' },
];

type FilterGroupKey = 'category' | 'brand' | 'skinType' | 'concern' | 'price';

export function ShopPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const itemsSectionRef = useRef<HTMLDivElement>(null);

  const search = searchParams.get('search') ?? '';
  const [searchInput, setSearchInput] = useState(search);

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  useEffect(() => {
    if (searchInput === search) return;
    const handle = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (searchInput.trim()) {
        next.set('search', searchInput.trim());
      } else {
        next.delete('search');
      }
      next.delete('page');
      setSearchParams(next);
    }, 280);
    return () => window.clearTimeout(handle);
  }, [searchInput, search, searchParams, setSearchParams]);

  const [openGroups, setOpenGroups] = useState<Record<FilterGroupKey, boolean>>({
    category: true,
    brand: true,
    skinType: true,
    concern: false,
    price: false,
  });

  const toggleGroup = (key: FilterGroupKey) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const category = searchParams.get('category') ?? '';
  const brand = searchParams.get('brand') ?? '';
  const skin_type = searchParams.get('skin_type') ?? '';
  const skin_concern = searchParams.get('skin_concern') ?? '';
  const min_price = searchParams.get('min_price') ?? '';
  const max_price = searchParams.get('max_price') ?? '';
  const is_featured = searchParams.get('is_featured') === 'true' ? true : undefined;
  const in_stock = searchParams.get('in_stock') === 'true';
  const sort = (searchParams.get('sort') as ProductQueryFilters['sort']) || 'newest';
  const page = Number(searchParams.get('page') || 1);

  const { data: brands = [] } = useQuery({
    queryKey: ['brands'],
    queryFn: () => brandApi.getBrands(),
    staleTime: 120_000,
  });

  const { data: categories = [], isLoading: categoriesLoading } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoryApi.getCategories(),
    staleTime: 120_000,
  });

  const flatCategories = categories.flatMap((c) => [c, ...(c.children ?? [])]);

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: buildShopProductsQueryKey({
      search,
      category,
      brand,
      skin_type,
      skin_concern,
      min_price,
      max_price,
      is_featured,
      in_stock,
      sort,
      page,
    }),
    queryFn: () =>
      productApi.getProducts({
        search: search || undefined,
        category: category || undefined,
        brand: brand || undefined,
        skin_type: skin_type || undefined,
        skin_concern: skin_concern || undefined,
        min_price: min_price || undefined,
        max_price: max_price || undefined,
        is_featured,
        in_stock: in_stock ? true : undefined,
        sort,
        page,
        per_page: 12,
      }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

  const scrollToItems = () => {
    if (typeof itemsSectionRef.current?.scrollIntoView === 'function') {
      itemsSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const updateFilter = (key: string, value: string, shouldScrollToItems = false) => {
    const next = new URLSearchParams(searchParams);
    if (!value) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    next.delete('page');
    setSearchParams(next);
    if (shouldScrollToItems) {
      requestAnimationFrame(scrollToItems);
    }
  };

  const clearAllFilters = () => {
    setSearchInput('');
    setSearchParams({});
  };

  const displayedProducts = data?.products ?? [];
  const totalCount = data?.meta?.total ?? displayedProducts.length;

  const activeFilterChips: { key: string; label: string }[] = [];
  if (search) activeFilterChips.push({ key: 'search', label: `"${search}"` });
  if (category) {
    const catName = flatCategories.find((c) => c.slug === category)?.name ?? category;
    activeFilterChips.push({ key: 'category', label: catName });
  }
  if (brand) {
    const brandName = cleanCatalogLabel(brands.find((b) => b.slug === brand)?.name ?? brand);
    activeFilterChips.push({ key: 'brand', label: brandName });
  }
  if (skin_type) {
    const stLabel = SKIN_TYPES.find((s) => s.value === skin_type)?.label ?? skin_type;
    activeFilterChips.push({ key: 'skin_type', label: `Skin: ${stLabel}` });
  }
  if (skin_concern) {
    const concernLabel =
      SKIN_CONCERNS.find((sc) => sc.value === skin_concern)?.label ?? skin_concern;
    activeFilterChips.push({ key: 'skin_concern', label: concernLabel });
  }
  if (min_price) activeFilterChips.push({ key: 'min_price', label: `Min $${min_price}` });
  if (max_price) activeFilterChips.push({ key: 'max_price', label: `Max $${max_price}` });
  if (is_featured) activeFilterChips.push({ key: 'is_featured', label: 'Best Sellers' });
  if (in_stock) activeFilterChips.push({ key: 'in_stock', label: t.shop.inStockOnly });

  const hasAnyActiveFilter = activeFilterChips.length > 0;

  const mosaicTiles = flatCategories.slice(0, 6);

  const renderCollapsibleHeader = (key: FilterGroupKey, label: string) => (
    <button
      type="button"
      aria-expanded={openGroups[key]}
      onClick={() => toggleGroup(key)}
      className="flex w-full items-center justify-between py-1 text-left"
    >
      <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#171B18]">
        {label}
      </span>
      <ChevronDown
        className={`h-3.5 w-3.5 text-[#929A93] transition-transform duration-200 ${
          openGroups[key] ? 'rotate-180 text-[#164A36]' : ''
        }`}
      />
    </button>
  );

  const renderFilterControls = (fromMobileDrawer = false) => (
    <div className="space-y-4">
      <div>
        <label
          htmlFor={fromMobileDrawer ? 'shop-search-mobile' : 'shop-search-input'}
          className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#171B18]"
        >
          {t.shop.search}
        </label>
        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#929A93]" />
          <input
            id={fromMobileDrawer ? 'shop-search-mobile' : 'shop-search-input'}
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search products or ingredients..."
            className="h-9 w-full rounded-xl border border-[#E7EBE7] bg-white pl-9 pr-8 text-xs text-[#171B18] placeholder:text-[#929A93] focus:border-[#164A36] focus:outline-none"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                updateFilter('search', '');
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#929A93] hover:text-[#171B18]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Category Filter */}
      <div className="border-t border-[#E7EBE7] pt-3.5">
        {renderCollapsibleHeader('category', t.shop.category)}
        {openGroups.category && (
          <div className="mt-2.5 flex flex-col gap-1">
            <button
              type="button"
              onClick={() => updateFilter('category', '', true)}
              className={`rounded-lg px-2.5 py-1 text-left text-xs transition-colors ${
                !category
                  ? 'bg-[#F1F6F3] font-semibold text-[#164A36]'
                  : 'text-[#626B64] hover:bg-[#F7F9F7] hover:text-[#171B18]'
              }`}
            >
              {t.shop.allCategories}
            </button>
            {flatCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => updateFilter('category', cat.slug, true)}
                className={`rounded-lg px-2.5 py-1 text-left text-xs transition-colors ${
                  category === cat.slug
                    ? 'bg-[#F1F6F3] font-semibold text-[#164A36]'
                    : 'text-[#626B64] hover:bg-[#F7F9F7] hover:text-[#171B18]'
                }`}
              >
                {cat.parent_id ? `— ${cat.name}` : cat.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Brand Filter */}
      <div className="border-t border-[#E7EBE7] pt-3.5">
        {renderCollapsibleHeader('brand', t.shop.brand)}
        {openGroups.brand && (
          <div className="mt-2.5 flex flex-col gap-1">
            <button
              type="button"
              onClick={() => updateFilter('brand', '', true)}
              className={`rounded-lg px-2.5 py-1 text-left text-xs transition-colors ${
                !brand
                  ? 'bg-[#F1F6F3] font-semibold text-[#164A36]'
                  : 'text-[#626B64] hover:bg-[#F7F9F7] hover:text-[#171B18]'
              }`}
            >
              {t.shop.allBrands}
            </button>
            {brands.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => updateFilter('brand', b.slug, true)}
                className={`rounded-lg px-2.5 py-1 text-left text-xs transition-colors ${
                  brand === b.slug
                    ? 'bg-[#F1F6F3] font-semibold text-[#164A36]'
                    : 'text-[#626B64] hover:bg-[#F7F9F7] hover:text-[#171B18]'
                }`}
              >
                {cleanCatalogLabel(b.name)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Skin Type Filter */}
      <div className="border-t border-[#E7EBE7] pt-3.5">
        {renderCollapsibleHeader('skinType', t.shop.skinType)}
        {openGroups.skinType && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {SKIN_TYPES.map((st) => (
              <button
                key={st.value}
                type="button"
                onClick={() =>
                  updateFilter('skin_type', skin_type === st.value ? '' : st.value, true)
                }
                className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                  skin_type === st.value
                    ? 'border-[#164A36] bg-[#164A36] text-white'
                    : 'border-[#E7EBE7] bg-white text-[#626B64] hover:border-[#164A36] hover:text-[#171B18]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Skin Concern Filter */}
      <div className="border-t border-[#E7EBE7] pt-3.5">
        {renderCollapsibleHeader('concern', t.shop.skinConcern)}
        {openGroups.concern && (
          <div className="mt-2.5 flex flex-col gap-1">
            {SKIN_CONCERNS.map((sc) => (
              <button
                key={sc.value}
                type="button"
                onClick={() =>
                  updateFilter('skin_concern', skin_concern === sc.value ? '' : sc.value, true)
                }
                className={`rounded-lg px-2.5 py-1 text-left text-xs transition-colors ${
                  skin_concern === sc.value
                    ? 'bg-[#F1F6F3] font-semibold text-[#164A36]'
                    : 'text-[#626B64] hover:bg-[#F7F9F7] hover:text-[#171B18]'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Price Range */}
      <div className="border-t border-[#E7EBE7] pt-3.5">
        {renderCollapsibleHeader('price', t.shop.priceRange)}
        {openGroups.price && (
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <input
              type="number"
              min="0"
              placeholder={t.shop.minPrice}
              aria-label="Minimum price USD"
              value={min_price}
              onChange={(e) => updateFilter('min_price', e.target.value)}
              className="h-9 rounded-xl border border-[#E7EBE7] bg-white px-2.5 text-xs text-[#171B18] focus:border-[#164A36] focus:outline-none"
            />
            <input
              type="number"
              min="0"
              placeholder={t.shop.maxPrice}
              aria-label="Maximum price USD"
              value={max_price}
              onChange={(e) => updateFilter('max_price', e.target.value)}
              className="h-9 rounded-xl border border-[#E7EBE7] bg-white px-2.5 text-xs text-[#171B18] focus:border-[#164A36] focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Availability & Actions */}
      <div className="space-y-3 border-t border-[#E7EBE7] pt-3.5">
        <label className="flex cursor-pointer items-center gap-2 text-xs text-[#171B18]">
          <input
            type="checkbox"
            checked={in_stock}
            onChange={(e) => updateFilter('in_stock', e.target.checked ? 'true' : '')}
            className="h-4 w-4 rounded accent-[#164A36]"
          />
          <span>{t.shop.inStockOnly}</span>
        </label>

        {hasAnyActiveFilter && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="w-full rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] py-2 text-xs font-semibold text-[#171B18] transition-colors hover:border-[#164A36]"
          >
            {t.shop.clearAll}
          </button>
        )}

        {fromMobileDrawer && (
          <button
            type="button"
            onClick={() => {
              setMobileFilterOpen(false);
              requestAnimationFrame(scrollToItems);
            }}
            className="w-full rounded-full bg-[#164A36] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#103D2D]"
          >
            View {totalCount} Item{totalCount === 1 ? '' : 's'}
          </button>
        )}
      </div>
    </div>
  );

  if (isLoading && categoriesLoading && !data) {
    return <ShopPageSkeleton />;
  }

  const activeCategoryName = category
    ? cleanCatalogLabel(flatCategories.find((c) => c.slug === category)?.name) ||
      category.replace(/-/g, ' ')
    : '';
  const activeBrandName = brand
    ? cleanCatalogLabel(brands.find((b) => b.slug === brand)?.name) || brand.replace(/-/g, ' ')
    : '';
  const shopSeoTitle = activeCategoryName
    ? `${activeCategoryName} — Skincare Collection`
    : activeBrandName
      ? `${activeBrandName} Collection`
      : skin_type
        ? `${skin_type.replace(/-/g, ' ')} Skin Collection`
        : 'Shop All Skincare & Cosmetics';
  const shopSeoDesc = activeCategoryName
    ? `Browse authentic ${activeCategoryName} in Cambodia at NovaTrend. Batch-verified freshness with $1.50 J&T Express & Vireak Buntham delivery.`
    : activeBrandName
      ? `Shop authentic ${activeBrandName} skincare stocked in Phnom Penh at NovaTrend Cambodia.`
      : t.shop.subtitle;
  const shopCanonicalPath = category
    ? `/shop?category=${encodeURIComponent(category)}`
    : brand
      ? `/shop?brand=${encodeURIComponent(brand)}`
      : skin_type
        ? `/shop?skin_type=${encodeURIComponent(skin_type)}`
        : '/shop';

  return (
    <div className="bg-[#FCFDFB] py-5 sm:py-7">
      <PageMeta
        title={shopSeoTitle}
        description={shopSeoDesc}
        canonicalPath={shopCanonicalPath}
        keywords={`${activeCategoryName || activeBrandName || 'Skincare'}, NovaTrend shop, Korean skincare Cambodia, French skincare, ABA KHQR`}
        jsonLd={buildCollectionSchema({
          name: shopSeoTitle,
          description: shopSeoDesc,
          path: shopCanonicalPath,
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: activeCategoryName || activeBrandName || t.shop.title, path: shopCanonicalPath },
          ],
        })}
      />

      <Container>
        <Breadcrumbs items={[{ label: t.shop.title }]} />

        {/* Clean Shop Page Header */}
        <div className="flex flex-col justify-between gap-3 border-b border-[#E7EBE7] pb-4 md:flex-row md:items-end">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#171B18] sm:text-4xl">
              {t.shop.title}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#626B64] sm:text-sm">{t.shop.subtitle}</p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#E7EBE7] bg-white px-4 text-xs font-semibold text-[#171B18] transition-colors hover:border-[#164A36] lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4 text-[#164A36]" />
              <span>
                {t.shop.filters}
                {activeFilterChips.length > 0 ? ` (${activeFilterChips.length})` : ''}
              </span>
            </button>

            <div className="flex items-center gap-2">
              <label htmlFor="shop-sort-select" className="hidden text-xs font-medium text-[#626B64] sm:inline">
                {t.shop.sortBy}:
              </label>
              <select
                id="shop-sort-select"
                aria-label={t.shop.sortBy}
                value={sort}
                onChange={(e) => updateFilter('sort', e.target.value, true)}
                className="min-h-[42px] w-full rounded-xl border border-[#E7EBE7] bg-white px-3 text-sm font-medium text-[#171B18] focus:border-[#164A36] focus:outline-none sm:h-9 sm:min-h-[36px] sm:w-auto sm:text-xs"
              >
                <option value="newest">{t.shop.sortNewest}</option>
                <option value="featured">{t.shop.sortFeatured}</option>
                <option value="price_asc">{t.shop.sortPriceAsc}</option>
                <option value="price_desc">{t.shop.sortPriceDesc}</option>
                <option value="name_asc">{t.shop.sortNameAsc}</option>
                <option value="name_desc">{t.shop.sortNameDesc}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Minimalist Mobile-Matching Discovery Mosaic + Shop by Skin Type (shown when unfiltered) */}
        {!hasAnyActiveFilter && (
          <div className="my-5 space-y-5 sm:my-6 sm:space-y-6">
            {/* Full-Width All Products Banner + 3x2 Mosaic */}
            <div className="space-y-3">
              <button
                type="button"
                onClick={scrollToItems}
                className="group relative flex min-h-[96px] w-full items-center justify-between gap-3 overflow-hidden rounded-[16px] border border-[#E7EBE7] bg-[#164A36] px-4 py-4 text-left text-white sm:h-32 sm:px-6"
              >
                <div className="min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8ED6B3] sm:text-[10px]">
                    Complete Curated Archive
                  </span>
                  <h2 className="font-display mt-0.5 text-xl font-bold sm:mt-1 sm:text-3xl">
                    All Products ({totalCount})
                  </h2>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-2 text-xs font-semibold text-white transition-colors group-hover:bg-white group-hover:text-[#164A36] sm:px-4">
                  <span>Browse</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>

              {mosaicTiles.length > 0 && (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">
                  {mosaicTiles.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onMouseEnter={() => prefetchShopPath(queryClient, `/shop?category=${cat.slug}`)}
                      onFocus={() => prefetchShopPath(queryClient, `/shop?category=${cat.slug}`)}
                      onClick={() => updateFilter('category', cat.slug, true)}
                      className="group relative aspect-square overflow-hidden rounded-[12px] border border-[#E7EBE7] bg-[#F7F9F7] sm:rounded-[14px]"
                    >
                      <img
                        src={resolveCategoryImage(cat.slug, cat.image)}
                        alt={cat.name}
                        onError={handleImageFallback}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                      <span className="absolute inset-x-1.5 bottom-2 text-center text-xs font-semibold leading-tight text-white sm:inset-x-2 sm:bottom-2.5">
                        {cat.name}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Shop by Skin Type Section (Moved cleanly from Home into Shop matching Mobile UI) */}
            <div className="rounded-[16px] border border-[#E7EBE7] bg-white p-4 sm:p-5">
              <div className="mb-3.5 flex flex-col justify-between gap-1 sm:mb-4 sm:flex-row sm:items-end">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#2F7655] sm:text-[11px]">
                    Personalized Matching
                  </p>
                  <h2 className="font-display text-lg font-bold text-[#171B18] sm:text-xl">
                    Shop by Skin Type
                  </h2>
                </div>
                <span className="text-xs text-[#626B64]">
                  Tap your skin profile to filter tailored formulas
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                {SKIN_TYPES.map((st) => {
                  const Icon = st.icon;
                  return (
                    <button
                      key={st.value}
                      type="button"
                      onMouseEnter={() => prefetchShopPath(queryClient, `/shop?skin_type=${st.value}`)}
                      onFocus={() => prefetchShopPath(queryClient, `/shop?skin_type=${st.value}`)}
                      onClick={() => updateFilter('skin_type', st.value, true)}
                      className="group flex flex-col items-start rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-3 text-left transition-all hover:border-[#164A36] hover:bg-white"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F1F6F3] text-[#164A36] transition-colors group-hover:bg-[#164A36] group-hover:text-white">
                        <Icon className="h-4 w-4" />
                      </div>
                      <p className="mt-2 text-xs font-semibold text-[#171B18] sm:mt-2.5">{st.label}</p>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#626B64] sm:text-xs">{st.subtitle}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Quick Category Jump Bar & Server Total */}
        <div className="my-4 flex flex-wrap items-center justify-between gap-3">
          <div className="scrollbar-hide flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => updateFilter('category', '', true)}
              className={`min-h-[38px] shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors sm:min-h-0 sm:px-3.5 ${
                !category
                  ? 'border-[#164A36] bg-[#164A36] text-white'
                  : 'border-[#E7EBE7] bg-white text-[#626B64] hover:border-[#164A36] hover:text-[#171B18]'
              }`}
            >
              {t.shop.allCategories}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onMouseEnter={() => prefetchShopPath(queryClient, `/shop?category=${cat.slug}`)}
                onFocus={() => prefetchShopPath(queryClient, `/shop?category=${cat.slug}`)}
                onClick={() => updateFilter('category', cat.slug, true)}
                className={`min-h-[38px] shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors sm:min-h-0 sm:px-3.5 ${
                  category === cat.slug
                    ? 'border-[#164A36] bg-[#164A36] text-white'
                    : 'border-[#E7EBE7] bg-white text-[#626B64] hover:border-[#164A36] hover:text-[#171B18]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs text-[#626B64]">
            {isFetching && !isLoading && (
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-[#164A36]" />
            )}
            <span>
              {t.shop.showingResults}:{' '}
              <strong className="font-semibold tabular-nums text-[#171B18]">{totalCount}</strong>
            </span>
          </div>
        </div>

        {activeFilterChips.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center gap-2">
            {activeFilterChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => {
                  if (chip.key === 'search') setSearchInput('');
                  updateFilter(chip.key, '');
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#164A36]/25 bg-[#F1F6F3] px-3 py-1 text-xs font-medium text-[#164A36] transition-colors hover:border-[#164A36]"
              >
                <span>{chip.label}</span>
                <X className="h-3 w-3" />
              </button>
            ))}
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-xs font-semibold text-[#164A36] underline"
            >
              {t.shop.clearAll}
            </button>
          </div>
        )}

        {/* Two-Column Catalog Layout */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <aside aria-label="Catalog Filters" className="hidden lg:col-span-3 lg:block">
            <div className="overscroll-contain rounded-2xl border border-[#E7EBE7] bg-white p-4 lg:sticky lg:top-[76px] lg:max-h-[calc(100vh-92px)] lg:overflow-y-auto">
              <div className="mb-3 flex items-center justify-between border-b border-[#E7EBE7] pb-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#171B18]">
                  {t.shop.filters}
                </span>
                <button
                  type="button"
                  onClick={scrollToItems}
                  className="text-[11px] font-medium text-[#164A36] hover:underline"
                >
                  Jump to items
                </button>
              </div>
              {renderFilterControls(false)}
            </div>
          </aside>

          <div
            id="shop-items"
            ref={itemsSectionRef}
            className="scroll-mt-20 lg:col-span-9 lg:min-h-[680px]"
          >
            {isLoading || (categoriesLoading && !data) ? (
              <ProductGridSkeleton count={9} />
            ) : isError ? (
              <ErrorState message={extractApiErrorMessage(error)} onRetry={() => refetch()} />
            ) : displayedProducts.length === 0 ? (
              <EmptyState
                title={t.shop.noResultsTitle}
                description={t.shop.noResultsDesc}
                action={
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="rounded-full bg-[#164A36] px-6 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#103D2D]"
                  >
                    {t.shop.clearAll}
                  </button>
                }
              />
            ) : (
              <>
                <ProductGrid products={displayedProducts} />
                <Pagination
                  currentPage={data?.meta?.current_page ?? 1}
                  lastPage={data?.meta?.last_page ?? 1}
                  onPageChange={(nextPage) => {
                    const next = new URLSearchParams(searchParams);
                    next.set('page', String(nextPage));
                    setSearchParams(next);
                    requestAnimationFrame(scrollToItems);
                  }}
                />
              </>
            )}
          </div>
        </div>
      </Container>

      <Drawer
        isOpen={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        title={t.shop.filters}
        side="left"
      >
        {renderFilterControls(true)}
      </Drawer>
    </div>
  );
}

import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { SlidersHorizontal, X } from 'lucide-react';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { Pagination } from '../../components/common/Pagination';
import { Drawer } from '../../components/common/Drawer';
import { ProductGrid } from '../../components/product/ProductGrid';
import { ProductGridSkeleton } from '../../components/feedback/LoadingSkeleton';
import { EmptyState } from '../../components/feedback/EmptyState';
import { ErrorState } from '../../components/feedback/ErrorState';
import { productApi, type ProductQueryFilters } from '../../services/product-api';
import { brandApi } from '../../services/brand-api';
import { categoryApi } from '../../services/category-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { useTranslation } from '../../hooks/useTranslation';

const SKIN_TYPES = ['dry', 'oily', 'combination', 'sensitive', 'normal'];
const SKIN_CONCERNS = [
  { value: 'dryness', label: 'Dryness & Dehydration' },
  { value: 'dullness', label: 'Dullness' },
  { value: 'redness', label: 'Redness & Sensitivity' },
  { value: 'sun_damage', label: 'Sun Damage & UV' },
  { value: 'hyperpigmentation', label: 'Hyperpigmentation' },
  { value: 'aging', label: 'Fine Lines & Aging' },
];

export function ShopPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);

  const search = searchParams.get('search') ?? '';
  const category = searchParams.get('category') ?? '';
  const brand = searchParams.get('brand') ?? '';
  const skin_type = searchParams.get('skin_type') ?? '';
  const skin_concern = searchParams.get('skin_concern') ?? '';
  const min_price = searchParams.get('min_price') ?? '';
  const max_price = searchParams.get('max_price') ?? '';
  const is_featured = searchParams.get('is_featured') === 'true' ? true : undefined;
  const sort = (searchParams.get('sort') as ProductQueryFilters['sort']) || 'newest';
  const page = Number(searchParams.get('page') || 1);

  const { data: brands = [] } = useQuery({
    queryKey: ['brands'],
    queryFn: () => brandApi.getBrands(),
    staleTime: 60_000,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoryApi.getCategories(),
    staleTime: 60_000,
  });

  const flatCategories = categories.flatMap((c) => [c, ...(c.children ?? [])]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: [
      'products',
      { search, category, brand, skin_type, skin_concern, min_price, max_price, is_featured, sort, page },
    ],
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
        sort,
        page,
        per_page: 12,
      }),
  });

  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    next.delete('page');
    setSearchParams(next);
  };

  const clearAllFilters = () => {
    setInStockOnly(false);
    setSearchParams({});
  };

  const rawProducts = data?.products ?? [];
  const displayedProducts = inStockOnly
    ? rawProducts.filter((p) => p.variants?.some((v) => v.in_stock && v.available_quantity > 0))
    : rawProducts;

  const activeFilterChips: { key: string; label: string }[] = [];
  if (search) activeFilterChips.push({ key: 'search', label: `"${search}"` });
  if (category) activeFilterChips.push({ key: 'category', label: `Category: ${category}` });
  if (brand) activeFilterChips.push({ key: 'brand', label: `Brand: ${brand}` });
  if (skin_type) activeFilterChips.push({ key: 'skin_type', label: `Skin: ${skin_type}` });
  if (skin_concern) activeFilterChips.push({ key: 'skin_concern', label: `Concern: ${skin_concern}` });
  if (min_price) activeFilterChips.push({ key: 'min_price', label: `Min: $${min_price}` });
  if (max_price) activeFilterChips.push({ key: 'max_price', label: `Max: $${max_price}` });
  if (is_featured) activeFilterChips.push({ key: 'is_featured', label: 'Best Sellers' });

  const renderFilterControls = () => (
    <div className="space-y-6">
      {/* Search Keyword */}
      <div>
        <label htmlFor="shop-search-input" className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#111111]">
          {t.shop.search}
        </label>
        <input
          id="shop-search-input"
          type="search"
          value={search}
          onChange={(e) => updateFilter('search', e.target.value)}
          placeholder={t.nav.searchPlaceholder}
          className="mt-2.5 h-10 w-full border border-[#E7EAE7] bg-white px-3 text-xs text-[#111111] placeholder:text-[#858B85] focus:border-[#164A36] focus:outline-none"
        />
      </div>

      {/* Category Filter */}
      <div className="border-t border-[#E7EAE7] pt-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#111111]">
          {t.shop.category}
        </p>
        <div className="mt-2.5 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => updateFilter('category', '')}
            className={`text-left text-xs transition-colors ${
              !category ? 'font-medium text-[#164A36]' : 'text-[#5F665F] hover:text-[#111111]'
            }`}
          >
            {t.shop.allCategories}
          </button>
          {flatCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateFilter('category', cat.slug)}
              className={`text-left text-xs transition-colors ${
                category === cat.slug
                  ? 'font-medium text-[#164A36]'
                  : 'text-[#5F665F] hover:text-[#111111]'
              }`}
            >
              {cat.parent_id ? `— ${cat.name}` : cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Brand Filter */}
      <div className="border-t border-[#E7EAE7] pt-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#111111]">
          {t.shop.brand}
        </p>
        <div className="mt-2.5 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => updateFilter('brand', '')}
            className={`text-left text-xs transition-colors ${
              !brand ? 'font-medium text-[#164A36]' : 'text-[#5F665F] hover:text-[#111111]'
            }`}
          >
            {t.shop.allBrands}
          </button>
          {brands.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => updateFilter('brand', b.slug)}
              className={`text-left text-xs transition-colors ${
                brand === b.slug
                  ? 'font-medium text-[#164A36]'
                  : 'text-[#5F665F] hover:text-[#111111]'
              }`}
            >
              {b.name.replace(' (Dev Sample)', '')}
            </button>
          ))}
        </div>
      </div>

      {/* Skin Type Filter */}
      <div className="border-t border-[#E7EAE7] pt-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#111111]">
          {t.shop.skinType}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {SKIN_TYPES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => updateFilter('skin_type', skin_type === st ? '' : st)}
              className={`border px-2.5 py-1 text-xs capitalize transition-colors ${
                skin_type === st
                  ? 'border-[#164A36] bg-[#164A36] text-white'
                  : 'border-[#E7EAE7] bg-white text-[#5F665F] hover:border-[#164A36] hover:text-[#111111]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Skin Concern Filter */}
      <div className="border-t border-[#E7EAE7] pt-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#111111]">
          {t.shop.skinConcern}
        </p>
        <div className="mt-2.5 flex flex-col gap-1.5">
          {SKIN_CONCERNS.map((sc) => (
            <button
              key={sc.value}
              type="button"
              onClick={() =>
                updateFilter('skin_concern', skin_concern === sc.value ? '' : sc.value)
              }
              className={`text-left text-xs transition-colors ${
                skin_concern === sc.value
                  ? 'font-medium text-[#164A36]'
                  : 'text-[#5F665F] hover:text-[#111111]'
              }`}
            >
              {sc.label}
            </button>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div className="border-t border-[#E7EAE7] pt-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#111111]">
          {t.shop.priceRange}
        </p>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            placeholder={t.shop.minPrice}
            aria-label="Minimum price USD"
            value={min_price}
            onChange={(e) => updateFilter('min_price', e.target.value)}
            className="h-9 border border-[#E7EAE7] bg-white px-2.5 text-xs text-[#111111] focus:border-[#164A36] focus:outline-none"
          />
          <input
            type="number"
            min="0"
            placeholder={t.shop.maxPrice}
            aria-label="Maximum price USD"
            value={max_price}
            onChange={(e) => updateFilter('max_price', e.target.value)}
            className="h-9 border border-[#E7EAE7] bg-white px-2.5 text-xs text-[#111111] focus:border-[#164A36] focus:outline-none"
          />
        </div>
      </div>

      {/* Availability */}
      <div className="border-t border-[#E7EAE7] pt-5">
        <label className="flex cursor-pointer items-center gap-2 text-xs text-[#111111]">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="h-4 w-4 accent-[#164A36]"
          />
          <span>{t.shop.inStockOnly}</span>
        </label>
      </div>

      <button
        type="button"
        onClick={clearAllFilters}
        className="w-full border border-[#E7EAE7] bg-[#FAFBFA] py-2.5 text-xs font-medium uppercase tracking-[0.12em] text-[#111111] transition-colors hover:border-[#164A36] hover:bg-[#F4F7F5]"
      >
        {t.shop.clearAll}
      </button>
    </div>
  );

  return (
    <div className="bg-white py-8 sm:py-12">
      <PageMeta title={t.shop.title} description={t.shop.subtitle} />

      <Container>
        <Breadcrumbs items={[{ label: t.shop.title }]} />

        <div className="border-b border-[#E7EAE7] pb-6">
          <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#111111] sm:text-3xl">
            {t.shop.title}
          </h1>
          <p className="mt-1.5 text-sm text-[#5F665F]">{t.shop.subtitle}</p>
        </div>

        {/* Top Bar: Mobile Filter Trigger, Active Filter Chips, and Sort Dropdown */}
        <div className="my-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="inline-flex h-10 items-center gap-2 border border-[#E7EAE7] bg-white px-4 text-xs font-medium uppercase tracking-[0.12em] text-[#111111] transition-colors hover:border-[#164A36] lg:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{t.shop.filters}</span>
            </button>

            <span className="text-xs text-[#5F665F]">
              {t.shop.showingResults}:{' '}
              <strong className="font-medium text-[#111111]">{displayedProducts.length}</strong>
            </span>

            {activeFilterChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => updateFilter(chip.key, '')}
                className="inline-flex items-center gap-1.5 border border-[#164A36]/25 bg-[#F1F6F3] px-2.5 py-1 text-xs font-medium text-[#164A36] transition-colors hover:border-[#164A36]"
              >
                <span>{chip.label}</span>
                <X className="h-3 w-3" />
              </button>
            ))}

            {activeFilterChips.length > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-medium text-[#164A36] underline"
              >
                {t.shop.clearAll}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="shop-sort-select" className="text-xs font-medium text-[#5F665F]">
              {t.shop.sortBy}:
            </label>
            <select
              id="shop-sort-select"
              value={sort}
              onChange={(e) => updateFilter('sort', e.target.value)}
              className="h-10 border border-[#E7EAE7] bg-white px-3 text-xs font-medium text-[#111111] focus:border-[#164A36] focus:outline-none"
            >
              <option value="newest">{t.shop.sortNewest}</option>
              <option value="featured">{t.shop.sortFeatured}</option>
              <option value="price_asc">{t.shop.sortPriceAsc}</option>
              <option value="price_desc">{t.shop.sortPriceDesc}</option>
              <option value="name_asc">{t.shop.sortNameAsc}</option>
            </select>
          </div>
        </div>

        {/* Main Two-Column Catalog Layout */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Desktop Sidebar Filters */}
          <aside aria-label="Catalog Filters" className="hidden lg:col-span-3 lg:block">
            <div className="sticky top-28 border border-[#E7EAE7] bg-[#FAFBFA] p-5">
              {renderFilterControls()}
            </div>
          </aside>

          {/* Product Grid Area */}
          <div className="lg:col-span-9">
            {isLoading ? (
              <ProductGridSkeleton count={8} />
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
                    className="bg-[#164A36] px-6 py-2.5 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#103D2D]"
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
                  }}
                />
              </>
            )}
          </div>
        </div>
      </Container>

      {/* Mobile Filter Drawer */}
      <Drawer
        isOpen={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        title={t.shop.filters}
        side="left"
      >
        {renderFilterControls()}
      </Drawer>
    </div>
  );
}

import type { QueryClient } from '@tanstack/react-query';
import { brandApi } from '../services/brand-api';
import { categoryApi } from '../services/category-api';
import { productApi, type ProductQueryFilters } from '../services/product-api';
import type { Product } from '../types/api';

const PREFETCH_STALE_MS = 60_000;

export function buildShopProductsQueryKey(filters: {
  search?: string;
  category?: string;
  brand?: string;
  skin_type?: string;
  skin_concern?: string;
  min_price?: string;
  max_price?: string;
  is_featured?: boolean;
  in_stock?: boolean;
  sort?: ProductQueryFilters['sort'];
  page?: number;
}) {
  return [
    'products',
    {
      search: filters.search ?? '',
      category: filters.category ?? '',
      brand: filters.brand ?? '',
      skin_type: filters.skin_type ?? '',
      skin_concern: filters.skin_concern ?? '',
      min_price: filters.min_price ?? '',
      max_price: filters.max_price ?? '',
      is_featured: filters.is_featured,
      in_stock: filters.in_stock ?? false,
      sort: filters.sort ?? 'newest',
      page: filters.page ?? 1,
    },
  ] as const;
}

export function seedProductDetailCache(queryClient: QueryClient, product: Product): void {
  if (!product?.slug) return;
  const existing = queryClient.getQueryData<Product>(['product', product.slug]);
  if (!existing) {
    queryClient.setQueryData(['product', product.slug], product, {
      updatedAt: Date.now() - 30_000, // immediately visible while silently refreshable later
    });
  }
}

export function prefetchProductBySlug(queryClient: QueryClient, slug: string): void {
  if (!slug) return;
  void queryClient.prefetchQuery({
    queryKey: ['product', slug],
    queryFn: () => productApi.getProductBySlug(slug),
    staleTime: PREFETCH_STALE_MS,
  });
}

export function prefetchCategoriesAndBrands(queryClient: QueryClient): void {
  void queryClient.prefetchQuery({
    queryKey: ['categories'],
    queryFn: () => categoryApi.getCategories(),
    staleTime: 120_000,
  });
  void queryClient.prefetchQuery({
    queryKey: ['brands'],
    queryFn: () => brandApi.getBrands(),
    staleTime: 120_000,
  });
}

export function prefetchBrandBySlug(queryClient: QueryClient, slug: string, page = 1): void {
  if (!slug) return;
  void queryClient.prefetchQuery({
    queryKey: ['brand', slug, page],
    queryFn: () => brandApi.getBrandBySlug(slug, page),
    staleTime: PREFETCH_STALE_MS,
  });
}

export function prefetchShopPath(queryClient: QueryClient, path: string): void {
  if (path === '/') {
    void queryClient.prefetchQuery({
      queryKey: ['home'],
      queryFn: () => productApi.getHome(),
      staleTime: PREFETCH_STALE_MS,
    });
    return;
  }

  if (path.startsWith('/brands')) {
    prefetchCategoriesAndBrands(queryClient);
    return;
  }

  if (!path.startsWith('/shop')) return;

  prefetchCategoriesAndBrands(queryClient);

  const [, queryString = ''] = path.split('?');
  const sp = new URLSearchParams(queryString);
  const filters = {
    search: sp.get('search') ?? '',
    category: sp.get('category') ?? '',
    brand: sp.get('brand') ?? '',
    skin_type: sp.get('skin_type') ?? '',
    skin_concern: sp.get('skin_concern') ?? '',
    min_price: sp.get('min_price') ?? '',
    max_price: sp.get('max_price') ?? '',
    is_featured: sp.get('is_featured') === 'true' ? true : undefined,
    in_stock: sp.get('in_stock') === 'true',
    sort: (sp.get('sort') as ProductQueryFilters['sort']) || 'newest',
    page: Number(sp.get('page') || 1),
  };

  void queryClient.prefetchQuery({
    queryKey: buildShopProductsQueryKey(filters),
    queryFn: () =>
      productApi.getProducts({
        search: filters.search || undefined,
        category: filters.category || undefined,
        brand: filters.brand || undefined,
        skin_type: filters.skin_type || undefined,
        skin_concern: filters.skin_concern || undefined,
        min_price: filters.min_price || undefined,
        max_price: filters.max_price || undefined,
        is_featured: filters.is_featured,
        in_stock: filters.in_stock ? true : undefined,
        sort: filters.sort,
        page: filters.page,
        per_page: 12,
      }),
    staleTime: PREFETCH_STALE_MS,
  });
}

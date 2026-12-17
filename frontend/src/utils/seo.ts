export const SITE_ORIGIN = 'https://novatrend.lorndavid.online';
export const DEFAULT_SEO_IMAGE = `${SITE_ORIGIN}/images/hero-novatrend-skin.jpg`;
export const INDEX_ROBOTS =
  'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
export const NOINDEX_ROBOTS = 'noindex, nofollow';

export const DEFAULT_SEO_KEYWORDS = [
  'NovaTrend',
  'NovaTrend Skin',
  'NovaTrend Cambodia',
  'novatrend.lorndavid.online',
  'Korean skincare Cambodia',
  'K-Beauty Phnom Penh',
  'French derm skincare Cambodia',
  'serums essences Cambodia',
  'sunscreen SPF50 Cambodia',
  'moisturizers cleansers Cambodia',
  'ABA KHQR skincare',
  'J&T Express skincare delivery',
  'Vireak Buntham delivery',
  'ណូវ៉ាត្រេន',
  'ផលិតផលថែរក្សាស្បែក',
].join(', ');

export function toAbsoluteSiteUrl(pathOrUrl: string): string {
  const clean = pathOrUrl.trim();
  if (!clean) return `${SITE_ORIGIN}/`;
  if (clean.startsWith('http://') || clean.startsWith('https://')) {
    return clean;
  }
  const normalized = clean.startsWith('/') ? clean : `/${clean}`;
  return `${SITE_ORIGIN}${normalized}`;
}

export function buildCanonicalUrl(canonicalPath?: string): string {
  if (canonicalPath && canonicalPath.trim()) {
    return toAbsoluteSiteUrl(canonicalPath);
  }
  if (typeof window !== 'undefined' && window.location) {
    const { pathname, search } = window.location;
    if (pathname === '/shop' && search) {
      const current = new URLSearchParams(search);
      const keep = new URLSearchParams();
      for (const key of ['category', 'brand', 'skin_type']) {
        const val = current.get(key);
        if (val) keep.set(key, val);
      }
      const qs = keep.toString();
      return `${SITE_ORIGIN}/shop${qs ? `?${qs}` : ''}`;
    }
    return `${SITE_ORIGIN}${pathname || '/'}`;
  }
  return `${SITE_ORIGIN}/`;
}

export interface BreadcrumbSchemaItem {
  name: string;
  path?: string;
}

export function buildBreadcrumbSchema(items: BreadcrumbSchemaItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      ...(item.path ? { item: toAbsoluteSiteUrl(item.path) } : {}),
    })),
  };
}

export function buildCollectionSchema(params: {
  name: string;
  description: string;
  path: string;
  breadcrumbs: BreadcrumbSchemaItem[];
}) {
  const url = toAbsoluteSiteUrl(params.path);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: params.name,
        description: params.description,
        url,
      },
      buildBreadcrumbSchema(params.breadcrumbs),
    ],
  };
}

export function buildProductSchema(params: {
  name: string;
  description: string;
  imageUrl?: string;
  sku?: string;
  brandName?: string;
  categoryName?: string;
  url: string;
  priceUsd?: number | null;
  inStock: boolean;
  breadcrumbs: BreadcrumbSchemaItem[];
}) {
  const image = toAbsoluteSiteUrl(params.imageUrl || DEFAULT_SEO_IMAGE);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        name: params.name,
        description: params.description,
        image: [image],
        ...(params.sku ? { sku: params.sku } : {}),
        brand: {
          '@type': 'Brand',
          name: params.brandName || 'NovaTrend',
        },
        ...(params.categoryName ? { category: params.categoryName } : {}),
        offers: {
          '@type': 'Offer',
          url: toAbsoluteSiteUrl(params.url),
          priceCurrency: 'USD',
          ...(params.priceUsd && params.priceUsd > 0 ? { price: params.priceUsd.toFixed(2) } : {}),
          availability: params.inStock
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
          seller: {
            '@type': 'Organization',
            name: 'NovaTrend Cambodia',
          },
        },
      },
      buildBreadcrumbSchema(params.breadcrumbs),
    ],
  };
}

export const SITE_ORIGIN = 'https://novatrend.lorndavid.online';
export const API_ORIGIN = 'https://apinovatrend.lorndavid.online';
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/images/hero-novatrend-skin.jpg`;
export const INDEX_ROBOTS =
  'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
export const NOINDEX_ROBOTS = 'noindex, nofollow';

export const CORE_KEYWORDS = [
  'NovaTrend',
  'NovaTrend Skin',
  'NovaTrend Cambodia',
  'Korean skincare Cambodia',
  'K-Beauty Phnom Penh',
  'French derm skincare Cambodia',
  'serums essences Cambodia',
  'sunscreen SPF50 Cambodia',
  'ABA KHQR skincare',
  'J&T Express skincare delivery',
  'Vireak Buntham delivery',
  'ណូវ៉ាត្រេន',
  'ផលិតផលថែរក្សាស្បែក',
];

const CATEGORY_SEO_MAP = {
  skincare: {
    title: 'Skincare Collection | NovaTrend Cambodia',
    description:
      'Shop authentic Korean and French skincare treatments curated for Cambodia climate. Batch-verified freshness with $1.50 courier delivery.',
    keywords: 'NovaTrend skincare, skincare Cambodia, K-Beauty, French skincare',
  },
  'serums-essences': {
    title: 'Serums & Essences | NovaTrend Cambodia',
    description:
      'Targeted brightening, soothing, and hydrating serums & snail mucin essences delivered across Phnom Penh & 25 provinces.',
    keywords: 'NovaTrend serums, Korean essence, niacinamide, snail mucin Cambodia',
  },
  'cleansers-toners': {
    title: 'Cleansers & Toners | NovaTrend Cambodia',
    description:
      'Gentle low-pH gel cleansers, cleansing oils, and hydrating facial toners stocked fresh in Cambodia.',
    keywords: 'NovaTrend cleansers, gentle face wash, hydrating toner Cambodia',
  },
  moisturizers: {
    title: 'Moisturizers & Barrier Creams | NovaTrend Cambodia',
    description:
      'Ceramide barrier creams and lightweight gel moisturizers for oily, dry, and sensitive skin in Cambodia.',
    keywords: 'NovaTrend moisturizers, ceramide cream, soothing gel Cambodia',
  },
  'sunscreen-spf': {
    title: 'Sunscreen & SPF50+ UV Defense | NovaTrend Cambodia',
    description:
      'Weightless broad-spectrum Korean, Japanese, and French SPF50+ sunscreens with zero white cast.',
    keywords: 'NovaTrend sunscreen, SPF50 Cambodia, La Roche-Posay Anthelios, Korean sunscreen',
  },
  'makeup-cosmetics': {
    title: 'Makeup & Lip Cosmetics | NovaTrend Cambodia',
    description:
      'Authentic Korean cushions, lip tints, and breathable everyday cosmetics with ABA KHQR checkout.',
    keywords: 'NovaTrend makeup, lip tint, cushion SPF Cambodia, Rom&nd Cambodia',
  },
};

const STATIC_ROUTE_SEO = {
  '/': {
    title: 'NovaTrend — Authentic Korean & French Skincare in Cambodia',
    description:
      'Shop authentic K-Beauty, French derm skincare, serums, cleansers, sunscreens, and cosmetics at NovaTrend Cambodia. Pay with ABA KHQR or Cash on Delivery with $1.50 J&T Express & Vireak Buntham delivery.',
    keywords: CORE_KEYWORDS.join(', '),
    robots: INDEX_ROBOTS,
    ogType: 'website',
    breadcrumb: [{ name: 'Home', item: `${SITE_ORIGIN}/` }],
  },
  '/shop': {
    title: 'Shop All Skincare & Cosmetics | NovaTrend Cambodia',
    description:
      'Browse all batch-verified Korean, French, and Japanese skincare products by category, brand, skin type, and skin concern at NovaTrend Cambodia.',
    keywords: 'NovaTrend shop, buy skincare online Cambodia, serums, cleansers, sunscreen',
    robots: INDEX_ROBOTS,
    ogType: 'website',
    breadcrumb: [
      { name: 'Home', item: `${SITE_ORIGIN}/` },
      { name: 'Shop Skincare', item: `${SITE_ORIGIN}/shop` },
    ],
  },
  '/brands': {
    title: 'Brands Directory — K-Beauty & French Derm | NovaTrend',
    description:
      'Explore authentic skincare brands from South Korea, France, Japan, and Canada stocked in Phnom Penh at NovaTrend.',
    keywords: 'NovaTrend brands, COSRX, La Roche-Posay, SKIN1004, Beauty of Joseon Cambodia',
    robots: INDEX_ROBOTS,
    ogType: 'website',
    breadcrumb: [
      { name: 'Home', item: `${SITE_ORIGIN}/` },
      { name: 'Brands', item: `${SITE_ORIGIN}/brands` },
    ],
  },
  '/login': {
    title: 'Login to Your Account | NovaTrend Cambodia',
    description:
      'Sign in to NovaTrend with Email or Google to manage your skincare shopping bag, wishlist, saved Cambodia addresses, and live order tracking.',
    keywords: 'NovaTrend login, customer sign in Cambodia, Google sign in NovaTrend',
    robots: INDEX_ROBOTS,
    ogType: 'website',
    breadcrumb: [
      { name: 'Home', item: `${SITE_ORIGIN}/` },
      { name: 'Login', item: `${SITE_ORIGIN}/login` },
    ],
  },
  '/register': {
    title: 'Create Account | NovaTrend Cambodia',
    description:
      'Create a free NovaTrend account with email or Cambodia phone number for faster ABA KHQR checkout and order tracking.',
    keywords: 'NovaTrend register, sign up NovaTrend Cambodia',
    robots: INDEX_ROBOTS,
    ogType: 'website',
    breadcrumb: [
      { name: 'Home', item: `${SITE_ORIGIN}/` },
      { name: 'Create Account', item: `${SITE_ORIGIN}/register` },
    ],
  },
  '/cart': {
    title: 'Shopping Bag | NovaTrend Cambodia',
    description:
      'Review items in your NovaTrend shopping bag and check out fast using ABA PayWay KHQR or Cash on Delivery ($1.50 J&T Express & Vireak Buntham).',
    keywords: 'NovaTrend shopping bag, skincare cart, ABA KHQR checkout Cambodia',
    robots: INDEX_ROBOTS,
    ogType: 'website',
    breadcrumb: [
      { name: 'Home', item: `${SITE_ORIGIN}/` },
      { name: 'Shopping Bag', item: `${SITE_ORIGIN}/cart` },
    ],
  },
  '/track-order': {
    title: 'Track Your Order | NovaTrend Cambodia',
    description:
      'Track your NovaTrend beauty order status, J&T Express or Vireak Buntham courier waybill, and ABA PayWay confirmation live.',
    keywords: 'NovaTrend track order, J&T Express tracking Cambodia, Vireak Buntham parcel',
    robots: INDEX_ROBOTS,
    ogType: 'website',
    breadcrumb: [
      { name: 'Home', item: `${SITE_ORIGIN}/` },
      { name: 'Track Order', item: `${SITE_ORIGIN}/track-order` },
    ],
  },
  '/about': {
    title: 'About NovaTrend Cambodia | Verified Skincare Integrity',
    description:
      "Learn how NovaTrend sources climate-controlled, FEFO batch-verified Korean & French skincare in Phnom Penh, Cambodia.",
    keywords: 'About NovaTrend Cambodia, authentic skincare Phnom Penh, FEFO skincare',
    robots: INDEX_ROBOTS,
    ogType: 'website',
    breadcrumb: [
      { name: 'Home', item: `${SITE_ORIGIN}/` },
      { name: 'About', item: `${SITE_ORIGIN}/about` },
    ],
  },
  '/contact': {
    title: 'Contact Customer Care | NovaTrend Cambodia',
    description:
      'Contact NovaTrend Beauty Cambodia in Phnom Penh for skincare consultations, order assistance, and courier updates.',
    keywords: 'Contact NovaTrend, NovaTrend Phnom Penh customer support',
    robots: INDEX_ROBOTS,
    ogType: 'website',
    breadcrumb: [
      { name: 'Home', item: `${SITE_ORIGIN}/` },
      { name: 'Contact', item: `${SITE_ORIGIN}/contact` },
    ],
  },
  '/policies/shipping': {
    title: 'Cambodia Shipping Policy ($1.50 Courier) | NovaTrend',
    description:
      'Flat $1.50 delivery across Phnom Penh and all 25 provinces via J&T Express Cambodia & Vireak Buntham Express.',
    keywords: 'NovaTrend shipping policy, $1.50 Cambodia delivery, J&T Express, Vireak Buntham',
    robots: INDEX_ROBOTS,
    ogType: 'website',
    breadcrumb: [
      { name: 'Home', item: `${SITE_ORIGIN}/` },
      { name: 'Shipping Policy', item: `${SITE_ORIGIN}/policies/shipping` },
    ],
  },
  '/policies/returns': {
    title: 'Return & Authenticity Policy | NovaTrend Cambodia',
    description:
      'Review NovaTrend 100% authenticity guarantee and return policy for sealed skincare products.',
    keywords: 'NovaTrend return policy, authentic skincare guarantee Cambodia',
    robots: INDEX_ROBOTS,
    ogType: 'website',
    breadcrumb: [
      { name: 'Home', item: `${SITE_ORIGIN}/` },
      { name: 'Returns Policy', item: `${SITE_ORIGIN}/policies/returns` },
    ],
  },
  '/policies/privacy': {
    title: 'Privacy Policy | NovaTrend Cambodia',
    description:
      'How NovaTrend Cambodia handles customer contact details, ABA PayWay callbacks, and Google Sign-In tokens safely.',
    keywords: 'NovaTrend privacy policy',
    robots: INDEX_ROBOTS,
    ogType: 'website',
    breadcrumb: [
      { name: 'Home', item: `${SITE_ORIGIN}/` },
      { name: 'Privacy Policy', item: `${SITE_ORIGIN}/policies/privacy` },
    ],
  },
  '/policies/terms': {
    title: 'Terms of Service | NovaTrend Cambodia',
    description: 'Terms and conditions for shopping with NovaTrend Beauty Cambodia.',
    keywords: 'NovaTrend terms of service',
    robots: INDEX_ROBOTS,
    ogType: 'website',
    breadcrumb: [
      { name: 'Home', item: `${SITE_ORIGIN}/` },
      { name: 'Terms of Service', item: `${SITE_ORIGIN}/policies/terms` },
    ],
  },
};

const NOINDEX_PREFIXES = [
  '/checkout',
  '/my-account',
  '/order-success',
  '/forgot-password',
  '/wishlist',
];

export const SITEMAP_STATIC_ROUTES = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/shop', changefreq: 'daily', priority: '0.9' },
  { path: '/brands', changefreq: 'weekly', priority: '0.8' },
  { path: '/login', changefreq: 'monthly', priority: '0.8' },
  { path: '/cart', changefreq: 'weekly', priority: '0.7' },
  { path: '/track-order', changefreq: 'weekly', priority: '0.8' },
  { path: '/register', changefreq: 'monthly', priority: '0.6' },
  { path: '/about', changefreq: 'monthly', priority: '0.6' },
  { path: '/contact', changefreq: 'monthly', priority: '0.6' },
  { path: '/policies/shipping', changefreq: 'monthly', priority: '0.5' },
  { path: '/policies/returns', changefreq: 'monthly', priority: '0.5' },
  { path: '/policies/privacy', changefreq: 'yearly', priority: '0.4' },
  { path: '/policies/terms', changefreq: 'yearly', priority: '0.4' },
];

export function stripSeedLabel(text) {
  return String(text || '')
    .replace(/\s*[\[(]\s*(?:dev\s*(?:seed|sample|customer)|development\s*seed(?:\s*data)?|dev)\s*[\])]\s*/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function cleanText(value, fallback = '') {
  const s = stripSeedLabel(value).replace(/\s+/g, ' ').trim();
  return s || fallback;
}

export function escapeXml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildBreadcrumbJsonLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((entry, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: entry.name,
      item: entry.item,
    })),
  };
}

export async function fetchApiJson(pathname, fetchImpl = fetch, timeoutMs = 3500) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const res = await fetchImpl(`${API_ORIGIN}${pathname}`, {
      headers: { Accept: 'application/json' },
      signal: ctrl?.signal,
      cf: { cacheTtl: 300, cacheEverything: true },
    });
    if (!res.ok) return null;
    const payload = await res.json();
    return payload?.data ?? null;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function buildCanonicalUrl(url) {
  const path = url.pathname === '/' ? '/' : url.pathname.replace(/\/+$/, '');
  if (path === '/shop') {
    const keepParams = new URLSearchParams();
    for (const key of ['category', 'brand', 'skin_type']) {
      const val = url.searchParams.get(key);
      if (val) keepParams.set(key, val);
    }
    const qs = keepParams.toString();
    return `${SITE_ORIGIN}/shop${qs ? `?${qs}` : ''}`;
  }
  return `${SITE_ORIGIN}${path}`;
}

export async function resolveRouteSeo(inputUrl, { fetchImpl = fetch } = {}) {
  const url = typeof inputUrl === 'string' ? new URL(inputUrl) : inputUrl;
  const path = url.pathname === '/' ? '/' : url.pathname.replace(/\/+$/, '');
  const canonical = buildCanonicalUrl(url);

  if (NOINDEX_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    return {
      title: `${cleanText(path.split('/').filter(Boolean)[0] || 'Account')} | NovaTrend Cambodia`,
      description: 'NovaTrend Cambodia private customer checkout and account portal.',
      keywords: 'NovaTrend Cambodia',
      robots: NOINDEX_ROBOTS,
      ogType: 'website',
      canonical,
      image: DEFAULT_OG_IMAGE,
      jsonLd: {},
    };
  }

  if (path === '/shop') {
    const categorySlug = url.searchParams.get('category') || '';
    const brandSlug = url.searchParams.get('brand') || '';
    const skinType = url.searchParams.get('skin_type') || '';
    const catSeo = CATEGORY_SEO_MAP[categorySlug];

    if (catSeo) {
      return {
        ...catSeo,
        robots: INDEX_ROBOTS,
        ogType: 'website',
        canonical,
        image: DEFAULT_OG_IMAGE,
        jsonLd: buildBreadcrumbJsonLd([
          { name: 'Home', item: `${SITE_ORIGIN}/` },
          { name: 'Shop Skincare', item: `${SITE_ORIGIN}/shop` },
          { name: catSeo.title.replace(/\s*\|.*$/, ''), item: canonical },
        ]),
      };
    }

    if (brandSlug) {
      const label = cleanText(brandSlug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
      return {
        title: `${label} Skincare & Beauty Products | NovaTrend Cambodia`,
        description: `Shop authentic ${label} products in Cambodia at NovaTrend. Batch-verified stock with $1.50 J&T Express & Vireak Buntham delivery.`,
        keywords: `${label}, ${label} Cambodia, NovaTrend ${label}, K-Beauty Cambodia`,
        robots: INDEX_ROBOTS,
        ogType: 'website',
        canonical,
        image: DEFAULT_OG_IMAGE,
        jsonLd: buildBreadcrumbJsonLd([
          { name: 'Home', item: `${SITE_ORIGIN}/` },
          { name: 'Shop Skincare', item: `${SITE_ORIGIN}/shop` },
          { name: label, item: canonical },
        ]),
      };
    }

    if (skinType) {
      const label = cleanText(skinType.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
      return {
        title: `${label} Skin Collection | NovaTrend Cambodia`,
        description: `Discover gentle, dermatologist-trusted skincare formulated for ${label.toLowerCase()} skin in Cambodia.`,
        keywords: `${label} skin Cambodia, NovaTrend skincare, sensitive skin`,
        robots: INDEX_ROBOTS,
        ogType: 'website',
        canonical,
        image: DEFAULT_OG_IMAGE,
        jsonLd: buildBreadcrumbJsonLd([
          { name: 'Home', item: `${SITE_ORIGIN}/` },
          { name: 'Shop Skincare', item: `${SITE_ORIGIN}/shop` },
          { name: `${label} Skin`, item: canonical },
        ]),
      };
    }
  }

  if (path.startsWith('/brands/')) {
    const slug = path.replace(/^\/brands\//, '');
    const data = await fetchApiJson(`/api/v1/brands/${encodeURIComponent(slug)}`, fetchImpl);
    const brandName = cleanText(
      data?.brand?.name,
      slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    );
    const description = cleanText(
      data?.brand?.description,
      `Explore authentic ${brandName} formulations stocked fresh in Phnom Penh by NovaTrend Cambodia.`
    );
    return {
      title: `${brandName} Official Collection | NovaTrend Cambodia`,
      description,
      keywords: `${brandName}, ${brandName} Cambodia, NovaTrend, authentic skincare`,
      robots: INDEX_ROBOTS,
      ogType: 'website',
      canonical,
      image: DEFAULT_OG_IMAGE,
      jsonLd: buildBreadcrumbJsonLd([
        { name: 'Home', item: `${SITE_ORIGIN}/` },
        { name: 'Brands', item: `${SITE_ORIGIN}/brands` },
        { name: brandName, item: canonical },
      ]),
    };
  }

  if (path.startsWith('/products/')) {
    const slug = path.replace(/^\/products\//, '');
    const product = await fetchApiJson(`/api/v1/products/${encodeURIComponent(slug)}`, fetchImpl);
    const fallbackName = slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    const name = cleanText(product?.name, fallbackName);
    const brandName = cleanText(product?.brand?.name, 'NovaTrend');
    const description = cleanText(
      product?.short_description || product?.description,
      `Buy authentic ${name} by ${brandName} in Cambodia at NovaTrend. Pay via ABA KHQR or Cash on Delivery with $1.50 courier delivery.`
    );
    const primaryImage =
      product?.primary_image || product?.images?.[0]?.url || DEFAULT_OG_IMAGE;
    const resolvedImage = primaryImage.startsWith('http')
      ? primaryImage
      : `${API_ORIGIN}${primaryImage.startsWith('/') ? '' : '/'}${primaryImage}`;
    const firstVariant =
      product?.variants?.find((v) => v.in_stock && v.available_quantity > 0) ||
      product?.variants?.[0];
    const price = firstVariant?.sale_price || firstVariant?.selling_price;

    const jsonLd = product
      ? {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Product',
              name,
              description,
              image: [resolvedImage],
              sku: product?.sku || firstVariant?.sku || slug,
              brand: {
                '@type': 'Brand',
                name: brandName,
              },
              ...(product?.category?.name ? { category: cleanText(product.category.name) } : {}),
              offers: {
                '@type': 'Offer',
                url: canonical,
                priceCurrency: 'USD',
                ...(price ? { price: Number(price).toFixed(2) } : {}),
                availability: product?.variants?.some((v) => v.in_stock && v.available_quantity > 0)
                  ? 'https://schema.org/InStock'
                  : 'https://schema.org/OutOfStock',
                seller: {
                  '@type': 'Organization',
                  name: 'NovaTrend Cambodia',
                },
              },
            },
            buildBreadcrumbJsonLd([
              { name: 'Home', item: `${SITE_ORIGIN}/` },
              { name: 'Shop', item: `${SITE_ORIGIN}/shop` },
              { name, item: canonical },
            ]),
          ],
        }
      : buildBreadcrumbJsonLd([
          { name: 'Home', item: `${SITE_ORIGIN}/` },
          { name: 'Shop', item: `${SITE_ORIGIN}/shop` },
          { name, item: canonical },
        ]);

    return {
      title: `${name} — ${brandName} | NovaTrend Cambodia`,
      description,
      keywords: `${name}, ${brandName}, buy ${name} Cambodia, NovaTrend skincare`,
      robots: INDEX_ROBOTS,
      ogType: 'product',
      canonical,
      image: resolvedImage,
      jsonLd,
    };
  }

  const staticMeta = STATIC_ROUTE_SEO[path];
  if (staticMeta) {
    return {
      ...staticMeta,
      canonical,
      image: DEFAULT_OG_IMAGE,
      jsonLd: buildBreadcrumbJsonLd(staticMeta.breadcrumb),
    };
  }

  return {
    ...STATIC_ROUTE_SEO['/'],
    canonical,
    image: DEFAULT_OG_IMAGE,
    jsonLd: buildBreadcrumbJsonLd(STATIC_ROUTE_SEO['/'].breadcrumb),
  };
}

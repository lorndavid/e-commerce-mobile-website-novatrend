import {
  API_ORIGIN,
  SITEMAP_STATIC_ROUTES,
  cleanText,
  escapeXml,
  fetchApiJson,
  SITE_ORIGIN,
} from './lib/seo-catalog.js';

export async function buildSitemapXml(fetchImpl = fetch) {
  const [categoriesData, brandsData, productsData] = await Promise.all([
    fetchApiJson('/api/v1/categories', fetchImpl, 1400),
    fetchApiJson('/api/v1/brands', fetchImpl, 1400),
    fetchApiJson('/api/v1/products?per_page=100', fetchImpl, 1600),
  ]);

  const urls = new Map();
  const addEntry = (loc, changefreq, priority, lastmod = null, imageUrl = null, imageTitle = null) => {
    if (!loc || urls.has(loc)) return;
    urls.set(loc, { loc, changefreq, priority, lastmod, imageUrl, imageTitle });
  };

  for (const item of SITEMAP_STATIC_ROUTES) {
    addEntry(`${SITE_ORIGIN}${item.path}`, item.changefreq, item.priority);
  }

  const categories = Array.isArray(categoriesData) ? categoriesData : [];
  for (const cat of categories) {
    if (cat?.slug) {
      addEntry(
        `${SITE_ORIGIN}/shop?category=${encodeURIComponent(cat.slug)}`,
        'daily',
        '0.85'
      );
    }
    if (Array.isArray(cat?.children)) {
      for (const child of cat.children) {
        if (child?.slug) {
          addEntry(
            `${SITE_ORIGIN}/shop?category=${encodeURIComponent(child.slug)}`,
            'daily',
            '0.8'
          );
        }
      }
    }
  }

  const brands = Array.isArray(brandsData) ? brandsData : [];
  for (const brand of brands) {
    if (brand?.slug) {
      addEntry(
        `${SITE_ORIGIN}/brands/${encodeURIComponent(brand.slug)}`,
        'weekly',
        '0.75'
      );
    }
  }

  const productItems = Array.isArray(productsData)
    ? productsData
    : Array.isArray(productsData?.items)
      ? productsData.items
      : [];
  for (const prod of productItems) {
    if (!prod?.slug) continue;
    const rawImg = prod.primary_image || prod.images?.[0]?.url || null;
    const resolvedImg = rawImg
      ? rawImg.startsWith('http')
        ? rawImg
        : `${API_ORIGIN}${rawImg.startsWith('/') ? '' : '/'}${rawImg}`
      : null;
    const rawDate = prod.updated_at || prod.created_at || null;
    const lastmod = rawDate ? String(rawDate).slice(0, 10) : null;
    addEntry(
      `${SITE_ORIGIN}/products/${encodeURIComponent(prod.slug)}`,
      'weekly',
      '0.8',
      lastmod,
      resolvedImg,
      cleanText(prod.name)
    );
  }

  const xmlRows = [...urls.values()].map((u) => {
    const parts = [
      '  <url>',
      `    <loc>${escapeXml(u.loc)}</loc>`,
      u.lastmod ? `    <lastmod>${escapeXml(u.lastmod)}</lastmod>` : '',
      `    <changefreq>${u.changefreq}</changefreq>`,
      `    <priority>${u.priority}</priority>`,
      u.imageUrl
        ? [
            '    <image:image>',
            `      <image:loc>${escapeXml(u.imageUrl)}</image:loc>`,
            u.imageTitle ? `      <image:title>${escapeXml(u.imageTitle)}</image:title>` : '',
            '    </image:image>',
          ]
            .filter(Boolean)
            .join('\n')
        : '',
      '  </url>',
    ];
    return parts.filter(Boolean).join('\n');
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...xmlRows,
    '</urlset>',
  ].join('\n');
}

export async function onRequestGet() {
  const xml = await buildSitemapXml();
  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, s-maxage=1800, stale-while-revalidate=3600',
    },
  });
}

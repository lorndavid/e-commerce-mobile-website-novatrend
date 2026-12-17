import { useEffect } from 'react';
import {
  DEFAULT_SEO_IMAGE,
  DEFAULT_SEO_KEYWORDS,
  INDEX_ROBOTS,
  NOINDEX_ROBOTS,
  buildCanonicalUrl,
  toAbsoluteSiteUrl,
} from '../../utils/seo';

interface PageMetaProps {
  title: string;
  rawTitle?: boolean;
  description?: string;
  keywords?: string;
  canonicalPath?: string;
  image?: string;
  ogType?: 'website' | 'product';
  noindex?: boolean;
  jsonLd?: Record<string, unknown> | null;
}

function upsertMeta(attrName: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attrName}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertRouteJsonLd(jsonLd?: Record<string, unknown> | null) {
  let script = document.querySelector<HTMLScriptElement>(
    'script#novatrend-route-jsonld, script[data-novatrend-seo="route"]'
  );
  if (!script) {
    script = document.createElement('script');
    script.id = 'novatrend-route-jsonld';
    script.type = 'application/ld+json';
    script.setAttribute('data-novatrend-seo', 'route');
    document.head.appendChild(script);
  }
  script.textContent = jsonLd ? JSON.stringify(jsonLd) : '{}';
}

export function PageMeta({
  title,
  rawTitle = false,
  description,
  keywords,
  canonicalPath,
  image,
  ogType = 'website',
  noindex = false,
  jsonLd,
}: PageMetaProps) {
  const jsonLdKey = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    const fullTitle = rawTitle || /NovaTrend/i.test(title) ? title : `${title} | NovaTrend Cambodia`;
    const canonical = buildCanonicalUrl(canonicalPath);
    const resolvedImage = toAbsoluteSiteUrl(image || DEFAULT_SEO_IMAGE);
    const resolvedKeywords = keywords?.trim() || DEFAULT_SEO_KEYWORDS;
    const robots = noindex ? NOINDEX_ROBOTS : INDEX_ROBOTS;

    document.title = fullTitle;
    upsertMeta('name', 'robots', robots);
    upsertMeta('name', 'keywords', resolvedKeywords);
    upsertCanonical(canonical);

    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:url', canonical);
    upsertMeta('property', 'og:title', fullTitle);
    upsertMeta('property', 'og:image', resolvedImage);
    upsertMeta('name', 'twitter:title', fullTitle);
    upsertMeta('name', 'twitter:image', resolvedImage);

    if (description) {
      upsertMeta('name', 'description', description);
      upsertMeta('property', 'og:description', description);
      upsertMeta('name', 'twitter:description', description);
    }

    upsertRouteJsonLd(jsonLd);
  }, [
    title,
    rawTitle,
    description,
    keywords,
    canonicalPath,
    image,
    ogType,
    noindex,
    jsonLdKey,
    jsonLd,
  ]);

  return null;
}

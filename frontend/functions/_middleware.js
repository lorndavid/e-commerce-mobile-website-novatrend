import { resolveRouteSeo } from './lib/seo-catalog.js';

const SKIP_PREFIXES = [
  '/assets/',
  '/images/',
  '/favicon',
  '/icon-',
  '/apple-touch-icon',
  '/site.webmanifest',
  '/robots.txt',
  '/sitemap.xml',
];

function shouldSkipSeoRewrite(request, url) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return true;
  }
  const path = url.pathname;
  if (SKIP_PREFIXES.some((prefix) => path.startsWith(prefix))) {
    return true;
  }
  return /\.[a-zA-Z0-9]{2,6}$/.test(path);
}

class TextReplacer {
  constructor(value) {
    this.value = value;
  }
  element(el) {
    el.setInnerContent(this.value);
  }
}

class RawJsonLdReplacer {
  constructor(jsonObj) {
    this.json = JSON.stringify(jsonObj || {}).replace(/</g, '\\u003c');
  }
  element(el) {
    el.setInnerContent(this.json, { html: true });
  }
}

class AttrReplacer {
  constructor(attr, value) {
    this.attr = attr;
    this.value = value;
  }
  element(el) {
    el.setAttribute(this.attr, this.value);
  }
}

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);

  if (shouldSkipSeoRewrite(request, url)) {
    return context.next();
  }

  const response = await context.next();
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) {
    return response;
  }

  const seo = await resolveRouteSeo(url);

  const rewritten = new HTMLRewriter()
    .on('title', new TextReplacer(seo.title))
    .on('meta[name="description"]', new AttrReplacer('content', seo.description))
    .on('meta[name="keywords"]', new AttrReplacer('content', seo.keywords))
    .on('meta[name="robots"]', new AttrReplacer('content', seo.robots))
    .on('link[rel="canonical"]', new AttrReplacer('href', seo.canonical))
    .on('meta[property="og:type"]', new AttrReplacer('content', seo.ogType))
    .on('meta[property="og:url"]', new AttrReplacer('content', seo.canonical))
    .on('meta[property="og:title"]', new AttrReplacer('content', seo.title))
    .on('meta[property="og:description"]', new AttrReplacer('content', seo.description))
    .on('meta[property="og:image"]', new AttrReplacer('content', seo.image))
    .on('meta[name="twitter:title"]', new AttrReplacer('content', seo.title))
    .on('meta[name="twitter:description"]', new AttrReplacer('content', seo.description))
    .on('meta[name="twitter:image"]', new AttrReplacer('content', seo.image))
    .on('script#novatrend-route-jsonld', new RawJsonLdReplacer(seo.jsonLd))
    .transform(response);

  return rewritten;
}

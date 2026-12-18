import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PageMeta } from '../components/common/PageMeta';
import { Footer } from '../components/layout/Footer';
import { buildProductSchema, SITE_ORIGIN } from '../utils/seo';
// @ts-expect-error Untyped Cloudflare Pages Functions JS module
import { resolveRouteSeo } from '../../functions/lib/seo-catalog.js';
// @ts-expect-error Untyped Cloudflare Pages Functions JS module
import { buildSitemapXml } from '../../functions/sitemap.xml.js';

describe('NovaTrend Google SEO, Sitelinks, Structured Data & Sitemap', () => {
  it('updates canonical, meta description, keywords, robots, and Product JSON-LD via PageMeta', () => {
    const jsonLd = buildProductSchema({
      name: 'Advanced Snail 96 Mucin Power Essence',
      description: 'Hydrating Korean mucin serum in Cambodia',
      imageUrl: 'https://cdn.example.com/snail96.jpg',
      sku: 'NT-COSRX-100ML',
      brandName: 'COSRX',
      categoryName: 'Serums & Essences',
      url: '/products/advanced-snail-96-mucin-power-essence',
      priceUsd: 15.5,
      inStock: true,
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Shop Skincare', path: '/shop' },
        { name: 'Advanced Snail 96 Mucin Power Essence', path: '/products/advanced-snail-96-mucin-power-essence' },
      ],
    });

    render(
      <PageMeta
        title="Advanced Snail 96 Mucin Power Essence — COSRX"
        description="Hydrating Korean mucin serum in Cambodia"
        keywords="COSRX Snail 96, NovaTrend Cambodia, Korean skincare"
        canonicalPath="/products/advanced-snail-96-mucin-power-essence"
        ogType="product"
        image="https://cdn.example.com/snail96.jpg"
        jsonLd={jsonLd}
      />
    );

    expect(document.title).toBe('Advanced Snail 96 Mucin Power Essence — COSRX | NovaTrend Cambodia');
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      `${SITE_ORIGIN}/products/advanced-snail-96-mucin-power-essence`
    );
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toContain(
      'Hydrating Korean mucin serum'
    );
    expect(document.querySelector('meta[property="og:type"]')?.getAttribute('content')).toBe('product');
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain('index, follow');

    const parsed = JSON.parse(
      document.querySelector('script#novatrend-route-jsonld')?.textContent || '{}'
    );
    expect(parsed['@graph'][0]['@type']).toBe('Product');
    expect(parsed['@graph'][0].offers.price).toBe('15.50');
    expect(parsed['@graph'][0].offers.availability).toBe('https://schema.org/InStock');
  });

  it('marks private routes with noindex, nofollow', () => {
    render(<PageMeta title="Checkout" noindex canonicalPath="/checkout" />);
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex, nofollow'
    );
  });

  it('renders crawlable Footer sitelinks for Shop, Categories, Login, Bag, and Track Order', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <Footer />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByRole('link', { name: 'Login' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Shopping Bag' })).toHaveAttribute('href', '/cart');
    const trackLinks = screen.getAllByRole('link', { name: 'Track Order' });
    expect(trackLinks.length).toBeGreaterThanOrEqual(2);
    trackLinks.forEach((link) => expect(link).toHaveAttribute('href', '/track-order'));
    expect(screen.getByRole('link', { name: 'Skincare' })).toHaveAttribute(
      'href',
      '/shop?category=skincare'
    );
    expect(screen.getByRole('link', { name: /Sunscreen & SPF/i })).toHaveAttribute(
      'href',
      '/shop?category=sunscreen-spf'
    );
    expect(screen.getByRole('link', { name: 'Brands' })).toHaveAttribute('href', '/brands');
  });

  it('resolves distinct edge SEO metadata and Product schema for Cloudflare Pages middleware', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          name: 'Anthelios UVMune 400 Invisible Fluid SPF50+ [Dev Seed]',
          short_description: '[DEVELOPMENT SEED DATA] Lightweight broad-spectrum French UV defense.',
          primary_image: 'https://cdn.example.com/anthelios.jpg',
          brand: { name: 'La Roche-Posay (Dev Sample)' },
          category: { name: 'Sunscreen & SPF' },
          variants: [
            {
              sku: 'LRP-UVMUNE-50',
              selling_price: '21.00',
              sale_price: null,
              in_stock: true,
              available_quantity: 12,
            },
          ],
        },
      }),
    });

    const homeSeo = await resolveRouteSeo(`${SITE_ORIGIN}/`, { fetchImpl: mockFetch as unknown as typeof fetch });
    const loginSeo = await resolveRouteSeo(`${SITE_ORIGIN}/login`, { fetchImpl: mockFetch as unknown as typeof fetch });
    const spfSeo = await resolveRouteSeo(`${SITE_ORIGIN}/shop?category=sunscreen-spf`, {
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    const productSeo = await resolveRouteSeo(`${SITE_ORIGIN}/products/anthelios-uvmune-400`, {
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    const checkoutSeo = await resolveRouteSeo(`${SITE_ORIGIN}/checkout`, {
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(homeSeo.title).toContain('NovaTrend');
    expect(loginSeo.title).toContain('Login');
    expect(loginSeo.description).not.toBe(homeSeo.description);
    expect(spfSeo.title).toContain('Sunscreen');
    expect(spfSeo.canonical).toBe(`${SITE_ORIGIN}/shop?category=sunscreen-spf`);
    expect(productSeo.ogType).toBe('product');
    expect(productSeo.title).toBe(
      'Anthelios UVMune 400 Invisible Fluid SPF50+ — La Roche-Posay | NovaTrend Cambodia'
    );
    expect(productSeo.description).toBe('Lightweight broad-spectrum French UV defense.');
    expect((productSeo.jsonLd as { '@graph': Array<{ '@type': string }> })['@graph'][0]['@type']).toBe(
      'Product'
    );
    expect(checkoutSeo.robots).toBe('noindex, nofollow');
  });

  it('builds valid dynamic sitemap.xml with static sitelinks, categories, brands, and products', async () => {
    const mockFetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('/categories')) {
        return {
          ok: true,
          json: async () => ({ data: [{ slug: 'skincare', children: [{ slug: 'serums-essences' }] }] }),
        };
      }
      if (url.includes('/brands')) {
        return { ok: true, json: async () => ({ data: [{ slug: 'cosrx' }] }) };
      }
      return {
        ok: true,
        json: async () => ({
          data: [
            {
              slug: 'snail-96-essence',
              name: 'Snail 96 & Peptide Essence',
              images: [{ url: '/storage/snail.jpg' }],
              created_at: '2026-12-17T10:00:00Z',
            },
          ],
        }),
      };
    });

    const xml = await buildSitemapXml(mockFetch as unknown as typeof fetch);

    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/login</loc>`);
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/shop?category=skincare</loc>`);
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/shop?category=serums-essences</loc>`);
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/brands/cosrx</loc>`);
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/products/snail-96-essence</loc>`);
    expect(xml).toContain('<image:title>Snail 96 &amp; Peptide Essence</image:title>');
  });

  it('includes favicons, robots.txt, SearchAction, and SiteNavigationElement sitelinks in static files', () => {
    const root = path.resolve(process.cwd());
    const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const robotsTxt = fs.readFileSync(path.join(root, 'public/robots.txt'), 'utf8');

    expect(indexHtml).toContain('SearchAction');
    expect(indexHtml).toContain('SiteNavigationElement');
    expect(indexHtml).toContain('H1zECfRFiMOI9yi69NFU2P-1GX6Tlz6TfDoJQL5eyWc');
    expect(indexHtml).toContain('/favicon-48.png');
    expect(indexHtml).toContain('/favicon.svg');
    expect(indexHtml).toContain('https://novatrend.lorndavid.online/login');
    expect(robotsTxt).toContain(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`);
    expect(robotsTxt).toContain('Disallow: /checkout');
    expect(fs.existsSync(path.join(root, 'public/favicon-48.png'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'public/icon-192.png'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'public/icon-512.png'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'public/sitemap.xml'))).toBe(false);
  });
});

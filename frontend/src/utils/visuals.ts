import type { Product } from '../types/api';

const PRODUCT_EDITORIAL_FALLBACKS: Record<string, string> = {
  'advanced-snail-96-mucin-power-essence-sample':
    'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=900&q=85',
  'anthelios-uvmune-400-invisible-fluid-spf50-sample':
    'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=900&q=85',
  'juicy-lasting-tint-sample':
    'https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=900&q=85',
};

const CATEGORY_EDITORIAL_FALLBACKS: Record<string, string> = {
  skincare: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=800&q=80',
  'serums-essences': 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=800&q=80',
  'sunscreen-spf': 'https://images.unsplash.com/photo-1526947425960-945c6e72858f?auto=format&fit=crop&w=800&q=80',
  'makeup-cosmetics': 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=800&q=80',
};

export function resolveProductImage(product: Product, variantId?: number | null): string {
  if (product.images && product.images.length > 0) {
    if (variantId) {
      const variantImg = product.images.find((img) => img.product_variant_id === variantId);
      if (variantImg?.url) return variantImg.url;
    }
    const primary = product.images.find((img) => img.is_primary) ?? product.images[0];
    if (primary?.url) return primary.url;
  }

  if (PRODUCT_EDITORIAL_FALLBACKS[product.slug]) {
    return PRODUCT_EDITORIAL_FALLBACKS[product.slug];
  }

  return 'https://images.unsplash.com/photo-1612817288484-6f916006741a?auto=format&fit=crop&w=900&q=85';
}

export function resolveCategoryImage(slug: string, backendUrl?: string | null): string {
  if (backendUrl) return backendUrl;
  return (
    CATEGORY_EDITORIAL_FALLBACKS[slug] ??
    'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=800&q=80'
  );
}

import type { Product } from '../types/api';

const RECENTLY_VIEWED_KEY = 'novatrend_recently_viewed_products';
const MAX_RECENT_ITEMS = 8;

export function recordRecentlyViewedProduct(product: Product): void {
  if (typeof window === 'undefined' || !product?.id) return;
  try {
    const existing = getRecentlyViewedProducts();
    const filtered = existing.filter((item) => item.id !== product.id);
    const updated = [product, ...filtered].slice(0, MAX_RECENT_ITEMS);
    window.localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
}

export function getRecentlyViewedProducts(): Product[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENTLY_VIEWED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Product[]) : [];
  } catch {
    return [];
  }
}

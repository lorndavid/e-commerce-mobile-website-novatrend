const RECENT_ORDERS_KEY = 'novatrend_recent_orders';
const MAX_RECENT_ORDERS = 6;

export interface RecentDeviceOrder {
  order_number: string;
  grand_total: string;
  placed_at: string;
}

export function recordRecentDeviceOrder(entry: RecentDeviceOrder): void {
  if (typeof window === 'undefined' || !entry?.order_number) return;
  try {
    const existing = getRecentDeviceOrders();
    const filtered = existing.filter((o) => o.order_number !== entry.order_number);
    const updated = [entry, ...filtered].slice(0, MAX_RECENT_ORDERS);
    window.localStorage.setItem(RECENT_ORDERS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
}

export function getRecentDeviceOrders(): RecentDeviceOrder[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RecentDeviceOrder[]) : [];
  } catch {
    return [];
  }
}

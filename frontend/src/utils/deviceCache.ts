import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { API_BASE_URL } from '../services/api-client';

interface PersistedQueryEntry {
  keyHash: string;
  queryKey: QueryKey;
  updatedAt: number;
  data: unknown;
}

const CACHE_KEY_ROOT = 'novatrend_device_catalog_cache_v1';
const CACHE_STORAGE_KEY = `${CACHE_KEY_ROOT}:${API_BASE_URL}`;
const CACHE_VERSION_KEY = `${CACHE_KEY_ROOT}:version:${API_BASE_URL}`;
const MAX_ENTRY_AGE_MS = 6 * 60 * 60 * 1000; // 6 hours on device; background-revalidated after staleTime
const MAX_PERSISTED_ENTRIES = 40;
const CACHEABLE_ROOT_KEYS = new Set([
  'home',
  'categories',
  'brands',
  'brand',
  'products',
  'product',
  'cms-page',
]);

let runtimeCatalogVersion: string | null = null;

function canUseBrowserStorage(): boolean {
  return typeof window !== 'undefined' && import.meta.env.MODE !== 'test';
}

function isCacheableQueryKey(queryKey: QueryKey): boolean {
  if (!Array.isArray(queryKey) || queryKey.length === 0) return false;
  return typeof queryKey[0] === 'string' && CACHEABLE_ROOT_KEYS.has(queryKey[0]);
}

function readStoredEntries(): Record<string, PersistedQueryEntry> {
  if (!canUseBrowserStorage()) return {};
  try {
    const raw = window.localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, PersistedQueryEntry>;
    if (!parsed || typeof parsed !== 'object') return {};

    const now = Date.now();
    const valid: Record<string, PersistedQueryEntry> = {};
    Object.entries(parsed).forEach(([hash, entry]) => {
      if (
        entry &&
        typeof entry.updatedAt === 'number' &&
        now - entry.updatedAt <= MAX_ENTRY_AGE_MS &&
        Array.isArray(entry.queryKey) &&
        entry.data !== undefined
      ) {
        valid[hash] = entry;
      }
    });
    return valid;
  } catch {
    return {};
  }
}

function writeStoredEntries(entries: Record<string, PersistedQueryEntry>): void {
  if (!canUseBrowserStorage()) return;
  try {
    const trimmed = Object.entries(entries)
      .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
      .slice(0, MAX_PERSISTED_ENTRIES);
    window.localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(Object.fromEntries(trimmed)));
  } catch {
    // Ignore storage quota / private mode failures cleanly
  }
}

export function getStoredCatalogVersion(): string | null {
  if (runtimeCatalogVersion) return runtimeCatalogVersion;
  if (!canUseBrowserStorage()) return null;
  try {
    runtimeCatalogVersion = window.localStorage.getItem(CACHE_VERSION_KEY);
    return runtimeCatalogVersion;
  } catch {
    return null;
  }
}

export function setStoredCatalogVersion(version: string): void {
  runtimeCatalogVersion = version;
  if (!canUseBrowserStorage()) return;
  try {
    window.localStorage.setItem(CACHE_VERSION_KEY, version);
  } catch {
    // Ignore quota errors
  }
}

export function clearDeviceCatalogCache(): void {
  if (!canUseBrowserStorage()) return;
  try {
    window.localStorage.removeItem(CACHE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function hydrateQueryClientFromDeviceCache(queryClient: QueryClient): void {
  if (!canUseBrowserStorage()) return;
  const entries = readStoredEntries();
  Object.values(entries).forEach((entry) => {
    queryClient.setQueryData(entry.queryKey, entry.data, {
      updatedAt: entry.updatedAt,
    });
  });
}

export function subscribeQueryClientToDeviceCache(queryClient: QueryClient): () => void {
  if (!canUseBrowserStorage()) return () => {};

  const memoryMap: Record<string, PersistedQueryEntry> = readStoredEntries();
  let flushTimer: number | null = null;

  const scheduleFlush = () => {
    if (flushTimer !== null) return;
    flushTimer = window.setTimeout(() => {
      flushTimer = null;
      writeStoredEntries(memoryMap);
    }, 300);
  };

  const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated') return;
    const query = event.query;
    if (query.state.status !== 'success' || query.state.data === undefined) return;
    if (!isCacheableQueryKey(query.queryKey)) return;

    const existing = memoryMap[query.queryHash];
    if (existing && existing.updatedAt >= query.state.dataUpdatedAt) return;

    memoryMap[query.queryHash] = {
      keyHash: query.queryHash,
      queryKey: query.queryKey,
      updatedAt: query.state.dataUpdatedAt || Date.now(),
      data: query.state.data,
    };
    scheduleFlush();
  });

  return () => {
    if (flushTimer !== null) {
      window.clearTimeout(flushTimer);
      flushTimer = null;
    }
    writeStoredEntries(memoryMap);
    unsubscribe();
  };
}

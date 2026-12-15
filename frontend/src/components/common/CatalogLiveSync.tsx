import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { productApi } from '../../services/product-api';
import { usePreferencesStore } from '../../stores/preferences-store';
import {
  clearDeviceCatalogCache,
  getStoredCatalogVersion,
  setStoredCatalogVersion,
} from '../../utils/deviceCache';

const SYNC_QUERY_KEYS = [
  'home',
  'products',
  'product',
  'categories',
  'brands',
  'brand',
  'cms-page',
] as const;

/**
 * Lightweight background pulse check that keeps Storefront catalog & banners
 * synchronized with Admin updates and busts stale device/CDN caches only when
 * catalog_version changes.
 */
export function CatalogLiveSync() {
  const queryClient = useQueryClient();
  const lastVersionRef = useRef<string | null>(getStoredCatalogVersion());
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (import.meta.env.MODE === 'test') return;

    const checkPulse = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (typeof productApi.getCatalogPulse !== 'function') return;
      if (inFlightRef.current) return;

      inFlightRef.current = true;
      try {
        const pulse = await productApi.getCatalogPulse();
        if (pulse.usd_to_khr_rate) {
          usePreferencesStore.getState().setExchangeRate(pulse.usd_to_khr_rate);
        }

        const versionChanged =
          Boolean(lastVersionRef.current) && lastVersionRef.current !== pulse.catalog_version;
        setStoredCatalogVersion(pulse.catalog_version);
        lastVersionRef.current = pulse.catalog_version;

        if (versionChanged) {
          clearDeviceCatalogCache();
          await Promise.all(
            SYNC_QUERY_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] }))
          );
        }
      } catch {
        // Ignore transient network errors during background pulse check
      } finally {
        inFlightRef.current = false;
      }
    };

    // Quick startup check after first paint so stale localStorage cache catches recent admin edits
    const initialTimer = window.setTimeout(() => {
      void checkPulse();
    }, 1500);

    const timer = window.setInterval(() => {
      void checkPulse();
    }, 15_000);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkPulse();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [queryClient]);

  return null;
}

import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { productApi } from '../../services/product-api';
import { usePreferencesStore } from '../../stores/preferences-store';

/**
 * Lightweight background pulse check that keeps Storefront catalog & banners
 * synchronized with Admin updates without holding open SSE/WebSocket connections.
 */
export function CatalogLiveSync() {
  const queryClient = useQueryClient();
  const lastVersionRef = useRef<string | null>(null);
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
        if (lastVersionRef.current && lastVersionRef.current !== pulse.catalog_version) {
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ['home'] }),
            queryClient.invalidateQueries({ queryKey: ['products'] }),
            queryClient.invalidateQueries({ queryKey: ['product'] }),
            queryClient.invalidateQueries({ queryKey: ['brands'] }),
          ]);
        }
        lastVersionRef.current = pulse.catalog_version;
      } catch {
        // Ignore transient network errors during background pulse check
      } finally {
        inFlightRef.current = false;
      }
    };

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
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [queryClient]);

  return null;
}

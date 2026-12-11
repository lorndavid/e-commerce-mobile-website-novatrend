import { useCallback, useEffect, useRef, useState } from 'react';

export const PAYWAY_PLUGIN_URL = 'https://checkout.payway.com.kh/plugins/checkout2-0.js';
const PLUGIN_INIT_TIMEOUT_MS = 15000;
const PLUGIN_POLL_INTERVAL_MS = 100;

export interface AbaPaywayInstance {
  checkout: () => void;
}

declare const AbaPayway: AbaPaywayInstance | undefined;

declare global {
  interface Window {
    AbaPayway?: AbaPaywayInstance;
    jQuery?: unknown;
    $?: unknown;
  }
}

/**
 * Resolves the active ABA PayWay runtime object.
 * Note: ABA's checkout.prod.js declares `const AbaPayway = new AbaPay()` at top-level
 * classic script scope, which creates a global lexical binding in browsers rather than
 * attaching `AbaPayway` as a property on `window`.
 */
export function getAbaPaywayInstance(): AbaPaywayInstance | undefined {
  if (typeof window !== 'undefined' && typeof window.AbaPayway?.checkout === 'function') {
    return window.AbaPayway;
  }

  try {
    if (typeof AbaPayway !== 'undefined' && typeof AbaPayway?.checkout === 'function') {
      return AbaPayway;
    }
  } catch {
    // Ignore ReferenceError if not declared yet
  }

  return undefined;
}

export type PayWayPluginStatus = 'idle' | 'loading' | 'ready' | 'error';

function loadScriptOnce(id: string, src: string, forceReload = false): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(id) as HTMLScriptElement | null;
    if (existing) {
      if (forceReload) {
        existing.remove();
      } else if (existing.dataset.loaded === 'true') {
        resolve();
        return;
      } else {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)), { once: true });
        return;
      }
    }

    const script = document.createElement('script');
    script.id = id;
    script.src = src;
    script.async = true;
    script.addEventListener(
      'load',
      () => {
        script.dataset.loaded = 'true';
        resolve();
      },
      { once: true }
    );
    script.addEventListener(
      'error',
      () => {
        script.remove();
        reject(new Error(`Unable to load script: ${src}`));
      },
      { once: true }
    );
    document.head.appendChild(script);
  });
}

function waitForAbaPayway(timeoutMs: number, shouldAbort: () => boolean): Promise<AbaPaywayInstance> {
  return new Promise((resolve, reject) => {
    const immediate = getAbaPaywayInstance();
    if (immediate) {
      resolve(immediate);
      return;
    }

    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      if (shouldAbort()) {
        window.clearInterval(timer);
        return;
      }

      const instance = getAbaPaywayInstance();
      if (instance) {
        window.clearInterval(timer);
        resolve(instance);
        return;
      }

      if (Date.now() - startedAt >= timeoutMs) {
        window.clearInterval(timer);
        reject(
          new Error(
            'ABA PayWay loader script loaded, but AbaPayway.checkout() did not initialize in time'
          )
        );
      }
    }, PLUGIN_POLL_INTERVAL_MS);
  });
}

export function usePayWayPlugin(enabled: boolean) {
  const [status, setStatus] = useState<PayWayPluginStatus>(() => {
    if (!enabled) return 'idle';
    return getAbaPaywayInstance() ? 'ready' : 'loading';
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const abortedRef = useRef(false);

  const loadPlugin = useCallback(async (forceReload = false) => {
    if (typeof window === 'undefined') return;
    if (!forceReload && getAbaPaywayInstance()) {
      setStatus('ready');
      setErrorMessage(null);
      return;
    }

    abortedRef.current = false;
    setStatus('loading');
    setErrorMessage(null);

    try {
      await loadScriptOnce('aba-payway-checkout-plugin', PAYWAY_PLUGIN_URL, forceReload);

      // checkout2-0.js schedules checkout.prod.js asynchronously via setTimeout(..., 1000)
      await waitForAbaPayway(PLUGIN_INIT_TIMEOUT_MS, () => abortedRef.current);

      if (!abortedRef.current) {
        setStatus('ready');
      }
    } catch (err) {
      if (!abortedRef.current) {
        setStatus('error');
        const msg = err instanceof Error ? err.message.replace(/\.+$/, '') : 'Failed to load ABA PayWay plugin';
        setErrorMessage(
          `${msg}. Check your network or CSP rules for checkout.payway.com.kh and retry.`
        );
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      abortedRef.current = true;
      setStatus('idle');
      return;
    }

    abortedRef.current = false;
    void loadPlugin(false);

    return () => {
      abortedRef.current = true;
    };
  }, [enabled, loadPlugin]);

  const reloadPlugin = useCallback(() => loadPlugin(true), [loadPlugin]);

  const ensurePluginReady = useCallback(async (): Promise<boolean> => {
    if (getAbaPaywayInstance()) {
      setStatus('ready');
      setErrorMessage(null);
      return true;
    }

    await loadPlugin(false);
    const ready = Boolean(getAbaPaywayInstance());
    if (ready) {
      setStatus('ready');
      setErrorMessage(null);
    }
    return ready;
  }, [loadPlugin]);

  const invokeCheckout = useCallback((): boolean => {
    const aba = getAbaPaywayInstance();
    if (typeof window === 'undefined' || !aba) {
      setStatus('error');
      setErrorMessage('ABA PayWay checkout plugin is not loaded yet. Please retry loading.');
      return false;
    }

    const requestForm = document.getElementById('aba_merchant_request');
    if (!requestForm) {
      setStatus('error');
      setErrorMessage('Signed ABA PayWay checkout form (#aba_merchant_request) is not ready yet.');
      return false;
    }

    // Ensure #aba-checkout container exists cleanly and clear stale modal/mobile sheet elements
    // so only one <iframe name="aba_webservice"> exists for the POST target.
    let existingModal = document.getElementById('aba-checkout');
    if (!existingModal) {
      existingModal = document.createElement('div');
      existingModal.id = 'aba-checkout';
      document.body.appendChild(existingModal);
    } else {
      existingModal.innerHTML = '';
      existingModal.style.display = '';
      existingModal.classList.remove('aba-checkout-desktop');
    }

    const existingMobileSheet = document.getElementById('aba_checkout_app');
    if (existingMobileSheet) {
      existingMobileSheet.innerHTML = '';
    }
    const mobileWrapper = document.getElementById('aba_checkout_sheet');
    if (mobileWrapper) {
      mobileWrapper.setAttribute('aria-hidden', 'true');
      mobileWrapper.style.display = 'none';
    }

    aba.checkout();
    return true;
  }, []);

  return {
    pluginStatus: status,
    pluginError: errorMessage,
    reloadPlugin,
    ensurePluginReady,
    invokeCheckout,
  };
}

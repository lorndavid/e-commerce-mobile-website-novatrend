import axios from 'axios';
import { useAuthStore } from '../stores/auth-store';
import { usePreferencesStore } from '../stores/preferences-store';

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';
export const API_BASE_URL = `${rawBaseUrl.replace(/\/$/, '')}/api/v1`;

const PUBLIC_CACHEABLE_PATH_PREFIXES = [
  '/home',
  '/products',
  '/categories',
  '/brands',
  '/banners',
  '/pages',
];

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
  timeout: 20000,
});

apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  const guestCartToken = usePreferencesStore.getState().guestCartToken;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (guestCartToken) {
    config.headers['X-Cart-Token'] = guestCartToken;
  }

  // Append active catalog version to cacheable public GETs so Cloudflare Edge serves cached
  // JSON globally yet switches immediately to fresh edge entries after Admin updates.
  if (
    typeof window !== 'undefined' &&
    import.meta.env.MODE !== 'test' &&
    (config.method ?? 'get').toLowerCase() === 'get' &&
    typeof config.url === 'string' &&
    PUBLIC_CACHEABLE_PATH_PREFIXES.some((prefix) => config.url?.startsWith(prefix))
  ) {
    try {
      const version = window.localStorage.getItem(
        `novatrend_device_catalog_cache_v1:version:${API_BASE_URL}`
      );
      if (version) {
        const existingParams =
          config.params && typeof config.params === 'object' ? config.params : {};
        if (!('cv' in existingParams)) {
          config.params = { ...existingParams, cv: version };
        }
      }
    } catch {
      // Ignore storage failures cleanly
    }
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    const cartTokenHeader =
      response.headers['x-cart-token'] || response.headers['X-Cart-Token'];
    if (cartTokenHeader && typeof cartTokenHeader === 'string') {
      usePreferencesStore.getState().setGuestCartToken(cartTokenHeader);
    }

    const bodyCartToken = response.data?.data?.guest_token;
    if (bodyCartToken && typeof bodyCartToken === 'string') {
      usePreferencesStore.getState().setGuestCartToken(bodyCartToken);
    }

    return response;
  },
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().clearSession();
    }
    return Promise.reject(error);
  }
);

export function extractApiErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      | { message?: string; errors?: Record<string, string[]> }
      | undefined;

    if (data?.errors) {
      const firstErrorList = Object.values(data.errors)[0];
      if (firstErrorList && firstErrorList.length > 0) {
        return firstErrorList[0];
      }
    }
    if (data?.message) {
      return data.message;
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

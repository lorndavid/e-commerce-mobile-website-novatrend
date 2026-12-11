import axios from 'axios';
import { useAdminAuthStore } from '../stores/admin-auth-store';

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';
export const API_BASE_URL = `${rawBaseUrl.replace(/\/$/, '')}/api/v1`;

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
  timeout: 20000,
});

apiClient.interceptors.request.use((config) => {
  const token = useAdminAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAdminAuthStore.getState().clearSession();
    }
    return Promise.reject(error);
  }
);

export function extractApiError(err: unknown, fallback = 'Operation failed. Please verify inputs and permissions.'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      | { message?: string; errors?: Record<string, string[]> }
      | undefined;

    if (data?.errors) {
      const firstList = Object.values(data.errors)[0];
      if (firstList && firstList.length > 0) {
        return firstList[0];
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

function appendFormValue(formData: FormData, key: string, value: unknown): void {
  if (value === undefined || value === null) return;
  if (typeof File !== 'undefined' && value instanceof File) {
    formData.append(key, value);
  } else if (typeof value === 'boolean') {
    formData.append(key, value ? '1' : '0');
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => appendFormValue(formData, `${key}[${index}]`, item));
  } else if (typeof value === 'object') {
    Object.entries(value as Record<string, unknown>).forEach(([k, v]) =>
      appendFormValue(formData, `${key}[${k}]`, v)
    );
  } else {
    formData.append(key, String(value));
  }
}

/**
 * Serializes nested admin payloads and uploaded files into Laravel-compatible FormData.
 * Sets _method=PATCH on updates because PHP only populates $_FILES on HTTP POST.
 */
export function buildMultipartFormData(
  payload: Record<string, unknown>,
  methodOverride?: 'PATCH' | 'PUT'
): FormData {
  const formData = new FormData();
  if (methodOverride) {
    formData.append('_method', methodOverride);
  }
  Object.entries(payload).forEach(([key, value]) => appendFormValue(formData, key, value));
  return formData;
}

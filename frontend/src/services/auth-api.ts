import { API_BASE_URL, apiClient } from './api-client';
import type { ApiEnvelope, AuthPayload, GoogleAuthConfig, UserProfile } from '../types/api';
import { usePreferencesStore } from '../stores/preferences-store';

export interface LoginInput {
  login: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email?: string;
  phone?: string;
  password: string;
  password_confirmation: string;
  preferred_language?: 'en' | 'km';
  preferred_currency?: 'USD' | 'KHR';
}

export const authApi = {
  async login(input: LoginInput): Promise<AuthPayload> {
    const guest_cart_token = usePreferencesStore.getState().guestCartToken;
    const { data } = await apiClient.post<ApiEnvelope<AuthPayload>>('/auth/login', {
      ...input,
      guest_cart_token,
    });
    return data.data;
  },

  async register(input: RegisterInput): Promise<AuthPayload> {
    const guest_cart_token = usePreferencesStore.getState().guestCartToken;
    const { data } = await apiClient.post<ApiEnvelope<AuthPayload>>('/auth/register', {
      ...input,
      guest_cart_token,
    });
    return data.data;
  },

  async getGoogleConfig(): Promise<GoogleAuthConfig> {
    const { data } = await apiClient.get<ApiEnvelope<GoogleAuthConfig>>('/auth/google/config');
    return data.data;
  },

  async loginWithGoogle(idToken: string): Promise<AuthPayload> {
    const { guestCartToken, language, currency } = usePreferencesStore.getState();
    const { data } = await apiClient.post<ApiEnvelope<AuthPayload>>('/auth/google', {
      id_token: idToken,
      guest_cart_token: guestCartToken || undefined,
      preferred_language: language,
      preferred_currency: currency,
      device_name: 'novatrend-web',
    });
    return data.data;
  },

  async exchangeGoogleCode(code: string): Promise<AuthPayload> {
    const { guestCartToken } = usePreferencesStore.getState();
    const { data } = await apiClient.post<ApiEnvelope<AuthPayload>>('/auth/google/exchange', {
      code,
      guest_cart_token: guestCartToken || undefined,
      device_name: 'novatrend-web',
    });
    return data.data;
  },

  buildGoogleRedirectUrl(redirectUri: string): string {
    const { guestCartToken, language, currency } = usePreferencesStore.getState();
    const params = new URLSearchParams({
      platform: 'web',
      redirect_uri: redirectUri,
      preferred_language: language,
      preferred_currency: currency,
    });
    if (guestCartToken) {
      params.set('guest_cart_token', guestCartToken);
    }
    return `${API_BASE_URL}/auth/google/redirect?${params.toString()}`;
  },

  async logout(): Promise<void> {
    await apiClient.post('/auth/logout');
  },

  async getMe(): Promise<UserProfile> {
    const { data } = await apiClient.get<ApiEnvelope<UserProfile>>('/auth/me');
    return data.data;
  },

  async forgotPassword(email: string): Promise<string> {
    const { data } = await apiClient.post<ApiEnvelope<null>>('/auth/forgot-password', { email });
    return data.message;
  },
};

import { apiClient } from './api-client';
import type { ApiEnvelope, AuthPayload, UserProfile } from '../types/api';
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

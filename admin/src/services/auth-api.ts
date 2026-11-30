import { apiClient } from './api-client';
import type { ApiEnvelope, AuthResponse, StaffUser } from '../types/admin';

const STAFF_ROLES = ['super-admin', 'manager', 'order-staff', 'inventory-staff'];

export function isAuthorizedStaffUser(user: StaffUser | null | undefined): boolean {
  if (!user) return false;
  if (user.user_type === 'staff') return true;
  if (Array.isArray(user.roles) && user.roles.some((r) => STAFF_ROLES.includes(r))) {
    return true;
  }
  return false;
}

export const authApi = {
  async login(login: string, password: string): Promise<AuthResponse> {
    const { data } = await apiClient.post<ApiEnvelope<AuthResponse>>('/auth/login', {
      login,
      password,
      device_name: 'novatrend-admin-console',
    });

    const payload = data.data;
    if (!isAuthorizedStaffUser(payload.user)) {
      throw new Error('Access denied. Customer accounts cannot access the NovaTrend Admin Console.');
    }

    return payload;
  },

  async logout(): Promise<void> {
    await apiClient.post('/auth/logout');
  },

  async getMe(): Promise<StaffUser> {
    const { data } = await apiClient.get<ApiEnvelope<StaffUser>>('/auth/me');
    return data.data;
  },
};

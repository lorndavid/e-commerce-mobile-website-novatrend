import { apiClient } from './api-client';
import type { ApiEnvelope, PaginationMeta, StaffUser } from '../types/admin';

export interface CreateStaffPayload {
  name: string;
  email?: string;
  phone?: string;
  password: string;
  user_type: 'staff';
  status: 'active' | 'inactive' | 'suspended';
  roles: string[];
}

export const staffApi = {
  async getStaffList(page = 1): Promise<{ staff: StaffUser[]; meta: PaginationMeta }> {
    const { data } = await apiClient.get<ApiEnvelope<StaffUser[], PaginationMeta>>(
      '/admin/customers',
      {
        params: { user_type: 'staff', page, per_page: 30 },
      }
    );
    return {
      staff: data.data,
      meta: data.meta,
    };
  },

  async createStaff(payload: CreateStaffPayload): Promise<StaffUser> {
    const { data } = await apiClient.post<ApiEnvelope<StaffUser>>('/admin/customers', payload);
    return data.data;
  },

  async updateStaff(
    id: number,
    payload: {
      name?: string;
      email?: string;
      phone?: string;
      password?: string;
      status?: 'active' | 'inactive' | 'suspended';
      roles?: string[];
    }
  ): Promise<StaffUser> {
    const { data } = await apiClient.patch<ApiEnvelope<StaffUser>>(
      `/admin/customers/${id}`,
      payload
    );
    return data.data;
  },

  async deleteStaff(id: number): Promise<void> {
    await apiClient.delete(`/admin/customers/${id}`);
  },
};

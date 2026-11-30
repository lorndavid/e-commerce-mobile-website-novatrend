import { apiClient } from './api-client';
import type { ApiEnvelope, PaginationMeta, StaffUser } from '../types/admin';

export const customerApi = {
  async getCustomers(params: { search?: string; status?: string; page?: number } = {}): Promise<{
    customers: StaffUser[];
    meta: PaginationMeta;
  }> {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await apiClient.get<ApiEnvelope<StaffUser[], PaginationMeta>>(
      '/admin/customers',
      { params: { user_type: 'customer', ...clean } }
    );
    return {
      customers: data.data,
      meta: data.meta,
    };
  },

  async getCustomerDetail(id: number): Promise<{
    customer: StaffUser;
    addresses: Record<string, unknown>[];
    orders_count: number;
  }> {
    const { data } = await apiClient.get<
      ApiEnvelope<{
        customer: StaffUser;
        addresses: Record<string, unknown>[];
        orders_count: number;
      }>
    >(`/admin/customers/${id}`);
    return data.data;
  },

  async updateCustomerStatus(
    id: number,
    status: 'active' | 'inactive' | 'suspended'
  ): Promise<StaffUser> {
    const { data } = await apiClient.patch<ApiEnvelope<StaffUser>>(`/admin/customers/${id}`, {
      status,
    });
    return data.data;
  },
};

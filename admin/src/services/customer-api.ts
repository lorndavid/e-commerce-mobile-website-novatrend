import { apiClient } from './api-client';
import type { ApiEnvelope, PaginationMeta, StaffUser } from '../types/admin';

export interface CustomerMutationPayload {
  name: string;
  email?: string;
  phone?: string;
  password?: string;
  status: 'active' | 'inactive' | 'suspended';
  preferred_language?: 'en' | 'km';
}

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

  async createCustomer(payload: CustomerMutationPayload): Promise<StaffUser> {
    const { data } = await apiClient.post<ApiEnvelope<StaffUser>>('/admin/customers', {
      ...payload,
      user_type: 'customer',
      preferred_currency: 'USD',
    });
    return data.data;
  },

  async updateCustomer(id: number, payload: Partial<CustomerMutationPayload>): Promise<StaffUser> {
    const { data } = await apiClient.patch<ApiEnvelope<StaffUser>>(`/admin/customers/${id}`, payload);
    return data.data;
  },

  async updateCustomerStatus(
    id: number,
    status: 'active' | 'inactive' | 'suspended'
  ): Promise<StaffUser> {
    return this.updateCustomer(id, { status });
  },

  async deleteCustomer(id: number): Promise<void> {
    await apiClient.delete(`/admin/customers/${id}`);
  },
};

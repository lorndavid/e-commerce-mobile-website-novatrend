import { apiClient } from './api-client';
import type { ApiEnvelope, PaginationMeta, Supplier } from '../types/admin';

export interface SupplierPayload {
  name: string;
  code: string;
  contact_person?: string;
  email?: string;
  phone?: string;
  country: string;
  address?: string;
  status: 'active' | 'inactive';
  notes?: string;
}

export const supplierApi = {
  async getSuppliers(params: { search?: string; status?: string; page?: number } = {}): Promise<{
    suppliers: Supplier[];
    meta: PaginationMeta;
  }> {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await apiClient.get<ApiEnvelope<Supplier[], PaginationMeta>>(
      '/admin/suppliers',
      { params: { per_page: 50, ...clean } }
    );
    return {
      suppliers: data.data,
      meta: data.meta,
    };
  },

  async createSupplier(payload: SupplierPayload): Promise<Supplier> {
    const { data } = await apiClient.post<ApiEnvelope<Supplier>>('/admin/suppliers', payload);
    return data.data;
  },

  async updateSupplier(id: number, payload: Partial<SupplierPayload>): Promise<Supplier> {
    const { data } = await apiClient.patch<ApiEnvelope<Supplier>>(
      `/admin/suppliers/${id}`,
      payload
    );
    return data.data;
  },

  async deleteSupplier(id: number): Promise<void> {
    await apiClient.delete(`/admin/suppliers/${id}`);
  },
};

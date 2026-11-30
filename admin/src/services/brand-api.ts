import { apiClient } from './api-client';
import type { ApiEnvelope, Brand, PaginationMeta } from '../types/admin';

export interface BrandPayload {
  name: string;
  slug?: string;
  country: string;
  description?: string;
  official_website?: string;
  logo?: string;
  status: 'active' | 'inactive';
}

export const brandApi = {
  async getBrands(params: { search?: string; status?: string; page?: number } = {}): Promise<{
    brands: Brand[];
    meta: PaginationMeta;
  }> {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await apiClient.get<ApiEnvelope<Brand[], PaginationMeta>>('/admin/brands', {
      params: { per_page: 50, ...clean },
    });
    return {
      brands: data.data,
      meta: data.meta,
    };
  },

  async createBrand(payload: BrandPayload): Promise<Brand> {
    const { data } = await apiClient.post<ApiEnvelope<Brand>>('/admin/brands', payload);
    return data.data;
  },

  async updateBrand(id: number, payload: Partial<BrandPayload>): Promise<Brand> {
    const { data } = await apiClient.patch<ApiEnvelope<Brand>>(`/admin/brands/${id}`, payload);
    return data.data;
  },

  async deleteBrand(id: number): Promise<void> {
    await apiClient.delete(`/admin/brands/${id}`);
  },
};

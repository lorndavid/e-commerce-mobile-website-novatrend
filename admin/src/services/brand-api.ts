import { apiClient, buildMultipartFormData } from './api-client';
import type { ApiEnvelope, Brand, PaginationMeta } from '../types/admin';

export interface BrandPayload {
  name: string;
  slug?: string;
  country: string;
  description?: string;
  official_website?: string;
  logo?: string;
  logo_file?: File;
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
    if (payload.logo_file) {
      const formData = buildMultipartFormData(payload as unknown as Record<string, unknown>);
      const { data } = await apiClient.post<ApiEnvelope<Brand>>('/admin/brands', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data.data;
    }
    const { logo_file: _unused, ...jsonPayload } = payload;
    const { data } = await apiClient.post<ApiEnvelope<Brand>>('/admin/brands', jsonPayload);
    return data.data;
  },

  async updateBrand(id: number, payload: Partial<BrandPayload>): Promise<Brand> {
    if (payload.logo_file) {
      const formData = buildMultipartFormData(
        payload as unknown as Record<string, unknown>,
        'PATCH'
      );
      const { data } = await apiClient.post<ApiEnvelope<Brand>>(`/admin/brands/${id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data.data;
    }
    const { logo_file: _unused, ...jsonPayload } = payload;
    const { data } = await apiClient.patch<ApiEnvelope<Brand>>(`/admin/brands/${id}`, jsonPayload);
    return data.data;
  },

  async deleteBrand(id: number): Promise<void> {
    await apiClient.delete(`/admin/brands/${id}`);
  },
};

import { apiClient, buildMultipartFormData } from './api-client';
import type { ApiEnvelope, Category, PaginationMeta } from '../types/admin';

export interface CategoryPayload {
  parent_id?: number | null;
  name: string;
  slug?: string;
  description?: string;
  image?: string;
  image_file?: File;
  sort_order?: number;
  status: 'active' | 'inactive';
}

export const categoryApi = {
  async getCategories(page = 1): Promise<{ categories: Category[]; meta: PaginationMeta }> {
    const { data } = await apiClient.get<ApiEnvelope<Category[], PaginationMeta>>(
      '/admin/categories',
      { params: { page, per_page: 50 } }
    );
    return {
      categories: data.data,
      meta: data.meta,
    };
  },

  async createCategory(payload: CategoryPayload): Promise<Category> {
    if (payload.image_file) {
      const formData = buildMultipartFormData(payload as unknown as Record<string, unknown>);
      const { data } = await apiClient.post<ApiEnvelope<Category>>('/admin/categories', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data.data;
    }
    const { image_file: _unused, ...jsonPayload } = payload;
    const { data } = await apiClient.post<ApiEnvelope<Category>>('/admin/categories', jsonPayload);
    return data.data;
  },

  async updateCategory(id: number, payload: Partial<CategoryPayload>): Promise<Category> {
    if (payload.image_file) {
      const formData = buildMultipartFormData(
        payload as unknown as Record<string, unknown>,
        'PATCH'
      );
      const { data } = await apiClient.post<ApiEnvelope<Category>>(
        `/admin/categories/${id}`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      return data.data;
    }
    const { image_file: _unused, ...jsonPayload } = payload;
    const { data } = await apiClient.patch<ApiEnvelope<Category>>(
      `/admin/categories/${id}`,
      jsonPayload
    );
    return data.data;
  },

  async deleteCategory(id: number): Promise<void> {
    await apiClient.delete(`/admin/categories/${id}`);
  },
};

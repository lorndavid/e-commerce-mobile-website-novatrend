import { apiClient } from './api-client';
import type { ApiEnvelope, Brand, PaginationMeta, Product } from '../types/api';

export const brandApi = {
  async getBrands(): Promise<Brand[]> {
    const { data } = await apiClient.get<ApiEnvelope<Brand[]>>('/brands');
    return data.data;
  },

  async getBrandBySlug(
    slug: string,
    page = 1
  ): Promise<{ brand: Brand; products: Product[]; meta: PaginationMeta }> {
    const { data } = await apiClient.get<
      ApiEnvelope<{ brand: Brand; products: Product[] }, PaginationMeta>
    >(`/brands/${slug}`, {
      params: { page },
    });
    return {
      brand: data.data.brand,
      products: data.data.products,
      meta: data.meta,
    };
  },
};

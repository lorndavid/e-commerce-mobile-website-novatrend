import { apiClient } from './api-client';
import type { ApiEnvelope, Category, PaginationMeta, Product } from '../types/api';

export const categoryApi = {
  async getCategories(): Promise<Category[]> {
    const { data } = await apiClient.get<ApiEnvelope<Category[]>>('/categories');
    return data.data;
  },

  async getCategoryBySlug(
    slug: string,
    page = 1
  ): Promise<{ category: Category; products: Product[]; meta: PaginationMeta }> {
    const { data } = await apiClient.get<
      ApiEnvelope<{ category: Category; products: Product[] }, PaginationMeta>
    >(`/categories/${slug}`, {
      params: { page },
    });
    return {
      category: data.data.category,
      products: data.data.products,
      meta: data.meta,
    };
  },
};

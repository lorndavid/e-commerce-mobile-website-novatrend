import { apiClient, buildMultipartFormData } from './api-client';
import type { ApiEnvelope, PaginationMeta, Product } from '../types/admin';

export interface AdminProductFilters {
  search?: string;
  category?: string;
  brand?: string;
  status?: string;
  sort?: string;
  page?: number;
  per_page?: number;
}

export interface CreateOrUpdateProductPayload {
  brand_id: number;
  category_id: number;
  name: string;
  slug?: string;
  sku?: string;
  short_description?: string;
  description?: string;
  country_of_origin: string;
  manufacturer?: string;
  status: 'active' | 'inactive' | 'draft';
  is_featured: boolean;
  details: {
    skin_types: string[];
    skin_concerns: string[];
    benefits: string[];
    ingredients?: string;
    how_to_use?: string;
    precautions?: string;
    product_origin?: string;
  };
  variants: {
    id?: number;
    sku: string;
    barcode?: string;
    variant_name: string;
    attributes?: Record<string, string | null>;
    cost_price: number | string;
    selling_price: number | string;
    sale_price?: number | string | null;
    low_stock_threshold: number;
    is_active: boolean;
  }[];
  sync_variants?: boolean;
  images?: {
    path: string;
    alt_text?: string;
    is_primary?: boolean;
    sort_order?: number;
  }[];
  remove_image_ids?: number[];
  image_files?: File[];
  replace_images?: boolean;
}

export const productApi = {
  async getProducts(
    filters: AdminProductFilters = {}
  ): Promise<{ products: Product[]; meta: PaginationMeta }> {
    const params = Object.fromEntries(
      Object.entries(filters).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await apiClient.get<ApiEnvelope<Product[], PaginationMeta>>('/admin/products', {
      params,
    });
    return {
      products: data.data,
      meta: data.meta,
    };
  },

  async getProduct(id: number): Promise<Product> {
    const { data } = await apiClient.get<ApiEnvelope<Product>>(`/admin/products/${id}`);
    return data.data;
  },

  async createProduct(payload: CreateOrUpdateProductPayload): Promise<Product> {
    if (payload.image_files && payload.image_files.length > 0) {
      const formData = buildMultipartFormData(payload as unknown as Record<string, unknown>);
      const { data } = await apiClient.post<ApiEnvelope<Product>>('/admin/products', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data.data;
    }
    const { image_files: _unused, ...jsonPayload } = payload;
    const { data } = await apiClient.post<ApiEnvelope<Product>>('/admin/products', jsonPayload);
    return data.data;
  },

  async updateProduct(
    id: number,
    payload: Partial<CreateOrUpdateProductPayload>
  ): Promise<Product> {
    if (payload.image_files && payload.image_files.length > 0) {
      const formData = buildMultipartFormData(
        payload as unknown as Record<string, unknown>,
        'PATCH'
      );
      const { data } = await apiClient.post<ApiEnvelope<Product>>(
        `/admin/products/${id}`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      return data.data;
    }
    const { image_files: _unused, ...jsonPayload } = payload;
    const { data } = await apiClient.patch<ApiEnvelope<Product>>(
      `/admin/products/${id}`,
      jsonPayload
    );
    return data.data;
  },

  async deleteProduct(id: number): Promise<void> {
    await apiClient.delete(`/admin/products/${id}`);
  },
};

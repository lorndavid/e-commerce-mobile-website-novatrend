import { apiClient } from './api-client';
import type {
  ApiEnvelope,
  CatalogPulse,
  CmsPageData,
  DeliveryProviderOption,
  HomePageData,
  PaginationMeta,
  Product,
} from '../types/api';
import { usePreferencesStore } from '../stores/preferences-store';

export interface ProductQueryFilters {
  search?: string;
  category?: string;
  brand?: string;
  skin_type?: string;
  skin_concern?: string;
  min_price?: string | number;
  max_price?: string | number;
  is_featured?: boolean;
  in_stock?: boolean;
  sort?: 'newest' | 'featured' | 'price_asc' | 'price_desc' | 'name_asc' | 'name_desc';
  page?: number;
  per_page?: number;
}

export const productApi = {
  async getCatalogPulse(): Promise<CatalogPulse> {
    const { data } = await apiClient.get<ApiEnvelope<CatalogPulse>>('/catalog/pulse');
    if (data.data?.usd_to_khr_rate) {
      usePreferencesStore.getState().setExchangeRate(data.data.usd_to_khr_rate);
    }
    return data.data;
  },

  async getHome(): Promise<HomePageData> {
    const { data } = await apiClient.get<ApiEnvelope<HomePageData>>('/home');
    if (data.data?.currency_info?.usd_to_khr_rate) {
      usePreferencesStore.getState().setExchangeRate(data.data.currency_info.usd_to_khr_rate);
    }
    return data.data;
  },

  async getProducts(
    filters: ProductQueryFilters = {}
  ): Promise<{ products: Product[]; meta: PaginationMeta }> {
    const cleanParams = Object.fromEntries(
      Object.entries(filters).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await apiClient.get<ApiEnvelope<Product[], PaginationMeta>>('/products', {
      params: cleanParams,
    });
    return {
      products: data.data,
      meta: data.meta,
    };
  },

  async getProductBySlug(slug: string): Promise<Product> {
    const { data } = await apiClient.get<ApiEnvelope<Product>>(`/products/${slug}`);
    return data.data;
  },

  async getPages(): Promise<CmsPageData[]> {
    const { data } = await apiClient.get<ApiEnvelope<CmsPageData[]>>('/pages');
    return data.data;
  },

  async getPage(slug: string): Promise<CmsPageData> {
    const { data } = await apiClient.get<ApiEnvelope<CmsPageData>>(`/pages/${slug}`);
    return data.data;
  },

  async getDeliveryProviders(): Promise<DeliveryProviderOption[]> {
    const { data } = await apiClient.get<ApiEnvelope<DeliveryProviderOption[]>>(
      '/delivery-providers'
    );
    return data.data;
  },
};

import { apiClient, buildMultipartFormData } from './api-client';
import type {
  ApiEnvelope,
  BannerRecord,
  CmsSettingsData,
  PaginationMeta,
} from '../types/admin';

export interface BannerPayload {
  title?: string | null;
  badge_text?: string | null;
  subtitle?: string | null;
  highlight_text?: string | null;
  image_path?: string;
  image_file?: File | null;
  link_url?: string | null;
  cta_label?: string | null;
  secondary_cta_label?: string | null;
  secondary_cta_url?: string | null;
  text_alignment?: 'left' | 'center' | 'image_only';
  show_text_overlay?: boolean;
  overlay_opacity?: number;
  position?: string;
  sort_order?: number;
  is_active?: boolean;
  starts_at?: string | null;
  ends_at?: string | null;
}

export const bannerApi = {
  async getBanners(
    params: { search?: string; position?: string; is_active?: string; page?: number } = {}
  ): Promise<{ banners: BannerRecord[]; meta: PaginationMeta }> {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await apiClient.get<ApiEnvelope<BannerRecord[], PaginationMeta>>(
      '/admin/banners',
      { params: { per_page: 50, ...clean } }
    );
    return { banners: data.data, meta: data.meta };
  },

  async createBanner(payload: BannerPayload): Promise<BannerRecord> {
    if (payload.image_file) {
      const formData = buildMultipartFormData(payload as unknown as Record<string, unknown>);
      const { data } = await apiClient.post<ApiEnvelope<BannerRecord>>('/admin/banners', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data.data;
    }
    const { image_file: _unused, ...jsonPayload } = payload;
    const { data } = await apiClient.post<ApiEnvelope<BannerRecord>>('/admin/banners', jsonPayload);
    return data.data;
  },

  async updateBanner(id: number, payload: Partial<BannerPayload>): Promise<BannerRecord> {
    if (payload.image_file) {
      const formData = buildMultipartFormData(
        payload as unknown as Record<string, unknown>,
        'PATCH'
      );
      const { data } = await apiClient.post<ApiEnvelope<BannerRecord>>(
        `/admin/banners/${id}`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      return data.data;
    }
    const { image_file: _unused, ...jsonPayload } = payload;
    const { data } = await apiClient.patch<ApiEnvelope<BannerRecord>>(
      `/admin/banners/${id}`,
      jsonPayload
    );
    return data.data;
  },

  async deleteBanner(id: number): Promise<void> {
    await apiClient.delete(`/admin/banners/${id}`);
  },

  async getCmsSettings(): Promise<CmsSettingsData> {
    const { data } = await apiClient.get<ApiEnvelope<CmsSettingsData>>('/admin/cms-settings');
    return data.data;
  },

  async updateCmsSettings(payload: Partial<CmsSettingsData>): Promise<CmsSettingsData> {
    const { data } = await apiClient.patch<ApiEnvelope<CmsSettingsData>>(
      '/admin/cms-settings',
      payload
    );
    return data.data;
  },
};

import { apiClient, buildMultipartFormData } from './api-client';
import type {
  ApiEnvelope,
  CmsPageRecord,
  MediaAssetRecord,
  PaginationMeta,
} from '../types/admin';

export interface CmsPagePayload {
  slug: string;
  eyebrow?: string | null;
  title: string;
  title_km?: string | null;
  meta_description?: string | null;
  content: string;
  content_km?: string | null;
  is_published?: boolean;
}

export const cmsApi = {
  async getPages(
    params: { search?: string; is_published?: string; page?: number } = {}
  ): Promise<{ pages: CmsPageRecord[]; meta: PaginationMeta }> {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await apiClient.get<ApiEnvelope<CmsPageRecord[], PaginationMeta>>(
      '/admin/pages',
      { params: { per_page: 50, ...clean } }
    );
    return { pages: data.data, meta: data.meta };
  },

  async createPage(payload: CmsPagePayload): Promise<CmsPageRecord> {
    const { data } = await apiClient.post<ApiEnvelope<CmsPageRecord>>('/admin/pages', payload);
    return data.data;
  },

  async updatePage(id: number, payload: Partial<CmsPagePayload>): Promise<CmsPageRecord> {
    const { data } = await apiClient.patch<ApiEnvelope<CmsPageRecord>>(
      `/admin/pages/${id}`,
      payload
    );
    return data.data;
  },

  async deletePage(id: number): Promise<void> {
    await apiClient.delete(`/admin/pages/${id}`);
  },

  async getMedia(
    params: { folder?: string; search?: string; sync?: boolean; page?: number } = {}
  ): Promise<{ assets: MediaAssetRecord[]; meta: PaginationMeta }> {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await apiClient.get<ApiEnvelope<MediaAssetRecord[], PaginationMeta>>(
      '/admin/media',
      { params: { per_page: 48, ...clean } }
    );
    return { assets: data.data, meta: data.meta };
  },

  async uploadMedia(payload: {
    file: File;
    folder?: string;
    alt_text?: string;
  }): Promise<MediaAssetRecord> {
    const formData = buildMultipartFormData(payload as unknown as Record<string, unknown>);
    const { data } = await apiClient.post<ApiEnvelope<MediaAssetRecord>>(
      '/admin/media',
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return data.data;
  },

  async updateMedia(
    id: number,
    payload: { alt_text?: string | null; folder?: string }
  ): Promise<MediaAssetRecord> {
    const { data } = await apiClient.patch<ApiEnvelope<MediaAssetRecord>>(
      `/admin/media/${id}`,
      payload
    );
    return data.data;
  },

  async deleteMedia(id: number): Promise<void> {
    await apiClient.delete(`/admin/media/${id}`);
  },
};

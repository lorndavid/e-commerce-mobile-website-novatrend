import { apiClient } from './api-client';
import type { ActivityLogRecord, ApiEnvelope, PaginationMeta, SettingItem } from '../types/admin';
import { useAdminUiStore } from '../stores/admin-ui-store';

export const settingsApi = {
  async getSettings(): Promise<SettingItem[]> {
    const { data } = await apiClient.get<ApiEnvelope<SettingItem[]>>('/admin/settings');
    const rateItem = data.data.find((s) => s.key === 'usd_to_khr_rate');
    if (rateItem?.value) {
      useAdminUiStore.getState().setExchangeRate(rateItem.value);
    }
    return data.data;
  },

  async updateSettings(
    settings: {
      key: string;
      value: string | number | boolean | null;
      type?: SettingItem['type'];
      group?: string;
      description?: string;
      is_public?: boolean;
    }[]
  ): Promise<SettingItem[]> {
    const { data } = await apiClient.patch<ApiEnvelope<SettingItem[]>>('/admin/settings', {
      settings,
    });
    const rateItem = data.data.find((s) => s.key === 'usd_to_khr_rate');
    if (rateItem?.value) {
      useAdminUiStore.getState().setExchangeRate(rateItem.value);
    }
    return data.data;
  },

  async getActivityLogs(
    page = 1
  ): Promise<{ logs: ActivityLogRecord[]; meta: PaginationMeta }> {
    const { data } = await apiClient.get<ApiEnvelope<ActivityLogRecord[], PaginationMeta>>(
      '/admin/admin-logs',
      { params: { page } }
    );
    return {
      logs: data.data,
      meta: data.meta,
    };
  },
};

import { apiClient } from './api-client';
import type {
  ActivityLogRecord,
  ApiEnvelope,
  PaginationMeta,
  SettingItem,
  TelegramPollResult,
  TelegramSettingsConfig,
  TelegramTestTargetResult,
} from '../types/admin';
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

  async getTelegramSettings(): Promise<TelegramSettingsConfig> {
    const { data } = await apiClient.get<ApiEnvelope<TelegramSettingsConfig>>(
      '/admin/telegram/settings'
    );
    return data.data;
  },

  async updateTelegramSettings(payload: {
    enabled: boolean;
    bot_token?: string;
    clear_bot_token?: boolean;
    personal_chat_id?: string;
    group_id?: string;
    channel_id?: string;
    notify_on_placed?: boolean;
    notify_on_paid?: boolean;
  }): Promise<TelegramSettingsConfig> {
    const { data } = await apiClient.put<ApiEnvelope<TelegramSettingsConfig>>(
      '/admin/telegram/settings',
      payload
    );
    return data.data;
  },

  async sendTelegramTest(): Promise<{ results: TelegramTestTargetResult[] }> {
    const { data } = await apiClient.post<ApiEnvelope<{ results: TelegramTestTargetResult[] }>>(
      '/admin/telegram/test'
    );
    return data.data;
  },

  async registerTelegramWebhook(webhookUrl?: string): Promise<{
    ok: boolean;
    webhook_url: string;
    description: string;
  }> {
    const { data } = await apiClient.post<
      ApiEnvelope<{ ok: boolean; webhook_url: string; description: string }>
    >('/admin/telegram/webhook/register', webhookUrl ? { webhook_url: webhookUrl } : {});
    return data.data;
  },

  async deleteTelegramWebhook(): Promise<{ ok: boolean; description: string }> {
    const { data } = await apiClient.delete<
      ApiEnvelope<{ ok: boolean; description: string }>
    >('/admin/telegram/webhook');
    return data.data;
  },

  async pollTelegramUpdates(): Promise<TelegramPollResult> {
    const { data } = await apiClient.post<ApiEnvelope<TelegramPollResult>>('/admin/telegram/poll');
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

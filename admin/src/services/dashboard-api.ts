import { apiClient } from './api-client';
import type { ApiEnvelope, DashboardSummaryData, LiveSummaryData } from '../types/admin';
import { useAdminUiStore } from '../stores/admin-ui-store';

export const dashboardApi = {
  async getOverview(): Promise<DashboardSummaryData> {
    const { data } = await apiClient.get<ApiEnvelope<DashboardSummaryData>>('/admin/dashboard');
    const rate = data.data?.summary?.total_revenue_formatted?.exchange_rate;
    if (rate) {
      useAdminUiStore.getState().setExchangeRate(rate);
    }
    useAdminUiStore.getState().markSynced();
    return data.data;
  },

  async getLiveSummary(): Promise<LiveSummaryData> {
    const { data } = await apiClient.get<ApiEnvelope<LiveSummaryData>>('/admin/live-summary');
    useAdminUiStore.getState().markSynced();
    return data.data;
  },
};

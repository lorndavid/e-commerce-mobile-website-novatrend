import { apiClient } from './api-client';
import type { ApiEnvelope, DashboardSummaryData } from '../types/admin';
import { useAdminUiStore } from '../stores/admin-ui-store';

export const dashboardApi = {
  async getOverview(): Promise<DashboardSummaryData> {
    const { data } = await apiClient.get<ApiEnvelope<DashboardSummaryData>>('/admin/dashboard');
    const rate = data.data?.summary?.total_revenue_formatted?.exchange_rate;
    if (rate) {
      useAdminUiStore.getState().setExchangeRate(rate);
    }
    return data.data;
  },
};

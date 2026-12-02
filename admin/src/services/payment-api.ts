import { apiClient } from './api-client';
import type {
  AdminPaymentRecord,
  AdminPayWaySyncResponse,
  ApiEnvelope,
  PaginationMeta,
} from '../types/admin';

export const paymentApi = {
  async getPayments(
    params: { status?: string; payment_method?: string; page?: number } = {}
  ): Promise<{ payments: AdminPaymentRecord[]; meta: PaginationMeta }> {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await apiClient.get<ApiEnvelope<AdminPaymentRecord[], PaginationMeta>>(
      '/admin/payments',
      { params: clean }
    );
    return {
      payments: data.data,
      meta: data.meta,
    };
  },

  async verifyPayment(
    paymentId: number,
    payload: {
      status: 'paid' | 'failed' | 'refunded' | 'partially_refunded';
      provider_reference?: string;
      notes?: string;
    }
  ): Promise<AdminPaymentRecord> {
    const { data } = await apiClient.post<ApiEnvelope<AdminPaymentRecord>>(
      `/admin/payments/${paymentId}/verify`,
      payload
    );
    return data.data;
  },

  async syncPayWay(paymentId: number): Promise<AdminPayWaySyncResponse> {
    const { data } = await apiClient.post<ApiEnvelope<AdminPayWaySyncResponse>>(
      `/admin/payments/${paymentId}/sync-payway`
    );
    return data.data;
  },
};

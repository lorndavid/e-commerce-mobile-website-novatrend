import { apiClient } from './api-client';
import type {
  AdminPaymentRecord,
  AdminPayWaySyncResponse,
  ApiEnvelope,
  PaginationMeta,
  PayWayGatewayListResponse,
  PayWayTransactionDetail,
} from '../types/admin';

export const paymentApi = {
  async getPayments(
    params: { status?: string; payment_method?: string; search?: string; page?: number } = {}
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

  async getPayWayDetail(paymentId: number): Promise<{ detail: PayWayTransactionDetail; payment: AdminPaymentRecord }> {
    const { data } = await apiClient.get<
      ApiEnvelope<{ detail: PayWayTransactionDetail; payment: AdminPaymentRecord }>
    >(`/admin/payments/${paymentId}/payway-detail`);
    return data.data;
  },

  async closePayWay(paymentId: number): Promise<{ closed: boolean; message: string; payment: AdminPaymentRecord }> {
    const { data } = await apiClient.post<
      ApiEnvelope<{ closed: boolean; message: string; payment: AdminPaymentRecord }>
    >(`/admin/payments/${paymentId}/close-payway`);
    return data.data;
  },

  async refundPayWay(
    paymentId: number,
    payload: { amount: string; reason?: string }
  ): Promise<{ refund_amount: string; payment_status: string; message: string; payment: AdminPaymentRecord }> {
    const { data } = await apiClient.post<
      ApiEnvelope<{ refund_amount: string; payment_status: string; message: string; payment: AdminPaymentRecord }>
    >(`/admin/payments/${paymentId}/refund-payway`, payload);
    return data.data;
  },

  async getPayWayGatewayList(
    params: { from_date?: string; to_date?: string; status?: string; page?: number; pagination?: number } = {}
  ): Promise<PayWayGatewayListResponse> {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await apiClient.get<ApiEnvelope<PayWayGatewayListResponse>>(
      '/admin/payments/payway-transactions',
      { params: clean }
    );
    return data.data;
  },
};

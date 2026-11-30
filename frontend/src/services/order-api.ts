import { apiClient } from './api-client';
import type { ApiEnvelope, OrderRecord, OrderTrackingResponse, PaginationMeta } from '../types/api';

export const orderApi = {
  async getMyOrders(page = 1): Promise<{ orders: OrderRecord[]; meta: PaginationMeta }> {
    const { data } = await apiClient.get<ApiEnvelope<OrderRecord[], PaginationMeta>>('/orders', {
      params: { page },
    });
    return {
      orders: data.data,
      meta: data.meta,
    };
  },

  async getOrderByNumber(
    orderNumber: string,
    contact?: { email?: string; phone?: string }
  ): Promise<OrderRecord> {
    const { data } = await apiClient.get<ApiEnvelope<OrderRecord>>(`/orders/${orderNumber}`, {
      params: contact,
    });
    return data.data;
  },

  async trackOrder(orderNumber: string): Promise<OrderTrackingResponse> {
    const { data } = await apiClient.get<ApiEnvelope<OrderTrackingResponse>>(
      `/orders/${orderNumber}/tracking`
    );
    return data.data;
  },

  async uploadPaymentProof(
    orderNumber: string,
    file: File,
    providerReference?: string
  ): Promise<{ payment_id: number; order_number: string; status: string; has_proof_uploaded: boolean }> {
    const formData = new FormData();
    formData.append('proof_file', file);
    if (providerReference) {
      formData.append('provider_reference', providerReference);
    }

    const { data } = await apiClient.post<
      ApiEnvelope<{
        payment_id: number;
        order_number: string;
        status: string;
        has_proof_uploaded: boolean;
      }>
    >(`/orders/${orderNumber}/payment-proof`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return data.data;
  },
};

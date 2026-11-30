import { apiClient } from './api-client';
import type {
  AdminOrderRecord,
  ApiEnvelope,
  OrderStatusType,
  PaginationMeta,
} from '../types/admin';

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatusType, OrderStatusType[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'packed', 'cancelled'],
  processing: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'returned'],
  delivered: ['returned'],
  cancelled: [],
  returned: [],
};

export const orderApi = {
  async getOrders(
    params: {
      search?: string;
      order_status?: string;
      payment_status?: string;
      payment_method?: string;
      page?: number;
    } = {}
  ): Promise<{ orders: AdminOrderRecord[]; meta: PaginationMeta }> {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await apiClient.get<ApiEnvelope<AdminOrderRecord[], PaginationMeta>>(
      '/admin/orders',
      { params: clean }
    );
    return {
      orders: data.data,
      meta: data.meta,
    };
  },

  async getOrder(id: number): Promise<AdminOrderRecord> {
    const { data } = await apiClient.get<ApiEnvelope<AdminOrderRecord>>(`/admin/orders/${id}`);
    return data.data;
  },

  async updateOrderStatus(
    id: number,
    payload: {
      status: OrderStatusType;
      comment?: string;
      cancellation_reason?: string;
    }
  ): Promise<AdminOrderRecord> {
    const { data } = await apiClient.patch<ApiEnvelope<AdminOrderRecord>>(
      `/admin/orders/${id}/status`,
      payload
    );
    return data.data;
  },
};

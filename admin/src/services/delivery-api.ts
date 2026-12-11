import { apiClient } from './api-client';
import type {
  AdminShipmentRecord,
  ApiEnvelope,
  DeliveryProvider,
  PaginationMeta,
} from '../types/admin';

export const deliveryApi = {
  async getDeliveryProviders(): Promise<DeliveryProvider[]> {
    const { data } = await apiClient.get<ApiEnvelope<DeliveryProvider[]>>(
      '/admin/delivery-providers'
    );
    return data.data;
  },

  async createDeliveryProvider(
    payload: Omit<DeliveryProvider, 'id' | 'shipments_count'>
  ): Promise<DeliveryProvider> {
    const { data } = await apiClient.post<ApiEnvelope<DeliveryProvider>>(
      '/admin/delivery-providers',
      payload
    );
    return data.data;
  },

  async updateDeliveryProvider(
    id: number,
    payload: Partial<Omit<DeliveryProvider, 'id' | 'shipments_count'>>
  ): Promise<DeliveryProvider> {
    const { data } = await apiClient.patch<ApiEnvelope<DeliveryProvider>>(
      `/admin/delivery-providers/${id}`,
      payload
    );
    return data.data;
  },

  async deleteDeliveryProvider(id: number): Promise<void> {
    await apiClient.delete(`/admin/delivery-providers/${id}`);
  },

  async getShipments(
    params: {
      status?: string;
      delivery_provider_id?: number;
      tracking_number?: string;
      page?: number;
    } = {}
  ): Promise<{ shipments: AdminShipmentRecord[]; meta: PaginationMeta }> {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await apiClient.get<ApiEnvelope<AdminShipmentRecord[], PaginationMeta>>(
      '/admin/shipments',
      { params: clean }
    );
    return {
      shipments: data.data,
      meta: data.meta,
    };
  },

  async createShipment(payload: {
    order_id: number;
    delivery_provider_id: number;
    tracking_number?: string;
    status?: AdminShipmentRecord['status'];
    location?: string;
    notes?: string;
  }): Promise<AdminShipmentRecord> {
    const { data } = await apiClient.post<ApiEnvelope<AdminShipmentRecord>>(
      '/admin/shipments',
      payload
    );
    return data.data;
  },

  async updateShipmentStatus(
    id: number,
    payload: {
      status: AdminShipmentRecord['status'];
      tracking_number?: string;
      location?: string;
      notes?: string;
    }
  ): Promise<AdminShipmentRecord> {
    const { data } = await apiClient.patch<ApiEnvelope<AdminShipmentRecord>>(
      `/admin/shipments/${id}/status`,
      payload
    );
    return data.data;
  },
};

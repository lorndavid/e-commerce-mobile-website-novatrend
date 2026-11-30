import { apiClient } from './api-client';
import type {
  ApiEnvelope,
  InventoryBatch,
  InventoryOverviewMetrics,
  PaginationMeta,
  StockMovement,
} from '../types/admin';

export const inventoryApi = {
  async getOverview(): Promise<InventoryOverviewMetrics> {
    const { data } = await apiClient.get<ApiEnvelope<InventoryOverviewMetrics>>(
      '/admin/inventory/overview'
    );
    return data.data;
  },

  async adjustStock(payload: {
    inventory_batch_id: number;
    quantity_change: number;
    reason: string;
  }): Promise<InventoryBatch> {
    const { data } = await apiClient.post<ApiEnvelope<InventoryBatch>>(
      '/admin/inventory/adjustments',
      payload
    );
    return data.data;
  },

  async getMovements(
    params: {
      product_variant_id?: number;
      inventory_batch_id?: number;
      movement_type?: string;
      page?: number;
    } = {}
  ): Promise<{ movements: StockMovement[]; meta: PaginationMeta }> {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await apiClient.get<ApiEnvelope<StockMovement[], PaginationMeta>>(
      '/admin/inventory/movements',
      { params: clean }
    );
    return {
      movements: data.data,
      meta: data.meta,
    };
  },
};

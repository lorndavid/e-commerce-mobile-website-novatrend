import { apiClient } from './api-client';
import type { ApiEnvelope, InventoryBatch, PaginationMeta } from '../types/admin';

export interface BatchQueryFilters {
  product_variant_id?: number;
  status?: string;
  near_expiry?: boolean;
  expired?: boolean;
  expiry_days?: number;
  search?: string;
  page?: number;
  per_page?: number;
}

export const batchApi = {
  async getBatches(
    filters: BatchQueryFilters = {}
  ): Promise<{ batches: InventoryBatch[]; meta: PaginationMeta }> {
    const clean = Object.fromEntries(
      Object.entries(filters).filter(([, v]) => v !== undefined && v !== '' && v !== false)
    );
    const { data } = await apiClient.get<ApiEnvelope<InventoryBatch[], PaginationMeta>>(
      '/admin/inventory/batches',
      { params: clean }
    );
    return {
      batches: data.data,
      meta: data.meta,
    };
  },
};

import { apiClient } from './api-client';
import type {
  ApiEnvelope,
  InventoryReportData,
  ProductReportData,
  SalesReportData,
} from '../types/admin';

export const reportsApi = {
  async getSalesReport(params: { from?: string; to?: string } = {}): Promise<SalesReportData> {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await apiClient.get<ApiEnvelope<SalesReportData>>('/admin/reports/sales', {
      params: clean,
    });
    return data.data;
  },

  async getInventoryReport(): Promise<InventoryReportData> {
    const { data } = await apiClient.get<ApiEnvelope<InventoryReportData>>(
      '/admin/reports/inventory'
    );
    return data.data;
  },

  async getProductsReport(limit = 20): Promise<ProductReportData> {
    const { data } = await apiClient.get<ApiEnvelope<ProductReportData>>(
      '/admin/reports/products',
      { params: { limit } }
    );
    return data.data;
  },
};

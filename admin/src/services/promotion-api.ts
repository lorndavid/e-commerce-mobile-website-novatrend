import { apiClient } from './api-client';
import type { ApiEnvelope, Coupon, PaginationMeta } from '../types/admin';

export interface CouponPayload {
  code: string;
  name: string;
  description?: string;
  discount_type: 'fixed' | 'percentage';
  discount_value: number | string;
  max_discount_amount?: number | string | null;
  min_order_amount?: number | string;
  starts_at?: string | null;
  ends_at?: string | null;
  usage_limit?: number | null;
  per_customer_limit?: number | null;
  is_active: boolean;
}

export const promotionApi = {
  async getCoupons(page = 1): Promise<{ coupons: Coupon[]; meta: PaginationMeta }> {
    const { data } = await apiClient.get<ApiEnvelope<Coupon[], PaginationMeta>>('/admin/coupons', {
      params: { page },
    });
    return {
      coupons: data.data,
      meta: data.meta,
    };
  },

  async createCoupon(payload: CouponPayload): Promise<Coupon> {
    const { data } = await apiClient.post<ApiEnvelope<Coupon>>('/admin/coupons', payload);
    return data.data;
  },

  async updateCoupon(id: number, payload: Partial<CouponPayload>): Promise<Coupon> {
    const { data } = await apiClient.patch<ApiEnvelope<Coupon>>(`/admin/coupons/${id}`, payload);
    return data.data;
  },

  async deleteCoupon(id: number): Promise<void> {
    await apiClient.delete(`/admin/coupons/${id}`);
  },
};

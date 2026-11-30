import { apiClient } from './api-client';
import type { ApiEnvelope, WishlistData } from '../types/api';

export const wishlistApi = {
  async getWishlist(): Promise<WishlistData> {
    const { data } = await apiClient.get<ApiEnvelope<WishlistData>>('/wishlist');
    return data.data;
  },

  async addItem(product_id: number, product_variant_id?: number | null): Promise<WishlistData> {
    const { data } = await apiClient.post<ApiEnvelope<WishlistData>>('/wishlist/items', {
      product_id,
      product_variant_id,
    });
    return data.data;
  },

  async removeItem(itemId: number): Promise<WishlistData> {
    const { data } = await apiClient.delete<ApiEnvelope<WishlistData>>(`/wishlist/items/${itemId}`);
    return data.data;
  },
};

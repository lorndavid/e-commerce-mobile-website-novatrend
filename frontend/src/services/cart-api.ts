import { apiClient } from './api-client';
import type { ApiEnvelope, CartData } from '../types/api';
import { usePreferencesStore } from '../stores/preferences-store';

export const cartApi = {
  async getCart(): Promise<CartData> {
    const { data } = await apiClient.get<ApiEnvelope<CartData>>('/cart');
    return data.data;
  },

  async addItem(product_variant_id: number, quantity = 1): Promise<CartData> {
    const guest_cart_token = usePreferencesStore.getState().guestCartToken;
    const { data } = await apiClient.post<ApiEnvelope<CartData>>('/cart/items', {
      product_variant_id,
      quantity,
      guest_cart_token,
    });
    return data.data;
  },

  async updateItem(itemId: number, quantity: number): Promise<CartData> {
    const { data } = await apiClient.patch<ApiEnvelope<CartData>>(`/cart/items/${itemId}`, {
      quantity,
    });
    return data.data;
  },

  async removeItem(itemId: number): Promise<CartData> {
    const { data } = await apiClient.delete<ApiEnvelope<CartData>>(`/cart/items/${itemId}`);
    return data.data;
  },
};

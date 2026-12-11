import { apiClient } from './api-client';
import type {
  ApiEnvelope,
  CustomerAddress,
  OrderRecord,
  PaymentMethodType,
  PayWayCheckoutInstructions,
  PayWayCloseTransactionResult,
  PayWayMobileKhqrSession,
  PayWayVerificationResult,
} from '../types/api';
import { usePreferencesStore } from '../stores/preferences-store';

export interface CheckoutSubmissionPayload {
  idempotency_key: string;
  items?: {
    product_id?: number;
    product_variant_id: number;
    quantity: number;
  }[];
  customer_name: string;
  customer_email?: string;
  customer_phone?: string;
  address_id?: number;
  shipping_address?: {
    recipient_name: string;
    recipient_phone: string;
    recipient_email?: string;
    address_line_1: string;
    address_line_2?: string;
    commune?: string;
    district?: string;
    city_province: string;
    postal_code?: string;
    country?: string;
    delivery_notes?: string;
  };
  payment_method: PaymentMethodType;
  coupon_code?: string;
  display_currency?: 'USD' | 'KHR';
  customer_notes?: string;
}

export const checkoutApi = {
  async submitCheckout(payload: CheckoutSubmissionPayload): Promise<OrderRecord> {
    const guest_cart_token = usePreferencesStore.getState().guestCartToken;
    const { data } = await apiClient.post<ApiEnvelope<OrderRecord>>(
      '/checkout',
      {
        ...payload,
        guest_cart_token,
      },
      {
        headers: {
          'X-Idempotency-Key': payload.idempotency_key,
        },
      }
    );
    return data.data;
  },

  async preparePayWayCheckout(payload: {
    order_number: string;
    email?: string;
    phone?: string;
  }): Promise<PayWayCheckoutInstructions & { order_number: string }> {
    const { data } = await apiClient.post<
      ApiEnvelope<PayWayCheckoutInstructions & { order_number: string }>
    >('/payments/aba-payway/prepare', payload);
    return data.data;
  },

  async createPayWayKhqr(payload: {
    order_number: string;
    email?: string;
    phone?: string;
    lifetime?: number;
    return_deeplink_scheme?: string;
  }): Promise<PayWayMobileKhqrSession> {
    const { data } = await apiClient.post<ApiEnvelope<PayWayMobileKhqrSession>>(
      '/payments/aba-payway/mobile-khqr',
      payload
    );
    return data.data;
  },

  async verifyPayWayPayment(payload: {
    order_number: string;
    tran_id?: string;
    email?: string;
    phone?: string;
  }): Promise<PayWayVerificationResult> {
    const { data } = await apiClient.post<ApiEnvelope<PayWayVerificationResult>>(
      '/payments/aba-payway/verify',
      payload
    );
    return data.data;
  },

  async closePayWayTransaction(payload: {
    order_number: string;
    tran_id?: string;
    email?: string;
    phone?: string;
  }): Promise<PayWayCloseTransactionResult> {
    const { data } = await apiClient.post<ApiEnvelope<PayWayCloseTransactionResult>>(
      '/payments/aba-payway/close',
      payload
    );
    return data.data;
  },

  async getAddresses(): Promise<CustomerAddress[]> {
    const { data } = await apiClient.get<ApiEnvelope<CustomerAddress[]>>('/addresses');
    return data.data;
  },

  async createAddress(
    input: Omit<CustomerAddress, 'id' | 'created_at'>
  ): Promise<CustomerAddress> {
    const { data } = await apiClient.post<ApiEnvelope<CustomerAddress>>('/addresses', input);
    return data.data;
  },

  async updateAddress(
    id: number,
    input: Partial<Omit<CustomerAddress, 'id' | 'created_at'>>
  ): Promise<CustomerAddress> {
    const { data } = await apiClient.patch<ApiEnvelope<CustomerAddress>>(`/addresses/${id}`, input);
    return data.data;
  },

  async deleteAddress(id: number): Promise<void> {
    await apiClient.delete(`/addresses/${id}`);
  },
};

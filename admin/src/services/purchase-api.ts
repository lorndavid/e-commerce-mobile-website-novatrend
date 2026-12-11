import { apiClient } from './api-client';
import type { ApiEnvelope, PurchaseReceipt } from '../types/admin';

const RECEIPTS_STORAGE_KEY = 'novatrend_admin_recent_receipts';

export interface CreatePurchaseReceiptPayload {
  supplier_id: number;
  receipt_number: string;
  reference_invoice?: string;
  received_date: string;
  currency?: 'USD';
  notes?: string;
  items: {
    product_variant_id: number;
    batch_number: string;
    manufacture_date?: string;
    expiry_date: string;
    quantity: number;
    unit_cost: number | string;
  }[];
}

function getStoredReceipts(): PurchaseReceipt[] {
  try {
    const raw = localStorage.getItem(RECEIPTS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PurchaseReceipt[]) : [];
  } catch {
    return [];
  }
}

function saveReceiptToStorage(receipt: PurchaseReceipt) {
  try {
    const current = getStoredReceipts().filter((r) => r.id !== receipt.id);
    localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify([receipt, ...current]));
  } catch {
    // ignore storage errors
  }
}

export const purchaseApi = {
  getRecentReceipts(): PurchaseReceipt[] {
    return getStoredReceipts();
  },

  async getReceipts(page = 1): Promise<{ receipts: PurchaseReceipt[]; meta: { current_page: number; last_page: number; per_page: number; total: number } }> {
    const { data } = await apiClient.get<
      ApiEnvelope<PurchaseReceipt[], { current_page: number; last_page: number; per_page: number; total: number }>
    >('/admin/purchase-receipts', { params: { page, per_page: 25 } });
    return {
      receipts: data.data,
      meta: data.meta,
    };
  },

  async createDraftReceipt(payload: CreatePurchaseReceiptPayload): Promise<PurchaseReceipt> {
    const { data } = await apiClient.post<ApiEnvelope<PurchaseReceipt>>(
      '/admin/purchase-receipts',
      payload
    );
    saveReceiptToStorage(data.data);
    return data.data;
  },

  async confirmReceipt(receiptId: number): Promise<PurchaseReceipt> {
    const { data } = await apiClient.post<ApiEnvelope<PurchaseReceipt>>(
      `/admin/purchase-receipts/${receiptId}/confirm`
    );
    saveReceiptToStorage(data.data);
    return data.data;
  },
};

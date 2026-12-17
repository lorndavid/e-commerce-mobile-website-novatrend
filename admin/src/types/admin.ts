export interface ApiEnvelope<T, M = Record<string, unknown>> {
  success: boolean;
  message: string;
  data: T;
  meta: M;
  errors?: Record<string, string[]>;
}

export interface PaginationMeta {
  current_page?: number;
  per_page?: number;
  total?: number;
  last_page?: number;
  from?: number | null;
  to?: number | null;
}

export interface FormattedPricePair {
  usd: string;
  khr: string;
  formatted_usd: string;
  formatted_khr: string;
  exchange_rate: string;
}

export interface StaffUser {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  user_type: 'staff' | 'customer';
  status: 'active' | 'inactive' | 'suspended';
  preferred_language: 'en' | 'km';
  preferred_currency: 'USD' | 'KHR';
  roles: string[];
  permissions: string[];
  last_login_at?: string | null;
  created_at?: string;
}

export interface AuthResponse {
  user: StaffUser;
  access_token: string;
  token_type: string;
}

export interface Brand {
  id: number;
  name: string;
  slug: string;
  logo: string | null;
  country: string;
  description: string | null;
  official_website: string | null;
  status: 'active' | 'inactive';
  products_count?: number;
}

export interface Category {
  id: number;
  parent_id: number | null;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  sort_order: number;
  status: 'active' | 'inactive';
  children?: Category[];
  products_count?: number;
}

export interface ProductVariant {
  id: number;
  product_id: number;
  sku: string;
  barcode: string | null;
  variant_name: string;
  attributes: Record<string, string | null>;
  cost_price?: string;
  selling_price: string;
  sale_price: string | null;
  effective_price: string;
  pricing: FormattedPricePair;
  in_stock: boolean;
  available_quantity: number;
  low_stock_threshold?: number;
  is_low_stock?: boolean;
  is_active: boolean;
}

export interface ProductDetails {
  skin_types: string[];
  skin_concerns: string[];
  benefits: string[];
  ingredients: string | null;
  how_to_use: string | null;
  precautions: string | null;
  product_origin: string | null;
}

export interface ProductImage {
  id: number;
  product_variant_id: number | null;
  url: string;
  alt_text: string | null;
  is_primary: boolean;
  sort_order: number;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  sku: string | null;
  short_description: string | null;
  description: string | null;
  country_of_origin: string;
  manufacturer: string | null;
  status: 'active' | 'inactive' | 'draft';
  is_featured: boolean;
  brand?: Brand;
  category?: Category;
  details?: ProductDetails;
  variants: ProductVariant[];
  images?: ProductImage[];
  created_at?: string;
}

export interface Supplier {
  id: number;
  name: string;
  code: string;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  country: string;
  address: string | null;
  status: 'active' | 'inactive';
  notes: string | null;
  created_at?: string;
}

export interface InventoryBatch {
  id: number;
  product_variant_id: number;
  supplier_id: number | null;
  purchase_receipt_item_id: number | null;
  batch_number: string;
  manufacture_date: string | null;
  expiry_date: string;
  received_quantity: number;
  remaining_quantity: number;
  reserved_quantity: number;
  unit_cost: string;
  status: 'active' | 'depleted' | 'expired' | 'quarantined';
  variant?: {
    id: number;
    sku: string;
    variant_name: string;
    product?: {
      id: number;
      name: string;
      slug: string;
      brand?: Brand;
    };
  };
  supplier?: Supplier;
  created_at?: string;
}

export interface StockMovement {
  id: number;
  product_variant_id: number;
  inventory_batch_id: number;
  movement_type:
    | 'purchase_receive'
    | 'adjustment_in'
    | 'adjustment_out'
    | 'order_reserve'
    | 'order_release'
    | 'order_commit'
    | 'return_in';
  quantity_change: number;
  remaining_after: number;
  reserved_after: number;
  reference_type: string | null;
  reference_id: number | null;
  reason: string | null;
  performed_by: number | null;
  variant?: {
    id: number;
    sku: string;
    variant_name: string;
    product?: { id: number; name: string };
  };
  batch?: {
    id: number;
    batch_number: string;
    expiry_date: string;
  };
  performer?: {
    id: number;
    name: string;
    email: string | null;
  };
  created_at: string;
}

export interface PurchaseReceiptItem {
  id?: number;
  product_variant_id: number;
  batch_number: string;
  manufacture_date?: string | null;
  expiry_date: string;
  quantity: number;
  unit_cost: string;
  line_total?: string;
  variant?: {
    id: number;
    sku: string;
    variant_name: string;
    product?: { id: number; name: string };
  };
}

export interface PurchaseReceipt {
  id: number;
  supplier_id: number;
  receipt_number: string;
  reference_invoice: string | null;
  status: 'draft' | 'confirmed' | 'cancelled';
  total_cost: string;
  currency: string;
  received_date: string;
  notes: string | null;
  confirmed_at: string | null;
  supplier?: Supplier;
  items: PurchaseReceiptItem[];
  created_at?: string;
}

export interface InventoryOverviewMetrics {
  expiry_warning_days: number;
  active_batches_count: number;
  near_expiry_count: number;
  expired_with_stock_count: number;
  low_stock_variants_count: number;
  near_expiry_batches: InventoryBatch[];
  expired_batches: InventoryBatch[];
  low_stock_variants: {
    id: number;
    sku: string;
    product_name: string;
    variant_name: string;
    available_quantity: number;
    low_stock_threshold: number;
  }[];
}

export type OrderStatusType =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'returned';

export type PaymentStatusType =
  | 'unpaid'
  | 'pending'
  | 'paid'
  | 'failed'
  | 'refunded'
  | 'partially_refunded';

export interface AdminOrderRecord {
  id: number;
  order_number: string;
  user_id: number | null;
  is_guest: boolean;
  customer: {
    name: string;
    email: string | null;
    phone: string | null;
  };
  shipping_address: {
    label?: string;
    recipient_name: string;
    recipient_phone: string;
    recipient_email?: string | null;
    address_line_1: string;
    address_line_2?: string | null;
    commune?: string | null;
    district?: string | null;
    city_province: string;
    country?: string;
    delivery_notes?: string | null;
  };
  financials: {
    currency: string;
    display_currency: string;
    exchange_rate: string;
    subtotal: string;
    discount_total: string;
    shipping_fee: string;
    grand_total: string;
    grand_total_khr: string;
    formatted: FormattedPricePair;
  };
  coupon_code: string | null;
  delivery_provider?: {
    id: number | null;
    code: string | null;
    name: string | null;
    shipping_fee?: string;
    estimated_days?: string | null;
    tracking_url_template?: string | null;
  } | null;
  tracking_number?: string | null;
  payment_method: 'aba_payway' | 'bakong_khqr' | 'bank_transfer' | 'cod';
  order_status: OrderStatusType;
  payment_status: PaymentStatusType;
  customer_notes: string | null;
  cancellation_reason: string | null;
  placed_at: string;
  confirmed_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  items: {
    id: number;
    product_id: number | null;
    product_variant_id: number | null;
    product_name: string;
    brand_name: string | null;
    variant_name: string;
    sku: string;
    unit_price: string;
    quantity: number;
    line_total: string;
  }[];
  payments?: AdminPaymentRecord[];
  shipments?: AdminShipmentRecord[];
  status_histories?: {
    id: number;
    from_status: string | null;
    to_status: string;
    comment: string | null;
    created_at: string;
  }[];
}

export interface AdminPaymentRecord {
  id: number;
  order_id?: number;
  payment_method: 'aba_payway' | 'bakong_khqr' | 'bank_transfer' | 'cod';
  provider: string;
  amount: string;
  currency: string;
  status: PaymentStatusType;
  provider_reference: string | null;
  proof_file_path?: string | null;
  has_proof_uploaded?: boolean;
  payment_instructions?: Record<string, unknown> | null;
  paid_at: string | null;
  verified_at: string | null;
  notes?: string | null;
  order?: {
    id: number;
    order_number: string;
    customer_name: string;
    grand_total: string;
    order_status: OrderStatusType;
  };
  transactions?: {
    id: number;
    transaction_type: string;
    provider_transaction_id: string | null;
    amount: string;
    currency: string;
    status: string;
    failure_reason: string | null;
    verified_at: string | null;
    created_at: string;
  }[];
  verifier?: {
    id: number;
    name: string;
  } | null;
  created_at?: string;
}

export interface DeliveryProvider {
  id: number;
  name: string;
  code: string;
  contact_phone: string | null;
  contact_email: string | null;
  tracking_url_template: string | null;
  integration_status: 'manual' | 'api_ready' | 'active_api';
  shipping_fee?: string;
  estimated_days?: string | null;
  description?: string | null;
  is_active: boolean;
  shipments_count?: number;
}

export interface AdminShipmentRecord {
  id: number;
  order_id: number;
  delivery_provider_id: number;
  tracking_number: string | null;
  status:
    | 'pending'
    | 'assigned'
    | 'picked_up'
    | 'in_transit'
    | 'out_for_delivery'
    | 'delivered'
    | 'failed'
    | 'returned';
  shipping_fee: string;
  shipped_at: string | null;
  delivered_at: string | null;
  notes: string | null;
  order?: {
    id: number;
    order_number: string;
    customer_name: string;
    customer_phone: string | null;
    order_status: OrderStatusType;
  };
  provider?: DeliveryProvider;
  histories?: {
    id: number;
    from_status: string | null;
    to_status: string;
    location: string | null;
    notes: string | null;
    created_at: string;
  }[];
}

export interface Coupon {
  id: number;
  code: string;
  name: string;
  description: string | null;
  discount_type: 'fixed' | 'percentage';
  discount_value: string;
  max_discount_amount: string | null;
  min_order_amount: string;
  starts_at: string | null;
  ends_at: string | null;
  usage_limit: number | null;
  per_customer_limit: number | null;
  used_count: number;
  is_active: boolean;
  usages_count?: number;
}

export interface ActivityLogRecord {
  id: number;
  actor_id: number | null;
  action: string;
  subject_type: string | null;
  subject_id: number | null;
  description: string;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string;
  actor?: {
    id: number;
    name: string;
    email: string | null;
  } | null;
}

export interface AdminPayWaySyncResponse {
  verification: {
    order_number: string;
    tran_id: string;
    state: 'approved' | 'pending' | 'cancelled' | 'declined';
    payment_status: PaymentStatusType;
    apv: string | null;
    amount: string;
    currency: string;
    message: string;
  };
  payment: AdminPaymentRecord;
}

export interface DashboardSummaryData {
  summary: {
    total_revenue_usd: string;
    total_revenue_formatted: FormattedPricePair;
    total_orders: number;
    pending_orders: number;
    pending_aba_payments_count?: number;
    paid_aba_orders_count?: number;
    total_customers: number;
    active_products: number;
    low_stock_variants_count: number;
    near_expiry_batches_count: number;
  };
  recent_orders: {
    id: number;
    order_number: string;
    customer_name: string;
    grand_total: string;
    currency: string;
    payment_method?: string;
    order_status: OrderStatusType;
    payment_status: PaymentStatusType;
    placed_at: string;
  }[];
  pending_aba_payments?: {
    id: number;
    order_id: number;
    order_number: string | null;
    customer_name: string | null;
    amount: string;
    currency: string;
    status: PaymentStatusType;
    provider_reference: string | null;
    created_at: string | null;
  }[];
  recent_paid_payments?: {
    id: number;
    order_id: number;
    order_number: string | null;
    customer_name: string | null;
    payment_method: string;
    amount: string;
    currency: string;
    provider_reference: string | null;
    apv: string | null;
    paid_at: string | null;
  }[];
  recent_activity_logs: ActivityLogRecord[];
}

export interface SalesReportData {
  period: { from: string; to: string };
  totals: {
    orders_count: number;
    gross_sales_usd: string;
    discounts_usd: string;
    shipping_fees_usd: string;
    net_order_value_usd: string;
    collected_paid_revenue_usd: string;
  };
  by_payment_method: {
    payment_method: string;
    orders_count: number;
    total_usd: string;
  }[];
  daily_breakdown: {
    date: string;
    orders_count: number;
    total_usd: string;
  }[];
}

export interface InventoryReportData {
  total_active_stock_cost_valuation_usd: string;
  overview: InventoryOverviewMetrics;
}

export interface ProductReportData {
  top_selling_variants: {
    product_variant_id: number;
    product_name_snapshot: string;
    variant_name_snapshot: string;
    sku_snapshot: string;
    total_units_sold: number | string;
    total_revenue_usd: string;
  }[];
}

export interface SettingItem {
  id?: number;
  key: string;
  value: string | null;
  type: 'string' | 'decimal' | 'integer' | 'boolean' | 'json';
  group: string;
  description: string | null;
  is_public: boolean;
}

export interface BannerRecord {
  id: number;
  title: string | null;
  badge_text?: string | null;
  subtitle: string | null;
  highlight_text?: string | null;
  image_path: string;
  image_url: string;
  link_url: string | null;
  cta_label?: string | null;
  secondary_cta_label?: string | null;
  secondary_cta_url?: string | null;
  text_alignment?: 'left' | 'center' | 'image_only';
  show_text_overlay?: boolean;
  overlay_opacity?: number;
  position: string;
  sort_order: number;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
}

export interface HomeSectionConfig {
  key: string;
  label?: string;
  visible: boolean;
  title: string;
  subtitle: string;
}

export interface CmsSettingsData {
  announcement_text: string;
  announcement_text_km: string;
  closing_tag: string;
  closing_headline: string;
  home_sections?: HomeSectionConfig[];
}

export interface CmsPageRecord {
  id: number;
  slug: string;
  eyebrow: string | null;
  title: string;
  title_km: string | null;
  meta_description: string | null;
  content: string;
  content_km: string | null;
  locale: string;
  is_published: boolean;
  updated_at?: string | null;
}

export interface MediaAssetRecord {
  id: number;
  filename: string;
  disk: string;
  path: string;
  url: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  folder: string;
  alt_text: string | null;
  created_at?: string | null;
}

export interface LiveSummaryData {
  pending_orders: number;
  pending_aba_payments: number;
  low_stock_variants_count: number;
  near_expiry_batches_count: number;
  latest_order_id: number | null;
  latest_order_number: string | null;
  latest_paid_payment_id: number | null;
  latest_paid_order_number: string | null;
  latest_activity_id: number | null;
  server_time: string;
}

export interface PayWayTransactionDetail {
  tran_id: string;
  payment_status: string;
  apv: string | null;
  total_amount: string;
  original_amount?: string;
  refund_amount?: string;
  payment_amount?: string;
  payment_currency?: string;
  transaction_date?: string | null;
  transaction_operations?: {
    transaction_type?: string;
    amount?: string;
    status?: string;
    created_date?: string;
    bank_ref?: string;
  }[];
}

export interface PayWayGatewayListResponse {
  from_date: string;
  to_date: string;
  page: string;
  pagination: string;
  items: {
    transaction_id: string;
    transaction_date: string | null;
    apv: string | null;
    payment_status: string;
    state: string;
    total_amount: string;
    original_currency: string;
    payment_amount: string;
    payment_currency: string | null;
    refund_amount: string;
    payment_type: string | null;
    bank_name: string | null;
    payer_account: string | null;
  }[];
}

export interface TelegramWebhookStatus {
  ok: boolean;
  has_webhook: boolean;
  webhook_url: string;
  webhook_host: string | null;
  pending_update_count: number;
  last_error_message: string | null;
}

export interface TelegramSettingsConfig {
  enabled: boolean;
  bot_token_configured: boolean;
  bot_token_masked: string;
  personal_chat_id: string;
  group_id: string;
  channel_id: string;
  notify_on_placed: boolean;
  notify_on_paid: boolean;
  webhook_url: string;
  webhook_secret_configured: boolean;
  targets_count: number;
  webhook_status?: TelegramWebhookStatus;
}

export interface TelegramTestTargetResult {
  target: 'personal' | 'group' | 'channel' | string;
  chat_id: string;
  ok: boolean;
  message_id: number | null;
  error: string | null;
}

export interface TelegramPollResult {
  fetched: number;
  live_listener_active?: boolean;
  webhook_active?: boolean;
  processed: Array<{
    handled: boolean;
    order_number?: string;
    new_status?: string;
    already_in_status?: boolean;
    reason?: string;
  }>;
}

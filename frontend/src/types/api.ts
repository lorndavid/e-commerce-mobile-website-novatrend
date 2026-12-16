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

export interface Brand {
  id: number;
  name: string;
  slug: string;
  logo: string | null;
  country: string;
  description: string | null;
  official_website: string | null;
  status: string;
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
  status: string;
  children?: Category[];
  products_count?: number;
}

export interface Banner {
  id: number;
  title: string | null;
  badge_text?: string | null;
  subtitle: string | null;
  highlight_text?: string | null;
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
  is_active?: boolean;
  starts_at?: string | null;
  ends_at?: string | null;
}

export interface HomeSectionConfig {
  key: string;
  label?: string;
  visible: boolean;
  title: string;
  subtitle: string;
}

export interface StorefrontCmsCopy {
  announcement_text: string;
  announcement_text_km: string;
  closing_tag: string;
  closing_headline: string;
  home_sections?: HomeSectionConfig[];
}

export interface CmsPageData {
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

export interface ProductDetailsInfo {
  skin_types: string[];
  skin_concerns: string[];
  benefits: string[];
  ingredients: string | null;
  how_to_use: string | null;
  precautions: string | null;
  product_origin: string | null;
}

export interface ProductVariant {
  id: number;
  product_id: number;
  sku: string;
  barcode: string | null;
  variant_name: string;
  attributes: Record<string, string | null>;
  selling_price: string;
  sale_price: string | null;
  effective_price: string;
  pricing: FormattedPricePair;
  in_stock: boolean;
  available_quantity: number;
  is_active: boolean;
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
  status: string;
  is_featured: boolean;
  brand?: Brand;
  category?: Category;
  details?: ProductDetailsInfo;
  variants: ProductVariant[];
  images?: ProductImage[];
  created_at?: string;
}

export interface DeliveryProviderOption {
  id: number;
  name: string;
  code: string;
  contact_phone?: string | null;
  shipping_fee: string;
  estimated_days: string;
  description?: string | null;
  tracking_url_template?: string | null;
}

export interface HomePageData {
  banners: Banner[];
  featured_brands: Brand[];
  categories: Category[];
  featured_products: Product[];
  new_arrivals: Product[];
  delivery_providers?: DeliveryProviderOption[];
  currency_info: {
    default_currency: 'USD';
    display_currencies: ('USD' | 'KHR')[];
    usd_to_khr_rate: string;
  };
  cms?: StorefrontCmsCopy;
}

export interface UserProfile {
  id: number;
  name: string;
  email: string | null;
  avatar_url?: string | null;
  auth_provider?: 'local' | 'google' | 'both' | string;
  has_google_linked?: boolean;
  phone: string | null;
  user_type: 'customer' | 'staff';
  status: string;
  preferred_language: 'en' | 'km';
  preferred_currency: 'USD' | 'KHR';
  roles?: string[];
  permissions?: string[];
  last_login_at?: string | null;
  created_at?: string;
}

export interface AuthPayload {
  user: UserProfile;
  access_token: string;
  token_type: string;
  is_new_user?: boolean;
}

export interface GoogleAuthConfig {
  enabled: boolean;
  client_id: string | null;
  android_client_id: string | null;
  redirect_enabled: boolean;
  gmail_only: boolean;
}

export interface CustomerAddress {
  id: number;
  label: string;
  recipient_name: string;
  recipient_phone: string;
  recipient_email: string | null;
  address_line_1: string;
  address_line_2: string | null;
  commune: string | null;
  district: string | null;
  city_province: string;
  postal_code: string | null;
  country: string;
  delivery_notes: string | null;
  is_default: boolean;
  created_at?: string;
}

export interface CartItem {
  id: number;
  product_variant_id: number;
  quantity: number;
  unit_price: string;
  line_total: string;
  line_pricing: FormattedPricePair;
  available_quantity: number;
  has_sufficient_stock: boolean;
  variant: {
    id: number;
    sku: string;
    variant_name: string;
    attributes: Record<string, string | null>;
    product: {
      id: number;
      name: string;
      slug: string;
      brand_name: string | null;
      image_url?: string | null;
    } | null;
  } | null;
}

export interface CartData {
  id: number;
  user_id: number | null;
  guest_token: string | null;
  items_count: number;
  items: CartItem[];
  subtotal: string;
  pricing: FormattedPricePair;
}

export interface WishlistItem {
  id: number;
  product_id: number;
  product_variant_id: number | null;
  product: Product | null;
  variant: ProductVariant | null;
  created_at?: string;
}

export interface WishlistData {
  id: number;
  items: WishlistItem[];
}

export type PaymentMethodType = 'aba_payway' | 'bakong_khqr' | 'bank_transfer' | 'cod';

export interface OrderItemSnapshot {
  id: number;
  product_id: number | null;
  product_variant_id: number | null;
  product_slug?: string | null;
  product_name: string;
  brand_name: string | null;
  variant_name: string;
  sku: string;
  attributes: Record<string, string | null>;
  unit_price: string;
  quantity: number;
  line_total: string;
  image_url?: string | null;
}

export interface OrderPaymentRecord {
  id: number;
  payment_method: PaymentMethodType;
  provider: string;
  amount: string;
  currency: string;
  status: string;
  provider_reference: string | null;
  has_proof_uploaded: boolean;
  payment_instructions: Record<string, unknown> | null;
  paid_at: string | null;
  verified_at: string | null;
}

export interface PayWayCheckoutInstructions {
  provider: string;
  checkout_mode?: 'hosted_plugin';
  purchase_url: string;
  tran_id: string;
  form_fields: Record<string, string>;
  instructions?: string;
}

export type PayWayVerificationState = 'approved' | 'pending' | 'cancelled' | 'declined' | 'error';

export interface PayWayVerificationResult {
  order_number: string;
  tran_id: string;
  state: PayWayVerificationState;
  payment_status: string;
  apv: string | null;
  amount: string;
  currency: string;
  message: string;
}

export interface OrderShipmentRecord {
  id: number;
  tracking_number: string | null;
  status: string;
  provider: {
    id: number;
    name: string;
    tracking_url: string | null;
  } | null;
  shipped_at: string | null;
  delivered_at: string | null;
}

export interface OrderRecord {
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
    postal_code?: string | null;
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
  payment_method: PaymentMethodType;
  order_status: string;
  payment_status: string;
  customer_notes: string | null;
  cancellation_reason: string | null;
  placed_at: string;
  confirmed_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  items: OrderItemSnapshot[];
  payments: OrderPaymentRecord[];
  shipments?: OrderShipmentRecord[];
}

export interface OrderTrackingResponse {
  order_number: string;
  order_status: string;
  payment_status: string;
  payment_method?: PaymentMethodType;
  delivery_provider?: {
    id: number | null;
    code: string | null;
    name: string | null;
    shipping_fee?: string;
    estimated_days?: string | null;
    tracking_url_template?: string | null;
  } | null;
  tracking_number?: string | null;
  financials?: {
    currency: string;
    subtotal: string;
    discount_total: string;
    shipping_fee: string;
    grand_total: string;
    formatted?: FormattedPricePair;
  };
  items?: OrderItemSnapshot[];
  placed_at: string | null;
  confirmed_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  order_timeline: {
    from_status: string | null;
    to_status: string;
    comment: string | null;
    timestamp: string | null;
  }[];
  shipments: {
    id: number;
    tracking_number: string | null;
    status: string;
    provider_name: string | null;
    tracking_url: string | null;
    shipped_at: string | null;
    delivered_at: string | null;
    histories: {
      from_status: string | null;
      to_status: string;
      location: string | null;
      notes: string | null;
      timestamp: string | null;
    }[];
  }[];
}

export interface CatalogPulse {
  catalog_version: string;
  active_products_count: number;
  usd_to_khr_rate: string;
  server_time: string;
}

export interface AbaExchangeRateInfo {
  source: string;
  usd_to_khr_rate: string;
  buy_rate?: string | null;
  sell_rate?: string | null;
  fetched_at: string;
}

export interface PayWayTransactionDetail {
  tran_id: string;
  payment_status_code?: number;
  payment_status: string;
  total_amount: string;
  original_amount?: string;
  refund_amount?: string;
  discount_amount?: string;
  payment_amount?: string;
  payment_currency?: string;
  apv?: string | null;
  transaction_date?: string | null;
  transaction_operations?: Array<{
    transaction_type?: string;
    status?: string;
    amount?: string;
    bank_ref?: string;
    created_date?: string;
  }>;
}

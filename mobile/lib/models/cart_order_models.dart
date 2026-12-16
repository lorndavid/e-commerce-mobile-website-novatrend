import 'dart:convert';
import 'dart:typed_data';
import 'catalog_models.dart';

int _asInt(dynamic v, [int fallback = 0]) {
  if (v is int) return v;
  if (v is num) return v.toInt();
  return int.tryParse(v?.toString() ?? '') ?? fallback;
}

bool _asBool(dynamic v, [bool fallback = false]) {
  if (v is bool) return v;
  if (v is num) return v != 0;
  return fallback;
}

class CartItemProductSummary {
  const CartItemProductSummary({
    required this.id,
    required this.name,
    required this.slug,
    this.brandName,
    this.imageUrl,
  });

  final int id;
  final String name;
  final String slug;
  final String? brandName;
  final String? imageUrl;

  factory CartItemProductSummary.fromJson(Map<String, dynamic> json) {
    return CartItemProductSummary(
      id: _asInt(json['id']),
      name: json['name']?.toString() ?? '',
      slug: json['slug']?.toString() ?? '',
      brandName: json['brand_name']?.toString(),
      imageUrl: json['image_url']?.toString() ??
          json['primary_image_url']?.toString() ??
          json['image']?.toString(),
    );
  }
}

class CartItemVariantSummary {
  const CartItemVariantSummary({
    required this.id,
    required this.sku,
    required this.variantName,
    this.product,
  });

  final int id;
  final String sku;
  final String variantName;
  final CartItemProductSummary? product;

  factory CartItemVariantSummary.fromJson(Map<String, dynamic> json) {
    return CartItemVariantSummary(
      id: _asInt(json['id']),
      sku: json['sku']?.toString() ?? '',
      variantName: json['variant_name']?.toString() ?? '',
      product: json['product'] is Map<String, dynamic>
          ? CartItemProductSummary.fromJson(json['product'] as Map<String, dynamic>)
          : null,
    );
  }
}

class CartItem {
  const CartItem({
    required this.id,
    required this.productVariantId,
    required this.quantity,
    required this.unitPrice,
    required this.lineTotal,
    this.linePricing,
    required this.availableQuantity,
    required this.hasSufficientStock,
    this.variant,
  });

  final int id;
  final int productVariantId;
  final int quantity;
  final String unitPrice;
  final String lineTotal;
  final FormattedPricePair? linePricing;
  final int availableQuantity;
  final bool hasSufficientStock;
  final CartItemVariantSummary? variant;

  factory CartItem.fromJson(Map<String, dynamic> json) {
    return CartItem(
      id: _asInt(json['id']),
      productVariantId: _asInt(json['product_variant_id']),
      quantity: _asInt(json['quantity'], 1),
      unitPrice: json['unit_price']?.toString() ?? '0.00',
      lineTotal: json['line_total']?.toString() ?? '0.00',
      linePricing: json['line_pricing'] is Map<String, dynamic>
          ? FormattedPricePair.fromJson(json['line_pricing'] as Map<String, dynamic>)
          : null,
      availableQuantity: _asInt(json['available_quantity']),
      hasSufficientStock: _asBool(json['has_sufficient_stock'], true),
      variant: json['variant'] is Map<String, dynamic>
          ? CartItemVariantSummary.fromJson(json['variant'] as Map<String, dynamic>)
          : null,
    );
  }
}

class CartData {
  const CartData({
    this.id = 0,
    this.userId,
    this.guestToken,
    this.itemsCount = 0,
    this.items = const [],
    this.subtotal = '0.00',
    this.pricing,
  });

  final int id;
  final int? userId;
  final String? guestToken;
  final int itemsCount;
  final List<CartItem> items;
  final String subtotal;
  final FormattedPricePair? pricing;

  factory CartData.fromJson(Map<String, dynamic> json) {
    return CartData(
      id: _asInt(json['id']),
      userId: json['user_id'] != null ? _asInt(json['user_id']) : null,
      guestToken: json['guest_token']?.toString(),
      itemsCount: _asInt(json['items_count']),
      items: json['items'] is List
          ? (json['items'] as List)
              .whereType<Map<String, dynamic>>()
              .map(CartItem.fromJson)
              .toList()
          : const [],
      subtotal: json['subtotal']?.toString() ?? '0.00',
      pricing: json['pricing'] is Map<String, dynamic>
          ? FormattedPricePair.fromJson(json['pricing'] as Map<String, dynamic>)
          : null,
    );
  }
}

class WishlistItem {
  const WishlistItem({
    required this.id,
    required this.productId,
    this.productVariantId,
    this.product,
  });

  final int id;
  final int productId;
  final int? productVariantId;
  final Product? product;

  factory WishlistItem.fromJson(Map<String, dynamic> json) {
    return WishlistItem(
      id: _asInt(json['id']),
      productId: _asInt(json['product_id']),
      productVariantId:
          json['product_variant_id'] != null ? _asInt(json['product_variant_id']) : null,
      product: json['product'] is Map<String, dynamic>
          ? Product.fromJson(json['product'] as Map<String, dynamic>)
          : null,
    );
  }
}

class CustomerAddress {
  const CustomerAddress({
    required this.id,
    required this.label,
    required this.recipientName,
    required this.recipientPhone,
    this.recipientEmail,
    required this.addressLine1,
    this.addressLine2,
    this.commune,
    this.district,
    required this.cityProvince,
    this.postalCode,
    this.country = 'Cambodia',
    this.deliveryNotes,
    this.isDefault = false,
  });

  final int id;
  final String label;
  final String recipientName;
  final String recipientPhone;
  final String? recipientEmail;
  final String addressLine1;
  final String? addressLine2;
  final String? commune;
  final String? district;
  final String cityProvince;
  final String? postalCode;
  final String country;
  final String? deliveryNotes;
  final bool isDefault;

  factory CustomerAddress.fromJson(Map<String, dynamic> json) {
    return CustomerAddress(
      id: _asInt(json['id']),
      label: json['label']?.toString() ?? 'Home',
      recipientName: json['recipient_name']?.toString() ?? '',
      recipientPhone: json['recipient_phone']?.toString() ?? '',
      recipientEmail: json['recipient_email']?.toString(),
      addressLine1: json['address_line_1']?.toString() ?? '',
      addressLine2: json['address_line_2']?.toString(),
      commune: json['commune']?.toString(),
      district: json['district']?.toString(),
      cityProvince: json['city_province']?.toString() ?? 'Phnom Penh',
      postalCode: json['postal_code']?.toString(),
      country: json['country']?.toString() ?? 'Cambodia',
      deliveryNotes: json['delivery_notes']?.toString(),
      isDefault: _asBool(json['is_default']),
    );
  }
}

class PayWayMobileKhqrSession {
  const PayWayMobileKhqrSession({
    required this.provider,
    required this.checkoutMode,
    required this.paymentOption,
    required this.orderNumber,
    required this.tranId,
    this.traceId,
    required this.merchantName,
    required this.amount,
    required this.currency,
    this.qrImage,
    this.qrString,
    this.abapayDeeplink,
    this.checkoutQrUrl,
    this.appStore,
    this.playStore,
    this.lifetimeMinutes = 15,
    this.expiresAt,
  });

  final String provider;
  final String checkoutMode;
  final String paymentOption;
  final String orderNumber;
  final String tranId;
  final String? traceId;
  final String merchantName;
  final String amount;
  final String currency;
  final String? qrImage;
  final String? qrString;
  final String? abapayDeeplink;
  final String? checkoutQrUrl;
  final String? appStore;
  final String? playStore;
  final int lifetimeMinutes;
  final String? expiresAt;

  DateTime? get expiresAtDateTime {
    final raw = expiresAt?.trim();
    if (raw == null || raw.isEmpty) return null;
    return DateTime.tryParse(raw)?.toUtc();
  }

  bool get hasDeeplink =>
      abapayDeeplink != null && abapayDeeplink!.trim().isNotEmpty;

  bool get hasQrString => qrString != null && qrString!.trim().isNotEmpty;

  bool get hasCheckoutQrUrl =>
      checkoutQrUrl != null && checkoutQrUrl!.trim().isNotEmpty;

  Uint8List? decodeQrImageBytes() {
    final raw = qrImage?.trim();
    if (raw == null || raw.isEmpty) return null;
    final commaIdx = raw.indexOf(',');
    final payload = (raw.startsWith('data:') && commaIdx != -1)
        ? raw.substring(commaIdx + 1)
        : raw;
    try {
      final cleaned = payload.replaceAll(RegExp(r'\s+'), '');
      if (cleaned.isEmpty) return null;
      return base64Decode(cleaned);
    } on FormatException {
      return null;
    }
  }

  static String? _nonEmpty(dynamic value) {
    final s = value?.toString().trim();
    return (s == null || s.isEmpty) ? null : s;
  }

  factory PayWayMobileKhqrSession.fromJson(Map<String, dynamic> json) {
    return PayWayMobileKhqrSession(
      provider: json['provider']?.toString() ?? 'ABA PayWay',
      checkoutMode: json['checkout_mode']?.toString() ?? 'mobile_khqr_deeplink',
      paymentOption:
          json['payment_option']?.toString() ?? 'abapay_khqr_deeplink',
      orderNumber: json['order_number']?.toString() ?? '',
      tranId: json['tran_id']?.toString() ?? '',
      traceId: _nonEmpty(json['trace_id']),
      merchantName: _nonEmpty(json['merchant_name']) ?? 'NovaTrend Skin',
      amount: json['amount']?.toString() ?? '0.00',
      currency: (json['currency']?.toString() ?? 'USD').toUpperCase(),
      qrImage: _nonEmpty(json['qr_image']) ?? _nonEmpty(json['qrImage']),
      qrString: _nonEmpty(json['qr_string']) ?? _nonEmpty(json['qrString']),
      abapayDeeplink: _nonEmpty(json['abapay_deeplink']),
      checkoutQrUrl: _nonEmpty(json['checkout_qr_url']),
      appStore: _nonEmpty(json['app_store']),
      playStore: _nonEmpty(json['play_store']),
      lifetimeMinutes: _asInt(json['lifetime_minutes'], 15),
      expiresAt: _nonEmpty(json['expires_at']),
    );
  }
}

class PayWayVerificationResult {
  const PayWayVerificationResult({
    required this.orderNumber,
    required this.tranId,
    required this.state,
    required this.paymentStatus,
    this.apv,
    required this.amount,
    this.originalAmount,
    this.refundAmount,
    this.discountAmount,
    this.paymentAmount,
    this.transactionDate,
    required this.currency,
    required this.message,
  });

  final String orderNumber;
  final String tranId;
  final String state;
  final String paymentStatus;
  final String? apv;
  final String amount;
  final String? originalAmount;
  final String? refundAmount;
  final String? discountAmount;
  final String? paymentAmount;
  final String? transactionDate;
  final String currency;
  final String message;

  bool get isApproved => state == 'approved' || paymentStatus == 'paid';
  bool get isRefunded =>
      state == 'refunded' ||
      paymentStatus == 'refunded' ||
      paymentStatus == 'partially_refunded';

  static String? _optStr(dynamic v) {
    final s = v?.toString().trim();
    return (s == null || s.isEmpty) ? null : s;
  }

  factory PayWayVerificationResult.fromJson(Map<String, dynamic> json) {
    return PayWayVerificationResult(
      orderNumber: json['order_number']?.toString() ?? '',
      tranId: json['tran_id']?.toString() ?? '',
      state: json['state']?.toString() ?? 'pending',
      paymentStatus: json['payment_status']?.toString() ?? 'pending',
      apv: _optStr(json['apv']),
      amount: json['amount']?.toString() ?? '0.00',
      originalAmount: _optStr(json['original_amount']),
      refundAmount: _optStr(json['refund_amount']),
      discountAmount: _optStr(json['discount_amount']),
      paymentAmount: _optStr(json['payment_amount']),
      transactionDate: _optStr(json['transaction_date']),
      currency: json['currency']?.toString() ?? 'USD',
      message: json['message']?.toString() ?? '',
    );
  }
}

class PayWayTransactionDetail {
  const PayWayTransactionDetail({
    required this.orderNumber,
    required this.tranId,
    required this.state,
    required this.paymentStatus,
    this.paymentStatusCode,
    this.apv,
    this.originalAmount,
    this.originalCurrency,
    this.totalAmount,
    this.discountAmount,
    this.refundAmount,
    this.paymentAmount,
    this.paymentCurrency,
    this.paymentType,
    this.payerAccount,
    this.bankName,
    this.bankRef,
    this.cardSource,
    this.transactionDate,
    this.localPaymentStatus,
    this.localAmount,
    this.localCurrency,
    this.rateLimitNote,
    this.transactionOperations = const [],
  });

  final String orderNumber;
  final String tranId;
  final String state;
  final String paymentStatus;
  final String? paymentStatusCode;
  final String? apv;
  final String? originalAmount;
  final String? originalCurrency;
  final String? totalAmount;
  final String? discountAmount;
  final String? refundAmount;
  final String? paymentAmount;
  final String? paymentCurrency;
  final String? paymentType;
  final String? payerAccount;
  final String? bankName;
  final String? bankRef;
  final String? cardSource;
  final String? transactionDate;
  final String? localPaymentStatus;
  final String? localAmount;
  final String? localCurrency;
  final String? rateLimitNote;
  final List<Map<String, dynamic>> transactionOperations;

  static String? _opt(dynamic v) {
    final s = v?.toString().trim();
    return (s == null || s.isEmpty) ? null : s;
  }

  factory PayWayTransactionDetail.fromJson(Map<String, dynamic> json) {
    final rawOps = json['transaction_operations'];
    final ops = rawOps is List
        ? rawOps
            .whereType<Map>()
            .map((m) => m.map((k, v) => MapEntry(k.toString(), v)))
            .toList()
        : const <Map<String, dynamic>>[];

    return PayWayTransactionDetail(
      orderNumber: json['order_number']?.toString() ?? '',
      tranId: json['tran_id']?.toString() ?? '',
      state: json['state']?.toString() ?? 'pending',
      paymentStatus: json['payment_status']?.toString() ?? 'PENDING',
      paymentStatusCode: _opt(json['payment_status_code']),
      apv: _opt(json['apv']),
      originalAmount: _opt(json['original_amount']),
      originalCurrency: _opt(json['original_currency']),
      totalAmount: _opt(json['total_amount']),
      discountAmount: _opt(json['discount_amount']),
      refundAmount: _opt(json['refund_amount']),
      paymentAmount: _opt(json['payment_amount']),
      paymentCurrency: _opt(json['payment_currency']),
      paymentType: _opt(json['payment_type']),
      payerAccount: _opt(json['payer_account']),
      bankName: _opt(json['bank_name']),
      bankRef: _opt(json['bank_ref']),
      cardSource: _opt(json['card_source']),
      transactionDate: _opt(json['transaction_date']),
      localPaymentStatus: _opt(json['local_payment_status']),
      localAmount: _opt(json['local_amount']),
      localCurrency: _opt(json['local_currency']),
      rateLimitNote: _opt(json['rate_limit_note']),
      transactionOperations: ops,
    );
  }
}

class PayWayCloseResult {
  const PayWayCloseResult({
    required this.orderNumber,
    required this.tranId,
    required this.closed,
    this.alreadyMissing = false,
    required this.state,
    required this.paymentStatus,
    required this.message,
  });

  final String orderNumber;
  final String tranId;
  final bool closed;
  final bool alreadyMissing;
  final String state;
  final String paymentStatus;
  final String message;

  factory PayWayCloseResult.fromJson(Map<String, dynamic> json) {
    return PayWayCloseResult(
      orderNumber: json['order_number']?.toString() ?? '',
      tranId: json['tran_id']?.toString() ?? '',
      closed: _asBool(json['closed'], true),
      alreadyMissing: _asBool(json['already_missing']),
      state: json['state']?.toString() ?? 'cancelled',
      paymentStatus: json['payment_status']?.toString() ?? 'failed',
      message: json['message']?.toString() ?? 'Transaction closed.',
    );
  }
}

class PayWayRefundResult {
  const PayWayRefundResult({
    required this.orderNumber,
    required this.tranId,
    required this.refundAmount,
    required this.totalRefunded,
    required this.grandTotal,
    required this.currency,
    required this.paymentStatus,
    required this.transactionStatus,
    required this.message,
  });

  final String orderNumber;
  final String tranId;
  final String refundAmount;
  final String totalRefunded;
  final String grandTotal;
  final String currency;
  final String paymentStatus;
  final String transactionStatus;
  final String message;

  factory PayWayRefundResult.fromJson(Map<String, dynamic> json) {
    return PayWayRefundResult(
      orderNumber: json['order_number']?.toString() ?? '',
      tranId: json['tran_id']?.toString() ?? '',
      refundAmount: json['refund_amount']?.toString() ?? '0.00',
      totalRefunded: json['total_refunded']?.toString() ?? '0.00',
      grandTotal: json['grand_total']?.toString() ?? '0.00',
      currency: json['currency']?.toString() ?? 'USD',
      paymentStatus: json['payment_status']?.toString() ?? 'refunded',
      transactionStatus: json['transaction_status']?.toString() ?? 'REFUNDED',
      message: json['message']?.toString() ?? 'Refund processed.',
    );
  }
}

class PayWayGatewayListItem {
  const PayWayGatewayListItem({
    required this.transactionId,
    this.transactionDate,
    this.apv,
    required this.paymentStatus,
    required this.state,
    required this.totalAmount,
    required this.originalCurrency,
    required this.paymentAmount,
    this.paymentCurrency,
    required this.refundAmount,
    this.paymentType,
    this.bankName,
    this.payerAccount,
    this.email,
    this.phone,
  });

  final String transactionId;
  final String? transactionDate;
  final String? apv;
  final String paymentStatus;
  final String state;
  final String totalAmount;
  final String originalCurrency;
  final String paymentAmount;
  final String? paymentCurrency;
  final String refundAmount;
  final String? paymentType;
  final String? bankName;
  final String? payerAccount;
  final String? email;
  final String? phone;

  static String? _opt(dynamic v) {
    final s = v?.toString().trim();
    return (s == null || s.isEmpty) ? null : s;
  }

  factory PayWayGatewayListItem.fromJson(Map<String, dynamic> json) {
    return PayWayGatewayListItem(
      transactionId: json['transaction_id']?.toString() ?? '',
      transactionDate: _opt(json['transaction_date']),
      apv: _opt(json['apv']),
      paymentStatus: json['payment_status']?.toString() ?? 'PENDING',
      state: json['state']?.toString() ?? 'pending',
      totalAmount: json['total_amount']?.toString() ?? '0.00',
      originalCurrency: json['original_currency']?.toString() ?? 'USD',
      paymentAmount: json['payment_amount']?.toString() ?? '0.00',
      paymentCurrency: _opt(json['payment_currency']),
      refundAmount: json['refund_amount']?.toString() ?? '0.00',
      paymentType: _opt(json['payment_type']),
      bankName: _opt(json['bank_name']),
      payerAccount: _opt(json['payer_account']),
      email: _opt(json['email']),
      phone: _opt(json['phone']),
    );
  }
}

class PayWayGatewayListResponse {
  const PayWayGatewayListResponse({
    required this.fromDate,
    required this.toDate,
    required this.page,
    required this.pagination,
    this.items = const [],
  });

  final String fromDate;
  final String toDate;
  final String page;
  final String pagination;
  final List<PayWayGatewayListItem> items;

  factory PayWayGatewayListResponse.fromJson(Map<String, dynamic> json) {
    final raw = json['items'];
    return PayWayGatewayListResponse(
      fromDate: json['from_date']?.toString() ?? '',
      toDate: json['to_date']?.toString() ?? '',
      page: json['page']?.toString() ?? '1',
      pagination: json['pagination']?.toString() ?? '40',
      items: raw is List
          ? raw
              .whereType<Map<String, dynamic>>()
              .map(PayWayGatewayListItem.fromJson)
              .toList()
          : const [],
    );
  }
}

class AbaExchangeRateInfo {
  const AbaExchangeRateInfo({
    required this.source,
    required this.usdToKhrRate,
    this.buyRate,
    this.sellRate,
    this.fetchedAt,
  });

  final String source;
  final double usdToKhrRate;
  final double? buyRate;
  final double? sellRate;
  final String? fetchedAt;

  bool get isLiveAba => source == 'aba_payway';

  factory AbaExchangeRateInfo.fromJson(Map<String, dynamic> json) {
    return AbaExchangeRateInfo(
      source: json['source']?.toString() ?? 'fallback_configured',
      usdToKhrRate:
          double.tryParse(json['usd_to_khr_rate']?.toString() ?? '') ?? 4100.0,
      buyRate: double.tryParse(json['buy_rate']?.toString() ?? ''),
      sellRate: double.tryParse(json['sell_rate']?.toString() ?? ''),
      fetchedAt: json['fetched_at']?.toString(),
    );
  }
}

class OrderItemSnapshot {
  const OrderItemSnapshot({
    required this.id,
    this.productId,
    this.productVariantId,
    this.productSlug,
    required this.productName,
    this.brandName,
    required this.variantName,
    required this.sku,
    required this.unitPrice,
    required this.quantity,
    required this.lineTotal,
    this.imageUrl,
  });

  final int id;
  final int? productId;
  final int? productVariantId;
  final String? productSlug;
  final String productName;
  final String? brandName;
  final String variantName;
  final String sku;
  final String unitPrice;
  final int quantity;
  final String lineTotal;
  final String? imageUrl;

  factory OrderItemSnapshot.fromJson(Map<String, dynamic> json) {
    final slugRaw = json['product_slug']?.toString().trim();
    final imgRaw = json['image_url']?.toString().trim();
    return OrderItemSnapshot(
      id: _asInt(json['id']),
      productId: json['product_id'] != null ? _asInt(json['product_id']) : null,
      productVariantId: json['product_variant_id'] != null
          ? _asInt(json['product_variant_id'])
          : null,
      productSlug: (slugRaw != null && slugRaw.isNotEmpty) ? slugRaw : null,
      productName: json['product_name']?.toString() ?? '',
      brandName: json['brand_name']?.toString(),
      variantName: json['variant_name']?.toString() ?? '',
      sku: json['sku']?.toString() ?? '',
      unitPrice: json['unit_price']?.toString() ?? '0.00',
      quantity: _asInt(json['quantity'], 1),
      lineTotal: json['line_total']?.toString() ?? '0.00',
      imageUrl: (imgRaw != null && imgRaw.isNotEmpty) ? imgRaw : null,
    );
  }
}

class OrderPaymentRecord {
  const OrderPaymentRecord({
    required this.id,
    required this.paymentMethod,
    required this.provider,
    required this.amount,
    required this.currency,
    required this.status,
    this.providerReference,
    this.paymentInstructions,
    this.paidAt,
  });

  final int id;
  final String paymentMethod;
  final String provider;
  final String amount;
  final String currency;
  final String status;
  final String? providerReference;
  final Map<String, dynamic>? paymentInstructions;
  final String? paidAt;

  String? get apv => paymentInstructions?['apv']?.toString();

  factory OrderPaymentRecord.fromJson(Map<String, dynamic> json) {
    return OrderPaymentRecord(
      id: _asInt(json['id']),
      paymentMethod: json['payment_method']?.toString() ?? '',
      provider: json['provider']?.toString() ?? '',
      amount: json['amount']?.toString() ?? '0.00',
      currency: json['currency']?.toString() ?? 'USD',
      status: json['status']?.toString() ?? 'unpaid',
      providerReference: json['provider_reference']?.toString(),
      paymentInstructions: json['payment_instructions'] is Map<String, dynamic>
          ? json['payment_instructions'] as Map<String, dynamic>
          : null,
      paidAt: json['paid_at']?.toString(),
    );
  }
}

class OrderRecord {
  const OrderRecord({
    required this.id,
    required this.orderNumber,
    this.userId,
    this.isGuest = false,
    required this.customerName,
    this.customerEmail,
    this.customerPhone,
    this.cityProvince = '',
    this.addressLine1 = '',
    required this.subtotal,
    this.discountTotal = '0.00',
    this.shippingFee = '0.00',
    required this.grandTotal,
    this.currency = 'USD',
    this.paymentMethod = 'aba_payway',
    required this.orderStatus,
    required this.paymentStatus,
    this.deliveryProviderCode,
    this.deliveryProviderName,
    this.trackingNumber,
    this.placedAt,
    this.items = const [],
    this.payments = const [],
  });

  final int id;
  final String orderNumber;
  final int? userId;
  final bool isGuest;
  final String customerName;
  final String? customerEmail;
  final String? customerPhone;
  final String cityProvince;
  final String addressLine1;
  final String subtotal;
  final String discountTotal;
  final String shippingFee;
  final String grandTotal;
  final String currency;
  final String paymentMethod;
  final String orderStatus;
  final String paymentStatus;
  final String? deliveryProviderCode;
  final String? deliveryProviderName;
  final String? trackingNumber;
  final String? placedAt;
  final List<OrderItemSnapshot> items;
  final List<OrderPaymentRecord> payments;

  factory OrderRecord.fromJson(Map<String, dynamic> json) {
    final customer = json['customer'] is Map<String, dynamic>
        ? json['customer'] as Map<String, dynamic>
        : const <String, dynamic>{};
    final address = json['shipping_address'] is Map<String, dynamic>
        ? json['shipping_address'] as Map<String, dynamic>
        : const <String, dynamic>{};
    final financials = json['financials'] is Map<String, dynamic>
        ? json['financials'] as Map<String, dynamic>
        : const <String, dynamic>{};
    final dp = json['delivery_provider'] is Map<String, dynamic>
        ? json['delivery_provider'] as Map<String, dynamic>
        : null;
    final firstShipment = (json['shipments'] is List &&
            (json['shipments'] as List).isNotEmpty &&
            (json['shipments'] as List).first is Map<String, dynamic>)
        ? (json['shipments'] as List).first as Map<String, dynamic>
        : null;
    final shipmentProvider = firstShipment?['provider'] is Map<String, dynamic>
        ? firstShipment!['provider'] as Map<String, dynamic>
        : null;

    return OrderRecord(
      id: _asInt(json['id']),
      orderNumber: json['order_number']?.toString() ?? '',
      userId: json['user_id'] != null ? _asInt(json['user_id']) : null,
      isGuest: _asBool(json['is_guest']),
      customerName:
          customer['name']?.toString() ?? json['customer_name']?.toString() ?? '',
      customerEmail: customer['email']?.toString() ?? json['customer_email']?.toString(),
      customerPhone: customer['phone']?.toString() ?? json['customer_phone']?.toString(),
      cityProvince: address['city_province']?.toString() ?? '',
      addressLine1: address['address_line_1']?.toString() ?? '',
      subtotal: financials['subtotal']?.toString() ?? '0.00',
      discountTotal: financials['discount_total']?.toString() ?? '0.00',
      shippingFee: financials['shipping_fee']?.toString() ?? '0.00',
      grandTotal:
          financials['grand_total']?.toString() ?? json['grand_total']?.toString() ?? '0.00',
      currency: financials['currency']?.toString() ?? json['currency']?.toString() ?? 'USD',
      paymentMethod: json['payment_method']?.toString() ?? 'aba_payway',
      orderStatus: json['order_status']?.toString() ?? 'pending',
      paymentStatus: json['payment_status']?.toString() ?? 'unpaid',
      deliveryProviderCode: dp?['code']?.toString(),
      deliveryProviderName:
          dp?['name']?.toString() ?? shipmentProvider?['name']?.toString(),
      trackingNumber: json['tracking_number']?.toString() ??
          firstShipment?['tracking_number']?.toString(),
      placedAt: json['placed_at']?.toString(),
      items: json['items'] is List
          ? (json['items'] as List)
              .whereType<Map<String, dynamic>>()
              .map(OrderItemSnapshot.fromJson)
              .toList()
          : const [],
      payments: json['payments'] is List
          ? (json['payments'] as List)
              .whereType<Map<String, dynamic>>()
              .map(OrderPaymentRecord.fromJson)
              .toList()
          : const [],
    );
  }
}

class OrderTimelineEntry {
  const OrderTimelineEntry({
    this.fromStatus,
    required this.toStatus,
    this.comment,
    this.timestamp,
  });

  final String? fromStatus;
  final String toStatus;
  final String? comment;
  final String? timestamp;

  factory OrderTimelineEntry.fromJson(Map<String, dynamic> json) {
    return OrderTimelineEntry(
      fromStatus: json['from_status']?.toString(),
      toStatus: json['to_status']?.toString() ?? '',
      comment: json['comment']?.toString(),
      timestamp: json['timestamp']?.toString(),
    );
  }
}

class OrderTrackingResponse {
  const OrderTrackingResponse({
    required this.orderNumber,
    required this.orderStatus,
    required this.paymentStatus,
    this.paymentMethod,
    this.deliveryProviderName,
    this.deliveryProviderCode,
    this.shippingFee,
    this.trackingNumber,
    this.grandTotal,
    this.currency,
    this.placedAt,
    this.confirmedAt,
    this.shippedAt,
    this.deliveredAt,
    this.items = const [],
    this.timeline = const [],
  });

  final String orderNumber;
  final String orderStatus;
  final String paymentStatus;
  final String? paymentMethod;
  final String? deliveryProviderName;
  final String? deliveryProviderCode;
  final String? shippingFee;
  final String? trackingNumber;
  final String? grandTotal;
  final String? currency;
  final String? placedAt;
  final String? confirmedAt;
  final String? shippedAt;
  final String? deliveredAt;
  final List<OrderItemSnapshot> items;
  final List<OrderTimelineEntry> timeline;

  factory OrderTrackingResponse.fromJson(Map<String, dynamic> json) {
    final financials = json['financials'] is Map<String, dynamic>
        ? json['financials'] as Map<String, dynamic>
        : const <String, dynamic>{};
    final dp = json['delivery_provider'] is Map<String, dynamic>
        ? json['delivery_provider'] as Map<String, dynamic>
        : null;
    final firstShipment = (json['shipments'] is List &&
            (json['shipments'] as List).isNotEmpty &&
            (json['shipments'] as List).first is Map<String, dynamic>)
        ? (json['shipments'] as List).first as Map<String, dynamic>
        : null;
    return OrderTrackingResponse(
      orderNumber: json['order_number']?.toString() ?? '',
      orderStatus: json['order_status']?.toString() ?? 'pending',
      paymentStatus: json['payment_status']?.toString() ?? 'unpaid',
      paymentMethod: json['payment_method']?.toString(),
      deliveryProviderName:
          dp?['name']?.toString() ?? firstShipment?['provider_name']?.toString(),
      deliveryProviderCode: dp?['code']?.toString(),
      shippingFee: dp?['shipping_fee']?.toString() ??
          financials['shipping_fee']?.toString(),
      trackingNumber: json['tracking_number']?.toString() ??
          firstShipment?['tracking_number']?.toString(),
      grandTotal: financials['grand_total']?.toString(),
      currency: financials['currency']?.toString(),
      placedAt: json['placed_at']?.toString(),
      confirmedAt: json['confirmed_at']?.toString(),
      shippedAt: json['shipped_at']?.toString(),
      deliveredAt: json['delivered_at']?.toString(),
      items: json['items'] is List
          ? (json['items'] as List)
              .whereType<Map<String, dynamic>>()
              .map(OrderItemSnapshot.fromJson)
              .toList()
          : const [],
      timeline: json['order_timeline'] is List
          ? (json['order_timeline'] as List)
              .whereType<Map<String, dynamic>>()
              .map(OrderTimelineEntry.fromJson)
              .toList()
          : const [],
    );
  }
}

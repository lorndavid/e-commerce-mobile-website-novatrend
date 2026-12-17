import '../core/network/api_client.dart';
import '../models/cart_order_models.dart';
import '../models/catalog_models.dart';
import '../models/user_admin_models.dart';
import 'payway_sdk_adapter.dart';

class ProductsPageResult {
  const ProductsPageResult({
    required this.products,
    required this.meta,
  });

  final List<Product> products;
  final PaginationMeta meta;
}

class OrdersPageResult {
  const OrdersPageResult({
    required this.orders,
    required this.meta,
  });

  final List<OrderRecord> orders;
  final PaginationMeta meta;
}

class NovaTrendRepository {
  NovaTrendRepository(this.client);

  final NovaApiClient client;

  Future<Map<String, dynamic>> checkHealth() async {
    final env = await client.get('/health');
    return (env.data as Map<String, dynamic>?) ?? const {};
  }

  Future<Map<String, dynamic>> getCatalogPulse() async {
    final env = await client.get('/catalog/pulse');
    return (env.data as Map<String, dynamic>?) ?? const {};
  }

  Future<Map<String, dynamic>> getHomeRaw() async {
    final env = await client.get('/home');
    return (env.data as Map<String, dynamic>?) ?? const {};
  }

  Future<HomePageData> getHome() async {
    return HomePageData.fromJson(await getHomeRaw());
  }

  Future<ProductsPageResult> getProducts({
    String? search,
    String? category,
    String? brand,
    String? skinType,
    String? skinConcern,
    double? minPrice,
    double? maxPrice,
    bool? isFeatured,
    String? sort,
    int page = 1,
    int perPage = 16,
  }) async {
    final env = await client.get(
      '/products',
      query: {
        'search': search,
        'category': category,
        'brand': brand,
        'skin_type': skinType,
        'skin_concern': skinConcern,
        if (minPrice != null) 'min_price': minPrice.toStringAsFixed(2),
        if (maxPrice != null) 'max_price': maxPrice.toStringAsFixed(2),
        'is_featured': isFeatured == true ? '1' : null,
        'sort': sort,
        'page': page,
        'per_page': perPage,
      },
    );
    final raw = env.data is List ? env.data as List : const [];
    return ProductsPageResult(
      products: raw.whereType<Map<String, dynamic>>().map(Product.fromJson).toList(),
      meta: PaginationMeta.fromJson(env.meta),
    );
  }

  Future<Product> getProductBySlug(String slug) async {
    final env = await client.get('/products/$slug');
    return Product.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }

  Future<List<Category>> getCategories() async {
    final env = await client.get('/categories');
    final raw = env.data is List ? env.data as List : const [];
    return raw.whereType<Map<String, dynamic>>().map(Category.fromJson).toList();
  }

  Future<List<Brand>> getBrands() async {
    final env = await client.get('/brands');
    final raw = env.data is List ? env.data as List : const [];
    return raw.whereType<Map<String, dynamic>>().map(Brand.fromJson).toList();
  }

  Future<List<CmsPageModel>> getCmsPages() async {
    final env = await client.get('/pages');
    final raw = env.data is List ? env.data as List : const [];
    return raw.whereType<Map<String, dynamic>>().map(CmsPageModel.fromJson).toList();
  }

  Future<CmsPageModel> getCmsPage(String slug) async {
    final env = await client.get('/pages/$slug');
    return CmsPageModel.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }

  // Auth
  Future<AuthPayload> login({
    required String login,
    required String password,
    String? guestCartToken,
  }) async {
    final env = await client.post(
      '/auth/login',
      body: {
        'login': login.trim(),
        'password': password,
        if (guestCartToken != null && guestCartToken.isNotEmpty)
          'guest_cart_token': guestCartToken,
      },
    );
    return AuthPayload.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }

  Future<GoogleAuthConfig> getGoogleAuthConfig() async {
    final env = await client.get('/auth/google/config');
    return GoogleAuthConfig.fromJson(
      (env.data as Map<String, dynamic>?) ?? const {},
    );
  }

  Future<AuthPayload> loginWithGoogle({
    required String idToken,
    String preferredLanguage = 'en',
    String preferredCurrency = 'USD',
    String? guestCartToken,
    String deviceName = 'novatrend-mobile',
  }) async {
    final env = await client.post(
      '/auth/google',
      body: {
        'id_token': idToken,
        'preferred_language': preferredLanguage,
        'preferred_currency': preferredCurrency,
        'device_name': deviceName,
        if (guestCartToken != null && guestCartToken.isNotEmpty)
          'guest_cart_token': guestCartToken,
      },
    );
    return AuthPayload.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }

  Future<AuthPayload> exchangeGoogleAuthCode({
    required String code,
    String? guestCartToken,
    String deviceName = 'novatrend-mobile',
  }) async {
    final env = await client.post(
      '/auth/google/exchange',
      body: {
        'code': code.trim(),
        'device_name': deviceName,
        if (guestCartToken != null && guestCartToken.isNotEmpty)
          'guest_cart_token': guestCartToken,
      },
    );
    return AuthPayload.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }

  Future<AuthPayload> register({
    required String name,
    String? email,
    String? phone,
    required String password,
    required String passwordConfirmation,
    String preferredLanguage = 'en',
    String preferredCurrency = 'USD',
    String? guestCartToken,
  }) async {
    final env = await client.post(
      '/auth/register',
      body: {
        'name': name.trim(),
        if (email != null && email.trim().isNotEmpty) 'email': email.trim(),
        if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
        'password': password,
        'password_confirmation': passwordConfirmation,
        'preferred_language': preferredLanguage,
        'preferred_currency': preferredCurrency,
        if (guestCartToken != null && guestCartToken.isNotEmpty)
          'guest_cart_token': guestCartToken,
      },
    );
    return AuthPayload.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }

  Future<UserProfile> getMe() async {
    final env = await client.get('/auth/me');
    return UserProfile.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }

  Future<void> logout() async {
    await client.post('/auth/logout');
  }

  // Cart (supports Guest X-Cart-Token & Sanctum Customer)
  Future<CartData> getCart() async {
    final env = await client.get('/cart');
    return CartData.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }

  Future<CartData> addToCart({
    required int productVariantId,
    int quantity = 1,
    String? guestCartToken,
  }) async {
    final env = await client.post(
      '/cart/items',
      body: {
        'product_variant_id': productVariantId,
        'quantity': quantity,
        if (guestCartToken != null && guestCartToken.isNotEmpty)
          'guest_cart_token': guestCartToken,
      },
    );
    return CartData.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }

  Future<CartData> updateCartItem(int itemId, int quantity) async {
    final env = await client.patch('/cart/items/$itemId', body: {'quantity': quantity});
    return CartData.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }

  Future<CartData> removeCartItem(int itemId) async {
    final env = await client.delete('/cart/items/$itemId');
    return CartData.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }

  // Wishlist (Authenticated)
  Future<List<WishlistItem>> getWishlist() async {
    final env = await client.get('/wishlist');
    final data = env.data is Map<String, dynamic> ? env.data as Map<String, dynamic> : const {};
    final items = data['items'] is List ? data['items'] as List : const [];
    return items.whereType<Map<String, dynamic>>().map(WishlistItem.fromJson).toList();
  }

  Future<List<WishlistItem>> addWishlistItem(int productId, {int? variantId}) async {
    final env = await client.post(
      '/wishlist/items',
      body: {
        'product_id': productId,
        'product_variant_id': ?variantId,
      },
    );
    final data = env.data is Map<String, dynamic> ? env.data as Map<String, dynamic> : const {};
    final items = data['items'] is List ? data['items'] as List : const [];
    return items.whereType<Map<String, dynamic>>().map(WishlistItem.fromJson).toList();
  }

  Future<List<WishlistItem>> removeWishlistItem(int itemId) async {
    final env = await client.delete('/wishlist/items/$itemId');
    final data = env.data is Map<String, dynamic> ? env.data as Map<String, dynamic> : const {};
    final items = data['items'] is List ? data['items'] as List : const [];
    return items.whereType<Map<String, dynamic>>().map(WishlistItem.fromJson).toList();
  }

  // Saved Addresses
  Future<List<CustomerAddress>> getAddresses() async {
    final env = await client.get('/addresses');
    final raw = env.data is List ? env.data as List : const [];
    return raw.whereType<Map<String, dynamic>>().map(CustomerAddress.fromJson).toList();
  }

  Future<CustomerAddress> createAddress(Map<String, dynamic> payload) async {
    final env = await client.post('/addresses', body: payload);
    return CustomerAddress.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }

  Future<void> deleteAddress(int addressId) async {
    await client.delete('/addresses/$addressId');
  }

  Future<List<DeliveryProviderOption>> getDeliveryProviders() async {
    final env = await client.get('/delivery-providers');
    if (env.data is List) {
      return (env.data as List)
          .whereType<Map<String, dynamic>>()
          .map(DeliveryProviderOption.fromJson)
          .toList();
    }
    return const [];
  }

  // Checkout & ABA PayWay Verification
  Future<OrderRecord> submitCheckout({
    required String idempotencyKey,
    required List<Map<String, dynamic>> items,
    required String customerName,
    String? customerEmail,
    String? customerPhone,
    int? addressId,
    Map<String, dynamic>? shippingAddress,
    required String paymentMethod,
    int? deliveryProviderId,
    String? deliveryProviderCode,
    String? couponCode,
    String displayCurrency = 'USD',
    String? guestCartToken,
  }) async {
    final env = await client.post(
      '/checkout',
      headers: {'X-Idempotency-Key': idempotencyKey},
      body: {
        'idempotency_key': idempotencyKey,
        'items': items,
        'customer_name': customerName.trim(),
        if (customerEmail != null && customerEmail.trim().isNotEmpty)
          'customer_email': customerEmail.trim(),
        if (customerPhone != null && customerPhone.trim().isNotEmpty)
          'customer_phone': customerPhone.trim(),
        'address_id': ?addressId,
        'shipping_address': ?shippingAddress,
        'payment_method': paymentMethod,
        if (deliveryProviderId != null && deliveryProviderId > 0)
          'delivery_provider_id': deliveryProviderId,
        if (deliveryProviderCode != null && deliveryProviderCode.trim().isNotEmpty)
          'delivery_provider_code': deliveryProviderCode.trim(),
        if (couponCode != null && couponCode.trim().isNotEmpty)
          'coupon_code': couponCode.trim().toUpperCase(),
        'display_currency': displayCurrency,
        if (guestCartToken != null && guestCartToken.isNotEmpty)
          'guest_cart_token': guestCartToken,
      },
    );
    return OrderRecord.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }

  Future<PayWayMobileKhqrSession> createMobilePayWayKhqr({
    required String orderNumber,
    String? email,
    String? phone,
    int lifetime = 15,
    String? returnDeeplinkScheme,
  }) async {
    final scheme = returnDeeplinkScheme ??
        PayWaySdkAdapter.defaultReturnDeeplink.androidScheme;
    final env = await client.post(
      '/payments/aba-payway/mobile-khqr',
      body: {
        'order_number': orderNumber,
        if (email != null && email.trim().isNotEmpty) 'email': email.trim(),
        if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
        'lifetime': lifetime,
        'return_deeplink_scheme': scheme,
      },
    );
    return PayWayMobileKhqrSession.fromJson(
      (env.data as Map<String, dynamic>?) ?? const {},
    );
  }

  Future<PayWayVerificationResult> verifyPayWayPayment({
    required String orderNumber,
    String? tranId,
    String? email,
    String? phone,
  }) async {
    final env = await client.post(
      '/payments/aba-payway/verify',
      body: {
        'order_number': orderNumber,
        if (tranId != null && tranId.isNotEmpty) 'tran_id': tranId,
        if (email != null && email.trim().isNotEmpty) 'email': email.trim(),
        if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
      },
    );
    return PayWayVerificationResult.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }

  /// On-demand past transaction detail & history (ABA limit: 10 req/min; never poll during checkout).
  Future<PayWayTransactionDetail> getPayWayTransactionDetail({
    required String orderNumber,
    String? tranId,
    String? email,
    String? phone,
  }) async {
    final env = await client.post(
      '/payments/aba-payway/transaction-detail',
      body: {
        'order_number': orderNumber,
        if (tranId != null && tranId.isNotEmpty) 'tran_id': tranId,
        if (email != null && email.trim().isNotEmpty) 'email': email.trim(),
        if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
      },
    );
    return PayWayTransactionDetail.fromJson(
      (env.data as Map<String, dynamic>?) ?? const {},
    );
  }

  /// Closes an unpaid ABA PayWay transaction via close-transaction API so late scans are rejected.
  Future<PayWayCloseResult> closePayWayTransaction({
    required String orderNumber,
    String? tranId,
    String? email,
    String? phone,
  }) async {
    final env = await client.post(
      '/payments/aba-payway/close',
      body: {
        'order_number': orderNumber,
        if (tranId != null && tranId.isNotEmpty) 'tran_id': tranId,
        if (email != null && email.trim().isNotEmpty) 'email': email.trim(),
        if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
      },
    );
    return PayWayCloseResult.fromJson(
      (env.data as Map<String, dynamic>?) ?? const {},
    );
  }

  /// Cached official ABA Bank USD -> KHR exchange rate (with store-default fallback).
  Future<AbaExchangeRateInfo> getAbaExchangeRate() async {
    final env = await client.get('/payments/aba-payway/exchange-rate');
    return AbaExchangeRateInfo.fromJson(
      (env.data as Map<String, dynamic>?) ?? const {},
    );
  }

  // Orders & Tracking
  Future<OrdersPageResult> getMyOrders({int page = 1}) async {
    final env = await client.get('/orders', query: {'page': page});
    final raw = env.data is List ? env.data as List : const [];
    return OrdersPageResult(
      orders: raw.whereType<Map<String, dynamic>>().map(OrderRecord.fromJson).toList(),
      meta: PaginationMeta.fromJson(env.meta),
    );
  }

  Future<OrderRecord> getOrderByNumber(
    String orderNumber, {
    String? email,
    String? phone,
  }) async {
    final env = await client.get(
      '/orders/$orderNumber',
      query: {
        'email': email,
        'phone': phone,
      },
    );
    return OrderRecord.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }

  Future<OrderTrackingResponse> trackOrder(String orderNumber) async {
    final env = await client.get('/orders/$orderNumber/tracking');
    return OrderTrackingResponse.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }

  // Staff / Admin Mobile Endpoints (shared with Admin Dashboard)
  Future<AdminDashboardData> getAdminDashboard() async {
    final env = await client.get('/admin/dashboard');
    return AdminDashboardData.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }

  Future<OrdersPageResult> getAdminOrders({
    String? status,
    String? search,
    int page = 1,
  }) async {
    final env = await client.get(
      '/admin/orders',
      query: {
        'order_status': status,
        'search': search,
        'page': page,
      },
    );
    final raw = env.data is List ? env.data as List : const [];
    return OrdersPageResult(
      orders: raw.whereType<Map<String, dynamic>>().map(OrderRecord.fromJson).toList(),
      meta: PaginationMeta.fromJson(env.meta),
    );
  }

  Future<OrderRecord> updateAdminOrderStatus({
    required int orderId,
    required String status,
    String? comment,
    String? cancellationReason,
  }) async {
    final env = await client.patch(
      '/admin/orders/$orderId/status',
      body: {
        'status': status,
        if (comment != null && comment.trim().isNotEmpty) 'comment': comment.trim(),
        if (cancellationReason != null && cancellationReason.trim().isNotEmpty)
          'cancellation_reason': cancellationReason.trim(),
      },
    );
    return OrderRecord.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }

  Future<PayWayVerificationResult> syncAdminPayWay(int paymentId) async {
    final env = await client.post('/admin/payments/$paymentId/sync-payway');
    final data = env.data is Map<String, dynamic> ? env.data as Map<String, dynamic> : const {};
    return PayWayVerificationResult.fromJson(
      (data['verification'] as Map<String, dynamic>?) ?? const {},
    );
  }

  Future<PayWayTransactionDetail> getAdminPayWayDetail(int paymentId) async {
    final env = await client.get('/admin/payments/$paymentId/payway-detail');
    return PayWayTransactionDetail.fromJson(
      (env.data as Map<String, dynamic>?) ?? const {},
    );
  }

  Future<PayWayCloseResult> closeAdminPayWay(int paymentId) async {
    final env = await client.post('/admin/payments/$paymentId/close-payway');
    final data = env.data is Map<String, dynamic> ? env.data as Map<String, dynamic> : const {};
    return PayWayCloseResult.fromJson(
      (data['result'] as Map<String, dynamic>?) ?? const {},
    );
  }

  Future<PayWayRefundResult> refundAdminPayWay({
    required int paymentId,
    required double refundAmount,
    String? reason,
  }) async {
    final env = await client.post(
      '/admin/payments/$paymentId/refund-payway',
      body: {
        'refund_amount': refundAmount,
        if (reason != null && reason.trim().isNotEmpty) 'reason': reason.trim(),
      },
    );
    return PayWayRefundResult.fromJson(
      (env.data as Map<String, dynamic>?) ?? const {},
    );
  }

  Future<PayWayGatewayListResponse> getAdminPayWayTransactions({
    String? fromDate,
    String? toDate,
    String? status,
    int page = 1,
    int pagination = 40,
  }) async {
    final env = await client.get(
      '/admin/payments/payway-transactions',
      query: {
        'from_date': fromDate,
        'to_date': toDate,
        'status': PayWaySdkAdapter.mapStatusFilterToApi(status),
        'page': page,
        'pagination': pagination,
      },
    );
    return PayWayGatewayListResponse.fromJson(
      (env.data as Map<String, dynamic>?) ?? const {},
    );
  }

  Future<Product> createAdminProduct(Map<String, dynamic> payload) async {
    final env = await client.post('/admin/products', body: payload);
    return Product.fromJson((env.data as Map<String, dynamic>?) ?? const {});
  }
}

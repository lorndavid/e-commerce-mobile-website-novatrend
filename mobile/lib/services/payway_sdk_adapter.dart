import 'package:dart_payway/dart_payway.dart';
import '../models/cart_order_models.dart';

/// Adapter integrating `package:dart_payway/dart_payway.dart` (v2.0.0) cleanly into
/// NovaTrend Skin's mobile app following `dart_payway`'s own security guideline:
///
/// - **Default (Production & Recommended Sandbox):** All signed ABA PayWay API calls
///   flow through Laravel (`/api/v1/payments/aba-payway/*`) where `PAYWAY_MERCHANT_ID`,
///   `PAYWAY_API_KEY`, and `PAYWAY_RSA_PUBLIC_KEY` live exclusively in `backend/.env`.
///   This keeps secrets out of the APK/Web bundle, preserves browser CORS compatibility,
///   and syncs every order/payment with FEFO inventory and the Admin Dashboard.
/// - **Optional direct SDK service (`createOptionalDirectSandboxService`):**
///   Reads *only* opt-in `--dart-define` / `--dart-define-from-file` values (never
///   hardcoded in source). Returns `null` unless explicitly provided at launch.
abstract final class PayWaySdkAdapter {
  static const String _envApiUrl =
      String.fromEnvironment('ABA_PAYWAY_API_URL');
  static const String _envMerchantId =
      String.fromEnvironment('ABA_PAYWAY_MERCHANT_ID');
  static const String _envApiKey =
      String.fromEnvironment('ABA_PAYWAY_API_KEY');
  static const String _envRsaPublicKey =
      String.fromEnvironment('ABA_PAYWAY_RSA_PUBLIC_KEY');
  static const String _envReferer =
      String.fromEnvironment('ABA_PAYWAY_REFERER_DOMAIN');

  /// Default deep-link callback configuration registered in `AndroidManifest.xml`.
  static const PaywayReturnDeeplink defaultReturnDeeplink =
      PaywayReturnDeeplink(
    androidScheme: 'novatrend://payway-callback',
    iosScheme: 'novatrend://payway-callback',
  );

  /// Whether optional direct-sandbox `--dart-define` credentials were injected.
  static bool get hasDirectSandboxDefines =>
      _envMerchantId.trim().isNotEmpty && _envApiKey.trim().isNotEmpty;

  /// Creates a `dart_payway` [PaywayService] ONLY when sandbox credentials are
  /// explicitly supplied via `--dart-define-from-file` (never hardcoded).
  /// Mirrors `dart_payway/example/lib/main.dart`.
  static PaywayService? createOptionalDirectSandboxService({
    String? merchantIdOverride,
    String? apiKeyOverride,
    String? rsaPublicKeyOverride,
    String? refererOverride,
    String? baseApiUrlOverride,
  }) {
    final merchantId = (merchantIdOverride ?? _envMerchantId).trim();
    final apiKey = (apiKeyOverride ?? _envApiKey).trim();
    if (merchantId.isEmpty || apiKey.isEmpty) {
      return null;
    }

    final rsaRaw = (rsaPublicKeyOverride ?? _envRsaPublicKey).trim();
    final rsaNormalized =
        rsaRaw.isEmpty ? null : rsaRaw.replaceAll(r'\n', '\n');
    final rawUrl = (baseApiUrlOverride ?? _envApiUrl).trim();
    final baseUrl = rawUrl.isEmpty
        ? PaywayMerchant.sandboxBaseUrl
        : _normalizeBaseOrigin(rawUrl);

    return PaywayService(
      merchant: PaywayMerchant(
        merchantId: merchantId,
        apiKey: apiKey,
        rsaPublicKey: rsaNormalized,
        referer: (refererOverride ?? _envReferer).trim(),
        baseApiUrl: baseUrl,
      ),
    );
  }

  /// Builds a typed `dart_payway` [PaywayPurchase] payload from an [OrderRecord].
  static PaywayPurchase buildPurchaseModel({
    required OrderRecord order,
    required String tranId,
    PaywayPaymentOption paymentOption = PaywayPaymentOption.abapayKhqrDeeplink,
    int lifetimeMinutes = 15,
    PaywayReturnDeeplink returnDeeplink = defaultReturnDeeplink,
  }) {
    final currency = order.currency.toUpperCase() == 'KHR'
        ? PaywayCurrency.khr
        : PaywayCurrency.usd;
    final grandTotal = double.tryParse(order.grandTotal) ?? 0.0;
    final shippingFee = double.tryParse(order.shippingFee) ?? 0.0;
    final hasSeparateShipping = grandTotal > shippingFee && shippingFee > 0;
    final netAmount =
        hasSeparateShipping ? (grandTotal - shippingFee) : grandTotal;

    final nameParts = order.customerName.trim().split(RegExp(r'\s+'));
    final firstName = nameParts.isNotEmpty ? nameParts.first : 'Customer';
    final lastName =
        nameParts.length > 1 ? nameParts.sublist(1).join(' ') : 'Customer';

    return PaywayPurchase(
      tranId: tranId,
      amount: double.parse(netAmount.toStringAsFixed(2)),
      shipping: hasSeparateShipping
          ? double.parse(shippingFee.toStringAsFixed(2))
          : null,
      currency: currency,
      paymentOption: paymentOption,
      type: PaywayTransactionType.purchase,
      firstName: firstName,
      lastName: lastName,
      email: order.customerEmail,
      phone: order.customerPhone,
      items: order.items
          .map(
            (i) => PaywayItem(
              name: i.productName,
              quantity: i.quantity,
              price: double.tryParse(i.unitPrice) ?? 0.0,
            ),
          )
          .toList(),
      returnDeeplink: returnDeeplink,
      returnParams: order.orderNumber,
      lifetime: lifetimeMinutes.clamp(3, 60),
    );
  }

  /// Maps a `dart_payway` [PaywayPurchaseResponse] (supporting both sandbox `qr_string` /
  /// `checkout_qr_url` and production `qrString` / `qrImage` / `app_store` / `play_store`)
  /// into NovaTrend's [PayWayMobileKhqrSession] consumed by `KhqrCheckoutView`.
  static PayWayMobileKhqrSession sessionFromPurchaseResponse(
    PaywayPurchaseResponse response, {
    required OrderRecord order,
    required String fallbackTranId,
    String merchantName = 'NovaTrend Skin',
    int lifetimeMinutes = 15,
  }) {
    return PayWayMobileKhqrSession(
      provider: 'ABA PayWay',
      checkoutMode: 'mobile_khqr_deeplink',
      paymentOption: PaywayPaymentOption.abapayKhqrDeeplink.value,
      orderNumber: order.orderNumber,
      tranId: (response.status.tranId?.trim().isNotEmpty == true)
          ? response.status.tranId!.trim()
          : fallbackTranId,
      traceId: response.status.traceId,
      merchantName: merchantName,
      amount: order.grandTotal,
      currency: order.currency.toUpperCase(),
      qrImage: response.qrImage,
      qrString: response.qrString,
      abapayDeeplink: response.abapayDeeplink,
      checkoutQrUrl: response.checkoutQrUrl,
      appStore: response.appStore,
      playStore: response.playStore,
      lifetimeMinutes: lifetimeMinutes,
      expiresAt: DateTime.now()
          .toUtc()
          .add(Duration(minutes: lifetimeMinutes))
          .toIso8601String(),
    );
  }

  /// Normalizes a UI status filter chip value using `dart_payway`'s official API values
  /// (note ABA PayWay's `transaction-list-2` spells DECLINED as `DECLINDED`).
  static String? mapStatusFilterToApi(String? rawStatus) {
    final cleaned = rawStatus?.trim().toUpperCase();
    if (cleaned == null || cleaned.isEmpty) return null;
    return switch (cleaned) {
      'APPROVED' => PaywayPaymentStatus.approved.value,
      'PRE-AUTH' || 'PRE_AUTH' => PaywayPaymentStatus.preAuth.value,
      'REFUNDED' => PaywayPaymentStatus.refunded.value,
      'PENDING' => PaywayPaymentStatus.pending.value,
      'DECLINED' || 'DECLINDED' => PaywayPaymentStatus.declined.value,
      'CANCELLED' || 'CANCELED' => PaywayPaymentStatus.cancelled.value,
      _ => cleaned,
    };
  }

  /// Maps official `dart_payway` [PaywayPaymentStatusCode] constants into UI state labels.
  static String normalizeState(String? rawStatus, int? statusCode) {
    final upper = rawStatus?.trim().toUpperCase() ?? '';
    if (upper == 'PRE-AUTH') return 'pre_auth';
    if (upper == 'APPROVED') return 'approved';
    if (upper == 'REFUNDED') return 'refunded';
    if (upper == 'CANCELLED' || upper == 'CANCELED') return 'cancelled';
    if (upper == 'DECLINED' || upper == 'DECLINDED') return 'declined';
    if (upper == 'PENDING') return 'pending';

    return switch (statusCode) {
      PaywayPaymentStatusCode.approved => 'approved',
      PaywayPaymentStatusCode.pending => 'pending',
      PaywayPaymentStatusCode.declined => 'declined',
      PaywayPaymentStatusCode.refunded => 'refunded',
      PaywayPaymentStatusCode.cancelled => 'cancelled',
      _ => 'pending',
    };
  }

  /// Parses an ABA PayWay `exchange-rate` JSON map via `dart_payway`'s official parser.
  static AbaExchangeRateInfo? parseRawExchangeRateResponse(
    Map<String, dynamic> rawJson,
  ) {
    if (rawJson['status'] is! Map<String, dynamic>) return null;
    final parsed = PaywayExchangeRateResponse.fromJson(rawJson);
    final usd = parsed.rates['usd'];
    if (usd == null || usd.sell <= 0) return null;
    return AbaExchangeRateInfo(
      source: 'aba_payway',
      usdToKhrRate: usd.sell,
      buyRate: usd.buy,
      sellRate: usd.sell,
      fetchedAt: DateTime.now().toUtc().toIso8601String(),
    );
  }

  static String _normalizeBaseOrigin(String url) {
    final parsed = Uri.tryParse(url);
    if (parsed == null || !parsed.hasScheme || parsed.host.isEmpty) {
      return PaywayMerchant.sandboxBaseUrl;
    }
    return parsed.origin;
  }
}

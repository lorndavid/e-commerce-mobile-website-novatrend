import 'dart:convert';
import 'package:dart_payway/dart_payway.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:novatrend_mobile/app/nova_app.dart';
import 'package:novatrend_mobile/core/config/api_config.dart';
import 'package:novatrend_mobile/core/services/deep_link_service.dart';
import 'package:novatrend_mobile/core/storage/secure_token_storage.dart';
import 'package:novatrend_mobile/core/theme/app_theme.dart';
import 'package:novatrend_mobile/core/utils/formatters.dart';
import 'package:novatrend_mobile/models/cart_order_models.dart';
import 'package:novatrend_mobile/models/user_admin_models.dart';
import 'package:novatrend_mobile/providers/app_state.dart';
import 'package:novatrend_mobile/screens/account/account_screen.dart';
import 'package:novatrend_mobile/screens/admin/admin_orders_tab.dart';
import 'package:novatrend_mobile/screens/checkout/checkout_screen.dart';
import 'package:novatrend_mobile/screens/checkout/checkout_shipping_section.dart';
import 'package:novatrend_mobile/screens/checkout/khqr_checkout_sheet.dart';
import 'package:novatrend_mobile/screens/home/home_screen.dart';
import 'package:novatrend_mobile/screens/orders/orders_screen.dart';
import 'package:novatrend_mobile/screens/shop/shop_screen.dart';
import 'package:novatrend_mobile/services/payway_sdk_adapter.dart';
import 'package:novatrend_mobile/widgets/common/nova_network_image.dart';

Map<String, dynamic> _sampleHomePayload() => {
      'success': true,
      'message': 'Home page data retrieved successfully',
      'meta': {},
      'data': {
        'banners': [],
        'featured_brands': [
          {
            'id': 1,
            'name': 'COSRX',
            'slug': 'cosrx',
            'country': 'South Korea',
            'status': 'active',
          },
        ],
        'categories': [
          {
            'id': 1,
            'parent_id': null,
            'name': 'Skincare',
            'slug': 'skincare',
            'sort_order': 1,
            'status': 'active',
          },
        ],
        'featured_products': [
          {
            'id': 5,
            'name': 'Advanced Snail 96 Mucin Essence [Dev Seed]',
            'slug': 'advanced-snail-96-mucin-power-essence-sample',
            'country_of_origin': 'South Korea',
            'status': 'active',
            'is_featured': true,
            'brand': {'id': 1, 'name': 'COSRX', 'slug': 'cosrx', 'country': 'South Korea'},
            'variants': [
              {
                'id': 22,
                'product_id': 5,
                'sku': 'NT-COSRX-SNAIL96-100ML',
                'variant_name': '100ml Standard Bottle',
                'selling_price': '18.00',
                'sale_price': '15.50',
                'effective_price': '15.50',
                'pricing': {
                  'usd': '15.50',
                  'khr': '63550',
                  'formatted_usd': '\$15.50',
                  'formatted_khr': '63,550 ៛',
                  'exchange_rate': '4100.0000',
                },
                'in_stock': true,
                'available_quantity': 120,
                'is_active': true,
              },
            ],
            'images': [],
          },
        ],
        'new_arrivals': [],
        'currency_info': {
          'default_currency': 'USD',
          'display_currencies': ['USD', 'KHR'],
          'usd_to_khr_rate': '4100.0000',
        },
      },
    };

Map<String, dynamic> _emptyCartPayload() => {
      'success': true,
      'message': 'Cart retrieved',
      'meta': {},
      'data': {
        'id': 1,
        'user_id': null,
        'guest_token': 'guest-tok-mobile-1',
        'items_count': 0,
        'items': [],
        'subtotal': '0.00',
        'pricing': {
          'usd': '0.00',
          'khr': '0',
          'formatted_usd': '\$0.00',
          'formatted_khr': '0 ៛',
          'exchange_rate': '4100.0000',
        },
      },
    };

http.Response _jsonResponse(
  Object body, {
  int status = 200,
  Map<String, String> headers = const {},
}) {
  return http.Response.bytes(
    utf8.encode(jsonEncode(body)),
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...headers,
    },
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  NovaNetworkImage.useDiskCache = false;

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('NovaTrend Mobile Core & ABA PayWay Unit Tests', () {
    test('normalizes API origins and rewrites localhost image URLs for Android', () {
      expect(ApiConfig.apiBaseUrl('http://10.0.2.2:8080/'), 'http://10.0.2.2:8080/api/v1');
      expect(
        ApiConfig.resolveRemoteUrl('http://localhost:8080/storage/p.jpg', 'http://10.0.2.2:8080'),
        'http://10.0.2.2:8080/storage/p.jpg',
      );
      expect(
        ApiConfig.resolveRemoteUrl('/storage/p.jpg', 'http://192.168.1.9:8080'),
        'http://192.168.1.9:8080/storage/p.jpg',
      );
    });

    test('strips dev seed markers and formats USD/KHR prices cleanly', () {
      expect(cleanCatalogLabel('Snail Essence [Dev Seed]'), 'Snail Essence');
      expect(cleanCatalogLabel('Lip Tint (Dev Sample)'), 'Lip Tint');
      expect(
        formatDisplayPrice(usdAmount: '15.50', currency: 'USD', exchangeRate: 4100),
        '\$15.50',
      );
      expect(
        formatDisplayPrice(usdAmount: '15.50', currency: 'KHR', exchangeRate: 4100),
        '63,550 ៛',
      );
    });

    test('parses PayWayMobileKhqrSession and strips data URI prefix when decoding base64 QR', () {
      // Minimal valid 1x1 transparent PNG
      const tinyPngBase64 =
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

      final session = PayWayMobileKhqrSession.fromJson({
        'provider': 'ABA PayWay',
        'checkout_mode': 'mobile_khqr_deeplink',
        'payment_option': 'abapay_khqr_deeplink',
        'order_number': 'NT-20261206-KHQR1',
        'tran_id': 'NT261206010203KHQR',
        'merchant_name': 'NovaTrend Skin',
        'amount': '44.00',
        'currency': 'USD',
        'qr_image': 'data:image/png;base64,$tinyPngBase64',
        'qr_string': '00020101021229360016abaakhppxxx@abaa5303840540544.006304ABCD',
        'abapay_deeplink': 'abamobilebank://ababank.com?type=payway&qrcode=sample',
        'play_store': 'https://play.google.com/store/apps/details?id=com.paygo24.ibank',
        'app_store': 'https://apps.apple.com/kh/app/aba-mobile-bank/id968860649',
        'lifetime_minutes': 15,
        'expires_at': DateTime.now().toUtc().add(const Duration(minutes: 15)).toIso8601String(),
      });

      expect(session.checkoutMode, 'mobile_khqr_deeplink');
      expect(session.paymentOption, 'abapay_khqr_deeplink');
      expect(session.merchantName, 'NovaTrend Skin');
      expect(session.hasDeeplink, isTrue);
      expect(session.hasQrString, isTrue);
      final bytes = session.decodeQrImageBytes();
      expect(bytes, isNotNull);
      expect(bytes!.length, greaterThan(20));
      // PNG magic header bytes
      expect(bytes.sublist(0, 4), [0x89, 0x50, 0x4E, 0x47]);
    });

    test('createMobilePayWayKhqr posts order, lifetime, and return_deeplink_scheme to mobile API',
        () async {
      Map<String, dynamic>? capturedBody;

      final mockClient = MockClient((request) async {
        if (request.url.path.endsWith('/home')) {
          return _jsonResponse(_sampleHomePayload());
        }
        if (request.url.path.endsWith('/cart')) {
          return _jsonResponse(_emptyCartPayload());
        }
        if (request.url.path.endsWith('/payments/aba-payway/mobile-khqr')) {
          capturedBody = jsonDecode(request.body) as Map<String, dynamic>;
          return _jsonResponse({
            'success': true,
            'message': 'ABA PayWay mobile KHQR session created',
            'meta': {},
            'data': {
              'provider': 'ABA PayWay',
              'checkout_mode': 'mobile_khqr_deeplink',
              'payment_option': 'abapay_khqr_deeplink',
              'order_number': 'NT-20261206-MOB88',
              'tran_id': 'NT261206MOB88QR',
              'merchant_name': 'NovaTrend Skin',
              'amount': '44.00',
              'currency': 'USD',
              'qr_string': '00020101021229360016abaakhppxxx@abaa540544.006304TEST',
              'abapay_deeplink': 'abamobilebank://ababank.com?type=payway&tran_id=NT261206MOB88QR',
              'lifetime_minutes': 15,
              'expires_at':
                  DateTime.now().toUtc().add(const Duration(minutes: 15)).toIso8601String(),
            },
          });
        }
        return _jsonResponse({'success': true, 'data': {}, 'meta': {}});
      });

      final state = AppState(httpClient: mockClient, tokenStorage: _MemoryTokenStorage());
      await state.initialize();

      final session = await state.repository.createMobilePayWayKhqr(
        orderNumber: 'NT-20261206-MOB88',
        phone: '+85512999888',
      );

      expect(capturedBody, isNotNull);
      expect(capturedBody!['order_number'], 'NT-20261206-MOB88');
      expect(capturedBody!['phone'], '+85512999888');
      expect(capturedBody!['lifetime'], 15);
      expect(capturedBody!['return_deeplink_scheme'], 'novatrend://payway-callback');
      expect(session.tranId, 'NT261206MOB88QR');
      expect(session.abapayDeeplink, startsWith('abamobilebank://'));
    });

    test('parses PayWayTransactionDetail, PayWayGatewayListResponse, and AbaExchangeRateInfo', () {
      final detail = PayWayTransactionDetail.fromJson({
        'order_number': 'NT-20261207-PAST1',
        'tran_id': 'NT261207PAST1',
        'state': 'approved',
        'payment_status': 'APPROVED',
        'payment_status_code': 0,
        'apv': '753786',
        'total_amount': '33.00',
        'original_amount': '35.00',
        'discount_amount': '2.00',
        'refund_amount': '10.00',
        'payment_amount': '33.00',
        'payment_currency': 'USD',
        'payment_type': 'KHQR',
        'bank_name': 'ABA Bank',
        'transaction_operations': [
          {'status': 'APPROVED', 'amount': 33.00},
          {'status': 'REFUNDED', 'amount': 10.00},
        ],
      });
      expect(detail.apv, '753786');
      expect(detail.bankName, 'ABA Bank');
      expect(detail.transactionOperations.length, 2);

      final list = PayWayGatewayListResponse.fromJson({
        'from_date': '2026-12-06 00:00:00',
        'to_date': '2026-12-07 23:59:59',
        'page': '1',
        'pagination': '40',
        'items': [
          {
            'transaction_id': 'NT261207PAST1',
            'payment_status': 'APPROVED',
            'state': 'approved',
            'total_amount': '33.00',
            'original_currency': 'USD',
            'payment_amount': '33.00',
            'refund_amount': '0.00',
            'payment_type': 'KHQR',
          },
        ],
      });
      expect(list.items.single.transactionId, 'NT261207PAST1');

      final fx = AbaExchangeRateInfo.fromJson({
        'source': 'aba_payway',
        'usd_to_khr_rate': '4085.0000',
        'buy_rate': '4045.0000',
        'sell_rate': '4085.0000',
      });
      expect(fx.isLiveAba, isTrue);
      expect(fx.usdToKhrRate, 4085.0);
    });

    test('PayWaySdkAdapter integrates dart_payway 2.0.0 typed models with zero embedded secrets',
        () {
      // Never returns a direct SDK instance unless --dart-define credentials are supplied
      expect(PayWaySdkAdapter.hasDirectSandboxDefines, isFalse);
      expect(PayWaySdkAdapter.createOptionalDirectSandboxService(), isNull);

      // Official ABA transaction-list-2 typo normalization
      expect(PayWaySdkAdapter.mapStatusFilterToApi('DECLINED'), 'DECLINDED');
      expect(PayWaySdkAdapter.mapStatusFilterToApi('approved'), 'APPROVED');

      // Official PaywayPaymentStatusCode normalization
      expect(PayWaySdkAdapter.normalizeState(null, PaywayPaymentStatusCode.approved), 'approved');
      expect(PayWaySdkAdapter.normalizeState(null, PaywayPaymentStatusCode.pending), 'pending');
      expect(PayWaySdkAdapter.normalizeState(null, PaywayPaymentStatusCode.declined), 'declined');
      expect(PayWaySdkAdapter.normalizeState(null, PaywayPaymentStatusCode.refunded), 'refunded');
      expect(PayWaySdkAdapter.normalizeState(null, PaywayPaymentStatusCode.cancelled), 'cancelled');
      expect(PayWaySdkAdapter.normalizeState('PRE-AUTH', 0), 'pre_auth');

      const order = OrderRecord(
        id: 77,
        orderNumber: 'NT-20261207-SDK1',
        customerName: 'Sophea Chan',
        customerEmail: 'sophea@example.com',
        customerPhone: '+85512888999',
        subtotal: '15.50',
        shippingFee: '2.00',
        grandTotal: '17.50',
        currency: 'USD',
        paymentMethod: 'aba_payway',
        orderStatus: 'pending',
        paymentStatus: 'pending',
        items: [
          OrderItemSnapshot(
            id: 1,
            productName: 'Snail Mucin Essence',
            variantName: '100ml',
            sku: 'NT-SNAIL-100',
            unitPrice: '15.50',
            quantity: 1,
            lineTotal: '15.50',
          ),
        ],
      );

      final purchase = PayWaySdkAdapter.buildPurchaseModel(
        order: order,
        tranId: 'NT261207SDK0001',
      );
      expect(purchase.amount, 15.5);
      expect(purchase.shipping, 2.0);
      expect(purchase.paymentOption, PaywayPaymentOption.abapayKhqrDeeplink);
      expect(purchase.returnDeeplink?.androidScheme, 'novatrend://payway-callback');

      // Sandbox snake_case PaywayPurchaseResponse parsing
      final sandboxResp = PaywayPurchaseResponse.fromJson({
        'status': {
          'code': '00',
          'message': 'Success!',
          'tran_id': 'NT261207SDK0001',
          'trace_id': 'trace-abc-123',
        },
        'qr_string': '00020101021229360016abaakhppxxx@abaa540517.506304SDK1',
        'abapay_deeplink': 'abamobilebank://ababank.com?type=payway&tran_id=NT261207SDK0001',
        'checkout_qr_url': 'https://checkout-sandbox.payway.com.kh/qr/NT261207SDK0001',
      });
      final mappedSession = PayWaySdkAdapter.sessionFromPurchaseResponse(
        sandboxResp,
        order: order,
        fallbackTranId: 'NT261207SDK0001',
      );
      expect(mappedSession.traceId, 'trace-abc-123');
      expect(mappedSession.hasQrString, isTrue);
      expect(mappedSession.hasCheckoutQrUrl, isTrue);
      expect(mappedSession.hasDeeplink, isTrue);

      // Official dart_payway exchange-rate parsing (rates['usd'] in riel per unit)
      final fxParsed = PayWaySdkAdapter.parseRawExchangeRateResponse({
        'status': {'code': '00', 'message': 'Success!'},
        'exchange_rates': {
          'USD': {'buy': 4010, 'sell': 4045},
        },
      });
      expect(fxParsed?.usdToKhrRate, 4045.0);
      expect(fxParsed?.buyRate, 4010.0);
    });

    test('parses AdminDashboardData pending & verified ABA PayWay transactions', () {
      final dashboard = AdminDashboardData.fromJson({
        'summary': {
          'total_revenue_usd': '110.00',
          'total_orders': 4,
          'pending_orders': 1,
          'pending_aba_payments_count': 1,
          'paid_aba_orders_count': 2,
          'total_customers': 3,
          'active_products': 5,
          'low_stock_variants_count': 0,
        },
        'pending_aba_payments': [
          {
            'id': 88,
            'order_id': 21,
            'order_number': 'NT-20261206-LIVE88',
            'customer_name': 'Sokha Chan',
            'amount': '33.00',
            'currency': 'USD',
            'status': 'pending',
            'provider_reference': 'NT261206LIVE88',
          },
        ],
        'recent_paid_payments': [
          {
            'id': 87,
            'order_id': 20,
            'order_number': 'NT-20261206-PAID87',
            'payment_method': 'aba_payway',
            'amount': '55.00',
            'currency': 'USD',
            'apv': 'APV-998877',
          },
        ],
      });

      expect(dashboard.pendingAbaPaymentsCount, 1);
      expect(dashboard.pendingAbaPayments.first.orderNumber, 'NT-20261206-LIVE88');
      expect(dashboard.recentPaidPayments.first.apv, 'APV-998877');
    });

    test('captures guest X-Cart-Token and sends X-Idempotency-Key on checkout', () async {
      String? capturedIdempotencyKey;
      String? capturedCartHeader;

      final mockClient = MockClient((request) async {
        if (request.url.path.endsWith('/home')) {
          return _jsonResponse(_sampleHomePayload());
        }
        if (request.url.path.endsWith('/cart')) {
          return _jsonResponse(
            _emptyCartPayload(),
            headers: const {'x-cart-token': 'guest-tok-mobile-1'},
          );
        }
        if (request.url.path.endsWith('/checkout')) {
          capturedIdempotencyKey = request.headers['X-Idempotency-Key'];
          capturedCartHeader = request.headers['X-Cart-Token'];
          return _jsonResponse(
            {
              'success': true,
              'message': 'Order placed successfully',
              'meta': {},
              'data': {
                'id': 99,
                'order_number': 'NT-20261206-MOB99',
                'customer': {'name': 'Dara Sok', 'phone': '+85512999888'},
                'financials': {
                  'currency': 'USD',
                  'subtotal': '31.00',
                  'shipping_fee': '2.00',
                  'grand_total': '33.00',
                },
                'payment_method': 'aba_payway',
                'order_status': 'pending',
                'payment_status': 'unpaid',
                'items': [],
                'payments': [
                  {
                    'id': 501,
                    'payment_method': 'aba_payway',
                    'provider': 'aba_payway',
                    'amount': '33.00',
                    'currency': 'USD',
                    'status': 'unpaid',
                    'provider_reference': 'NT261206MOB99',
                    'payment_instructions': {
                      'provider': 'ABA PayWay',
                      'purchase_url':
                          'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/purchase',
                      'tran_id': 'NT261206MOB99',
                      'form_fields': {'hash': 'abc123', 'payment_option': ''},
                    },
                  },
                ],
              },
            },
            status: 201,
          );
        }
        return _jsonResponse({'success': true, 'data': {}, 'meta': {}});
      });

      final state = AppState(httpClient: mockClient, tokenStorage: _MemoryTokenStorage());
      await state.initialize();
      expect(state.guestCartToken, 'guest-tok-mobile-1');

      final order = await state.repository.submitCheckout(
        idempotencyKey: 'nt-mob-key-1',
        items: const [
          {'product_id': 5, 'product_variant_id': 22, 'quantity': 2},
        ],
        customerName: 'Dara Sok',
        customerPhone: '+85512999888',
        shippingAddress: const {
          'recipient_name': 'Dara Sok',
          'recipient_phone': '+85512999888',
          'address_line_1': 'Street 200',
          'city_province': 'Phnom Penh',
        },
        paymentMethod: 'aba_payway',
        guestCartToken: state.guestCartToken,
      );

      expect(capturedIdempotencyKey, 'nt-mob-key-1');
      expect(capturedCartHeader, 'guest-tok-mobile-1');
      expect(order.orderNumber, 'NT-20261206-MOB99');
      expect(order.payments.first.providerReference, 'NT261206MOB99');
    });
  });

  group('NovaTrend Mobile Widget Tests', () {
    testWidgets('renders storefront hero, cleans catalog labels, toggles USD/KHR & navigates tabs',
        (tester) async {
      final mockClient = MockClient((request) async {
        if (request.url.path.endsWith('/home')) {
          return _jsonResponse(_sampleHomePayload());
        }
        if (request.url.path.endsWith('/cart')) {
          return _jsonResponse(_emptyCartPayload());
        }
        if (request.url.path.endsWith('/products')) {
          return _jsonResponse({
            'success': true,
            'message': 'Products',
            'data': _sampleHomePayload()['data']['featured_products'],
            'meta': {'current_page': 1, 'last_page': 1, 'total': 1},
          });
        }
        return _jsonResponse({'success': true, 'data': [], 'meta': {}});
      });

      final state = AppState(httpClient: mockClient, tokenStorage: _MemoryTokenStorage());
      await state.initialize();

      await tester.pumpWidget(NovaTrendApp(appState: state));
      await tester.pumpAndSettle();

      // Redesigned editorial hero renders cleanly with zero overflow
      expect(find.textContaining('Your Skin,'), findsOneWidget);
      expect(find.textContaining('Naturally Refined.'), findsOneWidget);
      expect(find.text('Panthenol (Vitamin B5)'), findsOneWidget);

      // Scroll down to featured products carousel and verify cleaned catalog labels, discount % & live pricing
      await tester.scrollUntilVisible(
        find.text('Advanced Snail 96 Mucin Essence'),
        220,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pumpAndSettle();

      expect(find.text('Advanced Snail 96 Mucin Essence'), findsOneWidget);
      expect(find.textContaining('[Dev Seed]'), findsNothing);
      expect(find.text('\$15.50'), findsOneWidget);
      expect(find.text('\$18.00'), findsOneWidget);
      expect(find.text('-14%'), findsOneWidget);

      // Home header EN / ខ្មែរ toggle switches UI copy while prices stay USD-only
      await tester.tap(find.text('ខ្មែរ'));
      await tester.pumpAndSettle();
      expect(find.text('កន្ត្រក'), findsOneWidget);
      expect(find.text('\$15.50'), findsOneWidget);
      expect(find.text('KHR'), findsNothing);

      await tester.tap(find.text('EN'));
      await tester.pumpAndSettle();

      // Home header removes Search and Favorite icons while keeping EN/ខ្មែរ & Bag
      final homeAppBar = find.descendant(
        of: find.byType(HomeScreen),
        matching: find.byType(AppBar),
      );
      expect(
        find.descendant(
          of: homeAppBar,
          matching: find.byIcon(Icons.search_rounded),
        ),
        findsNothing,
      );
      expect(
        find.descendant(
          of: homeAppBar,
          matching: find.byIcon(Icons.favorite_border_rounded),
        ),
        findsNothing,
      );
      expect(
        find.descendant(
          of: homeAppBar,
          matching: find.byIcon(Icons.favorite_rounded),
        ),
        findsNothing,
      );
      expect(
        find.descendant(
          of: homeAppBar,
          matching: find.byIcon(Icons.shopping_bag_outlined),
        ),
        findsOneWidget,
      );
      // Product cards still keep favorite heart toggles
      expect(find.byIcon(Icons.favorite_border_rounded), findsWidgets);

      // Shop keeps inline search inside body without header Search or Favorite icons
      await tester.tap(find.text('Shop'));
      await tester.pumpAndSettle();
      final shopAppBar = find.descendant(
        of: find.byType(ShopScreen),
        matching: find.byType(AppBar),
      );
      expect(
        find.descendant(
          of: shopAppBar,
          matching: find.byIcon(Icons.search_rounded),
        ),
        findsNothing,
      );
      expect(
        find.descendant(
          of: shopAppBar,
          matching: find.byIcon(Icons.favorite_border_rounded),
        ),
        findsNothing,
      );
      expect(
        find.descendant(
          of: find.byType(ShopScreen),
          matching: find.byType(TextField),
        ),
        findsOneWidget,
      );

      // Navigate across bottom tabs
      await tester.tap(find.text('Bag'));
      await tester.pumpAndSettle();
      expect(find.text('Your bag is empty'), findsOneWidget);

      await tester.tap(find.text('Account'));
      await tester.pumpAndSettle();
      final accountAppBar = find.descendant(
        of: find.byType(AccountScreen),
        matching: find.byType(AppBar),
      );
      expect(
        find.descendant(
          of: accountAppBar,
          matching: find.byIcon(Icons.search_rounded),
        ),
        findsNothing,
      );
      expect(find.text('Sign In'), findsOneWidget);
      expect(find.text('USD'), findsOneWidget);
      expect(find.text('KHR'), findsNothing);
      await tester.tap(find.text('Sign In'));
      await tester.pumpAndSettle();
      expect(find.text('Sign In to NovaTrend'), findsOneWidget);
    });

    testWidgets(
        'KhqrCheckoutView renders compact NBC KHQR card, launches deeplink, and auto-verifies on ABA UAT scan',
        (tester) async {
      Uri? launchedUri;
      var verifyCalls = 0;

      final mockClient = MockClient((request) async {
        if (request.url.path.endsWith('/home')) {
          return _jsonResponse(_sampleHomePayload());
        }
        if (request.url.path.endsWith('/cart')) {
          return _jsonResponse(_emptyCartPayload());
        }
        if (request.url.path.endsWith('/payments/aba-payway/mobile-khqr')) {
          return _jsonResponse({
            'success': true,
            'message': 'ABA KHQR generated',
            'meta': {},
            'data': {
              'provider': 'ABA PayWay',
              'checkout_mode': 'mobile_khqr_deeplink',
              'payment_option': 'abapay_khqr_deeplink',
              'order_number': 'NT-20261206-QRUI1',
              'tran_id': 'NT261206QRUI1',
              'merchant_name': 'NovaTrend Skin',
              'amount': '44.00',
              'currency': 'USD',
              'qr_string': '00020101021229360016abaakhppxxx@abaa5303840540544.006304MOCK',
              'abapay_deeplink': 'abamobilebank://ababank.com?type=payway&tran_id=NT261206QRUI1',
              'play_store': 'https://play.google.com/store/apps/details?id=com.paygo24.ibank',
              'lifetime_minutes': 15,
              'expires_at':
                  DateTime.now().toUtc().add(const Duration(minutes: 15)).toIso8601String(),
            },
          });
        }
        if (request.url.path.endsWith('/payments/aba-payway/verify')) {
          verifyCalls += 1;
          final paid = verifyCalls >= 2;
          return _jsonResponse({
            'success': true,
            'message': paid ? 'Payment verified' : 'Pending',
            'meta': {},
            'data': {
              'order_number': 'NT-20261206-QRUI1',
              'tran_id': 'NT261206QRUI1',
              'state': paid ? 'approved' : 'pending',
              'payment_status': paid ? 'paid' : 'pending',
              'apv': paid ? 'APV-445566' : null,
              'amount': '44.00',
              'currency': 'USD',
              'message': paid ? 'Approved by ABA PayWay sandbox' : 'Pending',
            },
          });
        }
        return _jsonResponse({'success': true, 'data': {}, 'meta': {}});
      });

      final state = AppState(httpClient: mockClient, tokenStorage: _MemoryTokenStorage());
      await state.initialize();

      const order = OrderRecord(
        id: 101,
        orderNumber: 'NT-20261206-QRUI1',
        customerName: 'Dara Sok',
        customerPhone: '+85512999888',
        subtotal: '42.00',
        shippingFee: '2.00',
        grandTotal: '44.00',
        currency: 'USD',
        paymentMethod: 'aba_payway',
        orderStatus: 'pending',
        paymentStatus: 'pending',
      );

      await tester.pumpWidget(
        ChangeNotifierProvider<AppState>.value(
          value: state,
          child: MaterialApp(
            theme: NovaTheme.light(),
            home: KhqrCheckoutView(
              order: order,
              pollInterval: const Duration(milliseconds: 2500),
              celebrationDelay: const Duration(milliseconds: 250),
              onLaunchExternalUri: (uri) async {
                launchedUri = uri;
                return true;
              },
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Minimal official NBC KHQR card + single ABA deep-link CTA (no clutter or status pill)
      expect(find.text('ABA KHQR'), findsOneWidget);
      expect(find.text('KHQR'), findsWidgets);
      expect(find.text('NovaTrend Skin'), findsOneWidget);
      expect(find.text('44.00'), findsOneWidget);
      expect(find.text('USD'), findsOneWidget);
      expect(find.text('Open with ABA Bank'), findsOneWidget);
      expect(find.textContaining(RegExp(r'^(14:\d{2}|15:00)$')), findsOneWidget);
      expect(find.textContaining('Auto-verifying'), findsNothing);
      expect(find.text('Download QR'), findsNothing);
      expect(find.text('Copy KHQR'), findsNothing);
      expect(find.text('Verify Now'), findsNothing);
      expect(find.text('Cancel Payment'), findsNothing);
      expect(find.text('New QR'), findsNothing);
      expect(find.textContaining('Subtotal'), findsNothing);
      expect(find.text('TOTAL:'), findsNothing);
      expect(find.textContaining('Ref '), findsNothing);

      // Tap Open with ABA Bank -> invokes abamobilebank:// deep link (does NOT mark paid client-side)
      await tester.ensureVisible(find.text('Open with ABA Bank'));
      await tester.tap(find.text('Open with ABA Bank'));
      await tester.pump();
      expect(launchedUri?.scheme, 'abamobilebank');
      expect(verifyCalls, 0);

      // Simulate 1st 2.5s silent auto-poll (still pending)
      await tester.pump(const Duration(milliseconds: 2600));
      expect(verifyCalls, 1);
      expect(find.text('ABA KHQR'), findsOneWidget);

      // Simulate 2nd 2.5s auto-poll after scanning in ABA Mobile UAT -> auto shows celebration & opens OrderSuccessScreen
      await tester.pump(const Duration(milliseconds: 2600));
      expect(verifyCalls, 2);
      expect(find.text('Payment Approved!'), findsOneWidget);

      await tester.pump(const Duration(milliseconds: 350));
      await tester.pumpAndSettle();
      expect(find.text('Success'), findsOneWidget);
      expect(find.text('Download Receipt'), findsOneWidget);
      expect(find.text('Continue Shopping'), findsOneWidget);
      expect(find.text('NT-20261206-QRUI1'), findsWidgets);
      expect(find.textContaining('APV-445566'), findsOneWidget);
    });

    testWidgets('CheckoutScreen Close Transaction calls close-transaction API after dismissing KHQR modal',
        (tester) async {
      var closeCalls = 0;

      final populatedCart = {
        'success': true,
        'message': 'Cart retrieved',
        'meta': {},
        'data': {
          'id': 1,
          'user_id': null,
          'guest_token': 'guest-cls-1',
          'items_count': 1,
          'subtotal': '15.50',
          'pricing': {
            'usd': '15.50',
            'khr': '63550',
            'formatted_usd': '\$15.50',
            'formatted_khr': '63,550 ៛',
            'exchange_rate': '4100.0000',
          },
          'items': [
            {
              'id': 11,
              'product_variant_id': 22,
              'quantity': 1,
              'unit_price': '15.50',
              'line_total': '15.50',
              'available_quantity': 50,
              'has_sufficient_stock': true,
              'variant': {
                'id': 22,
                'sku': 'NT-COSRX-SNAIL96-100ML',
                'variant_name': '100ml Standard Bottle',
                'product': {
                  'id': 5,
                  'name': 'Advanced Snail 96 Mucin Essence',
                  'slug': 'snail-essence',
                  'brand_name': 'COSRX',
                },
              },
            },
          ],
        },
      };

      final mockClient = MockClient((request) async {
        if (request.url.path.endsWith('/home')) {
          return _jsonResponse(_sampleHomePayload());
        }
        if (request.url.path.endsWith('/cart')) {
          return _jsonResponse(populatedCart);
        }
        if (request.url.path.endsWith('/checkout')) {
          return _jsonResponse(
            {
              'success': true,
              'message': 'Order placed',
              'meta': {},
              'data': {
                'id': 102,
                'order_number': 'NT-20261207-CLS1',
                'customer': {'name': 'Dara Sok', 'phone': '+85512999888'},
                'shipping_address': {
                  'city_province': 'Phnom Penh',
                  'address_line_1': 'Street 200',
                },
                'financials': {
                  'currency': 'USD',
                  'subtotal': '15.50',
                  'discount_total': '0.00',
                  'shipping_fee': '2.00',
                  'grand_total': '17.50',
                },
                'payment_method': 'aba_payway',
                'order_status': 'pending',
                'payment_status': 'pending',
                'items': [],
                'payments': [
                  {
                    'id': 901,
                    'payment_method': 'aba_payway',
                    'provider': 'aba_payway',
                    'amount': '17.50',
                    'currency': 'USD',
                    'status': 'unpaid',
                    'provider_reference': 'NT261207CLS1',
                  },
                ],
              },
            },
            status: 201,
          );
        }
        if (request.url.path.endsWith('/payments/aba-payway/mobile-khqr')) {
          return _jsonResponse({
            'success': true,
            'message': 'OK',
            'meta': {},
            'data': {
              'provider': 'ABA PayWay',
              'checkout_mode': 'mobile_khqr_deeplink',
              'payment_option': 'abapay_khqr_deeplink',
              'order_number': 'NT-20261207-CLS1',
              'tran_id': 'NT261207CLS1',
              'merchant_name': 'NovaTrend Skin',
              'amount': '17.50',
              'currency': 'USD',
              'qr_string': '00020101021229360016abaakhppxxx@abaa5303840540517.506304MOCK',
              'abapay_deeplink': 'abamobilebank://ababank.com?type=payway&tran_id=NT261207CLS1',
              'lifetime_minutes': 15,
              'expires_at':
                  DateTime.now().toUtc().add(const Duration(minutes: 15)).toIso8601String(),
            },
          });
        }
        if (request.url.path.endsWith('/payments/aba-payway/verify')) {
          return _jsonResponse({
            'success': true,
            'message': 'Pending',
            'meta': {},
            'data': {
              'order_number': 'NT-20261207-CLS1',
              'tran_id': 'NT261207CLS1',
              'state': 'pending',
              'payment_status': 'pending',
              'amount': '17.50',
              'currency': 'USD',
              'message': 'Pending',
            },
          });
        }
        if (request.url.path.endsWith('/payments/aba-payway/close')) {
          closeCalls += 1;
          return _jsonResponse({
            'success': true,
            'message': 'Success!',
            'meta': {},
            'data': {
              'order_number': 'NT-20261207-CLS1',
              'tran_id': 'NT261207CLS1',
              'closed': true,
              'state': 'cancelled',
              'payment_status': 'failed',
              'message': 'Transaction closed at ABA PayWay.',
            },
          });
        }
        return _jsonResponse({'success': true, 'data': {}, 'meta': {}});
      });

      final state = AppState(httpClient: mockClient, tokenStorage: _MemoryTokenStorage());
      await state.initialize();

      await tester.binding.setSurfaceSize(const Size(1200, 900));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(
        ChangeNotifierProvider<AppState>.value(
          value: state,
          child: MaterialApp(
            theme: NovaTheme.light(),
            home: const CheckoutScreen(khqrCelebrationDelay: Duration.zero),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Street & House Address *'), findsNothing);
      await tester.enterText(find.widgetWithText(TextFormField, 'Full Name *'), 'Dara Sok');
      await tester.enterText(find.widgetWithText(TextFormField, 'Phone Number *'), '+85512999888');
      await tester.pumpAndSettle();

      await tester.ensureVisible(find.text('Pay with ABA KHQR'));
      await tester.tap(find.text('Pay with ABA KHQR'));
      await tester.pumpAndSettle();

      await tester.tap(find.byTooltip('Close KHQR checkout'));
      await tester.pumpAndSettle();

      await tester.ensureVisible(find.text('Close Transaction'));
      await tester.tap(find.text('Close Transaction'));
      await tester.pumpAndSettle();
      expect(find.text('Close Open Payment?'), findsOneWidget);

      await tester.tap(find.widgetWithText(ElevatedButton, 'Close Transaction'));
      await tester.pumpAndSettle();
      expect(closeCalls, 1);
    });

    testWidgets(
        'CheckoutScreen mirrors website 2-card layout, opens floating ABA modal on 1 click, shows inline re-open panel on close, and navigates to receipt on approval',
        (tester) async {
      var verifyCount = 0;

      final populatedCart = {
        'success': true,
        'message': 'Cart retrieved',
        'meta': {},
        'data': {
          'id': 1,
          'user_id': null,
          'guest_token': 'guest-chk-1',
          'items_count': 1,
          'subtotal': '15.50',
          'pricing': {
            'usd': '15.50',
            'khr': '63550',
            'formatted_usd': '\$15.50',
            'formatted_khr': '63,550 ៛',
            'exchange_rate': '4100.0000',
          },
          'items': [
            {
              'id': 11,
              'product_variant_id': 22,
              'quantity': 1,
              'unit_price': '15.50',
              'line_total': '15.50',
              'available_quantity': 50,
              'has_sufficient_stock': true,
              'variant': {
                'id': 22,
                'sku': 'NT-COSRX-SNAIL96-100ML',
                'variant_name': '100ml Standard Bottle',
                'product': {
                  'id': 5,
                  'name': 'Advanced Snail 96 Mucin Essence',
                  'slug': 'snail-essence',
                  'brand_name': 'COSRX',
                },
              },
            },
          ],
        },
      };

      var cartCleared = false;
      final mockClient = MockClient((request) async {
        if (request.url.path.endsWith('/home')) {
          return _jsonResponse(_sampleHomePayload());
        }
        if (request.url.path.endsWith('/cart')) {
          return _jsonResponse(cartCleared ? _emptyCartPayload() : populatedCart);
        }
        if (request.url.path.endsWith('/exchange-rate')) {
          return _jsonResponse({
            'success': true,
            'message': 'OK',
            'meta': {},
            'data': {
              'source': 'aba_payway',
              'usd_to_khr_rate': '4085.0000',
            },
          });
        }
        if (request.url.path.endsWith('/checkout')) {
          cartCleared = true;
          return _jsonResponse(
            {
              'success': true,
              'message': 'Order placed',
              'meta': {},
              'data': {
                'id': 200,
                'order_number': 'NT-20261207-WEBFLOW',
                'customer': {'name': 'Sophea Chan', 'phone': '+855 12 888 999'},
                'shipping_address': {
                  'city_province': 'Phnom Penh',
                  'address_line_1': 'Street 240, BKK1',
                },
                'financials': {
                  'currency': 'USD',
                  'subtotal': '15.50',
                  'discount_total': '0.00',
                  'shipping_fee': '2.00',
                  'grand_total': '17.50',
                },
                'payment_method': 'aba_payway',
                'order_status': 'pending',
                'payment_status': 'unpaid',
                'items': [
                  {
                    'id': 1,
                    'product_name': 'Advanced Snail 96 Mucin Essence',
                    'variant_name': '100ml Standard Bottle',
                    'sku': 'NT-COSRX-SNAIL96-100ML',
                    'unit_price': '15.50',
                    'quantity': 1,
                    'line_total': '15.50',
                  },
                ],
                'payments': [
                  {
                    'id': 900,
                    'payment_method': 'aba_payway',
                    'provider': 'aba_payway',
                    'amount': '17.50',
                    'currency': 'USD',
                    'status': 'unpaid',
                    'provider_reference': 'NT261207WEBFLOW',
                  },
                ],
              },
            },
            status: 201,
          );
        }
        if (request.url.path.endsWith('/payments/aba-payway/mobile-khqr')) {
          return _jsonResponse({
            'success': true,
            'message': 'OK',
            'meta': {},
            'data': {
              'provider': 'ABA PayWay',
              'checkout_mode': 'mobile_khqr_deeplink',
              'payment_option': 'abapay_khqr_deeplink',
              'order_number': 'NT-20261207-WEBFLOW',
              'tran_id': 'NT261207WEBFLOW',
              'merchant_name': 'NovaTrend Skin',
              'amount': '17.50',
              'currency': 'USD',
              'qr_string': '00020101021229360016abaakhppxxx@abaa5303840540517.506304FLOW',
              'abapay_deeplink': 'abamobilebank://ababank.com?type=payway&tran_id=NT261207WEBFLOW',
              'lifetime_minutes': 15,
              'expires_at':
                  DateTime.now().toUtc().add(const Duration(minutes: 15)).toIso8601String(),
            },
          });
        }
        if (request.url.path.endsWith('/payments/aba-payway/verify')) {
          verifyCount += 1;
          final approved = verifyCount >= 2;
          return _jsonResponse({
            'success': true,
            'message': approved ? 'Approved' : 'Pending',
            'meta': {},
            'data': {
              'order_number': 'NT-20261207-WEBFLOW',
              'tran_id': 'NT261207WEBFLOW',
              'state': approved ? 'approved' : 'pending',
              'payment_status': approved ? 'paid' : 'pending',
              'apv': approved ? 'APV-889900' : null,
              'amount': '17.50',
              'currency': 'USD',
              'message': approved ? 'Approved' : 'Pending',
            },
          });
        }
        return _jsonResponse({'success': true, 'data': {}, 'meta': {}});
      });

      final state = AppState(httpClient: mockClient, tokenStorage: _MemoryTokenStorage());
      await state.initialize();

      // Use desktop/Chrome viewport size to verify exact 7:5 two-column website layout
      await tester.binding.setSurfaceSize(const Size(1200, 900));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(
        ChangeNotifierProvider<AppState>.value(
          value: state,
          child: MaterialApp(
            theme: NovaTheme.light(),
            home: const CheckoutScreen(khqrCelebrationDelay: Duration.zero),
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Refined title-case headings & 2 clean payment cards
      expect(find.text('1. Shipping Details'), findsOneWidget);
      expect(find.text('2. Payment Method'), findsOneWidget);
      expect(find.text('3. Order Summary'), findsOneWidget);
      expect(find.text('1 item'), findsOneWidget);
      expect(find.text('ABA KHQR'), findsOneWidget);
      expect(find.text('Scan or pay with ABA Mobile & any bank app'), findsOneWidget);
      expect(find.text('Cash on Delivery (COD)'), findsOneWidget);
      expect(find.text('Pay with ABA KHQR'), findsOneWidget);

      // Fill shipping form (street address field intentionally omitted on mobile checkout)
      expect(find.text('Street & House Address *'), findsNothing);
      await tester.enterText(find.widgetWithText(TextFormField, 'Full Name *'), 'Sophea Chan');
      await tester.enterText(
          find.widgetWithText(TextFormField, 'Phone Number *'), '+855 12 888 999');
      await tester.pumpAndSettle();

      // 1-click Pay with ABA KHQR -> opens floating compact KHQR modal over Checkout
      await tester.ensureVisible(find.text('Pay with ABA KHQR'));
      await tester.tap(find.text('Pay with ABA KHQR'));
      await tester.pumpAndSettle();

      expect(find.text('ABA KHQR'), findsWidgets);
      expect(find.text('KHQR'), findsWidgets);
      expect(find.text('Open with ABA Bank'), findsOneWidget);

      // Close modal -> Step 1 collapsed to reserved card & inline Re-open panel visible
      await tester.tap(find.byTooltip('Close KHQR checkout'));
      await tester.pumpAndSettle();

      expect(find.text('Order NT-20261207-WEBFLOW'), findsOneWidget);
      expect(find.text('Re-open ABA KHQR'), findsOneWidget);
      expect(find.text('Verify Payment Status'), findsOneWidget);

      // Verify Payment Status -> approves & transitions to website-aligned OrderSuccessScreen
      await tester.ensureVisible(find.text('Verify Payment Status'));
      await tester.tap(find.text('Verify Payment Status'));
      await tester.pumpAndSettle();

      expect(find.text('Payment Confirmed'), findsOneWidget);
      expect(find.text('Success'), findsOneWidget);
      expect(find.text('Order Status'), findsOneWidget);
      expect(find.text('Payment Status'), findsOneWidget);
      expect(find.text('Verified ABA Details'), findsOneWidget);
      expect(find.text('APV-889900'), findsOneWidget);
      expect(find.text('Download Receipt'), findsOneWidget);
      expect(find.text('Continue Shopping'), findsOneWidget);
    });

    test('computes real discount percentage only when salePrice < sellingPrice', () {
      expect(computeDiscountPercent(sellingPrice: '18.00', salePrice: '15.50'), 14);
      expect(computeDiscountPercent(sellingPrice: '20.00', salePrice: '20.00'), isNull);
      expect(computeDiscountPercent(sellingPrice: '20.00', salePrice: '25.00'), isNull);
      expect(computeDiscountPercent(sellingPrice: '20.00', salePrice: null), isNull);
    });

    testWidgets(
        'renders Home, Shop, Bag, Orders, Account cleanly without RenderFlex overflow across 360px–1200px and Khmer locale',
        (tester) async {
      final mockClient = MockClient((request) async {
        if (request.url.path.endsWith('/home')) {
          return _jsonResponse(_sampleHomePayload());
        }
        if (request.url.path.endsWith('/cart')) {
          return _jsonResponse({
            'success': true,
            'message': 'Cart retrieved',
            'meta': {},
            'data': {
              'id': 1,
              'items_count': 1,
              'subtotal': '15.50',
              'items': [
                {
                  'id': 9,
                  'product_variant_id': 22,
                  'quantity': 1,
                  'unit_price': '15.50',
                  'line_total': '15.50',
                  'available_quantity': 40,
                  'has_sufficient_stock': true,
                  'variant': {
                    'id': 22,
                    'sku': 'NT-COSRX-SNAIL96-100ML',
                    'variant_name': '100ml Standard Bottle',
                    'product': {
                      'id': 5,
                      'name': 'Advanced Snail 96 Mucin Essence [Dev Seed]',
                      'slug': 'advanced-snail-96-mucin-power-essence-sample',
                      'brand_name': 'COSRX (Dev Sample)',
                    },
                  },
                },
              ],
            },
          });
        }
        if (request.url.path.endsWith('/products')) {
          return _jsonResponse({
            'success': true,
            'message': 'Products',
            'data': _sampleHomePayload()['data']['featured_products'],
            'meta': {'current_page': 1, 'last_page': 1, 'total': 1},
          });
        }
        return _jsonResponse({'success': true, 'data': [], 'meta': {}});
      });

      final state = AppState(httpClient: mockClient, tokenStorage: _MemoryTokenStorage());
      await state.initialize();

      const viewports = [
        Size(360, 780),
        Size(375, 812),
        Size(390, 844),
        Size(412, 915),
        Size(600, 900),
        Size(860, 900),
        Size(1200, 900),
      ];

      addTearDown(() => tester.binding.setSurfaceSize(null));

      for (final size in viewports) {
        await tester.binding.setSurfaceSize(size);
        await tester.pumpWidget(NovaTrendApp(appState: state));
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull, reason: 'Home failed at $size');
      }

      // Verify all 5 tabs on compact 360px phone -> zero RenderFlex overflow
      await tester.binding.setSurfaceSize(const Size(360, 780));
      for (final tab in [1, 2, 3, 4]) {
        state.setSelectedTab(tab);
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull, reason: 'Tab $tab failed at 360px');
      }
      state.setSelectedTab(2);
      await tester.pumpAndSettle();
      expect(find.text('COSRX'), findsWidgets);
      expect(find.textContaining('(Dev Sample)'), findsNothing);
      expect(tester.takeException(), isNull);

      // Switch to Khmer (`km`) locale & inspect bottom nav + Home + Account at 360px
      await state.setLanguage('km');
      state.setSelectedTab(0);
      await tester.pumpAndSettle();
      expect(find.text('ទំព័រដើម'), findsOneWidget);
      expect(find.text('កន្ត្រក'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    test('migrates legacy plaintext token into TokenStorage and removes it from SharedPreferences',
        () async {
      SharedPreferences.setMockInitialValues({'nt_access_token': 'legacy-secret-jwt'});
      final secure = _MemoryTokenStorage();
      final mockClient = MockClient((request) async {
        if (request.url.path.endsWith('/home')) return _jsonResponse(_sampleHomePayload());
        if (request.url.path.endsWith('/cart')) return _jsonResponse(_emptyCartPayload());
        if (request.url.path.endsWith('/auth/me')) {
          expect(request.headers['Authorization'], 'Bearer legacy-secret-jwt');
          return _jsonResponse({
            'success': true,
            'data': {'id': 1, 'name': 'Bopha', 'role': 'customer'},
            'meta': {},
          });
        }
        return _jsonResponse({'success': true, 'data': [], 'meta': {}});
      });

      final state = AppState(httpClient: mockClient, tokenStorage: secure);
      await state.initialize();

      final prefs = await SharedPreferences.getInstance();
      expect(prefs.getString('nt_access_token'), isNull);
      expect(await secure.readAccessToken(), 'legacy-secret-jwt');
      expect(state.isAuthenticated, isTrue);

      await state.logout();
      expect(await secure.readAccessToken(), isNull);
      expect(state.isAuthenticated, isFalse);
    });

    test('caches /home payload per origin and retains saved catalog when offline', () async {
      var offline = false;
      final mockClient = MockClient((request) async {
        if (request.url.path.endsWith('/home')) {
          if (offline) return http.Response('offline', 503);
          return _jsonResponse(_sampleHomePayload());
        }
        if (request.url.path.endsWith('/cart')) return _jsonResponse(_emptyCartPayload());
        return _jsonResponse({'success': true, 'data': {}, 'meta': {}});
      });

      final first = AppState(httpClient: mockClient, tokenStorage: _MemoryTokenStorage());
      await first.initialize();
      expect(first.homeData?.featuredProducts.length, 1);
      expect(first.isShowingCachedHome, isFalse);

      // Re-open while offline -> cached catalog hydrates immediately
      offline = true;
      final reopened = AppState(httpClient: mockClient, tokenStorage: _MemoryTokenStorage());
      await reopened.initialize();
      expect(reopened.homeData?.featuredProducts.length, 1);
      expect(reopened.isShowingCachedHome, isTrue);
    });

    testWidgets('cold-start novatrend://payway-callback verifies server-side and opens OrderSuccessScreen',
        (tester) async {
      var verifiedTranId = '';
      final mockClient = MockClient((request) async {
        if (request.url.path.endsWith('/home')) return _jsonResponse(_sampleHomePayload());
        if (request.url.path.endsWith('/cart')) return _jsonResponse(_emptyCartPayload());
        if (request.url.path.endsWith('/payments/aba-payway/verify')) {
          final body = jsonDecode(request.body) as Map<String, dynamic>;
          verifiedTranId = (body['tran_id'] as String?) ?? '';
          return _jsonResponse({
            'success': true,
            'message': 'Approved',
            'meta': {},
            'data': {
              'order_number': 'NT-20261210-COLD1',
              'tran_id': 'NT261210COLD1',
              'state': 'approved',
              'payment_status': 'paid',
              'apv': 'APV-771122',
              'amount': '23.00',
              'currency': 'USD',
              'message': 'Approved',
            },
          });
        }
        if (request.url.path.endsWith('/orders/NT-20261210-COLD1')) {
          return _jsonResponse({
            'success': true,
            'meta': {},
            'data': {
              'id': 301,
              'order_number': 'NT-20261210-COLD1',
              'customer': {'name': 'Sokha'},
              'financials': {
                'currency': 'USD',
                'subtotal': '21.00',
                'shipping_fee': '2.00',
                'grand_total': '23.00',
              },
              'payment_method': 'aba_payway',
              'order_status': 'confirmed',
              'payment_status': 'paid',
              'items': [],
              'payments': [],
            },
          });
        }
        return _jsonResponse({'success': true, 'data': [], 'meta': {}});
      });

      final state = AppState(httpClient: mockClient, tokenStorage: _MemoryTokenStorage());
      await state.initialize();
      await state.savePendingPayWayOrder(
        orderNumber: 'NT-20261210-COLD1',
        tranId: 'NT261210COLD1',
      );

      final deepLinks = NovaDeepLinkService(
        getInitialUriOverride: () async =>
            Uri.parse('novatrend://payway-callback?tran_id=NT261210COLD1'),
      );
      addTearDown(deepLinks.dispose);

      await tester.pumpWidget(NovaTrendApp(appState: state, deepLinkService: deepLinks));
      await tester.pump();
      await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
      await tester.pumpAndSettle();

      expect(verifiedTranId, 'NT261210COLD1');
      expect(state.pendingPayWayOrder, isNull);
      expect(find.text('Success'), findsOneWidget);
      expect(find.text('NT-20261210-COLD1'), findsWidgets);
      expect(find.text('APV-771122'), findsOneWidget);
    });

    testWidgets(
        'AccountScreen shows Continue with Google notice when unconfigured and deep-link auth-callback completes Google exchange',
        (tester) async {
      final secure = _MemoryTokenStorage();
      var exchangedCode = '';
      final mockClient = MockClient((request) async {
        if (request.url.path.endsWith('/home')) return _jsonResponse(_sampleHomePayload());
        if (request.url.path.endsWith('/cart')) return _jsonResponse(_emptyCartPayload());
        if (request.url.path.endsWith('/wishlist')) return _jsonResponse({'success': true, 'data': {'items': []}, 'meta': {}});
        if (request.url.path.endsWith('/auth/google/config')) {
          return _jsonResponse({
            'success': true,
            'meta': {},
            'data': {
              'enabled': false,
              'client_id': null,
              'android_client_id': null,
              'redirect_enabled': false,
              'gmail_only': false,
            },
          });
        }
        if (request.url.path.endsWith('/auth/google/exchange')) {
          final body = jsonDecode(request.body) as Map<String, dynamic>;
          exchangedCode = (body['code'] as String?) ?? '';
          return _jsonResponse({
            'success': true,
            'message': 'Signed in with Google',
            'meta': {},
            'data': {
              'access_token': 'sanctum-mobile-google-jwt',
              'token_type': 'Bearer',
              'is_new_user': true,
              'user': {
                'id': 88,
                'name': 'Malis Dara',
                'email': 'malis.dara@gmail.com',
                'avatar_url': '',
                'auth_provider': 'google',
                'has_google_linked': true,
                'user_type': 'customer',
                'status': 'active',
                'preferred_language': 'en',
                'preferred_currency': 'USD',
              },
            },
          });
        }
        return _jsonResponse({'success': true, 'data': [], 'meta': {}});
      });

      final state = AppState(httpClient: mockClient, tokenStorage: secure);
      await state.initialize();
      state.setSelectedTab(4);

      await tester.binding.setSurfaceSize(const Size(412, 915));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(NovaTrendApp(appState: state));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Sign In'));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Continue with Google'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Continue with Google'));
      await tester.pumpAndSettle();
      expect(find.textContaining('GOOGLE_CLIENT_ID in backend/.env'), findsOneWidget);

      final deepLinks = NovaDeepLinkService(
        getInitialUriOverride: () async =>
            Uri.parse('novatrend://auth-callback?google_code=opaque-mob-code-999'),
      );
      addTearDown(deepLinks.dispose);

      await tester.pumpWidget(
        NovaTrendApp(key: const ValueKey('restarted'), appState: state, deepLinkService: deepLinks),
      );
      await tester.pump();
      await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
      await tester.pumpAndSettle();

      expect(exchangedCode, 'opaque-mob-code-999');
      expect(await secure.readAccessToken(), 'sanctum-mobile-google-jwt');
      expect(state.isAuthenticated, isTrue);
      expect(state.user?.hasGoogleLinked, isTrue);
      expect(find.text('Malis Dara'), findsOneWidget);
      expect(find.text('malis.dara@gmail.com'), findsOneWidget);
    });

    test('ApiConfig provides HTTPS production origin for release APKs', () {
      expect(
        ApiConfig.productionOrigin,
        'https://apinovatrend.lorndavid.online',
      );
      expect(
        ApiConfig.normalizeOrigin('https://apinovatrend.lorndavid.online/api/v1/'),
        'https://apinovatrend.lorndavid.online',
      );
    });

    testWidgets(
        'phone CheckoutScreen shows sticky bottom pay bar without duplicate CTA and OrdersScreen renders purchased items cleanly',
        (tester) async {
      final populatedCart = {
        'success': true,
        'message': 'OK',
        'meta': {},
        'data': {
          'id': 1,
          'user_id': 7,
          'guest_token': null,
          'items_count': 1,
          'subtotal': '18.00',
          'pricing': {
            'usd': '18.00',
            'khr': '73800',
            'formatted_usd': '\$18.00',
            'formatted_khr': '73,800 ៛',
            'exchange_rate': '4100.0000',
          },
          'items': [
            {
              'id': 31,
              'product_variant_id': 42,
              'quantity': 1,
              'unit_price': '18.00',
              'line_total': '18.00',
              'available_quantity': 12,
              'has_sufficient_stock': true,
              'variant': {
                'id': 42,
                'sku': 'NT-SERUM-42',
                'variant_name': '50ml',
                'product': {
                  'id': 9,
                  'name': 'Barrier Repair Serum [Dev Seed]',
                  'slug': 'barrier-repair-serum',
                  'brand_name': 'COSRX',
                },
              },
            },
          ],
        },
      };

      final mockClient = MockClient((request) async {
        if (request.url.path.endsWith('/home')) {
          return _jsonResponse(_sampleHomePayload());
        }
        if (request.url.path.endsWith('/me')) {
          return _jsonResponse({
            'success': true,
            'message': 'OK',
            'meta': {},
            'data': {
              'id': 7,
              'name': 'Sophea Chan',
              'email': 'sophea@gmail.com',
              'phone': '+85512888999',
              'user_type': 'customer',
              'status': 'active',
            },
          });
        }
        if (request.url.path.endsWith('/cart')) {
          return _jsonResponse(populatedCart);
        }
        if (request.url.path.endsWith('/orders')) {
          return _jsonResponse({
            'success': true,
            'message': 'OK',
            'meta': {},
            'data': [
              {
                'id': 88,
                'order_number': 'NT-20261212-PAID01',
                'user_id': 7,
                'is_guest': false,
                'customer': {'name': 'Sophea Chan', 'phone': '+85512888999'},
                'shipping_address': {
                  'city_province': 'Phnom Penh',
                  'address_line_1': 'Street 240',
                },
                'financials': {
                  'currency': 'USD',
                  'subtotal': '18.00',
                  'discount_total': '0.00',
                  'shipping_fee': '2.00',
                  'grand_total': '20.00',
                },
                'payment_method': 'aba_payway',
                'order_status': 'confirmed',
                'payment_status': 'paid',
                'placed_at': '2026-12-12T01:00:00Z',
                'items': [
                  {
                    'id': 501,
                    'product_id': 9,
                    'product_variant_id': 42,
                    'product_slug': 'barrier-repair-serum',
                    'product_name': 'Barrier Repair Serum [Dev Seed]',
                    'variant_name': '50ml',
                    'sku': 'NT-SERUM-42',
                    'unit_price': '18.00',
                    'quantity': 1,
                    'line_total': '18.00',
                  },
                ],
                'payments': [],
              },
            ],
          });
        }
        return _jsonResponse({'success': true, 'data': [], 'meta': {}});
      });

      final secure = _MemoryTokenStorage();
      await secure.writeAccessToken('test-token');
      final state = AppState(httpClient: mockClient, tokenStorage: secure);
      await state.initialize();

      await tester.binding.setSurfaceSize(const Size(390, 844));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      // Verify phone CheckoutScreen uses a single sticky CTA bar with total
      await tester.pumpWidget(
        ChangeNotifierProvider<AppState>.value(
          value: state,
          child: MaterialApp(
            theme: NovaTheme.light(),
            home: const CheckoutScreen(khqrCelebrationDelay: Duration.zero),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Pay with ABA KHQR'), findsOneWidget);
      expect(find.text('\$19.50'), findsWidgets);

      // Verify OrdersScreen displays purchased items cleanly
      await tester.pumpWidget(
        ChangeNotifierProvider<AppState>.value(
          value: state,
          child: MaterialApp(
            theme: NovaTheme.light(),
            home: const OrdersScreen(enableLivePolling: false),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('NT-20261212-PAID01'), findsOneWidget);
      expect(find.text('Barrier Repair Serum'), findsOneWidget);
      expect(find.text('50ml × 1'), findsOneWidget);
    });

    testWidgets(
        'persists recently viewed & guest recent orders, renders Bag routine shelf and Account Care & Store Guide',
        (tester) async {
      final homePayload = _sampleHomePayload();
      // Add a second distinct featured product so Bag routine suggestions have an item not in bag
      (homePayload['data']['featured_products'] as List).add({
        'id': 6,
        'name': 'Anthelios UVmune 400 Invisible Fluid SPF50+',
        'slug': 'anthelios-uvmune-400-invisible-fluid-spf50-sample',
        'country_of_origin': 'France',
        'brand': {'id': 2, 'name': 'La Roche-Posay', 'slug': 'la-roche-posay'},
        'variants': [
          {
            'id': 25,
            'product_id': 6,
            'sku': 'NT-LRP-SPF50',
            'variant_name': '50ml Fluid',
            'selling_price': '21.00',
            'effective_price': '21.00',
            'in_stock': true,
            'available_quantity': 15,
            'is_active': true,
          },
        ],
        'images': [],
      });

      final mockClient = MockClient((request) async {
        if (request.url.path.endsWith('/home')) return _jsonResponse(homePayload);
        if (request.url.path.endsWith('/cart')) {
          return _jsonResponse({
            'success': true,
            'message': 'OK',
            'meta': {},
            'data': {
              'id': 1,
              'items_count': 1,
              'subtotal': '15.50',
              'items': [
                {
                  'id': 9,
                  'product_variant_id': 22,
                  'quantity': 1,
                  'unit_price': '15.50',
                  'line_total': '15.50',
                  'available_quantity': 40,
                  'has_sufficient_stock': true,
                  'variant': {
                    'id': 22,
                    'sku': 'NT-COSRX-SNAIL96-100ML',
                    'variant_name': '100ml Standard Bottle',
                    'product': {
                      'id': 5,
                      'name': 'Advanced Snail 96 Mucin Essence',
                      'slug': 'advanced-snail-96-mucin-power-essence-sample',
                      'brand_name': 'COSRX',
                    },
                  },
                },
              ],
            },
          });
        }
        if (request.url.path.endsWith('/orders/NT-20261214-GUEST1/tracking')) {
          return _jsonResponse({
            'success': true,
            'message': 'OK',
            'meta': {},
            'data': {
              'order_number': 'NT-20261214-GUEST1',
              'payment_status': 'paid',
              'order_status': 'confirmed',
              'payment_method': 'aba_payway',
              'grand_total': '17.50',
              'timeline': [],
              'items': [],
            },
          });
        }
        if (request.url.path.endsWith('/products')) {
          return _jsonResponse({
            'success': true,
            'message': 'OK',
            'data': homePayload['data']['featured_products'],
            'meta': {'current_page': 1, 'last_page': 1, 'total': 2},
          });
        }
        return _jsonResponse({'success': true, 'data': [], 'meta': {}});
      });

      final state = AppState(
        httpClient: mockClient,
        tokenStorage: _MemoryTokenStorage(),
      );
      await state.initialize();
      await state.recordRecentlyViewed(state.homeData!.featuredProducts.first);
      await state.recordRecentOrder(
        orderNumber: 'NT-20261214-GUEST1',
        grandTotal: '17.50',
        paymentMethod: 'aba_payway',
        paymentStatus: 'paid',
        orderStatus: 'confirmed',
      );

      await tester.binding.setSurfaceSize(const Size(390, 844));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(NovaTrendApp(appState: state));
      await tester.pumpAndSettle();

      // Scroll down Home on 390x844 phone -> Recently Viewed visible (Skin Type moved to Shop)
      expect(find.text('Shop by Skin Type'), findsNothing);
      await tester.dragFrom(const Offset(195, 620), const Offset(0, -820));
      await tester.pumpAndSettle();
      expect(find.text('Recently Viewed'), findsOneWidget);

      // Verify Shop hosts the moved Shop by Skin Type grid cleanly
      state.setSelectedTab(1);
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text('Shop by Skin Type'),
        220,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pumpAndSettle();
      expect(find.text('Shop by Skin Type'), findsOneWidget);

      // Bag shows Cambodia delivery assurance & Complete Your Routine without noisy swipe text
      state.setSelectedTab(2);
      await tester.pumpAndSettle();
      expect(find.text('Complete Your Routine'), findsOneWidget);
      expect(find.text('Swipe an item left or tap × to remove'), findsNothing);

      // Orders shows guest device recent chip & compact sign-in prompt
      state.setSelectedTab(3);
      await tester.pumpAndSettle();
      expect(find.text('Recent on this device'), findsOneWidget);
      expect(find.text('NT-20261214-GUEST1'), findsOneWidget);

      // Account shows clean consumer preferences & Care & Store Guide
      state.setSelectedTab(4);
      await tester.pumpAndSettle();
      await tester.dragFrom(const Offset(195, 620), const Offset(0, -520));
      await tester.pumpAndSettle();
      expect(find.text('Care & Store Guide'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets(
        'renders clinical story strip, ingredient underline tabs, Add to Bag card CTA and Track your order row',
        (tester) async {
      final homePayload = _sampleHomePayload();
      (homePayload['data']['featured_products'] as List).add({
        'id': 6,
        'name': 'Anthelios UVmune 400 Invisible Fluid SPF50+',
        'slug': 'anthelios-uvmune-400-invisible-fluid-spf50-sample',
        'country_of_origin': 'France',
        'brand': {'id': 2, 'name': 'La Roche-Posay', 'slug': 'la-roche-posay'},
        'details': {
          'skin_concerns': ['Sun Protection'],
          'benefits': ['Broad-spectrum UV shield'],
        },
        'variants': [
          {
            'id': 25,
            'product_id': 6,
            'sku': 'NT-LRP-SPF50',
            'variant_name': '50ml Fluid',
            'selling_price': '21.00',
            'effective_price': '21.00',
            'in_stock': true,
            'available_quantity': 15,
            'is_active': true,
          },
        ],
        'images': [],
      });

      final mockClient = MockClient((request) async {
        if (request.url.path.endsWith('/home')) return _jsonResponse(homePayload);
        if (request.url.path.endsWith('/products')) {
          return _jsonResponse({
            'success': true,
            'message': 'Products',
            'data': homePayload['data']['featured_products'],
            'meta': {'current_page': 1, 'last_page': 1, 'total': 2},
          });
        }
        if (request.url.path.endsWith('/cart')) return _jsonResponse(_emptyCartPayload());
        return _jsonResponse({'success': true, 'data': [], 'meta': {}});
      });

      final state = AppState(
        httpClient: mockClient,
        tokenStorage: _MemoryTokenStorage(),
      );
      await state.initialize();

      await tester.binding.setSurfaceSize(const Size(390, 844));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(NovaTrendApp(appState: state));
      await tester.pumpAndSettle();

      // Top circular category/concern strip
      expect(find.text('All'), findsOneWidget);
      expect(find.text('Hydration'), findsOneWidget);
      expect(find.text('Shop by Skin Type'), findsNothing);

      // Scroll to Best Sellers clinical cards & centered Explore all button
      await tester.scrollUntilVisible(
        find.text('Best Sellers'),
        220,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pumpAndSettle();
      await tester.dragFrom(const Offset(195, 620), const Offset(0, -340));
      await tester.pumpAndSettle();

      expect(find.text('Sun Protection'), findsWidgets);
      expect(find.text('Add to Bag'), findsWidgets);
      expect(find.text('Explore all'), findsWidgets);

      // Scroll down to Shop by Product Type underline tabs (`Serums`, `Sunscreen`, ...)
      await tester.scrollUntilVisible(
        find.text('Shop by Product Type'),
        220,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pumpAndSettle();

      await tester.tap(find.text('Sunscreen'));
      await tester.pumpAndSettle();
      expect(find.text('View all'), findsWidgets);
      expect(find.text('Anthelios UVmune 400 Invisible Fluid SPF50+'), findsWidgets);

      // Scroll down to Shop by Ingredients & test underline tab switching
      await tester.scrollUntilVisible(
        find.text('Shop by Ingredients'),
        220,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pumpAndSettle();

      await tester.tap(find.text('UV / SPF'));
      await tester.pumpAndSettle();
      expect(find.text('Anthelios UVmune 400 Invisible Fluid SPF50+'), findsWidgets);

      // Scroll to Shop by Concern square tiles
      await tester.scrollUntilVisible(
        find.text('Shop by Concern'),
        220,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pumpAndSettle();
      expect(find.text('Acne Control'), findsOneWidget);

      // Switch to Shop tab and verify Minimalist All Products banner, 3x3 mosaic, and Skin Type grid
      state.setSelectedTab(1);
      await tester.pumpAndSettle();
      expect(find.text('All Products'), findsOneWidget);
      expect(find.text('UV Protection'), findsOneWidget);
      expect(find.text('Serums'), findsWidgets);

      await tester.scrollUntilVisible(
        find.text('Daily Balance'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pumpAndSettle();
      expect(find.text('Oily Skin'), findsOneWidget);
      expect(find.text('Daily Balance'), findsOneWidget);

      // Scroll back slightly so the row-1 Oily Skin card clears the pinned AppBar
      await tester.drag(find.byType(CustomScrollView).last, const Offset(0, 180));
      await tester.pumpAndSettle();

      // Tapping a Shop Skin Type tile applies filter & reveals removable filter chip
      await tester.tap(find.text('Oily Skin'));
      await tester.pumpAndSettle();
      expect(find.text('Oily'), findsOneWidget);

      // Account hairline Track your order row routes straight to Orders tab
      state.setSelectedTab(4);
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text('Track your order'),
        220,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pumpAndSettle();

      await tester.tap(find.text('Track your order'));
      await tester.pumpAndSettle();
      expect(state.selectedTab, 3);
      expect(tester.takeException(), isNull);
    });

    testWidgets(
        'OrdersScreen renders 4-stage tracking stepper, smart milestone labels without FEFO jargon, and filtered empty reset at 360px',
        (tester) async {
      final secure = _MemoryTokenStorage();
      await secure.writeAccessToken('orders-user-token');

      final mockClient = MockClient((request) async {
        if (request.url.path.endsWith('/home')) return _jsonResponse(_sampleHomePayload());
        if (request.url.path.endsWith('/cart')) return _jsonResponse(_emptyCartPayload());
        if (request.url.path.endsWith('/me')) {
          return _jsonResponse({
            'success': true,
            'message': 'OK',
            'data': {
              'id': 7,
              'name': 'Sokha',
              'email': 'sokha@gmail.com',
              'phone': '012345678',
              'user_type': 'customer',
              'status': 'active',
            },
            'meta': {},
          });
        }
        if (request.url.path.endsWith('/orders')) {
          return _jsonResponse({
            'success': true,
            'message': 'OK',
            'meta': {},
            'data': [
              {
                'id': 42,
                'order_number': 'NT-20261214-C7EJPS',
                'customer_name': 'Sokha',
                'customer_phone': '012345678',
                'shipping_address': {
                  'address_line_1': 'Phnom Penh',
                  'city_province': 'Phnom Penh',
                },
                'financials': {
                  'subtotal': '32.00',
                  'discount_total': '0.00',
                  'shipping_fee': '2.00',
                  'grand_total': '34.00',
                  'currency': 'USD',
                },
                'payment_method': 'aba_payway',
                'payment_status': 'paid',
                'order_status': 'pending',
                'placed_at': '2026-12-14T06:40:00Z',
                'items': [
                  {
                    'id': 1,
                    'product_id': 6,
                    'product_variant_id': 25,
                    'product_name': 'Anthelios UVmune 400 Invisible Fluid',
                    'variant_name': '50ml Invisible Fluid',
                    'sku': 'NT-LRP-50ML',
                    'unit_price': '21.00',
                    'quantity': 1,
                    'line_total': '21.00',
                  },
                ],
                'payments': [],
              },
            ],
          });
        }
        if (request.url.path.endsWith('/orders/NT-20261214-C7EJPS/tracking')) {
          return _jsonResponse({
            'success': true,
            'message': 'OK',
            'meta': {},
            'data': {
              'order_number': 'NT-20261214-C7EJPS',
              'payment_status': 'paid',
              'order_status': 'pending',
              'payment_method': 'aba_payway',
              'financials': {'grand_total': '34.00', 'currency': 'USD'},
              'placed_at': '2026-12-14T06:40:00Z',
              'items': [],
              'order_timeline': [
                {
                  'from_status': null,
                  'to_status': 'pending',
                  'comment': 'Order placed and inventory reserved via FEFO.',
                  'timestamp': '2026-12-14T06:40:00Z',
                },
                {
                  'from_status': 'pending',
                  'to_status': 'pending',
                  'comment':
                      'ABA PayWay payment verified (\$34.00 USD • Ref: NT2612140640359CON • APV: 212140).',
                  'timestamp': '2026-12-14T06:41:00Z',
                },
              ],
            },
          });
        }
        return _jsonResponse({'success': true, 'data': [], 'meta': {}});
      });

      final state = AppState(httpClient: mockClient, tokenStorage: secure);
      await state.initialize();

      await tester.binding.setSurfaceSize(const Size(360, 780));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(
        ChangeNotifierProvider<AppState>.value(
          value: state,
          child: MaterialApp(
            theme: NovaTheme.light(),
            home: const OrdersScreen(enableLivePolling: false),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('NT-20261214-C7EJPS'), findsOneWidget);
      expect(find.text('Payment:'), findsOneWidget);
      expect(find.text('Order:'), findsOneWidget);

      // Tap Track to verify 4-stage stepper + smart milestone normalization
      await tester.tap(find.text('Track').last);
      await tester.pumpAndSettle();

      expect(find.text('Placed'), findsOneWidget);
      expect(find.text('Confirmed'), findsOneWidget);
      expect(find.text('Shipped'), findsOneWidget);
      expect(find.text('Delivered'), findsWidgets);
      expect(find.text('Order Placed'), findsOneWidget);
      expect(find.text('Payment Verified'), findsOneWidget);
      expect(find.textContaining('FEFO'), findsNothing);
      expect(find.text('Order placed and skincare stock reserved.'), findsOneWidget);

      // Scroll down to Order History filter tabs after tracking panel expanded
      await tester.scrollUntilVisible(
        find.text('Active'),
        180,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pumpAndSettle();
      final filterScroller = find.byType(SingleChildScrollView).last;
      await tester.drag(filterScroller, const Offset(-140, 0));
      await tester.pumpAndSettle();
      final deliveredTab = find.text('Delivered').last;
      await tester.tap(deliveredTab);
      await tester.pumpAndSettle();
      expect(find.text('No matching orders in this filter'), findsOneWidget);

      await tester.ensureVisible(find.text('Show all orders'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Show all orders'));
      await tester.pumpAndSettle();
      expect(find.text('NT-20261214-C7EJPS'), findsWidgets);
      expect(tester.takeException(), isNull);
    });

    testWidgets(
        'parses full CMS payload (banners, home_sections, bilingual pages) and renders dynamic HomeScreen',
        (tester) async {
      final homeJson = {
        'banners': [
          {
            'id': 88,
            'title': 'Synced Clinical Glow',
            'badge_text': 'DERM CMS LIVE',
            'subtitle': 'Edited from Admin Studio',
            'highlight_text': 'Centella B5 Complex',
            'image_url': 'https://cdn.example.com/hero.jpg',
            'link_url': '/shop?category=serums-essences',
            'cta_label': 'Discover Now',
            'text_alignment': 'left',
            'show_text_overlay': true,
            'overlay_opacity': 55,
            'position': 'home_hero',
            'sort_order': 1,
          },
          {
            'id': 89,
            'title': '',
            'image_url': 'https://cdn.example.com/graphic-only.jpg',
            'link_url': '/shop',
            'text_alignment': 'image_only',
            'show_text_overlay': false,
            'overlay_opacity': 0,
            'position': 'home_hero',
            'sort_order': 2,
          },
        ],
        'cms': {
          'announcement_text': 'Botanical Flash Offer Live',
          'announcement_text_km': '',
          'closing_tag': 'PURE CARE',
          'closing_headline': 'Daily calm from Admin CMS.',
          'home_sections': [
            {'key': 'hero', 'visible': true, 'title': '', 'subtitle': ''},
            {'key': 'promise', 'visible': true, 'title': '', 'subtitle': ''},
            {'key': 'brands', 'visible': true, 'title': 'Partner Labs CMS', 'subtitle': ''},
          ],
        },
        'featured_brands': [
          {
            'id': 1,
            'name': 'COSRX',
            'slug': 'cosrx',
            'country': 'South Korea',
          },
        ],
        'categories': const [],
        'featured_products': const [],
        'new_arrivals': const [],
        'currency_info': {'usd_to_khr_rate': '4100.0000'},
      };

      final state = AppState(
        httpClient: MockClient((req) async {
          if (req.url.path.endsWith('/home')) {
            return _jsonResponse({'success': true, 'data': homeJson});
          }
          if (req.url.path.endsWith('/pages/shipping')) {
            return _jsonResponse({
              'success': true,
              'data': {
                'id': 2,
                'slug': 'shipping',
                'eyebrow': 'COURIER',
                'title': 'Live Delivery Guide',
                'title_km': 'គោលការណ៍ដឹកជញ្ជូន',
                'content': 'Same-day Phnom Penh shipping.',
                'content_km': 'ដឹកជញ្ជូនថ្ងៃដដែល។',
                'is_published': true,
              },
            });
          }
          return _jsonResponse({'success': true, 'data': {}});
        }),
        tokenStorage: _MemoryTokenStorage(),
      );
      await state.loadHome();
      final page = await state.loadCmsPage('shipping');
      expect(page?.localizedTitle(isKhmer: true), 'គោលការណ៍ដឹកជញ្ជូន');
      expect(state.homeData?.banners.last.showTextOverlay, isFalse);

      await tester.pumpWidget(
        ChangeNotifierProvider<AppState>.value(
          value: state,
          child: MaterialApp(
            theme: NovaTheme.light(),
            home: const Scaffold(body: HomeScreen()),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Botanical Flash Offer Live'), findsOneWidget);
      expect(find.text('Synced Clinical Glow'), findsOneWidget);
      expect(find.text('DERM CMS LIVE'), findsOneWidget);
      expect(find.text('Discover Now'), findsOneWidget);
      await tester.scrollUntilVisible(
        find.text('PURE CARE'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pumpAndSettle();
      expect(find.text('Partner Labs CMS'), findsOneWidget);
      expect(find.text('PURE CARE'), findsOneWidget);
      expect(find.text('Daily calm from Admin CMS.'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets(
      'CheckoutShippingSection renders J&T & Vireak Buntham (\$1.50) and AdminOrdersTab supports Confirm/Cancel',
      (tester) async {
        String? pickedCourier;
        final nameCtrl = TextEditingController();
        final phoneCtrl = TextEditingController();
        final emailCtrl = TextEditingController();
        final notesCtrl = TextEditingController();

        await tester.pumpWidget(
          MaterialApp(
            theme: NovaTheme.light(),
            home: Scaffold(
              body: SingleChildScrollView(
                child: CheckoutShippingSection(
                  isTwoColForm: false,
                  savedAddresses: const [],
                  selectedAddressId: null,
                  selectedProvince: 'Phnom Penh',
                  showNotes: false,
                  nameController: nameCtrl,
                  phoneController: phoneCtrl,
                  emailController: emailCtrl,
                  notesController: notesCtrl,
                  selectedCourierCode: 'jnt_cambodia',
                  onSelectCourier: (code) => pickedCourier = code,
                  onSelectAddress: (_) {},
                  onSelectProvince: (_) {},
                  onShowNotes: () {},
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('J&T Express Cambodia'), findsOneWidget);
        expect(find.text('Vireak Buntham Express'), findsOneWidget);
        expect(find.text('\$1.50'), findsNWidgets(2));

        await tester.ensureVisible(find.text('Vireak Buntham Express'));
        await tester.tap(find.text('Vireak Buntham Express'));
        await tester.pump();
        expect(pickedCourier, 'vireak_buntham');

        nameCtrl.dispose();
        phoneCtrl.dispose();
        emailCtrl.dispose();
        notesCtrl.dispose();

        // AdminOrdersTab 1-tap Confirm & Cancel on pending orders
        OrderRecord? actedOrder;
        String? actedStatus;
        final pendingOrder = OrderRecord.fromJson({
          'id': 55,
          'order_number': 'NT-20261216-MOB55',
          'customer': {'name': 'Sokha Chan'},
          'financials': {
            'subtotal': '15.50',
            'shipping_fee': '1.50',
            'grand_total': '17.00',
            'currency': 'USD',
          },
          'delivery_provider': {
            'id': 2,
            'code': 'vireak_buntham',
            'name': 'Vireak Buntham Express',
            'shipping_fee': '1.50',
          },
          'payment_method': 'cod',
          'order_status': 'pending',
          'payment_status': 'pending',
        });

        await tester.pumpWidget(
          MaterialApp(
            theme: NovaTheme.light(),
            home: Scaffold(
              body: AdminOrdersTab(
                orders: [pendingOrder],
                onRefresh: () async {},
                onUpdateOrderStatus: (ord, st) {
                  actedOrder = ord;
                  actedStatus = st;
                },
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.textContaining('Vireak Buntham Express'), findsOneWidget);
        await tester.tap(find.text('Confirm'));
        await tester.pump();
        expect(actedOrder?.orderNumber, 'NT-20261216-MOB55');
        expect(actedStatus, 'confirmed');
      },
    );
  });
}

class _MemoryTokenStorage implements TokenStorage {
  String? _token;

  @override
  Future<void> deleteAccessToken() async => _token = null;

  @override
  Future<String?> readAccessToken() async => _token;

  @override
  Future<void> writeAccessToken(String token) async => _token = token;
}

import 'dart:convert';
import 'package:dart_payway/dart_payway.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:novatrend_mobile/app/nova_app.dart';
import 'package:novatrend_mobile/core/config/api_config.dart';
import 'package:novatrend_mobile/core/theme/app_theme.dart';
import 'package:novatrend_mobile/core/utils/formatters.dart';
import 'package:novatrend_mobile/models/cart_order_models.dart';
import 'package:novatrend_mobile/models/user_admin_models.dart';
import 'package:novatrend_mobile/providers/app_state.dart';
import 'package:novatrend_mobile/screens/checkout/checkout_screen.dart';
import 'package:novatrend_mobile/screens/checkout/khqr_checkout_sheet.dart';
import 'package:novatrend_mobile/services/payway_sdk_adapter.dart';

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
  GoogleFonts.config.allowRuntimeFetching = false;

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

      final state = AppState(httpClient: mockClient);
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

      final state = AppState(httpClient: mockClient);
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

      final state = AppState(httpClient: mockClient);
      await state.initialize();

      await tester.pumpWidget(NovaTrendApp(appState: state));
      await tester.pumpAndSettle();

      // Website-matching editorial hero renders with zero overflow
      expect(find.textContaining('SCIENCE-DRIVEN'), findsOneWidget);
      expect(find.text('NOVATREND SKIN'), findsOneWidget);
      expect(find.text('PANTHENOL (VITAMIN B5)'), findsOneWidget);

      // Scroll down to featured products carousel and verify cleaned catalog labels & live pricing
      await tester.scrollUntilVisible(
        find.text('Advanced Snail 96 Mucin Essence'),
        220,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pumpAndSettle();

      expect(find.text('Advanced Snail 96 Mucin Essence'), findsOneWidget);
      expect(find.textContaining('[Dev Seed]'), findsNothing);
      expect(find.text('\$15.50'), findsOneWidget);

      // Currency switch USD -> KHR updates displayed product price
      await tester.tap(find.text('USD'));
      await tester.pumpAndSettle();
      expect(find.text('KHR'), findsOneWidget);
      expect(find.text('63,550 ៛'), findsOneWidget);

      // Navigate across bottom tabs
      await tester.tap(find.text('Bag'));
      await tester.pumpAndSettle();
      expect(find.text('Your bag is empty'), findsOneWidget);

      await tester.tap(find.text('Account'));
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

      final state = AppState(httpClient: mockClient);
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

      // Official compact NBC KHQR card elements, live auto-verify pill & pinned bar
      expect(find.text('Pay with ABA KHQR'), findsOneWidget);
      expect(find.text('KHQR'), findsWidgets);
      expect(find.text('NovaTrend Skin'), findsOneWidget);
      expect(find.text('44.00'), findsOneWidget);
      expect(find.text('USD'), findsOneWidget);
      expect(find.text('Auto-verifying · Scan with ABA Mobile'), findsOneWidget);
      expect(find.text('Download QR'), findsOneWidget);
      expect(find.text('Copy KHQR'), findsOneWidget);
      expect(find.text('Verify Now'), findsOneWidget);
      expect(find.text('OPEN ABA MOBILE APP'), findsOneWidget);
      expect(find.text('Cancel Payment'), findsOneWidget);
      expect(find.textContaining('Subtotal \$42.00'), findsOneWidget);
      expect(find.text('TOTAL:'), findsOneWidget);
      expect(find.text('44.00 USD'), findsOneWidget);
      expect(find.textContaining(RegExp(r'^(14:\d{2}|15:00)$')), findsOneWidget);

      // Tap Open ABA Mobile App -> invokes abamobilebank:// deep link (does NOT mark paid client-side)
      await tester.ensureVisible(find.text('OPEN ABA MOBILE APP'));
      await tester.tap(find.text('OPEN ABA MOBILE APP'));
      await tester.pump();
      expect(launchedUri?.scheme, 'abamobilebank');
      expect(verifyCalls, 0);

      // Simulate 1st 2.5s auto-poll (still pending)
      await tester.pump(const Duration(milliseconds: 2600));
      expect(verifyCalls, 1);
      expect(find.text('Pay with ABA KHQR'), findsOneWidget);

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

    testWidgets('KhqrCheckoutView Cancel Payment calls close-transaction API after confirmation',
        (tester) async {
      var closeCalls = 0;

      final mockClient = MockClient((request) async {
        if (request.url.path.endsWith('/home')) {
          return _jsonResponse(_sampleHomePayload());
        }
        if (request.url.path.endsWith('/cart')) {
          return _jsonResponse(_emptyCartPayload());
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

      final state = AppState(httpClient: mockClient);
      await state.initialize();

      const order = OrderRecord(
        id: 102,
        orderNumber: 'NT-20261207-CLS1',
        customerName: 'Dara Sok',
        customerPhone: '+85512999888',
        subtotal: '15.50',
        shippingFee: '2.00',
        grandTotal: '17.50',
        currency: 'USD',
        paymentMethod: 'aba_payway',
        orderStatus: 'pending',
        paymentStatus: 'pending',
      );

      final initialSession = PayWayMobileKhqrSession(
        provider: 'ABA PayWay',
        checkoutMode: 'mobile_khqr_deeplink',
        paymentOption: 'abapay_khqr_deeplink',
        orderNumber: 'NT-20261207-CLS1',
        tranId: 'NT261207CLS1',
        merchantName: 'NovaTrend Skin',
        amount: '17.50',
        currency: 'USD',
        qrString: '00020101021229360016abaakhppxxx@abaa5303840540517.506304MOCK',
        abapayDeeplink: 'abamobilebank://ababank.com?type=payway&tran_id=NT261207CLS1',
        lifetimeMinutes: 15,
        expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 15)).toIso8601String(),
      );

      await tester.pumpWidget(
        ChangeNotifierProvider<AppState>.value(
          value: state,
          child: MaterialApp(
            theme: NovaTheme.light(),
            home: KhqrCheckoutView(
              order: order,
              initialSession: initialSession,
              enablePolling: false,
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.ensureVisible(find.text('Cancel Payment'));
      await tester.tap(find.text('Cancel Payment'));
      await tester.pumpAndSettle();
      expect(find.text('Cancel & Close Payment?'), findsOneWidget);

      await tester.tap(find.text('Close Payment'));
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

      final state = AppState(httpClient: mockClient);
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

      // Exact website headings & 2 clean payment cards
      expect(find.text('1. SHIPPING DETAILS'), findsOneWidget);
      expect(find.text('2. PAYMENT METHOD'), findsOneWidget);
      expect(find.text('3. ORDER SUMMARY'), findsOneWidget);
      expect(find.text('1 item'), findsOneWidget);
      expect(find.text('ABA KHQR'), findsOneWidget);
      expect(find.text('Scan or pay with ABA Mobile & any bank app'), findsOneWidget);
      expect(find.text('Cash on Delivery (COD)'), findsOneWidget);
      expect(find.text('PAY WITH ABA KHQR'), findsOneWidget);

      // Fill shipping form
      await tester.enterText(find.widgetWithText(TextFormField, 'Full Name *'), 'Sophea Chan');
      await tester.enterText(
          find.widgetWithText(TextFormField, 'Phone Number *'), '+855 12 888 999');
      await tester.enterText(
          find.widgetWithText(TextFormField, 'Street & House Address *'), 'Street 240, BKK1');
      await tester.pumpAndSettle();

      // 1-click PAY WITH ABA KHQR -> opens floating compact KHQR modal over Checkout
      await tester.ensureVisible(find.text('PAY WITH ABA KHQR'));
      await tester.tap(find.text('PAY WITH ABA KHQR'));
      await tester.pumpAndSettle();

      expect(find.text('Pay with ABA KHQR'), findsOneWidget);
      expect(find.text('KHQR'), findsWidgets);
      expect(find.text('Download QR'), findsOneWidget);

      // Close modal -> Step 1 collapsed to reserved card & inline Re-open panel visible
      await tester.tap(find.byTooltip('Close KHQR checkout'));
      await tester.pumpAndSettle();

      expect(find.text('Order NT-20261207-WEBFLOW'), findsOneWidget);
      expect(find.text('RE-OPEN ABA KHQR'), findsOneWidget);
      expect(find.text('Verify Payment Status'), findsOneWidget);

      // Verify Payment Status -> approves & transitions to website-aligned OrderSuccessScreen
      await tester.ensureVisible(find.text('Verify Payment Status'));
      await tester.tap(find.text('Verify Payment Status'));
      await tester.pumpAndSettle();

      expect(find.text('Success'), findsOneWidget);
      expect(find.text('Order Status'), findsOneWidget);
      expect(find.text('Payment Status'), findsOneWidget);
      expect(find.text('APV-889900'), findsOneWidget);
      expect(find.text('Download Receipt'), findsOneWidget);
      expect(find.text('Continue Shopping'), findsOneWidget);
    });
  });
}

import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:provider/provider.dart';
import '../core/l10n/nova_strings.dart';
import '../core/services/deep_link_service.dart';
import '../core/theme/app_theme.dart';
import '../core/utils/formatters.dart';
import '../core/utils/web_callback_helper.dart';
import '../models/cart_order_models.dart';
import '../providers/app_state.dart';
import '../screens/account/account_screen.dart';
import '../screens/cart/cart_screen.dart';
import '../screens/checkout/khqr_checkout_sheet.dart';
import '../screens/checkout/order_success_screen.dart';
import '../screens/home/home_screen.dart';
import '../screens/orders/orders_screen.dart';
import '../screens/shop/shop_screen.dart';
import '../widgets/navigation/nova_bottom_navigation.dart';

class NovaTrendApp extends StatefulWidget {
  const NovaTrendApp({
    super.key,
    required this.appState,
    this.deepLinkService,
  });

  final AppState appState;
  final NovaDeepLinkService? deepLinkService;

  @override
  State<NovaTrendApp> createState() => _NovaTrendAppState();
}

class _NovaTrendAppState extends State<NovaTrendApp> with WidgetsBindingObserver {
  final GlobalKey<NavigatorState> _navigatorKey = GlobalKey<NavigatorState>();
  final GlobalKey<ScaffoldMessengerState> _messengerKey =
      GlobalKey<ScaffoldMessengerState>();

  late final NovaDeepLinkService _deepLinks;
  late final bool _ownsDeepLinkService;
  StreamSubscription<PayWayCallbackPayload>? _deepLinkSub;
  StreamSubscription<GoogleAuthCallbackPayload>? _googleAuthSub;
  bool _handlingCallback = false;
  bool _handlingGoogleAuth = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _ownsDeepLinkService = widget.deepLinkService == null;
    _deepLinks = widget.deepLinkService ?? NovaDeepLinkService();
    _deepLinkSub = _deepLinks.payWayCallbacks.listen(_handlePayWayCallback);
    _googleAuthSub =
        _deepLinks.googleAuthCallbacks.listen(_handleGoogleAuthCallback);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _deepLinks.start();
      if (kIsWeb) {
        final webParams = consumeWebGoogleCallbackParams();
        if (webParams.code != null || webParams.error != null) {
          _completeGoogleCallback(code: webParams.code, error: webParams.error);
        }
      }
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(widget.appState.syncCatalogPulseIfChanged());
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _deepLinkSub?.cancel();
    _googleAuthSub?.cancel();
    if (_ownsDeepLinkService) {
      _deepLinks.dispose();
    }
    super.dispose();
  }

  Future<void> _handleGoogleAuthCallback(
    GoogleAuthCallbackPayload payload,
  ) async {
    await _completeGoogleCallback(code: payload.code, error: payload.error);
  }

  Future<void> _completeGoogleCallback({String? code, String? error}) async {
    if (_handlingGoogleAuth) return;
    final state = widget.appState;
    final s = NovaStrings(Locale(state.language));

    if (error != null && error.isNotEmpty) {
      state.setSelectedTab(4);
      _messengerKey.currentState
        ?..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(cleanCatalogLabel(error))));
      return;
    }

    if (code == null || code.isEmpty) return;
    _handlingGoogleAuth = true;
    try {
      final payload = await state.completeGoogleOAuthCode(code);
      if (!mounted) return;
      state.setSelectedTab(4);
      _messengerKey.currentState
        ?..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            content: Text(s.welcomeMessage(payload.user.name)),
            backgroundColor: NovaColors.greenPrimary,
          ),
        );
    } catch (e) {
      if (!mounted) return;
      state.setSelectedTab(4);
      _messengerKey.currentState
        ?..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            content: Text(cleanCatalogLabel(e.toString())),
            backgroundColor: NovaColors.danger,
          ),
        );
    } finally {
      _handlingGoogleAuth = false;
    }
  }

  Future<void> _handlePayWayCallback(PayWayCallbackPayload payload) async {
    // If the live KHQR sheet is mounted, its lifecycle resume check handles verification.
    if (_handlingCallback || KhqrCheckoutView.isActive) return;

    final state = widget.appState;
    final pending = state.pendingPayWayOrder;
    final orderNumber = payload.orderNumber ?? pending?.orderNumber;
    final tranId = payload.tranId ?? pending?.tranId;
    if (orderNumber == null || orderNumber.isEmpty) return;

    _handlingCallback = true;
    try {
      final res = await state.repository.verifyPayWayPayment(
        orderNumber: orderNumber,
        tranId: tranId,
        email: pending?.email,
        phone: pending?.phone,
      );
      if (!mounted) return;
      final s = NovaStrings(Locale(state.language));

      if (res.isApproved) {
        await state.clearPendingPayWayOrder(ifMatchesOrderNumber: orderNumber);
        unawaited(state.loadCart());

        OrderRecord resolved;
        try {
          resolved = await state.repository.getOrderByNumber(
            orderNumber,
            email: pending?.email,
            phone: pending?.phone,
          );
        } catch (_) {
          resolved = OrderRecord(
            id: 0,
            orderNumber: orderNumber,
            customerName: state.user?.name ?? '',
            customerEmail: pending?.email,
            customerPhone: pending?.phone,
            subtotal: res.amount,
            shippingFee: '0.00',
            grandTotal: res.amount,
            currency: res.currency,
            paymentMethod: 'aba_payway',
            orderStatus: 'confirmed',
            paymentStatus: 'paid',
          );
        }

        if (!mounted) return;
        void openReceipt() {
          _navigatorKey.currentState?.push(
            MaterialPageRoute(
              builder: (_) => OrderSuccessScreen(
                order: resolved,
                verification: res,
              ),
            ),
          );
        }

        if (_navigatorKey.currentState != null) {
          openReceipt();
        } else {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted) openReceipt();
          });
        }
        return;
      }

      if (res.state == 'declined' || res.state == 'cancelled') {
        await state.clearPendingPayWayOrder(ifMatchesOrderNumber: orderNumber);
        _messengerKey.currentState?.showSnackBar(
          SnackBar(
            content: Text(
              res.state == 'declined'
                  ? s.paymentDeclinedFallback
                  : s.paymentCancelledFallback,
            ),
          ),
        );
        state.openOrdersWithTracking(orderNumber);
        return;
      }

      state.openOrdersWithTracking(orderNumber);
      _messengerKey.currentState?.showSnackBar(
        SnackBar(content: Text(s.paymentPendingToast)),
      );
    } catch (_) {
      if (!mounted) return;
      state.openOrdersWithTracking(orderNumber);
    } finally {
      _handlingCallback = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider<AppState>.value(
      value: widget.appState,
      child: Selector<AppState, String>(
        selector: (_, s) => s.language,
        builder: (_, lang, _) {
          final isKhmer = lang.toLowerCase() == 'km';
          return MaterialApp(
            navigatorKey: _navigatorKey,
            scaffoldMessengerKey: _messengerKey,
            title: 'NovaTrend Skin',
            debugShowCheckedModeBanner: false,
            locale: Locale(isKhmer ? 'km' : 'en'),
            supportedLocales: NovaStrings.supportedLocales,
            localizationsDelegates: const [
              NovaStrings.delegate,
              GlobalMaterialLocalizations.delegate,
              GlobalWidgetsLocalizations.delegate,
              GlobalCupertinoLocalizations.delegate,
            ],
            theme: NovaTheme.light(isKhmer: isKhmer),
            home: const NovaMainShell(),
          );
        },
      ),
    );
  }
}

class NovaMainShell extends StatelessWidget {
  const NovaMainShell({super.key});

  static const List<Widget> _pages = [
    HomeScreen(),
    ShopScreen(),
    CartScreen(),
    OrdersScreen(),
    AccountScreen(),
  ];

  @override
  Widget build(BuildContext context) {
    final selectedTab = context.select<AppState, int>((s) => s.selectedTab);
    final cartCount = context.select<AppState, int>((s) => s.cartCount);
    final isStaff = context.select<AppState, bool>((s) => s.isStaff);

    return Scaffold(
      body: IndexedStack(
        index: selectedTab,
        children: _pages,
      ),
      bottomNavigationBar: NovaBottomNavigation(
        selectedIndex: selectedTab,
        cartCount: cartCount,
        isStaff: isStaff,
        onSelected: context.read<AppState>().setSelectedTab,
      ),
    );
  }
}

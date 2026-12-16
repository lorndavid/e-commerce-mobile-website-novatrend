import 'dart:async';
import 'dart:math';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
import '../../models/catalog_models.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';
import 'checkout_payment_section.dart';
import 'checkout_section_widgets.dart';
import 'checkout_shipping_section.dart';
import 'checkout_summary_card.dart';
import 'khqr_checkout_sheet.dart';
import 'order_success_screen.dart';

/// Checkout screen mirroring the NovaTrend Skin 3-step checkout flow,
/// responsive 7:5 two-column desktop/web split, collapsed reserved-order summary,
/// and 1-click native ABA PayWay KHQR modal overlay (`abapay_khqr_deeplink`).
class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({
    super.key,
    this.khqrCelebrationDelay = const Duration(milliseconds: 700),
  });

  final Duration khqrCelebrationDelay;

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _notesCtrl = TextEditingController();
  final _couponCtrl = TextEditingController();

  late final String _idempotencyKey;

  List<CustomerAddress> _savedAddresses = const [];
  List<DeliveryProviderOption> _deliveryProviders =
      DeliveryProviderOption.defaults;
  String _selectedCourierCode = 'jnt_cambodia';
  int? _selectedAddressId; // null => new address
  String _selectedProvince = 'Phnom Penh';
  String _paymentMethod = 'aba_payway'; // 'aba_payway' | 'cod'
  bool _showNotes = false;
  bool _showCoupon = false;

  bool _submitting = false;
  bool _closingTx = false;
  String? _checkoutPrepareError;

  // Active ABA PayWay order/session kept in memory for inline modal handoff.
  OrderRecord? _activeOrder;
  PayWayMobileKhqrSession? _activeKhqrSession;
  PayWayVerificationResult? _verificationResult;
  CheckoutPayWayStage _payWayStage = CheckoutPayWayStage.ready;
  String? _payWayErrorMessage;
  Timer? _pollTimer;

  bool get _hasShippingInfo {
    if (_nameCtrl.text.trim().isEmpty) return false;
    if (_selectedAddressId != null) return true;
    return _phoneCtrl.text.trim().isNotEmpty;
  }

  String? _resolveTranId(OrderRecord order) {
    return _activeKhqrSession?.tranId ??
        (order.payments.isNotEmpty
            ? order.payments.first.providerReference
            : null);
  }

  @override
  void initState() {
    super.initState();
    final rand = Random().nextInt(999999).toString().padLeft(6, '0');
    _idempotencyKey = 'nt-mob-${DateTime.now().millisecondsSinceEpoch}-$rand';

    _nameCtrl.addListener(_onShippingFieldChanged);
    _phoneCtrl.addListener(_onShippingFieldChanged);

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final state = context.read<AppState>();
      state.refreshAbaExchangeRate();
      final homeProviders = state.homeData?.deliveryProviders ?? const [];
      if (homeProviders.isNotEmpty) {
        setState(() {
          _deliveryProviders = homeProviders;
          if (!_deliveryProviders.any((p) => p.code == _selectedCourierCode)) {
            _selectedCourierCode = _deliveryProviders.first.code;
          }
        });
      }
      _loadDeliveryProviders();
      final user = state.user;
      if (user != null) {
        _nameCtrl.text = user.name;
        _phoneCtrl.text = user.phone ?? '';
        _emailCtrl.text = user.email ?? '';
        _loadSavedAddresses();
      }
    });
  }

  Future<void> _loadDeliveryProviders() async {
    try {
      final list = await context.read<AppState>().repository.getDeliveryProviders();
      if (!mounted || list.isEmpty) return;
      setState(() {
        _deliveryProviders = list;
        if (!_deliveryProviders.any((p) => p.code == _selectedCourierCode)) {
          _selectedCourierCode = _deliveryProviders.first.code;
        }
      });
    } catch (_) {}
  }

  DeliveryProviderOption get _selectedCourier {
    for (final p in _deliveryProviders) {
      if (p.code == _selectedCourierCode) return p;
    }
    return _deliveryProviders.isNotEmpty
        ? _deliveryProviders.first
        : DeliveryProviderOption.defaults.first;
  }

  void _onShippingFieldChanged() {
    if (mounted && _activeOrder == null) {
      setState(() {});
    }
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    _nameCtrl.removeListener(_onShippingFieldChanged);
    _phoneCtrl.removeListener(_onShippingFieldChanged);
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _emailCtrl.dispose();
    _notesCtrl.dispose();
    _couponCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadSavedAddresses() async {
    try {
      final list = await context.read<AppState>().repository.getAddresses();
      if (!mounted) return;
      setState(() {
        _savedAddresses = list;
        if (list.isNotEmpty) {
          final def =
              list.firstWhere((a) => a.isDefault, orElse: () => list.first);
          _selectedAddressId = def.id;
        }
      });
    } catch (_) {}
  }

  Future<void> _submitOrder() async {
    if (_submitting) return;
    if (!_formKey.currentState!.validate()) return;

    final state = context.read<AppState>();
    if (state.cart.items.isEmpty) {
      setState(() => _checkoutPrepareError = NovaStrings.of(context).emptyBagTitle);
      return;
    }

    setState(() {
      _submitting = true;
      _checkoutPrepareError = null;
      _payWayErrorMessage = null;
    });

    try {
      final itemsPayload = state.cart.items
          .map(
            (i) => {
              if (i.variant?.product?.id != null)
                'product_id': i.variant!.product!.id,
              'product_variant_id': i.productVariantId,
              'quantity': i.quantity,
            },
          )
          .toList();

      Map<String, dynamic>? shippingAddress;
      if (_selectedAddressId == null) {
        shippingAddress = {
          'recipient_name': _nameCtrl.text.trim(),
          'recipient_phone': _phoneCtrl.text.trim(),
          if (_emailCtrl.text.trim().isNotEmpty)
            'recipient_email': _emailCtrl.text.trim(),
          // Backend CheckoutRequest requires shipping_address.address_line_1.
          'address_line_1': _selectedProvince,
          'city_province': _selectedProvince,
          'country': 'Cambodia',
          if (_notesCtrl.text.trim().isNotEmpty)
            'delivery_notes': _notesCtrl.text.trim(),
        };
      }

      final selectedCourier = _selectedCourier;
      final created = await state.repository.submitCheckout(
        idempotencyKey: _idempotencyKey,
        items: itemsPayload,
        customerName: _nameCtrl.text.trim(),
        customerEmail: _emailCtrl.text.trim(),
        customerPhone: _phoneCtrl.text.trim(),
        addressId: _selectedAddressId,
        shippingAddress: shippingAddress,
        paymentMethod: _paymentMethod,
        deliveryProviderId:
            selectedCourier.id > 0 ? selectedCourier.id : null,
        deliveryProviderCode: selectedCourier.code,
        couponCode: _couponCtrl.text.trim(),
        displayCurrency: state.currency,
        guestCartToken: state.guestCartToken,
      );

      unawaited(
        state.recordRecentOrder(
          orderNumber: created.orderNumber,
          grandTotal: created.grandTotal,
          paymentMethod: created.paymentMethod,
          paymentStatus: created.paymentStatus,
          orderStatus: created.orderStatus,
          placedAt: created.placedAt,
        ),
      );
      await state.completeOrderAndSync();
      if (!mounted) return;

      if (created.paymentMethod == 'aba_payway') {
        setState(() {
          _activeOrder = created;
          _activeKhqrSession = null;
          _payWayStage = CheckoutPayWayStage.opening;
          _payWayErrorMessage = null;
          _submitting = false;
        });

        await _openPayWayModal(created);
        return;
      }

      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Order ${created.orderNumber} confirmed'),
          backgroundColor: NovaColors.greenPrimary,
        ),
      );
      _navigateToOrderSuccess(created);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _checkoutPrepareError = cleanCatalogLabel(e.toString());
      });
    } finally {
      if (mounted && _submitting) setState(() => _submitting = false);
    }
  }

  Future<void> _openPayWayModal(
    OrderRecord order, {
    PayWayMobileKhqrSession? existingSession,
  }) async {
    _pollTimer?.cancel();

    final validExisting = existingSession != null &&
            (existingSession.expiresAtDateTime == null ||
                existingSession.expiresAtDateTime!
                    .isAfter(DateTime.now().toUtc()))
        ? existingSession
        : null;

    setState(() {
      _payWayStage = CheckoutPayWayStage.opening;
      _payWayErrorMessage = null;
    });

    final outcome = await showKhqrCheckoutModal(
      context,
      order: order,
      initialSession: validExisting,
      celebrationDelay: widget.khqrCelebrationDelay,
    );

    if (!mounted) return;
    final l10n = NovaStrings.of(context);

    if (outcome?.session != null) {
      _activeKhqrSession = outcome!.session;
    }

    if (outcome?.state == 'approved') {
      _pollTimer?.cancel();
      final res = outcome?.verification;
      setState(() {
        _payWayStage = CheckoutPayWayStage.approved;
        _verificationResult = res;
        _payWayErrorMessage = null;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(l10n.paymentApprovedToast),
          backgroundColor: NovaColors.greenPrimary,
        ),
      );
      _navigateToOrderSuccess(order, verification: res);
      return;
    }

    if (outcome?.state == 'declined') {
      setState(() {
        _payWayStage = CheckoutPayWayStage.declined;
        _payWayErrorMessage = outcome?.message ?? l10n.paymentDeclinedFallback;
      });
      return;
    }

    if (outcome?.state == 'cancelled') {
      setState(() {
        _payWayStage = CheckoutPayWayStage.cancelled;
        _activeKhqrSession = null;
        _payWayErrorMessage = outcome?.message ?? l10n.paymentCancelledFallback;
      });
      return;
    }

    // Never trust modal dismissal alone — verify server-side via check-transaction-2.
    await _verifyPayWayServerSide();
  }

  Future<void> _verifyPayWayServerSide({bool silent = false}) async {
    final order = _activeOrder;
    if (order == null || _payWayStage == CheckoutPayWayStage.verifying) return;

    if (!silent) {
      setState(() {
        _payWayStage = CheckoutPayWayStage.verifying;
        _payWayErrorMessage = null;
      });
    }

    try {
      final state = context.read<AppState>();
      final res = await state.repository.verifyPayWayPayment(
        orderNumber: order.orderNumber,
        tranId: _resolveTranId(order),
        email: order.customerEmail,
        phone: order.customerPhone,
      );

      if (res.isApproved ||
          res.state == 'declined' ||
          res.state == 'cancelled') {
        await state.clearPendingPayWayOrder(
          ifMatchesOrderNumber: order.orderNumber,
        );
      }

      if (!mounted) return;
      _verificationResult = res;

      if (res.isApproved) {
        _pollTimer?.cancel();
        setState(() {
          _payWayStage = CheckoutPayWayStage.approved;
          _payWayErrorMessage = null;
        });
        unawaited(
          state.recordRecentOrder(
            orderNumber: order.orderNumber,
            grandTotal: order.grandTotal,
            paymentMethod: order.paymentMethod,
            paymentStatus: 'paid',
            orderStatus:
                order.orderStatus == 'pending' ? 'confirmed' : order.orderStatus,
            placedAt: order.placedAt,
          ),
        );
        await state.completeOrderAndSync();
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(NovaStrings.of(context).paymentApprovedToast),
            backgroundColor: NovaColors.greenPrimary,
          ),
        );
        _navigateToOrderSuccess(order, verification: res);
        return;
      }

      if (res.state == 'declined') {
        _pollTimer?.cancel();
        setState(() {
          _payWayStage = CheckoutPayWayStage.declined;
          _payWayErrorMessage = res.message;
        });
      } else if (res.state == 'cancelled') {
        _pollTimer?.cancel();
        setState(() {
          _payWayStage = CheckoutPayWayStage.cancelled;
          _payWayErrorMessage = res.message;
        });
      } else {
        setState(() => _payWayStage = CheckoutPayWayStage.pending);
        _startBackgroundPolling();
      }
    } catch (e) {
      if (!silent && mounted) {
        setState(() {
          _payWayStage = CheckoutPayWayStage.error;
          _payWayErrorMessage = cleanCatalogLabel(e.toString());
        });
      }
    }
  }

  void _startBackgroundPolling() {
    _pollTimer?.cancel();
    _pollTimer = Timer.periodic(const Duration(milliseconds: 2500), (_) {
      if (mounted &&
          _activeOrder != null &&
          _payWayStage == CheckoutPayWayStage.pending) {
        _verifyPayWayServerSide(silent: true);
      }
    });
  }

  Future<void> _prepareFreshSession() async {
    final order = _activeOrder;
    if (order == null) return;
    setState(() {
      _activeKhqrSession = null;
      _payWayErrorMessage = null;
    });
    await _openPayWayModal(order, existingSession: null);
  }

  Future<void> _closeOpenTransaction() async {
    final order = _activeOrder;
    if (order == null || _closingTx) return;
    final l10n = NovaStrings.of(context);
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogCtx) => AlertDialog(
        title: Text(l10n.closePaymentDialogTitle),
        content: Text(l10n.closePaymentDialogBody),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogCtx).pop(false),
            child: Text(l10n.keepOpen),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: NovaColors.danger,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
            ),
            onPressed: () => Navigator.of(dialogCtx).pop(true),
            child: Text(l10n.closeTransaction),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    _pollTimer?.cancel();
    final state = context.read<AppState>();
    setState(() => _closingTx = true);
    try {
      final res = await state.repository.closePayWayTransaction(
        orderNumber: order.orderNumber,
        tranId: _resolveTranId(order),
        email: order.customerEmail,
        phone: order.customerPhone,
      );
      await state.clearPendingPayWayOrder(
        ifMatchesOrderNumber: order.orderNumber,
      );
      if (!mounted) return;
      setState(() {
        _activeKhqrSession = null;
        _payWayStage = CheckoutPayWayStage.cancelled;
        _payWayErrorMessage = res.message;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _payWayStage = CheckoutPayWayStage.error;
        _payWayErrorMessage = cleanCatalogLabel(e.toString());
      });
    } finally {
      if (mounted) setState(() => _closingTx = false);
    }
  }

  void _navigateToOrderSuccess(
    OrderRecord order, {
    PayWayVerificationResult? verification,
  }) {
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(
        builder: (_) => OrderSuccessScreen(
          order: order,
          verification: verification,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final l10n = NovaStrings.of(context);
    final cart = state.cart;
    final activeOrder = _activeOrder;
    final hasActiveOrder = activeOrder != null;
    final isApproved = _payWayStage == CheckoutPayWayStage.approved;
    final isProblem = _payWayStage == CheckoutPayWayStage.cancelled ||
        _payWayStage == CheckoutPayWayStage.declined ||
        _payWayStage == CheckoutPayWayStage.error;

    if (!state.cartLoading && cart.items.isEmpty && !hasActiveOrder) {
      return Scaffold(
        backgroundColor: Colors.white,
        appBar: AppBar(title: Text(l10n.checkoutTitle)),
        body: NovaEmptyView(
          icon: Icons.shopping_bag_outlined,
          title: l10n.emptyBagTitle,
          subtitle: l10n.emptyBagSubtitle,
          actionLabel: l10n.continueShopping,
          onAction: () {
            state.setSelectedTab(1);
            Navigator.of(context).popUntil((r) => r.isFirst);
          },
        ),
      );
    }

    final currentStep = activeOrder != null ? 3 : (_hasShippingInfo ? 2 : 1);
    final itemCount =
        activeOrder != null ? activeOrder.items.length : cart.items.length;
    final subtotalNum = activeOrder != null
        ? (double.tryParse(activeOrder.subtotal) ?? 0)
        : (double.tryParse(cart.subtotal) ?? 0);
    final discountNum = activeOrder != null
        ? (double.tryParse(activeOrder.discountTotal) ?? 0)
        : 0.0;
    final activeCourier = _selectedCourier;
    final shippingNum = activeOrder != null
        ? (double.tryParse(activeOrder.shippingFee) ?? 1.5)
        : (double.tryParse(activeCourier.shippingFee) ?? 1.5);
    final totalNum = activeOrder != null
        ? (double.tryParse(activeOrder.grandTotal) ??
            (subtotalNum + shippingNum - discountNum))
        : (subtotalNum + shippingNum);

    return LayoutBuilder(
      builder: (context, constraints) {
        final isDesktopWide = constraints.maxWidth >= 860;
        final isTwoColForm = isDesktopWide || constraints.maxWidth >= 540;
        final showMobileStickyBar = !isDesktopWide && !hasActiveOrder;

        final leftColumn = Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (activeOrder != null)
              CheckoutReservedOrderCard(order: activeOrder)
            else
              CheckoutShippingSection(
                isTwoColForm: isTwoColForm,
                savedAddresses: _savedAddresses,
                selectedAddressId: _selectedAddressId,
                selectedProvince: _selectedProvince,
                showNotes: _showNotes,
                nameController: _nameCtrl,
                phoneController: _phoneCtrl,
                emailController: _emailCtrl,
                notesController: _notesCtrl,
                deliveryProviders: _deliveryProviders,
                selectedCourierCode: activeCourier.code,
                formatFee: (usd) => state.formatPrice(usdAmount: usd),
                onSelectCourier: (code) =>
                    setState(() => _selectedCourierCode = code),
                onSelectAddress: (id) =>
                    setState(() => _selectedAddressId = id),
                onSelectProvince: (prov) =>
                    setState(() => _selectedProvince = prov),
                onShowNotes: () => setState(() => _showNotes = true),
              ),
            const SizedBox(height: 16),
            CheckoutPaymentSection(
              selectedMethod: _paymentMethod,
              disabled: hasActiveOrder || _submitting || isApproved,
              onSelectMethod: (method) =>
                  setState(() => _paymentMethod = method),
            ),
          ],
        );

        final rightColumn = CheckoutSummaryCard(
          state: state,
          cart: cart,
          activeOrder: activeOrder,
          itemCount: itemCount,
          subtotalNum: subtotalNum,
          discountNum: discountNum,
          shippingNum: shippingNum,
          totalNum: totalNum,
          paymentMethod: _paymentMethod,
          deliveryCourierName:
              activeOrder?.deliveryProviderName ?? activeCourier.name,
          submitting: _submitting,
          showCoupon: _showCoupon,
          couponController: _couponCtrl,
          showPrimaryCta: isDesktopWide || hasActiveOrder,
          onShowCoupon: () => setState(() => _showCoupon = true),
          onSubmitOrder: _submitOrder,
          activePaymentPanel: activeOrder != null
              ? CheckoutPayWayStatusPanel(
                  order: activeOrder,
                  stage: _payWayStage,
                  closingTransaction: _closingTx,
                  verificationResult: _verificationResult,
                  errorMessage: _payWayErrorMessage,
                  onOpenKhqr: () => _openPayWayModal(
                    activeOrder,
                    existingSession: isProblem ? null : _activeKhqrSession,
                  ),
                  onVerifyStatus: () => _verifyPayWayServerSide(),
                  onPrepareFreshSession: _prepareFreshSession,
                  onCloseTransaction: _closeOpenTransaction,
                  onViewReceipt: () => _navigateToOrderSuccess(
                    activeOrder,
                    verification: _verificationResult,
                  ),
                )
              : null,
        );

        return Scaffold(
          backgroundColor: NovaColors.bgWarm,
          appBar: AppBar(
            backgroundColor: NovaColors.bgMain,
            foregroundColor: NovaColors.inkPrimary,
            surfaceTintColor: Colors.white,
            elevation: 0,
            title: Text(l10n.checkoutTitle),
            bottom: const PreferredSize(
              preferredSize: Size.fromHeight(1),
              child: Divider(height: 1),
            ),
          ),
          bottomNavigationBar: showMobileStickyBar
              ? _MobileCheckoutBottomBar(
                  totalFormatted: state.formatPrice(
                    usdAmount: totalNum.toStringAsFixed(2),
                  ),
                  deliveryHint: l10n.deliveryShort,
                  shippingFormatted: state.formatPrice(
                    usdAmount: shippingNum.toStringAsFixed(2),
                  ),
                  ctaLabel: _paymentMethod == 'aba_payway'
                      ? l10n.payWithAbaKhqrCta
                      : l10n.placeCodOrderCta,
                  processingLabel: l10n.processingOrder,
                  buttonColor: _paymentMethod == 'cod'
                      ? NovaColors.greenPrimary
                      : NovaColors.abaBlue,
                  submitting: _submitting,
                  onSubmit: _submitOrder,
                )
              : null,
          body: Form(
            key: _formKey,
            child: SingleChildScrollView(
              padding: EdgeInsets.fromLTRB(
                isDesktopWide ? 28 : 16,
                isDesktopWide ? 12 : 14,
                isDesktopWide ? 28 : 16,
                showMobileStickyBar ? 28 : 36,
              ),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 1120),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (isDesktopWide) ...[
                        CheckoutPageHeader(
                          isDesktopWide: isDesktopWide,
                          onTapBag: () => Navigator.of(context).maybePop(),
                        ),
                        const SizedBox(height: 16),
                      ],
                      CheckoutStepIndicator(
                        currentStep: currentStep,
                        completed: isApproved,
                      ),
                      if (_submitting) ...[
                        const SizedBox(height: 14),
                        CheckoutStatusBanner.loading(l10n.processingOrder),
                      ],
                      if (_checkoutPrepareError != null && !hasActiveOrder) ...[
                        const SizedBox(height: 14),
                        CheckoutStatusBanner.error(_checkoutPrepareError!),
                      ],
                      const SizedBox(height: 18),
                      if (isDesktopWide)
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(flex: 7, child: leftColumn),
                            const SizedBox(width: 28),
                            Expanded(flex: 5, child: rightColumn),
                          ],
                        )
                      else ...[
                        leftColumn,
                        const SizedBox(height: 16),
                        rightColumn,
                      ],
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

class _MobileCheckoutBottomBar extends StatelessWidget {
  const _MobileCheckoutBottomBar({
    required this.totalFormatted,
    required this.deliveryHint,
    required this.shippingFormatted,
    required this.ctaLabel,
    required this.processingLabel,
    required this.buttonColor,
    required this.submitting,
    required this.onSubmit,
  });

  final String totalFormatted;
  final String deliveryHint;
  final String shippingFormatted;
  final String ctaLabel;
  final String processingLabel;
  final Color buttonColor;
  final bool submitting;
  final VoidCallback onSubmit;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: NovaColors.bgMain,
        border: const Border(top: BorderSide(color: NovaColors.border)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.05),
            blurRadius: 16,
            offset: const Offset(0, -4),
          ),
        ],
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
          child: Row(
            children: [
              Expanded(
                flex: 4,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      totalFormatted,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: NovaTypography.price(
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 1),
                    Text(
                      '$deliveryHint $shippingFormatted',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 11,
                        color: NovaColors.inkSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                flex: 6,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: buttonColor,
                    foregroundColor: Colors.white,
                    minimumSize: const Size(0, 50),
                    padding: const EdgeInsets.symmetric(horizontal: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                  onPressed: submitting ? null : onSubmit,
                  child: submitting
                      ? Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const SizedBox(
                              width: 15,
                              height: 15,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            ),
                            const SizedBox(width: 8),
                            Flexible(
                              child: Text(
                                processingLabel,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(fontSize: 13),
                              ),
                            ),
                          ],
                        )
                      : Text(
                          ctaLabel,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

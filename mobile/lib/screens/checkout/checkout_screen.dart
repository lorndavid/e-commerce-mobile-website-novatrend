import 'dart:async';
import 'dart:math';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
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
  final _addressCtrl = TextEditingController();
  final _notesCtrl = TextEditingController();
  final _couponCtrl = TextEditingController();

  late final String _idempotencyKey;

  List<CustomerAddress> _savedAddresses = const [];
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
    return _phoneCtrl.text.trim().isNotEmpty &&
        _addressCtrl.text.trim().isNotEmpty;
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
    _addressCtrl.addListener(_onShippingFieldChanged);

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final state = context.read<AppState>();
      state.refreshAbaExchangeRate();
      final user = state.user;
      if (user != null) {
        _nameCtrl.text = user.name;
        _phoneCtrl.text = user.phone ?? '';
        _emailCtrl.text = user.email ?? '';
        _loadSavedAddresses();
      }
    });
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
    _addressCtrl.removeListener(_onShippingFieldChanged);
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _emailCtrl.dispose();
    _addressCtrl.dispose();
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
          'address_line_1': _addressCtrl.text.trim(),
          'city_province': _selectedProvince,
          'country': 'Cambodia',
          if (_notesCtrl.text.trim().isNotEmpty)
            'delivery_notes': _notesCtrl.text.trim(),
        };
      }

      final created = await state.repository.submitCheckout(
        idempotencyKey: _idempotencyKey,
        items: itemsPayload,
        customerName: _nameCtrl.text.trim(),
        customerEmail: _emailCtrl.text.trim(),
        customerPhone: _phoneCtrl.text.trim(),
        addressId: _selectedAddressId,
        shippingAddress: shippingAddress,
        paymentMethod: _paymentMethod,
        couponCode: _couponCtrl.text.trim(),
        displayCurrency: state.currency,
        guestCartToken: state.guestCartToken,
      );

      await state.loadCart();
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
        await state.loadCart();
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
    final shippingNum = activeOrder != null
        ? (double.tryParse(activeOrder.shippingFee) ?? 2.0)
        : 2.0;
    final totalNum = activeOrder != null
        ? (double.tryParse(activeOrder.grandTotal) ??
            (subtotalNum + shippingNum - discountNum))
        : (subtotalNum + shippingNum);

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
      body: LayoutBuilder(
        builder: (context, constraints) {
          final isDesktopWide = constraints.maxWidth >= 860;
          final isTwoColForm = isDesktopWide || constraints.maxWidth >= 540;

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
                  addressController: _addressCtrl,
                  notesController: _notesCtrl,
                  onSelectAddress: (id) =>
                      setState(() => _selectedAddressId = id),
                  onSelectProvince: (prov) =>
                      setState(() => _selectedProvince = prov),
                  onShowNotes: () => setState(() => _showNotes = true),
                ),
              const SizedBox(height: 18),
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
            submitting: _submitting,
            showCoupon: _showCoupon,
            couponController: _couponCtrl,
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

          return Form(
            key: _formKey,
            child: SingleChildScrollView(
              padding: EdgeInsets.fromLTRB(
                isDesktopWide ? 28 : 16,
                10,
                isDesktopWide ? 28 : 16,
                36,
              ),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 1120),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      CheckoutPageHeader(
                        isDesktopWide: isDesktopWide,
                        onTapBag: () => Navigator.of(context).maybePop(),
                      ),
                      const SizedBox(height: 16),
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
                      const SizedBox(height: 22),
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
                        const SizedBox(height: 18),
                        rightColumn,
                      ],
                    ],
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

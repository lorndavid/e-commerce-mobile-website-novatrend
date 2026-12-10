import 'dart:async';
import 'dart:math';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';
import 'khqr_checkout_sheet.dart';
import 'order_success_screen.dart';

const List<String> _cambodiaProvinces = [
  'Phnom Penh',
  'Siem Reap',
  'Preah Sihanouk',
  'Battambang',
  'Kampong Cham',
  'Kandal',
  'Kampot',
  'Kep',
  'Banteay Meanchey',
  'Kampong Chhnang',
  'Kampong Speu',
  'Kampong Thom',
  'Koh Kong',
  'Kratie',
  'Mondulkiri',
  'Oddar Meanchey',
  'Pailin',
  'Preah Vihear',
  'Prey Veng',
  'Pursat',
  'Ratanakiri',
  'Stung Treng',
  'Svay Rieng',
  'Takeo',
  'Tboung Khmum',
];

enum _PayWayStage {
  ready,
  opening,
  pending,
  verifying,
  approved,
  cancelled,
  declined,
  error,
}

/// Checkout screen mirroring the exact NovaTrend Skin website (`CheckoutPage.tsx`)
/// UI, copy, 3-step progress bar, responsive 7:5 two-column desktop/web layout,
/// collapsed reserved-order Step 1 summary, and 1-click ABA PayWay modal overlay —
/// powered natively by ABA PayWay's official mobile `abapay_khqr_deeplink` API
/// (no WebView / `checkout2-0.js` browser crash).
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

  // Active ABA PayWay order/session kept strictly in memory (never in SharedPreferences)
  OrderRecord? _activeOrder;
  PayWayMobileKhqrSession? _activeKhqrSession;
  PayWayVerificationResult? _verificationResult;
  _PayWayStage _payWayStage = _PayWayStage.ready;
  String? _payWayErrorMessage;
  Timer? _pollTimer;

  bool get _hasShippingInfo {
    if (_nameCtrl.text.trim().isEmpty) return false;
    if (_selectedAddressId != null) return true;
    return _phoneCtrl.text.trim().isNotEmpty &&
        _addressCtrl.text.trim().isNotEmpty;
  }

  @override
  void initState() {
    super.initState();
    final rand = Random().nextInt(999999).toString().padLeft(6, '0');
    _idempotencyKey = 'nt-mob-${DateTime.now().millisecondsSinceEpoch}-$rand';

    // Update 3-step progress indicator live as customer enters shipping fields (mirrors website)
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
          final def = list.firstWhere((a) => a.isDefault, orElse: () => list.first);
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
      setState(() => _checkoutPrepareError = 'Your shopping bag is empty.');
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
          _payWayStage = _PayWayStage.opening;
          _payWayErrorMessage = null;
          _submitting = false;
        });

        // Seamless 1-click ABA PayWay modal right over Checkout (mirrors website flow)
        await _openPayWayModal(created);
        return;
      }

      // Cash on Delivery -> direct to Order Confirmation
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Order ${created.orderNumber} confirmed'),
          backgroundColor: NovaColors.greenPrimary,
        ),
      );
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(
          builder: (_) => OrderSuccessScreen(order: created),
        ),
      );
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
      _payWayStage = _PayWayStage.opening;
      _payWayErrorMessage = null;
    });

    final outcome = await showKhqrCheckoutModal(
      context,
      order: order,
      initialSession: validExisting,
      celebrationDelay: widget.khqrCelebrationDelay,
    );

    if (!mounted) return;

    if (outcome?.session != null) {
      _activeKhqrSession = outcome!.session;
    }

    if (outcome?.state == 'approved') {
      _pollTimer?.cancel();
      final res = outcome?.verification;
      setState(() {
        _payWayStage = _PayWayStage.approved;
        _verificationResult = res;
        _payWayErrorMessage = null;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Payment approved and verified'),
          backgroundColor: NovaColors.greenPrimary,
        ),
      );
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(
          builder: (_) => OrderSuccessScreen(order: order, verification: res),
        ),
      );
      return;
    }

    if (outcome?.state == 'declined') {
      setState(() {
        _payWayStage = _PayWayStage.declined;
        _payWayErrorMessage = outcome?.message ??
            'Payment was declined by ABA PayWay. Try again or prepare a fresh session.';
      });
      return;
    }

    if (outcome?.state == 'cancelled') {
      setState(() {
        _payWayStage = _PayWayStage.cancelled;
        _activeKhqrSession = null;
        _payWayErrorMessage =
            outcome?.message ?? 'Checkout was cancelled before payment completed.';
      });
      return;
    }

    // Never trust modal dismissal alone — verify server-side through Laravel check-transaction-2
    await _verifyPayWayServerSide();
  }

  Future<void> _verifyPayWayServerSide({bool silent = false}) async {
    final order = _activeOrder;
    if (order == null || _payWayStage == _PayWayStage.verifying) return;

    if (!silent) {
      setState(() {
        _payWayStage = _PayWayStage.verifying;
        _payWayErrorMessage = null;
      });
    }

    try {
      final state = context.read<AppState>();
      final res = await state.repository.verifyPayWayPayment(
        orderNumber: order.orderNumber,
        tranId: _activeKhqrSession?.tranId ??
            order.payments.firstOrNull?.providerReference,
        email: order.customerEmail,
        phone: order.customerPhone,
      );

      if (!mounted) return;
      _verificationResult = res;

      if (res.isApproved) {
        _pollTimer?.cancel();
        setState(() {
          _payWayStage = _PayWayStage.approved;
          _payWayErrorMessage = null;
        });
        await state.loadCart();
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Payment approved and verified'),
            backgroundColor: NovaColors.greenPrimary,
          ),
        );
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(
            builder: (_) => OrderSuccessScreen(order: order, verification: res),
          ),
        );
        return;
      }

      if (res.state == 'declined') {
        _pollTimer?.cancel();
        setState(() {
          _payWayStage = _PayWayStage.declined;
          _payWayErrorMessage = res.message;
        });
      } else if (res.state == 'cancelled') {
        _pollTimer?.cancel();
        setState(() {
          _payWayStage = _PayWayStage.cancelled;
          _payWayErrorMessage = res.message;
        });
      } else {
        setState(() => _payWayStage = _PayWayStage.pending);
        _startBackgroundPolling();
      }
    } catch (e) {
      if (!silent && mounted) {
        setState(() {
          _payWayStage = _PayWayStage.error;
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
          _payWayStage == _PayWayStage.pending) {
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
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogCtx) => AlertDialog(
        title: const Text('Close Open Payment?'),
        content: const Text(
          'Calls ABA PayWay Close Transaction so the current KHQR code stops accepting payment. You can still start a fresh session afterward.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogCtx).pop(false),
            child: const Text('Keep Open'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: NovaColors.danger),
            onPressed: () => Navigator.of(dialogCtx).pop(true),
            child: const Text('Close Transaction'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    _pollTimer?.cancel();
    setState(() => _closingTx = true);
    try {
      final res = await context.read<AppState>().repository.closePayWayTransaction(
            orderNumber: order.orderNumber,
            tranId: _activeKhqrSession?.tranId ??
                order.payments.firstOrNull?.providerReference,
            email: order.customerEmail,
            phone: order.customerPhone,
          );
      if (!mounted) return;
      setState(() {
        _activeKhqrSession = null;
        _payWayStage = _PayWayStage.cancelled;
        _payWayErrorMessage = res.message;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _payWayStage = _PayWayStage.error;
        _payWayErrorMessage = cleanCatalogLabel(e.toString());
      });
    } finally {
      if (mounted) setState(() => _closingTx = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final cart = state.cart;
    final hasActiveOrder = _activeOrder != null;
    final isApproved = _payWayStage == _PayWayStage.approved;

    if (!state.cartLoading && cart.items.isEmpty && !hasActiveOrder) {
      return Scaffold(
        backgroundColor: Colors.white,
        appBar: AppBar(title: const Text('Checkout')),
        body: NovaEmptyView(
          icon: Icons.shopping_bag_outlined,
          title: 'Your shopping bag is empty',
          subtitle: 'Add skincare essentials to your bag before checking out.',
          actionLabel: 'CONTINUE SHOPPING',
          onAction: () {
            state.setSelectedTab(1);
            Navigator.of(context).popUntil((r) => r.isFirst);
          },
        ),
      );
    }

    final currentStep = hasActiveOrder ? 3 : (_hasShippingInfo ? 2 : 1);
    final itemCount =
        hasActiveOrder ? _activeOrder!.items.length : cart.items.length;

    final subtotalNum = hasActiveOrder
        ? (double.tryParse(_activeOrder!.subtotal) ?? 0)
        : (double.tryParse(cart.subtotal) ?? 0);
    final discountNum =
        hasActiveOrder ? (double.tryParse(_activeOrder!.discountTotal) ?? 0) : 0.0;
    final shippingNum = hasActiveOrder
        ? (double.tryParse(_activeOrder!.shippingFee) ?? 2.0)
        : 2.0;
    final totalNum = hasActiveOrder
        ? (double.tryParse(_activeOrder!.grandTotal) ??
            (subtotalNum + shippingNum - discountNum))
        : (subtotalNum + shippingNum);

    return Scaffold(
      backgroundColor: NovaColors.bgWarm,
      appBar: AppBar(
        backgroundColor: NovaColors.bgMain,
        foregroundColor: NovaColors.inkPrimary,
        surfaceTintColor: Colors.white,
        elevation: 0,
        title: const Text('Checkout'),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1),
        ),
      ),
      body: LayoutBuilder(
        builder: (context, constraints) {
          final isDesktopWide = constraints.maxWidth >= 860;
          final isTwoColForm =
              isDesktopWide || constraints.maxWidth >= 540;

          final leftColumn = Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // STEP 1: Collapses to green reserved-order summary card once submitted (exact website UX)
              if (hasActiveOrder)
                _ReservedOrderCard(order: _activeOrder!)
              else
                _buildShippingCard(isTwoColForm),

              const SizedBox(height: 18),

              // STEP 2: Exact 2 website payment cards (ABA PayWay & Cash on Delivery)
              _buildPaymentMethodCard(hasActiveOrder, isApproved),
            ],
          );

          final rightColumn = _buildOrderSummaryCard(
            state: state,
            cart: cart,
            hasActiveOrder: hasActiveOrder,
            itemCount: itemCount,
            subtotalNum: subtotalNum,
            discountNum: discountNum,
            shippingNum: shippingNum,
            totalNum: totalNum,
          );

          return Form(
            key: _formKey,
            child: SingleChildScrollView(
              padding: EdgeInsets.fromLTRB(
                isDesktopWide ? 28 : 16,
                6,
                isDesktopWide ? 28 : 16,
                36,
              ),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 1120),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Subtle website breadcrumb & clean page header rule
                      Row(
                        children: [
                          GestureDetector(
                            onTap: () => Navigator.of(context).maybePop(),
                            child: const Text(
                              'Cart',
                              style: TextStyle(
                                fontSize: 12,
                                color: NovaColors.inkSecondary,
                              ),
                            ),
                          ),
                          const Padding(
                            padding: EdgeInsets.symmetric(horizontal: 6),
                            child: Text(
                              '/',
                              style: TextStyle(
                                fontSize: 12,
                                color: NovaColors.inkMuted,
                              ),
                            ),
                          ),
                          const Text(
                            'Checkout',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: NovaColors.inkPrimary,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Checkout',
                        style: NovaTheme.display(
                          fontSize: isDesktopWide ? 24 : 21,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 12),
                      const Divider(height: 1, color: NovaColors.border),
                      const SizedBox(height: 16),

                      // Exact Website 3-Step Indicator Container (#F8FAFC rounded-2xl)
                      _WebsiteStepIndicator(
                        currentStep: currentStep,
                        completed: isApproved,
                      ),

                      if (_submitting) ...[
                        const SizedBox(height: 14),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 11,
                          ),
                          decoration: BoxDecoration(
                            color: NovaColors.abaSoft,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: NovaColors.abaBlue.withValues(alpha: 0.22),
                            ),
                          ),
                          child: const Row(
                            children: [
                              SizedBox(
                                width: 15,
                                height: 15,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: NovaColors.abaBlue,
                                ),
                              ),
                              SizedBox(width: 10),
                              Text(
                                'Preparing Checkout...',
                                style: TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w600,
                                  color: NovaColors.abaBlue,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],

                      if (_checkoutPrepareError != null && !hasActiveOrder) ...[
                        const SizedBox(height: 14),
                        Container(
                          padding: const EdgeInsets.all(13),
                          decoration: BoxDecoration(
                            color: NovaColors.dangerSoft,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: NovaColors.danger.withValues(alpha: 0.3),
                            ),
                          ),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Icon(
                                Icons.error_outline_rounded,
                                color: NovaColors.danger,
                                size: 18,
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    const Text(
                                      'Unable to prepare checkout',
                                      style: TextStyle(
                                        fontSize: 12.5,
                                        fontWeight: FontWeight.w700,
                                        color: NovaColors.danger,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      _checkoutPrepareError!,
                                      style: const TextStyle(
                                        fontSize: 12,
                                        color: NovaColors.inkPrimary,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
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

  Widget _buildShippingCard(bool isTwoColForm) {
    final nameField = TextFormField(
      controller: _nameCtrl,
      textInputAction: TextInputAction.next,
      decoration: const InputDecoration(
        labelText: 'Full Name *',
        hintText: 'Sophea Chan',
      ),
      validator: (v) =>
          (v == null || v.trim().length < 2) ? 'Full name is required' : null,
    );

    final phoneField = TextFormField(
      controller: _phoneCtrl,
      keyboardType: TextInputType.phone,
      textInputAction: TextInputAction.next,
      decoration: InputDecoration(
        labelText: _selectedAddressId == null ? 'Phone Number *' : 'Phone Number',
        hintText: '+855 12 888 999',
      ),
      validator: (v) {
        final hasPhone = v != null && v.trim().length >= 6;
        final hasEmail = _emailCtrl.text.trim().isNotEmpty;
        if (_selectedAddressId == null && !hasPhone) {
          return 'Phone number is required for delivery';
        }
        if (!hasPhone && !hasEmail) {
          return 'Phone number or email is required';
        }
        return null;
      },
    );

    final emailField = TextFormField(
      controller: _emailCtrl,
      keyboardType: TextInputType.emailAddress,
      textInputAction: TextInputAction.next,
      decoration: const InputDecoration(
        labelText: 'Email',
        hintText: 'sophea@example.com',
      ),
      validator: (v) {
        final val = v?.trim() ?? '';
        if (val.isEmpty) return null;
        if (!val.contains('@') || !val.contains('.')) {
          return 'Enter a valid email';
        }
        return null;
      },
    );

    final provinceDropdown = DropdownButtonFormField<String>(
      initialValue: _cambodiaProvinces.contains(_selectedProvince)
          ? _selectedProvince
          : _cambodiaProvinces.first,
      isExpanded: true,
      decoration: const InputDecoration(labelText: 'City / Province *'),
      items: _cambodiaProvinces
          .map(
            (prov) => DropdownMenuItem<String>(
              value: prov,
              child: Text(prov, overflow: TextOverflow.ellipsis),
            ),
          )
          .toList(),
      onChanged: (v) {
        if (v != null) setState(() => _selectedProvince = v);
      },
    );

    return _WebsiteSectionCard(
      stepLabel: '1. SHIPPING DETAILS',
      backgroundColor: Colors.white,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (_savedAddresses.isNotEmpty) ...[
            for (final addr in _savedAddresses)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: InkWell(
                  borderRadius: BorderRadius.circular(12),
                  onTap: () => setState(() => _selectedAddressId = addr.id),
                  child: Container(
                    padding: const EdgeInsets.all(13),
                    decoration: BoxDecoration(
                      color: _selectedAddressId == addr.id
                          ? NovaColors.greenSoft
                          : Colors.white,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: _selectedAddressId == addr.id
                            ? NovaColors.greenPrimary
                            : NovaColors.border,
                      ),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(
                          _selectedAddressId == addr.id
                              ? Icons.radio_button_checked
                              : Icons.radio_button_off,
                          size: 18,
                          color: _selectedAddressId == addr.id
                              ? NovaColors.greenPrimary
                              : NovaColors.inkMuted,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '${addr.label} — ${addr.recipientName} (${addr.recipientPhone})',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w600,
                                  fontSize: 12.5,
                                  color: NovaColors.inkPrimary,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                '${addr.addressLine1}, ${addr.cityProvince}',
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: NovaColors.inkSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            InkWell(
              borderRadius: BorderRadius.circular(12),
              onTap: () => setState(() => _selectedAddressId = null),
              child: Container(
                padding: const EdgeInsets.all(13),
                decoration: BoxDecoration(
                  color: _selectedAddressId == null
                      ? NovaColors.greenSoft
                      : Colors.white,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: _selectedAddressId == null
                        ? NovaColors.greenPrimary
                        : NovaColors.border,
                  ),
                ),
                child: Row(
                  children: [
                    Icon(
                      _selectedAddressId == null
                          ? Icons.radio_button_checked
                          : Icons.radio_button_off,
                      size: 18,
                      color: _selectedAddressId == null
                          ? NovaColors.greenPrimary
                          : NovaColors.inkMuted,
                    ),
                    const SizedBox(width: 10),
                    const Text(
                      'Use a new address',
                      style: TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                        color: NovaColors.inkPrimary,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 14),
          ],

          if (isTwoColForm) ...[
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(child: nameField),
                const SizedBox(width: 14),
                Expanded(child: phoneField),
              ],
            ),
            const SizedBox(height: 14),
            if (_selectedAddressId == null)
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(child: emailField),
                  const SizedBox(width: 14),
                  Expanded(child: provinceDropdown),
                ],
              )
            else
              emailField,
          ] else ...[
            nameField,
            const SizedBox(height: 12),
            phoneField,
            const SizedBox(height: 12),
            emailField,
            if (_selectedAddressId == null) ...[
              const SizedBox(height: 12),
              provinceDropdown,
            ],
          ],

          if (_selectedAddressId == null) ...[
            const SizedBox(height: 14),
            TextFormField(
              controller: _addressCtrl,
              textInputAction: TextInputAction.done,
              decoration: const InputDecoration(
                labelText: 'Street & House Address *',
                hintText: 'House / Condo #, Street #',
              ),
              validator: (v) => (v == null || v.trim().length < 4)
                  ? 'Street & house address is required'
                  : null,
            ),
            const SizedBox(height: 8),
            if (_showNotes)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: TextFormField(
                  controller: _notesCtrl,
                  maxLines: 2,
                  decoration: const InputDecoration(
                    labelText: 'Delivery Notes (Optional)',
                    hintText: 'Preferred delivery hours or gate code',
                  ),
                ),
              )
            else
              TextButton(
                onPressed: () => setState(() => _showNotes = true),
                style: TextButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  minimumSize: Size.zero,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                ),
                child: const Text(
                  '+ Add delivery note (optional)',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                    color: NovaColors.inkSecondary,
                  ),
                ),
              ),
          ],
        ],
      ),
    );
  }

  Widget _buildPaymentMethodCard(bool hasActiveOrder, bool isApproved) {
    return _WebsiteSectionCard(
      stepLabel: '2. PAYMENT METHOD',
      stepLabelColor: NovaColors.inkPrimary,
      backgroundColor: NovaColors.bgSoft,
      child: Column(
        children: [
          _PaymentOptionCard(
            selected: _paymentMethod == 'aba_payway',
            disabled: hasActiveOrder || _submitting || isApproved,
            accentColor: NovaColors.abaBlue,
            leading: const AbaKhqrBadge(size: 44),
            title: 'ABA KHQR',
            subtitle: 'Scan or pay with ABA Mobile & any bank app',
            onTap: () => setState(() => _paymentMethod = 'aba_payway'),
          ),
          const SizedBox(height: 12),
          _PaymentOptionCard(
            selected: _paymentMethod == 'cod',
            disabled: hasActiveOrder || _submitting || isApproved,
            accentColor: NovaColors.greenPrimary,
            leading: Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: NovaColors.greenSoft,
                borderRadius: BorderRadius.circular(11),
              ),
              child: const Icon(
                Icons.payments_outlined,
                color: NovaColors.greenPrimary,
                size: 21,
              ),
            ),
            title: 'Cash on Delivery (COD)',
            subtitle: 'Pay in USD upon delivery arrival.',
            onTap: () => setState(() => _paymentMethod = 'cod'),
          ),
        ],
      ),
    );
  }

  Widget _buildOrderSummaryCard({
    required AppState state,
    required CartData cart,
    required bool hasActiveOrder,
    required int itemCount,
    required double subtotalNum,
    required double discountNum,
    required double shippingNum,
    required double totalNum,
  }) {
    final fxFormatted =
        NumberFormat('#,##0', 'en_US').format(state.exchangeRate.round());

    return _WebsiteSectionCard(
      stepLabel: '3. ORDER SUMMARY',
      backgroundColor: NovaColors.bgSecondary,
      trailingHeader: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(999),
          border: Border.all(color: NovaColors.border),
        ),
        child: Text(
          '$itemCount ${itemCount == 1 ? 'item' : 'items'}',
          style: const TextStyle(
            fontSize: 10.5,
            fontWeight: FontWeight.w600,
            color: NovaColors.inkSecondary,
          ),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (itemCount > 0)
            Container(
              decoration: const BoxDecoration(
                border: Border.symmetric(
                  horizontal: BorderSide(color: NovaColors.border),
                ),
              ),
              child: Column(
                children: [
                  if (hasActiveOrder)
                    for (var i = 0; i < _activeOrder!.items.length; i++) ...[
                      if (i > 0)
                        const Divider(height: 1, color: NovaColors.border),
                      _SummaryItemRow(
                        name: cleanCatalogLabel(
                            _activeOrder!.items[i].productName),
                        variantQty:
                            '${cleanCatalogLabel(_activeOrder!.items[i].variantName)} × ${_activeOrder!.items[i].quantity}',
                        price: state.formatPrice(
                          usdAmount: _activeOrder!.items[i].lineTotal,
                        ),
                      ),
                    ]
                  else
                    for (var i = 0; i < cart.items.length; i++) ...[
                      if (i > 0)
                        const Divider(height: 1, color: NovaColors.border),
                      _SummaryItemRow(
                        name: cleanCatalogLabel(
                          cart.items[i].variant?.product?.name ??
                              'Variant #${cart.items[i].productVariantId}',
                        ),
                        variantQty:
                            '${cleanCatalogLabel(cart.items[i].variant?.variantName)} × ${cart.items[i].quantity}',
                        price: state.formatPrice(
                          pair: cart.items[i].linePricing,
                          usdAmount: cart.items[i].lineTotal,
                        ),
                        thumbnailUrl: state.resolveCartItemImageUrl(cart.items[i]),
                      ),
                    ],
                ],
              ),
            ),

          if (!hasActiveOrder) ...[
            const SizedBox(height: 12),
            if (_showCoupon)
              TextFormField(
                controller: _couponCtrl,
                textCapitalization: TextCapitalization.characters,
                decoration: const InputDecoration(
                  labelText: 'Promo Code',
                  hintText: 'WELCOME10',
                  fillColor: Colors.white,
                ),
              )
            else
              TextButton(
                onPressed: () => setState(() => _showCoupon = true),
                style: TextButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 2),
                  minimumSize: Size.zero,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                ),
                child: const Text(
                  '+ Add promo code',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                    color: NovaColors.inkSecondary,
                  ),
                ),
              ),
          ],

          const SizedBox(height: 14),
          const Divider(height: 1, color: NovaColors.border),
          const SizedBox(height: 12),

          _PriceRow(
            label: 'Subtotal',
            value: state.formatPrice(usdAmount: subtotalNum.toStringAsFixed(2)),
          ),
          if (discountNum > 0) ...[
            const SizedBox(height: 7),
            _PriceRow(
              label: 'Discount',
              value:
                  '-${state.formatPrice(usdAmount: discountNum.toStringAsFixed(2))}',
              valueColor: NovaColors.greenPrimary,
            ),
          ],
          const SizedBox(height: 7),
          _PriceRow(
            label: 'Delivery (1–3 days)',
            value: state.formatPrice(usdAmount: shippingNum.toStringAsFixed(2)),
          ),
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 11),
            child: Divider(height: 1, color: NovaColors.border),
          ),
          _PriceRow(
            label: 'Total',
            value: state.formatPrice(usdAmount: totalNum.toStringAsFixed(2)),
            bold: true,
          ),
          const SizedBox(height: 3),
          Align(
            alignment: Alignment.centerRight,
            child: Text(
              '${state.abaExchangeRate?.isLiveAba == true ? 'ABA Bank FX' : 'Store FX'}: 1 USD = $fxFormatted ៛',
              style: const TextStyle(fontSize: 10.5, color: NovaColors.inkMuted),
            ),
          ),

          const SizedBox(height: 18),

          // Exact website inline action block (mirrors PayWayHostedPanel.tsx compact mode)
          if (hasActiveOrder)
            _buildInlinePayWayStatusPanel(_activeOrder!)
          else
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: _paymentMethod == 'cod'
                      ? NovaColors.greenPrimary
                      : NovaColors.abaBlue,
                  minimumSize: const Size(0, 48),
                ),
                onPressed: _submitting ? null : _submitOrder,
                child: _submitting
                    ? const Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          SizedBox(
                            width: 16,
                            height: 16,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          ),
                          SizedBox(width: 9),
                          Text('PREPARING CHECKOUT...'),
                        ],
                      )
                    : Text(
                        _paymentMethod == 'aba_payway'
                            ? 'PAY WITH ABA KHQR'
                            : 'COMPLETE ORDER',
                      ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildInlinePayWayStatusPanel(OrderRecord order) {
    final isOpening = _payWayStage == _PayWayStage.opening;
    final isApproved = _payWayStage == _PayWayStage.approved;
    final isVerifying = _payWayStage == _PayWayStage.verifying;
    final isProblem = _payWayStage == _PayWayStage.cancelled ||
        _payWayStage == _PayWayStage.declined ||
        _payWayStage == _PayWayStage.error;

    // Seamless website 1-click active state while floating ABA PayWay modal is presented
    if (isOpening) {
      return SizedBox(
        width: double.infinity,
        child: ElevatedButton.icon(
          style: ElevatedButton.styleFrom(
            backgroundColor: NovaColors.abaBlue,
            disabledBackgroundColor: NovaColors.abaBlue.withValues(alpha: 0.88),
            disabledForegroundColor: Colors.white,
            minimumSize: const Size(0, 48),
          ),
          onPressed: null,
          icon: const Icon(Icons.qr_code_2_rounded, size: 18),
          label: const Text('OPENING ABA KHQR...'),
        ),
      );
    }

    if (isApproved) {
      return Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: NovaColors.greenSoft,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: NovaColors.greenPrimary.withValues(alpha: 0.25),
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Row(
              children: [
                Icon(
                  Icons.check_circle_outline_rounded,
                  size: 18,
                  color: NovaColors.greenPrimary,
                ),
                SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Payment Approved & Verified Server-Side',
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: NovaColors.greenPrimary,
                    ),
                  ),
                ),
              ],
            ),
            if (_verificationResult?.apv != null) ...[
              const SizedBox(height: 6),
              Text(
                'Approval Code (APV): ${_verificationResult!.apv}',
                style: const TextStyle(
                  fontFamily: 'monospace',
                  fontSize: 11.5,
                  color: Color(0xFF475569),
                ),
              ),
            ],
            const SizedBox(height: 12),
            ElevatedButton(
              onPressed: () {
                Navigator.of(context).pushReplacement(
                  MaterialPageRoute(
                    builder: (_) => OrderSuccessScreen(
                      order: order,
                      verification: _verificationResult,
                    ),
                  ),
                );
              },
              child: const Text('VIEW ORDER RECEIPT'),
            ),
          ],
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.only(top: 14),
      decoration: const BoxDecoration(
        border: Border(top: BorderSide(color: NovaColors.border)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (_payWayStage == _PayWayStage.pending || isVerifying)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              decoration: BoxDecoration(
                color: NovaColors.abaSoft,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: NovaColors.abaBorder),
              ),
              child: Row(
                children: [
                  if (isVerifying)
                    const SizedBox(
                      width: 15,
                      height: 15,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: NovaColors.abaBlue,
                      ),
                    )
                  else
                    const Icon(
                      Icons.schedule_rounded,
                      size: 16,
                      color: NovaColors.abaBlue,
                    ),
                  const SizedBox(width: 9),
                  Expanded(
                    child: Text(
                      isVerifying
                          ? 'Verifying payment with ABA PayWay...'
                          : 'Awaiting payment completion in ABA PayWay',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w500,
                        color: Color(0xFF0F172A),
                      ),
                    ),
                  ),
                  const SizedBox(width: 6),
                  Text(
                    order.orderNumber,
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 10,
                      color: NovaColors.inkSecondary,
                    ),
                  ),
                ],
              ),
            ),

          if (isProblem)
            Container(
              padding: const EdgeInsets.all(13),
              decoration: BoxDecoration(
                color: NovaColors.dangerSoft,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: NovaColors.danger.withValues(alpha: 0.25),
                ),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(
                    Icons.cancel_outlined,
                    size: 18,
                    color: NovaColors.danger,
                  ),
                  const SizedBox(width: 9),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _payWayStage == _PayWayStage.cancelled
                              ? 'Payment Cancelled'
                              : _payWayStage == _PayWayStage.declined
                                  ? 'Payment Declined'
                                  : 'Payment Verification Error',
                          style: const TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: NovaColors.danger,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          _payWayErrorMessage ??
                              _verificationResult?.message ??
                              'Payment not completed.',
                          style: const TextStyle(
                            fontSize: 12,
                            color: NovaColors.inkPrimary,
                          ),
                        ),
                        const SizedBox(height: 3),
                        const Text(
                          'Check merchant-profile configuration with ABA PayWay support if a method or currency is unavailable.',
                          style: TextStyle(
                            fontSize: 11,
                            color: NovaColors.inkSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),

          const SizedBox(height: 12),

          ElevatedButton.icon(
            style: ElevatedButton.styleFrom(
              backgroundColor: NovaColors.abaBlue,
              minimumSize: const Size(0, 44),
            ),
            onPressed: (isVerifying || _closingTx)
                ? null
                : () => _openPayWayModal(
                      order,
                      existingSession: isProblem ? null : _activeKhqrSession,
                    ),
            icon: const Icon(Icons.qr_code_2_rounded, size: 18),
            label: Text(
              _payWayStage == _PayWayStage.pending
                  ? 'RE-OPEN ABA KHQR'
                  : 'OPEN ABA KHQR',
            ),
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    backgroundColor: Colors.white,
                    side: const BorderSide(color: Color(0xFFCBD5E1)),
                    minimumSize: const Size(0, 40),
                  ),
                  onPressed: (isVerifying || _closingTx)
                      ? null
                      : () => _verifyPayWayServerSide(),
                  icon: const Icon(Icons.refresh_rounded, size: 15),
                  label: const Text(
                    'Verify Payment Status',
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 12),
                  ),
                ),
              ),
              if (isProblem) ...[
                const SizedBox(width: 8),
                OutlinedButton(
                  style: OutlinedButton.styleFrom(
                    backgroundColor: const Color(0xFFF8FAFC),
                    side: const BorderSide(color: Color(0xFFCBD5E1)),
                    minimumSize: const Size(0, 40),
                  ),
                  onPressed: _prepareFreshSession,
                  child: const Text(
                    'Fresh Session',
                    style: TextStyle(fontSize: 12),
                  ),
                ),
              ],
            ],
          ),
          if (_payWayStage == _PayWayStage.pending) ...[
            const SizedBox(height: 4),
            Center(
              child: TextButton(
                onPressed: _closingTx ? null : _closeOpenTransaction,
                style: TextButton.styleFrom(
                  foregroundColor: NovaColors.danger,
                  textStyle: const TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                child: Text(
                  _closingTx ? 'Closing transaction...' : 'Close Transaction',
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// Exact website collapsed green reserved-order summary banner (CheckoutPage.tsx lines 725–742).
class _ReservedOrderCard extends StatelessWidget {
  const _ReservedOrderCard({required this.order});

  final OrderRecord order;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: NovaColors.greenSoft.withValues(alpha: 0.85),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(
          color: NovaColors.greenPrimary.withValues(alpha: 0.25),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.check_circle_outline_rounded,
                size: 17,
                color: NovaColors.greenPrimary,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Order ${order.orderNumber}',
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: NovaColors.greenPrimary,
                  ),
                ),
              ),
              if (order.cityProvince.isNotEmpty) ...[
                const Icon(
                  Icons.location_on_outlined,
                  size: 14,
                  color: NovaColors.greenPrimary,
                ),
                const SizedBox(width: 3),
                Text(
                  order.cityProvince,
                  style: const TextStyle(
                    fontSize: 11.5,
                    color: NovaColors.greenPrimary,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ],
          ),
          const SizedBox(height: 6),
          Text(
            [
              order.customerName,
              if (order.customerPhone != null && order.customerPhone!.isNotEmpty)
                order.customerPhone!,
              if (order.addressLine1.isNotEmpty) order.addressLine1,
            ].join(' · '),
            style: const TextStyle(
              fontSize: 12.5,
              color: Color(0xFF334155),
            ),
          ),
        ],
      ),
    );
  }
}

/// Exact website 3-step progress bar (`CheckoutStepIndicator` in AbaPayWayTrustBadges.tsx).
class _WebsiteStepIndicator extends StatelessWidget {
  const _WebsiteStepIndicator({
    required this.currentStep,
    this.completed = false,
  });

  final int currentStep;
  final bool completed;

  @override
  Widget build(BuildContext context) {
    const labels = ['Shipping', 'Payment', 'Complete'];
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
      decoration: BoxDecoration(
        color: NovaColors.bgMain,
        borderRadius: BorderRadius.circular(NovaRadius.card),
        border: Border.all(color: NovaColors.border),
      ),
      child: Row(
        children: [
          for (var i = 0; i < labels.length; i++) ...[
            _StepItem(
              number: i + 1,
              label: labels[i],
              isDone: completed || currentStep > i + 1,
              isCurrent: !completed && currentStep == i + 1,
            ),
            if (i < labels.length - 1)
              Expanded(
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 220),
                  height: 1.5,
                  margin: const EdgeInsets.symmetric(horizontal: 8),
                  decoration: BoxDecoration(
                    color: (completed || currentStep > i + 1)
                        ? NovaColors.greenPrimary.withValues(alpha: 0.45)
                        : NovaColors.border,
                    borderRadius: BorderRadius.circular(99),
                  ),
                ),
              ),
          ],
        ],
      ),
    );
  }
}

class _StepItem extends StatelessWidget {
  const _StepItem({
    required this.number,
    required this.label,
    required this.isDone,
    required this.isCurrent,
  });

  final int number;
  final String label;
  final bool isDone;
  final bool isCurrent;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        AnimatedContainer(
          duration: const Duration(milliseconds: 220),
          width: 26,
          height: 26,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: isDone
                ? NovaColors.greenPrimary
                : isCurrent
                    ? NovaColors.greenPrimary
                    : NovaColors.bgSoft,
            border: (!isDone && !isCurrent)
                ? Border.all(color: NovaColors.borderStrong)
                : null,
            boxShadow: isCurrent
                ? [
                    BoxShadow(
                      color: NovaColors.greenPrimary.withValues(alpha: 0.14),
                      spreadRadius: 3,
                    ),
                  ]
                : null,
          ),
          alignment: Alignment.center,
          child: isDone
              ? const Icon(Icons.check_rounded, size: 14, color: Colors.white)
              : Text(
                  '$number',
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: isCurrent ? Colors.white : NovaColors.inkSecondary,
                    fontFeatures: NovaTypography.tabular,
                  ),
                ),
        ),
        const SizedBox(width: 7),
        Text(
          label,
          style: TextStyle(
            fontSize: 12,
            fontWeight: isCurrent || isDone ? FontWeight.w600 : FontWeight.w500,
            color: isDone
                ? NovaColors.greenPrimary
                : isCurrent
                    ? NovaColors.inkPrimary
                    : NovaColors.inkSecondary,
          ),
        ),
      ],
    );
  }
}

class _WebsiteSectionCard extends StatelessWidget {
  const _WebsiteSectionCard({
    required this.stepLabel,
    required this.child,
    this.backgroundColor = Colors.white,
    this.stepLabelColor = NovaColors.inkPrimary,
    this.trailingHeader,
  });

  final String stepLabel;
  final Widget child;
  final Color backgroundColor;
  final Color stepLabelColor;
  final Widget? trailingHeader;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: BorderRadius.circular(NovaRadius.card),
        border: Border.all(color: NovaColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  stepLabel,
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.9,
                    color: stepLabelColor,
                  ),
                ),
              ),
              ?trailingHeader,
            ],
          ),
          const SizedBox(height: 16),
          child,
        ],
      ),
    );
  }
}

class _SummaryItemRow extends StatelessWidget {
  const _SummaryItemRow({
    required this.name,
    required this.variantQty,
    required this.price,
    this.thumbnailUrl,
  });

  final String name;
  final String variantQty;
  final String price;
  final String? thumbnailUrl;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 11),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          if (thumbnailUrl != null && thumbnailUrl!.isNotEmpty) ...[
            Container(
              width: 40,
              height: 46,
              decoration: BoxDecoration(
                color: NovaColors.bgMain,
                borderRadius: BorderRadius.circular(NovaRadius.sm),
                border: Border.all(color: NovaColors.border),
              ),
              clipBehavior: Clip.antiAlias,
              child: NovaNetworkImage(
                url: thumbnailUrl!,
                compactFallback: true,
              ),
            ),
            const SizedBox(width: 11),
          ],
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(right: 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    name,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                      color: NovaColors.inkPrimary,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    variantQty,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 11.5,
                      color: NovaColors.inkSecondary,
                    ),
                  ),
                ],
              ),
            ),
          ),
          Text(
            price,
            style: NovaTypography.price(
              fontSize: 12.5,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

class _PaymentOptionCard extends StatelessWidget {
  const _PaymentOptionCard({
    required this.selected,
    required this.disabled,
    required this.accentColor,
    required this.leading,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final bool selected;
  final bool disabled;
  final Color accentColor;
  final Widget leading;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Opacity(
      opacity: disabled ? 0.62 : 1.0,
      child: InkWell(
        borderRadius: BorderRadius.circular(NovaRadius.productCard),
        onTap: disabled ? null : onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          curve: Curves.easeOutCubic,
          padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 14),
          decoration: BoxDecoration(
            color: NovaColors.bgMain,
            borderRadius: BorderRadius.circular(NovaRadius.productCard),
            border: Border.all(
              color: selected ? accentColor : NovaColors.border,
              width: selected ? 1.6 : 1,
            ),
            boxShadow: selected ? NovaShadows.subtle : NovaShadows.none,
          ),
          child: Row(
            children: [
              leading,
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        fontSize: 14.5,
                        fontWeight: FontWeight.w700,
                        color: NovaColors.inkPrimary,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: const TextStyle(
                        fontSize: 12.5,
                        color: NovaColors.inkSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              AnimatedContainer(
                duration: const Duration(milliseconds: 180),
                width: 24,
                height: 24,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: selected ? accentColor : Colors.transparent,
                  border: Border.all(
                    color: selected ? accentColor : NovaColors.borderStrong,
                    width: 1.5,
                  ),
                ),
                child: selected
                    ? const Icon(
                        Icons.check_rounded,
                        size: 14,
                        color: Colors.white,
                      )
                    : null,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _PriceRow extends StatelessWidget {
  const _PriceRow({
    required this.label,
    required this.value,
    this.bold = false,
    this.valueColor,
  });

  final String label;
  final String value;
  final bool bold;
  final Color? valueColor;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(
          label,
          style: TextStyle(
            fontSize: bold ? 14.5 : 13,
            fontWeight: bold ? FontWeight.w700 : FontWeight.w400,
            color: bold ? NovaColors.inkPrimary : NovaColors.inkSecondary,
          ),
        ),
        Text(
          value,
          style: NovaTypography.price(
            fontSize: bold ? 16 : 13,
            fontWeight: bold ? FontWeight.w700 : FontWeight.w600,
            color: valueColor ?? NovaColors.inkPrimary,
          ),
        ),
      ],
    );
  }
}

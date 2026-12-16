import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import '../../core/animations/app_motion.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/responsive/responsive_layout.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';

part 'orders_tracking_section.dart';
part 'orders_history_card.dart';

bool _matchesOrderFilter(OrderRecord o, String filter) {
  if (filter == 'all') return true;
  final st = o.orderStatus.toLowerCase();
  final ps = o.paymentStatus.toLowerCase();
  return switch (filter) {
    'active' => st != 'delivered' &&
        st != 'completed' &&
        st != 'cancelled' &&
        st != 'canceled',
    'paid' => ps == 'paid' || ps == 'approved',
    'delivered' => st == 'delivered' || st == 'completed',
    _ => true,
  };
}

class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key, this.enableLivePolling = true});

  final bool enableLivePolling;

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

bool _isActiveOrderStatus(String status) {
  final st = status.toLowerCase();
  return st != 'delivered' &&
      st != 'completed' &&
      st != 'cancelled' &&
      st != 'canceled' &&
      st != 'returned';
}

class _OrdersScreenState extends State<OrdersScreen>
    with WidgetsBindingObserver {
  final _trackCtrl = TextEditingController();
  final _scrollCtrl = ScrollController();

  List<OrderRecord> _orders = const [];
  bool _loadingOrders = false;
  String? _ordersError;

  OrderTrackingResponse? _tracked;
  bool _trackingLoading = false;
  String? _trackingError;
  String _historyFilter = 'all'; // all | active | paid | delivered

  bool _lastAuthState = false;
  int _lastOrdersRevision = -1;
  int _lastSelectedTab = 0;
  Timer? _livePollTimer;
  bool _silentSyncing = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final state = context.read<AppState>();
      _lastAuthState = state.isAuthenticated;
      _lastOrdersRevision = state.ordersRevision;
      _lastSelectedTab = state.selectedTab;
      if (_lastAuthState) _loadOrders();
      _syncLiveTimer();
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && mounted) {
      unawaited(_refreshActiveOrdersSilently());
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final state = context.watch<AppState>();
    final auth = state.isAuthenticated;
    final revChanged = state.ordersRevision != _lastOrdersRevision;
    final enteredOrdersTab = state.selectedTab == 3 && _lastSelectedTab != 3;
    _lastOrdersRevision = state.ordersRevision;
    _lastSelectedTab = state.selectedTab;

    if (auth != _lastAuthState) {
      _lastAuthState = auth;
      if (auth) {
        _loadOrders();
      } else {
        setState(() => _orders = const []);
      }
    } else if (auth && (revChanged || enteredOrdersTab)) {
      _loadOrders(silent: enteredOrdersTab && _orders.isNotEmpty);
      if (enteredOrdersTab && _tracked != null) {
        unawaited(_performTrackByNumber(_tracked!.orderNumber, silent: true));
      }
    } else if (enteredOrdersTab && _tracked != null) {
      unawaited(_performTrackByNumber(_tracked!.orderNumber, silent: true));
    }

    final queued = state.queuedTrackOrderNumber;
    if (queued != null && queued.isNotEmpty) {
      final orderNum = state.consumeQueuedTrackOrderNumber();
      if (orderNum != null && orderNum.isNotEmpty) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) _trackByNumber(orderNum);
        });
      }
    }
    _syncLiveTimer();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _livePollTimer?.cancel();
    _trackCtrl.dispose();
    _scrollCtrl.dispose();
    super.dispose();
  }

  void _syncLiveTimer() {
    if (!widget.enableLivePolling || !mounted) {
      _livePollTimer?.cancel();
      _livePollTimer = null;
      return;
    }

    final isTabActive = _lastSelectedTab == 3 ||
        context.read<AppState>().selectedTab == 3;
    final hasActiveTracked =
        _tracked != null && _isActiveOrderStatus(_tracked!.orderStatus);
    final hasActiveHistory =
        _orders.any((o) => _isActiveOrderStatus(o.orderStatus));

    if (isTabActive && (hasActiveTracked || hasActiveHistory)) {
      _livePollTimer ??= Timer.periodic(
        const Duration(seconds: 5),
        (_) => unawaited(_refreshActiveOrdersSilently()),
      );
    } else {
      _livePollTimer?.cancel();
      _livePollTimer = null;
    }
  }

  Future<void> _refreshActiveOrdersSilently() async {
    if (_silentSyncing || !mounted) return;
    _silentSyncing = true;
    try {
      final state = context.read<AppState>();
      if (_tracked != null && _isActiveOrderStatus(_tracked!.orderStatus)) {
        await _performTrackByNumber(_tracked!.orderNumber, silent: true);
      }
      if (mounted &&
          state.isAuthenticated &&
          _orders.any((o) => _isActiveOrderStatus(o.orderStatus))) {
        await _loadOrders(silent: true);
      }
    } finally {
      _silentSyncing = false;
      _syncLiveTimer();
    }
  }

  Future<void> _loadOrders({bool silent = false}) async {
    if (!silent) {
      setState(() {
        _loadingOrders = true;
        _ordersError = null;
      });
    }
    try {
      final res = await context.read<AppState>().repository.getMyOrders();
      if (!mounted) return;
      setState(() {
        _orders = res.orders;
        _ordersError = null;
      });
    } catch (e) {
      if (mounted && !silent) setState(() => _ordersError = e.toString());
    } finally {
      if (mounted) {
        if (!silent) setState(() => _loadingOrders = false);
        _syncLiveTimer();
      }
    }
  }

  Future<void> _trackByNumber([String? preset]) =>
      _performTrackByNumber(preset);

  Future<void> _performTrackByNumber(
    String? preset, {
    bool silent = false,
  }) async {
    final code = (preset ?? _trackCtrl.text).trim();
    if (code.isEmpty) return;
    if (!silent) {
      NovaMotion.hapticSelection();
      if (preset != null) {
        _trackCtrl.text = preset;
        if (_scrollCtrl.hasClients && _scrollCtrl.offset > 40) {
          _scrollCtrl.animateTo(
            0,
            duration: NovaMotion.medium,
            curve: NovaMotion.easeOut,
          );
        }
      }

      setState(() {
        _trackingLoading = true;
        _trackingError = null;
      });
    }
    try {
      final state = context.read<AppState>();
      final res = await state.repository.trackOrder(code);
      if (!mounted) return;
      unawaited(
        state.recordRecentOrder(
          orderNumber: res.orderNumber,
          grandTotal: res.grandTotal ?? '0.00',
          paymentMethod: res.paymentMethod ?? 'aba_payway',
          paymentStatus: res.paymentStatus,
          orderStatus: res.orderStatus,
          placedAt: res.placedAt,
        ),
      );
      setState(() {
        _tracked = res;
        _trackingError = null;
      });
    } catch (e) {
      if (mounted && !silent) {
        setState(() {
          _tracked = null;
          _trackingError = cleanCatalogLabel(e.toString());
        });
      }
    } finally {
      if (mounted) {
        if (!silent) setState(() => _trackingLoading = false);
        _syncLiveTimer();
      }
    }
  }

  Future<void> _copyOrderNumber(String orderNumber) async {
    NovaMotion.hapticSelection();
    await Clipboard.setData(ClipboardData(text: orderNumber));
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text('${NovaStrings.of(context).copied} $orderNumber'),
          duration: const Duration(seconds: 2),
        ),
      );
  }

  void _openAbaDetailSheet(OrderRecord order) {
    final repo = context.read<AppState>().repository;
    showPayWayTransactionDetailSheet(
      context,
      orderLabel: order.orderNumber,
      loader: () => repo.getPayWayTransactionDetail(
        orderNumber: order.orderNumber,
        tranId: order.payments.firstOrNull?.providerReference,
        email: order.customerEmail,
        phone: order.customerPhone,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final l10n = NovaStrings.of(context);
    final filteredOrders =
        _orders.where((o) => _matchesOrderFilter(o, _historyFilter)).toList();

    return Scaffold(
      backgroundColor: NovaColors.bgMain,
      appBar: AppBar(
        backgroundColor: NovaColors.bgMain,
        title: Text(l10n.ordersTitle),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1),
        ),
        actions: [
          if (state.isAuthenticated)
            IconButton(
              tooltip: 'Refresh orders',
              icon: const Icon(Icons.refresh_rounded, size: 21),
              onPressed: () {
                NovaMotion.hapticSelection();
                _loadOrders();
              },
            ),
          const SizedBox(width: 6),
        ],
      ),
      body: LayoutBuilder(
        builder: (context, constraints) {
          final hPad = NovaBreakpoints.horizontalPadding(constraints.maxWidth);
          return RefreshIndicator(
            color: NovaColors.greenPrimary,
            onRefresh: () async {
              if (state.isAuthenticated) await _loadOrders();
              if (_trackCtrl.text.trim().isNotEmpty) await _trackByNumber();
            },
            child: ListView(
              controller: _scrollCtrl,
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.only(bottom: 36),
              children: [
                _TrackLookupSection(
                  hPad: hPad,
                  controller: _trackCtrl,
                  trackingLoading: _trackingLoading,
                  trackingError: _trackingError,
                  tracked: _tracked,
                  onTrack: _trackByNumber,
                  onClearInput: () {
                    _trackCtrl.clear();
                    setState(() {
                      _tracked = null;
                      _trackingError = null;
                    });
                  },
                  onInputChanged: () => setState(() {}),
                  onDismissTracked: () => setState(() => _tracked = null),
                  onCopyOrderNumber: _copyOrderNumber,
                ),
                Padding(
                  padding: EdgeInsets.fromLTRB(hPad, 22, hPad, 0),
                  child: NovaMaxWidth(
                    maxWidth: 820,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.baseline,
                          textBaseline: TextBaseline.alphabetic,
                          children: [
                            Expanded(
                              child: Text(
                                l10n.orderHistory,
                                style: NovaTypography.headingMedium(
                                  isKhmer: l10n.isKhmer,
                                ),
                              ),
                            ),
                            if (state.isAuthenticated &&
                                !_loadingOrders &&
                                _orders.isNotEmpty)
                              Text(
                                l10n.ordersCountLabel(_orders.length),
                                style: NovaTypography.caption(
                                  color: NovaColors.inkSecondary,
                                  fontWeight: FontWeight.w600,
                                  isKhmer: l10n.isKhmer,
                                ),
                              ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        if (!state.isAuthenticated)
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(18),
                            decoration: BoxDecoration(
                              color: NovaColors.bgSoft,
                              borderRadius: BorderRadius.circular(
                                NovaRadius.productCard,
                              ),
                              border: Border.all(color: NovaColors.border),
                            ),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.center,
                              children: [
                                Container(
                                  width: 44,
                                  height: 44,
                                  decoration: const BoxDecoration(
                                    color: NovaColors.greenSoft,
                                    shape: BoxShape.circle,
                                  ),
                                  child: const Icon(
                                    Icons.person_outline_rounded,
                                    color: NovaColors.greenPrimary,
                                    size: 22,
                                  ),
                                ),
                                const SizedBox(width: 14),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        l10n.signInTitle,
                                        style: NovaTypography.headingSmall(
                                          isKhmer: l10n.isKhmer,
                                        ),
                                      ),
                                      const SizedBox(height: 3),
                                      Text(
                                        l10n.signInOrdersHint,
                                        style: NovaTypography.bodySmall(
                                          color: NovaColors.inkSecondary,
                                          isKhmer: l10n.isKhmer,
                                        ),
                                      ),
                                      const SizedBox(height: 12),
                                      ElevatedButton(
                                        style: ElevatedButton.styleFrom(
                                          minimumSize: const Size(0, 40),
                                          padding: const EdgeInsets.symmetric(
                                            horizontal: 18,
                                          ),
                                        ),
                                        onPressed: () =>
                                            state.setSelectedTab(4),
                                        child: Text(l10n.signInTab),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          )
                        else if (_loadingOrders)
                          NovaShimmer(
                            child: Column(
                              children: const [
                                NovaOrderCardSkeleton(),
                                NovaOrderCardSkeleton(),
                                NovaOrderCardSkeleton(),
                              ],
                            ),
                          )
                        else if (_ordersError != null)
                          NovaErrorView(
                            message: _ordersError!,
                            onRetry: _loadOrders,
                          )
                        else if (_orders.isEmpty)
                          Container(
                            width: double.infinity,
                            decoration: BoxDecoration(
                              color: NovaColors.bgSoft,
                              borderRadius: BorderRadius.circular(
                                NovaRadius.productCard,
                              ),
                              border: Border.all(color: NovaColors.border),
                            ),
                            child: NovaEmptyView(
                              icon: Icons.receipt_long_outlined,
                              title: l10n.noOrdersTitle,
                              subtitle: l10n.noOrdersSubtitle,
                              actionLabel: l10n.heroCta,
                              onAction: () => state.setSelectedTab(1),
                            ),
                          )
                        else ...[
                          _OrderStatusFilterStrip(
                            selected: _historyFilter,
                            orders: _orders,
                            onSelect: (val) =>
                                setState(() => _historyFilter = val),
                          ),
                          const SizedBox(height: 16),
                          if (filteredOrders.isEmpty)
                            Container(
                              width: double.infinity,
                              padding: const EdgeInsets.symmetric(
                                horizontal: 20,
                                vertical: 28,
                              ),
                              decoration: BoxDecoration(
                                color: NovaColors.bgSoft,
                                borderRadius: BorderRadius.circular(
                                  NovaRadius.productCard,
                                ),
                                border: Border.all(color: NovaColors.border),
                              ),
                              child: Column(
                                children: [
                                  const Icon(
                                    Icons.filter_list_off_rounded,
                                    size: 28,
                                    color: NovaColors.inkMuted,
                                  ),
                                  const SizedBox(height: 10),
                                  Text(
                                    l10n.noFilteredOrdersTitle,
                                    textAlign: TextAlign.center,
                                    style: NovaTypography.bodyMedium(
                                      fontWeight: FontWeight.w600,
                                      isKhmer: l10n.isKhmer,
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  OutlinedButton(
                                    style: OutlinedButton.styleFrom(
                                      minimumSize: const Size(0, 38),
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 16,
                                      ),
                                    ),
                                    onPressed: () =>
                                        setState(() => _historyFilter = 'all'),
                                    child: Text(l10n.showAllOrders),
                                  ),
                                ],
                              ),
                            )
                          else
                            for (final ord in filteredOrders)
                              _OrderHistoryCard(
                                order: ord,
                                formattedTotal: state.formatPrice(
                                  usdAmount: ord.grandTotal,
                                ),
                                onCopyNumber: () =>
                                    _copyOrderNumber(ord.orderNumber),
                                onTrack: () => _trackByNumber(ord.orderNumber),
                                onOpenDetails: () =>
                                    _showOrderDetailsSheet(ord),
                                onOpenAbaDetail: ord.paymentMethod == 'aba_payway'
                                    ? () => _openAbaDetailSheet(ord)
                                    : null,
                              ),
                        ],
                      ],
                    ),
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  void _showOrderDetailsSheet(OrderRecord order) {
    final state = context.read<AppState>();
    final l10n = NovaStrings.of(context);
    final paymentLabel =
        order.paymentMethod == 'aba_payway' ? 'ABA KHQR' : 'Cash on Delivery';
    final apv = order.payments.firstOrNull?.apv;
    final tranId = order.payments.firstOrNull?.providerReference;
    final discountNum = double.tryParse(order.discountTotal) ?? 0;
    final location = [
      if (order.addressLine1.trim().isNotEmpty) order.addressLine1.trim(),
      if (order.cityProvince.trim().isNotEmpty) order.cityProvince.trim(),
    ].join(', ');

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetCtx) => DraggableScrollableSheet(
        initialChildSize: 0.82,
        minChildSize: 0.52,
        maxChildSize: 0.94,
        expand: false,
        builder: (_, ctrl) => Container(
          decoration: const BoxDecoration(
            color: NovaColors.bgMain,
            borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
          ),
          child: SafeArea(
            top: false,
            child: Column(
              children: [
                const SizedBox(height: 10),
                Container(
                  width: 38,
                  height: 4,
                  decoration: BoxDecoration(
                    color: NovaColors.borderStrong,
                    borderRadius: BorderRadius.circular(NovaRadius.pill),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 14, 12, 12),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            InkWell(
                              borderRadius: BorderRadius.circular(6),
                              onTap: () => _copyOrderNumber(order.orderNumber),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Flexible(
                                    child: Text(
                                      order.orderNumber,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: NovaTypography.mono(
                                        fontSize: 15,
                                        fontWeight: FontWeight.w700,
                                        color: NovaColors.greenPrimary,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 6),
                                  const Icon(
                                    Icons.copy_rounded,
                                    size: 14,
                                    color: NovaColors.inkMuted,
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              '${formatOrderTimestamp(order.placedAt)} · $paymentLabel',
                              style: NovaTypography.caption(
                                color: NovaColors.inkSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        tooltip: l10n.close,
                        onPressed: () => Navigator.of(sheetCtx).pop(),
                        icon: const Icon(Icons.close_rounded),
                      ),
                    ],
                  ),
                ),
                const Divider(height: 1),
                Expanded(
                  child: ListView(
                    controller: ctrl,
                    padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
                    children: [
                      _ClarifiedStatusGroup(
                        paymentStatus: order.paymentStatus,
                        orderStatus: order.orderStatus,
                      ),
                      const SizedBox(height: 14),
                      Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: NovaColors.bgSoft,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: NovaColors.border),
                        ),
                        child: _OrderProgressStepper(
                          orderStatus: order.orderStatus,
                        ),
                      ),
                      if (location.isNotEmpty ||
                          order.customerName.trim().isNotEmpty) ...[
                        const SizedBox(height: 14),
                        Container(
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: NovaColors.bgMain,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: NovaColors.border),
                          ),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Icon(
                                Icons.location_on_outlined,
                                size: 17,
                                color: NovaColors.greenPrimary,
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      l10n.shippingAddressLabel,
                                      style: NovaTypography.caption(
                                        color: NovaColors.inkSecondary,
                                        fontWeight: FontWeight.w600,
                                        isKhmer: l10n.isKhmer,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    if (order.customerName.trim().isNotEmpty)
                                      Text(
                                        [
                                          order.customerName.trim(),
                                          if ((order.customerPhone ?? '')
                                              .trim()
                                              .isNotEmpty)
                                            order.customerPhone!.trim(),
                                        ].join(' · '),
                                        style: NovaTypography.bodySmall(
                                          fontWeight: FontWeight.w600,
                                          color: NovaColors.inkPrimary,
                                        ),
                                      ),
                                    if (location.isNotEmpty)
                                      Text(
                                        location,
                                        style: NovaTypography.bodySmall(
                                          color: NovaColors.inkSecondary,
                                        ),
                                      ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                      const SizedBox(height: 18),
                      Text(
                        '${l10n.orderItemsLabel} (${order.items.length})',
                        style: NovaTypography.headingSmall(
                          isKhmer: l10n.isKhmer,
                        ).copyWith(fontSize: 14.5),
                      ),
                      const SizedBox(height: 8),
                      Container(
                        decoration: BoxDecoration(
                          border: Border.symmetric(
                            horizontal: BorderSide(color: NovaColors.border),
                          ),
                        ),
                        child: Column(
                          children: [
                            for (var i = 0; i < order.items.length; i++) ...[
                              if (i > 0)
                                const Divider(
                                  height: 1,
                                  color: NovaColors.border,
                                ),
                              _BoughtOrderItemRow(
                                state: state,
                                item: order.items[i],
                                horizontalPadding: 0,
                              ),
                            ],
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),
                      Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: NovaColors.bgSoft,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: NovaColors.border),
                        ),
                        child: Column(
                          children: [
                            _OrderReceiptRow(
                              label: l10n.subtotal,
                              value: state.formatPrice(usdAmount: order.subtotal),
                            ),
                            if (discountNum > 0) ...[
                              const SizedBox(height: 6),
                              _OrderReceiptRow(
                                label: l10n.discount,
                                value:
                                    '-${state.formatPrice(usdAmount: order.discountTotal)}',
                                highlight: true,
                              ),
                            ],
                            const SizedBox(height: 6),
                            _OrderReceiptRow(
                              label: l10n.deliveryShort,
                              value: state.formatPrice(
                                usdAmount: order.shippingFee,
                              ),
                            ),
                            const Padding(
                              padding: EdgeInsets.symmetric(vertical: 8),
                              child: Divider(height: 1),
                            ),
                            _OrderReceiptRow(
                              label: l10n.totalLabel,
                              value: state.formatPrice(
                                usdAmount: order.grandTotal,
                              ),
                              bold: true,
                            ),
                            if (tranId != null && tranId.isNotEmpty) ...[
                              const SizedBox(height: 10),
                              _OrderReceiptRow(
                                label: l10n.transactionRefLabel,
                                value: tranId,
                                mono: true,
                              ),
                            ],
                            if (apv != null && apv.isNotEmpty) ...[
                              const SizedBox(height: 4),
                              _OrderReceiptRow(
                                label: l10n.approvalCodeLabel,
                                value: apv,
                                mono: true,
                                highlight: true,
                              ),
                            ],
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),
                      Row(
                        children: [
                          if (order.items.any((i) => i.productVariantId != null)) ...[
                            Expanded(
                              child: OutlinedButton.icon(
                                onPressed: () {
                                  Navigator.of(sheetCtx).pop();
                                  _buyAgain(order);
                                },
                                icon: const Icon(
                                  Icons.add_shopping_cart_rounded,
                                  size: 16,
                                ),
                                label: Text(l10n.buyAgain),
                              ),
                            ),
                            const SizedBox(width: 10),
                          ],
                          Expanded(
                            child: ElevatedButton(
                              onPressed: () {
                                Navigator.of(sheetCtx).pop();
                                _trackByNumber(order.orderNumber);
                              },
                              child: Text(l10n.trackOrder),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _buyAgain(OrderRecord order) async {
    final state = context.read<AppState>();
    final l10n = NovaStrings.of(context);
    var added = 0;
    for (final item in order.items) {
      final vid = item.productVariantId;
      if (vid == null) continue;
      try {
        await state.addToCart(vid, quantity: item.quantity);
        added++;
      } catch (_) {}
    }
    if (!mounted) return;
    if (added > 0) {
      NovaMotion.hapticMedium();
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            content: Text(l10n.addedOrderItemsToBag),
            backgroundColor: NovaColors.greenPrimary,
            action: SnackBarAction(
              label: l10n.viewBag,
              textColor: const Color(0xFF9BE7C4),
              onPressed: () => state.setSelectedTab(2),
            ),
          ),
        );
    }
  }
}

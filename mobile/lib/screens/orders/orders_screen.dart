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

class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key});

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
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

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final state = context.read<AppState>();
      _lastAuthState = state.isAuthenticated;
      _lastOrdersRevision = state.ordersRevision;
      _lastSelectedTab = state.selectedTab;
      if (_lastAuthState) _loadOrders();
    });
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
      _loadOrders();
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
  }

  @override
  void dispose() {
    _trackCtrl.dispose();
    _scrollCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadOrders() async {
    setState(() {
      _loadingOrders = true;
      _ordersError = null;
    });
    try {
      final res = await context.read<AppState>().repository.getMyOrders();
      if (!mounted) return;
      setState(() => _orders = res.orders);
    } catch (e) {
      if (mounted) setState(() => _ordersError = e.toString());
    } finally {
      if (mounted) setState(() => _loadingOrders = false);
    }
  }

  Future<void> _trackByNumber([String? preset]) async {
    final code = (preset ?? _trackCtrl.text).trim();
    if (code.isEmpty) return;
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
      setState(() => _tracked = res);
    } catch (e) {
      if (mounted) {
        setState(() {
          _tracked = null;
          _trackingError = cleanCatalogLabel(e.toString());
        });
      }
    } finally {
      if (mounted) setState(() => _trackingLoading = false);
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

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final l10n = NovaStrings.of(context);

    return Scaffold(
      backgroundColor: NovaColors.bgWarm,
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
              padding: EdgeInsets.fromLTRB(hPad, 20, hPad, 36),
              children: [
                NovaMaxWidth(
                  maxWidth: 820,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Instant Guest / Customer Order Lookup Card
                      Container(
                        padding: const EdgeInsets.all(18),
                        decoration: BoxDecoration(
                          color: NovaColors.bgMain,
                          borderRadius: BorderRadius.circular(NovaRadius.card),
                          border: Border.all(color: NovaColors.border),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              l10n.trackOrderTitle,
                              style: NovaTypography.headingSmall(
                                isKhmer: l10n.isKhmer,
                              ),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              l10n.trackOrderHint,
                              style: NovaTypography.bodySmall(
                                color: NovaColors.inkSecondary,
                                isKhmer: l10n.isKhmer,
                              ),
                            ),
                            const SizedBox(height: 14),
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Expanded(
                                  child: TextField(
                                    controller: _trackCtrl,
                                    textCapitalization:
                                        TextCapitalization.characters,
                                    style: NovaTypography.mono(fontSize: 13.5),
                                    decoration: InputDecoration(
                                      hintText: 'NT-20261207-XXXXXX',
                                      hintStyle: const TextStyle(
                                        fontFamily: 'monospace',
                                        fontSize: 13,
                                        color: NovaColors.inkMuted,
                                      ),
                                      prefixIcon: const Icon(
                                        Icons.search_rounded,
                                        size: 19,
                                        color: NovaColors.inkMuted,
                                      ),
                                      suffixIcon: _trackCtrl.text.isNotEmpty
                                          ? IconButton(
                                              tooltip: 'Clear order number',
                                              icon: const Icon(
                                                Icons.close_rounded,
                                                size: 17,
                                              ),
                                              onPressed: () {
                                                _trackCtrl.clear();
                                                setState(() {
                                                  _tracked = null;
                                                  _trackingError = null;
                                                });
                                              },
                                            )
                                          : null,
                                    ),
                                    onChanged: (_) => setState(() {}),
                                    onSubmitted: (_) => _trackByNumber(),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                ElevatedButton(
                                  onPressed: _trackingLoading
                                      ? null
                                      : () => _trackByNumber(),
                                  style: ElevatedButton.styleFrom(
                                    minimumSize: const Size(82, 50),
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 18,
                                    ),
                                  ),
                                  child: _trackingLoading
                                      ? const SizedBox(
                                          width: 16,
                                          height: 16,
                                          child: CircularProgressIndicator(
                                            strokeWidth: 2,
                                            color: Colors.white,
                                          ),
                                        )
                                      : Text(l10n.trackBtn),
                                ),
                              ],
                            ),
                            if (state.recentOrders.isNotEmpty) ...[
                              const SizedBox(height: 14),
                              Text(
                                l10n.recentDeviceOrders,
                                style: NovaTypography.caption(
                                  color: NovaColors.inkSecondary,
                                  fontWeight: FontWeight.w600,
                                  isKhmer: l10n.isKhmer,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                children: [
                                  for (final recent in state.recentOrders)
                                    InkWell(
                                      borderRadius: BorderRadius.circular(
                                        NovaRadius.pill,
                                      ),
                                      onTap: () =>
                                          _trackByNumber(recent.orderNumber),
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 11,
                                          vertical: 6,
                                        ),
                                        decoration: BoxDecoration(
                                          color: _tracked?.orderNumber ==
                                                  recent.orderNumber
                                              ? NovaColors.greenSoft
                                              : NovaColors.bgSoft,
                                          borderRadius: BorderRadius.circular(
                                            NovaRadius.pill,
                                          ),
                                          border: Border.all(
                                            color: _tracked?.orderNumber ==
                                                    recent.orderNumber
                                                ? NovaColors.greenPrimary
                                                    .withValues(alpha: 0.35)
                                                : NovaColors.border,
                                          ),
                                        ),
                                        child: Row(
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            Text(
                                              recent.orderNumber,
                                              style: NovaTypography.mono(
                                                fontSize: 11.5,
                                                fontWeight: FontWeight.w700,
                                                color: NovaColors.greenPrimary,
                                              ),
                                            ),
                                            const SizedBox(width: 6),
                                            Text(
                                              state.formatPrice(
                                                usdAmount: recent.grandTotal,
                                              ),
                                              style: NovaTypography.price(
                                                fontSize: 11.5,
                                                fontWeight: FontWeight.w600,
                                                color: NovaColors.inkSecondary,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                ],
                              ),
                            ],
                            if (_trackingError != null) ...[
                              const SizedBox(height: 12),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 9,
                                ),
                                decoration: BoxDecoration(
                                  color: NovaColors.dangerSoft,
                                  borderRadius:
                                      BorderRadius.circular(NovaRadius.sm),
                                ),
                                child: Row(
                                  children: [
                                    const Icon(
                                      Icons.info_outline_rounded,
                                      size: 15,
                                      color: NovaColors.danger,
                                    ),
                                    const SizedBox(width: 8),
                                    Expanded(
                                      child: Text(
                                        _trackingError!,
                                        style: const TextStyle(
                                          fontSize: 12.5,
                                          color: NovaColors.danger,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                            AnimatedSwitcher(
                              duration:
                                  NovaMotion.duration(context, NovaMotion.medium),
                              child: _tracked == null
                                  ? const SizedBox.shrink()
                                  : Padding(
                                      key: ValueKey(_tracked!.orderNumber),
                                      padding: const EdgeInsets.only(top: 16),
                                      child: _TrackingResultPanel(
                                        tracking: _tracked!,
                                        onCopy: () => _copyOrderNumber(
                                          _tracked!.orderNumber,
                                        ),
                                      ),
                                    ),
                            ),
                          ],
                        ),
                      ),

                      const SizedBox(height: 28),
                      Text(
                        l10n.orderHistory,
                        style: NovaTypography.headingMedium(
                          isKhmer: l10n.isKhmer,
                        ),
                      ),
                      const SizedBox(height: 12),

                      if (!state.isAuthenticated)
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(18),
                          decoration: BoxDecoration(
                            color: NovaColors.bgMain,
                            borderRadius: BorderRadius.circular(NovaRadius.card),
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
                                  crossAxisAlignment: CrossAxisAlignment.start,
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
                                      onPressed: () => state.setSelectedTab(4),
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
                            color: NovaColors.bgMain,
                            borderRadius: BorderRadius.circular(NovaRadius.card),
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
                          onSelect: (val) =>
                              setState(() => _historyFilter = val),
                        ),
                        const SizedBox(height: 12),
                        for (final ord in _filterOrders(_orders))
                          _OrderHistoryCard(
                            order: ord,
                            formattedTotal: state.formatPrice(
                              usdAmount: ord.grandTotal,
                            ),
                            onCopyNumber: () =>
                                _copyOrderNumber(ord.orderNumber),
                            onTrack: () => _trackByNumber(ord.orderNumber),
                            onOpenDetails: () => _showOrderDetailsSheet(ord),
                            onOpenAbaDetail: ord.paymentMethod == 'aba_payway'
                                ? () {
                                    final repo =
                                        context.read<AppState>().repository;
                                    showPayWayTransactionDetailSheet(
                                      context,
                                      orderLabel: ord.orderNumber,
                                      loader: () =>
                                          repo.getPayWayTransactionDetail(
                                        orderNumber: ord.orderNumber,
                                        tranId: ord.payments.firstOrNull
                                            ?.providerReference,
                                        email: ord.customerEmail,
                                        phone: ord.customerPhone,
                                      ),
                                    );
                                  }
                                : null,
                          ),
                      ],
                    ],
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

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetCtx) => DraggableScrollableSheet(
        initialChildSize: 0.78,
        minChildSize: 0.5,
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
                            Text(
                              order.orderNumber,
                              style: NovaTypography.mono(
                                fontSize: 15,
                                fontWeight: FontWeight.w700,
                                color: NovaColors.greenPrimary,
                              ),
                            ),
                            const SizedBox(height: 2),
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
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        children: [
                          NovaStatusPill(status: order.paymentStatus),
                          NovaStatusPill(status: order.orderStatus),
                        ],
                      ),
                      const SizedBox(height: 16),
                      Text(
                        '${l10n.orderItemsLabel} (${order.items.length})',
                        style: NovaTypography.headingSmall(isKhmer: l10n.isKhmer)
                            .copyWith(fontSize: 14.5),
                      ),
                      const SizedBox(height: 10),
                      Container(
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: NovaColors.border),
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
                              value:
                                  state.formatPrice(usdAmount: order.shippingFee),
                            ),
                            const Padding(
                              padding: EdgeInsets.symmetric(vertical: 8),
                              child: Divider(height: 1),
                            ),
                            _OrderReceiptRow(
                              label: l10n.totalLabel,
                              value:
                                  state.formatPrice(usdAmount: order.grandTotal),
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

  List<OrderRecord> _filterOrders(List<OrderRecord> orders) {
    if (_historyFilter == 'all') return orders;
    return orders.where((o) {
      final st = o.orderStatus.toLowerCase();
      final ps = o.paymentStatus.toLowerCase();
      return switch (_historyFilter) {
        'active' => st != 'delivered' &&
            st != 'completed' &&
            st != 'cancelled' &&
            st != 'canceled',
        'paid' => ps == 'paid' || ps == 'approved',
        'delivered' => st == 'delivered' || st == 'completed',
        _ => true,
      };
    }).toList();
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

class _OrderStatusFilterStrip extends StatelessWidget {
  const _OrderStatusFilterStrip({
    required this.selected,
    required this.onSelect,
  });

  final String selected;
  final ValueChanged<String> onSelect;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final filters = [
      ('all', l10n.all),
      ('active', l10n.filterActiveOrders),
      ('paid', l10n.statusLabel('paid')),
      ('delivered', l10n.statusLabel('delivered')),
    ];
    return SizedBox(
      height: 36,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: filters.length,
        separatorBuilder: (_, _) => const SizedBox(width: 8),
        itemBuilder: (_, i) {
          final (key, label) = filters[i];
          final active = selected == key;
          return Material(
            color: active ? NovaColors.greenPrimary : NovaColors.bgMain,
            shape: StadiumBorder(
              side: BorderSide(
                color: active ? NovaColors.greenPrimary : NovaColors.border,
              ),
            ),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: () {
                NovaMotion.hapticSelection();
                onSelect(key);
              },
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                child: Center(
                  child: Text(
                    label,
                    style: TextStyle(
                      fontFamily: l10n.isKhmer
                          ? NovaTypography.khmerFamily
                          : NovaTypography.sansFamily,
                      fontFamilyFallback: NovaTypography.khmerFallback,
                      fontSize: 12,
                      fontWeight: active ? FontWeight.w600 : FontWeight.w500,
                      color: active ? Colors.white : NovaColors.inkPrimary,
                    ),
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

class _TrackingResultPanel extends StatelessWidget {
  const _TrackingResultPanel({
    required this.tracking,
    required this.onCopy,
  });

  final OrderTrackingResponse tracking;
  final VoidCallback onCopy;

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: NovaColors.bgSoft,
        borderRadius: BorderRadius.circular(NovaRadius.productCard),
        border: Border.all(color: NovaColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: InkWell(
                  borderRadius: BorderRadius.circular(6),
                  onTap: onCopy,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Flexible(
                        child: Text(
                          tracking.orderNumber,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: NovaTypography.mono(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w700,
                            color: NovaColors.greenPrimary,
                          ),
                        ),
                      ),
                      const SizedBox(width: 6),
                      const Icon(
                        Icons.copy_rounded,
                        size: 13.5,
                        color: NovaColors.inkMuted,
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Wrap(
                spacing: 6,
                runSpacing: 4,
                children: [
                  NovaStatusPill(status: tracking.paymentStatus),
                  NovaStatusPill(status: tracking.orderStatus),
                ],
              ),
            ],
          ),
          if (tracking.placedAt != null && tracking.placedAt!.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(
              'Placed ${formatOrderTimestamp(tracking.placedAt)}',
              style: NovaTypography.caption(),
            ),
          ],
          if (tracking.items.isNotEmpty) ...[
            const SizedBox(height: 12),
            Container(
              decoration: BoxDecoration(
                color: NovaColors.bgMain,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: NovaColors.border),
              ),
              child: Column(
                children: [
                  for (var i = 0; i < tracking.items.length; i++) ...[
                    if (i > 0)
                      const Divider(height: 1, color: NovaColors.border),
                    _BoughtOrderItemRow(
                      state: state,
                      item: tracking.items[i],
                      compact: true,
                    ),
                  ],
                ],
              ),
            ),
          ],
          if (tracking.timeline.isNotEmpty) ...[
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 14),
              child: Divider(height: 1),
            ),
            NovaDeliveryTimeline(entries: tracking.timeline),
          ],
        ],
      ),
    );
  }
}

class _OrderHistoryCard extends StatelessWidget {
  const _OrderHistoryCard({
    required this.order,
    required this.formattedTotal,
    required this.onCopyNumber,
    required this.onTrack,
    required this.onOpenDetails,
    this.onOpenAbaDetail,
  });

  final OrderRecord order;
  final String formattedTotal;
  final VoidCallback onCopyNumber;
  final VoidCallback onTrack;
  final VoidCallback onOpenDetails;
  final VoidCallback? onOpenAbaDetail;

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final l10n = NovaStrings.of(context);
    final location = [
      if (order.addressLine1.trim().isNotEmpty) order.addressLine1.trim(),
      if (order.cityProvince.trim().isNotEmpty) order.cityProvince.trim(),
    ].join(', ');
    final paymentLabel =
        order.paymentMethod == 'aba_payway' ? 'ABA KHQR' : 'Cash on Delivery';

    return InkWell(
      borderRadius: BorderRadius.circular(NovaRadius.card),
      onTap: onOpenDetails,
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: NovaColors.bgMain,
          borderRadius: BorderRadius.circular(NovaRadius.card),
          border: Border.all(color: NovaColors.border),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                Expanded(
                  child: InkWell(
                    borderRadius: BorderRadius.circular(6),
                    onTap: onCopyNumber,
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Flexible(
                          child: Text(
                            order.orderNumber,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: NovaTypography.mono(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w700,
                              color: NovaColors.greenPrimary,
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        const Icon(
                          Icons.copy_rounded,
                          size: 13.5,
                          color: NovaColors.inkMuted,
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  formattedTotal,
                  style: NovaTypography.price(
                    fontSize: 15.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 5),
            Text(
              '${formatOrderTimestamp(order.placedAt)} · $paymentLabel',
              style: NovaTypography.caption(color: NovaColors.inkSecondary),
            ),
            if (location.isNotEmpty) ...[
              const SizedBox(height: 4),
              Row(
                children: [
                  const Icon(
                    Icons.location_on_outlined,
                    size: 13,
                    color: NovaColors.inkMuted,
                  ),
                  const SizedBox(width: 4),
                  Expanded(
                    child: Text(
                      location,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: NovaTypography.caption(),
                    ),
                  ),
                ],
              ),
            ],
            if (order.items.isNotEmpty) ...[
              const SizedBox(height: 12),
              Container(
                decoration: BoxDecoration(
                  color: NovaColors.bgSoft,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: NovaColors.border),
                ),
                child: Column(
                  children: [
                    for (var i = 0; i < order.items.take(3).length; i++) ...[
                      if (i > 0)
                        const Divider(height: 1, color: NovaColors.border),
                      _BoughtOrderItemRow(
                        state: state,
                        item: order.items[i],
                        compact: true,
                      ),
                    ],
                    if (order.items.length > 3)
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.symmetric(vertical: 7),
                        decoration: const BoxDecoration(
                          border: Border(top: BorderSide(color: NovaColors.border)),
                        ),
                        child: Text(
                          '+${order.items.length - 3} more purchased item(s)',
                          textAlign: TextAlign.center,
                          style: NovaTypography.caption(
                            color: NovaColors.greenPrimary,
                          ).copyWith(fontWeight: FontWeight.w600),
                        ),
                      ),
                  ],
                ),
              ),
            ],
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 12),
              child: Divider(height: 1),
            ),
            Wrap(
              spacing: 6,
              runSpacing: 8,
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    NovaStatusPill(status: order.paymentStatus),
                    const SizedBox(width: 6),
                    NovaStatusPill(status: order.orderStatus),
                  ],
                ),
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (onOpenAbaDetail != null)
                      TextButton(
                        style: TextButton.styleFrom(
                          foregroundColor: NovaColors.abaBlue,
                          padding: const EdgeInsets.symmetric(horizontal: 10),
                          minimumSize: const Size(0, 34),
                          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                        ),
                        onPressed: onOpenAbaDetail,
                        child: Text(
                          l10n.abaDetailLabel,
                          style: const TextStyle(fontSize: 12.5),
                        ),
                      ),
                    TextButton(
                      style: TextButton.styleFrom(
                        padding: const EdgeInsets.symmetric(horizontal: 10),
                        minimumSize: const Size(0, 34),
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ),
                      onPressed: onTrack,
                      child: Text(
                        l10n.trackBtn,
                        style: const TextStyle(fontSize: 12.5),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _BoughtOrderItemRow extends StatelessWidget {
  const _BoughtOrderItemRow({
    required this.state,
    required this.item,
    this.compact = false,
  });

  final AppState state;
  final OrderItemSnapshot item;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final thumbW = compact ? 40.0 : 48.0;
    final thumbH = compact ? 46.0 : 54.0;
    return Padding(
      padding: EdgeInsets.symmetric(
        horizontal: compact ? 10 : 12,
        vertical: compact ? 8 : 11,
      ),
      child: Row(
        children: [
          Container(
            width: thumbW,
            height: thumbH,
            decoration: BoxDecoration(
              color: NovaColors.bgMain,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: NovaColors.border),
            ),
            clipBehavior: Clip.antiAlias,
            child: NovaNetworkImage(
              url: state.resolveOrderItemImageUrl(item),
              compactFallback: true,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  cleanCatalogLabel(item.productName),
                  maxLines: compact ? 1 : 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: compact ? 12 : 13,
                    fontWeight: FontWeight.w600,
                    color: NovaColors.inkPrimary,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  '${cleanCatalogLabel(item.variantName)} × ${item.quantity}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: compact ? 11 : 11.5,
                    color: NovaColors.inkSecondary,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Text(
            state.formatPrice(usdAmount: item.lineTotal),
            style: NovaTypography.price(
              fontSize: compact ? 12 : 12.5,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

class _OrderReceiptRow extends StatelessWidget {
  const _OrderReceiptRow({
    required this.label,
    required this.value,
    this.bold = false,
    this.mono = false,
    this.highlight = false,
  });

  final String label;
  final String value;
  final bool bold;
  final bool mono;
  final bool highlight;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Text(
            label,
            style: TextStyle(
              fontSize: bold ? 13.5 : 12,
              fontWeight: bold ? FontWeight.w700 : FontWeight.w400,
              color: bold ? NovaColors.inkPrimary : NovaColors.inkSecondary,
            ),
          ),
        ),
        Text(
          value,
          style: TextStyle(
            fontSize: bold ? 15 : 12.5,
            fontFamily: mono ? 'monospace' : null,
            fontWeight: bold ? FontWeight.w700 : FontWeight.w600,
            color: highlight ? NovaColors.greenPrimary : NovaColors.inkPrimary,
          ),
        ),
      ],
    );
  }
}

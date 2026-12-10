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

  bool _lastAuthState = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final auth = context.read<AppState>().isAuthenticated;
      _lastAuthState = auth;
      if (auth) _loadOrders();
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final state = context.watch<AppState>();
    final auth = state.isAuthenticated;
    if (auth != _lastAuthState) {
      _lastAuthState = auth;
      if (auth) {
        _loadOrders();
      } else {
        setState(() => _orders = const []);
      }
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
      final res = await context.read<AppState>().repository.trackOrder(code);
      if (!mounted) return;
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
                          padding: const EdgeInsets.all(24),
                          decoration: BoxDecoration(
                            color: NovaColors.bgMain,
                            borderRadius: BorderRadius.circular(NovaRadius.card),
                            border: Border.all(color: NovaColors.border),
                          ),
                          child: NovaEmptyView(
                            compact: true,
                            icon: Icons.person_outline_rounded,
                            title: l10n.signInTitle,
                            subtitle: l10n.signInOrdersHint,
                            actionLabel: l10n.navAccount,
                            onAction: () => state.setSelectedTab(4),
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
                      else
                        for (final ord in _orders)
                          _OrderHistoryCard(
                            order: ord,
                            formattedTotal: state.formatPrice(
                              usdAmount: ord.grandTotal,
                            ),
                            onCopyNumber: () =>
                                _copyOrderNumber(ord.orderNumber),
                            onTrack: () => _trackByNumber(ord.orderNumber),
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
                  ),
                ),
              ],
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
    this.onOpenAbaDetail,
  });

  final OrderRecord order;
  final String formattedTotal;
  final VoidCallback onCopyNumber;
  final VoidCallback onTrack;
  final VoidCallback? onOpenAbaDetail;

  @override
  Widget build(BuildContext context) {
    final location = [
      if (order.addressLine1.trim().isNotEmpty) order.addressLine1.trim(),
      if (order.cityProvince.trim().isNotEmpty) order.cityProvince.trim(),
    ].join(', ');
    final paymentLabel =
        order.paymentMethod == 'aba_payway' ? 'ABA KHQR' : 'Cash on Delivery';

    return Container(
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
            const SizedBox(height: 8),
            Text(
              order.items
                  .take(2)
                  .map((i) => '${cleanCatalogLabel(i.productName)} ×${i.quantity}')
                  .join(' · ') +
                  (order.items.length > 2
                      ? ' +${order.items.length - 2} more'
                      : ''),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: NovaTypography.bodySmall(color: NovaColors.inkSecondary),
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
                        NovaStrings.of(context).abaDetailLabel,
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
                      NovaStrings.of(context).trackBtn,
                      style: const TextStyle(fontSize: 12.5),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
    );
  }
}

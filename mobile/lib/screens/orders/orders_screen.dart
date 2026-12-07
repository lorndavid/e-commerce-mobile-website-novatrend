import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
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
      final auth = context.read<AppState>().isAuthenticated;
      _lastAuthState = auth;
      if (auth) _loadOrders();
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final auth = context.watch<AppState>().isAuthenticated;
    if (auth != _lastAuthState) {
      _lastAuthState = auth;
      if (auth) {
        _loadOrders();
      } else {
        setState(() => _orders = const []);
      }
    }
  }

  @override
  void dispose() {
    _trackCtrl.dispose();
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
    if (preset != null) _trackCtrl.text = preset;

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
          _trackingError = e.toString();
        });
      }
    } finally {
      if (mounted) setState(() => _trackingLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();

    return Scaffold(
      appBar: AppBar(
        title: const Text('Orders & Tracking'),
        actions: [
          if (state.isAuthenticated)
            IconButton(
              icon: const Icon(Icons.refresh_rounded),
              onPressed: _loadOrders,
            ),
        ],
      ),
      body: RefreshIndicator(
        color: NovaColors.greenPrimary,
        onRefresh: () async {
          if (state.isAuthenticated) await _loadOrders();
          if (_trackCtrl.text.trim().isNotEmpty) await _trackByNumber();
        },
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(16),
          children: [
            // Instant Guest / Customer Order Tracking Box
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: NovaColors.bgSecondary,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: NovaColors.border),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'TRACK AN ORDER',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.9,
                      color: NovaColors.inkSecondary,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _trackCtrl,
                          textCapitalization: TextCapitalization.characters,
                          decoration: const InputDecoration(
                            hintText: 'NT-20261206-XXXXXX',
                            fillColor: Colors.white,
                          ),
                          onSubmitted: (_) => _trackByNumber(),
                        ),
                      ),
                      const SizedBox(width: 8),
                      ElevatedButton(
                        onPressed: _trackingLoading ? null : () => _trackByNumber(),
                        child: _trackingLoading
                            ? const SizedBox(
                                width: 16,
                                height: 16,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : const Text('TRACK'),
                      ),
                    ],
                  ),
                  if (_trackingError != null) ...[
                    const SizedBox(height: 10),
                    Text(
                      _trackingError!,
                      style: const TextStyle(fontSize: 12.5, color: NovaColors.danger),
                    ),
                  ],
                  if (_tracked != null) ...[
                    const SizedBox(height: 14),
                    _TrackingTimelineCard(tracking: _tracked!),
                  ],
                ],
              ),
            ),

            const SizedBox(height: 22),
            Text('MY ORDER HISTORY', style: NovaTheme.display(fontSize: 16)),
            const SizedBox(height: 10),

            if (!state.isAuthenticated)
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: NovaColors.border),
                ),
                child: Column(
                  children: [
                    const Text(
                      'Sign in to view your full order history, saved addresses, and instant ABA PayWay receipts.',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 13, color: NovaColors.inkSecondary),
                    ),
                    const SizedBox(height: 12),
                    OutlinedButton(
                      onPressed: () => state.setSelectedTab(4),
                      child: const Text('GO TO ACCOUNT'),
                    ),
                  ],
                ),
              )
            else if (_loadingOrders)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 40),
                child: Center(
                  child: CircularProgressIndicator(color: NovaColors.greenPrimary),
                ),
              )
            else if (_ordersError != null)
              NovaErrorView(message: _ordersError!, onRetry: _loadOrders)
            else if (_orders.isEmpty)
              NovaEmptyView(
                icon: Icons.receipt_long_outlined,
                title: 'No orders yet',
                subtitle: 'Orders you place in the app or on the website will appear here.',
                actionLabel: 'SHOP NOW',
                onAction: () => state.setSelectedTab(1),
              )
            else
              for (final ord in _orders)
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Container(
                    padding: const EdgeInsets.all(15),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: NovaColors.border),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                ord.orderNumber,
                                style: const TextStyle(
                                  fontFamily: 'monospace',
                                  fontWeight: FontWeight.w700,
                                  fontSize: 14,
                                  color: NovaColors.greenPrimary,
                                ),
                              ),
                            ),
                            Text(
                              state.formatPrice(usdAmount: ord.grandTotal),
                              style: const TextStyle(
                                fontWeight: FontWeight.w800,
                                fontSize: 15,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text(
                          '${formatOrderTimestamp(ord.placedAt)} • ${ord.paymentMethod == 'aba_payway' ? 'ABA PayWay' : 'COD'}',
                          style: const TextStyle(fontSize: 12, color: NovaColors.inkMuted),
                        ),
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            NovaStatusPill(status: ord.paymentStatus),
                            const SizedBox(width: 6),
                            NovaStatusPill(status: ord.orderStatus),
                            const Spacer(),
                            if (ord.paymentMethod == 'aba_payway')
                              TextButton(
                                style: TextButton.styleFrom(
                                  foregroundColor: NovaColors.abaBlue,
                                  padding: const EdgeInsets.symmetric(horizontal: 8),
                                  minimumSize: Size.zero,
                                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                                ),
                                onPressed: () {
                                  final repo = context.read<AppState>().repository;
                                  showPayWayTransactionDetailSheet(
                                    context,
                                    orderLabel: ord.orderNumber,
                                    loader: () => repo.getPayWayTransactionDetail(
                                      orderNumber: ord.orderNumber,
                                      tranId: ord.payments.firstOrNull?.providerReference,
                                      email: ord.customerEmail,
                                      phone: ord.customerPhone,
                                    ),
                                  );
                                },
                                child: const Text('ABA Detail', style: TextStyle(fontSize: 12.5)),
                              ),
                            TextButton(
                              style: TextButton.styleFrom(
                                padding: const EdgeInsets.symmetric(horizontal: 8),
                                minimumSize: Size.zero,
                                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              ),
                              onPressed: () => _trackByNumber(ord.orderNumber),
                              child: const Text('Track', style: TextStyle(fontSize: 12.5)),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
          ],
        ),
      ),
    );
  }
}

class _TrackingTimelineCard extends StatelessWidget {
  const _TrackingTimelineCard({required this.tracking});

  final OrderTrackingResponse tracking;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: NovaColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  tracking.orderNumber,
                  style: const TextStyle(
                    fontFamily: 'monospace',
                    fontWeight: FontWeight.w700,
                    fontSize: 14,
                  ),
                ),
              ),
              NovaStatusPill(status: tracking.paymentStatus),
              const SizedBox(width: 6),
              NovaStatusPill(status: tracking.orderStatus),
            ],
          ),
          if (tracking.timeline.isNotEmpty) ...[
            const Divider(height: 20),
            for (final entry in tracking.timeline)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      margin: const EdgeInsets.only(top: 4),
                      width: 8,
                      height: 8,
                      decoration: const BoxDecoration(
                        color: NovaColors.greenPrimary,
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            entry.toStatus.toUpperCase(),
                            style: const TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: NovaColors.greenPrimary,
                            ),
                          ),
                          if (entry.comment != null && entry.comment!.isNotEmpty)
                            Text(
                              entry.comment!,
                              style: const TextStyle(
                                fontSize: 12.5,
                                color: NovaColors.inkPrimary,
                              ),
                            ),
                          Text(
                            formatOrderTimestamp(entry.timestamp),
                            style: const TextStyle(fontSize: 11, color: NovaColors.inkMuted),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
          ],
        ],
      ),
    );
  }
}

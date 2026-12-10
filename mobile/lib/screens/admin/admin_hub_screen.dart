import 'dart:async';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
import '../../models/catalog_models.dart';
import '../../models/user_admin_models.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';

class AdminHubScreen extends StatefulWidget {
  const AdminHubScreen({super.key});

  @override
  State<AdminHubScreen> createState() => _AdminHubScreenState();
}

class _AdminHubScreenState extends State<AdminHubScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabCtrl;

  AdminDashboardData? _dashboard;
  List<OrderRecord> _orders = const [];
  List<Brand> _brands = const [];
  List<Category> _categories = const [];

  bool _loading = true;
  String? _error;
  int? _syncingPaymentId;
  int? _closingPaymentId;
  int? _refundingPaymentId;
  AbaExchangeRateInfo? _fxInfo;
  Timer? _liveTimer;

  // Create Product Form State
  final _prodNameCtrl = TextEditingController();
  final _prodOriginCtrl = TextEditingController(text: 'South Korea');
  final _prodShortDescCtrl = TextEditingController();
  final _variantNameCtrl = TextEditingController(text: '50ml Standard Bottle');
  final _variantSkuCtrl = TextEditingController();
  final _costCtrl = TextEditingController(text: '10.00');
  final _priceCtrl = TextEditingController(text: '19.50');
  int? _selectedBrandId;
  int? _selectedCategoryId;
  bool _isFeatured = true;
  bool _creatingProduct = false;

  @override
  void initState() {
    super.initState();
    _tabCtrl = TabController(length: 3, vsync: this);
    _loadAll();
    // Real-time 5s live sync matching Admin Web Dashboard
    _liveTimer = Timer.periodic(const Duration(seconds: 5), (_) {
      if (mounted) _loadLiveDataSilently();
    });
  }

  @override
  void dispose() {
    _liveTimer?.cancel();
    _tabCtrl.dispose();
    _prodNameCtrl.dispose();
    _prodOriginCtrl.dispose();
    _prodShortDescCtrl.dispose();
    _variantNameCtrl.dispose();
    _variantSkuCtrl.dispose();
    _costCtrl.dispose();
    _priceCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadAll() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final repo = context.read<AppState>().repository;
    try {
      final state = context.read<AppState>();
      await state.refreshAbaExchangeRate();
      final results = await Future.wait([
        repo.getAdminDashboard(),
        repo.getAdminOrders(),
        repo.getBrands(),
        repo.getCategories(),
      ]);
      if (!mounted) return;
      final brands = results[2] as List<Brand>;
      final cats = results[3] as List<Category>;
      setState(() {
        _fxInfo = state.abaExchangeRate;
        _dashboard = results[0] as AdminDashboardData;
        _orders = (results[1] as dynamic).orders as List<OrderRecord>;
        _brands = brands;
        _categories = cats;
        _selectedBrandId ??= brands.firstOrNull?.id;
        _selectedCategoryId ??= cats.firstOrNull?.id;
      });
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _loadLiveDataSilently() async {
    final repo = context.read<AppState>().repository;
    try {
      final dash = await repo.getAdminDashboard();
      final ordersRes = await repo.getAdminOrders();
      if (!mounted) return;
      setState(() {
        _dashboard = dash;
        _orders = ordersRes.orders;
      });
    } catch (_) {}
  }

  Future<void> _syncAbaPayment(int paymentId) async {
    setState(() => _syncingPaymentId = paymentId);
    try {
      final res = await context.read<AppState>().repository.syncAdminPayWay(paymentId);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            res.isApproved
                ? 'ABA PayWay Verified PAID${res.apv != null ? ' (APV: ${res.apv})' : ''}'
                : 'ABA PayWay Status: ${res.state.toUpperCase()}',
          ),
          backgroundColor: res.isApproved ? NovaColors.greenPrimary : NovaColors.abaBlue,
        ),
      );
      await _loadLiveDataSilently();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString()), backgroundColor: NovaColors.danger),
      );
    } finally {
      if (mounted) setState(() => _syncingPaymentId = null);
    }
  }

  Future<void> _closeAbaPayment(PendingAbaPaymentSummary p) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogCtx) => AlertDialog(
        title: const Text('Close ABA Transaction?'),
        content: Text(
          'Calls ABA PayWay close-transaction for ${p.orderNumber ?? '#${p.orderId}'} (${p.providerReference ?? ''}). Once closed, any incoming scan will be rejected or reversed.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogCtx).pop(false),
            child: const Text('Cancel'),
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

    setState(() => _closingPaymentId = p.id);
    try {
      final res = await context.read<AppState>().repository.closeAdminPayWay(p.id);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(res.message),
          backgroundColor: NovaColors.abaNavy,
        ),
      );
      await _loadLiveDataSilently();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString()), backgroundColor: NovaColors.danger),
      );
    } finally {
      if (mounted) setState(() => _closingPaymentId = null);
    }
  }

  Future<void> _refundAbaPayment(RecentPaidPaymentSummary paid) async {
    final amountCtrl = TextEditingController(text: paid.amount);
    final reasonCtrl = TextEditingController();
    final submitted = await showDialog<bool>(
      context: context,
      builder: (dialogCtx) => AlertDialog(
        title: const Text('Issue ABA PayWay Refund'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Order ${paid.orderNumber ?? '#${paid.orderId}'} • Original \$${paid.amount} ${paid.currency}\nSupports full or partial refunds within 30 days (requires PAYWAY_RSA_PUBLIC_KEY on server).',
              style: const TextStyle(fontSize: 12, color: NovaColors.inkSecondary),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: amountCtrl,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              decoration: InputDecoration(
                labelText: 'Refund Amount (${paid.currency}) *',
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: reasonCtrl,
              decoration: const InputDecoration(
                labelText: 'Reason (Optional)',
                hintText: 'Customer requested return / partial adjustment',
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogCtx).pop(false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: NovaColors.danger),
            onPressed: () => Navigator.of(dialogCtx).pop(true),
            child: const Text('Confirm Refund'),
          ),
        ],
      ),
    );
    final amt = double.tryParse(amountCtrl.text.trim()) ?? 0;
    final reason = reasonCtrl.text.trim();
    amountCtrl.dispose();
    reasonCtrl.dispose();

    if (submitted != true || !mounted) return;
    if (amt <= 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Enter a valid refund amount greater than 0.')),
      );
      return;
    }

    setState(() => _refundingPaymentId = paid.id);
    try {
      final res = await context.read<AppState>().repository.refundAdminPayWay(
            paymentId: paid.id,
            refundAmount: amt,
            reason: reason.isEmpty ? null : reason,
          );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Refunded ${res.refundAmount} ${res.currency} (${res.paymentStatus.replaceAll('_', ' ').toUpperCase()})',
          ),
          backgroundColor: NovaColors.greenPrimary,
        ),
      );
      await _loadLiveDataSilently();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString()), backgroundColor: NovaColors.danger),
      );
    } finally {
      if (mounted) setState(() => _refundingPaymentId = null);
    }
  }

  void _openGatewayListSheet() {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => const _PayWayGatewayListSheet(),
    );
  }

  Future<void> _updateOrderStatus(OrderRecord order, String nextStatus) async {
    try {
      await context.read<AppState>().repository.updateAdminOrderStatus(
            orderId: order.id,
            status: nextStatus,
            comment: 'Updated from NovaTrend Mobile Admin',
          );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Order ${order.orderNumber} updated to ${nextStatus.toUpperCase()}')),
      );
      await _loadLiveDataSilently();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString()), backgroundColor: NovaColors.danger),
      );
    }
  }

  Future<void> _createProduct() async {
    if (_creatingProduct) return;
    if (_selectedBrandId == null || _selectedCategoryId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Select both a brand and category first.')),
      );
      return;
    }
    if (_prodNameCtrl.text.trim().isEmpty || _variantSkuCtrl.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Product Name and Variant SKU are required.')),
      );
      return;
    }

    setState(() => _creatingProduct = true);
    try {
      final state = context.read<AppState>();
      final created = await state.repository.createAdminProduct({
        'brand_id': _selectedBrandId,
        'category_id': _selectedCategoryId,
        'name': _prodNameCtrl.text.trim(),
        'short_description': _prodShortDescCtrl.text.trim(),
        'country_of_origin': _prodOriginCtrl.text.trim(),
        'status': 'active',
        'is_featured': _isFeatured,
        'variants': [
          {
            'sku': _variantSkuCtrl.text.trim().toUpperCase(),
            'variant_name': _variantNameCtrl.text.trim(),
            'cost_price': double.tryParse(_costCtrl.text.trim()) ?? 0.0,
            'selling_price': double.tryParse(_priceCtrl.text.trim()) ?? 10.0,
            'low_stock_threshold': 5,
            'is_active': true,
          },
        ],
      });

      // Immediately refresh storefront home so mobile + web catalog reflect the new product!
      await state.loadHome();
      if (!mounted) return;
      _prodNameCtrl.clear();
      _prodShortDescCtrl.clear();
      _variantSkuCtrl.clear();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Created "${created.name}" live in NovaTrend catalog!'),
          backgroundColor: NovaColors.greenPrimary,
        ),
      );
      await _loadLiveDataSilently();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString()), backgroundColor: NovaColors.danger),
      );
    } finally {
      if (mounted) setState(() => _creatingProduct = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: NovaColors.bgWarm,
      appBar: AppBar(
        backgroundColor: NovaColors.bgMain,
        title: const Text('Admin Console Hub'),
        actions: [
          IconButton(
            tooltip: 'Refresh dashboard',
            icon: const Icon(Icons.refresh_rounded, size: 21),
            onPressed: _loadAll,
          ),
          const SizedBox(width: 6),
        ],
        bottom: TabBar(
          controller: _tabCtrl,
          labelColor: NovaColors.greenPrimary,
          unselectedLabelColor: NovaColors.inkSecondary,
          labelStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
          indicatorColor: NovaColors.greenPrimary,
          indicatorWeight: 2.5,
          dividerColor: NovaColors.border,
          tabs: const [
            Tab(text: 'Live KPIs'),
            Tab(text: 'Orders'),
            Tab(text: 'Add Product'),
          ],
        ),
      ),
      body: _loading
          ? const Padding(
              padding: EdgeInsets.all(20),
              child: NovaProfileSkeleton(),
            )
          : _error != null
              ? NovaErrorView(message: _error!, onRetry: _loadAll)
              : TabBarView(
                  controller: _tabCtrl,
                  children: [
                    _buildDashboardTab(),
                    _buildOrdersTab(),
                    _buildCreateProductTab(),
                  ],
                ),
    );
  }

  Widget _buildDashboardTab() {
    final d = _dashboard;
    if (d == null) return const SizedBox.shrink();

    return RefreshIndicator(
      color: NovaColors.greenPrimary,
      onRefresh: _loadAll,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
            decoration: BoxDecoration(
              color: NovaColors.greenSoft,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              children: [
                const Icon(Icons.sensors_rounded, size: 16, color: NovaColors.greenPrimary),
                const SizedBox(width: 8),
                const Expanded(
                  child: Text(
                    'Live Sync (5s) — Shared with Web Admin',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: NovaColors.greenPrimary,
                    ),
                  ),
                ),
                if (_fxInfo != null)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      '1 USD = ${NumberFormat('#,##0', 'en_US').format(_fxInfo!.usdToKhrRate.round())} ៛',
                      style: const TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w700,
                        color: NovaColors.abaNavy,
                      ),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              style: OutlinedButton.styleFrom(
                foregroundColor: NovaColors.abaNavy,
                side: const BorderSide(color: NovaColors.abaBorder),
                backgroundColor: NovaColors.abaSoft,
              ),
              onPressed: _openGatewayListSheet,
              icon: const Icon(Icons.receipt_long_rounded, size: 17),
              label: const Text('Open ABA Gateway Transaction List (3-Day)'),
            ),
          ),
          const SizedBox(height: 14),
          LayoutBuilder(
            builder: (context, constraints) {
              final cols = constraints.maxWidth >= 600 ? 3 : 2;
              return GridView.count(
                crossAxisCount: cols,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                crossAxisSpacing: 10,
                mainAxisSpacing: 10,
                childAspectRatio: cols == 3 ? 1.55 : 1.52,
                children: [
                  _KpiTile(
                    label: 'Paid Revenue',
                    value: '\$${d.totalRevenueUsd}',
                    icon: Icons.payments_outlined,
                    accentColor: NovaColors.greenPrimary,
                  ),
                  _KpiTile(
                    label: 'Total Orders',
                    value: '${d.totalOrders}',
                    icon: Icons.shopping_bag_outlined,
                    accentColor: NovaColors.inkPrimary,
                  ),
                  _KpiTile(
                    label: 'Pending ABA',
                    value: '${d.pendingAbaPaymentsCount}',
                    icon: Icons.schedule_rounded,
                    accentColor: d.pendingAbaPaymentsCount > 0
                        ? NovaColors.abaBlue
                        : NovaColors.inkSecondary,
                  ),
                  _KpiTile(
                    label: 'Verified ABA',
                    value: '${d.paidAbaOrdersCount}',
                    icon: Icons.verified_outlined,
                    accentColor: NovaColors.success,
                  ),
                  _KpiTile(
                    label: 'Active Products',
                    value: '${d.activeProducts}',
                    icon: Icons.spa_outlined,
                    accentColor: NovaColors.greenSecondary,
                  ),
                  _KpiTile(
                    label: 'Low Stock SKUs',
                    value: '${d.lowStockVariantsCount}',
                    icon: Icons.inventory_2_outlined,
                    accentColor: d.lowStockVariantsCount > 0
                        ? NovaColors.warning
                        : NovaColors.inkSecondary,
                  ),
                ],
              );
            },
          ),
          const SizedBox(height: 20),
          Text('PENDING ABA PAYWAY PAYMENTS', style: NovaTheme.display(fontSize: 15)),
          const SizedBox(height: 10),
          if (d.pendingAbaPayments.isEmpty)
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: NovaColors.bgSecondary,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: NovaColors.border),
              ),
              child: const Text(
                'No open ABA PayWay checkouts awaiting verification.',
                style: TextStyle(fontSize: 12.5, color: NovaColors.inkSecondary),
              ),
            )
          else
            for (final p in d.pendingAbaPayments)
              Container(
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.all(13),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: NovaColors.abaBorder),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                p.orderNumber ?? '#${p.orderId}',
                                style: const TextStyle(
                                  fontFamily: 'monospace',
                                  fontWeight: FontWeight.w700,
                                  fontSize: 13.5,
                                ),
                              ),
                              Text(
                                '${p.customerName ?? 'Guest'} • \$${p.amount} ${p.currency}',
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: NovaColors.inkSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
                        NovaStatusPill(status: p.status),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      children: [
                        OutlinedButton.icon(
                          style: OutlinedButton.styleFrom(
                            minimumSize: const Size(0, 34),
                            padding: const EdgeInsets.symmetric(horizontal: 10),
                          ),
                          onPressed: _syncingPaymentId == p.id
                              ? null
                              : () => _syncAbaPayment(p.id),
                          icon: _syncingPaymentId == p.id
                              ? const SizedBox(
                                  width: 12,
                                  height: 12,
                                  child: CircularProgressIndicator(strokeWidth: 2),
                                )
                              : const Icon(Icons.sync, size: 14, color: NovaColors.abaBlue),
                          label: const Text('Sync', style: TextStyle(fontSize: 11.5)),
                        ),
                        OutlinedButton.icon(
                          style: OutlinedButton.styleFrom(
                            minimumSize: const Size(0, 34),
                            padding: const EdgeInsets.symmetric(horizontal: 10),
                          ),
                          onPressed: () {
                            final repo = context.read<AppState>().repository;
                            showPayWayTransactionDetailSheet(
                              context,
                              orderLabel: p.orderNumber ?? '#${p.orderId}',
                              loader: () => repo.getAdminPayWayDetail(p.id),
                            );
                          },
                          icon: const Icon(Icons.info_outline, size: 14, color: NovaColors.abaNavy),
                          label: const Text('Detail', style: TextStyle(fontSize: 11.5)),
                        ),
                        OutlinedButton.icon(
                          style: OutlinedButton.styleFrom(
                            minimumSize: const Size(0, 34),
                            padding: const EdgeInsets.symmetric(horizontal: 10),
                            foregroundColor: NovaColors.danger,
                            side: BorderSide(color: NovaColors.danger.withValues(alpha: 0.35)),
                          ),
                          onPressed: _closingPaymentId == p.id
                              ? null
                              : () => _closeAbaPayment(p),
                          icon: _closingPaymentId == p.id
                              ? const SizedBox(
                                  width: 12,
                                  height: 12,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                    color: NovaColors.danger,
                                  ),
                                )
                              : const Icon(Icons.cancel_outlined, size: 14),
                          label: const Text('Close', style: TextStyle(fontSize: 11.5)),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
          if (d.recentPaidPayments.isNotEmpty) ...[
            const SizedBox(height: 18),
            Text('RECENTLY VERIFIED PAID', style: NovaTheme.display(fontSize: 15)),
            const SizedBox(height: 10),
            for (final paid in d.recentPaidPayments)
              Container(
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.all(13),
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
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                paid.orderNumber ?? '#${paid.orderId}',
                                style: const TextStyle(
                                  fontFamily: 'monospace',
                                  fontWeight: FontWeight.w700,
                                  color: NovaColors.greenPrimary,
                                ),
                              ),
                              Text(
                                '${paid.paymentMethod == 'aba_payway' ? 'ABA PayWay' : paid.paymentMethod.toUpperCase()}${paid.apv != null ? ' • APV ${paid.apv}' : ''}',
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: NovaColors.inkSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Text(
                          '\$${paid.amount}',
                          style: const TextStyle(fontWeight: FontWeight.w800),
                        ),
                      ],
                    ),
                    if (paid.paymentMethod == 'aba_payway') ...[
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        children: [
                          OutlinedButton.icon(
                            style: OutlinedButton.styleFrom(
                              minimumSize: const Size(0, 32),
                              padding: const EdgeInsets.symmetric(horizontal: 10),
                            ),
                            onPressed: () {
                              final repo = context.read<AppState>().repository;
                              showPayWayTransactionDetailSheet(
                                context,
                                orderLabel: paid.orderNumber ?? '#${paid.orderId}',
                                loader: () => repo.getAdminPayWayDetail(paid.id),
                              );
                            },
                            icon: const Icon(Icons.receipt_outlined, size: 14, color: NovaColors.abaNavy),
                            label: const Text('Detail', style: TextStyle(fontSize: 11.5)),
                          ),
                          OutlinedButton.icon(
                            style: OutlinedButton.styleFrom(
                              minimumSize: const Size(0, 32),
                              padding: const EdgeInsets.symmetric(horizontal: 10),
                              foregroundColor: NovaColors.danger,
                              side: BorderSide(color: NovaColors.danger.withValues(alpha: 0.35)),
                            ),
                            onPressed: _refundingPaymentId == paid.id
                                ? null
                                : () => _refundAbaPayment(paid),
                            icon: _refundingPaymentId == paid.id
                                ? const SizedBox(
                                    width: 12,
                                    height: 12,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                      color: NovaColors.danger,
                                    ),
                                  )
                                : const Icon(Icons.undo_rounded, size: 14),
                            label: const Text('Refund', style: TextStyle(fontSize: 11.5)),
                          ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
          ],
        ],
      ),
    );
  }

  Widget _buildOrdersTab() {
    return RefreshIndicator(
      color: NovaColors.greenPrimary,
      onRefresh: _loadLiveDataSilently,
      child: _orders.isEmpty
          ? const Center(child: Text('No orders recorded yet.'))
          : ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: _orders.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (_, i) {
                final ord = _orders[i];
                return Container(
                  padding: const EdgeInsets.all(14),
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
                                color: NovaColors.greenPrimary,
                              ),
                            ),
                          ),
                          Text(
                            '\$${ord.grandTotal} ${ord.currency}',
                            style: const TextStyle(fontWeight: FontWeight.w800),
                          ),
                        ],
                      ),
                      const SizedBox(height: 3),
                      Text(
                        '${ord.customerName} • ${formatOrderTimestamp(ord.placedAt)}',
                        style: const TextStyle(fontSize: 12, color: NovaColors.inkSecondary),
                      ),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          NovaStatusPill(status: ord.paymentStatus),
                          const SizedBox(width: 8),
                          NovaStatusPill(status: ord.orderStatus),
                          const Spacer(),
                          PopupMenuButton<String>(
                            onSelected: (status) => _updateOrderStatus(ord, status),
                            itemBuilder: (_) => const [
                              PopupMenuItem(value: 'confirmed', child: Text('Mark Confirmed')),
                              PopupMenuItem(value: 'processing', child: Text('Mark Processing')),
                              PopupMenuItem(value: 'packed', child: Text('Mark Packed')),
                              PopupMenuItem(value: 'shipped', child: Text('Mark Shipped')),
                              PopupMenuItem(value: 'delivered', child: Text('Mark Delivered')),
                            ],
                            child: const Chip(
                              label: Text('Update Status', style: TextStyle(fontSize: 11.5)),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                );
              },
            ),
    );
  }

  Widget _buildCreateProductTab() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text('Create Live Storefront Product', style: NovaTheme.display(fontSize: 18)),
        const SizedBox(height: 4),
        const Text(
          'Products created here save directly to Laravel & appear immediately on both the Website and Mobile App.',
          style: TextStyle(fontSize: 12.5, color: NovaColors.inkSecondary),
        ),
        const SizedBox(height: 16),
        DropdownButtonFormField<int>(
          initialValue: _selectedBrandId,
          decoration: const InputDecoration(labelText: 'Brand'),
          items: _brands
              .map(
                (b) => DropdownMenuItem(
                  value: b.id,
                  child: Text(cleanCatalogLabel(b.name)),
                ),
              )
              .toList(),
          onChanged: (v) => setState(() => _selectedBrandId = v),
        ),
        const SizedBox(height: 12),
        DropdownButtonFormField<int>(
          initialValue: _selectedCategoryId,
          decoration: const InputDecoration(labelText: 'Category'),
          items: _categories
              .map(
                (c) => DropdownMenuItem(
                  value: c.id,
                  child: Text(cleanCatalogLabel(c.name)),
                ),
              )
              .toList(),
          onChanged: (v) => setState(() => _selectedCategoryId = v),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _prodNameCtrl,
          decoration: const InputDecoration(
            labelText: 'Product Name *',
            hintText: 'Centella Calming Barrier Serum',
          ),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _prodOriginCtrl,
          decoration: const InputDecoration(labelText: 'Country of Origin *'),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _prodShortDescCtrl,
          maxLines: 2,
          decoration: const InputDecoration(labelText: 'Short Clinical Description'),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _variantSkuCtrl,
          textCapitalization: TextCapitalization.characters,
          decoration: const InputDecoration(
            labelText: 'Variant SKU *',
            hintText: 'NT-CENTELLA-50ML',
          ),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _variantNameCtrl,
          decoration: const InputDecoration(labelText: 'Variant Name *'),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _costCtrl,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                decoration: const InputDecoration(labelText: 'Cost Price (USD)'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: TextField(
                controller: _priceCtrl,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                decoration: const InputDecoration(labelText: 'Selling Price (USD)'),
              ),
            ),
          ],
        ),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('Featured on Storefront Home'),
          activeThumbColor: NovaColors.greenPrimary,
          value: _isFeatured,
          onChanged: (v) => setState(() => _isFeatured = v),
        ),
        const SizedBox(height: 12),
        ElevatedButton.icon(
          onPressed: _creatingProduct ? null : _createProduct,
          icon: _creatingProduct
              ? const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                )
              : const Icon(Icons.add_circle_outline),
          label: const Text('PUBLISH PRODUCT LIVE'),
        ),
      ],
    );
  }
}

class _KpiTile extends StatelessWidget {
  const _KpiTile({
    required this.label,
    required this.value,
    required this.icon,
    this.accentColor = NovaColors.greenPrimary,
  });

  final String label;
  final String value;
  final IconData icon;
  final Color accentColor;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: NovaColors.bgMain,
        borderRadius: BorderRadius.circular(NovaRadius.card),
        border: Border.all(color: NovaColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              Container(
                width: 28,
                height: 28,
                decoration: BoxDecoration(
                  color: accentColor.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(NovaRadius.sm),
                ),
                child: Icon(icon, size: 15, color: accentColor),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w500,
                    color: NovaColors.inkSecondary,
                  ),
                ),
              ),
            ],
          ),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: NovaTypography.price(
              fontSize: 21,
              fontWeight: FontWeight.w700,
              color: accentColor,
            ),
          ),
        ],
      ),
    );
  }
}

/// Bottom sheet browsing ABA PayWay `transaction-list-2` (max 3-day range, 50 req/min).
class _PayWayGatewayListSheet extends StatefulWidget {
  const _PayWayGatewayListSheet();

  @override
  State<_PayWayGatewayListSheet> createState() => _PayWayGatewayListSheetState();
}

class _PayWayGatewayListSheetState extends State<_PayWayGatewayListSheet> {
  int _daysWindow = 1; // 1 = Today, 2 = 2 days, 3 = 3 days (ABA maximum)
  String _statusFilter = '';
  bool _loading = true;
  String? _error;
  PayWayGatewayListResponse? _response;

  @override
  void initState() {
    super.initState();
    _fetch();
  }

  Future<void> _fetch() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final now = DateTime.now();
      final fromDay = DateTime(now.year, now.month, now.day)
          .subtract(Duration(days: _daysWindow - 1));
      final toDay = DateTime(now.year, now.month, now.day, 23, 59, 59);
      final fmt = DateFormat('yyyy-MM-dd HH:mm:ss');

      final res = await context.read<AppState>().repository.getAdminPayWayTransactions(
            fromDate: fmt.format(fromDay),
            toDate: fmt.format(toDay),
            status: _statusFilter.isEmpty ? null : _statusFilter,
            page: 1,
            pagination: 40,
          );
      if (!mounted) return;
      setState(() => _response = res);
    } catch (e) {
      if (mounted) setState(() => _error = cleanCatalogLabel(e.toString()));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    const statuses = ['', 'APPROVED', 'PENDING', 'DECLINED', 'REFUNDED', 'CANCELLED'];
    return DraggableScrollableSheet(
      initialChildSize: 0.78,
      minChildSize: 0.5,
      maxChildSize: 0.94,
      expand: false,
      builder: (_, scrollCtrl) {
        return Column(
          children: [
            const SizedBox(height: 10),
            Container(
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: NovaColors.border,
                borderRadius: BorderRadius.circular(99),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 12, 10, 6),
              child: Row(
                children: [
                  const AbaKhqrBadge(size: 34),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('ABA Gateway Transactions', style: NovaTheme.display(fontSize: 16)),
                        const Text(
                          'transaction-list-2 • Max 3 days • 50 req/min',
                          style: TextStyle(fontSize: 11, color: NovaColors.inkMuted),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.refresh_rounded),
                    onPressed: _loading ? null : _fetch,
                  ),
                ],
              ),
            ),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
              child: Row(
                children: [
                  for (final days in [1, 2, 3])
                    Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: ChoiceChip(
                        label: Text(days == 1 ? 'Today' : 'Last $days Days'),
                        selected: _daysWindow == days,
                        labelStyle: TextStyle(
                          fontSize: 11.5,
                          color: _daysWindow == days ? Colors.white : NovaColors.inkPrimary,
                        ),
                        onSelected: (_) {
                          setState(() => _daysWindow = days);
                          _fetch();
                        },
                      ),
                    ),
                  const SizedBox(width: 6),
                  for (final st in statuses)
                    Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: ChoiceChip(
                        label: Text(st.isEmpty ? 'All' : st),
                        selected: _statusFilter == st,
                        selectedColor: NovaColors.abaBlue,
                        labelStyle: TextStyle(
                          fontSize: 11,
                          color: _statusFilter == st ? Colors.white : NovaColors.inkPrimary,
                        ),
                        onSelected: (_) {
                          setState(() => _statusFilter = st);
                          _fetch();
                        },
                      ),
                    ),
                ],
              ),
            ),
            const Divider(height: 12),
            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator(color: NovaColors.abaBlue))
                  : _error != null
                      ? NovaErrorView(message: _error!, onRetry: _fetch)
                      : (_response == null || _response!.items.isEmpty)
                          ? const Center(
                              child: Text(
                                'No ABA PayWay transactions found for this range.',
                                style: TextStyle(fontSize: 13, color: NovaColors.inkSecondary),
                              ),
                            )
                          : ListView.separated(
                              controller: scrollCtrl,
                              padding: const EdgeInsets.fromLTRB(16, 6, 16, 24),
                              itemCount: _response!.items.length,
                              separatorBuilder: (_, _) => const SizedBox(height: 8),
                              itemBuilder: (_, idx) {
                                final item = _response!.items[idx];
                                return Container(
                                  padding: const EdgeInsets.all(12),
                                  decoration: BoxDecoration(
                                    color: NovaColors.bgSecondary,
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
                                              item.transactionId,
                                              style: const TextStyle(
                                                fontFamily: 'monospace',
                                                fontWeight: FontWeight.w700,
                                                fontSize: 13,
                                              ),
                                            ),
                                          ),
                                          Text(
                                            '${item.totalAmount} ${item.originalCurrency}',
                                            style: const TextStyle(
                                              fontWeight: FontWeight.w800,
                                              fontSize: 13.5,
                                            ),
                                          ),
                                        ],
                                      ),
                                      const SizedBox(height: 4),
                                      Text(
                                        [
                                          if (item.paymentType != null) item.paymentType!,
                                          if (item.bankName != null) item.bankName!,
                                          if (item.apv != null) 'APV ${item.apv}',
                                          if (item.transactionDate != null) item.transactionDate!,
                                        ].join(' • '),
                                        style: const TextStyle(
                                          fontSize: 11.5,
                                          color: NovaColors.inkSecondary,
                                        ),
                                      ),
                                      const SizedBox(height: 6),
                                      Row(
                                        children: [
                                          NovaStatusPill(status: item.paymentStatus),
                                          if (item.refundAmount != '0.00') ...[
                                            const SizedBox(width: 8),
                                            Text(
                                              'Refunded: ${item.refundAmount}',
                                              style: const TextStyle(
                                                fontSize: 11,
                                                color: NovaColors.danger,
                                                fontWeight: FontWeight.w600,
                                              ),
                                            ),
                                          ],
                                        ],
                                      ),
                                    ],
                                  ),
                                );
                              },
                            ),
            ),
          ],
        );
      },
    );
  }
}

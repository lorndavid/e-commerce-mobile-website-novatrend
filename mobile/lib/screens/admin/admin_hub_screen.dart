import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';
import '../../models/cart_order_models.dart';
import '../../models/catalog_models.dart';
import '../../models/user_admin_models.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';
import 'admin_add_product_tab.dart';
import 'admin_kpis_tab.dart';
import 'admin_orders_tab.dart';
import 'admin_payway_gateway_sheet.dart';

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
  int _activeLiveSyncs = 0;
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
      if (mounted && !_loading) _loadLiveDataSilently();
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
    final state = context.read<AppState>();
    final repo = state.repository;
    try {
      await state.refreshAbaExchangeRate();
      final results = await Future.wait([
        repo.getAdminDashboard(),
        repo.getAdminOrders(),
        repo.getBrands(),
        repo.getCategories(),
      ]);
      if (!mounted) return;
      final brands = results[2] as List<Brand>;
      final cats = HomePageData.flattenCategoryList(
        results[3] as List<Category>,
      );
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

  Future<void> _loadLiveDataSilently({bool force = false}) async {
    if (_activeLiveSyncs > 0 && !force) return;
    _activeLiveSyncs++;
    final repo = context.read<AppState>().repository;
    try {
      final dash = await repo.getAdminDashboard();
      final ordersRes = await repo.getAdminOrders();
      if (!mounted) return;
      setState(() {
        _dashboard = dash;
        _orders = ordersRes.orders;
      });
    } catch (_) {
    } finally {
      _activeLiveSyncs--;
    }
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
          backgroundColor:
              res.isApproved ? NovaColors.greenPrimary : NovaColors.abaBlue,
        ),
      );
      await _loadLiveDataSilently(force: true);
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
      builder: (dialogCtx) {
        final l10n = NovaStrings.of(dialogCtx);
        return AlertDialog(
          title: const Text('Close ABA Transaction?'),
          content: Text(
            'Calls ABA PayWay close-transaction for ${p.orderNumber ?? '#${p.orderId}'} (${p.providerReference ?? ''}). Once closed, any incoming scan will be rejected or reversed.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogCtx).pop(false),
              child: Text(l10n.cancel),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(backgroundColor: NovaColors.danger),
              onPressed: () => Navigator.of(dialogCtx).pop(true),
              child: Text(l10n.closeTransaction),
            ),
          ],
        );
      },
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
      await _loadLiveDataSilently(force: true);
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
      builder: (dialogCtx) {
        final l10n = NovaStrings.of(dialogCtx);
        return AlertDialog(
          title: const Text('Issue ABA PayWay Refund'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Order ${paid.orderNumber ?? '#${paid.orderId}'} • Original \$${paid.amount} ${paid.currency}\nSupports full or partial refunds within 30 days (requires PAYWAY_RSA_PUBLIC_KEY on server).',
                style: const TextStyle(
                  fontSize: 12,
                  color: NovaColors.inkSecondary,
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: amountCtrl,
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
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
              child: Text(l10n.cancel),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(backgroundColor: NovaColors.danger),
              onPressed: () => Navigator.of(dialogCtx).pop(true),
              child: const Text('Confirm Refund'),
            ),
          ],
        );
      },
    );
    final amt = double.tryParse(amountCtrl.text.trim()) ?? 0;
    final reason = reasonCtrl.text.trim();
    amountCtrl.dispose();
    reasonCtrl.dispose();

    if (submitted != true || !mounted) return;
    if (amt <= 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Enter a valid refund amount greater than 0.'),
        ),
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
      await _loadLiveDataSilently(force: true);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString()), backgroundColor: NovaColors.danger),
      );
    } finally {
      if (mounted) setState(() => _refundingPaymentId = null);
    }
  }

  void _openPaymentDetail(int paymentId, String orderLabel) {
    final repo = context.read<AppState>().repository;
    showPayWayTransactionDetailSheet(
      context,
      orderLabel: orderLabel,
      loader: () => repo.getAdminPayWayDetail(paymentId),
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
        SnackBar(
          content: Text(
            'Order ${order.orderNumber} updated to ${nextStatus.toUpperCase()}',
          ),
        ),
      );
      await _loadLiveDataSilently(force: true);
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
    if (_prodNameCtrl.text.trim().isEmpty ||
        _variantSkuCtrl.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Product Name and Variant SKU are required.'),
        ),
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

      // Immediately refresh storefront home so mobile + web catalog reflect the new product.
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
      await _loadLiveDataSilently(force: true);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString()), backgroundColor: NovaColors.danger),
      );
    } finally {
      if (mounted) setState(() => _creatingProduct = false);
    }
  }

  Tab _buildTab(String label, {required bool isKhmer}) {
    return Tab(
      height: isKhmer ? 50 : null,
      child: Text(
        label,
        maxLines: 2,
        textAlign: TextAlign.center,
        softWrap: true,
        overflow: TextOverflow.ellipsis,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final isKhmer = l10n.isKhmer;
    final tabFont = isKhmer
        ? NovaTypography.khmerFamily
        : NovaTypography.sansFamily;
    final dashboard = _dashboard;

    return Scaffold(
      backgroundColor: NovaColors.bgWarm,
      appBar: AppBar(
        backgroundColor: NovaColors.bgMain,
        title: Text(
          l10n.adminConsoleTitle,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        actions: [
          IconButton(
            tooltip: l10n.refresh,
            icon: const Icon(Icons.refresh_rounded, size: 21),
            onPressed: _loadAll,
          ),
          const SizedBox(width: 6),
        ],
        bottom: TabBar(
          controller: _tabCtrl,
          labelColor: NovaColors.greenPrimary,
          unselectedLabelColor: NovaColors.inkSecondary,
          labelPadding: const EdgeInsets.symmetric(horizontal: 8),
          labelStyle: TextStyle(
            fontFamily: tabFont,
            fontFamilyFallback: NovaTypography.khmerFallback,
            fontSize: isKhmer ? 12 : 13,
            fontWeight: FontWeight.w600,
            height: isKhmer ? 1.25 : 1.15,
          ),
          unselectedLabelStyle: TextStyle(
            fontFamily: tabFont,
            fontFamilyFallback: NovaTypography.khmerFallback,
            fontSize: isKhmer ? 12 : 13,
            fontWeight: FontWeight.w500,
            height: isKhmer ? 1.25 : 1.15,
          ),
          indicatorColor: NovaColors.greenPrimary,
          indicatorWeight: 2.5,
          dividerColor: NovaColors.border,
          tabs: [
            _buildTab(l10n.adminTabKpis, isKhmer: isKhmer),
            _buildTab(l10n.adminTabOrders, isKhmer: isKhmer),
            _buildTab(l10n.adminTabAddProduct, isKhmer: isKhmer),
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
                    dashboard == null
                        ? const SizedBox.shrink()
                        : AdminKpisTab(
                            dashboard: dashboard,
                            fxInfo: _fxInfo,
                            syncingPaymentId: _syncingPaymentId,
                            closingPaymentId: _closingPaymentId,
                            refundingPaymentId: _refundingPaymentId,
                            onRefresh: _loadAll,
                            onOpenGatewayList: () =>
                                showPayWayGatewayListSheet(context),
                            onSyncPayment: _syncAbaPayment,
                            onClosePayment: _closeAbaPayment,
                            onRefundPayment: _refundAbaPayment,
                            onInspectPaymentDetail: _openPaymentDetail,
                          ),
                    AdminOrdersTab(
                      orders: _orders,
                      onRefresh: () => _loadLiveDataSilently(force: true),
                      onUpdateOrderStatus: _updateOrderStatus,
                    ),
                    AdminAddProductTab(
                      brands: _brands,
                      categories: _categories,
                      selectedBrandId: _selectedBrandId,
                      selectedCategoryId: _selectedCategoryId,
                      isFeatured: _isFeatured,
                      creatingProduct: _creatingProduct,
                      nameController: _prodNameCtrl,
                      originController: _prodOriginCtrl,
                      shortDescController: _prodShortDescCtrl,
                      variantNameController: _variantNameCtrl,
                      variantSkuController: _variantSkuCtrl,
                      costController: _costCtrl,
                      priceController: _priceCtrl,
                      onBrandChanged: (v) =>
                          setState(() => _selectedBrandId = v),
                      onCategoryChanged: (v) =>
                          setState(() => _selectedCategoryId = v),
                      onFeaturedChanged: (v) => setState(() => _isFeatured = v),
                      onSubmit: _createProduct,
                    ),
                  ],
                ),
    );
  }
}

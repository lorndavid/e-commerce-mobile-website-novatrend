import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../models/catalog_models.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';
import '../product/product_detail_screen.dart';

class ShopScreen extends StatefulWidget {
  const ShopScreen({super.key});

  @override
  State<ShopScreen> createState() => _ShopScreenState();
}

class _ShopScreenState extends State<ShopScreen> {
  final TextEditingController _searchCtrl = TextEditingController();
  Timer? _debounce;

  List<Product> _products = const [];
  PaginationMeta _meta = const PaginationMeta();
  bool _loading = true;
  bool _loadingMore = false;
  String? _error;

  String? _selectedCategory;
  String? _selectedBrand;
  String _sort = 'newest';
  int _page = 1;

  String? _lastSyncedCategory;
  String? _lastSyncedBrand;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final state = context.read<AppState>();
      _selectedCategory = state.shopCategoryFilter;
      _selectedBrand = state.shopBrandFilter;
      _lastSyncedCategory = _selectedCategory;
      _lastSyncedBrand = _selectedBrand;
      _fetchProducts(reset: true);
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final state = context.watch<AppState>();
    if (state.shopCategoryFilter != _lastSyncedCategory ||
        state.shopBrandFilter != _lastSyncedBrand) {
      _lastSyncedCategory = state.shopCategoryFilter;
      _lastSyncedBrand = state.shopBrandFilter;
      _selectedCategory = state.shopCategoryFilter;
      _selectedBrand = state.shopBrandFilter;
      _fetchProducts(reset: true);
    }
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _fetchProducts({bool reset = false}) async {
    final repo = context.read<AppState>().repository;
    if (reset) {
      setState(() {
        _loading = true;
        _error = null;
        _page = 1;
      });
    } else {
      if (_loadingMore || _page >= _meta.lastPage) return;
      setState(() => _loadingMore = true);
    }

    try {
      final nextPage = reset ? 1 : _page + 1;
      final res = await repo.getProducts(
        search: _searchCtrl.text.trim(),
        category: _selectedCategory,
        brand: _selectedBrand,
        sort: _sort,
        page: nextPage,
      );
      if (!mounted) return;
      setState(() {
        _products = reset ? res.products : [..._products, ...res.products];
        _meta = res.meta;
        _page = nextPage;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString());
    } finally {
      if (mounted) {
        setState(() {
          _loading = false;
          _loadingMore = false;
        });
      }
    }
  }

  void _onSearchChanged(String _) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 350), () {
      _fetchProducts(reset: true);
    });
  }

  void _openSortSheet() {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) {
        final options = const [
          ('newest', 'Newest Arrivals'),
          ('featured', 'Featured First'),
          ('price_asc', 'Price: Low to High'),
          ('price_desc', 'Price: High to Low'),
          ('name_asc', 'Name: A to Z'),
        ];
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 12),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 8, 20, 8),
                  child: Row(
                    children: [
                      Text('Sort Products', style: NovaTheme.display(fontSize: 17)),
                    ],
                  ),
                ),
                for (final (value, label) in options)
                  ListTile(
                    title: Text(label, style: const TextStyle(fontSize: 14)),
                    trailing: _sort == value
                        ? const Icon(Icons.check_circle, color: NovaColors.greenPrimary)
                        : null,
                    onTap: () {
                      Navigator.pop(ctx);
                      setState(() => _sort = value);
                      _fetchProducts(reset: true);
                    },
                  ),
              ],
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final categories = state.homeData?.categories ?? const <Category>[];
    final brands = state.homeData?.featuredBrands ?? const <Brand>[];

    return Scaffold(
      appBar: AppBar(
        title: const Text('Shop Skincare'),
        actions: [
          IconButton(
            tooltip: 'Sort',
            icon: const Icon(Icons.tune_rounded),
            onPressed: _openSortSheet,
          ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 10),
            child: TextField(
              controller: _searchCtrl,
              onChanged: _onSearchChanged,
              textInputAction: TextInputAction.search,
              onSubmitted: (_) => _fetchProducts(reset: true),
              decoration: InputDecoration(
                hintText: 'Search serums, SPF, brands...',
                prefixIcon: const Icon(Icons.search_rounded, size: 20),
                suffixIcon: _searchCtrl.text.isNotEmpty
                    ? IconButton(
                        icon: const Icon(Icons.close, size: 18),
                        onPressed: () {
                          _searchCtrl.clear();
                          _fetchProducts(reset: true);
                        },
                      )
                    : null,
              ),
            ),
          ),

          // Category & Brand Chips
          SizedBox(
            height: 40,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              children: [
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: const Text('All'),
                    selected: _selectedCategory == null && _selectedBrand == null,
                    labelStyle: TextStyle(
                      fontSize: 12,
                      color: (_selectedCategory == null && _selectedBrand == null)
                          ? Colors.white
                          : NovaColors.inkPrimary,
                    ),
                    onSelected: (_) {
                      setState(() {
                        _selectedCategory = null;
                        _selectedBrand = null;
                      });
                      state.clearShopFilters();
                      _fetchProducts(reset: true);
                    },
                  ),
                ),
                for (final cat in categories)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(cat.name),
                      selected: _selectedCategory == cat.slug,
                      labelStyle: TextStyle(
                        fontSize: 12,
                        color: _selectedCategory == cat.slug
                            ? Colors.white
                            : NovaColors.inkPrimary,
                      ),
                      onSelected: (selected) {
                        setState(() => _selectedCategory = selected ? cat.slug : null);
                        _fetchProducts(reset: true);
                      },
                    ),
                  ),
                for (final brand in brands)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(brand.name),
                      selected: _selectedBrand == brand.slug,
                      labelStyle: TextStyle(
                        fontSize: 12,
                        color: _selectedBrand == brand.slug
                            ? Colors.white
                            : NovaColors.inkPrimary,
                      ),
                      onSelected: (selected) {
                        setState(() => _selectedBrand = selected ? brand.slug : null);
                        _fetchProducts(reset: true);
                      },
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 8),

          Expanded(
            child: RefreshIndicator(
              color: NovaColors.greenPrimary,
              onRefresh: () => _fetchProducts(reset: true),
              child: _buildResults(),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildResults() {
    if (_loading) {
      return const Center(
        child: CircularProgressIndicator(color: NovaColors.greenPrimary),
      );
    }

    if (_error != null && _products.isEmpty) {
      return NovaErrorView(
        message: _error!,
        onRetry: () => _fetchProducts(reset: true),
      );
    }

    if (_products.isEmpty) {
      return NovaEmptyView(
        icon: Icons.search_off_rounded,
        title: 'No matching skincare found',
        subtitle: 'Try clearing filters or searching with a different keyword.',
        actionLabel: 'RESET FILTERS',
        onAction: () {
          _searchCtrl.clear();
          setState(() {
            _selectedCategory = null;
            _selectedBrand = null;
            _sort = 'newest';
          });
          context.read<AppState>().clearShopFilters();
          _fetchProducts(reset: true);
        },
      );
    }

    return CustomScrollView(
      physics: const AlwaysScrollableScrollPhysics(),
      slivers: [
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
          sliver: SliverGrid(
            delegate: SliverChildBuilderDelegate(
              (context, i) {
                final product = _products[i];
                return NovaProductCard(
                  product: product,
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => ProductDetailScreen(
                        slug: product.slug,
                        initialProduct: product,
                      ),
                    ),
                  ),
                );
              },
              childCount: _products.length,
            ),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 2,
              crossAxisSpacing: 12,
              mainAxisSpacing: 12,
              childAspectRatio: 0.62,
            ),
          ),
        ),
        if (_page < _meta.lastPage)
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
              child: OutlinedButton(
                onPressed: _loadingMore ? null : () => _fetchProducts(reset: false),
                child: _loadingMore
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('LOAD MORE'),
              ),
            ),
          ),
      ],
    );
  }
}

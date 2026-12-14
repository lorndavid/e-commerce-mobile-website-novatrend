import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/animations/app_motion.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/responsive/responsive_layout.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/catalog_models.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';
import '../home/home_sections.dart';
import '../product/product_detail_screen.dart';

part 'shop_discovery_header.dart';
part 'shop_filter_bar.dart';
part 'shop_filter_sheet.dart';

class ShopScreen extends StatefulWidget {
  const ShopScreen({super.key});

  @override
  State<ShopScreen> createState() => _ShopScreenState();
}

class _ShopScreenState extends State<ShopScreen> {
  final TextEditingController _searchCtrl = TextEditingController();
  final FocusNode _searchFocus = FocusNode();
  final ScrollController _scrollCtrl = ScrollController();
  final GlobalKey _catalogGridKey = GlobalKey();
  Timer? _debounce;
  bool _searchExpanded = false;

  List<Product> _products = const [];
  PaginationMeta _meta = const PaginationMeta();
  bool _loading = true;
  bool _loadingMore = false;
  bool _searching = false;
  String? _error;

  String? _selectedCategory;
  String? _selectedBrand;
  String? _selectedSkinType;
  double? _minPrice;
  double? _maxPrice;
  bool _inStockOnly = false;
  String _sort = 'newest';
  int _page = 1;
  int _requestToken = 0;

  String? _lastSyncedCategory;
  String? _lastSyncedBrand;
  String? _lastSyncedSkinType;
  String? _lastSyncedOrigin;

  @override
  void initState() {
    super.initState();
    _scrollCtrl.addListener(_handleScroll);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final state = context.read<AppState>();
      _selectedCategory = state.shopCategoryFilter;
      _selectedBrand = state.shopBrandFilter;
      _selectedSkinType = state.shopSkinTypeFilter;
      _lastSyncedCategory = _selectedCategory;
      _lastSyncedBrand = _selectedBrand;
      _lastSyncedSkinType = _selectedSkinType;
      _lastSyncedOrigin = state.apiOrigin;
      _fetchProducts(reset: true);
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final state = context.watch<AppState>();
    if (state.shopCategoryFilter != _lastSyncedCategory ||
        state.shopBrandFilter != _lastSyncedBrand ||
        state.shopSkinTypeFilter != _lastSyncedSkinType ||
        (_lastSyncedOrigin != null && state.apiOrigin != _lastSyncedOrigin)) {
      _lastSyncedCategory = state.shopCategoryFilter;
      _lastSyncedBrand = state.shopBrandFilter;
      _lastSyncedSkinType = state.shopSkinTypeFilter;
      _lastSyncedOrigin = state.apiOrigin;
      _selectedCategory = state.shopCategoryFilter;
      _selectedBrand = state.shopBrandFilter;
      _selectedSkinType = state.shopSkinTypeFilter;
      _fetchProducts(reset: true);
    }
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _scrollCtrl.removeListener(_handleScroll);
    _scrollCtrl.dispose();
    _searchFocus.dispose();
    _searchCtrl.dispose();
    super.dispose();
  }

  void _handleScroll() {
    if (!_scrollCtrl.hasClients || _loading || _loadingMore) return;
    if (_page >= _meta.lastPage) return;
    final pos = _scrollCtrl.position;
    if (pos.pixels >= pos.maxScrollExtent - 340) {
      _fetchProducts(reset: false);
    }
  }

  int get _advancedFilterCount {
    var count = 0;
    if (_selectedBrand != null) count++;
    if (_selectedSkinType != null) count++;
    if (_minPrice != null || _maxPrice != null) count++;
    if (_inStockOnly) count++;
    return count;
  }

  bool get _hasAnyFilter =>
      _selectedCategory != null ||
      _advancedFilterCount > 0 ||
      _searchCtrl.text.trim().isNotEmpty;

  List<Product> get _visibleProducts {
    if (!_inStockOnly) return _products;
    return _products
        .where((p) => p.variants.any((v) => v.inStock && v.isActive))
        .toList();
  }

  List<Product> _mergeUniqueProducts(
    List<Product> existing,
    List<Product> incoming, {
    required bool reset,
  }) {
    final seen = <int>{};
    final merged = <Product>[];
    if (!reset) {
      for (final product in existing) {
        if (seen.add(product.id)) {
          merged.add(product);
        }
      }
    }
    for (final product in incoming) {
      if (seen.add(product.id)) {
        merged.add(product);
      }
    }
    return merged;
  }

  Future<void> _fetchProducts({
    bool reset = false,
    bool fromSearch = false,
  }) async {
    final state = context.read<AppState>();
    if (reset) {
      _requestToken++;
      setState(() {
        _loading = !fromSearch || _products.isEmpty;
        _searching = fromSearch;
        _error = null;
        _page = 1;
      });
    } else {
      if (_loading || _loadingMore || _page >= _meta.lastPage) return;
      setState(() => _loadingMore = true);
    }

    final activeToken = _requestToken;
    try {
      final query = _searchCtrl.text.trim();
      final nextPage = reset ? 1 : _page + 1;
      final res = await state.repository.getProducts(
        search: query.isEmpty ? null : query,
        category: _selectedCategory,
        brand: _selectedBrand,
        skinType: _selectedSkinType,
        minPrice: _minPrice,
        maxPrice: _maxPrice,
        sort: _sort,
        page: nextPage,
      );
      if (!mounted || activeToken != _requestToken) return;
      state.registerCatalogProducts(res.products);
      setState(() {
        _products = _mergeUniqueProducts(_products, res.products, reset: reset);
        _meta = res.meta;
        _page = nextPage;
      });
    } catch (e) {
      if (!mounted || activeToken != _requestToken) return;
      setState(() => _error = e.toString());
    } finally {
      if (mounted && activeToken == _requestToken) {
        setState(() {
          _loading = false;
          _loadingMore = false;
          _searching = false;
        });
      }
    }
  }

  void _onSearchChanged(String _) {
    setState(() {});
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 340), () {
      _fetchProducts(reset: true, fromSearch: true);
    });
  }

  void _selectCategory(String? next) {
    NovaMotion.hapticSelection();
    setState(() {
      _selectedCategory = next;
      _lastSyncedCategory = next;
    });
    _fetchProducts(reset: true);
  }

  void _selectSkinTypeFilter(String skinType) {
    NovaMotion.hapticSelection();
    setState(() {
      _selectedSkinType = skinType;
      _lastSyncedSkinType = skinType;
    });
    _fetchProducts(reset: true);
  }

  void _scrollToCatalogGrid() {
    NovaMotion.hapticSelection();
    final ctx = _catalogGridKey.currentContext;
    if (ctx != null) {
      Scrollable.ensureVisible(
        ctx,
        duration: NovaMotion.duration(
          context,
          const Duration(milliseconds: 320),
        ),
        curve: NovaMotion.easeOut,
      );
    }
  }

  void _resetAllFilters() {
    NovaMotion.hapticSelection();
    _debounce?.cancel();
    _searchCtrl.clear();
    setState(() {
      _searchExpanded = false;
      _selectedCategory = null;
      _selectedBrand = null;
      _selectedSkinType = null;
      _minPrice = null;
      _maxPrice = null;
      _inStockOnly = false;
      _sort = 'newest';
    });
    _lastSyncedCategory = null;
    _lastSyncedBrand = null;
    _lastSyncedSkinType = null;
    context.read<AppState>().clearShopFilters();
    _fetchProducts(reset: true);
  }

  Future<void> _openFilterSheet(
    List<Category> categories,
    List<Brand> brands,
  ) async {
    NovaMotion.hapticSelection();
    final applied = await _showShopFilterSheet(
      context: context,
      categories: categories,
      brands: brands,
      initial: _ShopFilterSelection(
        category: _selectedCategory,
        brand: _selectedBrand,
        skinType: _selectedSkinType,
        minPrice: _minPrice,
        maxPrice: _maxPrice,
        inStockOnly: _inStockOnly,
        sort: _sort,
      ),
    );
    if (applied != null && mounted) {
      NovaMotion.hapticLight();
      setState(() {
        _selectedCategory = applied.category;
        _selectedBrand = applied.brand;
        _selectedSkinType = applied.skinType;
        _minPrice = applied.minPrice;
        _maxPrice = applied.maxPrice;
        _inStockOnly = applied.inStockOnly;
        _sort = applied.sort;
        _lastSyncedCategory = applied.category;
        _lastSyncedBrand = applied.brand;
        _lastSyncedSkinType = applied.skinType;
      });
      _fetchProducts(reset: true);
    }
  }

  Future<void> _openQuickSortSheet() async {
    NovaMotion.hapticSelection();
    final selected = await _showShopQuickSortSheet(
      context: context,
      currentSort: _sort,
    );
    if (selected != null && selected != _sort && mounted) {
      setState(() => _sort = selected);
      _fetchProducts(reset: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final l10n = NovaStrings.of(context);
    final categories = state.homeData?.flattenedCategories ?? const <Category>[];
    final brands = state.homeData?.featuredBrands ?? const <Brand>[];
    final visible = _visibleProducts;
    final displayTotal = _inStockOnly
        ? visible.length
        : (_meta.total > 0 ? _meta.total : visible.length);
    final filterCount = _advancedFilterCount;

    final showDiscoveryMosaic = !_hasAnyFilter && !_searchExpanded;

    return Scaffold(
      backgroundColor: NovaColors.bgMain,
      appBar: AppBar(
        backgroundColor: NovaColors.bgMain,
        titleSpacing: 16,
        title: const NovaBrandWordmark(compact: true),
        actions: [
          IconButton(
            tooltip: l10n.searchSkincare,
            constraints: const BoxConstraints(minWidth: 36, minHeight: 38),
            padding: const EdgeInsets.symmetric(horizontal: 6),
            icon: Icon(
              _searchExpanded ? Icons.close_rounded : Icons.search_rounded,
              size: 22,
            ),
            onPressed: () {
              NovaMotion.hapticSelection();
              setState(() {
                _searchExpanded = !_searchExpanded;
                if (!_searchExpanded && _searchCtrl.text.isNotEmpty) {
                  _searchCtrl.clear();
                  _fetchProducts(reset: true);
                }
              });
              if (_searchExpanded) {
                WidgetsBinding.instance.addPostFrameCallback((_) {
                  if (mounted) _searchFocus.requestFocus();
                });
              }
            },
          ),
          IconButton(
            tooltip: l10n.wishlistTitle,
            constraints: const BoxConstraints(minWidth: 36, minHeight: 38),
            padding: const EdgeInsets.symmetric(horizontal: 6),
            icon: Icon(
              state.wishlist.isNotEmpty
                  ? Icons.favorite_rounded
                  : Icons.favorite_border_rounded,
              size: 21,
              color: state.wishlist.isNotEmpty
                  ? NovaColors.abaRed
                  : NovaColors.inkPrimary,
            ),
            onPressed: () {
              NovaMotion.hapticSelection();
              state.setSelectedTab(4);
            },
          ),
          Stack(
            clipBehavior: Clip.none,
            children: [
              IconButton(
                tooltip: l10n.filters,
                constraints: const BoxConstraints(minWidth: 36, minHeight: 38),
                padding: const EdgeInsets.symmetric(horizontal: 6),
                icon: const Icon(Icons.tune_rounded, size: 21),
                onPressed: () => _openFilterSheet(categories, brands),
              ),
              if (filterCount > 0)
                Positioned(
                  right: 3,
                  top: 5,
                  child: Container(
                    width: 15,
                    height: 15,
                    decoration: const BoxDecoration(
                      color: NovaColors.greenPrimary,
                      shape: BoxShape.circle,
                    ),
                    alignment: Alignment.center,
                    child: Text(
                      '$filterCount',
                      style: const TextStyle(
                        fontSize: 9,
                        fontWeight: FontWeight.w700,
                        color: Colors.white,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          Stack(
            clipBehavior: Clip.none,
            children: [
              IconButton(
                tooltip: l10n.navBag,
                constraints: const BoxConstraints(minWidth: 36, minHeight: 38),
                padding: const EdgeInsets.symmetric(horizontal: 6),
                icon: const Icon(Icons.shopping_bag_outlined, size: 21),
                onPressed: () {
                  NovaMotion.hapticSelection();
                  state.setSelectedTab(2);
                },
              ),
              if (state.cartCount > 0)
                Positioned(
                  right: 3,
                  top: 5,
                  child: Container(
                    constraints: const BoxConstraints(
                      minWidth: 15,
                      minHeight: 15,
                    ),
                    padding: const EdgeInsets.symmetric(horizontal: 3.5),
                    decoration: BoxDecoration(
                      color: NovaColors.greenPrimary,
                      borderRadius: BorderRadius.circular(99),
                    ),
                    alignment: Alignment.center,
                    child: Text(
                      state.cartCount > 9 ? '9+' : '${state.cartCount}',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 9,
                        fontWeight: FontWeight.w700,
                        height: 1.0,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(width: 6),
        ],
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, color: NovaColors.border),
        ),
      ),
      body: LayoutBuilder(
        builder: (context, constraints) {
          final w = constraints.maxWidth;
          final hPad = NovaBreakpoints.horizontalPadding(w);
          final maxW = NovaBreakpoints.maxContentWidth(w);
          final contentW = (w < maxW ? w : maxW) - hPad * 2;
          final cols = NovaBreakpoints.productGridColumns(contentW);
          final textScale = MediaQuery.textScalerOf(context).scale(14) / 14.0;
          final cardExtent = NovaBreakpoints.productCardMainAxisExtent(
            contentW,
            columns: cols,
            spacing: 12,
            textScale: textScale,
            isKhmer: l10n.isKhmer,
          );
          final maxSortWidth = contentW > 0 ? contentW * 0.42 : 0.0;

          return Column(
            children: [
              if (!showDiscoveryMosaic) ...[
                Container(
                  color: NovaColors.bgMain,
                  child: NovaMaxWidth(
                    maxWidth: maxW,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (_searchExpanded || _searchCtrl.text.isNotEmpty)
                          _buildSearchField(l10n, hPad),
                        if (categories.isNotEmpty) ...[
                          _ShopCategoryStrip(
                            categories: categories,
                            selectedCategory: _selectedCategory,
                            horizontalPadding: hPad,
                            textScale: textScale,
                            onSelect: _selectCategory,
                          ),
                          const SizedBox(height: 10),
                        ],
                        _ShopResultsToolbar(
                          loading: _loading,
                          displayTotal: displayTotal,
                          sort: _sort,
                          inStockOnly: _inStockOnly,
                          horizontalPadding: hPad,
                          maxSortWidth: maxSortWidth,
                          onToggleInStock: () {
                            NovaMotion.hapticSelection();
                            setState(() => _inStockOnly = !_inStockOnly);
                          },
                          onOpenSort: _openQuickSortSheet,
                        ),
                        if (filterCount > 0)
                          _ShopActiveFiltersBar(
                            brands: brands,
                            selectedBrand: _selectedBrand,
                            selectedSkinType: _selectedSkinType,
                            minPrice: _minPrice,
                            maxPrice: _maxPrice,
                            inStockOnly: _inStockOnly,
                            horizontalPadding: hPad,
                            onRemoveBrand: () {
                              setState(() {
                                _selectedBrand = null;
                                _lastSyncedBrand = null;
                              });
                              _fetchProducts(reset: true);
                            },
                            onRemoveSkinType: () {
                              setState(() {
                                _selectedSkinType = null;
                                _lastSyncedSkinType = null;
                              });
                              _fetchProducts(reset: true);
                            },
                            onRemovePrice: () {
                              setState(() {
                                _minPrice = null;
                                _maxPrice = null;
                              });
                              _fetchProducts(reset: true);
                            },
                            onRemoveInStock: () =>
                                setState(() => _inStockOnly = false),
                            onClearAll: _resetAllFilters,
                          ),
                      ],
                    ),
                  ),
                ),
                const Divider(height: 1),
              ],
              Expanded(
                child: RefreshIndicator(
                  color: NovaColors.greenPrimary,
                  onRefresh: () => _fetchProducts(reset: true),
                  child: _buildResults(
                    l10n: l10n,
                    visible: visible,
                    cols: cols,
                    viewportW: w,
                    hPad: hPad,
                    maxW: maxW,
                    cardExtent: cardExtent,
                    showDiscoveryMosaic: showDiscoveryMosaic,
                    apiOrigin: state.apiOrigin,
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _buildSearchField(NovaStrings l10n, double horizontalPadding) {
    return Padding(
      padding: EdgeInsets.fromLTRB(horizontalPadding, 4, horizontalPadding, 12),
      child: TextField(
        controller: _searchCtrl,
        focusNode: _searchFocus,
        onChanged: _onSearchChanged,
        textInputAction: TextInputAction.search,
        onSubmitted: (_) {
          _debounce?.cancel();
          _fetchProducts(reset: true, fromSearch: true);
        },
        decoration: InputDecoration(
          hintText: l10n.searchHint,
          prefixIcon: const Icon(
            Icons.search_rounded,
            size: 20,
            color: NovaColors.inkMuted,
          ),
          suffixIcon: _searching
              ? const Padding(
                  padding: EdgeInsets.all(13),
                  child: SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(
                      strokeWidth: 1.8,
                      color: NovaColors.greenPrimary,
                    ),
                  ),
                )
              : _searchCtrl.text.isNotEmpty
              ? IconButton(
                  tooltip: l10n.clearAll,
                  icon: const Icon(Icons.close_rounded, size: 18),
                  onPressed: () {
                    _debounce?.cancel();
                    _searchCtrl.clear();
                    _fetchProducts(reset: true);
                  },
                )
              : null,
        ),
      ),
    );
  }

  Widget _buildResults({
    required NovaStrings l10n,
    required List<Product> visible,
    required int cols,
    required double viewportW,
    required double hPad,
    required double maxW,
    required double cardExtent,
    required bool showDiscoveryMosaic,
    required String apiOrigin,
  }) {
    if (_loading) {
      return NovaMaxWidth(
        maxWidth: maxW,
        child: NovaProductGridSkeleton(
          columns: cols,
          horizontalPadding: hPad,
          mainAxisExtent: cardExtent,
          itemCount: cols * 3,
        ),
      );
    }

    if (_error != null && _products.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          const SizedBox(height: 56),
          NovaErrorView(
            message: _error!,
            onRetry: () => _fetchProducts(reset: true),
          ),
        ],
      );
    }

    if (visible.isEmpty && !showDiscoveryMosaic) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          const SizedBox(height: 56),
          NovaEmptyView(
            icon: Icons.search_off_rounded,
            title: l10n.noMatchingProducts,
            subtitle: l10n.noMatchingSubtitle,
            actionLabel: _hasAnyFilter ? l10n.resetFilters : null,
            onAction: _hasAnyFilter ? _resetAllFilters : null,
          ),
        ],
      );
    }

    return NovaMaxWidth(
      maxWidth: maxW,
      child: CustomScrollView(
        controller: _scrollCtrl,
        physics: const AlwaysScrollableScrollPhysics(),
        slivers: [
          if (_error != null)
            SliverToBoxAdapter(
              child: NovaOfflineBanner(
                onRetry: () => _fetchProducts(reset: true),
              ),
            ),
          if (showDiscoveryMosaic)
            SliverToBoxAdapter(
              child: _ShopDiscoveryMosaic(
                horizontalPadding: hPad,
                viewportWidth: viewportW,
                apiOrigin: apiOrigin,
                onTapAllProducts: _scrollToCatalogGrid,
                onSelectCategory: _selectCategory,
                onSelectSkinType: _selectSkinTypeFilter,
              ),
            ),
          if (visible.isEmpty)
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 28),
                child: NovaEmptyView(
                  icon: Icons.search_off_rounded,
                  title: l10n.noMatchingProducts,
                  subtitle: l10n.noMatchingSubtitle,
                ),
              ),
            )
          else
            SliverPadding(
              key: _catalogGridKey,
              padding: EdgeInsets.fromLTRB(
                hPad,
                showDiscoveryMosaic ? 10 : 16,
                hPad,
                20,
              ),
              sliver: SliverGrid(
                delegate: SliverChildBuilderDelegate((context, i) {
                  final product = visible[i];
                  return NovaProductCard(
                    product: product,
                    heroPrefix: 'shop',
                    onTap: () => Navigator.of(context).push(
                      novaFadeSlideRoute(
                        ProductDetailScreen(
                          slug: product.slug,
                          initialProduct: product,
                          heroTag: 'shop-${product.id}',
                        ),
                      ),
                    ),
                  );
                }, childCount: visible.length),
                gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: cols,
                  crossAxisSpacing: 12,
                  mainAxisSpacing: 14,
                  mainAxisExtent: cardExtent,
                ),
              ),
            ),
          if (_loadingMore)
            const SliverToBoxAdapter(
              child: Padding(
                padding: EdgeInsets.fromLTRB(0, 4, 0, 28),
                child: Center(
                  child: SizedBox(
                    width: 22,
                    height: 22,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: NovaColors.greenPrimary,
                    ),
                  ),
                ),
              ),
            )
          else if (_page < _meta.lastPage)
            SliverToBoxAdapter(
              child: Padding(
                padding: EdgeInsets.fromLTRB(hPad, 0, hPad, 28),
                child: Center(
                  child: OutlinedButton(
                    onPressed: () => _fetchProducts(reset: false),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 28,
                        vertical: 10,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(NovaRadius.clinical),
                      ),
                    ),
                    child: Text(
                      l10n.seeMore,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ),
              ),
            )
          else
            const SliverToBoxAdapter(child: SizedBox(height: 16)),
        ],
      ),
    );
  }
}

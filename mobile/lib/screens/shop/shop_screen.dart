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
import '../product/product_detail_screen.dart';

const List<(String value, String label)> _sortOptions = [
  ('newest', 'Newest'),
  ('featured', 'Featured'),
  ('price_asc', 'Price: Low to High'),
  ('price_desc', 'Price: High to Low'),
  ('name_asc', 'Name: A to Z'),
  ('name_desc', 'Name: Z to A'),
];

const List<String> _skinTypeOptions = [
  'Dry',
  'Oily',
  'Combination',
  'Sensitive',
  'Normal',
  'Acne-Prone',
];

const double _maxPriceBound = 120.0;

class ShopScreen extends StatefulWidget {
  const ShopScreen({super.key});

  @override
  State<ShopScreen> createState() => _ShopScreenState();
}

class _ShopScreenState extends State<ShopScreen> {
  final TextEditingController _searchCtrl = TextEditingController();
  final ScrollController _scrollCtrl = ScrollController();
  Timer? _debounce;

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
      _lastSyncedCategory = _selectedCategory;
      _lastSyncedBrand = _selectedBrand;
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
        (_lastSyncedOrigin != null && state.apiOrigin != _lastSyncedOrigin)) {
      _lastSyncedCategory = state.shopCategoryFilter;
      _lastSyncedBrand = state.shopBrandFilter;
      _lastSyncedOrigin = state.apiOrigin;
      _selectedCategory = state.shopCategoryFilter;
      _selectedBrand = state.shopBrandFilter;
      _fetchProducts(reset: true);
    }
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _scrollCtrl.removeListener(_handleScroll);
    _scrollCtrl.dispose();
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

  String get _currentSortLabel => _sortOptions
      .firstWhere(
        (opt) => opt.$1 == _sort,
        orElse: () => _sortOptions.first,
      )
      .$2;

  List<Product> get _visibleProducts {
    if (!_inStockOnly) return _products;
    return _products
        .where((p) => p.variants.any((v) => v.inStock && v.isActive))
        .toList();
  }

  Future<void> _fetchProducts({bool reset = false, bool fromSearch = false}) async {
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
      final nextPage = reset ? 1 : _page + 1;
      final res = await state.repository.getProducts(
        search: _searchCtrl.text.trim().isEmpty ? null : _searchCtrl.text.trim(),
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
        _products = reset ? res.products : [..._products, ...res.products];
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
    setState(() {}); // refresh clear icon visibility immediately
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 340), () {
      _fetchProducts(reset: true, fromSearch: true);
    });
  }

  void _resetAllFilters() {
    NovaMotion.hapticSelection();
    _searchCtrl.clear();
    setState(() {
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
    context.read<AppState>().clearShopFilters();
    _fetchProducts(reset: true);
  }

  Future<void> _openFilterSheet(
    List<Category> categories,
    List<Brand> brands,
  ) async {
    NovaMotion.hapticSelection();
    String? tempCat = _selectedCategory;
    String? tempBrand = _selectedBrand;
    String? tempSkin = _selectedSkinType;
    double tempMin = _minPrice ?? 0;
    double tempMax = _maxPrice ?? _maxPriceBound;
    bool tempInStock = _inStockOnly;
    String tempSort = _sort;

    final applied = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setSheetState) {
            final l10n = NovaStrings.of(ctx);
            return DraggableScrollableSheet(
              initialChildSize: 0.78,
              minChildSize: 0.5,
              maxChildSize: 0.94,
              expand: false,
              builder: (_, scrollCtrl) => Column(
                children: [
                  NovaSheetHeader(
                    title: l10n.filters,
                    trailing: TextButton(
                      onPressed: () {
                        setSheetState(() {
                          tempCat = null;
                          tempBrand = null;
                          tempSkin = null;
                          tempMin = 0;
                          tempMax = _maxPriceBound;
                          tempInStock = false;
                          tempSort = 'newest';
                        });
                      },
                      child: const Text('Reset'),
                    ),
                    onClose: () => Navigator.of(ctx).pop(false),
                  ),
                  Expanded(
                    child: ListView(
                      controller: scrollCtrl,
                      padding: const EdgeInsets.fromLTRB(20, 18, 20, 24),
                      children: [
                        // Sort Order
                        const _FilterSectionTitle('Sort by'),
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: [
                            for (final (value, label) in _sortOptions)
                              ChoiceChip(
                                label: Text(label),
                                selected: tempSort == value,
                                onSelected: (_) =>
                                    setSheetState(() => tempSort = value),
                              ),
                          ],
                        ),
                        const SizedBox(height: 24),

                        // Category
                        if (categories.isNotEmpty) ...[
                          const _FilterSectionTitle('Collection'),
                          const SizedBox(height: 10),
                          Wrap(
                            spacing: 8,
                            runSpacing: 8,
                            children: [
                              ChoiceChip(
                                label: Text(l10n.all),
                                selected: tempCat == null,
                                onSelected: (_) =>
                                    setSheetState(() => tempCat = null),
                              ),
                              for (final cat in categories)
                                ChoiceChip(
                                  label: Text(cleanCatalogLabel(cat.name)),
                                  selected: tempCat == cat.slug,
                                  onSelected: (sel) => setSheetState(
                                    () => tempCat = sel ? cat.slug : null,
                                  ),
                                ),
                            ],
                          ),
                          const SizedBox(height: 24),
                        ],

                        // Brand
                        if (brands.isNotEmpty) ...[
                          const _FilterSectionTitle('Brand'),
                          const SizedBox(height: 10),
                          Wrap(
                            spacing: 8,
                            runSpacing: 8,
                            children: [
                              ChoiceChip(
                                label: Text(l10n.all),
                                selected: tempBrand == null,
                                onSelected: (_) =>
                                    setSheetState(() => tempBrand = null),
                              ),
                              for (final b in brands)
                                ChoiceChip(
                                  label: Text(cleanCatalogLabel(b.name)),
                                  selected: tempBrand == b.slug,
                                  onSelected: (sel) => setSheetState(
                                    () => tempBrand = sel ? b.slug : null,
                                  ),
                                ),
                            ],
                          ),
                          const SizedBox(height: 24),
                        ],

                        // Skin Type
                        const _FilterSectionTitle('Skin type'),
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: [
                            for (final st in _skinTypeOptions)
                              ChoiceChip(
                                label: Text(st),
                                selected: tempSkin == st,
                                onSelected: (sel) => setSheetState(
                                  () => tempSkin = sel ? st : null,
                                ),
                              ),
                          ],
                        ),
                        const SizedBox(height: 24),

                        // Price Range (USD)
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const _FilterSectionTitle('Price range (USD)'),
                            Text(
                              '\$${tempMin.round()} – ${tempMax >= _maxPriceBound ? '\$${_maxPriceBound.round()}+' : '\$${tempMax.round()}'}',
                              style: NovaTypography.price(
                                fontSize: 13,
                                color: NovaColors.greenPrimary,
                              ),
                            ),
                          ],
                        ),
                        RangeSlider(
                          values: RangeValues(tempMin, tempMax),
                          min: 0,
                          max: _maxPriceBound,
                          divisions: 24,
                          activeColor: NovaColors.greenPrimary,
                          inactiveColor: NovaColors.border,
                          onChanged: (rv) {
                            setSheetState(() {
                              tempMin = rv.start;
                              tempMax = rv.end;
                            });
                          },
                        ),
                        const SizedBox(height: 12),

                        // In-Stock Only Switch
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: NovaColors.bgSoft,
                            borderRadius: BorderRadius.circular(NovaRadius.input),
                            border: Border.all(color: NovaColors.border),
                          ),
                          child: SwitchListTile.adaptive(
                            contentPadding: EdgeInsets.zero,
                            activeTrackColor: NovaColors.greenPrimary,
                            title: Text(
                              l10n.inStockOnly,
                              style: const TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w600,
                                color: NovaColors.inkPrimary,
                              ),
                            ),
                            subtitle: const Text(
                              'Hide currently sold-out formulas',
                              style: TextStyle(
                                fontSize: 11.5,
                                color: NovaColors.inkSecondary,
                              ),
                            ),
                            value: tempInStock,
                            onChanged: (v) =>
                                setSheetState(() => tempInStock = v),
                          ),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.fromLTRB(20, 12, 20, 16),
                    decoration: const BoxDecoration(
                      color: NovaColors.bgMain,
                      border: Border(top: BorderSide(color: NovaColors.border)),
                    ),
                    child: SafeArea(
                      top: false,
                      child: SizedBox(
                        width: double.infinity,
                        child: ElevatedButton(
                          onPressed: () => Navigator.of(ctx).pop(true),
                          child: Text(l10n.apply),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );

    if (applied == true && mounted) {
      NovaMotion.hapticLight();
      setState(() {
        _selectedCategory = tempCat;
        _selectedBrand = tempBrand;
        _selectedSkinType = tempSkin;
        _minPrice = tempMin > 0 ? tempMin : null;
        _maxPrice = tempMax < _maxPriceBound ? tempMax : null;
        _inStockOnly = tempInStock;
        _sort = tempSort;
        _lastSyncedCategory = tempCat;
        _lastSyncedBrand = tempBrand;
      });
      _fetchProducts(reset: true);
    }
  }

  void _openQuickSortSheet() {
    NovaMotion.hapticSelection();
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) {
        return SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              NovaSheetHeader(
                title: 'Sort products',
                onClose: () => Navigator.of(ctx).pop(),
              ),
              for (final (value, label) in _sortOptions)
                ListTile(
                  contentPadding: const EdgeInsets.symmetric(horizontal: 20),
                  title: Text(
                    label,
                    style: TextStyle(
                      fontSize: 14,
                      fontWeight:
                          _sort == value ? FontWeight.w600 : FontWeight.w400,
                      color: _sort == value
                          ? NovaColors.greenPrimary
                          : NovaColors.inkPrimary,
                    ),
                  ),
                  trailing: _sort == value
                      ? const Icon(
                          Icons.check_rounded,
                          color: NovaColors.greenPrimary,
                          size: 20,
                        )
                      : null,
                  onTap: () {
                    Navigator.of(ctx).pop();
                    if (_sort != value) {
                      setState(() => _sort = value);
                      _fetchProducts(reset: true);
                    }
                  },
                ),
              const SizedBox(height: 8),
            ],
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final l10n = NovaStrings.of(context);
    final categories = state.homeData?.categories ?? const <Category>[];
    final brands = state.homeData?.featuredBrands ?? const <Brand>[];
    final visible = _visibleProducts;
    final displayTotal = _inStockOnly
        ? visible.length
        : (_meta.total > 0 ? _meta.total : visible.length);
    final filterCount = _advancedFilterCount;

    return Scaffold(
      backgroundColor: NovaColors.bgWarm,
      appBar: AppBar(
        backgroundColor: NovaColors.bgMain,
        title: Text(l10n.shopTitle),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                IconButton(
                  tooltip: l10n.filters,
                  icon: const Icon(Icons.tune_rounded, size: 22),
                  onPressed: () => _openFilterSheet(categories, brands),
                ),
                if (filterCount > 0)
                  Positioned(
                    right: 6,
                    top: 6,
                    child: Container(
                      width: 16,
                      height: 16,
                      decoration: const BoxDecoration(
                        color: NovaColors.greenPrimary,
                        shape: BoxShape.circle,
                      ),
                      alignment: Alignment.center,
                      child: Text(
                        '$filterCount',
                        style: const TextStyle(
                          fontSize: 9.5,
                          fontWeight: FontWeight.w700,
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
      body: LayoutBuilder(
        builder: (context, constraints) {
          final w = constraints.maxWidth;
          final hPad = NovaBreakpoints.horizontalPadding(w);
          final maxW = NovaBreakpoints.maxContentWidth(w);
          final contentW = (w < maxW ? w : maxW) - hPad * 2;
          final cols = NovaBreakpoints.productGridColumns(contentW);
          final textScale =
              MediaQuery.textScalerOf(context).scale(14) / 14.0;
          final cardExtent = NovaBreakpoints.productCardMainAxisExtent(
            contentW,
            columns: cols,
            spacing: 12,
            textScale: textScale,
          );

          return Column(
            children: [
              // Clean white sticky search & category header
              Container(
                color: NovaColors.bgMain,
                child: NovaMaxWidth(
                  maxWidth: maxW,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Padding(
                        padding: EdgeInsets.fromLTRB(hPad, 4, hPad, 12),
                        child: TextField(
                          controller: _searchCtrl,
                          onChanged: _onSearchChanged,
                          textInputAction: TextInputAction.search,
                          onSubmitted: (_) =>
                              _fetchProducts(reset: true, fromSearch: true),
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
                                        tooltip: 'Clear search',
                                        icon: const Icon(
                                          Icons.close_rounded,
                                          size: 18,
                                        ),
                                        onPressed: () {
                                          _searchCtrl.clear();
                                          _fetchProducts(reset: true);
                                        },
                                      )
                                    : null,
                          ),
                        ),
                      ),

                      // Dedicated Categories strip (cleanly separated from brand filters)
                      if (categories.isNotEmpty) ...[
                        SizedBox(
                          height: 36,
                          child: ListView(
                            scrollDirection: Axis.horizontal,
                            padding: EdgeInsets.symmetric(horizontal: hPad),
                            children: [
                              _CategoryPill(
                                label: l10n.all,
                                selected: _selectedCategory == null,
                                onTap: () {
                                  if (_selectedCategory == null) return;
                                  NovaMotion.hapticSelection();
                                  setState(() {
                                    _selectedCategory = null;
                                    _lastSyncedCategory = null;
                                  });
                                  _fetchProducts(reset: true);
                                },
                              ),
                              for (final cat in categories)
                                _CategoryPill(
                                  label: cleanCatalogLabel(cat.name),
                                  selected: _selectedCategory == cat.slug,
                                  onTap: () {
                                    NovaMotion.hapticSelection();
                                    final next = _selectedCategory == cat.slug
                                        ? null
                                        : cat.slug;
                                    setState(() {
                                      _selectedCategory = next;
                                      _lastSyncedCategory = next;
                                    });
                                    _fetchProducts(reset: true);
                                  },
                                ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 10),
                      ],

                      // Result count + Sort pill + Active filters bar
                      Padding(
                        padding: EdgeInsets.fromLTRB(hPad, 2, hPad, 10),
                        child: Row(
                          children: [
                            Expanded(
                              child: Text(
                                _loading
                                    ? 'Loading catalog...'
                                    : l10n.productsCountLabel(displayTotal),
                                style: NovaTypography.bodySmall(
                                  color: NovaColors.inkSecondary,
                                  fontWeight: FontWeight.w500,
                                ).copyWith(fontFeatures: NovaTypography.tabular),
                              ),
                            ),
                            InkWell(
                              borderRadius: BorderRadius.circular(NovaRadius.pill),
                              onTap: _openQuickSortSheet,
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 11,
                                  vertical: 5,
                                ),
                                decoration: BoxDecoration(
                                  color: NovaColors.bgSoft,
                                  borderRadius:
                                      BorderRadius.circular(NovaRadius.pill),
                                  border: Border.all(color: NovaColors.border),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    const Icon(
                                      Icons.swap_vert_rounded,
                                      size: 14,
                                      color: NovaColors.inkSecondary,
                                    ),
                                    const SizedBox(width: 4),
                                    Text(
                                      _currentSortLabel,
                                      style: const TextStyle(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w600,
                                        color: NovaColors.inkPrimary,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),

                      // Active advanced filter tags (only rendered when applied)
                      if (_advancedFilterCount > 0)
                        Padding(
                          padding: EdgeInsets.fromLTRB(hPad, 0, hPad, 10),
                          child: Wrap(
                            spacing: 6,
                            runSpacing: 6,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              if (_selectedBrand != null)
                                _ActiveFilterTag(
                                  label: cleanCatalogLabel(
                                    brands
                                            .where((b) => b.slug == _selectedBrand)
                                            .firstOrNull
                                            ?.name ??
                                        _selectedBrand!,
                                  ),
                                  onRemove: () {
                                    setState(() {
                                      _selectedBrand = null;
                                      _lastSyncedBrand = null;
                                    });
                                    _fetchProducts(reset: true);
                                  },
                                ),
                              if (_selectedSkinType != null)
                                _ActiveFilterTag(
                                  label: _selectedSkinType!,
                                  onRemove: () {
                                    setState(() => _selectedSkinType = null);
                                    _fetchProducts(reset: true);
                                  },
                                ),
                              if (_minPrice != null || _maxPrice != null)
                                _ActiveFilterTag(
                                  label:
                                      '\$${(_minPrice ?? 0).round()}–\$${(_maxPrice ?? _maxPriceBound).round()}',
                                  onRemove: () {
                                    setState(() {
                                      _minPrice = null;
                                      _maxPrice = null;
                                    });
                                    _fetchProducts(reset: true);
                                  },
                                ),
                              if (_inStockOnly)
                                _ActiveFilterTag(
                                  label: l10n.inStockOnly,
                                  onRemove: () =>
                                      setState(() => _inStockOnly = false),
                                ),
                              TextButton(
                                onPressed: _resetAllFilters,
                                style: TextButton.styleFrom(
                                  minimumSize: const Size(0, 28),
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 6,
                                  ),
                                  tapTargetSize:
                                      MaterialTapTargetSize.shrinkWrap,
                                ),
                                child: Text(
                                  l10n.clearAll,
                                  style: const TextStyle(fontSize: 11.5),
                                ),
                              ),
                            ],
                          ),
                        ),
                    ],
                  ),
                ),
              ),
              const Divider(height: 1),

              // Product Results Grid with infinite scroll & shimmer skeleton
              Expanded(
                child: RefreshIndicator(
                  color: NovaColors.greenPrimary,
                  onRefresh: () => _fetchProducts(reset: true),
                  child: _buildResults(
                    l10n: l10n,
                    visible: visible,
                    cols: cols,
                    hPad: hPad,
                    maxW: maxW,
                    cardExtent: cardExtent,
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _buildResults({
    required NovaStrings l10n,
    required List<Product> visible,
    required int cols,
    required double hPad,
    required double maxW,
    required double cardExtent,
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

    if (visible.isEmpty) {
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
          SliverPadding(
            padding: EdgeInsets.fromLTRB(hPad, 16, hPad, 20),
            sliver: SliverGrid(
              delegate: SliverChildBuilderDelegate(
                (context, i) {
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
                },
                childCount: visible.length,
              ),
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
                    child: const Text('Load more formulas'),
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

class _FilterSectionTitle extends StatelessWidget {
  const _FilterSectionTitle(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Text(
      text,
      style: const TextStyle(
        fontSize: 13.5,
        fontWeight: FontWeight.w700,
        color: NovaColors.inkPrimary,
      ),
    );
  }
}

class _CategoryPill extends StatelessWidget {
  const _CategoryPill({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: Material(
        color: selected ? NovaColors.greenPrimary : NovaColors.bgSoft,
        shape: StadiumBorder(
          side: BorderSide(
            color: selected ? NovaColors.greenPrimary : NovaColors.border,
          ),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
            child: Center(
              child: Text(
                label,
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
                  color: selected ? Colors.white : NovaColors.inkPrimary,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _ActiveFilterTag extends StatelessWidget {
  const _ActiveFilterTag({required this.label, required this.onRemove});

  final String label;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(10, 4, 6, 4),
      decoration: BoxDecoration(
        color: NovaColors.greenSoft,
        borderRadius: BorderRadius.circular(NovaRadius.pill),
        border: Border.all(
          color: NovaColors.greenPrimary.withValues(alpha: 0.2),
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            label,
            style: const TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w600,
              color: NovaColors.greenPrimary,
            ),
          ),
          const SizedBox(width: 4),
          InkWell(
            borderRadius: BorderRadius.circular(99),
            onTap: onRemove,
            child: const Icon(
              Icons.close_rounded,
              size: 14,
              color: NovaColors.greenPrimary,
            ),
          ),
        ],
      ),
    );
  }
}

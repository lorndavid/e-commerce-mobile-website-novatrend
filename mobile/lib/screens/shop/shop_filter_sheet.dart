part of 'shop_screen.dart';

const List<String> _skinTypeOptions = [
  'Dry',
  'Oily',
  'Combination',
  'Sensitive',
  'Normal',
  'Acne-Prone',
];

const double _maxPriceBound = 120.0;

List<(String value, String label)> _shopSortOptions(NovaStrings l10n) => [
  ('newest', l10n.sortNewest),
  ('featured', l10n.sortFeatured),
  ('price_asc', l10n.sortPriceAsc),
  ('price_desc', l10n.sortPriceDesc),
  ('name_asc', l10n.isKhmer ? 'ឈ្មោះ៖ A → Z' : 'Name: A to Z'),
  ('name_desc', l10n.isKhmer ? 'ឈ្មោះ៖ Z → A' : 'Name: Z to A'),
];

String _shopSortLabel(String sort, NovaStrings l10n) {
  final options = _shopSortOptions(l10n);
  return options
      .firstWhere((opt) => opt.$1 == sort, orElse: () => options.first)
      .$2;
}

String _formatPriceRangeLabel(double min, double max) {
  final minLabel = '\$${min.round()}';
  final maxLabel = max >= _maxPriceBound
      ? '\$${_maxPriceBound.round()}+'
      : '\$${max.round()}';
  return '$minLabel – $maxLabel';
}

class _ShopFilterSelection {
  const _ShopFilterSelection({
    required this.category,
    required this.brand,
    required this.skinType,
    required this.minPrice,
    required this.maxPrice,
    required this.inStockOnly,
    required this.sort,
  });

  final String? category;
  final String? brand;
  final String? skinType;
  final double? minPrice;
  final double? maxPrice;
  final bool inStockOnly;
  final String sort;
}

Future<_ShopFilterSelection?> _showShopFilterSheet({
  required BuildContext context,
  required List<Category> categories,
  required List<Brand> brands,
  required _ShopFilterSelection initial,
}) {
  return showModalBottomSheet<_ShopFilterSelection>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (_) => _ShopFilterSheet(
      categories: categories,
      brands: brands,
      initial: initial,
    ),
  );
}

Future<String?> _showShopQuickSortSheet({
  required BuildContext context,
  required String currentSort,
}) {
  return showModalBottomSheet<String>(
    context: context,
    builder: (_) => _ShopQuickSortSheet(currentSort: currentSort),
  );
}

class _ShopFilterSheet extends StatefulWidget {
  const _ShopFilterSheet({
    required this.categories,
    required this.brands,
    required this.initial,
  });

  final List<Category> categories;
  final List<Brand> brands;
  final _ShopFilterSelection initial;

  @override
  State<_ShopFilterSheet> createState() => _ShopFilterSheetState();
}

class _ShopFilterSheetState extends State<_ShopFilterSheet> {
  late String? _category;
  late String? _brand;
  late String? _skinType;
  late double _minPrice;
  late double _maxPrice;
  late bool _inStockOnly;
  late String _sort;

  @override
  void initState() {
    super.initState();
    _category = widget.initial.category;
    _brand = widget.initial.brand;
    _skinType = widget.initial.skinType;
    _minPrice = (widget.initial.minPrice ?? 0.0)
        .clamp(0.0, _maxPriceBound)
        .toDouble();
    _maxPrice = (widget.initial.maxPrice ?? _maxPriceBound)
        .clamp(_minPrice, _maxPriceBound)
        .toDouble();
    _inStockOnly = widget.initial.inStockOnly;
    _sort = widget.initial.sort;
  }

  void _resetDraft() {
    setState(() {
      _category = null;
      _brand = null;
      _skinType = null;
      _minPrice = 0;
      _maxPrice = _maxPriceBound;
      _inStockOnly = false;
      _sort = 'newest';
    });
  }

  void _apply() {
    Navigator.of(context).pop(
      _ShopFilterSelection(
        category: _category,
        brand: _brand,
        skinType: _skinType,
        minPrice: _minPrice > 0 ? _minPrice : null,
        maxPrice: _maxPrice < _maxPriceBound ? _maxPrice : null,
        inStockOnly: _inStockOnly,
        sort: _sort,
      ),
    );
  }

  Widget _buildChoiceChip({
    required String label,
    required bool selected,
    required ValueChanged<bool> onSelected,
  }) {
    return ChoiceChip(
      label: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis),
      selected: selected,
      onSelected: onSelected,
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final sortOptions = _shopSortOptions(l10n);

    return DraggableScrollableSheet(
      initialChildSize: 0.78,
      minChildSize: 0.5,
      maxChildSize: 0.94,
      expand: false,
      builder: (_, scrollCtrl) => Column(
        children: [
          NovaSheetHeader(
            title: l10n.refineSelection,
            onClose: () => Navigator.of(context).pop(),
          ),
          Expanded(
            child: ListView(
              controller: scrollCtrl,
              padding: const EdgeInsets.fromLTRB(20, 18, 20, 24),
              children: [
                _FilterSectionTitle(l10n.sortBy),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (final (value, label) in sortOptions)
                      _buildChoiceChip(
                        label: label,
                        selected: _sort == value,
                        onSelected: (_) => setState(() => _sort = value),
                      ),
                  ],
                ),
                const SizedBox(height: 24),
                if (widget.categories.isNotEmpty) ...[
                  _FilterSectionTitle(l10n.categoryLabel),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      _buildChoiceChip(
                        label: l10n.all,
                        selected: _category == null,
                        onSelected: (_) => setState(() => _category = null),
                      ),
                      for (final cat in widget.categories)
                        _buildChoiceChip(
                          label: cleanCatalogLabel(cat.name),
                          selected: _category == cat.slug,
                          onSelected: (sel) =>
                              setState(() => _category = sel ? cat.slug : null),
                        ),
                    ],
                  ),
                  const SizedBox(height: 24),
                ],
                if (widget.brands.isNotEmpty) ...[
                  _FilterSectionTitle(l10n.brandLabel),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      _buildChoiceChip(
                        label: l10n.all,
                        selected: _brand == null,
                        onSelected: (_) => setState(() => _brand = null),
                      ),
                      for (final brand in widget.brands)
                        _buildChoiceChip(
                          label: cleanCatalogLabel(brand.name),
                          selected: _brand == brand.slug,
                          onSelected: (sel) =>
                              setState(() => _brand = sel ? brand.slug : null),
                        ),
                    ],
                  ),
                  const SizedBox(height: 24),
                ],
                _FilterSectionTitle(l10n.skinTypeLabel),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (final skinType in _skinTypeOptions)
                      _buildChoiceChip(
                        label: skinType,
                        selected: _skinType == skinType,
                        onSelected: (sel) =>
                            setState(() => _skinType = sel ? skinType : null),
                      ),
                  ],
                ),
                const SizedBox(height: 24),
                Row(
                  children: [
                    Expanded(child: _FilterSectionTitle(l10n.priceRangeLabel)),
                    const SizedBox(width: 12),
                    Text(
                      _formatPriceRangeLabel(_minPrice, _maxPrice),
                      style: NovaTypography.price(
                        fontSize: 13,
                        color: NovaColors.greenPrimary,
                      ),
                    ),
                  ],
                ),
                RangeSlider(
                  values: RangeValues(_minPrice, _maxPrice),
                  min: 0,
                  max: _maxPriceBound,
                  divisions: 24,
                  activeColor: NovaColors.greenPrimary,
                  inactiveColor: NovaColors.border,
                  onChanged: (rv) {
                    setState(() {
                      _minPrice = rv.start;
                      _maxPrice = rv.end;
                    });
                  },
                ),
                const SizedBox(height: 12),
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
                    subtitle: Text(
                      l10n.inStockOnlySubtitle,
                      style: const TextStyle(
                        fontSize: 11.5,
                        color: NovaColors.inkSecondary,
                      ),
                    ),
                    value: _inStockOnly,
                    onChanged: (value) => setState(() => _inStockOnly = value),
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
              child: Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: _resetDraft,
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(0, 48),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 12,
                        ),
                      ),
                      child: Text(
                        l10n.resetFilters,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: ElevatedButton(
                      onPressed: _apply,
                      style: ElevatedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 12,
                        ),
                      ),
                      child: Text(
                        l10n.apply,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ShopQuickSortSheet extends StatelessWidget {
  const _ShopQuickSortSheet({required this.currentSort});

  final String currentSort;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final sortOptions = _shopSortOptions(l10n);

    return SafeArea(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          NovaSheetHeader(
            title: l10n.sortBy,
            onClose: () => Navigator.of(context).pop(),
          ),
          for (final (value, label) in sortOptions)
            ListTile(
              contentPadding: const EdgeInsets.symmetric(horizontal: 20),
              title: Text(
                label,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 14,
                  fontWeight: currentSort == value
                      ? FontWeight.w600
                      : FontWeight.w400,
                  color: currentSort == value
                      ? NovaColors.greenPrimary
                      : NovaColors.inkPrimary,
                ),
              ),
              trailing: currentSort == value
                  ? const Icon(
                      Icons.check_rounded,
                      color: NovaColors.greenPrimary,
                      size: 20,
                    )
                  : null,
              onTap: () => Navigator.of(context).pop(value),
            ),
          const SizedBox(height: 8),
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
      maxLines: 2,
      overflow: TextOverflow.ellipsis,
      style: const TextStyle(
        fontSize: 13.5,
        fontWeight: FontWeight.w700,
        color: NovaColors.inkPrimary,
      ),
    );
  }
}

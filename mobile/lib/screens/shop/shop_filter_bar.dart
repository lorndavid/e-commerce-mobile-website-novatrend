part of 'shop_screen.dart';

String _resolveBrandName(List<Brand> brands, String slug) {
  for (final brand in brands) {
    if (brand.slug == slug) {
      return cleanCatalogLabel(brand.name);
    }
  }
  return cleanCatalogLabel(slug);
}

class _ShopCategoryStrip extends StatelessWidget {
  const _ShopCategoryStrip({
    required this.categories,
    required this.selectedCategory,
    required this.horizontalPadding,
    required this.textScale,
    required this.onSelect,
  });

  final List<Category> categories;
  final String? selectedCategory;
  final double horizontalPadding;
  final double textScale;
  final ValueChanged<String?> onSelect;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final stripHeight = 40.0 * textScale.clamp(1.0, 1.35);

    return Container(
      height: stripHeight,
      decoration: const BoxDecoration(
        border: Border(bottom: BorderSide(color: NovaColors.border)),
      ),
      child: ListView(
        scrollDirection: Axis.horizontal,
        padding: EdgeInsets.symmetric(horizontal: horizontalPadding),
        children: [
          _CategoryPill(
            label: l10n.all,
            selected: selectedCategory == null,
            onTap: () {
              if (selectedCategory == null) return;
              onSelect(null);
            },
          ),
          for (final cat in categories)
            _CategoryPill(
              label: cleanCatalogLabel(cat.name),
              selected: selectedCategory == cat.slug,
              onTap: () =>
                  onSelect(selectedCategory == cat.slug ? null : cat.slug),
            ),
        ],
      ),
    );
  }
}

class _ShopResultsToolbar extends StatelessWidget {
  const _ShopResultsToolbar({
    required this.loading,
    required this.displayTotal,
    required this.sort,
    required this.inStockOnly,
    required this.horizontalPadding,
    required this.maxSortWidth,
    required this.onToggleInStock,
    required this.onOpenSort,
  });

  final bool loading;
  final int displayTotal;
  final String sort;
  final bool inStockOnly;
  final double horizontalPadding;
  final double maxSortWidth;
  final VoidCallback onToggleInStock;
  final VoidCallback onOpenSort;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);

    return Padding(
      padding: EdgeInsets.fromLTRB(horizontalPadding, 2, horizontalPadding, 10),
      child: Row(
        children: [
          Expanded(
            child: Text(
              loading
                  ? (l10n.isKhmer
                        ? 'កំពុងផ្ទុកផលិតផល...'
                        : 'Loading catalog...')
                  : l10n.productsCountLabel(displayTotal),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: NovaTypography.bodySmall(
                color: NovaColors.inkSecondary,
                fontWeight: FontWeight.w500,
                isKhmer: l10n.isKhmer,
              ).copyWith(fontFeatures: NovaTypography.tabular),
            ),
          ),
          const SizedBox(width: 8),
          InkWell(
            borderRadius: BorderRadius.circular(NovaRadius.clinical),
            onTap: onToggleInStock,
            child: AnimatedContainer(
              duration: NovaMotion.duration(context, NovaMotion.fast),
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                color: inStockOnly ? NovaColors.greenSoft : NovaColors.bgSoft,
                borderRadius: BorderRadius.circular(NovaRadius.clinical),
                border: Border.all(
                  color: inStockOnly
                      ? NovaColors.greenPrimary.withValues(alpha: 0.35)
                      : NovaColors.border,
                ),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    inStockOnly
                        ? Icons.check_circle_rounded
                        : Icons.inventory_2_outlined,
                    size: 13,
                    color: inStockOnly
                        ? NovaColors.greenPrimary
                        : NovaColors.inkSecondary,
                  ),
                  const SizedBox(width: 4),
                  Text(
                    l10n.inStock,
                    style: TextStyle(
                      fontFamily: l10n.isKhmer
                          ? NovaTypography.khmerFamily
                          : NovaTypography.sansFamily,
                      fontFamilyFallback: NovaTypography.khmerFallback,
                      fontSize: 11.2,
                      fontWeight: FontWeight.w600,
                      color: inStockOnly
                          ? NovaColors.greenPrimary
                          : NovaColors.inkSecondary,
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(width: 6),
          ConstrainedBox(
            constraints: BoxConstraints(maxWidth: maxSortWidth),
            child: InkWell(
              borderRadius: BorderRadius.circular(NovaRadius.clinical),
              onTap: onOpenSort,
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 11,
                  vertical: 5,
                ),
                decoration: BoxDecoration(
                  color: NovaColors.bgSoft,
                  borderRadius: BorderRadius.circular(NovaRadius.clinical),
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
                    Flexible(
                      child: Text(
                        _shopSortLabel(sort, l10n),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                          color: NovaColors.inkPrimary,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ShopActiveFiltersBar extends StatelessWidget {
  const _ShopActiveFiltersBar({
    required this.brands,
    required this.selectedBrand,
    required this.selectedSkinType,
    required this.minPrice,
    required this.maxPrice,
    required this.inStockOnly,
    required this.horizontalPadding,
    required this.onRemoveBrand,
    required this.onRemoveSkinType,
    required this.onRemovePrice,
    required this.onRemoveInStock,
    required this.onClearAll,
  });

  final List<Brand> brands;
  final String? selectedBrand;
  final String? selectedSkinType;
  final double? minPrice;
  final double? maxPrice;
  final bool inStockOnly;
  final double horizontalPadding;
  final VoidCallback onRemoveBrand;
  final VoidCallback onRemoveSkinType;
  final VoidCallback onRemovePrice;
  final VoidCallback onRemoveInStock;
  final VoidCallback onClearAll;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);

    return Padding(
      padding: EdgeInsets.fromLTRB(horizontalPadding, 0, horizontalPadding, 10),
      child: Wrap(
        spacing: 6,
        runSpacing: 6,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          if (selectedBrand != null)
            _ActiveFilterTag(
              label: _resolveBrandName(brands, selectedBrand!),
              onRemove: onRemoveBrand,
            ),
          if (selectedSkinType != null)
            _ActiveFilterTag(
              label: selectedSkinType!,
              onRemove: onRemoveSkinType,
            ),
          if (minPrice != null || maxPrice != null)
            _ActiveFilterTag(
              label: _formatPriceRangeLabel(
                minPrice ?? 0.0,
                maxPrice ?? _maxPriceBound,
              ),
              onRemove: onRemovePrice,
            ),
          if (inStockOnly)
            _ActiveFilterTag(
              label: l10n.inStockOnly,
              onRemove: onRemoveInStock,
            ),
          TextButton(
            onPressed: onClearAll,
            style: TextButton.styleFrom(
              minimumSize: const Size(0, 28),
              padding: const EdgeInsets.symmetric(horizontal: 6),
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            ),
            child: Text(
              l10n.clearAll,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 11.5),
            ),
          ),
        ],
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
    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: AnimatedContainer(
        duration: NovaMotion.duration(context, NovaMotion.fast),
        margin: const EdgeInsets.only(right: 20),
        padding: const EdgeInsets.symmetric(horizontal: 2),
        decoration: BoxDecoration(
          border: Border(
            bottom: BorderSide(
              color: selected ? NovaColors.greenPrimary : Colors.transparent,
              width: 2,
            ),
          ),
        ),
        child: Center(
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 13,
              fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
              color: selected ? NovaColors.greenPrimary : NovaColors.inkMuted,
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
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 11.5,
                fontWeight: FontWeight.w600,
                color: NovaColors.greenPrimary,
              ),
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

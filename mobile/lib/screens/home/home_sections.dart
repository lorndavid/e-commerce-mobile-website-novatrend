import 'package:flutter/material.dart';
import '../../core/animations/app_motion.dart';
import '../../core/config/api_config.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/responsive/responsive_layout.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/catalog_models.dart';
import '../../widgets/nova_widgets.dart';

/// Top circular visual quick-category & skin-care story rail (inspired by clinical D2C beauty).
class HomeStoryCategoryStrip extends StatelessWidget {
  const HomeStoryCategoryStrip({
    super.key,
    required this.categories,
    required this.horizontalPadding,
    required this.apiOrigin,
    required this.onSelectCategory,
    required this.onSelectSkinType,
    required this.onSelectAll,
  });

  final List<Category> categories;
  final double horizontalPadding;
  final String apiOrigin;
  final ValueChanged<String> onSelectCategory;
  final ValueChanged<String> onSelectSkinType;
  final VoidCallback onSelectAll;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final entries = <({
      String label,
      String imageUrl,
      IconData icon,
      VoidCallback onTap,
    })>[
      (
        label: l10n.all,
        imageUrl: 'assets/images/hero-novatrend-skin.jpg',
        icon: Icons.auto_awesome_outlined,
        onTap: onSelectAll,
      ),
      for (final cat in categories)
        (
          label: cleanCatalogLabel(cat.name),
          imageUrl: resolveCategoryImageUrl(
            cat.slug,
            backendUrl: cat.image,
            activeOrigin: apiOrigin,
          ),
          icon: Icons.spa_outlined,
          onTap: () => onSelectCategory(cat.slug),
        ),
      (
        label: l10n.isKhmer ? 'ប្រឆាំងមុន' : 'Acne Care',
        imageUrl: resolveCategoryImageUrl('skincare', activeOrigin: apiOrigin),
        icon: Icons.shield_outlined,
        onTap: () => onSelectSkinType('Acne-Prone'),
      ),
      (
        label: l10n.isKhmer ? 'ស្បែកងាយប្រតិកម្ម' : 'Sensitive',
        imageUrl: resolveCategoryImageUrl('skincare', activeOrigin: apiOrigin),
        icon: Icons.favorite_border_rounded,
        onTap: () => onSelectSkinType('Sensitive'),
      ),
      (
        label: l10n.isKhmer ? 'សំណើម' : 'Hydration',
        imageUrl: resolveCategoryImageUrl('skincare', activeOrigin: apiOrigin),
        icon: Icons.water_drop_outlined,
        onTap: () => onSelectSkinType('Dry'),
      ),
    ];

    return Container(
      color: NovaColors.bgMain,
      padding: const EdgeInsets.symmetric(vertical: 12),
      child: SizedBox(
        height: l10n.isKhmer ? 92 : 86,
        child: ListView.separated(
          padding: EdgeInsets.symmetric(horizontal: horizontalPadding),
          scrollDirection: Axis.horizontal,
          itemCount: entries.length,
          separatorBuilder: (_, _) => const SizedBox(width: 14),
          itemBuilder: (_, i) {
            final item = entries[i];
            final isLocalAsset = item.imageUrl.startsWith('assets/');
            return GestureDetector(
              onTap: item.onTap,
              child: SizedBox(
                width: 66,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 60,
                      height: 60,
                      padding: const EdgeInsets.all(2),
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: i == 0
                              ? NovaColors.greenPrimary
                              : NovaColors.borderStrong,
                          width: i == 0 ? 1.5 : 1,
                        ),
                      ),
                      child: Container(
                        decoration: const BoxDecoration(
                          shape: BoxShape.circle,
                          color: NovaColors.greenSoft,
                        ),
                        clipBehavior: Clip.antiAlias,
                        child: isLocalAsset
                            ? Image.asset(
                                item.imageUrl,
                                fit: BoxFit.cover,
                                alignment: const Alignment(0.3, -0.7),
                                errorBuilder: (_, _, _) => Icon(
                                  item.icon,
                                  size: 22,
                                  color: NovaColors.greenPrimary,
                                ),
                              )
                            : NovaNetworkImage(
                                url: item.imageUrl,
                                fit: BoxFit.cover,
                                compactFallback: true,
                                backgroundColor: NovaColors.greenSoft,
                                semanticLabel: item.label,
                              ),
                      ),
                    ),
                    const SizedBox(height: 5),
                    Text(
                      item.label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.center,
                      style: NovaTypography.caption(
                        color: i == 0
                            ? NovaColors.greenPrimary
                            : NovaColors.inkPrimary,
                        fontWeight: i == 0 ? FontWeight.w700 : FontWeight.w500,
                        isKhmer: l10n.isKhmer,
                      ).copyWith(fontSize: 11),
                    ),
                  ],
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}

/// Centered rectangular outlined CTA matching clinical skincare carousels ("Explore all").
class HomeExploreButton extends StatelessWidget {
  const HomeExploreButton({
    super.key,
    required this.label,
    required this.onTap,
  });

  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    return Center(
      child: OutlinedButton(
        onPressed: onTap,
        style: OutlinedButton.styleFrom(
          foregroundColor: NovaColors.inkPrimary,
          backgroundColor: NovaColors.bgMain,
          side: const BorderSide(color: NovaColors.borderStrong, width: 1.15),
          minimumSize: const Size(140, 42),
          padding: const EdgeInsets.symmetric(horizontal: 26, vertical: 10),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(NovaRadius.clinical),
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontFamily: l10n.isKhmer
                ? NovaTypography.khmerFamily
                : NovaTypography.sansFamily,
            fontFamilyFallback: NovaTypography.khmerFallback,
            fontSize: 13,
            fontWeight: FontWeight.w700,
            color: NovaColors.inkPrimary,
            letterSpacing: l10n.isKhmer ? 0 : 0.15,
          ),
        ),
      ),
    );
  }
}

class HomePromiseBar extends StatelessWidget {
  const HomePromiseBar({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final items = [
      (Icons.verified_outlined, l10n.promiseAuthentic),
      (Icons.spa_outlined, l10n.promiseOrigin),
      (Icons.qr_code_2_rounded, l10n.promiseKhqr),
    ];
    return Container(
      width: double.infinity,
      decoration: const BoxDecoration(
        color: NovaColors.bgMain,
        border: Border(bottom: BorderSide(color: NovaColors.border)),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      child: Center(
        child: SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (var i = 0; i < items.length; i++) ...[
                if (i > 0) const SizedBox(width: 8),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(
                    color: NovaColors.greenSoft,
                    borderRadius: BorderRadius.circular(NovaRadius.pill),
                    border: Border.all(
                      color: NovaColors.greenPrimary.withValues(alpha: 0.1),
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(items[i].$1, size: 13, color: NovaColors.greenPrimary),
                      const SizedBox(width: 5),
                      Text(
                        items[i].$2,
                        style: NovaTypography.caption(
                          color: NovaColors.greenDark,
                          fontWeight: FontWeight.w600,
                          isKhmer: l10n.isKhmer,
                        ).copyWith(fontSize: 10.8),
                      ),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class HomeSkinTypesSection extends StatelessWidget {
  const HomeSkinTypesSection({
    super.key,
    required this.horizontalPadding,
    required this.onSelectSkinType,
    this.apiOrigin = '',
  });

  final double horizontalPadding;
  final ValueChanged<String> onSelectSkinType;
  final String apiOrigin;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final options = [
      (
        value: 'Oily',
        label: l10n.isKhmer ? 'ស្បែកខ្លាញ់' : 'Oily Skin',
        tint: const Color(0xFF174534),
        icon: Icons.blur_on_rounded,
        slug: 'skincare',
      ),
      (
        value: 'Dry',
        label: l10n.isKhmer ? 'ស្បែកស្ងួត' : 'Dry Skin',
        tint: const Color(0xFF1C4F3D),
        icon: Icons.water_drop_outlined,
        slug: 'skincare',
      ),
      (
        value: 'Sensitive',
        label: l10n.isKhmer ? 'ស្បែកងាយប្រតិកម្ម' : 'Sensitive Skin',
        tint: const Color(0xFF12382A),
        icon: Icons.spa_outlined,
        slug: 'makeup-cosmetics',
      ),
      (
        value: 'Acne-Prone',
        label: l10n.isKhmer ? 'ស្បែកងាយកើតមុន' : 'Acne Care',
        tint: const Color(0xFF215A45),
        icon: Icons.shield_outlined,
        slug: 'skincare',
      ),
      (
        value: 'Combination',
        label: l10n.isKhmer ? 'ស្បែកចម្រុះ' : 'Combination',
        tint: const Color(0xFF1A4F3C),
        icon: Icons.grain_rounded,
        slug: 'moisturizers',
      ),
      (
        value: 'Normal',
        label: l10n.isKhmer ? 'ស្បែកធម្មតា' : 'Daily Balance',
        tint: const Color(0xFF154232),
        icon: Icons.auto_awesome_outlined,
        slug: 'serums-essences',
      ),
    ];

    return Padding(
      padding: EdgeInsets.symmetric(horizontal: horizontalPadding),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final cols = constraints.maxWidth >= 600 ? 3 : 2;
          return GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: options.length,
            gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: cols,
              crossAxisSpacing: 10,
              mainAxisSpacing: 10,
              mainAxisExtent: 88,
            ),
            itemBuilder: (_, i) {
              final item = options[i];
              final imgUrl = resolveCategoryImageUrl(
                item.slug,
                activeOrigin: apiOrigin,
              );
              return NovaTapScale(
                onTap: () => onSelectSkinType(item.value),
                scale: 0.98,
                child: Semantics(
                  button: true,
                  label: item.label,
                  child: Container(
                    decoration: BoxDecoration(
                      color: item.tint,
                      borderRadius: BorderRadius.circular(NovaRadius.clinical),
                      border: Border.all(color: NovaColors.border),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        if (imgUrl.isNotEmpty)
                          Opacity(
                            opacity: 0.42,
                            child: NovaNetworkImage(
                              url: imgUrl,
                              fit: BoxFit.cover,
                              compactFallback: true,
                              backgroundColor: item.tint,
                              semanticLabel: item.label,
                            ),
                          ),
                        DecoratedBox(
                          decoration: BoxDecoration(
                            gradient: LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              colors: [
                                item.tint.withValues(alpha: 0.36),
                                const Color(0xFF0A241A)
                                    .withValues(alpha: 0.74),
                              ],
                            ),
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 10),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(
                                item.icon,
                                size: 15.5,
                                color: const Color(0xFFCDE3D5),
                              ),
                              const SizedBox(height: 5),
                              Text(
                                item.label,
                                maxLines: 2,
                                textAlign: TextAlign.center,
                                overflow: TextOverflow.ellipsis,
                                style: NovaTypography.bodyMedium(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w700,
                                  isKhmer: l10n.isKhmer,
                                ).copyWith(fontSize: 13, height: 1.2),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            },
          );
        },
      ),
    );
  }
}

typedef _TabbedProductSlice = ({
  String label,
  List<Product> products,
  VoidCallback onExplore,
});

/// Shared Minimalist underline-tabbed product shelf + centered rectangular CTA.
class _MinimalistTabbedProductShelf extends StatefulWidget {
  const _MinimalistTabbedProductShelf({
    required this.tabs,
    required this.horizontalPadding,
    required this.cardWidth,
    required this.carouselHeight,
    required this.heroPrefix,
    required this.ctaLabel,
    required this.onOpenProduct,
  });

  final List<_TabbedProductSlice> tabs;
  final double horizontalPadding;
  final double cardWidth;
  final double carouselHeight;
  final String heroPrefix;
  final String ctaLabel;
  final ValueChanged<Product> onOpenProduct;

  @override
  State<_MinimalistTabbedProductShelf> createState() =>
      _MinimalistTabbedProductShelfState();
}

class _MinimalistTabbedProductShelfState
    extends State<_MinimalistTabbedProductShelf> {
  int _selectedIdx = 0;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final safeIdx = _selectedIdx.clamp(0, widget.tabs.length - 1);
    final activeTab = widget.tabs[safeIdx];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: EdgeInsets.symmetric(horizontal: widget.horizontalPadding),
          child: Container(
            decoration: const BoxDecoration(
              border: Border(bottom: BorderSide(color: NovaColors.border)),
            ),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (var i = 0; i < widget.tabs.length; i++)
                    GestureDetector(
                      onTap: () {
                        if (safeIdx == i) return;
                        NovaMotion.hapticSelection();
                        setState(() => _selectedIdx = i);
                      },
                      behavior: HitTestBehavior.opaque,
                      child: AnimatedContainer(
                        duration: NovaMotion.duration(context, NovaMotion.fast),
                        padding: const EdgeInsets.fromLTRB(4, 8, 4, 10),
                        margin: EdgeInsets.only(
                          right: i == widget.tabs.length - 1 ? 0 : 22,
                        ),
                        decoration: BoxDecoration(
                          border: Border(
                            bottom: BorderSide(
                              color: safeIdx == i
                                  ? NovaColors.greenPrimary
                                  : Colors.transparent,
                              width: 2,
                            ),
                          ),
                        ),
                        child: Text(
                          widget.tabs[i].label,
                          style: NovaTypography.bodySmall(
                            color: safeIdx == i
                                ? NovaColors.greenPrimary
                                : NovaColors.inkMuted,
                            fontWeight: safeIdx == i
                                ? FontWeight.w700
                                : FontWeight.w500,
                            isKhmer: l10n.isKhmer,
                          ).copyWith(fontSize: 13),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: 14),
        SizedBox(
          height: widget.carouselHeight,
          child: ListView.separated(
            padding: EdgeInsets.symmetric(horizontal: widget.horizontalPadding),
            scrollDirection: Axis.horizontal,
            itemCount: activeTab.products.length,
            separatorBuilder: (_, _) => const SizedBox(width: 12),
            itemBuilder: (_, i) => NovaProductCard(
              width: widget.cardWidth,
              product: activeTab.products[i],
              heroPrefix: '${widget.heroPrefix}-$safeIdx',
              onTap: () => widget.onOpenProduct(activeTab.products[i]),
            ),
          ),
        ),
        const SizedBox(height: 16),
        HomeExploreButton(
          label: widget.ctaLabel,
          onTap: activeTab.onExplore,
        ),
      ],
    );
  }
}

/// Interactive underline-tab shelf filtering catalog formulas by product type (`Serums`, `Moisturizer`, etc.).
class HomeProductTypeSection extends StatelessWidget {
  const HomeProductTypeSection({
    super.key,
    required this.catalogProducts,
    required this.horizontalPadding,
    required this.cardWidth,
    required this.carouselHeight,
    required this.onOpenProduct,
    required this.onExploreCategory,
  });

  final List<Product> catalogProducts;
  final double horizontalPadding;
  final double cardWidth;
  final double carouselHeight;
  final ValueChanged<Product> onOpenProduct;
  final ValueChanged<String?> onExploreCategory;

  static const _specs = <({
    String en,
    String km,
    String categorySlug,
    List<String> keywords,
  })>[
    (
      en: 'Serums',
      km: 'សេរ៉ូម',
      categorySlug: 'serums-essences',
      keywords: ['serum', 'essence', 'concentrate', 'niacinamide', 'hyaluronic'],
    ),
    (
      en: 'Moisturizer',
      km: 'ផ្តល់សំណើម',
      categorySlug: 'moisturizers',
      keywords: ['cream', 'balm', 'baume', 'moistur', 'firming'],
    ),
    (
      en: 'Sunscreen',
      km: 'ការពារកម្តៅថ្ងៃ',
      categorySlug: 'sunscreen-spf',
      keywords: ['spf', 'sunscreen', 'anthelios', 'uv'],
    ),
    (
      en: 'Cleansers',
      km: 'ហ្វូមលាងមុខ',
      categorySlug: 'cleansers-toners',
      keywords: ['cleanser', 'gel', 'toner', 'glycolic', 'salicylic'],
    ),
    (
      en: 'Makeup',
      km: 'គ្រឿងសម្អាង',
      categorySlug: 'makeup-cosmetics',
      keywords: ['tint', 'lip', 'gloss', 'makeup'],
    ),
  ];

  List<Product> _filterFor(({String categorySlug, List<String> keywords}) spec) {
    final byCatOrKw = catalogProducts.where((p) {
      if (p.category?.slug == spec.categorySlug) return true;
      final hay = [p.name, p.shortDescription ?? '', p.category?.name ?? '']
          .join(' ')
          .toLowerCase();
      return spec.keywords.any(hay.contains);
    }).toList();
    return byCatOrKw.isNotEmpty ? byCatOrKw : catalogProducts;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final tabs = [
      for (final spec in _specs)
        (
          label: l10n.isKhmer ? spec.km : spec.en,
          products: _filterFor((
            categorySlug: spec.categorySlug,
            keywords: spec.keywords,
          )),
          onExplore: () => onExploreCategory(spec.categorySlug),
        ),
    ];

    return _MinimalistTabbedProductShelf(
      tabs: tabs,
      horizontalPadding: horizontalPadding,
      cardWidth: cardWidth,
      carouselHeight: carouselHeight,
      heroPrefix: 'home-type',
      ctaLabel: l10n.viewAll,
      onOpenProduct: onOpenProduct,
    );
  }
}

/// Interactive underline-tab shelf letting shoppers explore real catalog formulas by key active ingredient.
class HomeIngredientsSection extends StatelessWidget {
  const HomeIngredientsSection({
    super.key,
    required this.catalogProducts,
    required this.horizontalPadding,
    required this.cardWidth,
    required this.carouselHeight,
    required this.onOpenProduct,
    required this.onExploreAll,
  });

  final List<Product> catalogProducts;
  final double horizontalPadding;
  final double cardWidth;
  final double carouselHeight;
  final ValueChanged<Product> onOpenProduct;
  final VoidCallback onExploreAll;

  static const _tabs = <({
    String en,
    String km,
    List<String> keywords,
  })>[
    (
      en: 'Niacinamide',
      km: 'នីយ៉ាស៊ីណាម៉ៃដ៍',
      keywords: ['niacinamide', 'b3', 'zinc', 'bright', 'mucin', 'snail'],
    ),
    (
      en: 'UV / SPF',
      km: 'ការពារកម្តៅថ្ងៃ',
      keywords: ['spf', 'uv', 'sun', 'anthelios', 'fluid'],
    ),
    (
      en: 'Salicylic & AHA',
      km: 'សាលីស៊ីលីក និង AHA',
      keywords: ['salicylic', 'bha', 'glycolic', 'aha', 'acne', 'cleanser', 'pore'],
    ),
    (
      en: 'Hyaluronic & B5',
      km: 'ហៃយ៉ាលូរ៉ូនិក និង B5',
      keywords: ['hyaluronic', 'panthenol', 'cicaplast', 'b5', 'ceramide', 'cream', 'tint', 'gloss'],
    ),
  ];

  List<Product> _filteredForTab(List<String> keywords) {
    final matches = catalogProducts.where((p) {
      final haystack = [
        p.name,
        p.shortDescription ?? '',
        p.description ?? '',
        p.details?.ingredients ?? '',
        ...(p.details?.skinConcerns ?? const []),
        ...(p.details?.benefits ?? const []),
        p.category?.name ?? '',
      ].join(' ').toLowerCase();
      return keywords.any(haystack.contains);
    }).toList();
    return matches.isNotEmpty ? matches : catalogProducts;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final tabs = [
      for (final tab in _tabs)
        (
          label: l10n.isKhmer ? tab.km : tab.en,
          products: _filteredForTab(tab.keywords),
          onExplore: onExploreAll,
        ),
    ];

    return _MinimalistTabbedProductShelf(
      tabs: tabs,
      horizontalPadding: horizontalPadding,
      cardWidth: cardWidth,
      carouselHeight: carouselHeight,
      heroPrefix: 'home-ing',
      ctaLabel: l10n.exploreAll,
      onOpenProduct: onOpenProduct,
    );
  }
}

/// Square clinical concern tiles with label underneath (inspired by D2C skincare grids).
class HomeConcernsCarousel extends StatelessWidget {
  const HomeConcernsCarousel({
    super.key,
    required this.horizontalPadding,
    required this.apiOrigin,
    required this.onSelectSkinType,
  });

  final double horizontalPadding;
  final String apiOrigin;
  final ValueChanged<String> onSelectSkinType;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final items = [
      (
        skinType: 'Acne-Prone',
        label: l10n.isKhmer ? 'ប្រឆាំងមុន' : 'Acne Control',
        slug: 'skincare',
        tint: const Color(0xFF164A36),
        icon: Icons.shield_outlined,
      ),
      (
        skinType: 'Oily',
        label: l10n.isKhmer ? 'គ្រប់គ្រងខ្លាញ់' : 'Oiliness',
        slug: 'makeup-cosmetics',
        tint: const Color(0xFF1D5440),
        icon: Icons.blur_on_rounded,
      ),
      (
        skinType: 'Dry',
        label: l10n.isKhmer ? 'ផ្តល់សំណើម' : 'Hydration',
        slug: 'skincare',
        tint: const Color(0xFF2F7655),
        icon: Icons.water_drop_outlined,
      ),
      (
        skinType: 'Sensitive',
        label: l10n.isKhmer ? 'ថែស្បែកងាយប្រតិកម្ម' : 'Sensitivity',
        slug: 'skincare',
        tint: const Color(0xFF103D2D),
        icon: Icons.spa_outlined,
      ),
      (
        skinType: 'Combination',
        label: l10n.isKhmer ? 'ស្បែកចម្រុះ' : 'Combination',
        slug: 'moisturizers',
        tint: const Color(0xFF184E3A),
        icon: Icons.grain_rounded,
      ),
      (
        skinType: 'Normal',
        label: l10n.isKhmer ? 'តុល្យភាពប្រចាំថ្ងៃ' : 'Daily Balance',
        slug: 'serums-essences',
        tint: const Color(0xFF246049),
        icon: Icons.auto_awesome_outlined,
      ),
    ];

    return SizedBox(
      height: l10n.isKhmer ? 174 : 164,
      child: ListView.separated(
        padding: EdgeInsets.symmetric(horizontal: horizontalPadding),
        scrollDirection: Axis.horizontal,
        itemCount: items.length,
        separatorBuilder: (_, _) => const SizedBox(width: 12),
        itemBuilder: (_, i) {
          final item = items[i];
          final imgUrl = resolveCategoryImageUrl(
            item.slug,
            activeOrigin: apiOrigin,
          );
          return GestureDetector(
            onTap: () => onSelectSkinType(item.skinType),
            child: SizedBox(
              width: 132,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  Container(
                    width: 132,
                    height: 132,
                    decoration: BoxDecoration(
                      color: NovaColors.bgSoft,
                      borderRadius: BorderRadius.circular(NovaRadius.clinical),
                      border: Border.all(
                        color: NovaColors.border.withValues(alpha: 0.8),
                        width: 0.7,
                      ),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        if (imgUrl.isNotEmpty)
                          NovaNetworkImage(
                            url: imgUrl,
                            fit: BoxFit.cover,
                            compactFallback: true,
                            backgroundColor: NovaColors.bgSoft,
                            semanticLabel: item.label,
                          ),
                        DecoratedBox(
                          decoration: BoxDecoration(
                            color: item.tint.withValues(alpha: 0.16),
                          ),
                        ),
                        Positioned(
                          right: 8,
                          top: 8,
                          child: Container(
                            width: 26,
                            height: 26,
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.9),
                              borderRadius:
                                  BorderRadius.circular(NovaRadius.clinical),
                            ),
                            child: Icon(
                              item.icon,
                              size: 14,
                              color: item.tint,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    item.label,
                    maxLines: 1,
                    textAlign: TextAlign.center,
                    overflow: TextOverflow.ellipsis,
                    style: NovaTypography.bodySmall(
                      color: NovaColors.inkPrimary,
                      fontWeight: FontWeight.w500,
                      isKhmer: l10n.isKhmer,
                    ).copyWith(fontSize: 13),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

/// Adaptive collections layout: editorial cards for 1–3 categories, horizontal
/// square "Shop by Category" carousel for 4+ categories.
class HomeCollectionsSection extends StatelessWidget {
  const HomeCollectionsSection({
    super.key,
    required this.categories,
    required this.horizontalPadding,
    required this.viewportWidth,
    required this.apiOrigin,
    required this.onSelect,
  });

  final List<Category> categories;
  final double horizontalPadding;
  final double viewportWidth;
  final String apiOrigin;
  final ValueChanged<String> onSelect;

  @override
  Widget build(BuildContext context) {
    final flat = HomePageData.flattenCategoryList(categories);
    final count = flat.length;
    final isWide = viewportWidth >= NovaBreakpoints.tablet;
    final isKhmer = NovaStrings.of(context).isKhmer;

    if (count <= 3) {
      final cols = count == 1
          ? 1
          : (count == 3 && isWide)
              ? 3
              : 2;
      final cardHeight = count == 1
          ? (isWide ? 220.0 : 172.0)
          : (isWide ? 210.0 : 164.0);

      if (count == 3 && !isWide) {
        return Padding(
          padding: EdgeInsets.symmetric(horizontal: horizontalPadding),
          child: Column(
            children: [
              Row(
                children: [
                  Expanded(
                    child: _EditorialCategoryCard(
                      category: flat[0],
                      height: cardHeight,
                      apiOrigin: apiOrigin,
                      onTap: () => onSelect(flat[0].slug),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _EditorialCategoryCard(
                      category: flat[1],
                      height: cardHeight,
                      apiOrigin: apiOrigin,
                      onTap: () => onSelect(flat[1].slug),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              _EditorialCategoryCard(
                category: flat[2],
                height: 136,
                apiOrigin: apiOrigin,
                onTap: () => onSelect(flat[2].slug),
              ),
            ],
          ),
        );
      }

      return Padding(
        padding: EdgeInsets.symmetric(horizontal: horizontalPadding),
        child: GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: count,
          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: cols,
            crossAxisSpacing: 12,
            mainAxisSpacing: 12,
            mainAxisExtent: cardHeight,
          ),
          itemBuilder: (_, i) => _EditorialCategoryCard(
            category: flat[i],
            height: cardHeight,
            apiOrigin: apiOrigin,
            onTap: () => onSelect(flat[i].slug),
          ),
        ),
      );
    }

    final tileSize = isWide ? 148.0 : 130.0;
    return SizedBox(
      height: tileSize + (isKhmer ? 38 : 30),
      child: ListView.separated(
        padding: EdgeInsets.symmetric(horizontal: horizontalPadding),
        scrollDirection: Axis.horizontal,
        itemCount: count,
        separatorBuilder: (_, _) => const SizedBox(width: 12),
        itemBuilder: (_, i) => _SquareCategoryTile(
          category: flat[i],
          size: tileSize,
          apiOrigin: apiOrigin,
          onTap: () => onSelect(flat[i].slug),
        ),
      ),
    );
  }
}

class _SquareCategoryTile extends StatelessWidget {
  const _SquareCategoryTile({
    required this.category,
    required this.size,
    required this.apiOrigin,
    required this.onTap,
  });

  final Category category;
  final double size;
  final String apiOrigin;
  final VoidCallback onTap;

  String _shortLabel(bool isKhmer) {
    final s = category.slug.toLowerCase();
    if (s.contains('serum')) return isKhmer ? 'សេរ៉ូម' : 'Serums';
    if (s.contains('cleanser')) return isKhmer ? 'ហ្វូមលាងមុខ' : 'Cleansers';
    if (s.contains('moistur')) return isKhmer ? 'ផ្តល់សំណើម' : 'Moisturizer';
    if (s.contains('sun') || s.contains('spf')) return isKhmer ? 'កម្តៅថ្ងៃ' : 'SPF Care';
    if (s.contains('makeup')) return isKhmer ? 'គ្រឿងសម្អាង' : 'Makeup';
    if (s.contains('skin')) return isKhmer ? 'ថែស្បែក' : 'Skin';
    return cleanCatalogLabel(category.name);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final name = cleanCatalogLabel(category.name);
    final imgUrl = resolveCategoryImageUrl(
      category.slug,
      backendUrl: category.image,
      activeOrigin: apiOrigin,
    );

    return GestureDetector(
      onTap: onTap,
      child: SizedBox(
        width: size,
        child: Column(
          children: [
            Container(
              width: size,
              height: size,
              decoration: BoxDecoration(
                color: NovaColors.bgSoft,
                borderRadius: BorderRadius.circular(NovaRadius.clinical),
              ),
              clipBehavior: Clip.antiAlias,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  NovaNetworkImage(
                    url: imgUrl,
                    fit: BoxFit.cover,
                    compactFallback: true,
                    backgroundColor: NovaColors.greenDark,
                    semanticLabel: name,
                  ),
                  DecoratedBox(
                    decoration: BoxDecoration(
                      color: const Color(0xFF0E291F).withValues(alpha: 0.44),
                    ),
                  ),
                  Center(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      child: Text(
                        name,
                        maxLines: 2,
                        textAlign: TextAlign.center,
                        overflow: TextOverflow.ellipsis,
                        style: NovaTypography.bodyMedium(
                          color: Colors.white,
                          fontWeight: FontWeight.w700,
                          isKhmer: l10n.isKhmer,
                        ).copyWith(fontSize: 13.5, height: 1.2),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 6),
            Text(
              _shortLabel(l10n.isKhmer),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              textAlign: TextAlign.center,
              style: NovaTypography.bodySmall(
                color: NovaColors.inkSecondary,
                fontWeight: FontWeight.w500,
                isKhmer: l10n.isKhmer,
              ).copyWith(fontSize: 12.5),
            ),
          ],
        ),
      ),
    );
  }
}

class _EditorialCategoryCard extends StatelessWidget {
  const _EditorialCategoryCard({
    required this.category,
    required this.height,
    required this.apiOrigin,
    required this.onTap,
  });

  final Category category;
  final double height;
  final String apiOrigin;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final name = cleanCatalogLabel(category.name);
    final imgUrl = resolveCategoryImageUrl(
      category.slug,
      backendUrl: category.image,
      activeOrigin: apiOrigin,
    );
    final countText = category.productsCount != null
        ? l10n.productsCountLabel(category.productsCount!)
        : null;

    return NovaTapScale(
      onTap: onTap,
      scale: 0.98,
      child: Semantics(
        button: true,
        label: countText != null ? '$name, $countText' : name,
        child: Container(
          height: height,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(NovaRadius.button),
            border: Border.all(color: NovaColors.border),
            color: NovaColors.bgSoft,
          ),
          clipBehavior: Clip.antiAlias,
          child: Stack(
            fit: StackFit.expand,
            children: [
              NovaNetworkImage(
                url: imgUrl,
                fit: BoxFit.cover,
                semanticLabel: name,
              ),
              DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.bottomCenter,
                    end: Alignment.topCenter,
                    colors: [
                      const Color(0xFF0D281D).withValues(alpha: 0.78),
                      const Color(0xFF0D281D).withValues(alpha: 0.16),
                      Colors.transparent,
                    ],
                    stops: const [0.0, 0.52, 1.0],
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                name,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: NovaTypography.headingSmall(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w700,
                                  isKhmer: l10n.isKhmer,
                                ).copyWith(fontSize: 15.5, height: 1.2),
                              ),
                              if (countText != null) ...[
                                const SizedBox(height: 2),
                                Text(
                                  countText,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontSize: 11,
                                    color: Colors.white.withValues(alpha: 0.82),
                                    fontFeatures: NovaTypography.tabular,
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                        const SizedBox(width: 6),
                        Container(
                          width: 26,
                          height: 26,
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.2),
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(
                            Icons.arrow_outward_rounded,
                            size: 13.5,
                            color: Colors.white,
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
    );
  }
}

class HomeBrandChip extends StatelessWidget {
  const HomeBrandChip({
    super.key,
    required this.name,
    required this.slug,
    required this.country,
    required this.onTap,
    this.logoUrl,
    this.apiOrigin = '',
  });

  final String name;
  final String slug;
  final String country;
  final VoidCallback onTap;
  final String? logoUrl;
  final String apiOrigin;

  @override
  Widget build(BuildContext context) {
    final cleanLogo = logoUrl?.trim() ?? '';
    final resolvedLogo = cleanLogo.isNotEmpty && apiOrigin.isNotEmpty
        ? ApiConfig.resolveRemoteUrl(cleanLogo, apiOrigin)
        : cleanLogo;

    return Material(
      color: NovaColors.bgMain,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(NovaRadius.button),
        side: const BorderSide(color: NovaColors.border),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(11, 10, 14, 10),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              _BrandLogoFrame(
                name: name,
                slug: slug,
                resolvedLogoUrl: resolvedLogo,
              ),
              const SizedBox(width: 12),
              Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    name,
                    style: const TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w700,
                      color: NovaColors.inkPrimary,
                      letterSpacing: 0.05,
                    ),
                  ),
                  if (country.trim().isNotEmpty) ...[
                    const SizedBox(height: 2),
                    Text(
                      country,
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w500,
                        color: NovaColors.inkMuted,
                      ),
                    ),
                  ],
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _BrandLogoFrame extends StatelessWidget {
  const _BrandLogoFrame({
    required this.name,
    required this.slug,
    required this.resolvedLogoUrl,
  });

  final String name;
  final String slug;
  final String resolvedLogoUrl;

  @override
  Widget build(BuildContext context) {
    if (resolvedLogoUrl.isNotEmpty) {
      return Container(
        width: 52,
        height: 44,
        padding: const EdgeInsets.all(5),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: NovaColors.border),
        ),
        clipBehavior: Clip.antiAlias,
        child: NovaNetworkImage(
          url: resolvedLogoUrl,
          fit: BoxFit.contain,
          compactFallback: true,
          backgroundColor: Colors.white,
          semanticLabel: name,
        ),
      );
    }

    final normalizedSlug = slug.trim().toLowerCase();
    final normalizedName = name.trim().toLowerCase();

    if (normalizedSlug.contains('la-roche') ||
        normalizedName.contains('la roche')) {
      return Container(
        width: 52,
        height: 44,
        decoration: BoxDecoration(
          color: const Color(0xFF009ADE),
          borderRadius: BorderRadius.circular(10),
        ),
        padding: const EdgeInsets.all(5),
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                width: 24,
                height: 3.5,
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
              const SizedBox(height: 4),
              const Text(
                'LRP',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 11,
                  fontWeight: FontWeight.w900,
                  letterSpacing: 1.1,
                  height: 1.0,
                ),
              ),
              const SizedBox(height: 3),
              Text(
                'DERM',
                style: TextStyle(
                  color: Colors.white.withValues(alpha: 0.85),
                  fontSize: 6.8,
                  fontWeight: FontWeight.w700,
                  letterSpacing: 1.0,
                  height: 1.0,
                ),
              ),
            ],
          ),
        ),
      );
    }

    if (normalizedSlug.contains('cosrx') || normalizedName.contains('cosrx')) {
      return Container(
        width: 52,
        height: 44,
        padding: const EdgeInsets.symmetric(horizontal: 4),
        decoration: BoxDecoration(
          color: const Color(0xFF151816),
          borderRadius: BorderRadius.circular(10),
        ),
        child: const Center(
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  'COS',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 10.5,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.6,
                    height: 1.0,
                  ),
                ),
                Text(
                  'RX',
                  style: TextStyle(
                    color: Color(0xFF9BE7C4),
                    fontSize: 11,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 0.4,
                    height: 1.0,
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }

    if (normalizedSlug.contains('shiseido') ||
        normalizedName.contains('shiseido')) {
      return Container(
        width: 52,
        height: 44,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(
            color: const Color(0xFFC8102E).withValues(alpha: 0.25),
          ),
        ),
        child: const Center(
          child: SizedBox(
            width: 24,
            height: 24,
            child: CustomPaint(painter: _CamelliaCrestPainter()),
          ),
        ),
      );
    }

    if (normalizedSlug.contains('romand') ||
        normalizedName.contains('rom&nd')) {
      return Container(
        width: 52,
        height: 44,
        padding: const EdgeInsets.symmetric(horizontal: 4),
        decoration: BoxDecoration(
          color: const Color(0xFFFDF0F3),
          borderRadius: BorderRadius.circular(10),
          border: Border.all(
            color: const Color(0xFFE7B6C2).withValues(alpha: 0.7),
          ),
        ),
        child: const Center(
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              'r&',
              style: TextStyle(
                color: Color(0xFF9E334B),
                fontSize: 17,
                fontWeight: FontWeight.w800,
                fontStyle: FontStyle.italic,
                letterSpacing: -0.4,
                height: 1.0,
              ),
            ),
          ),
        ),
      );
    }

    if (normalizedSlug.contains('ordinary') ||
        normalizedName.contains('ordinary')) {
      return Container(
        width: 52,
        height: 44,
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 3),
        decoration: BoxDecoration(
          color: const Color(0xFFFAFAFA),
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: const Color(0xFF1A1D1B), width: 1.15),
        ),
        child: const FittedBox(
          fit: BoxFit.scaleDown,
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text(
                'The',
                style: TextStyle(
                  color: Color(0xFF1A1D1B),
                  fontSize: 7.5,
                  fontWeight: FontWeight.w600,
                  height: 1.0,
                ),
              ),
              Text(
                'O.',
                style: TextStyle(
                  color: Color(0xFF1A1D1B),
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  letterSpacing: -0.5,
                  height: 1.05,
                ),
              ),
            ],
          ),
        ),
      );
    }

    final initial = name.isNotEmpty ? name[0].toUpperCase() : 'N';
    return Container(
      width: 52,
      height: 44,
      padding: const EdgeInsets.symmetric(horizontal: 4),
      decoration: BoxDecoration(
        color: NovaColors.greenSoft,
        borderRadius: BorderRadius.circular(10),
      ),
      alignment: Alignment.center,
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Text(
          initial,
          style: NovaTypography.wordmark(
            fontSize: 18,
            color: NovaColors.greenPrimary,
            letterSpacing: 0,
          ),
        ),
      ),
    );
  }
}

class _CamelliaCrestPainter extends CustomPainter {
  const _CamelliaCrestPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final stroke = Paint()
      ..color = const Color(0xFFC8102E)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.7
      ..strokeCap = StrokeCap.round;

    final cx = size.width / 2;
    final cy = size.height / 2;

    // Stylized twin botanical camellia flower crest
    canvas.drawOval(
      Rect.fromCenter(center: Offset(cx - 2.4, cy - 1.5), width: 11.5, height: 15),
      stroke,
    );
    canvas.drawOval(
      Rect.fromCenter(center: Offset(cx + 2.4, cy + 1.5), width: 11.5, height: 15),
      stroke,
    );
    canvas.drawCircle(
      Offset(cx, cy),
      2.1,
      Paint()..color = const Color(0xFFC8102E),
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class HomeClosingRitualBanner extends StatelessWidget {
  const HomeClosingRitualBanner({
    super.key,
    required this.isWide,
    required this.onExplore,
    this.cmsTag,
    this.cmsHeadline,
  });

  final bool isWide;
  final VoidCallback onExplore;
  final String? cmsTag;
  final String? cmsHeadline;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final headlineText =
        cmsHeadline != null && cmsHeadline!.trim().isNotEmpty
            ? cmsHeadline!.trim()
            : l10n.closingTitle;
    final tagText =
        cmsTag != null && cmsTag!.trim().isNotEmpty ? cmsTag!.trim() : null;
    return ClipRRect(
      borderRadius: BorderRadius.circular(NovaRadius.card),
      child: SizedBox(
        height: isWide ? 268 : 226,
        width: double.infinity,
        child: Stack(
          fit: StackFit.expand,
          children: [
            Image.asset(
              'assets/images/footer-novatrend-ritual.jpg',
              fit: BoxFit.cover,
              errorBuilder: (_, _, _) => Container(color: NovaColors.greenDark),
            ),
            DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.bottomLeft,
                  end: Alignment.topRight,
                  colors: [
                    NovaColors.greenDark.withValues(alpha: 0.90),
                    NovaColors.greenDark.withValues(alpha: 0.45),
                    Colors.transparent,
                  ],
                  stops: const [0.0, 0.58, 1.0],
                ),
              ),
            ),
            Padding(
              padding: EdgeInsets.all(isWide ? 30 : 22),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 420),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    if (tagText != null) ...[
                      Text(
                        tagText.toUpperCase(),
                        style: NovaTypography.eyebrow(
                          fontSize: 10,
                          color: const Color(0xFF8ED6B3),
                        ),
                      ),
                      const SizedBox(height: 4),
                    ],
                    Text(
                      headlineText,
                      style: (l10n.isKhmer
                              ? NovaTypography.headingLarge(
                                  color: Colors.white,
                                  isKhmer: true,
                                )
                              : NovaTypography.displayMedium(
                                  fontSize: isWide ? 32 : 26,
                                  color: Colors.white,
                                ))
                          .copyWith(fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      l10n.closingSubtitle,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.84),
                        fontSize: 12.5,
                        height: l10n.isKhmer ? 1.55 : 1.42,
                      ),
                    ),
                    const SizedBox(height: 16),
                    NovaTapScale(
                      onTap: onExplore,
                      scale: 0.96,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 18,
                          vertical: 10.5,
                        ),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius:
                              BorderRadius.circular(NovaRadius.button),
                        ),
                        child: Text(
                          l10n.closingCta,
                          style: const TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 0.1,
                            color: NovaColors.greenDark,
                          ),
                        ),
                      ),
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

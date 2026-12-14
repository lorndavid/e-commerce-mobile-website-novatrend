part of 'shop_screen.dart';

/// Minimalist Shop / Collections discovery header rendered above the catalog grid
/// when browsing unfiltered: full-width "All Products" banner, 3-column square
/// category & concern mosaic, moved "Shop by Skin Type" grid, and catalog heading.
class _ShopDiscoveryMosaic extends StatelessWidget {
  const _ShopDiscoveryMosaic({
    required this.horizontalPadding,
    required this.viewportWidth,
    required this.apiOrigin,
    required this.onTapAllProducts,
    required this.onSelectCategory,
    required this.onSelectSkinType,
  });

  final double horizontalPadding;
  final double viewportWidth;
  final String apiOrigin;
  final VoidCallback onTapAllProducts;
  final ValueChanged<String> onSelectCategory;
  final ValueChanged<String> onSelectSkinType;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final isWide = viewportWidth >= NovaBreakpoints.tablet;
    final cols = viewportWidth >= 720 ? 6 : 3;

    final tiles = <({
      String label,
      String imageSlug,
      VoidCallback onTap,
    })>[
      (
        label: l10n.isKhmer ? 'ថែរក្សាស្បែក' : 'Skin Care',
        imageSlug: 'skincare',
        onTap: () => onSelectCategory('skincare'),
      ),
      (
        label: l10n.isKhmer ? 'សេរ៉ូម' : 'Serums',
        imageSlug: 'serums-essences',
        onTap: () => onSelectCategory('serums-essences'),
      ),
      (
        label: l10n.isKhmer ? 'ហ្វូមលាងមុខ' : 'Cleansers',
        imageSlug: 'cleansers-toners',
        onTap: () => onSelectCategory('cleansers-toners'),
      ),
      (
        label: l10n.isKhmer ? 'ផ្តល់សំណើម' : 'Moisturizers',
        imageSlug: 'moisturizers',
        onTap: () => onSelectCategory('moisturizers'),
      ),
      (
        label: l10n.isKhmer ? 'ការពារកម្តៅថ្ងៃ' : 'UV Protection',
        imageSlug: 'sunscreen-spf',
        onTap: () => onSelectCategory('sunscreen-spf'),
      ),
      (
        label: l10n.isKhmer ? 'គ្រឿងសម្អាង' : 'Lip & Base',
        imageSlug: 'makeup-cosmetics',
        onTap: () => onSelectCategory('makeup-cosmetics'),
      ),
      (
        label: l10n.isKhmer ? 'ព្យាបាលមុន' : 'Acne Care',
        imageSlug: 'cleansers-toners',
        onTap: () => onSelectSkinType('Acne-Prone'),
      ),
      (
        label: l10n.isKhmer ? 'ផ្តល់ជាតិទឹក' : 'Hydration',
        imageSlug: 'moisturizers',
        onTap: () => onSelectSkinType('Dry'),
      ),
      (
        label: l10n.isKhmer ? 'គ្រប់គ្រងខ្លាញ់' : 'Oil Control',
        imageSlug: 'serums-essences',
        onTap: () => onSelectSkinType('Oily'),
      ),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: EdgeInsets.fromLTRB(
            horizontalPadding,
            14,
            horizontalPadding,
            10,
          ),
          child: NovaTapScale(
            onTap: onTapAllProducts,
            scale: 0.985,
            child: Semantics(
              button: true,
              label: l10n.allProductsBanner,
              child: Container(
                height: isWide ? 112 : 84,
                width: double.infinity,
                decoration: BoxDecoration(
                  color: NovaColors.greenDark,
                  borderRadius: BorderRadius.circular(NovaRadius.clinical),
                ),
                clipBehavior: Clip.antiAlias,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    Image.asset(
                      'assets/images/footer-novatrend-ritual.jpg',
                      fit: BoxFit.cover,
                      alignment: Alignment.centerRight,
                      errorBuilder: (_, _, _) =>
                          Container(color: NovaColors.greenDark),
                    ),
                    DecoratedBox(
                      decoration: BoxDecoration(
                        color: const Color(0xFF0E291F).withValues(alpha: 0.56),
                      ),
                    ),
                    Center(
                      child: Text(
                        l10n.allProductsBanner,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: NovaTypography.headingSmall(
                          color: Colors.white,
                          fontWeight: FontWeight.w700,
                          isKhmer: l10n.isKhmer,
                        ).copyWith(fontSize: isWide ? 20 : 17.5),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
        Padding(
          padding: EdgeInsets.symmetric(horizontal: horizontalPadding),
          child: GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: tiles.length,
            gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: cols,
              crossAxisSpacing: 10,
              mainAxisSpacing: 10,
              childAspectRatio: 1.0,
            ),
            itemBuilder: (_, i) {
              final tile = tiles[i];
              final imgUrl = resolveCategoryImageUrl(
                tile.imageSlug,
                activeOrigin: apiOrigin,
              );
              return NovaTapScale(
                onTap: tile.onTap,
                scale: 0.97,
                child: Semantics(
                  button: true,
                  label: tile.label,
                  child: Container(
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
                          semanticLabel: tile.label,
                        ),
                        DecoratedBox(
                          decoration: BoxDecoration(
                            color: const Color(0xFF0E291F)
                                .withValues(alpha: 0.44),
                          ),
                        ),
                        Center(
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 6),
                            child: Text(
                              tile.label,
                              maxLines: 2,
                              textAlign: TextAlign.center,
                              overflow: TextOverflow.ellipsis,
                              style: NovaTypography.bodySmall(
                                color: Colors.white,
                                fontWeight: FontWeight.w600,
                                isKhmer: l10n.isKhmer,
                              ).copyWith(
                                fontSize: isWide ? 13 : 12,
                                height: 1.2,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
        ),
        NovaSectionHeader(
          eyebrow: l10n.skinConcernsEyebrow,
          title: l10n.skinConcernsTitle,
          padding: EdgeInsets.fromLTRB(horizontalPadding, 26, horizontalPadding, 12),
        ),
        HomeSkinTypesSection(
          horizontalPadding: horizontalPadding,
          apiOrigin: apiOrigin,
          onSelectSkinType: onSelectSkinType,
        ),
        NovaSectionHeader(
          eyebrow: l10n.bestSellersEyebrow,
          title: l10n.bestSellersTitle,
          padding: EdgeInsets.fromLTRB(horizontalPadding, 28, horizontalPadding, 4),
        ),
      ],
    );
  }
}

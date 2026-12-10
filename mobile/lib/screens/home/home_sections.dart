import 'package:flutter/material.dart';
import '../../core/animations/app_motion.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/responsive/responsive_layout.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/catalog_models.dart';
import '../../widgets/nova_widgets.dart';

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
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
      child: Wrap(
        alignment: WrapAlignment.center,
        spacing: 18,
        runSpacing: 6,
        children: [
          for (final (icon, label) in items)
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(icon, size: 13.5, color: NovaColors.greenSecondary),
                const SizedBox(width: 5),
                Text(
                  label,
                  style: const TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w500,
                    color: NovaColors.inkSecondary,
                  ),
                ),
              ],
            ),
        ],
      ),
    );
  }
}

/// Adaptive collections layout: editorial cards for 1–3 categories, horizontal
/// carousel for 4+ categories.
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
    final count = categories.length;
    final isWide = viewportWidth >= NovaBreakpoints.tablet;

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
                      category: categories[0],
                      height: cardHeight,
                      apiOrigin: apiOrigin,
                      onTap: () => onSelect(categories[0].slug),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _EditorialCategoryCard(
                      category: categories[1],
                      height: cardHeight,
                      apiOrigin: apiOrigin,
                      onTap: () => onSelect(categories[1].slug),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              _EditorialCategoryCard(
                category: categories[2],
                height: 136,
                apiOrigin: apiOrigin,
                onTap: () => onSelect(categories[2].slug),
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
            category: categories[i],
            height: cardHeight,
            apiOrigin: apiOrigin,
            onTap: () => onSelect(categories[i].slug),
          ),
        ),
      );
    }

    return SizedBox(
      height: isWide ? 186 : 158,
      child: ListView.separated(
        padding: EdgeInsets.symmetric(horizontal: horizontalPadding),
        scrollDirection: Axis.horizontal,
        itemCount: count,
        separatorBuilder: (_, _) => const SizedBox(width: 12),
        itemBuilder: (_, i) => SizedBox(
          width: isWide ? 168 : 138,
          child: _EditorialCategoryCard(
            category: categories[i],
            height: isWide ? 186 : 158,
            apiOrigin: apiOrigin,
            onTap: () => onSelect(categories[i].slug),
          ),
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
            borderRadius: BorderRadius.circular(NovaRadius.card),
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
    required this.country,
    required this.onTap,
  });

  final String name;
  final String country;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final initial = name.isNotEmpty ? name[0].toUpperCase() : 'N';
    return Material(
      color: NovaColors.bgMain,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(NovaRadius.input),
        side: const BorderSide(color: NovaColors.border),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                  color: NovaColors.greenSoft,
                  borderRadius: BorderRadius.circular(NovaRadius.sm),
                ),
                alignment: Alignment.center,
                child: Text(
                  initial,
                  style: NovaTypography.wordmark(
                    fontSize: 17,
                    color: NovaColors.greenPrimary,
                    letterSpacing: 0,
                  ),
                ),
              ),
              const SizedBox(width: 11),
              Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    name,
                    style: const TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w600,
                      color: NovaColors.inkPrimary,
                      letterSpacing: 0.1,
                    ),
                  ),
                  if (country.trim().isNotEmpty)
                    Text(
                      country,
                      style: const TextStyle(
                        fontSize: 11,
                        color: NovaColors.inkMuted,
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class HomeClosingRitualBanner extends StatelessWidget {
  const HomeClosingRitualBanner({
    super.key,
    required this.isWide,
    required this.onExplore,
  });

  final bool isWide;
  final VoidCallback onExplore;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    return ClipRRect(
      borderRadius: BorderRadius.circular(NovaRadius.large),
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
                    Text(
                      l10n.closingTitle,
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
                          borderRadius: BorderRadius.circular(NovaRadius.pill),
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

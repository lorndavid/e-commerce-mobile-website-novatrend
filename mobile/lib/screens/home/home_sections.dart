import 'package:flutter/material.dart';
import '../../core/animations/app_motion.dart';
import '../../core/config/api_config.dart';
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
  });

  final double horizontalPadding;
  final ValueChanged<String> onSelectSkinType;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final options = [
      (
        'Dry',
        l10n.isKhmer ? 'ស្បែកស្ងួត' : 'Dry',
        Icons.water_drop_outlined,
      ),
      (
        'Oily',
        l10n.isKhmer ? 'ស្បែកខ្លាញ់' : 'Oily',
        Icons.blur_on_rounded,
      ),
      (
        'Sensitive',
        l10n.isKhmer ? 'ស្បែកងាយប្រតិកម្ម' : 'Sensitive',
        Icons.spa_outlined,
      ),
      (
        'Combination',
        l10n.isKhmer ? 'ស្បែកចម្រុះ' : 'Combination',
        Icons.grain_rounded,
      ),
      (
        'Acne-Prone',
        l10n.isKhmer ? 'ងាយកើតមុន' : 'Acne-Prone',
        Icons.shield_outlined,
      ),
      (
        'Normal',
        l10n.isKhmer ? 'ស្បែកធម្មតា' : 'Normal',
        Icons.auto_awesome_outlined,
      ),
    ];

    return SizedBox(
      height: 50,
      child: ListView.separated(
        padding: EdgeInsets.symmetric(horizontal: horizontalPadding),
        scrollDirection: Axis.horizontal,
        itemCount: options.length,
        separatorBuilder: (_, _) => const SizedBox(width: 10),
        itemBuilder: (_, i) {
          final (value, label, icon) = options[i];
          return Material(
            color: NovaColors.bgMain,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(NovaRadius.pill),
              side: const BorderSide(color: NovaColors.border),
            ),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: () => onSelectSkinType(value),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 8,
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 28,
                      height: 28,
                      decoration: const BoxDecoration(
                        color: NovaColors.greenSoft,
                        shape: BoxShape.circle,
                      ),
                      child: Icon(
                        icon,
                        size: 15,
                        color: NovaColors.greenPrimary,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      label,
                      style: NovaTypography.bodySmall(
                        color: NovaColors.inkPrimary,
                        fontWeight: FontWeight.w600,
                        isKhmer: l10n.isKhmer,
                      ).copyWith(fontSize: 12.5),
                    ),
                  ],
                ),
              ),
            ),
          );
        },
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
        borderRadius: BorderRadius.circular(14),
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

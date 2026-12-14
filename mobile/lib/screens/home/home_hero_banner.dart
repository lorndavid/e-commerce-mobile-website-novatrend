import 'package:flutter/material.dart';
import '../../core/animations/app_motion.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/responsive/responsive_layout.dart';
import '../../core/theme/app_theme.dart';

/// Responsive editorial hero banner with lightweight scroll parallax and copy
/// constrained to the safe left zone so it never overlaps the product or model.
class HomeHeroBanner extends StatelessWidget {
  const HomeHeroBanner({
    super.key,
    required this.viewportWidth,
    required this.scrollOffset,
    required this.onShopNow,
  });

  final double viewportWidth;
  final ValueNotifier<double> scrollOffset;
  final VoidCallback onShopNow;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final screenH = MediaQuery.sizeOf(context).height;
    final reduceMotion = NovaMotion.reduceMotion(context);
    final isDesktop = viewportWidth >= NovaBreakpoints.desktop;
    final isTablet = viewportWidth >= NovaBreakpoints.tablet;
    final isSmallPhone = viewportWidth < 375;

    final heroHeight = isDesktop
        ? 476.0
        : isTablet
            ? 432.0
            : (screenH * 0.50).clamp(384.0, 442.0);

    final copyMaxWidth = isDesktop
        ? 460.0
        : isTablet
            ? 310.0
            : (viewportWidth * 0.42).clamp(152.0, 178.0);

    final headlineSize = isDesktop
        ? 42.0
        : isTablet
            ? 32.0
            : isSmallPhone
                ? 21.5
                : 23.5;

    final hPad = NovaBreakpoints.horizontalPadding(viewportWidth);
    final imgAlignment = isDesktop
        ? const Alignment(0.55, -0.85)
        : isTablet
            ? const Alignment(0.55, -0.88)
            : const Alignment(0.42, -0.95);

    return ClipRect(
      child: Container(
        height: heroHeight,
        width: double.infinity,
        color: NovaColors.greenDark,
        child: Stack(
          fit: StackFit.expand,
          children: [
            ValueListenableBuilder<double>(
              valueListenable: scrollOffset,
              builder: (_, offset, child) {
                final shift =
                    reduceMotion ? 0.0 : (offset * 0.16).clamp(0.0, 48.0);
                return Transform.translate(
                  offset: Offset(0, shift),
                  child: Transform.scale(
                    scale: 1.08,
                    alignment: Alignment.topCenter,
                    child: child,
                  ),
                );
              },
              child: Image.asset(
                'assets/images/hero-novatrend-skin.jpg',
                fit: BoxFit.cover,
                alignment: imgAlignment,
                errorBuilder: (_, _, _) =>
                    Container(color: NovaColors.greenDark),
              ),
            ),
            DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.centerLeft,
                  end: Alignment.centerRight,
                  colors: [
                    const Color(0xFF0C2E21).withValues(alpha: 0.90),
                    const Color(0xFF103D2D).withValues(alpha: 0.62),
                    const Color(0xFF103D2D).withValues(alpha: 0.10),
                    Colors.transparent,
                  ],
                  stops: isDesktop
                      ? const [0.0, 0.36, 0.56, 0.78]
                      : const [0.0, 0.42, 0.60, 0.80],
                ),
              ),
            ),
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              height: 170,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.bottomCenter,
                    end: Alignment.topCenter,
                    colors: [
                      const Color(0xFF0A241A).withValues(alpha: 0.86),
                      const Color(0xFF0D2E22).withValues(alpha: 0.34),
                      Colors.transparent,
                    ],
                    stops: const [0.0, 0.55, 1.0],
                  ),
                ),
              ),
            ),
            Positioned.fill(
              child: Align(
                alignment: Alignment.topCenter,
                child: ConstrainedBox(
                  constraints: BoxConstraints(
                    maxWidth: NovaBreakpoints.maxContentWidth(viewportWidth),
                  ),
                  child: SizedBox(
                    width: double.infinity,
                    height: double.infinity,
                    child: Padding(
                      padding: EdgeInsets.fromLTRB(
                        hPad,
                        isDesktop ? 32 : 20,
                        hPad,
                        isDesktop ? 32 : 22,
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Wrap(
                            spacing: 8,
                            runSpacing: 6,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 11,
                                  vertical: 5.5,
                                ),
                                decoration: BoxDecoration(
                                  color: const Color(0xFF0E3325)
                                      .withValues(alpha: 0.64),
                                  borderRadius:
                                      BorderRadius.circular(NovaRadius.pill),
                                  border: Border.all(
                                    color: Colors.white.withValues(alpha: 0.24),
                                  ),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Container(
                                      width: 6,
                                      height: 6,
                                      decoration: const BoxDecoration(
                                        color: Color(0xFF9BE7C4),
                                        shape: BoxShape.circle,
                                      ),
                                    ),
                                    const SizedBox(width: 7),
                                    Text(
                                      l10n.heroIngredient,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w500,
                                        letterSpacing: 0.2,
                                        color: Colors.white,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                          Flexible(
                            child: ConstrainedBox(
                              constraints:
                                  BoxConstraints(maxWidth: copyMaxWidth),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text(
                                    l10n.heroEyebrow,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: NovaTypography.eyebrow(
                                      fontSize: 10.5,
                                      color: const Color(0xFFCDE3D5),
                                    ).copyWith(
                                      letterSpacing: l10n.isKhmer ? 0 : 0.9,
                                    ),
                                  ),
                                  SizedBox(height: isSmallPhone ? 6 : 8),
                                  Text(
                                    l10n.heroHeadline,
                                    maxLines: 3,
                                    overflow: TextOverflow.ellipsis,
                                    style: NovaTypography.displayLarge(
                                      fontSize: headlineSize,
                                      color: Colors.white,
                                      isKhmer: l10n.isKhmer,
                                    ).copyWith(
                                      fontWeight: FontWeight.w600,
                                      height: l10n.isKhmer ? 1.28 : 1.08,
                                    ),
                                  ),
                                  SizedBox(height: isSmallPhone ? 6 : 10),
                                  Text(
                                    l10n.heroSubtitle,
                                    maxLines: 4,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: isDesktop
                                          ? 14.5
                                          : (isSmallPhone ? 11.5 : 12.0),
                                      height: l10n.isKhmer ? 1.55 : 1.44,
                                      color:
                                          Colors.white.withValues(alpha: 0.88),
                                      fontWeight: FontWeight.w400,
                                    ),
                                  ),
                                  SizedBox(height: isSmallPhone ? 12 : 16),
                                  NovaTapScale(
                                    onTap: onShopNow,
                                    scale: 0.96,
                                    child: Container(
                                      padding: EdgeInsets.symmetric(
                                        horizontal: isSmallPhone ? 16 : 20,
                                        vertical: isSmallPhone ? 10 : 12,
                                      ),
                                      decoration: BoxDecoration(
                                        color: Colors.white,
                                        borderRadius: BorderRadius.circular(
                                          NovaRadius.pill,
                                        ),
                                        boxShadow: NovaShadows.subtle,
                                      ),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Flexible(
                                            child: Text(
                                              l10n.heroCta,
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: const TextStyle(
                                                fontSize: 12.5,
                                                fontWeight: FontWeight.w700,
                                                letterSpacing: 0.1,
                                                color: NovaColors.greenDark,
                                              ),
                                            ),
                                          ),
                                          const SizedBox(width: 6),
                                          const Icon(
                                            Icons.arrow_forward_rounded,
                                            size: 14,
                                            color: NovaColors.greenDark,
                                          ),
                                        ],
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
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

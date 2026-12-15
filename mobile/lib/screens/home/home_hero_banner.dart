import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/animations/app_motion.dart';
import '../../core/config/api_config.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/responsive/responsive_layout.dart';
import '../../core/theme/app_theme.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';

/// Multi-slide editorial hero carousel with lightweight scroll parallax and
/// centered emerald dot indicators matching clinical D2C beauty storefronts.
class HomeHeroBanner extends StatefulWidget {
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
  State<HomeHeroBanner> createState() => _HomeHeroBannerState();
}

class _HomeHeroBannerState extends State<HomeHeroBanner> {
  final PageController _pageCtrl = PageController();
  int _activePage = 0;

  @override
  void dispose() {
    _pageCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final viewportWidth = widget.viewportWidth;
    final screenH = MediaQuery.sizeOf(context).height;
    final reduceMotion = NovaMotion.reduceMotion(context);
    final isDesktop = viewportWidth >= NovaBreakpoints.desktop;
    final isTablet = viewportWidth >= NovaBreakpoints.tablet;
    final isSmallPhone = viewportWidth < 375;

    final heroHeight = isDesktop
        ? 440.0
        : isTablet
            ? 392.0
            : (screenH * 0.40).clamp(318.0, 362.0);

    final copyMaxWidth = isDesktop
        ? 460.0
        : isTablet
            ? 310.0
            : (viewportWidth * 0.44).clamp(156.0, 184.0);

    final headlineSize = isDesktop
        ? 40.0
        : isTablet
            ? 30.0
            : isSmallPhone
                ? 21.0
                : 23.0;

    final hPad = NovaBreakpoints.horizontalPadding(viewportWidth);
    final imgAlignment = isDesktop
        ? const Alignment(0.55, -0.85)
        : isTablet
            ? const Alignment(0.55, -0.88)
            : const Alignment(0.42, -0.95);

    final appState = context.watch<AppState>();
    final remoteHeroBanners = (appState.homeData?.banners ?? const [])
        .where((b) =>
            b.position == 'home_hero' &&
            (b.title.trim().isNotEmpty ||
                !b.showTextOverlay ||
                b.textAlignment == 'image_only') &&
            !(b.imageUrl ?? '').contains('hero-skincare-dev.jpg'))
        .toList();

    final slides = [
      for (final b in remoteHeroBanners)
        (
          badge: (b.highlightText?.trim().isNotEmpty == true)
              ? b.highlightText!.trim()
              : l10n.heroIngredient,
          eyebrow: (b.badgeText?.trim().isNotEmpty == true)
              ? b.badgeText!.trim()
              : l10n.heroEyebrow,
          headline: b.title,
          subtitle: (b.subtitle?.trim().isNotEmpty == true)
              ? b.subtitle!.trim()
              : '',
          cta: (b.ctaLabel?.trim().isNotEmpty == true)
              ? b.ctaLabel!.trim()
              : l10n.heroCta,
          assetPath: 'assets/images/hero-novatrend-skin.jpg',
          networkUrl: (b.imageUrl != null && b.imageUrl!.trim().isNotEmpty)
              ? ApiConfig.resolveRemoteUrl(b.imageUrl!, appState.apiOrigin)
              : null,
          alignment: (b.imageUrl != null && b.imageUrl!.trim().isNotEmpty)
              ? Alignment.center
              : imgAlignment,
          showTextOverlay:
              b.showTextOverlay && b.textAlignment != 'image_only',
          textAlignment: b.textAlignment,
          overlayOpacity: b.overlayOpacity,
        ),
      (
        badge: l10n.heroIngredient,
        eyebrow: l10n.heroEyebrow,
        headline: l10n.heroHeadline,
        subtitle: l10n.heroSubtitle,
        cta: l10n.heroCta,
        assetPath: 'assets/images/hero-novatrend-skin.jpg',
        networkUrl: null as String?,
        alignment: imgAlignment,
        showTextOverlay: true,
        textAlignment: 'left',
        overlayOpacity: 48,
      ),
      (
        badge: l10n.promiseAuthentic,
        eyebrow: l10n.promiseOrigin,
        headline: l10n.isKhmer
            ? 'ទម្លាប់ថែស្បែក\nសម្រាប់រាល់ថ្ងៃ។'
            : 'Curated Routines,\nDelivered Daily.',
        subtitle: l10n.isKhmer
            ? 'រូបមន្តថែរក្សាស្បែកកូរ៉េ និងបារាំងសុទ្ធ ១០០% ផ្ញើជូនទូទាំង ២៥ ខេត្ត-ក្រុង។'
            : 'Batch-verified Korean & French skincare delivered across all 25 Cambodian provinces.',
        cta: l10n.closingCta,
        assetPath: 'assets/images/footer-novatrend-ritual.jpg',
        networkUrl: null as String?,
        alignment: Alignment.centerRight,
        showTextOverlay: true,
        textAlignment: 'left',
        overlayOpacity: 50,
      ),
      (
        badge: l10n.promiseKhqr,
        eyebrow: l10n.promiseDelivery,
        headline: l10n.isKhmer
            ? 'ទូទាត់ ABA KHQR\nរហ័ស និងសុវត្ថិភាព។'
            : 'Targeted Actives,\nInstant KHQR.',
        subtitle: l10n.isKhmer
            ? 'បង់ប្រាក់ភ្លាមៗជាមួយ ABA Mobile ឬស្កេនកូដ KHQR ដោយគ្មានភាពស្មុគស្មាញ។'
            : 'Science-led formulas paired with seamless NBC KHQR verification at checkout.',
        cta: l10n.exploreAll,
        assetPath: 'assets/images/hero-novatrend-skin.jpg',
        networkUrl: null as String?,
        alignment: const Alignment(0.48, -0.78),
        showTextOverlay: true,
        textAlignment: 'left',
        overlayOpacity: 48,
      ),
    ];

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        ClipRect(
          child: SizedBox(
            height: heroHeight,
            width: double.infinity,
            child: PageView.builder(
              controller: _pageCtrl,
              itemCount: slides.length,
              onPageChanged: (idx) {
                if (_activePage != idx) {
                  setState(() => _activePage = idx);
                }
              },
              itemBuilder: (_, i) {
                final slide = slides[i];
                final scrimStrength =
                    (slide.overlayOpacity / 100.0).clamp(0.0, 0.85);
                final isCentered = slide.textAlignment == 'center';
                return GestureDetector(
                  onTap: widget.onShopNow,
                  child: Container(
                    color: NovaColors.greenDark,
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        ValueListenableBuilder<double>(
                          valueListenable: widget.scrollOffset,
                          builder: (_, offset, child) {
                            final shift = reduceMotion
                                ? 0.0
                                : (offset * 0.16).clamp(0.0, 48.0);
                            return Transform.translate(
                              offset: Offset(0, shift),
                              child: Transform.scale(
                                scale: 1.08,
                                alignment: Alignment.topCenter,
                                child: child,
                              ),
                            );
                          },
                          child: slide.networkUrl != null
                              ? NovaNetworkImage(
                                  url: slide.networkUrl!,
                                  fit: BoxFit.cover,
                                  alignment: slide.alignment,
                                )
                              : Image.asset(
                                  slide.assetPath,
                                  fit: BoxFit.cover,
                                  alignment: slide.alignment,
                                  errorBuilder: (_, _, _) =>
                                      Container(color: NovaColors.greenDark),
                                ),
                        ),
                        if (slide.showTextOverlay)
                          DecoratedBox(
                            decoration: BoxDecoration(
                              gradient: isCentered
                                  ? LinearGradient(
                                      begin: Alignment.topCenter,
                                      end: Alignment.bottomCenter,
                                      colors: [
                                        const Color(0xFF0C2E21).withValues(
                                          alpha: (scrimStrength * 0.85)
                                              .clamp(0.15, 0.85),
                                        ),
                                        const Color(0xFF0A241A).withValues(
                                          alpha: (scrimStrength * 1.15)
                                              .clamp(0.25, 0.90),
                                        ),
                                      ],
                                    )
                                  : LinearGradient(
                                      begin: Alignment.centerLeft,
                                      end: Alignment.centerRight,
                                      colors: [
                                        const Color(0xFF0C2E21).withValues(
                                          alpha: (scrimStrength + 0.35)
                                              .clamp(0.25, 0.92),
                                        ),
                                        const Color(0xFF103D2D).withValues(
                                          alpha:
                                              scrimStrength.clamp(0.10, 0.72),
                                        ),
                                        const Color(0xFF103D2D)
                                            .withValues(alpha: 0.08),
                                        Colors.transparent,
                                      ],
                                      stops: isDesktop
                                          ? const [0.0, 0.36, 0.56, 0.78]
                                          : const [0.0, 0.42, 0.60, 0.80],
                                    ),
                            ),
                          ),
                        if (slide.showTextOverlay)
                          Positioned(
                            left: 0,
                            right: 0,
                            bottom: 0,
                            height: 160,
                            child: DecoratedBox(
                              decoration: BoxDecoration(
                                gradient: LinearGradient(
                                  begin: Alignment.bottomCenter,
                                  end: Alignment.topCenter,
                                  colors: [
                                    const Color(0xFF0A241A).withValues(
                                      alpha: (scrimStrength + 0.30)
                                          .clamp(0.22, 0.88),
                                    ),
                                    const Color(0xFF0D2E22).withValues(
                                      alpha: (scrimStrength * 0.6)
                                          .clamp(0.05, 0.45),
                                    ),
                                    Colors.transparent,
                                  ],
                                  stops: const [0.0, 0.55, 1.0],
                                ),
                              ),
                            ),
                          ),
                        if (slide.showTextOverlay)
                          Positioned.fill(
                            child: Align(
                              alignment: Alignment.topCenter,
                              child: ConstrainedBox(
                                constraints: BoxConstraints(
                                  maxWidth: NovaBreakpoints.maxContentWidth(
                                    viewportWidth,
                                  ),
                                ),
                                child: SizedBox(
                                  width: double.infinity,
                                  height: double.infinity,
                                  child: Padding(
                                    padding: EdgeInsets.fromLTRB(
                                      hPad,
                                      isDesktop ? 28 : 18,
                                      hPad,
                                      isDesktop ? 28 : 20,
                                    ),
                                    child: Column(
                                      crossAxisAlignment: isCentered
                                          ? CrossAxisAlignment.center
                                          : CrossAxisAlignment.start,
                                      mainAxisAlignment:
                                          MainAxisAlignment.spaceBetween,
                                      children: [
                                        if (slide.badge.isNotEmpty)
                                          Wrap(
                                            spacing: 8,
                                            runSpacing: 6,
                                            alignment: isCentered
                                                ? WrapAlignment.center
                                                : WrapAlignment.start,
                                            crossAxisAlignment:
                                                WrapCrossAlignment.center,
                                            children: [
                                              Container(
                                                padding:
                                                    const EdgeInsets.symmetric(
                                                  horizontal: 10,
                                                  vertical: 5,
                                                ),
                                                decoration: BoxDecoration(
                                                  color: const Color(0xFF0E3325)
                                                      .withValues(alpha: 0.64),
                                                  borderRadius:
                                                      BorderRadius.circular(
                                                    NovaRadius.button,
                                                  ),
                                                  border: Border.all(
                                                    color: Colors.white
                                                        .withValues(
                                                            alpha: 0.24),
                                                  ),
                                                ),
                                                child: Row(
                                                  mainAxisSize:
                                                      MainAxisSize.min,
                                                  children: [
                                                    Container(
                                                      width: 6,
                                                      height: 6,
                                                      decoration:
                                                          const BoxDecoration(
                                                        color:
                                                            Color(0xFF9BE7C4),
                                                        shape: BoxShape.circle,
                                                      ),
                                                    ),
                                                    const SizedBox(width: 7),
                                                    Text(
                                                      slide.badge,
                                                      maxLines: 1,
                                                      overflow:
                                                          TextOverflow.ellipsis,
                                                      style: const TextStyle(
                                                        fontSize: 11,
                                                        fontWeight:
                                                            FontWeight.w500,
                                                        letterSpacing: 0.2,
                                                        color: Colors.white,
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              ),
                                            ],
                                          )
                                        else
                                          const SizedBox.shrink(),
                                        const SizedBox(height: 10),
                                        Flexible(
                                          child: ConstrainedBox(
                                            constraints: BoxConstraints(
                                              maxWidth: copyMaxWidth,
                                            ),
                                            child: Column(
                                              crossAxisAlignment: isCentered
                                                  ? CrossAxisAlignment.center
                                                  : CrossAxisAlignment.start,
                                              mainAxisSize: MainAxisSize.min,
                                              children: [
                                                if (slide.eyebrow.isNotEmpty) ...[
                                                  Text(
                                                    slide.eyebrow,
                                                    maxLines: 1,
                                                    overflow:
                                                        TextOverflow.ellipsis,
                                                    textAlign: isCentered
                                                        ? TextAlign.center
                                                        : TextAlign.start,
                                                    style: NovaTypography.eyebrow(
                                                      fontSize: 10.5,
                                                      color: const Color(
                                                          0xFFCDE3D5),
                                                    ).copyWith(
                                                      letterSpacing:
                                                          l10n.isKhmer
                                                              ? 0
                                                              : 0.9,
                                                    ),
                                                  ),
                                                  SizedBox(
                                                    height:
                                                        isSmallPhone ? 5 : 7,
                                                  ),
                                                ],
                                                if (slide.headline.isNotEmpty) ...[
                                                  Text(
                                                    slide.headline,
                                                    maxLines: 3,
                                                    overflow:
                                                        TextOverflow.ellipsis,
                                                    textAlign: isCentered
                                                        ? TextAlign.center
                                                        : TextAlign.start,
                                                    style: NovaTypography
                                                        .displayLarge(
                                                      fontSize: headlineSize,
                                                      color: Colors.white,
                                                      isKhmer: l10n.isKhmer,
                                                    ).copyWith(
                                                      fontWeight:
                                                          FontWeight.w600,
                                                      height: l10n.isKhmer
                                                          ? 1.28
                                                          : 1.08,
                                                    ),
                                                  ),
                                                  SizedBox(
                                                    height:
                                                        isSmallPhone ? 6 : 9,
                                                  ),
                                                ],
                                                if (slide.subtitle.isNotEmpty) ...[
                                                  Text(
                                                    slide.subtitle,
                                                    maxLines: 3,
                                                    overflow:
                                                        TextOverflow.ellipsis,
                                                    textAlign: isCentered
                                                        ? TextAlign.center
                                                        : TextAlign.start,
                                                    style: TextStyle(
                                                      fontSize: isDesktop
                                                          ? 14.5
                                                          : (isSmallPhone
                                                              ? 11.5
                                                              : 12.0),
                                                      height: l10n.isKhmer
                                                          ? 1.5
                                                          : 1.42,
                                                      color: Colors.white
                                                          .withValues(
                                                              alpha: 0.88),
                                                      fontWeight:
                                                          FontWeight.w400,
                                                    ),
                                                  ),
                                                  SizedBox(
                                                    height:
                                                        isSmallPhone ? 10 : 14,
                                                  ),
                                                ],
                                                NovaTapScale(
                                                  onTap: widget.onShopNow,
                                                  scale: 0.96,
                                                  child: Container(
                                                    padding: EdgeInsets.symmetric(
                                                      horizontal: isSmallPhone
                                                          ? 14
                                                          : 18,
                                                      vertical:
                                                          isSmallPhone ? 9 : 11,
                                                    ),
                                                    decoration: BoxDecoration(
                                                      color: Colors.white,
                                                      borderRadius:
                                                          BorderRadius.circular(
                                                        NovaRadius.button,
                                                      ),
                                                      boxShadow:
                                                          NovaShadows.subtle,
                                                    ),
                                                    child: Row(
                                                      mainAxisSize:
                                                          MainAxisSize.min,
                                                      children: [
                                                        Flexible(
                                                          child: Text(
                                                            slide.cta,
                                                            maxLines: 1,
                                                            overflow:
                                                                TextOverflow
                                                                    .ellipsis,
                                                            style:
                                                                const TextStyle(
                                                              fontSize: 12.5,
                                                              fontWeight:
                                                                  FontWeight
                                                                      .w700,
                                                              letterSpacing:
                                                                  0.1,
                                                              color: NovaColors
                                                                  .greenDark,
                                                            ),
                                                          ),
                                                        ),
                                                        const SizedBox(
                                                            width: 6),
                                                        const Icon(
                                                          Icons
                                                              .arrow_forward_rounded,
                                                          size: 14,
                                                          color: NovaColors
                                                              .greenDark,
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
              },
            ),
          ),
        ),
        Container(
          width: double.infinity,
          color: NovaColors.bgMain,
          padding: const EdgeInsets.only(top: 10, bottom: 8),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              for (var i = 0; i < slides.length; i++)
                GestureDetector(
                  onTap: () {
                    NovaMotion.hapticSelection();
                    _pageCtrl.animateToPage(
                      i,
                      duration: NovaMotion.duration(
                        context,
                        const Duration(milliseconds: 280),
                      ),
                      curve: NovaMotion.easeOut,
                    );
                  },
                  behavior: HitTestBehavior.opaque,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 5,
                      vertical: 4,
                    ),
                    child: AnimatedContainer(
                      duration: NovaMotion.duration(context, NovaMotion.fast),
                      width: 7.5,
                      height: 7.5,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: _activePage == i
                            ? NovaColors.greenPrimary
                            : Colors.transparent,
                        border: Border.all(
                          color: _activePage == i
                              ? NovaColors.greenPrimary
                              : NovaColors.borderStrong,
                          width: 1.2,
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

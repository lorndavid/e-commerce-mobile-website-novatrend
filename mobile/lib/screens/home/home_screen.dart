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

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final ScrollController _scrollCtrl = ScrollController();
  final ValueNotifier<double> _scrollOffset = ValueNotifier<double>(0);

  @override
  void initState() {
    super.initState();
    _scrollCtrl.addListener(_onScroll);
  }

  void _onScroll() {
    final offset = _scrollCtrl.hasClients ? _scrollCtrl.offset : 0.0;
    if (offset <= 640 || _scrollOffset.value <= 640) {
      _scrollOffset.value = offset.clamp(0.0, 640.0);
    }
  }

  @override
  void dispose() {
    _scrollCtrl.removeListener(_onScroll);
    _scrollCtrl.dispose();
    _scrollOffset.dispose();
    super.dispose();
  }

  void _openProduct(Product product, {required String heroPrefix}) {
    Navigator.of(context).push(
      novaFadeSlideRoute(
        ProductDetailScreen(
          slug: product.slug,
          initialProduct: product,
          heroTag: '$heroPrefix-${product.id}',
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final l10n = NovaStrings.of(context);
    final home = state.homeData;

    return Scaffold(
      backgroundColor: NovaColors.bgWarm,
      appBar: AppBar(
        backgroundColor: NovaColors.bgMain,
        title: const NovaBrandWordmark(),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, color: NovaColors.border),
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 12),
            child: Semantics(
              button: true,
              label: 'Switch currency from ${state.currency}',
              child: Material(
                color: NovaColors.greenSoft,
                shape: StadiumBorder(
                  side: BorderSide(
                    color: NovaColors.greenPrimary.withValues(alpha: 0.18),
                  ),
                ),
                clipBehavior: Clip.antiAlias,
                child: InkWell(
                  onTap: () {
                    NovaMotion.hapticSelection();
                    state.toggleCurrency();
                  },
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 11,
                      vertical: 5,
                    ),
                    child: AnimatedSwitcher(
                      duration: NovaMotion.duration(context, NovaMotion.fast),
                      child: Row(
                        key: ValueKey<String>(state.currency),
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            state.currency == 'KHR' ? '៛' : r'$',
                            style: const TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: NovaColors.greenSecondary,
                            ),
                          ),
                          const SizedBox(width: 4),
                          Text(
                            state.currency,
                            style: const TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.3,
                              color: NovaColors.greenPrimary,
                              fontFeatures: NovaTypography.tabular,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
          const SizedBox(width: 6),
          IconButton(
            tooltip: l10n.searchSkincare,
            icon: const Icon(Icons.search_rounded, size: 22),
            onPressed: () {
              NovaMotion.hapticSelection();
              state.setSelectedTab(1);
            },
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: RefreshIndicator(
        color: NovaColors.greenPrimary,
        backgroundColor: NovaColors.bgMain,
        onRefresh: () => Future.wait([state.loadHome(), state.loadCart()]),
        child: _buildBody(context, state, l10n, home),
      ),
    );
  }

  Widget _buildBody(
    BuildContext context,
    AppState state,
    NovaStrings l10n,
    HomePageData? home,
  ) {
    if (state.homeLoading && home == null) {
      return const NovaHomeSkeleton();
    }

    if (state.homeError != null && home == null) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          const SizedBox(height: 72),
          NovaErrorView(
            message: state.homeError!,
            onRetry: () => state.loadHome(),
          ),
        ],
      );
    }

    final categories = home?.categories ?? const <Category>[];
    final featured = home?.featuredProducts ?? const <Product>[];
    final newArrivals = home?.newArrivals ?? const <Product>[];
    final brands = home?.featuredBrands ?? const <Brand>[];

    return LayoutBuilder(
      builder: (context, constraints) {
        final w = constraints.maxWidth;
        final hPad = NovaBreakpoints.horizontalPadding(w);
        final maxW = NovaBreakpoints.maxContentWidth(w);
        final contentW = (w < maxW ? w : maxW) - hPad * 2;
        final textScale =
            MediaQuery.textScalerOf(context).scale(14) / 14.0;
        final gridCols = NovaBreakpoints.productGridColumns(contentW);
        final gridExtent = NovaBreakpoints.productCardMainAxisExtent(
          contentW,
          columns: gridCols,
          spacing: 12,
          textScale: textScale,
        );
        final carouselCardW = w >= NovaBreakpoints.tablet ? 198.0 : 172.0;
        final carouselHeight = (carouselCardW / 0.88) + (128.0 * textScale.clamp(1.0, 1.35));
        final maxNewCount = w >= NovaBreakpoints.desktop
            ? 8
            : (w >= NovaBreakpoints.tablet ? 6 : 4);

        return ListView(
          controller: _scrollCtrl,
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.only(bottom: 44),
          children: [
            if (state.homeError != null)
              NovaOfflineBanner(onRetry: () => state.loadHome()),

            // 1. Editorial Botanical Hero Banner with subtle parallax & zero bottle overlap
            _EditorialHeroBanner(
              viewportWidth: w,
              scrollOffset: _scrollOffset,
              onShopNow: () {
                NovaMotion.hapticLight();
                state.clearShopFilters();
                state.setSelectedTab(1);
              },
            ),

            // Subtle authenticity ribbon beneath hero
            const _EditorialPromiseBar(),

            // 2. Adaptive Collections Section (editorial cards for 1–3, carousel for 4+)
            if (categories.isNotEmpty)
              NovaMaxWidth(
                maxWidth: maxW,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    NovaSectionHeader(
                      eyebrow: l10n.collectionsEyebrow,
                      title: l10n.collectionsTitle,
                      actionLabel: l10n.viewAll,
                      padding: EdgeInsets.fromLTRB(hPad, 32, hPad, 14),
                      onAction: () {
                        state.clearShopFilters();
                        state.setSelectedTab(1);
                      },
                    ),
                    _CollectionsSection(
                      categories: categories,
                      horizontalPadding: hPad,
                      viewportWidth: w,
                      apiOrigin: state.apiOrigin,
                      onSelect: (slug) {
                        NovaMotion.hapticSelection();
                        state.openShopWithFilters(category: slug);
                      },
                    ),
                  ],
                ),
              ),

            // 3. Best Sellers Horizontal Carousel
            if (featured.isNotEmpty)
              NovaMaxWidth(
                maxWidth: maxW,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    NovaSectionHeader(
                      eyebrow: l10n.bestSellersEyebrow,
                      title: l10n.bestSellersTitle,
                      actionLabel: l10n.shopAll,
                      padding: EdgeInsets.fromLTRB(hPad, 34, hPad, 14),
                      onAction: () {
                        state.clearShopFilters();
                        state.setSelectedTab(1);
                      },
                    ),
                    SizedBox(
                      height: carouselHeight,
                      child: ListView.separated(
                        padding: EdgeInsets.symmetric(horizontal: hPad),
                        scrollDirection: Axis.horizontal,
                        itemCount: featured.length,
                        separatorBuilder: (_, _) => const SizedBox(width: 12),
                        itemBuilder: (_, i) => NovaProductCard(
                          width: carouselCardW,
                          product: featured[i],
                          heroPrefix: 'home-feat',
                          onTap: () => _openProduct(
                            featured[i],
                            heroPrefix: 'home-feat',
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),

            // 4. New Arrivals Responsive Grid
            if (newArrivals.isNotEmpty)
              NovaMaxWidth(
                maxWidth: maxW,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    NovaSectionHeader(
                      eyebrow: l10n.newArrivalsEyebrow,
                      title: l10n.newArrivalsTitle,
                      actionLabel: l10n.seeMore,
                      padding: EdgeInsets.fromLTRB(hPad, 34, hPad, 14),
                      onAction: () {
                        state.clearShopFilters();
                        state.setSelectedTab(1);
                      },
                    ),
                    Padding(
                      padding: EdgeInsets.symmetric(horizontal: hPad),
                      child: GridView.builder(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        itemCount: newArrivals.length > maxNewCount
                            ? maxNewCount
                            : newArrivals.length,
                        gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                          crossAxisCount: gridCols,
                          crossAxisSpacing: 12,
                          mainAxisSpacing: 14,
                          mainAxisExtent: gridExtent,
                        ),
                        itemBuilder: (_, index) => NovaProductCard(
                          product: newArrivals[index],
                          heroPrefix: 'home-new',
                          onTap: () => _openProduct(
                            newArrivals[index],
                            heroPrefix: 'home-new',
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),

            // 5. Featured Partner Brands Editorial Strip
            if (brands.isNotEmpty)
              NovaMaxWidth(
                maxWidth: maxW,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    NovaSectionHeader(
                      eyebrow: l10n.brandsEyebrow,
                      title: l10n.brandsTitle,
                      padding: EdgeInsets.fromLTRB(hPad, 34, hPad, 14),
                    ),
                    SizedBox(
                      height: 66,
                      child: ListView.separated(
                        padding: EdgeInsets.symmetric(horizontal: hPad),
                        scrollDirection: Axis.horizontal,
                        itemCount: brands.length,
                        separatorBuilder: (_, _) => const SizedBox(width: 10),
                        itemBuilder: (_, i) {
                          final b = brands[i];
                          final name = cleanCatalogLabel(b.name);
                          return _BrandEditorialChip(
                            name: name,
                            country: b.country,
                            onTap: () {
                              NovaMotion.hapticSelection();
                              state.openShopWithFilters(brand: b.slug);
                            },
                          );
                        },
                      ),
                    ),
                  ],
                ),
              ),

            // 6. Editorial Closing Ritual Banner
            NovaMaxWidth(
              maxWidth: maxW,
              padding: EdgeInsets.fromLTRB(hPad, 38, hPad, 0),
              child: _ClosingRitualBanner(
                isWide: w >= NovaBreakpoints.tablet,
                onExplore: () {
                  NovaMotion.hapticLight();
                  state.clearShopFilters();
                  state.setSelectedTab(1);
                },
              ),
            ),
          ],
        );
      },
    );
  }
}

class _EditorialHeroBanner extends StatelessWidget {
  const _EditorialHeroBanner({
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
        ? 496.0
        : isTablet
            ? 458.0
            : (screenH * 0.56).clamp(428.0, 486.0);

    // Constrain copy strictly inside the safe left zone so it never touches the
    // model or the serum bottle cap on narrow phones (360–412px).
    final copyMaxWidth = isDesktop
        ? 460.0
        : isTablet
            ? 320.0
            : (viewportWidth * 0.45).clamp(162.0, 192.0);

    final headlineSize = isDesktop
        ? 42.0
        : isTablet
            ? 34.0
            : isSmallPhone
                ? 23.0
                : 25.5;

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
            // Background studio photo with lightweight GPU parallax
            ValueListenableBuilder<double>(
              valueListenable: scrollOffset,
              builder: (_, offset, child) {
                final shift = reduceMotion ? 0.0 : (offset * 0.16).clamp(0.0, 48.0);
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

            // Left readability gradient — fades smoothly before the serum bottle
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

            // Gentle bottom edge scrim for ingredient tag legibility
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              height: 112,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.bottomCenter,
                    end: Alignment.topCenter,
                    colors: [
                      const Color(0xFF0A241A).withValues(alpha: 0.78),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            ),

            // Editorial Content Layer — strictly pinned to the left margin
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
                        isDesktop ? 44 : 26,
                        hPad,
                        isDesktop ? 32 : 20,
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                  // Top Eyebrow + Headline + Subtitle + CTA
                  Flexible(
                    child: ConstrainedBox(
                      constraints: BoxConstraints(maxWidth: copyMaxWidth),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            l10n.heroEyebrow,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: NovaTypography.eyebrow(
                              fontSize: 10,
                              color: const Color(0xFFCDE3D5),
                            ).copyWith(letterSpacing: l10n.isKhmer ? 0 : 1.6),
                          ),
                          SizedBox(height: isSmallPhone ? 8 : 12),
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
                              height: l10n.isKhmer ? 1.28 : 1.09,
                            ),
                          ),
                          SizedBox(height: isSmallPhone ? 8 : 14),
                          Text(
                            l10n.heroSubtitle,
                            maxLines: 3,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: isDesktop
                                  ? 14.5
                                  : (isSmallPhone ? 12 : 12.8),
                              height: l10n.isKhmer ? 1.55 : 1.48,
                              color: Colors.white.withValues(alpha: 0.84),
                              fontWeight: FontWeight.w400,
                            ),
                          ),
                          SizedBox(height: isSmallPhone ? 14 : 22),
                          NovaTapScale(
                            onTap: onShopNow,
                            scale: 0.96,
                            child: Container(
                              padding: EdgeInsets.symmetric(
                                horizontal: isSmallPhone ? 15 : 20,
                                vertical: isSmallPhone ? 10 : 12.5,
                              ),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                borderRadius:
                                    BorderRadius.circular(NovaRadius.pill),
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
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w700,
                                        letterSpacing: 0.6,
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
                  const SizedBox(height: 12),

                  // Bottom restrained ingredient badge
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 11,
                      vertical: 6,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFF0E3325).withValues(alpha: 0.62),
                      borderRadius: BorderRadius.circular(NovaRadius.pill),
                      border: Border.all(
                        color: Colors.white.withValues(alpha: 0.22),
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
                        Flexible(
                          child: Text(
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
                        ),
                      ],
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

class _EditorialPromiseBar extends StatelessWidget {
  const _EditorialPromiseBar();

  @override
  Widget build(BuildContext context) {
    const items = [
      (Icons.verified_outlined, 'Batch verified'),
      (Icons.spa_outlined, 'Korean & French'),
      (Icons.qr_code_2_rounded, 'ABA KHQR'),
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

/// Adaptive Collections section:
/// - 1–3 categories: large editorial photography cards in a balanced grid (zero dead whitespace)
/// - 4+ categories: sleek horizontal editorial carousel
class _CollectionsSection extends StatelessWidget {
  const _CollectionsSection({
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
        // Balanced 2-up top row + 1 wide featured bottom card on phones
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

    // 4+ categories: refined horizontal editorial card strip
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

class _BrandEditorialChip extends StatelessWidget {
  const _BrandEditorialChip({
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

class _ClosingRitualBanner extends StatelessWidget {
  const _ClosingRitualBanner({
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
                      style: NovaTypography.wordmark(
                        fontSize: isWide ? 36 : 30,
                        color: Colors.white,
                        letterSpacing: l10n.isKhmer ? 0 : 1.4,
                      ),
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
                            fontSize: 11.5,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 0.7,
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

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
import 'home_hero_banner.dart';
import 'home_sections.dart';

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
            padding: const EdgeInsets.symmetric(vertical: 11),
            child: Semantics(
              button: true,
              label: state.language == 'km'
                  ? 'ប្តូរភាសារវាង អង់គ្លេស និង ខ្មែរ'
                  : 'Switch app language between English and Khmer',
              child: Container(
                padding: const EdgeInsets.all(2.5),
                decoration: BoxDecoration(
                  color: NovaColors.bgSoft,
                  borderRadius: BorderRadius.circular(NovaRadius.pill),
                  border: Border.all(color: NovaColors.border),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    _HeaderLangOption(
                      label: 'EN',
                      active: state.language != 'km',
                      isKhmerLabel: false,
                      onTap: () {
                        if (state.language != 'en') {
                          NovaMotion.hapticSelection();
                          state.setLanguage('en');
                        }
                      },
                    ),
                    _HeaderLangOption(
                      label: 'ខ្មែរ',
                      active: state.language == 'km',
                      isKhmerLabel: true,
                      onTap: () {
                        if (state.language != 'km') {
                          NovaMotion.hapticSelection();
                          state.setLanguage('km');
                        }
                      },
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(width: 2),
          if (state.isAuthenticated)
            Stack(
              clipBehavior: Clip.none,
              children: [
                IconButton(
                  tooltip: l10n.wishlistTitle,
                  icon: Icon(
                    state.wishlist.isNotEmpty
                        ? Icons.favorite_rounded
                        : Icons.favorite_border_rounded,
                    size: 21,
                    color: state.wishlist.isNotEmpty
                        ? NovaColors.abaRed
                        : NovaColors.inkPrimary,
                  ),
                  onPressed: () {
                    NovaMotion.hapticSelection();
                    state.setSelectedTab(4);
                  },
                ),
                if (state.wishlist.isNotEmpty)
                  Positioned(
                    right: 7,
                    top: 8,
                    child: Container(
                      width: 8,
                      height: 8,
                      decoration: const BoxDecoration(
                        color: NovaColors.abaRed,
                        shape: BoxShape.circle,
                      ),
                    ),
                  ),
              ],
            ),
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
        final textScale = MediaQuery.textScalerOf(context).scale(14) / 14.0;
        final gridCols = NovaBreakpoints.productGridColumns(contentW);
        final gridExtent = NovaBreakpoints.productCardMainAxisExtent(
          contentW,
          columns: gridCols,
          spacing: 12,
          textScale: textScale,
        );
        final carouselCardW = w >= NovaBreakpoints.tablet ? 198.0 : 172.0;
        final carouselHeight =
            (carouselCardW / 0.88) + (142.0 * textScale.clamp(1.0, 1.35));
        final recentlyViewed = state.recentlyViewedProducts;
        final maxNewCount = w >= NovaBreakpoints.desktop
            ? 8
            : (w >= NovaBreakpoints.tablet ? 6 : 4);

        return ListView(
          controller: _scrollCtrl,
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.only(bottom: 44),
          children: [
            if (state.homeError != null ||
                (state.isShowingCachedHome && !state.homeLoading))
              NovaOfflineBanner(onRetry: () => state.loadHome()),
            HomeHeroBanner(
              viewportWidth: w,
              scrollOffset: _scrollOffset,
              onShopNow: () {
                NovaMotion.hapticLight();
                state.clearShopFilters();
                state.setSelectedTab(1);
              },
            ),
            const HomePromiseBar(),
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
                    HomeCollectionsSection(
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
            NovaMaxWidth(
              maxWidth: maxW,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  NovaSectionHeader(
                    eyebrow: l10n.skinConcernsEyebrow,
                    title: l10n.skinConcernsTitle,
                    padding: EdgeInsets.fromLTRB(hPad, 28, hPad, 12),
                  ),
                  HomeSkinTypesSection(
                    horizontalPadding: hPad,
                    onSelectSkinType: (skinType) {
                      NovaMotion.hapticSelection();
                      state.openShopWithFilters(skinType: skinType);
                    },
                  ),
                ],
              ),
            ),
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
            if (recentlyViewed.isNotEmpty)
              NovaMaxWidth(
                maxWidth: maxW,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    NovaSectionHeader(
                      eyebrow: l10n.recentlyViewedEyebrow,
                      title: l10n.recentlyViewedTitle,
                      padding: EdgeInsets.fromLTRB(hPad, 34, hPad, 14),
                    ),
                    SizedBox(
                      height: carouselHeight,
                      child: ListView.separated(
                        padding: EdgeInsets.symmetric(horizontal: hPad),
                        scrollDirection: Axis.horizontal,
                        itemCount: recentlyViewed.length,
                        separatorBuilder: (_, _) => const SizedBox(width: 12),
                        itemBuilder: (_, i) => NovaProductCard(
                          width: carouselCardW,
                          product: recentlyViewed[i],
                          heroPrefix: 'home-recent',
                          onTap: () => _openProduct(
                            recentlyViewed[i],
                            heroPrefix: 'home-recent',
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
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
                      height: 76,
                      child: ListView.separated(
                        padding: EdgeInsets.symmetric(horizontal: hPad),
                        scrollDirection: Axis.horizontal,
                        itemCount: brands.length,
                        separatorBuilder: (_, _) => const SizedBox(width: 10),
                        itemBuilder: (_, i) {
                          final b = brands[i];
                          return HomeBrandChip(
                            name: cleanCatalogLabel(b.name),
                            slug: b.slug,
                            country: b.country,
                            logoUrl: b.logo,
                            apiOrigin: state.apiOrigin,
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
            NovaMaxWidth(
              maxWidth: maxW,
              padding: EdgeInsets.fromLTRB(hPad, 38, hPad, 0),
              child: HomeClosingRitualBanner(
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

class _HeaderLangOption extends StatelessWidget {
  const _HeaderLangOption({
    required this.label,
    required this.active,
    required this.isKhmerLabel,
    required this.onTap,
  });

  final String label;
  final bool active;
  final bool isKhmerLabel;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: NovaMotion.duration(context, NovaMotion.fast),
        padding: EdgeInsets.symmetric(
          horizontal: isKhmerLabel ? 9.5 : 9,
          vertical: isKhmerLabel ? 3.5 : 5,
        ),
        decoration: BoxDecoration(
          color: active ? NovaColors.greenPrimary : Colors.transparent,
          borderRadius: BorderRadius.circular(NovaRadius.pill),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontFamily: isKhmerLabel
                ? NovaTypography.khmerFamily
                : NovaTypography.sansFamily,
            fontFamilyFallback: NovaTypography.khmerFallback,
            fontSize: isKhmerLabel ? 11.5 : 11,
            height: isKhmerLabel ? 1.32 : 1.15,
            fontWeight: FontWeight.w700,
            color: active ? Colors.white : NovaColors.inkSecondary,
          ),
        ),
      ),
    );
  }
}

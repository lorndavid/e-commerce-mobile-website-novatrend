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

    final compactLogo = MediaQuery.sizeOf(context).width < 410;

    return Scaffold(
      backgroundColor: NovaColors.bgMain,
      appBar: AppBar(
        backgroundColor: NovaColors.bgMain,
        titleSpacing: compactLogo ? 14 : 20,
        title: NovaBrandWordmark(compact: compactLogo),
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
                  borderRadius: BorderRadius.circular(NovaRadius.button),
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
          IconButton(
            tooltip: l10n.searchSkincare,
            constraints: const BoxConstraints(minWidth: 36, minHeight: 38),
            padding: const EdgeInsets.symmetric(horizontal: 6),
            icon: const Icon(Icons.search_rounded, size: 22),
            onPressed: () {
              NovaMotion.hapticSelection();
              state.setSelectedTab(1);
            },
          ),
          Stack(
            clipBehavior: Clip.none,
            children: [
              IconButton(
                tooltip: l10n.wishlistTitle,
                constraints: const BoxConstraints(minWidth: 36, minHeight: 38),
                padding: const EdgeInsets.symmetric(horizontal: 6),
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
                  if (!state.isAuthenticated) {
                    ScaffoldMessenger.of(context)
                      ..hideCurrentSnackBar()
                      ..showSnackBar(
                        SnackBar(
                          content: Text(l10n.signInForWishlist),
                          duration: const Duration(seconds: 2),
                        ),
                      );
                  }
                  state.setSelectedTab(4);
                },
              ),
              if (state.wishlist.isNotEmpty)
                Positioned(
                  right: 5,
                  top: 7,
                  child: Container(
                    width: 7.5,
                    height: 7.5,
                    decoration: const BoxDecoration(
                      color: NovaColors.abaRed,
                      shape: BoxShape.circle,
                    ),
                  ),
                ),
            ],
          ),
          Stack(
            clipBehavior: Clip.none,
            children: [
              IconButton(
                tooltip: l10n.navBag,
                constraints: const BoxConstraints(minWidth: 36, minHeight: 38),
                padding: const EdgeInsets.symmetric(horizontal: 6),
                icon: const Icon(Icons.shopping_bag_outlined, size: 21),
                onPressed: () {
                  NovaMotion.hapticSelection();
                  state.setSelectedTab(2);
                },
              ),
              if (state.cartCount > 0)
                Positioned(
                  right: 3,
                  top: 5,
                  child: Container(
                    constraints: const BoxConstraints(
                      minWidth: 15,
                      minHeight: 15,
                    ),
                    padding: const EdgeInsets.symmetric(horizontal: 3.5),
                    decoration: BoxDecoration(
                      color: NovaColors.greenPrimary,
                      borderRadius: BorderRadius.circular(99),
                    ),
                    alignment: Alignment.center,
                    child: Text(
                      state.cartCount > 9 ? '9+' : '${state.cartCount}',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 9,
                        fontWeight: FontWeight.w700,
                        height: 1.0,
                      ),
                    ),
                  ),
                ),
            ],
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

    final categories = home?.flattenedCategories ?? const <Category>[];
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
        final carouselHeight = NovaBreakpoints.productCarouselCardHeight(
          carouselCardW,
          textScale: textScale,
          isKhmer: l10n.isKhmer,
        );
        final recentlyViewed = state.recentlyViewedProducts;
        final catalogById = <int, Product>{};
        for (final p in featured) {
          catalogById[p.id] = p;
        }
        for (final p in newArrivals) {
          catalogById.putIfAbsent(p.id, () => p);
        }
        for (final p in state.cachedProducts) {
          catalogById.putIfAbsent(p.id, () => p);
        }
        final ingredientCatalogPool = catalogById.values.toList();
        final maxNewCount = w >= NovaBreakpoints.desktop
            ? 8
            : (w >= NovaBreakpoints.tablet ? 6 : 4);

        final remoteSections = home?.cms?.homeSections ?? const [];
        final orderedSections = remoteSections.isNotEmpty
            ? remoteSections.where((s) => s.visible).toList()
            : const <HomeSectionConfig>[
                HomeSectionConfig(key: 'hero'),
                HomeSectionConfig(key: 'promise'),
                HomeSectionConfig(key: 'routine_rail'),
                HomeSectionConfig(key: 'best_sellers'),
                HomeSectionConfig(key: 'new_arrivals'),
                HomeSectionConfig(key: 'recently_viewed'),
                HomeSectionConfig(key: 'product_types'),
                HomeSectionConfig(key: 'ingredients'),
                HomeSectionConfig(key: 'skin_concerns'),
                HomeSectionConfig(key: 'brands'),
              ];

        final announcementCopy = l10n.isKhmer
            ? ((home?.cms?.announcementTextKm.trim().isNotEmpty == true)
                ? home!.cms!.announcementTextKm.trim()
                : (home?.cms?.announcementText.trim() ?? ''))
            : (home?.cms?.announcementText.trim() ?? '');

        Widget? buildSection(HomeSectionConfig cfg) {
          switch (cfg.key) {
            case 'hero':
              return Column(
                key: const ValueKey('sec-hero'),
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (categories.isNotEmpty || featured.isNotEmpty)
                    NovaMaxWidth(
                      maxWidth: maxW,
                      child: HomeStoryCategoryStrip(
                        categories: categories,
                        horizontalPadding: hPad,
                        apiOrigin: state.apiOrigin,
                        onSelectAll: () {
                          NovaMotion.hapticSelection();
                          state.clearShopFilters();
                          state.setSelectedTab(1);
                        },
                        onSelectCategory: (slug) {
                          NovaMotion.hapticSelection();
                          state.openShopWithFilters(category: slug);
                        },
                        onSelectSkinType: (skinType) {
                          NovaMotion.hapticSelection();
                          state.openShopWithFilters(skinType: skinType);
                        },
                      ),
                    ),
                  HomeHeroBanner(
                    viewportWidth: w,
                    scrollOffset: _scrollOffset,
                    onShopNow: () {
                      NovaMotion.hapticLight();
                      state.clearShopFilters();
                      state.setSelectedTab(1);
                    },
                  ),
                ],
              );

            case 'promise':
              return const HomePromiseBar(key: ValueKey('sec-promise'));

            case 'routine_rail':
              if (categories.isEmpty) return null;
              return NovaMaxWidth(
                key: const ValueKey('sec-routine'),
                maxWidth: maxW,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    NovaSectionHeader(
                      eyebrow: cfg.subtitle.trim().isNotEmpty
                          ? cfg.subtitle.trim()
                          : l10n.collectionsEyebrow,
                      title: cfg.title.trim().isNotEmpty
                          ? cfg.title.trim()
                          : (categories.length >= 4
                              ? l10n.shopByCategoryTitle
                              : l10n.collectionsTitle),
                      actionLabel: l10n.viewAll,
                      padding: EdgeInsets.fromLTRB(hPad, 30, hPad, 14),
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
              );

            case 'best_sellers':
              if (featured.isEmpty) return null;
              return NovaMaxWidth(
                key: const ValueKey('sec-best'),
                maxWidth: maxW,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    NovaSectionHeader(
                      eyebrow: cfg.subtitle.trim().isNotEmpty
                          ? cfg.subtitle.trim()
                          : l10n.bestSellersEyebrow,
                      title: cfg.title.trim().isNotEmpty
                          ? cfg.title.trim()
                          : l10n.bestSellersTitle,
                      padding: EdgeInsets.fromLTRB(hPad, 32, hPad, 14),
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
                    const SizedBox(height: 16),
                    HomeExploreButton(
                      label: l10n.exploreAll,
                      onTap: () {
                        NovaMotion.hapticSelection();
                        state.clearShopFilters();
                        state.setSelectedTab(1);
                      },
                    ),
                  ],
                ),
              );

            case 'new_arrivals':
              if (newArrivals.isEmpty) return null;
              return NovaMaxWidth(
                key: const ValueKey('sec-new'),
                maxWidth: maxW,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    NovaSectionHeader(
                      eyebrow: cfg.subtitle.trim().isNotEmpty
                          ? cfg.subtitle.trim()
                          : l10n.newArrivalsEyebrow,
                      title: cfg.title.trim().isNotEmpty
                          ? cfg.title.trim()
                          : l10n.newArrivalsTitle,
                      padding: EdgeInsets.fromLTRB(hPad, 32, hPad, 14),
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
                    const SizedBox(height: 16),
                    HomeExploreButton(
                      label: l10n.exploreAll,
                      onTap: () {
                        NovaMotion.hapticSelection();
                        state.clearShopFilters();
                        state.setSelectedTab(1);
                      },
                    ),
                  ],
                ),
              );

            case 'recently_viewed':
              if (recentlyViewed.isEmpty) return null;
              return NovaMaxWidth(
                key: const ValueKey('sec-recent'),
                maxWidth: maxW,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    NovaSectionHeader(
                      eyebrow: cfg.subtitle.trim().isNotEmpty
                          ? cfg.subtitle.trim()
                          : l10n.recentlyViewedEyebrow,
                      title: cfg.title.trim().isNotEmpty
                          ? cfg.title.trim()
                          : l10n.recentlyViewedTitle,
                      padding: EdgeInsets.fromLTRB(hPad, 32, hPad, 14),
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
              );

            case 'product_types':
              if (ingredientCatalogPool.length < 2) return null;
              return NovaMaxWidth(
                key: const ValueKey('sec-types'),
                maxWidth: maxW,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    NovaSectionHeader(
                      title: cfg.title.trim().isNotEmpty
                          ? cfg.title.trim()
                          : l10n.shopByProductTypeTitle,
                      padding: EdgeInsets.fromLTRB(hPad, 32, hPad, 6),
                    ),
                    HomeProductTypeSection(
                      catalogProducts: ingredientCatalogPool,
                      horizontalPadding: hPad,
                      cardWidth: carouselCardW,
                      carouselHeight: carouselHeight,
                      onOpenProduct: (p) =>
                          _openProduct(p, heroPrefix: 'home-type'),
                      onExploreCategory: (slug) {
                        NovaMotion.hapticSelection();
                        if (slug != null && slug.isNotEmpty) {
                          state.openShopWithFilters(category: slug);
                        } else {
                          state.clearShopFilters();
                          state.setSelectedTab(1);
                        }
                      },
                    ),
                  ],
                ),
              );

            case 'ingredients':
              if (ingredientCatalogPool.length < 2) return null;
              return NovaMaxWidth(
                key: const ValueKey('sec-ingredients'),
                maxWidth: maxW,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    NovaSectionHeader(
                      title: cfg.title.trim().isNotEmpty
                          ? cfg.title.trim()
                          : l10n.shopByIngredientsTitle,
                      padding: EdgeInsets.fromLTRB(hPad, 32, hPad, 6),
                    ),
                    HomeIngredientsSection(
                      catalogProducts: ingredientCatalogPool,
                      horizontalPadding: hPad,
                      cardWidth: carouselCardW,
                      carouselHeight: carouselHeight,
                      onOpenProduct: (p) =>
                          _openProduct(p, heroPrefix: 'home-ing'),
                      onExploreAll: () {
                        NovaMotion.hapticSelection();
                        state.clearShopFilters();
                        state.setSelectedTab(1);
                      },
                    ),
                  ],
                ),
              );

            case 'skin_concerns':
              return NovaMaxWidth(
                key: const ValueKey('sec-concerns'),
                maxWidth: maxW,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    NovaSectionHeader(
                      title: cfg.title.trim().isNotEmpty
                          ? cfg.title.trim()
                          : l10n.shopByConcernTitle,
                      padding: EdgeInsets.fromLTRB(hPad, 30, hPad, 12),
                    ),
                    HomeConcernsCarousel(
                      horizontalPadding: hPad,
                      apiOrigin: state.apiOrigin,
                      onSelectSkinType: (skinType) {
                        NovaMotion.hapticSelection();
                        state.openShopWithFilters(skinType: skinType);
                      },
                    ),
                  ],
                ),
              );

            case 'brands':
              if (brands.isEmpty) return null;
              return NovaMaxWidth(
                key: const ValueKey('sec-brands'),
                maxWidth: maxW,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    NovaSectionHeader(
                      eyebrow: cfg.subtitle.trim().isNotEmpty
                          ? cfg.subtitle.trim()
                          : l10n.brandsEyebrow,
                      title: cfg.title.trim().isNotEmpty
                          ? cfg.title.trim()
                          : l10n.brandsTitle,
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
              );

            default:
              return null;
          }
        }

        return ListView(
          controller: _scrollCtrl,
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.only(bottom: 44),
          children: [
            if (state.homeError != null ||
                (state.isShowingCachedHome && !state.homeLoading))
              NovaOfflineBanner(onRetry: () => state.loadHome()),
            if (announcementCopy.isNotEmpty)
              Container(
                width: double.infinity,
                color: NovaColors.greenDark,
                padding: EdgeInsets.symmetric(horizontal: hPad, vertical: 7),
                child: Text(
                  announcementCopy,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  textAlign: TextAlign.center,
                  style: NovaTypography.bodySmall(
                    color: Colors.white,
                    isKhmer: l10n.isKhmer,
                  ).copyWith(fontSize: 11, fontWeight: FontWeight.w500),
                ),
              ),
            for (final sec in orderedSections) ?buildSection(sec),
            NovaMaxWidth(
              maxWidth: maxW,
              padding: EdgeInsets.fromLTRB(hPad, 38, hPad, 0),
              child: HomeClosingRitualBanner(
                isWide: w >= NovaBreakpoints.tablet,
                cmsTag: home?.cms?.closingTag,
                cmsHeadline: home?.cms?.closingHeadline,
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
          borderRadius: BorderRadius.circular(NovaRadius.clinical),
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

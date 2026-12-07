import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/catalog_models.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';
import '../product/product_detail_screen.dart';

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  void _openProduct(BuildContext context, Product product) {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => ProductDetailScreen(
          slug: product.slug,
          initialProduct: product,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final home = state.homeData;

    return Scaffold(
      appBar: AppBar(
        title: const NovaBrandWordmark(),
        actions: [
          InkWell(
            borderRadius: BorderRadius.circular(999),
            onTap: () => state.toggleCurrency(),
            child: Container(
              margin: const EdgeInsets.symmetric(vertical: 12),
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: NovaColors.greenSoft,
                borderRadius: BorderRadius.circular(999),
                border: Border.all(color: NovaColors.greenPrimary.withValues(alpha: 0.25)),
              ),
              child: Text(
                state.currency,
                style: const TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  color: NovaColors.greenPrimary,
                ),
              ),
            ),
          ),
          IconButton(
            tooltip: 'Search Skincare',
            icon: const Icon(Icons.search_rounded),
            onPressed: () => state.setSelectedTab(1),
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: RefreshIndicator(
        color: NovaColors.greenPrimary,
        onRefresh: () => Future.wait([state.loadHome(), state.loadCart()]),
        child: _buildBody(context, state, home),
      ),
    );
  }

  Widget _buildBody(BuildContext context, AppState state, HomePageData? home) {
    if (state.homeLoading && home == null) {
      return const Center(
        child: CircularProgressIndicator(color: NovaColors.greenPrimary),
      );
    }

    if (state.homeError != null && home == null) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          const SizedBox(height: 80),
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

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.only(bottom: 32),
      children: [
        // 1. Exact NovaTrend Skin Editorial Hero Banner (same pattern & left-facing studio visual)
        _EditorialHeroBanner(
          onShopNow: () => state.setSelectedTab(1),
        ),

        // 2. Categories Strip
        if (categories.isNotEmpty) ...[
          _SectionHeader(
            eyebrow: 'CURATED ROUTINES',
            title: 'OUR COLLECTIONS',
            actionLabel: 'View All',
            onAction: () {
              state.clearShopFilters();
              state.setSelectedTab(1);
            },
          ),
          SizedBox(
            height: 118,
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              scrollDirection: Axis.horizontal,
              itemCount: categories.length,
              separatorBuilder: (_, __) => const SizedBox(width: 12),
              itemBuilder: (context, index) {
                final cat = categories[index];
                final imgUrl = resolveCategoryImageUrl(
                  cat.slug,
                  backendUrl: cat.image,
                  activeOrigin: state.apiOrigin,
                );
                return GestureDetector(
                  onTap: () => state.openShopWithFilters(category: cat.slug),
                  child: SizedBox(
                    width: 84,
                    child: Column(
                      children: [
                        Container(
                          width: 72,
                          height: 72,
                          padding: const EdgeInsets.all(2.5),
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: NovaColors.greenPrimary.withValues(alpha: 0.28),
                              width: 1.5,
                            ),
                          ),
                          child: ClipOval(
                            child: NovaNetworkImage(url: imgUrl),
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          cat.name,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            height: 1.15,
                            color: NovaColors.inkPrimary,
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
        ],

        // 3. Featured Products ("LOVED BY REAL SKIN")
        if (featured.isNotEmpty) ...[
          _SectionHeader(
            eyebrow: 'CLINICAL BEST SELLERS',
            title: 'LOVED BY REAL SKIN',
            actionLabel: 'Shop All',
            onAction: () {
              state.clearShopFilters();
              state.setSelectedTab(1);
            },
          ),
          SizedBox(
            height: 292,
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              scrollDirection: Axis.horizontal,
              itemCount: featured.length,
              separatorBuilder: (_, __) => const SizedBox(width: 12),
              itemBuilder: (context, i) => NovaProductCard(
                width: 178,
                product: featured[i],
                onTap: () => _openProduct(context, featured[i]),
              ),
            ),
          ),
        ],

        // 4. Live New Arrivals Grid (automatically syncs products added from Admin Dashboard)
        if (newArrivals.isNotEmpty) ...[
          _SectionHeader(
            eyebrow: 'FRESH FROM OUR CATALOG',
            title: 'NEW ARRIVALS',
            actionLabel: 'See More',
            onAction: () {
              state.clearShopFilters();
              state.setSelectedTab(1);
            },
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: GridView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: newArrivals.length > 4 ? 4 : newArrivals.length,
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 2,
                crossAxisSpacing: 12,
                mainAxisSpacing: 12,
                childAspectRatio: 0.62,
              ),
              itemBuilder: (context, index) => NovaProductCard(
                product: newArrivals[index],
                onTap: () => _openProduct(context, newArrivals[index]),
              ),
            ),
          ),
        ],

        // 5. Featured Brands Strip
        if (brands.isNotEmpty) ...[
          const _SectionHeader(
            eyebrow: 'AUTHENTIC PARTNER LABS',
            title: 'FEATURED BRANDS',
          ),
          SizedBox(
            height: 52,
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              scrollDirection: Axis.horizontal,
              itemCount: brands.length,
              separatorBuilder: (_, __) => const SizedBox(width: 10),
              itemBuilder: (context, i) {
                final b = brands[i];
                return ActionChip(
                  backgroundColor: NovaColors.bgSecondary,
                  labelPadding: const EdgeInsets.symmetric(horizontal: 10),
                  label: Text(
                    b.name,
                    style: const TextStyle(
                      fontWeight: FontWeight.w600,
                      color: NovaColors.inkPrimary,
                    ),
                  ),
                  onPressed: () => state.openShopWithFilters(brand: b.slug),
                );
              },
            ),
          ),
        ],

        // 6. Editorial Ritual Banner ("GLOW STARTS HERE")
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 24, 16, 0),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(22),
            child: SizedBox(
              height: 210,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Image.asset(
                    'assets/images/footer-novatrend-ritual.jpg',
                    fit: BoxFit.cover,
                    errorBuilder: (_, __, ___) => Container(color: NovaColors.greenHero),
                  ),
                  Container(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.bottomCenter,
                        end: Alignment.topCenter,
                        colors: [
                          NovaColors.greenDark.withValues(alpha: 0.88),
                          NovaColors.greenDark.withValues(alpha: 0.25),
                        ],
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        Text(
                          'GLOW STARTS HERE',
                          style: NovaTheme.wordmark(
                            fontSize: 32,
                            color: Colors.white,
                            letterSpacing: 0.6,
                          ),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'Batch-verified authentic skincare with instant ABA PayWay checkout & Phnom Penh delivery.',
                          style: TextStyle(
                            color: Colors.white70,
                            fontSize: 12.5,
                            height: 1.4,
                          ),
                        ),
                        const SizedBox(height: 12),
                        ElevatedButton(
                          onPressed: () {
                            state.clearShopFilters();
                            state.setSelectedTab(1);
                          },
                          style: ElevatedButton.styleFrom(
                            backgroundColor: Colors.white,
                            foregroundColor: NovaColors.greenDark,
                            minimumSize: const Size(140, 38),
                          ),
                          child: const Text('SHOP COLLECTION'),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _EditorialHeroBanner extends StatelessWidget {
  const _EditorialHeroBanner({required this.onShopNow});

  final VoidCallback onShopNow;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 396,
      width: double.infinity,
      color: NovaColors.greenHero,
      child: Stack(
        fit: StackFit.expand,
        children: [
          Image.asset(
            'assets/images/hero-novatrend-skin.jpg',
            fit: BoxFit.cover,
            alignment: const Alignment(0.42, -1.0),
            errorBuilder: (_, __, ___) => Container(color: NovaColors.greenHero),
          ),
          // Subtle left & bottom readability scrims matching HomePage.tsx
          Container(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.centerLeft,
                end: Alignment.centerRight,
                colors: [
                  const Color(0xFF0F3828).withValues(alpha: 0.80),
                  const Color(0xFF164A36).withValues(alpha: 0.28),
                  Colors.transparent,
                ],
                stops: const [0.0, 0.54, 1.0],
              ),
            ),
          ),
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            height: 100,
            child: Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.bottomCenter,
                  end: Alignment.topCenter,
                  colors: [
                    const Color(0xFF0B2B1E).withValues(alpha: 0.85),
                    Colors.transparent,
                  ],
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 22, 18, 8),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 230),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'SCIENCE-DRIVEN\nSKINCARE TAILORED\nJUST FOR YOU',
                        style: NovaTheme.wordmark(
                          fontSize: 32,
                          color: Colors.white,
                          height: 0.94,
                        ),
                      ),
                      const SizedBox(height: 14),
                      GestureDetector(
                        onTap: onShopNow,
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: const Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                'SHOP NOW',
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  letterSpacing: 0.8,
                                  color: NovaColors.greenDark,
                                ),
                              ),
                              SizedBox(width: 4),
                              Icon(
                                Icons.arrow_outward_rounded,
                                size: 13,
                                color: NovaColors.greenDark,
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.emergency, size: 12, color: Colors.white),
                        const SizedBox(width: 5),
                        Text(
                          'PANTHENOL (VITAMIN B5)',
                          style: NovaTheme.wordmark(
                            fontSize: 15,
                            color: Colors.white,
                            letterSpacing: 0.4,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 2),
                    const Text(
                      'Soothes irritation & hydrates sensitive skin.',
                      style: TextStyle(fontSize: 11, color: Colors.white70),
                    ),
                    const SizedBox(height: 6),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: Alignment.centerLeft,
                      child: Text(
                        'NOVATREND SKIN',
                        style: NovaTheme.wordmark(
                          fontSize: 52,
                          color: NovaColors.greenSoft.withValues(alpha: 0.96),
                          letterSpacing: 1.5,
                          height: 0.94,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SectionHeader extends StatelessWidget {
  const _SectionHeader({
    required this.eyebrow,
    required this.title,
    this.actionLabel,
    this.onAction,
  });

  final String eyebrow;
  final String title;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 22, 16, 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  eyebrow,
                  style: const TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 1.2,
                    color: NovaColors.greenSecondary,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  title,
                  style: NovaTheme.display(fontSize: 20),
                ),
              ],
            ),
          ),
          if (actionLabel != null && onAction != null)
            TextButton(
              onPressed: onAction,
              style: TextButton.styleFrom(
                foregroundColor: NovaColors.greenPrimary,
                padding: const EdgeInsets.symmetric(horizontal: 8),
              ),
              child: Text(
                actionLabel!,
                style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600),
              ),
            ),
        ],
      ),
    );
  }
}

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import '../../core/animations/app_motion.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/responsive/responsive_layout.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/file_export_helper.dart';
import '../../core/utils/formatters.dart';
import '../../models/catalog_models.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';

class ProductDetailScreen extends StatefulWidget {
  const ProductDetailScreen({
    super.key,
    required this.slug,
    this.initialProduct,
    this.heroTag,
  });

  final String slug;
  final Product? initialProduct;
  final String? heroTag;

  @override
  State<ProductDetailScreen> createState() => _ProductDetailScreenState();
}

class _ProductDetailScreenState extends State<ProductDetailScreen> {
  Product? _product;
  ProductVariant? _selectedVariant;
  int _quantity = 1;
  bool _loading = true;
  bool _adding = false;
  bool _recordedView = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _product = widget.initialProduct;
    _selectedVariant = _product?.defaultVariant;
    if (_product != null) {
      _recordedView = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && _product != null) {
          context.read<AppState>().recordRecentlyViewed(_product!);
        }
      });
    }
    _loadLatestProduct();
  }

  Future<void> _loadLatestProduct() async {
    try {
      final state = context.read<AppState>();
      final fresh = await state.repository.getProductBySlug(widget.slug);
      if (!mounted) return;
      if (!_recordedView) {
        _recordedView = true;
        state.recordRecentlyViewed(fresh);
      } else {
        state.registerCatalogProducts([fresh]);
      }
      setState(() {
        _product = fresh;
        _selectedVariant = fresh.variants.isEmpty
            ? null
            : fresh.variants.firstWhere(
                (v) => v.id == _selectedVariant?.id,
                orElse: () => fresh.defaultVariant ?? fresh.variants.first,
              );
        _error = null;
      });
    } catch (e) {
      if (!mounted) return;
      if (_product == null) {
        setState(() => _error = e.toString());
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _addToBag() async {
    final variant = _selectedVariant;
    if (variant == null || !variant.inStock || _adding) return;

    NovaMotion.hapticMedium();
    setState(() => _adding = true);
    try {
      await context.read<AppState>().addToCart(variant.id, quantity: _quantity);
      if (!mounted) return;
      final l10n = NovaStrings.of(context);
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            content: Text(
              'Added $_quantity × ${cleanCatalogLabel(_product?.name)} to bag',
            ),
            duration: const Duration(seconds: 3),
            action: SnackBarAction(
              label: l10n.viewBag,
              textColor: const Color(0xFF9BE7C4),
              onPressed: () {
                Navigator.of(context).popUntil((r) => r.isFirst);
                context.read<AppState>().setSelectedTab(2);
              },
            ),
          ),
        );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(cleanCatalogLabel(e.toString())),
          backgroundColor: NovaColors.danger,
        ),
      );
    } finally {
      if (mounted) setState(() => _adding = false);
    }
  }

  Future<void> _shareProduct(Product product, ProductVariant? variant) async {
    NovaMotion.hapticSelection();
    final state = context.read<AppState>();
    final l10n = NovaStrings.of(context);
    final brand = cleanCatalogLabel(product.brand?.name);
    final name = cleanCatalogLabel(product.name);
    final price = state.formatPrice(
      pair: variant?.pricing,
      usdAmount: variant?.effectivePrice,
    );
    final text = '${brand.isNotEmpty ? '$brand — ' : ''}$name ($price)\n'
        'NovaTrend Skin · ${product.slug}';
    final shared = await sharePlainText(text: text, subject: name);
    if (!shared) {
      await Clipboard.setData(ClipboardData(text: text));
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            content: Text(l10n.linkCopiedToShare),
            duration: const Duration(seconds: 2),
          ),
        );
    }
  }

  Future<void> _toggleWishlist(Product product, ProductVariant? variant) async {
    NovaMotion.hapticSelection();
    final state = context.read<AppState>();
    if (!state.isAuthenticated) {
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            content: Text(NovaStrings.of(context).signInForWishlist),
            duration: const Duration(seconds: 2),
          ),
        );
      return;
    }
    try {
      await state.toggleWishlist(product.id, variantId: variant?.id);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(cleanCatalogLabel(e.toString()))),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final l10n = NovaStrings.of(context);
    final product = _product;

    if (product == null && _loading) {
      return Scaffold(
        backgroundColor: NovaColors.bgMain,
        appBar: AppBar(),
        body: const NovaPdpSkeleton(),
      );
    }

    if (product == null) {
      return Scaffold(
        backgroundColor: NovaColors.bgMain,
        appBar: AppBar(),
        body: NovaErrorView(
          message: _error ?? l10n.productUnavailable,
          onRetry: _loadLatestProduct,
        ),
      );
    }

    final variant = _selectedVariant ?? product.defaultVariant;
    final inStock = variant?.inStock ?? false;
    final maxQty = (variant?.availableQuantity ?? 0).clamp(1, 50);
    final galleryUrls = resolveProductGalleryUrls(
      product,
      preferredVariantId: variant?.id,
      activeOrigin: state.apiOrigin,
    );
    final wishlisted = state.isInWishlist(product.id);
    final productName = cleanCatalogLabel(product.name);
    final brandName = cleanCatalogLabel(product.brand?.name);
    final discountPct = computeDiscountPercent(
      sellingPrice: variant?.sellingPrice,
      salePrice: variant?.salePrice,
    );
    final unitUsd = double.tryParse(variant?.effectivePrice ?? '0') ?? 0.0;
    final lineUsd = (unitUsd * _quantity).toStringAsFixed(2);

    final detailsColumn = _buildDetailsColumn(
      context: context,
      l10n: l10n,
      product: product,
      variant: variant,
      brandName: brandName,
      productName: productName,
      inStock: inStock,
      maxQty: maxQty,
      discountPct: discountPct,
    );

    return Scaffold(
      backgroundColor: NovaColors.bgMain,
      body: LayoutBuilder(
        builder: (context, constraints) {
          final isDesktop = constraints.maxWidth >= NovaBreakpoints.desktop;

          if (isDesktop) {
            return Column(
              children: [
                AppBar(
                  backgroundColor: NovaColors.bgMain,
                  title: Text(brandName.isNotEmpty ? brandName : productName),
                  bottom: const PreferredSize(
                    preferredSize: Size.fromHeight(1),
                    child: Divider(height: 1),
                  ),
                  actions: [
                    IconButton(
                      tooltip: 'Share product',
                      icon: const Icon(Icons.share_outlined, size: 20),
                      onPressed: () => _shareProduct(product, variant),
                    ),
                    IconButton(
                      tooltip: wishlisted
                          ? 'Remove from wishlist'
                          : 'Save to wishlist',
                      icon: Icon(
                        wishlisted
                            ? Icons.favorite_rounded
                            : Icons.favorite_border_rounded,
                        color: wishlisted
                            ? NovaColors.abaRed
                            : NovaColors.inkPrimary,
                      ),
                      onPressed: () => _toggleWishlist(product, variant),
                    ),
                    const SizedBox(width: 12),
                  ],
                ),
                Expanded(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 32,
                      vertical: 28,
                    ),
                    child: NovaMaxWidth(
                      maxWidth: 1120,
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            flex: 5,
                            child: ClipRRect(
                              borderRadius:
                                  BorderRadius.circular(NovaRadius.large),
                              child: AspectRatio(
                                aspectRatio: 0.92,
                                child: NovaProductGallery(
                                  imageUrls: galleryUrls,
                                  productName: productName,
                                  heroTag: widget.heroTag,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 40),
                          Expanded(flex: 6, child: detailsColumn),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            );
          }

          final galleryHeight =
              (constraints.maxWidth * 1.04).clamp(320.0, 480.0);

          return CustomScrollView(
            slivers: [
              SliverAppBar(
                expandedHeight: galleryHeight,
                pinned: true,
                stretch: true,
                backgroundColor: NovaColors.bgMain,
                surfaceTintColor: NovaColors.bgMain,
                elevation: 0,
                scrolledUnderElevation: 0.5,
                automaticallyImplyLeading: false,
                titleSpacing: 0,
                leadingWidth: 60,
                leading: Center(
                  child: NovaCircleIconButton(
                    icon: Icons.arrow_back_rounded,
                    tooltip: 'Back',
                    backgroundColor: Colors.white.withValues(alpha: 0.9),
                    borderColor: NovaColors.border,
                    shadows: NovaShadows.subtle,
                    onTap: () => Navigator.of(context).maybePop(),
                  ),
                ),
                actions: [
                  NovaCircleIconButton(
                    icon: Icons.share_outlined,
                    tooltip: 'Share product',
                    iconSize: 18,
                    backgroundColor: Colors.white.withValues(alpha: 0.9),
                    borderColor: NovaColors.border,
                    shadows: NovaShadows.subtle,
                    onTap: () => _shareProduct(product, variant),
                  ),
                  const SizedBox(width: 8),
                  NovaCircleIconButton(
                    icon: wishlisted
                        ? Icons.favorite_rounded
                        : Icons.favorite_border_rounded,
                    tooltip: wishlisted
                        ? 'Remove from wishlist'
                        : 'Save to wishlist',
                    iconSize: 18,
                    iconColor: wishlisted
                        ? NovaColors.abaRed
                        : NovaColors.inkPrimary,
                    backgroundColor: Colors.white.withValues(alpha: 0.9),
                    borderColor: NovaColors.border,
                    shadows: NovaShadows.subtle,
                    onTap: () => _toggleWishlist(product, variant),
                  ),
                  const SizedBox(width: 14),
                ],
                flexibleSpace: FlexibleSpaceBar(
                  collapseMode: CollapseMode.parallax,
                  background: NovaProductGallery(
                    imageUrls: galleryUrls,
                    productName: productName,
                    heroTag: widget.heroTag,
                  ),
                ),
              ),
              SliverToBoxAdapter(
                child: Padding(
                  padding: EdgeInsets.fromLTRB(
                    NovaBreakpoints.horizontalPadding(constraints.maxWidth),
                    22,
                    NovaBreakpoints.horizontalPadding(constraints.maxWidth),
                    36,
                  ),
                  child: detailsColumn,
                ),
              ),
            ],
          );
        },
      ),
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          color: NovaColors.bgMain,
          border: const Border(top: BorderSide(color: NovaColors.border)),
          boxShadow: NovaShadows.stickyBar,
        ),
        child: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 14),
            child: Row(
              children: [
                Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${l10n.totalLabel} ($_quantity)',
                      style: NovaTypography.caption(
                        color: NovaColors.inkMuted,
                        fontWeight: FontWeight.w600,
                      ).copyWith(
                        letterSpacing: 0.5,
                        fontFeatures: NovaTypography.tabular,
                      ),
                    ),
                    const SizedBox(height: 1),
                    Text(
                      state.formatPrice(usdAmount: lineUsd),
                      style: NovaTypography.price(
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                        color: NovaColors.inkPrimary,
                      ),
                    ),
                  ],
                ),
                const SizedBox(width: 18),
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: inStock && !_adding ? _addToBag : null,
                    icon: _adding
                        ? const SizedBox(
                            width: 16,
                            height: 16,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : const Icon(Icons.shopping_bag_outlined, size: 18),
                    label: Text(inStock ? l10n.addToBag : l10n.outOfStock),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildDetailsColumn({
    required BuildContext context,
    required NovaStrings l10n,
    required Product product,
    required ProductVariant? variant,
    required String brandName,
    required String productName,
    required bool inStock,
    required int maxQty,
    required int? discountPct,
  }) {
    final details = product.details;
    final origin = product.countryOfOrigin.trim().isNotEmpty
        ? product.countryOfOrigin.trim()
        : (details?.productOrigin?.trim() ?? '');

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Brand + Country of Origin + Discount pill
        Wrap(
          spacing: 8,
          runSpacing: 6,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            if (brandName.isNotEmpty)
              Text(
                brandName,
                style: NovaTypography.eyebrow(
                  fontSize: 12,
                  color: NovaColors.greenPrimary,
                ).copyWith(letterSpacing: 0.6, fontWeight: FontWeight.w700),
              ),
            if (origin.isNotEmpty) ...[
              const Text('·', style: TextStyle(color: NovaColors.inkMuted)),
              Text(
                origin,
                style: NovaTypography.bodySmall(color: NovaColors.inkSecondary),
              ),
            ],
            if (discountPct != null)
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: NovaColors.greenSoft,
                  borderRadius: BorderRadius.circular(NovaRadius.pill),
                ),
                child: Text(
                  'Save $discountPct%',
                  style: const TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: NovaColors.greenPrimary,
                    fontFeatures: NovaTypography.tabular,
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 8),

        // Product Title
        Text(
          productName,
          style: NovaTypography.headingLarge(
            color: NovaColors.inkPrimary,
            isKhmer: l10n.isKhmer,
          ),
        ),
        const SizedBox(height: 14),

        // Price + Compare-at + Stock Status
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: NovaPriceDisplay(
                variant: variant,
                fontSize: 22,
                compareFontSize: 14,
                priceColor: NovaColors.greenPrimary,
              ),
            ),
            NovaStockBadge(
              inStock: inStock,
              availableQuantity: variant?.availableQuantity,
            ),
          ],
        ),

        if (product.shortDescription != null &&
            product.shortDescription!.trim().isNotEmpty) ...[
          const SizedBox(height: 16),
          Text(
            product.shortDescription!.trim(),
            style: NovaTypography.bodyMedium(
              color: NovaColors.inkSecondary,
              isKhmer: l10n.isKhmer,
            ).copyWith(fontSize: 14.5, height: 1.56),
          ),
        ],

        // Variant Selector
        if (product.variants.isNotEmpty) ...[
          const SizedBox(height: 24),
          Text(
            l10n.selectOption,
            style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w700,
              color: NovaColors.inkPrimary,
            ),
          ),
          const SizedBox(height: 10),
          NovaVariantSelector(
            variants: product.variants,
            selectedVariantId: variant?.id,
            onSelected: (v) {
              setState(() {
                _selectedVariant = v;
                _quantity = 1;
              });
            },
          ),
        ],

        // Quantity Stepper
        const SizedBox(height: 22),
        Row(
          children: [
            Text(
              l10n.quantityLabel,
              style: const TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: NovaColors.inkPrimary,
              ),
            ),
            const Spacer(),
            Container(
              height: 40,
              decoration: BoxDecoration(
                color: NovaColors.bgSoft,
                borderRadius: BorderRadius.circular(NovaRadius.pill),
                border: Border.all(color: NovaColors.border),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  IconButton(
                    tooltip: 'Decrease quantity',
                    visualDensity: VisualDensity.compact,
                    icon: const Icon(Icons.remove_rounded, size: 17),
                    onPressed: _quantity > 1
                        ? () {
                            NovaMotion.hapticSelection();
                            setState(() => _quantity--);
                          }
                        : null,
                  ),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    child: Text(
                      '$_quantity',
                      style: const TextStyle(
                        fontSize: 14.5,
                        fontWeight: FontWeight.w700,
                        fontFeatures: NovaTypography.tabular,
                      ),
                    ),
                  ),
                  IconButton(
                    tooltip: 'Increase quantity',
                    visualDensity: VisualDensity.compact,
                    icon: const Icon(Icons.add_rounded, size: 17),
                    onPressed: (inStock && _quantity < maxQty)
                        ? () {
                            NovaMotion.hapticSelection();
                            setState(() => _quantity++);
                          }
                        : null,
                  ),
                ],
              ),
            ),
          ],
        ),

        // Restrained Trust Grid
        const SizedBox(height: 24),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: NovaColors.bgSoft,
            borderRadius: BorderRadius.circular(NovaRadius.card),
            border: Border.all(color: NovaColors.border),
          ),
          child: Wrap(
            spacing: 16,
            runSpacing: 12,
            children: [
              _TrustItem(
                icon: Icons.verified_outlined,
                label: l10n.trustBatch,
              ),
              _TrustItem(
                icon: Icons.spa_outlined,
                label: l10n.trustOrigin,
              ),
              _TrustItem(
                icon: Icons.local_shipping_outlined,
                label: l10n.trustDelivery,
              ),
              _TrustItem(
                icon: Icons.qr_code_2_rounded,
                label: l10n.trustKhqr,
              ),
            ],
          ),
        ),

        // Clinical Information Sections
        if (details != null) ...[
          if (details.skinTypes.isNotEmpty) ...[
            const SizedBox(height: 26),
            Text(
              l10n.suitableSkinTypes,
              style: const TextStyle(
                fontSize: 13.5,
                fontWeight: FontWeight.w700,
                color: NovaColors.inkPrimary,
              ),
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: details.skinTypes
                  .map(
                    (st) => Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: NovaColors.greenSoft,
                        borderRadius: BorderRadius.circular(NovaRadius.pill),
                      ),
                      child: Text(
                        st,
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: NovaColors.greenPrimary,
                        ),
                      ),
                    ),
                  )
                  .toList(),
            ),
          ],
          if (details.skinConcerns.isNotEmpty) ...[
            const SizedBox(height: 20),
            const Text(
              'Targeted concerns',
              style: TextStyle(
                fontSize: 13.5,
                fontWeight: FontWeight.w700,
                color: NovaColors.inkPrimary,
              ),
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: details.skinConcerns
                  .map(
                    (sc) => Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: NovaColors.bgMain,
                        borderRadius: BorderRadius.circular(NovaRadius.pill),
                        border: Border.all(color: NovaColors.border),
                      ),
                      child: Text(
                        sc,
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w500,
                          color: NovaColors.inkSecondary,
                        ),
                      ),
                    ),
                  )
                  .toList(),
            ),
          ],
          if (details.benefits.isNotEmpty) ...[
            const SizedBox(height: 24),
            Text(
              l10n.keyBenefits,
              style: const TextStyle(
                fontSize: 13.5,
                fontWeight: FontWeight.w700,
                color: NovaColors.inkPrimary,
              ),
            ),
            const SizedBox(height: 10),
            for (final b in details.benefits)
              Padding(
                padding: const EdgeInsets.only(bottom: 9),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      margin: const EdgeInsets.only(top: 2),
                      width: 18,
                      height: 18,
                      decoration: const BoxDecoration(
                        color: NovaColors.greenSoft,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.check_rounded,
                        size: 12,
                        color: NovaColors.greenPrimary,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        b,
                        style: NovaTypography.bodyMedium(
                          color: NovaColors.inkPrimary,
                        ).copyWith(fontSize: 13.5),
                      ),
                    ),
                  ],
                ),
              ),
          ],
        ],

        // Clean borderless expandable sections
        const SizedBox(height: 16),
        if (details?.howToUse != null && details!.howToUse!.trim().isNotEmpty)
          _EditorialAccordion(
            title: l10n.howToUse,
            content: details.howToUse!.trim(),
            initiallyExpanded: true,
          ),
        if (details?.ingredients != null &&
            details!.ingredients!.trim().isNotEmpty)
          _EditorialAccordion(
            title: l10n.fullIngredients,
            content: details.ingredients!.trim(),
          ),
        if (product.description != null &&
            product.description!.trim().isNotEmpty)
          _EditorialAccordion(
            title: l10n.formulaOverview,
            content: product.description!.trim(),
          ),
        if (details?.precautions != null &&
            details!.precautions!.trim().isNotEmpty)
          _EditorialAccordion(
            title: 'Precautions',
            content: details.precautions!.trim(),
          ),
        ..._buildPairingsSection(context, l10n, product),
      ],
    );
  }

  List<Widget> _buildPairingsSection(
    BuildContext context,
    NovaStrings l10n,
    Product product,
  ) {
    final suggestions = context.read<AppState>().routineSuggestions(
      excludeProductIds: {product.id},
      limit: 4,
    );
    if (suggestions.isEmpty) return const [];
    final textScale = MediaQuery.textScalerOf(context).scale(14) / 14.0;
    const cardW = 160.0;
    final cardH = NovaBreakpoints.productCarouselCardHeight(
      cardW,
      textScale: textScale,
      isKhmer: l10n.isKhmer,
    );

    return [
      const SizedBox(height: 28),
      Text(
        l10n.pairsWellWith,
        style: NovaTypography.headingMedium(
          color: NovaColors.inkPrimary,
          isKhmer: l10n.isKhmer,
        ),
      ),
      const SizedBox(height: 12),
      SizedBox(
        height: cardH,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          itemCount: suggestions.length,
          separatorBuilder: (_, _) => const SizedBox(width: 12),
          itemBuilder: (_, i) {
            final item = suggestions[i];
            return NovaProductCard(
              width: cardW,
              product: item,
              heroPrefix: 'pdp-pair',
              onTap: () => Navigator.of(context).push(
                novaFadeSlideRoute(
                  ProductDetailScreen(
                    slug: item.slug,
                    initialProduct: item,
                    heroTag: 'pdp-pair-${item.id}',
                  ),
                ),
              ),
            );
          },
        ),
      ),
    ];
  }
}

class _TrustItem extends StatelessWidget {
  const _TrustItem({required this.icon, required this.label});

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 15.5, color: NovaColors.greenPrimary),
        const SizedBox(width: 7),
        Text(
          label,
          style: const TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w500,
            color: NovaColors.inkSecondary,
          ),
        ),
      ],
    );
  }
}

class _EditorialAccordion extends StatefulWidget {
  const _EditorialAccordion({
    required this.title,
    required this.content,
    this.initiallyExpanded = false,
  });

  final String title;
  final String content;
  final bool initiallyExpanded;

  @override
  State<_EditorialAccordion> createState() => _EditorialAccordionState();
}

class _EditorialAccordionState extends State<_EditorialAccordion> {
  late bool _open;

  @override
  void initState() {
    super.initState();
    _open = widget.initiallyExpanded;
  }

  @override
  Widget build(BuildContext context) {
    final dur = NovaMotion.duration(context, NovaMotion.medium);
    return Container(
      decoration: const BoxDecoration(
        border: Border(top: BorderSide(color: NovaColors.border)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          InkWell(
            onTap: () {
              NovaMotion.hapticSelection();
              setState(() => _open = !_open);
            },
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 15),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      widget.title,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                        color: NovaColors.inkPrimary,
                      ),
                    ),
                  ),
                  AnimatedRotation(
                    turns: _open ? 0.5 : 0.0,
                    duration: dur,
                    curve: NovaMotion.easeOut,
                    child: const Icon(
                      Icons.keyboard_arrow_down_rounded,
                      size: 20,
                      color: NovaColors.inkSecondary,
                    ),
                  ),
                ],
              ),
            ),
          ),
          AnimatedCrossFade(
            firstChild: const SizedBox.shrink(),
            secondChild: Padding(
              padding: const EdgeInsets.only(bottom: 16),
              child: Text(
                widget.content,
                style: NovaTypography.bodySmall(
                  color: NovaColors.inkSecondary,
                ).copyWith(fontSize: 13.5, height: 1.6),
              ),
            ),
            crossFadeState:
                _open ? CrossFadeState.showSecond : CrossFadeState.showFirst,
            duration: dur,
            sizeCurve: NovaMotion.easeOut,
          ),
        ],
      ),
    );
  }
}

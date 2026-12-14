import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/animations/app_motion.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/catalog_models.dart';
import '../../providers/app_state.dart';
import '../common/nova_network_image.dart';
import 'nova_price_display.dart';

/// Clinical-minimalist skincare product card (`radius 8`, hairline border, crisp
/// `0.90` portrait image, concern/category emerald tag, bottom-right heart toggle,
/// inline discount badge, and full-width Forest Emerald Add to Bag action).
class NovaProductCard extends StatefulWidget {
  const NovaProductCard({
    super.key,
    required this.product,
    required this.onTap,
    this.width,
    this.heroPrefix = 'prod',
  });

  final Product product;
  final VoidCallback onTap;
  final double? width;
  final String heroPrefix;

  @override
  State<NovaProductCard> createState() => _NovaProductCardState();
}

class _NovaProductCardState extends State<NovaProductCard> {
  bool _adding = false;
  bool _justAdded = false;
  Timer? _addedResetTimer;

  @override
  void dispose() {
    _addedResetTimer?.cancel();
    super.dispose();
  }

  Future<void> _quickAdd() async {
    final variant = widget.product.defaultVariant;
    if (variant == null || !variant.inStock || _adding) return;

    NovaMotion.hapticLight();
    setState(() => _adding = true);
    try {
      await context.read<AppState>().addToCart(variant.id, quantity: 1);
      if (!mounted) return;
      setState(() => _justAdded = true);
      _addedResetTimer?.cancel();
      _addedResetTimer = Timer(const Duration(milliseconds: 1200), () {
        if (mounted) setState(() => _justAdded = false);
      });
      final cleanName = cleanCatalogLabel(widget.product.name);
      final l10n = NovaStrings.of(context);
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            content: Text('Added $cleanName to bag'),
            duration: const Duration(seconds: 2),
            action: SnackBarAction(
              label: l10n.viewBag,
              textColor: const Color(0xFF9BE7C4),
              onPressed: () => context.read<AppState>().setSelectedTab(2),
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

  Future<void> _toggleWishlist() async {
    NovaMotion.hapticSelection();
    final state = context.read<AppState>();
    if (!state.isAuthenticated) {
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          const SnackBar(
            content: Text('Sign in under Account to save favorites.'),
            duration: Duration(seconds: 2),
          ),
        );
      return;
    }
    try {
      await state.toggleWishlist(
        widget.product.id,
        variantId: widget.product.defaultVariant?.id,
      );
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
    final variant = widget.product.defaultVariant;
    final inStock = variant?.inStock ?? false;
    final discountPct = computeDiscountPercent(
      sellingPrice: variant?.sellingPrice,
      salePrice: variant?.salePrice,
    );
    final imageUrl = resolveProductImageUrl(
      widget.product,
      variantId: variant?.id,
      activeOrigin: state.apiOrigin,
    );
    final wishlisted = state.isInWishlist(widget.product.id);
    final brandLabel = cleanCatalogLabel(widget.product.brand?.name ?? 'NovaTrend');
    final productName = cleanCatalogLabel(widget.product.name);
    final variantLabel = variant != null ? cleanCatalogLabel(variant.variantName) : '';
    final concerns = widget.product.details?.skinConcerns ?? const <String>[];
    final benefits = widget.product.details?.benefits ?? const <String>[];
    final categoryName = cleanCatalogLabel(widget.product.category?.name ?? '');
    final clinicalTag = !inStock
        ? l10n.soldOut
        : concerns.isNotEmpty
            ? cleanCatalogLabel(concerns.first)
            : (categoryName.isNotEmpty ? categoryName : null);
    final subtitleLine = benefits.isNotEmpty
        ? cleanCatalogLabel(benefits.first)
        : variantLabel;
    final heroTag = '${widget.heroPrefix}-${widget.product.id}';

    return NovaTapScale(
      onTap: widget.onTap,
      scale: 0.985,
      child: Semantics(
        button: true,
        label: '$brandLabel $productName',
        child: SizedBox(
          width: widget.width,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              AspectRatio(
                aspectRatio: 0.90,
                child: Container(
                  decoration: BoxDecoration(
                    color: NovaColors.bgSoft,
                    borderRadius: BorderRadius.circular(3),
                    border: Border.all(
                      color: NovaColors.border.withValues(alpha: 0.75),
                      width: 0.7,
                    ),
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      Hero(
                        tag: heroTag,
                        child: NovaNetworkImage(
                          url: imageUrl,
                          backgroundColor: NovaColors.bgSoft,
                          semanticLabel: productName,
                        ),
                      ),
                      if (clinicalTag != null && clinicalTag.isNotEmpty)
                        Positioned(
                          left: 8,
                          top: 8,
                          child: Container(
                            constraints: const BoxConstraints(maxWidth: 118),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 7,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: !inStock
                                  ? NovaColors.inkPrimary.withValues(alpha: 0.88)
                                  : NovaColors.greenDark,
                              borderRadius: BorderRadius.circular(2),
                            ),
                            child: Text(
                              clinicalTag,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 10,
                                fontWeight: FontWeight.w600,
                                letterSpacing: 0.15,
                                height: 1.0,
                              ),
                            ),
                          ),
                        ),
                      Positioned(
                        right: 6,
                        bottom: 6,
                        child: Semantics(
                          button: true,
                          label: wishlisted
                              ? 'Remove $productName from wishlist'
                              : 'Save $productName to wishlist',
                          child: Material(
                            color: Colors.white.withValues(alpha: 0.72),
                            shape: const CircleBorder(),
                            child: InkWell(
                              customBorder: const CircleBorder(),
                              onTap: _toggleWishlist,
                              child: SizedBox(
                                width: 32,
                                height: 32,
                                child: Center(
                                  child: AnimatedScale(
                                    scale: wishlisted ? 1.14 : 1.0,
                                    duration: NovaMotion.duration(
                                      context,
                                      NovaMotion.fast,
                                    ),
                                    curve: NovaMotion.easeOut,
                                    child: Icon(
                                      wishlisted
                                          ? Icons.favorite_rounded
                                          : Icons.favorite_border_rounded,
                                      size: 18,
                                      color: wishlisted
                                          ? NovaColors.abaRed
                                          : NovaColors.inkPrimary,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(1, 9, 1, 0),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              brandLabel,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontFamily: NovaTypography.sansFamily,
                                fontFamilyFallback: NovaTypography.khmerFallback,
                                fontSize: 10,
                                fontWeight: FontWeight.w600,
                                letterSpacing: 0.35,
                                color: NovaColors.greenSecondary,
                              ),
                            ),
                          ),
                          if (widget.product.countryOfOrigin.trim().isNotEmpty)
                            Text(
                              widget.product.countryOfOrigin.trim(),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontFamily: NovaTypography.sansFamily,
                                fontSize: 9.5,
                                fontWeight: FontWeight.w500,
                                color: NovaColors.inkMuted,
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 2.5),
                      Text(
                        productName,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontFamily: NovaTypography.sansFamily,
                          fontFamilyFallback: NovaTypography.khmerFallback,
                          fontSize: 13.5,
                          fontWeight: FontWeight.w500,
                          height: 1.24,
                          color: NovaColors.inkPrimary,
                        ),
                      ),
                      if (subtitleLine.isNotEmpty) ...[
                        const SizedBox(height: 3.5),
                        Text(
                          subtitleLine,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontFamily: NovaTypography.sansFamily,
                            fontFamilyFallback: NovaTypography.khmerFallback,
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            color: NovaColors.inkSecondary,
                          ),
                        ),
                      ],
                      const Spacer(),
                      Wrap(
                        spacing: 6,
                        runSpacing: 2,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          NovaPriceDisplay(
                            variant: variant,
                            fontSize: 14,
                            compareFontSize: 11,
                            compactCompare: false,
                          ),
                          if (discountPct != null)
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 5.5,
                                vertical: 3,
                              ),
                              decoration: BoxDecoration(
                                color: NovaColors.greenPrimary,
                                borderRadius: BorderRadius.circular(2),
                              ),
                              child: Text(
                                '-$discountPct%',
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 10,
                                  fontWeight: FontWeight.w700,
                                  letterSpacing: 0.1,
                                  height: 1.0,
                                  fontFeatures: NovaTypography.tabular,
                                ),
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Semantics(
                        button: true,
                        label: 'Add $productName to bag',
                        child: AnimatedContainer(
                          duration: NovaMotion.duration(
                            context,
                            NovaMotion.fast,
                          ),
                          width: double.infinity,
                          height: 36,
                          decoration: BoxDecoration(
                            color: !inStock
                                ? NovaColors.bgSurfaceAlt
                                : _justAdded
                                    ? NovaColors.success
                                    : NovaColors.greenPrimary,
                            borderRadius: BorderRadius.circular(3),
                          ),
                          child: Material(
                            color: Colors.transparent,
                            borderRadius: BorderRadius.circular(3),
                            clipBehavior: Clip.antiAlias,
                            child: InkWell(
                              onTap: inStock ? _quickAdd : null,
                              child: Center(
                                child: _adding
                                    ? const SizedBox(
                                        width: 14,
                                        height: 14,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 1.8,
                                          color: Colors.white,
                                        ),
                                      )
                                    : AnimatedSwitcher(
                                        duration: NovaMotion.duration(
                                          context,
                                          NovaMotion.button,
                                        ),
                                        child: Text(
                                          !inStock
                                              ? l10n.soldOut
                                              : _justAdded
                                                  ? '✓ ${l10n.addedToBag}'
                                                  : l10n.addToBag,
                                          key: ValueKey<bool>(_justAdded),
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            fontFamily: l10n.isKhmer
                                                ? NovaTypography.khmerFamily
                                                : NovaTypography.sansFamily,
                                            fontFamilyFallback:
                                                NovaTypography.khmerFallback,
                                            fontSize: l10n.isKhmer ? 11 : 12.5,
                                            fontWeight: FontWeight.w600,
                                            color: !inStock
                                                ? NovaColors.inkDisabled
                                                : Colors.white,
                                            letterSpacing:
                                                l10n.isKhmer ? 0 : 0.15,
                                          ),
                                        ),
                                      ),
                              ),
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
      ),
    );
  }
}

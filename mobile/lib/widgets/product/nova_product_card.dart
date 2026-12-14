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

/// Editorial skincare product card (`radius 14`, hairline border, portrait `0.88` image,
/// Hero transition, real discount `%` pill, animated wishlist heart, and circular `+` quick-add).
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
    final heroTag = '${widget.heroPrefix}-${widget.product.id}';

    return NovaTapScale(
      onTap: widget.onTap,
      scale: 0.985,
      child: Semantics(
        button: true,
        label: '$brandLabel $productName',
        child: Container(
          width: widget.width,
          decoration: BoxDecoration(
            color: NovaColors.bgMain,
            borderRadius: BorderRadius.circular(NovaRadius.card),
            border: Border.all(color: NovaColors.border),
            boxShadow: NovaShadows.subtle,
          ),
          clipBehavior: Clip.antiAlias,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              AspectRatio(
                aspectRatio: 0.88,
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
                    if (!inStock)
                      Positioned(
                        left: 10,
                        top: 10,
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: NovaColors.inkPrimary.withValues(alpha: 0.8),
                            borderRadius: BorderRadius.circular(NovaRadius.pill),
                          ),
                          child: Text(
                            l10n.soldOut,
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 10,
                              fontWeight: FontWeight.w600,
                              letterSpacing: 0.2,
                              height: 1.0,
                            ),
                          ),
                        ),
                      )
                    else if (discountPct != null)
                      Positioned(
                        left: 10,
                        top: 10,
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: NovaColors.greenPrimary,
                            borderRadius: BorderRadius.circular(NovaRadius.pill),
                          ),
                          child: Text(
                            '-$discountPct%',
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.15,
                              height: 1.0,
                              fontFeatures: NovaTypography.tabular,
                            ),
                          ),
                        ),
                      ),
                    Positioned(
                      right: 8,
                      top: 8,
                      child: Semantics(
                        button: true,
                        label: wishlisted
                            ? 'Remove $productName from wishlist'
                            : 'Save $productName to wishlist',
                        child: Material(
                          color: Colors.white.withValues(alpha: 0.94),
                          shape: const CircleBorder(
                            side: BorderSide(color: NovaColors.border, width: 0.7),
                          ),
                          elevation: 1.5,
                          shadowColor: Colors.black.withValues(alpha: 0.14),
                          child: InkWell(
                            customBorder: const CircleBorder(),
                            onTap: _toggleWishlist,
                            child: SizedBox(
                              width: 32,
                              height: 32,
                              child: Center(
                                child: AnimatedScale(
                                  scale: wishlisted ? 1.12 : 1.0,
                                  duration: NovaMotion.duration(
                                    context,
                                    NovaMotion.fast,
                                  ),
                                  curve: NovaMotion.easeOut,
                                  child: Icon(
                                    wishlisted
                                        ? Icons.favorite_rounded
                                        : Icons.favorite_border_rounded,
                                    size: 15.5,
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
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(12, 10, 12, 11),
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
                                fontSize: 10.5,
                                fontWeight: FontWeight.w600,
                                letterSpacing: 0.4,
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
                      const SizedBox(height: 3),
                      Text(
                        productName,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontFamily: NovaTypography.sansFamily,
                          fontFamilyFallback: NovaTypography.khmerFallback,
                          fontSize: 13.5,
                          fontWeight: FontWeight.w600,
                          height: 1.26,
                          color: NovaColors.inkPrimary,
                        ),
                      ),
                      const Spacer(),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                NovaPriceDisplay(
                                  variant: variant,
                                  fontSize: 14.5,
                                  compareFontSize: 11,
                                  compactCompare: true,
                                ),
                                if (variantLabel.isNotEmpty) ...[
                                  const SizedBox(height: 2),
                                  Text(
                                    variantLabel,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontFamily: NovaTypography.sansFamily,
                                      fontFamilyFallback:
                                          NovaTypography.khmerFallback,
                                      fontSize: 10.5,
                                      color: NovaColors.inkMuted,
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          Semantics(
                            button: true,
                            label: 'Add $productName to bag',
                            child: AnimatedContainer(
                              duration: NovaMotion.duration(
                                context,
                                NovaMotion.fast,
                              ),
                              width: 36,
                              height: 36,
                              decoration: BoxDecoration(
                                color: !inStock
                                    ? NovaColors.bgSurfaceAlt
                                    : _justAdded
                                        ? NovaColors.success
                                        : NovaColors.greenPrimary,
                                shape: BoxShape.circle,
                                boxShadow: (!inStock || _justAdded)
                                    ? null
                                    : [
                                        BoxShadow(
                                          color: NovaColors.greenPrimary
                                              .withValues(alpha: 0.2),
                                          blurRadius: 8,
                                          offset: const Offset(0, 3),
                                        ),
                                      ],
                              ),
                              child: Material(
                                color: Colors.transparent,
                                shape: const CircleBorder(),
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
                                            child: Icon(
                                              _justAdded
                                                  ? Icons.check_rounded
                                                  : Icons.add_rounded,
                                              key: ValueKey<bool>(_justAdded),
                                              size: 18,
                                              color: !inStock
                                                  ? NovaColors.inkDisabled
                                                  : Colors.white,
                                            ),
                                          ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ],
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

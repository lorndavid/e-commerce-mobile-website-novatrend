import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/catalog_models.dart';
import '../../providers/app_state.dart';

/// Displays formatted live USD/KHR price using tabular figures, plus an optional
/// crossed-out regular price when a real discount (`salePrice < sellingPrice`) exists.
class NovaPriceDisplay extends StatelessWidget {
  const NovaPriceDisplay({
    super.key,
    required this.variant,
    this.fontSize = 14.5,
    this.compareFontSize = 11.5,
    this.priceColor = NovaColors.inkPrimary,
    this.fontWeight = FontWeight.w700,
    this.showCompareAt = true,
  });

  final ProductVariant? variant;
  final double fontSize;
  final double compareFontSize;
  final Color priceColor;
  final FontWeight fontWeight;
  final bool showCompareAt;

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final hasDiscount = showCompareAt && hasActiveDiscount(variant);
    final currentText = state.formatPrice(
      pair: variant?.pricing,
      usdAmount: variant?.effectivePrice,
    );
    final compareText = hasDiscount
        ? state.formatPrice(usdAmount: variant!.sellingPrice)
        : null;

    return Wrap(
      spacing: 6,
      runSpacing: 2,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        Text(
          currentText,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: NovaTypography.price(
            fontSize: fontSize,
            fontWeight: fontWeight,
            color: priceColor,
          ),
        ),
        if (compareText != null)
          Text(
            compareText,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: NovaTypography.price(
              fontSize: compareFontSize,
              fontWeight: FontWeight.w500,
              color: NovaColors.inkMuted,
              strikethrough: true,
            ),
          ),
      ],
    );
  }
}

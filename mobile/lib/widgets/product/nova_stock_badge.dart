import 'package:flutter/material.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';

/// Restrained dot-and-label stock indicator.
class NovaStockBadge extends StatelessWidget {
  const NovaStockBadge({
    super.key,
    required this.inStock,
    this.availableQuantity,
    this.showCount = true,
  });

  final bool inStock;
  final int? availableQuantity;
  final bool showCount;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final qty = availableQuantity ?? 0;
    final isLow = inStock && qty > 0 && qty <= 5;

    final Color bg;
    final Color fg;
    final String label;

    if (!inStock) {
      bg = NovaColors.dangerSoft;
      fg = NovaColors.danger;
      label = l10n.outOfStock;
    } else if (isLow) {
      bg = NovaColors.warningSoft;
      fg = NovaColors.warning;
      label = l10n.isKhmer ? 'នៅសល់ $qty' : 'Only $qty left';
    } else {
      bg = NovaColors.successSoft;
      fg = NovaColors.success;
      label = showCount && qty > 0 ? '${l10n.inStock} ($qty)' : l10n.inStock;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(NovaRadius.pill),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: BoxDecoration(color: fg, shape: BoxShape.circle),
          ),
          const SizedBox(width: 6),
          Text(
            label,
            style: TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w600,
              color: fg,
              fontFeatures: NovaTypography.tabular,
            ),
          ),
        ],
      ),
    );
  }
}

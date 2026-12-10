import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/animations/app_motion.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/catalog_models.dart';
import '../../providers/app_state.dart';

/// Clean, tactile size / variant selector pills with price & stock indicator.
class NovaVariantSelector extends StatelessWidget {
  const NovaVariantSelector({
    super.key,
    required this.variants,
    required this.selectedVariantId,
    required this.onSelected,
  });

  final List<ProductVariant> variants;
  final int? selectedVariantId;
  final ValueChanged<ProductVariant> onSelected;

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: variants.map((v) {
        final selected = selectedVariantId == v.id;
        final label = cleanCatalogLabel(v.variantName);
        final priceText = state.formatPrice(
          pair: v.pricing,
          usdAmount: v.effectivePrice,
        );

        return Semantics(
          button: true,
          selected: selected,
          label: '$label, $priceText, ${v.inStock ? 'in stock' : 'out of stock'}',
          child: InkWell(
            borderRadius: BorderRadius.circular(NovaRadius.input),
            onTap: () {
              NovaMotion.hapticSelection();
              onSelected(v);
            },
            child: AnimatedContainer(
              duration: NovaMotion.duration(context, NovaMotion.fast),
              curve: NovaMotion.easeOut,
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color: selected
                    ? NovaColors.greenSoft
                    : v.inStock
                        ? NovaColors.bgMain
                        : NovaColors.bgSoft,
                borderRadius: BorderRadius.circular(NovaRadius.input),
                border: Border.all(
                  color: selected
                      ? NovaColors.greenPrimary
                      : NovaColors.borderStrong,
                  width: selected ? 1.5 : 1,
                ),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 6,
                    height: 6,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: v.inStock
                          ? (selected
                              ? NovaColors.greenPrimary
                              : NovaColors.success)
                          : NovaColors.inkDisabled,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        label,
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight:
                              selected ? FontWeight.w700 : FontWeight.w600,
                          color: v.inStock
                              ? (selected
                                  ? NovaColors.greenPrimary
                                  : NovaColors.inkPrimary)
                              : NovaColors.inkMuted,
                        ),
                      ),
                      const SizedBox(height: 1),
                      Text(
                        priceText,
                        style: NovaTypography.price(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                          color: selected
                              ? NovaColors.greenSecondary
                              : NovaColors.inkSecondary,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        );
      }).toList(),
    );
  }
}

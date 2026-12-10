import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/animations/app_motion.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
import '../../providers/app_state.dart';
import '../common/nova_network_image.dart';

/// Refined Shopping Bag line item with real product thumbnail, unit & line pricing,
/// tactile quantity stepper, accessible delete button, and optional undo callback.
class NovaCartItemTile extends StatefulWidget {
  const NovaCartItemTile({
    super.key,
    required this.item,
    this.onTapProduct,
    this.onRemovedWithUndo,
  });

  final CartItem item;
  final VoidCallback? onTapProduct;
  final void Function(CartItem removedItem)? onRemovedWithUndo;

  @override
  State<NovaCartItemTile> createState() => _NovaCartItemTileState();
}

class _NovaCartItemTileState extends State<NovaCartItemTile> {
  bool _busy = false;

  Future<void> _updateQty(int newQty) async {
    if (_busy) return;
    NovaMotion.hapticSelection();
    final removedSnapshot = widget.item;
    setState(() => _busy = true);
    try {
      await context.read<AppState>().updateCartItem(widget.item.id, newQty);
      if (!mounted) return;
      if (newQty <= 0) {
        widget.onRemovedWithUndo?.call(removedSnapshot);
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(cleanCatalogLabel(e.toString())),
          backgroundColor: NovaColors.danger,
        ),
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final item = widget.item;
    final productName =
        cleanCatalogLabel(item.variant?.product?.name ?? 'Skincare Item');
    final variantName = cleanCatalogLabel(item.variant?.variantName ?? '');
    final brandName =
        cleanCatalogLabel(item.variant?.product?.brandName ?? 'NovaTrend');
    final thumbUrl = state.resolveCartItemImageUrl(item);
    final unitPriceStr = state.formatPrice(usdAmount: item.unitPrice);
    final lineTotalStr = state.formatPrice(
      pair: item.linePricing,
      usdAmount: item.lineTotal,
    );

    final card = AnimatedOpacity(
      opacity: _busy ? 0.65 : 1.0,
      duration: NovaMotion.duration(context, NovaMotion.button),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: NovaColors.bgMain,
          borderRadius: BorderRadius.circular(NovaRadius.card),
          border: Border.all(
            color: item.hasSufficientStock
                ? NovaColors.border
                : NovaColors.danger.withValues(alpha: 0.6),
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                GestureDetector(
                  onTap: widget.onTapProduct,
                  child: Container(
                    width: 78,
                    height: 92,
                    decoration: BoxDecoration(
                      color: NovaColors.bgSoft,
                      borderRadius: BorderRadius.circular(NovaRadius.input),
                      border: Border.all(color: NovaColors.border),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: NovaNetworkImage(
                      url: thumbUrl,
                      fit: BoxFit.cover,
                      compactFallback: true,
                      semanticLabel: productName,
                    ),
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: GestureDetector(
                              onTap: widget.onTapProduct,
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    brandName,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 10.5,
                                      fontWeight: FontWeight.w600,
                                      letterSpacing: 0.4,
                                      color: NovaColors.greenSecondary,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    productName,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 14,
                                      fontWeight: FontWeight.w600,
                                      height: 1.28,
                                      color: NovaColors.inkPrimary,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                          const SizedBox(width: 4),
                          Tooltip(
                            message: 'Remove $productName',
                            child: InkWell(
                              borderRadius: BorderRadius.circular(99),
                              onTap: _busy ? null : () => _updateQty(0),
                              child: const Padding(
                                padding: EdgeInsets.all(6),
                                child: Icon(
                                  Icons.close_rounded,
                                  size: 18,
                                  color: NovaColors.inkMuted,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                      if (variantName.isNotEmpty) ...[
                        const SizedBox(height: 3),
                        Text(
                          variantName,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: NovaTypography.bodySmall(
                            color: NovaColors.inkSecondary,
                          ),
                        ),
                      ],
                      const SizedBox(height: 3),
                      Text(
                        '$unitPriceStr each',
                        style: NovaTypography.price(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w500,
                          color: NovaColors.inkMuted,
                        ),
                      ),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Container(
                            height: 34,
                            decoration: BoxDecoration(
                              color: NovaColors.bgSoft,
                              borderRadius:
                                  BorderRadius.circular(NovaRadius.pill),
                              border: Border.all(color: NovaColors.border),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                _StepperBtn(
                                  icon: item.quantity <= 1
                                      ? Icons.delete_outline_rounded
                                      : Icons.remove_rounded,
                                  tooltip: 'Decrease quantity',
                                  onTap: _busy
                                      ? null
                                      : () => _updateQty(item.quantity - 1),
                                ),
                                Padding(
                                  padding:
                                      const EdgeInsets.symmetric(horizontal: 10),
                                  child: Text(
                                    '${item.quantity}',
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w700,
                                      fontSize: 13,
                                      color: NovaColors.inkPrimary,
                                      fontFeatures: NovaTypography.tabular,
                                    ),
                                  ),
                                ),
                                _StepperBtn(
                                  icon: Icons.add_rounded,
                                  tooltip: 'Increase quantity',
                                  onTap: (_busy ||
                                          item.quantity >=
                                              item.availableQuantity)
                                      ? null
                                      : () => _updateQty(item.quantity + 1),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              lineTotalStr,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              textAlign: TextAlign.right,
                              style: NovaTypography.price(
                                fontSize: 15,
                                fontWeight: FontWeight.w700,
                                color: NovaColors.inkPrimary,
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
            if (!item.hasSufficientStock) ...[
              const SizedBox(height: 10),
              Container(
                width: double.infinity,
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                decoration: BoxDecoration(
                  color: NovaColors.dangerSoft,
                  borderRadius: BorderRadius.circular(NovaRadius.sm),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.info_outline_rounded,
                      size: 14,
                      color: NovaColors.danger,
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        'Only ${item.availableQuantity} unit(s) available in stock.',
                        style: const TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w500,
                          color: NovaColors.danger,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );

    return Dismissible(
      key: ValueKey<String>('cart-item-${item.id}'),
      direction: DismissDirection.endToStart,
      confirmDismiss: (_) async {
        await _updateQty(0);
        return false; // State updates cleanly from repository response
      },
      background: Container(
        alignment: Alignment.centerRight,
        padding: const EdgeInsets.only(right: 22),
        decoration: BoxDecoration(
          color: NovaColors.dangerSoft,
          borderRadius: BorderRadius.circular(NovaRadius.card),
          border: Border.all(color: NovaColors.danger.withValues(alpha: 0.2)),
        ),
        child: const Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.delete_outline_rounded,
                color: NovaColors.danger, size: 22),
            SizedBox(height: 2),
            Text(
              'Remove',
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: NovaColors.danger,
              ),
            ),
          ],
        ),
      ),
      child: card,
    );
  }
}

class _StepperBtn extends StatelessWidget {
  const _StepperBtn({
    required this.icon,
    required this.tooltip,
    required this.onTap,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onTap,
        child: SizedBox(
          width: 34,
          height: 34,
          child: Center(
            child: Icon(
              icon,
              size: 15,
              color: onTap != null
                  ? NovaColors.inkPrimary
                  : NovaColors.inkDisabled,
            ),
          ),
        ),
      ),
    );
  }
}

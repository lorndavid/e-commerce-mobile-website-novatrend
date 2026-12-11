import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';
import 'checkout_section_widgets.dart';

/// Step 3 itemized summary card displaying thumbnails, promo input, totals,
/// FX reference rate, and either the primary submit CTA or active payment panel.
class CheckoutSummaryCard extends StatelessWidget {
  const CheckoutSummaryCard({
    super.key,
    required this.state,
    required this.cart,
    required this.activeOrder,
    required this.itemCount,
    required this.subtotalNum,
    required this.discountNum,
    required this.shippingNum,
    required this.totalNum,
    required this.paymentMethod,
    required this.submitting,
    required this.showCoupon,
    required this.couponController,
    required this.onShowCoupon,
    required this.onSubmitOrder,
    this.showPrimaryCta = true,
    this.activePaymentPanel,
  });

  final AppState state;
  final CartData cart;
  final OrderRecord? activeOrder;
  final int itemCount;
  final double subtotalNum;
  final double discountNum;
  final double shippingNum;
  final double totalNum;
  final String paymentMethod;
  final bool submitting;
  final bool showCoupon;
  final TextEditingController couponController;
  final VoidCallback onShowCoupon;
  final VoidCallback onSubmitOrder;
  final bool showPrimaryCta;
  final Widget? activePaymentPanel;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final hasActiveOrder = activeOrder != null;
    final fxFormatted =
        NumberFormat('#,##0', 'en_US').format(state.exchangeRate.round());
    final fxSource =
        state.abaExchangeRate?.isLiveAba == true ? 'ABA Bank FX' : 'Store FX';

    return CheckoutSectionCard(
      stepLabel: l10n.stepSummaryTitle,
      backgroundColor: NovaColors.bgMain,
      trailingHeader: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
        decoration: BoxDecoration(
          color: NovaColors.bgSoft,
          borderRadius: BorderRadius.circular(NovaRadius.pill),
          border: Border.all(color: NovaColors.border),
        ),
        child: Text(
          l10n.itemsCountLabel(itemCount),
          style: const TextStyle(
            fontSize: 11,
            fontWeight: FontWeight.w600,
            color: NovaColors.inkSecondary,
          ),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (itemCount > 0)
            Container(
              decoration: const BoxDecoration(
                border: Border.symmetric(
                  horizontal: BorderSide(color: NovaColors.border),
                ),
              ),
              child: Column(
                children: [
                  if (hasActiveOrder)
                    for (var i = 0; i < activeOrder!.items.length; i++) ...[
                      if (i > 0)
                        const Divider(height: 1, color: NovaColors.border),
                      _SummaryItemRow(
                        name:
                            cleanCatalogLabel(activeOrder!.items[i].productName),
                        variantQty:
                            '${cleanCatalogLabel(activeOrder!.items[i].variantName)} × ${activeOrder!.items[i].quantity}',
                        price: state.formatPrice(
                          usdAmount: activeOrder!.items[i].lineTotal,
                        ),
                        thumbnailUrl:
                            state.resolveOrderItemImageUrl(activeOrder!.items[i]),
                      ),
                    ]
                  else
                    for (var i = 0; i < cart.items.length; i++) ...[
                      if (i > 0)
                        const Divider(height: 1, color: NovaColors.border),
                      _SummaryItemRow(
                        name: cleanCatalogLabel(
                          cart.items[i].variant?.product?.name ??
                              'Variant #${cart.items[i].productVariantId}',
                        ),
                        variantQty:
                            '${cleanCatalogLabel(cart.items[i].variant?.variantName)} × ${cart.items[i].quantity}',
                        price: state.formatPrice(
                          pair: cart.items[i].linePricing,
                          usdAmount: cart.items[i].lineTotal,
                        ),
                        thumbnailUrl:
                            state.resolveCartItemImageUrl(cart.items[i]),
                      ),
                    ],
                ],
              ),
            ),
          if (!hasActiveOrder) ...[
            const SizedBox(height: 12),
            if (showCoupon)
              TextFormField(
                controller: couponController,
                textCapitalization: TextCapitalization.characters,
                decoration: const InputDecoration(
                  labelText: 'Promo Code',
                  hintText: 'WELCOME10',
                  fillColor: Colors.white,
                ),
              )
            else
              TextButton(
                onPressed: onShowCoupon,
                style: TextButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 2),
                  minimumSize: Size.zero,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                ),
                child: const Text(
                  '+ Add promo code',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                    color: NovaColors.inkSecondary,
                  ),
                ),
              ),
          ],
          const SizedBox(height: 14),
          const Divider(height: 1, color: NovaColors.border),
          const SizedBox(height: 12),
          _PriceRow(
            label: l10n.subtotal,
            value: state.formatPrice(usdAmount: subtotalNum.toStringAsFixed(2)),
          ),
          if (discountNum > 0) ...[
            const SizedBox(height: 7),
            _PriceRow(
              label: l10n.discount,
              value:
                  '-${state.formatPrice(usdAmount: discountNum.toStringAsFixed(2))}',
              valueColor: NovaColors.greenPrimary,
            ),
          ],
          const SizedBox(height: 7),
          _PriceRow(
            label: l10n.deliveryShort,
            value: state.formatPrice(usdAmount: shippingNum.toStringAsFixed(2)),
          ),
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 11),
            child: Divider(height: 1, color: NovaColors.border),
          ),
          _PriceRow(
            label: l10n.totalLabel,
            value: state.formatPrice(usdAmount: totalNum.toStringAsFixed(2)),
            bold: true,
          ),
          const SizedBox(height: 3),
          Align(
            alignment: Alignment.centerRight,
            child: Text(
              '$fxSource: 1 USD = $fxFormatted ៛',
              style: const TextStyle(fontSize: 10.5, color: NovaColors.inkMuted),
            ),
          ),
          if (activePaymentPanel != null) ...[
            const SizedBox(height: 16),
            activePaymentPanel!,
          ] else if (showPrimaryCta) ...[
            const SizedBox(height: 18),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: paymentMethod == 'cod'
                      ? NovaColors.greenPrimary
                      : NovaColors.abaBlue,
                  minimumSize: const Size(0, 50),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                ),
                onPressed: submitting ? null : onSubmitOrder,
                child: submitting
                    ? Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const SizedBox(
                            width: 16,
                            height: 16,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          ),
                          const SizedBox(width: 9),
                          Flexible(
                            child: Text(
                              l10n.processingOrder,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      )
                    : Text(
                        paymentMethod == 'aba_payway'
                            ? l10n.payWithAbaKhqrCta
                            : l10n.placeCodOrderCta,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        textAlign: TextAlign.center,
                      ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _SummaryItemRow extends StatelessWidget {
  const _SummaryItemRow({
    required this.name,
    required this.variantQty,
    required this.price,
    this.thumbnailUrl,
  });

  final String name;
  final String variantQty;
  final String price;
  final String? thumbnailUrl;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 11),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          if (thumbnailUrl != null && thumbnailUrl!.isNotEmpty) ...[
            Container(
              width: 48,
              height: 54,
              decoration: BoxDecoration(
                color: NovaColors.bgSoft,
                borderRadius: BorderRadius.circular(NovaRadius.sm),
                border: Border.all(color: NovaColors.border),
              ),
              clipBehavior: Clip.antiAlias,
              child: NovaNetworkImage(
                url: thumbnailUrl!,
                compactFallback: true,
              ),
            ),
            const SizedBox(width: 12),
          ],
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(right: 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    name,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                      color: NovaColors.inkPrimary,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    variantQty,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 11.5,
                      color: NovaColors.inkSecondary,
                    ),
                  ),
                ],
              ),
            ),
          ),
          Text(
            price,
            style: NovaTypography.price(
              fontSize: 12.5,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

class _PriceRow extends StatelessWidget {
  const _PriceRow({
    required this.label,
    required this.value,
    this.bold = false,
    this.valueColor,
  });

  final String label;
  final String value;
  final bool bold;
  final Color? valueColor;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Padding(
            padding: const EdgeInsets.only(right: 12),
            child: Text(
              label,
              style: TextStyle(
                fontSize: bold ? 14.5 : 13,
                fontWeight: bold ? FontWeight.w700 : FontWeight.w400,
                color: bold ? NovaColors.inkPrimary : NovaColors.inkSecondary,
              ),
            ),
          ),
        ),
        Text(
          value,
          style: NovaTypography.price(
            fontSize: bold ? 16 : 13,
            fontWeight: bold ? FontWeight.w700 : FontWeight.w600,
            color: valueColor ?? NovaColors.inkPrimary,
          ),
        ),
      ],
    );
  }
}

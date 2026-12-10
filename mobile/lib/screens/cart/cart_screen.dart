import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../../core/animations/app_motion.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/responsive/responsive_layout.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';
import '../checkout/checkout_screen.dart';
import '../product/product_detail_screen.dart';

class CartScreen extends StatefulWidget {
  const CartScreen({super.key});

  @override
  State<CartScreen> createState() => _CartScreenState();
}

class _CartScreenState extends State<CartScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      context.read<AppState>().prefetchMissingCartThumbnails();
    });
  }

  void _handleRemovedWithUndo(CartItem removed) {
    if (!mounted) return;
    final state = context.read<AppState>();
    final l10n = NovaStrings.of(context);
    final name = cleanCatalogLabel(removed.variant?.product?.name ?? 'Item');

    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text('${l10n.itemRemovedFromBag}: $name'),
          duration: const Duration(seconds: 4),
          action: SnackBarAction(
            label: l10n.undo,
            textColor: const Color(0xFF9BE7C4),
            onPressed: () async {
              try {
                await state.addToCart(
                  removed.productVariantId,
                  quantity: removed.quantity,
                );
              } catch (e) {
                if (!mounted) return;
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(cleanCatalogLabel(e.toString())),
                    backgroundColor: NovaColors.danger,
                  ),
                );
              }
            },
          ),
        ),
      );
  }

  void _openProduct(CartItem item) {
    final slug = item.variant?.product?.slug;
    if (slug == null || slug.isEmpty) return;
    Navigator.of(context).push(
      novaFadeSlideRoute(ProductDetailScreen(slug: slug)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final l10n = NovaStrings.of(context);
    final cart = state.cart;

    return Scaffold(
      backgroundColor: NovaColors.bgWarm,
      appBar: AppBar(
        backgroundColor: NovaColors.bgMain,
        title: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Flexible(
              child: Text(
                l10n.shoppingBag,
                overflow: TextOverflow.ellipsis,
              ),
            ),
            if (cart.itemsCount > 0) ...[
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                decoration: BoxDecoration(
                  color: NovaColors.greenSoft,
                  borderRadius: BorderRadius.circular(NovaRadius.pill),
                ),
                child: Text(
                  '${cart.itemsCount}',
                  style: const TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: NovaColors.greenPrimary,
                    fontFeatures: NovaTypography.tabular,
                  ),
                ),
              ),
            ],
          ],
        ),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1),
        ),
        actions: [
          IconButton(
            tooltip: l10n.refresh,
            icon: const Icon(Icons.refresh_rounded, size: 21),
            onPressed: () async {
              NovaMotion.hapticSelection();
              await state.loadCart();
              await state.prefetchMissingCartThumbnails();
            },
          ),
          const SizedBox(width: 6),
        ],
      ),
      body: RefreshIndicator(
        color: NovaColors.greenPrimary,
        onRefresh: () async {
          await state.loadCart();
          await state.prefetchMissingCartThumbnails();
        },
        child: cart.items.isEmpty
            ? ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                children: [
                  const SizedBox(height: 68),
                  NovaEmptyView(
                    icon: Icons.shopping_bag_outlined,
                    title: l10n.emptyBagTitle,
                    subtitle: l10n.emptyBagSubtitle,
                    actionLabel: l10n.continueShopping,
                    onAction: () {
                      NovaMotion.hapticSelection();
                      state.setSelectedTab(1);
                    },
                  ),
                ],
              )
            : LayoutBuilder(
                builder: (context, constraints) {
                  final w = constraints.maxWidth;
                  final hPad = NovaBreakpoints.horizontalPadding(w);
                  final isDesktop = w >= NovaBreakpoints.desktop;

                  if (isDesktop) {
                    return SingleChildScrollView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: EdgeInsets.symmetric(
                        horizontal: hPad,
                        vertical: 28,
                      ),
                      child: NovaMaxWidth(
                        maxWidth: 1120,
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              flex: 7,
                              child: Column(
                                children: [
                                  for (var i = 0; i < cart.items.length; i++) ...[
                                    if (i > 0) const SizedBox(height: 12),
                                    NovaCartItemTile(
                                      item: cart.items[i],
                                      onTapProduct: () =>
                                          _openProduct(cart.items[i]),
                                      onRemovedWithUndo: _handleRemovedWithUndo,
                                    ),
                                  ],
                                ],
                              ),
                            ),
                            const SizedBox(width: 28),
                            Expanded(
                              flex: 5,
                              child: _CartSummaryPanel(
                                cart: cart,
                                asCard: true,
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  }

                  return Column(
                    children: [
                      Expanded(
                        child: NovaMaxWidth(
                          maxWidth: 720,
                          child: ListView.separated(
                            physics: const AlwaysScrollableScrollPhysics(),
                            padding: EdgeInsets.fromLTRB(hPad, 16, hPad, 20),
                            itemCount: cart.items.length + 1,
                            separatorBuilder: (_, _) =>
                                const SizedBox(height: 12),
                            itemBuilder: (_, index) {
                              if (index == cart.items.length) {
                                return Padding(
                                  padding: const EdgeInsets.only(top: 4),
                                  child: Row(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    children: [
                                      const Icon(
                                        Icons.swipe_left_outlined,
                                        size: 13.5,
                                        color: NovaColors.inkMuted,
                                      ),
                                      const SizedBox(width: 6),
                                      Flexible(
                                        child: Text(
                                          'Swipe an item left or tap × to remove',
                                          textAlign: TextAlign.center,
                                          maxLines: 2,
                                          overflow: TextOverflow.ellipsis,
                                          style: NovaTypography.caption(),
                                        ),
                                      ),
                                    ],
                                  ),
                                );
                              }
                              final item = cart.items[index];
                              return NovaCartItemTile(
                                item: item,
                                onTapProduct: () => _openProduct(item),
                                onRemovedWithUndo: _handleRemovedWithUndo,
                              );
                            },
                          ),
                        ),
                      ),
                      _CartSummaryPanel(cart: cart, asCard: false),
                    ],
                  );
                },
              ),
      ),
    );
  }
}

class _CartSummaryPanel extends StatelessWidget {
  const _CartSummaryPanel({
    required this.cart,
    required this.asCard,
  });

  final CartData cart;
  final bool asCard;

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final l10n = NovaStrings.of(context);
    final subtotalNum = double.tryParse(cart.subtotal) ?? 0.0;
    const deliveryFee = 2.0; // Preserve existing $2.00 delivery rule
    final estimatedNum = subtotalNum + deliveryFee;
    final estimatedTotal = estimatedNum.toStringAsFixed(2);
    final hasStockError = cart.items.any((i) => !i.hasSufficientStock);
    final fxFormatted =
        NumberFormat('#,##0', 'en_US').format(state.exchangeRate.round());
    final approxKhr = NumberFormat('#,##0', 'en_US')
        .format((estimatedNum * state.exchangeRate).round());

    final content = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (asCard) ...[
          Text(
            l10n.stepSummaryShort,
            style: NovaTypography.headingSmall(isKhmer: l10n.isKhmer),
          ),
          const SizedBox(height: 16),
        ],
        _SummaryLine(
          label: l10n.subtotal,
          value: state.formatPrice(pair: cart.pricing, usdAmount: cart.subtotal),
        ),
        const SizedBox(height: 7),
        _SummaryLine(
          label: l10n.delivery,
          value: state.formatPrice(usdAmount: deliveryFee.toStringAsFixed(2)),
        ),
        const Padding(
          padding: EdgeInsets.symmetric(vertical: 12),
          child: Divider(height: 1),
        ),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Flexible(
              child: Text(
                l10n.estimatedTotal,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w700,
                  color: NovaColors.inkPrimary,
                ),
              ),
            ),
            const SizedBox(width: 12),
            Flexible(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(
                    state.formatPrice(usdAmount: estimatedTotal),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: NovaTypography.price(
                      fontSize: 18,
                      fontWeight: FontWeight.w700,
                      color: NovaColors.greenPrimary,
                    ),
                  ),
                  if (state.currency == 'USD')
                    Text(
                      '≈ $approxKhr ៛ · FX $fxFormatted',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: NovaTypography.caption(color: NovaColors.inkMuted)
                          .copyWith(fontFeatures: NovaTypography.tabular),
                    ),
                ],
              ),
            ),
          ],
        ),
        if (hasStockError) ...[
          const SizedBox(height: 10),
          Text(
            'Adjust quantities on highlighted items before checking out.',
            textAlign: TextAlign.center,
            style: NovaTypography.caption(color: NovaColors.danger),
          ),
        ],
        const SizedBox(height: 16),
        SizedBox(
          width: double.infinity,
          child: ElevatedButton.icon(
            onPressed: hasStockError
                ? null
                : () {
                    NovaMotion.hapticLight();
                    Navigator.of(context).push(
                      novaFadeSlideRoute(const CheckoutScreen()),
                    );
                  },
            icon: const Icon(Icons.lock_outline_rounded, size: 16),
            label: Text(l10n.proceedToCheckout),
          ),
        ),
      ],
    );

    if (asCard) {
      return Container(
        padding: const EdgeInsets.all(22),
        decoration: BoxDecoration(
          color: NovaColors.bgMain,
          borderRadius: BorderRadius.circular(NovaRadius.card),
          border: Border.all(color: NovaColors.border),
        ),
        child: content,
      );
    }

    return Container(
      decoration: BoxDecoration(
        color: NovaColors.bgMain,
        border: const Border(top: BorderSide(color: NovaColors.border)),
        boxShadow: NovaShadows.stickyBar,
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 14, 20, 16),
          child: content,
        ),
      ),
    );
  }
}

class _SummaryLine extends StatelessWidget {
  const _SummaryLine({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Expanded(
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: NovaTypography.bodySmall(
              color: NovaColors.inkSecondary,
            ).copyWith(fontSize: 13.5),
          ),
        ),
        const SizedBox(width: 12),
        Text(
          value,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: NovaTypography.price(
            fontSize: 13.5,
            fontWeight: FontWeight.w600,
            color: NovaColors.inkPrimary,
          ),
        ),
      ],
    );
  }
}

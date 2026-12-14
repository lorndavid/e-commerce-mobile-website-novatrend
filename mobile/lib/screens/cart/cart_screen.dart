import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/animations/app_motion.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/responsive/responsive_layout.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
import '../../models/catalog_models.dart';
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

  Future<void> _confirmClearBag() async {
    final l10n = NovaStrings.of(context);
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogCtx) => AlertDialog(
        title: Text(l10n.clearBag),
        content: Text(
          l10n.isKhmer
              ? 'តើអ្នកចង់ដកផលិតផលទាំងអស់ចេញពីកន្ត្រកឬ?'
              : 'Remove all items currently in your shopping bag?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogCtx).pop(false),
            child: Text(l10n.cancel),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: NovaColors.danger,
              minimumSize: const Size(0, 40),
            ),
            onPressed: () => Navigator.of(dialogCtx).pop(true),
            child: Text(l10n.clearBag),
          ),
        ],
      ),
    );
    if (confirmed == true && mounted) {
      NovaMotion.hapticLight();
      await context.read<AppState>().clearBag();
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final l10n = NovaStrings.of(context);
    final cart = state.cart;
    final bagProductIds = cart.items
        .map((e) => e.variant?.product?.id)
        .whereType<int>()
        .toSet();
    final routineSuggestions = state.routineSuggestions(
      excludeProductIds: bagProductIds,
      limit: 6,
    );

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
          if (cart.items.length > 1)
            TextButton(
              onPressed: _confirmClearBag,
              style: TextButton.styleFrom(
                foregroundColor: NovaColors.inkSecondary,
                padding: const EdgeInsets.symmetric(horizontal: 10),
                minimumSize: const Size(0, 36),
              ),
              child: Text(
                l10n.clearBag,
                style: TextStyle(
                  fontFamily: l10n.isKhmer
                      ? NovaTypography.khmerFamily
                      : NovaTypography.sansFamily,
                  fontFamilyFallback: NovaTypography.khmerFallback,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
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
                                crossAxisAlignment: CrossAxisAlignment.stretch,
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
                                  const SizedBox(height: 14),
                                  _BagDeliveryAssuranceBanner(
                                    label: l10n.cambodiaDeliveryPromise,
                                    isKhmer: l10n.isKhmer,
                                  ),
                                  if (routineSuggestions.isNotEmpty) ...[
                                    const SizedBox(height: 24),
                                    _BagRoutineSuggestionsSection(
                                      title: l10n.completeYourRoutine,
                                      products: routineSuggestions,
                                      isKhmer: l10n.isKhmer,
                                      onOpenProduct: (p) =>
                                          Navigator.of(context).push(
                                        novaFadeSlideRoute(
                                          ProductDetailScreen(
                                            slug: p.slug,
                                            initialProduct: p,
                                            heroTag: 'bag-rec-${p.id}',
                                          ),
                                        ),
                                      ),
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
                          child: ListView(
                            physics: const AlwaysScrollableScrollPhysics(),
                            padding: EdgeInsets.fromLTRB(hPad, 16, hPad, 24),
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
                              const SizedBox(height: 14),
                              _BagDeliveryAssuranceBanner(
                                label: l10n.cambodiaDeliveryPromise,
                                isKhmer: l10n.isKhmer,
                              ),
                              if (routineSuggestions.isNotEmpty) ...[
                                const SizedBox(height: 22),
                                _BagRoutineSuggestionsSection(
                                  title: l10n.completeYourRoutine,
                                  products: routineSuggestions,
                                  isKhmer: l10n.isKhmer,
                                  onOpenProduct: (p) =>
                                      Navigator.of(context).push(
                                    novaFadeSlideRoute(
                                      ProductDetailScreen(
                                        slug: p.slug,
                                        initialProduct: p,
                                        heroTag: 'bag-rec-${p.id}',
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ],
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
              child: Text(
                state.formatPrice(usdAmount: estimatedTotal),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.end,
                style: NovaTypography.price(
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                  color: NovaColors.greenPrimary,
                ),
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
        borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
        border: const Border(top: BorderSide(color: NovaColors.border)),
        boxShadow: NovaShadows.stickyBar,
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 14, 20, 14),
          child: content,
        ),
      ),
    );
  }
}

class _BagDeliveryAssuranceBanner extends StatelessWidget {
  const _BagDeliveryAssuranceBanner({
    required this.label,
    required this.isKhmer,
  });

  final String label;
  final bool isKhmer;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: NovaColors.greenSoft,
        borderRadius: BorderRadius.circular(NovaRadius.input),
        border: Border.all(
          color: NovaColors.greenPrimary.withValues(alpha: 0.14),
        ),
      ),
      child: Row(
        children: [
          Container(
            width: 30,
            height: 30,
            decoration: const BoxDecoration(
              color: Colors.white,
              shape: BoxShape.circle,
            ),
            child: const Icon(
              Icons.local_shipping_outlined,
              size: 16,
              color: NovaColors.greenPrimary,
            ),
          ),
          const SizedBox(width: 11),
          Expanded(
            child: Text(
              label,
              style: NovaTypography.bodySmall(
                color: NovaColors.greenDark,
                fontWeight: FontWeight.w500,
                isKhmer: isKhmer,
              ).copyWith(fontSize: 12),
            ),
          ),
        ],
      ),
    );
  }
}

class _BagRoutineSuggestionsSection extends StatelessWidget {
  const _BagRoutineSuggestionsSection({
    required this.title,
    required this.products,
    required this.isKhmer,
    required this.onOpenProduct,
  });

  final String title;
  final List<Product> products;
  final bool isKhmer;
  final ValueChanged<Product> onOpenProduct;

  @override
  Widget build(BuildContext context) {
    final textScale = MediaQuery.textScalerOf(context).scale(14) / 14.0;
    const cardW = 162.0;
    final cardH = NovaBreakpoints.productCarouselCardHeight(
      cardW,
      textScale: textScale,
      isKhmer: isKhmer,
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: NovaTypography.headingSmall(
            color: NovaColors.inkPrimary,
            isKhmer: isKhmer,
          ),
        ),
        const SizedBox(height: 12),
        SizedBox(
          height: cardH,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            itemCount: products.length,
            separatorBuilder: (_, _) => const SizedBox(width: 12),
            itemBuilder: (_, i) => NovaProductCard(
              width: cardW,
              product: products[i],
              heroPrefix: 'bag-rec',
              onTap: () => onOpenProduct(products[i]),
            ),
          ),
        ),
      ],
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

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';
import '../checkout/checkout_screen.dart';

class CartScreen extends StatelessWidget {
  const CartScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final cart = state.cart;

    return Scaffold(
      appBar: AppBar(
        title: Text('Shopping Bag (${cart.itemsCount})'),
        actions: [
          IconButton(
            tooltip: 'Refresh Bag',
            icon: const Icon(Icons.refresh_rounded),
            onPressed: () => state.loadCart(),
          ),
        ],
      ),
      body: RefreshIndicator(
        color: NovaColors.greenPrimary,
        onRefresh: () => state.loadCart(),
        child: cart.items.isEmpty
            ? ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                children: [
                  const SizedBox(height: 80),
                  NovaEmptyView(
                    icon: Icons.shopping_bag_outlined,
                    title: 'Your bag is empty',
                    subtitle:
                        'Explore authentic Korean & French skincare formulas synced live with NovaTrend.',
                    actionLabel: 'CONTINUE SHOPPING',
                    onAction: () => state.setSelectedTab(1),
                  ),
                ],
              )
            : Column(
                children: [
                  Expanded(
                    child: ListView.separated(
                      padding: const EdgeInsets.all(16),
                      itemCount: cart.items.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 12),
                      itemBuilder: (context, index) => _CartItemTile(item: cart.items[index]),
                    ),
                  ),
                  _CartSummaryBar(cart: cart),
                ],
              ),
      ),
    );
  }
}

class _CartItemTile extends StatefulWidget {
  const _CartItemTile({required this.item});

  final CartItem item;

  @override
  State<_CartItemTile> createState() => _CartItemTileState();
}

class _CartItemTileState extends State<_CartItemTile> {
  bool _busy = false;

  Future<void> _updateQty(int newQty) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await context.read<AppState>().updateCartItem(widget.item.id, newQty);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString()), backgroundColor: NovaColors.danger),
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final item = widget.item;
    final productName = cleanCatalogLabel(item.variant?.product?.name ?? 'Skincare Item');
    final variantName = cleanCatalogLabel(item.variant?.variantName ?? '');
    final brandName = item.variant?.product?.brandName ?? 'NOVATREND';

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: item.hasSufficientStock ? NovaColors.border : NovaColors.danger,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 54,
                height: 54,
                decoration: BoxDecoration(
                  color: NovaColors.greenSoft,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(
                  Icons.spa_outlined,
                  color: NovaColors.greenPrimary,
                  size: 24,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      brandName.toUpperCase(),
                      style: const TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.8,
                        color: NovaColors.greenSecondary,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      productName,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                        color: NovaColors.inkPrimary,
                      ),
                    ),
                    if (variantName.isNotEmpty)
                      Text(
                        variantName,
                        style: const TextStyle(
                          fontSize: 12,
                          color: NovaColors.inkSecondary,
                        ),
                      ),
                  ],
                ),
              ),
              IconButton(
                tooltip: 'Remove item',
                visualDensity: VisualDensity.compact,
                icon: const Icon(Icons.delete_outline, size: 20, color: NovaColors.inkMuted),
                onPressed: _busy ? null : () => _updateQty(0),
              ),
            ],
          ),
          if (!item.hasSufficientStock) ...[
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(
                color: NovaColors.dangerSoft,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Text(
                'Only ${item.availableQuantity} unit(s) available in stock. Please reduce quantity.',
                style: const TextStyle(fontSize: 11.5, color: NovaColors.danger),
              ),
            ),
          ],
          const SizedBox(height: 10),
          Row(
            children: [
              Container(
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: NovaColors.border),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    IconButton(
                      visualDensity: VisualDensity.compact,
                      icon: const Icon(Icons.remove, size: 16),
                      onPressed: _busy ? null : () => _updateQty(item.quantity - 1),
                    ),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      child: Text(
                        '${item.quantity}',
                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5),
                      ),
                    ),
                    IconButton(
                      visualDensity: VisualDensity.compact,
                      icon: const Icon(Icons.add, size: 16),
                      onPressed: (_busy || item.quantity >= item.availableQuantity)
                          ? null
                          : () => _updateQty(item.quantity + 1),
                    ),
                  ],
                ),
              ),
              const Spacer(),
              Text(
                state.formatPrice(pair: item.linePricing, usdAmount: item.lineTotal),
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  color: NovaColors.inkPrimary,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _CartSummaryBar extends StatelessWidget {
  const _CartSummaryBar({required this.cart});

  final CartData cart;

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final subtotalNum = double.tryParse(cart.subtotal) ?? 0.0;
    final estimatedTotal = (subtotalNum + 2.0).toStringAsFixed(2);
    final hasStockError = cart.items.any((i) => !i.hasSufficientStock);

    return Container(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 18),
      decoration: const BoxDecoration(
        color: NovaColors.bgSecondary,
        border: Border(top: BorderSide(color: NovaColors.border)),
      ),
      child: SafeArea(
        top: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Subtotal', style: TextStyle(fontSize: 13, color: NovaColors.inkSecondary)),
                Text(
                  state.formatPrice(pair: cart.pricing, usdAmount: cart.subtotal),
                  style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Delivery (1–3 days)',
                  style: TextStyle(fontSize: 13, color: NovaColors.inkSecondary),
                ),
                Text(
                  state.formatPrice(usdAmount: '2.00'),
                  style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
                ),
              ],
            ),
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 10),
              child: Divider(height: 1),
            ),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Estimated Total',
                  style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                ),
                Text(
                  state.formatPrice(usdAmount: estimatedTotal),
                  style: const TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w800,
                    color: NovaColors.greenPrimary,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: hasStockError
                    ? null
                    : () => Navigator.of(context).push(
                          MaterialPageRoute(builder: (_) => const CheckoutScreen()),
                        ),
                child: const Text('PROCEED TO CHECKOUT'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

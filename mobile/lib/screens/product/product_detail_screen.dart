import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/catalog_models.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';

class ProductDetailScreen extends StatefulWidget {
  const ProductDetailScreen({
    super.key,
    required this.slug,
    this.initialProduct,
  });

  final String slug;
  final Product? initialProduct;

  @override
  State<ProductDetailScreen> createState() => _ProductDetailScreenState();
}

class _ProductDetailScreenState extends State<ProductDetailScreen> {
  Product? _product;
  ProductVariant? _selectedVariant;
  int _quantity = 1;
  bool _loading = true;
  bool _adding = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _product = widget.initialProduct;
    _selectedVariant = _product?.defaultVariant;
    _loadLatestProduct();
  }

  Future<void> _loadLatestProduct() async {
    try {
      final fresh = await context.read<AppState>().repository.getProductBySlug(widget.slug);
      if (!mounted) return;
      setState(() {
        _product = fresh;
        _selectedVariant = fresh.variants.firstWhere(
          (v) => v.id == _selectedVariant?.id,
          orElse: () => fresh.defaultVariant ?? fresh.variants.first,
        );
        _error = null;
      });
    } catch (e) {
      if (!mounted) return;
      if (_product == null) {
        setState(() => _error = e.toString());
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _addToBag() async {
    final variant = _selectedVariant;
    if (variant == null || !variant.inStock || _adding) return;

    setState(() => _adding = true);
    try {
      await context.read<AppState>().addToCart(variant.id, quantity: _quantity);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Added $_quantity × ${cleanCatalogLabel(_product?.name)} to bag'),
          action: SnackBarAction(
            label: 'VIEW BAG',
            textColor: const Color(0xFF7EE2B8),
            onPressed: () {
              Navigator.of(context).popUntil((r) => r.isFirst);
              context.read<AppState>().setSelectedTab(2);
            },
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString()), backgroundColor: NovaColors.danger),
      );
    } finally {
      if (mounted) setState(() => _adding = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final product = _product;

    if (product == null && _loading) {
      return const Scaffold(
        body: Center(child: CircularProgressIndicator(color: NovaColors.greenPrimary)),
      );
    }

    if (product == null) {
      return Scaffold(
        appBar: AppBar(),
        body: NovaErrorView(
          message: _error ?? 'Product not found.',
          onRetry: _loadLatestProduct,
        ),
      );
    }

    final variant = _selectedVariant ?? product.defaultVariant;
    final inStock = variant?.inStock ?? false;
    final maxQty = (variant?.availableQuantity ?? 0).clamp(1, 50);
    final imageUrl = resolveProductImageUrl(
      product,
      variantId: variant?.id,
      activeOrigin: state.apiOrigin,
    );
    final wishlisted = state.isInWishlist(product.id);

    return Scaffold(
      appBar: AppBar(
        title: Text(cleanCatalogLabel(product.brand?.name ?? 'Formula Details')),
        actions: [
          IconButton(
            icon: Icon(
              wishlisted ? Icons.favorite : Icons.favorite_border,
              color: wishlisted ? NovaColors.abaRed : NovaColors.inkPrimary,
            ),
            onPressed: () async {
              if (!state.isAuthenticated) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Sign in under Account to save favorites.')),
                );
                return;
              }
              await state.toggleWishlist(product.id, variantId: variant?.id);
            },
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.only(bottom: 110),
        children: [
          AspectRatio(
            aspectRatio: 1.05,
            child: NovaNetworkImage(url: imageUrl),
          ),
          Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    if (product.brand != null)
                      Text(
                        product.brand!.name.toUpperCase(),
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 1.0,
                          color: NovaColors.greenPrimary,
                        ),
                      ),
                    if (product.countryOfOrigin.isNotEmpty) ...[
                      const Text('  •  ', style: TextStyle(color: NovaColors.inkMuted)),
                      Text(
                        product.countryOfOrigin,
                        style: const TextStyle(fontSize: 11.5, color: NovaColors.inkSecondary),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  cleanCatalogLabel(product.name),
                  style: NovaTheme.display(fontSize: 23),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Text(
                      state.formatPrice(
                        pair: variant?.pricing,
                        usdAmount: variant?.effectivePrice,
                      ),
                      style: const TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.w800,
                        color: NovaColors.greenPrimary,
                      ),
                    ),
                    const Spacer(),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: inStock ? NovaColors.greenSoft : NovaColors.dangerSoft,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        inStock
                            ? 'In Stock (${variant!.availableQuantity})'
                            : 'Out of Stock',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: inStock ? NovaColors.greenPrimary : NovaColors.danger,
                        ),
                      ),
                    ),
                  ],
                ),

                if (product.shortDescription != null &&
                    product.shortDescription!.trim().isNotEmpty) ...[
                  const SizedBox(height: 12),
                  Text(
                    product.shortDescription!,
                    style: const TextStyle(
                      fontSize: 14,
                      height: 1.5,
                      color: NovaColors.inkSecondary,
                    ),
                  ),
                ],

                // Variant selector
                if (product.variants.isNotEmpty) ...[
                  const SizedBox(height: 20),
                  const Text(
                    'SELECT SIZE / VARIANT',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.9,
                      color: NovaColors.inkSecondary,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: product.variants.map((v) {
                      final selected = variant?.id == v.id;
                      return ChoiceChip(
                        label: Text(
                          '${cleanCatalogLabel(v.variantName)} • ${state.formatPrice(pair: v.pricing, usdAmount: v.effectivePrice)}',
                        ),
                        selected: selected,
                        labelStyle: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                          color: selected ? Colors.white : NovaColors.inkPrimary,
                        ),
                        onSelected: (_) {
                          setState(() {
                            _selectedVariant = v;
                            _quantity = 1;
                          });
                        },
                      );
                    }).toList(),
                  ),
                ],

                // Quantity Stepper
                const SizedBox(height: 20),
                Row(
                  children: [
                    const Text(
                      'QUANTITY',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.9,
                        color: NovaColors.inkSecondary,
                      ),
                    ),
                    const Spacer(),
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
                            icon: const Icon(Icons.remove, size: 18),
                            onPressed: _quantity > 1
                                ? () => setState(() => _quantity--)
                                : null,
                          ),
                          Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 12),
                            child: Text(
                              '$_quantity',
                              style: const TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                          IconButton(
                            visualDensity: VisualDensity.compact,
                            icon: const Icon(Icons.add, size: 18),
                            onPressed: (inStock && _quantity < maxQty)
                                ? () => setState(() => _quantity++)
                                : null,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),

                // Clinical Details Sections
                if (product.details != null) ...[
                  const SizedBox(height: 22),
                  const Divider(),
                  if (product.details!.skinTypes.isNotEmpty) ...[
                    const SizedBox(height: 12),
                    const Text(
                      'SUITABLE SKIN TYPES',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.9,
                        color: NovaColors.inkSecondary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: product.details!.skinTypes
                          .map(
                            (st) => Chip(
                              backgroundColor: NovaColors.greenSoft,
                              side: BorderSide.none,
                              label: Text(
                                st,
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  color: NovaColors.greenPrimary,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                          )
                          .toList(),
                    ),
                  ],
                  if (product.details!.benefits.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    const Text(
                      'KEY CLINICAL BENEFITS',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.9,
                        color: NovaColors.inkSecondary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    for (final b in product.details!.benefits)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 6),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Padding(
                              padding: EdgeInsets.only(top: 2),
                              child: Icon(
                                Icons.check_circle_outline,
                                size: 15,
                                color: NovaColors.greenPrimary,
                              ),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                b,
                                style: const TextStyle(
                                  fontSize: 13,
                                  color: NovaColors.inkPrimary,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                  ],
                  if (product.details!.howToUse != null &&
                      product.details!.howToUse!.trim().isNotEmpty) ...[
                    const SizedBox(height: 14),
                    _DetailExpandTile(
                      title: 'How to Use',
                      content: product.details!.howToUse!,
                    ),
                  ],
                  if (product.details!.ingredients != null &&
                      product.details!.ingredients!.trim().isNotEmpty)
                    _DetailExpandTile(
                      title: 'Full Ingredients',
                      content: product.details!.ingredients!,
                    ),
                ],
                if (product.description != null &&
                    product.description!.trim().isNotEmpty) ...[
                  const SizedBox(height: 12),
                  _DetailExpandTile(
                    title: 'Formula Overview',
                    content: product.description!,
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
      bottomSheet: Container(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 18),
        decoration: const BoxDecoration(
          color: Colors.white,
          border: Border(top: BorderSide(color: NovaColors.border)),
        ),
        child: SafeArea(
          top: false,
          child: Row(
            children: [
              Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'TOTAL',
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.8,
                      color: NovaColors.inkMuted,
                    ),
                  ),
                  Text(
                    state.formatPrice(
                      usdAmount:
                          ((double.tryParse(variant?.effectivePrice ?? '0') ?? 0) * _quantity)
                              .toStringAsFixed(2),
                    ),
                    style: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w800,
                      color: NovaColors.inkPrimary,
                    ),
                  ),
                ],
              ),
              const SizedBox(width: 16),
              Expanded(
                child: ElevatedButton.icon(
                  onPressed: inStock && !_adding ? _addToBag : null,
                  icon: _adding
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.white,
                          ),
                        )
                      : const Icon(Icons.shopping_bag_outlined, size: 18),
                  label: Text(inStock ? 'ADD TO BAG' : 'OUT OF STOCK'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _DetailExpandTile extends StatelessWidget {
  const _DetailExpandTile({required this.title, required this.content});

  final String title;
  final String content;

  @override
  Widget build(BuildContext context) {
    return ExpansionTile(
      tilePadding: EdgeInsets.zero,
      childrenPadding: const EdgeInsets.only(bottom: 12),
      title: Text(
        title,
        style: const TextStyle(
          fontSize: 14,
          fontWeight: FontWeight.w700,
          color: NovaColors.inkPrimary,
        ),
      ),
      children: [
        Align(
          alignment: Alignment.centerLeft,
          child: Text(
            content,
            style: const TextStyle(
              fontSize: 13,
              height: 1.55,
              color: NovaColors.inkSecondary,
            ),
          ),
        ),
      ],
    );
  }
}

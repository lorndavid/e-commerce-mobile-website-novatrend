import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/theme/app_theme.dart';
import '../core/utils/formatters.dart';
import '../models/cart_order_models.dart';
import '../models/catalog_models.dart';
import '../providers/app_state.dart';

class NovaBrandWordmark extends StatelessWidget {
  const NovaBrandWordmark({super.key, this.compact = false});

  final bool compact;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.symmetric(
        horizontal: compact ? 8 : 11,
        vertical: compact ? 3 : 4,
      ),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: NovaColors.inkPrimary.withValues(alpha: 0.75), width: 1.2),
      ),
      child: Text(
        'NOVATREND',
        style: NovaTheme.wordmark(
          fontSize: compact ? 16 : 19,
          color: NovaColors.inkPrimary,
          letterSpacing: 1.4,
        ),
      ),
    );
  }
}

class NovaNetworkImage extends StatelessWidget {
  const NovaNetworkImage({
    super.key,
    required this.url,
    this.fit = BoxFit.cover,
    this.width,
    this.height,
    this.borderRadius,
  });

  final String url;
  final BoxFit fit;
  final double? width;
  final double? height;
  final BorderRadius? borderRadius;

  @override
  Widget build(BuildContext context) {
    Widget child = url.trim().isEmpty
        ? _placeholder()
        : Image.network(
            url,
            width: width,
            height: height,
            fit: fit,
            loadingBuilder: (context, img, progress) {
              if (progress == null) return img;
              return _placeholder(loading: true);
            },
            errorBuilder: (_, _, _) => _placeholder(),
          );

    if (borderRadius != null) {
      child = ClipRRect(borderRadius: borderRadius!, child: child);
    }
    return child;
  }

  Widget _placeholder({bool loading = false}) {
    return Container(
      width: width,
      height: height,
      color: NovaColors.bgSecondary,
      alignment: Alignment.center,
      child: loading
          ? const SizedBox(
              width: 18,
              height: 18,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: NovaColors.greenPrimary,
              ),
            )
          : Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.spa_outlined,
                  size: 26,
                  color: NovaColors.greenPrimary.withValues(alpha: 0.35),
                ),
                const SizedBox(height: 4),
                Text(
                  'NOVATREND',
                  style: NovaTheme.wordmark(
                    fontSize: 11,
                    color: NovaColors.inkMuted,
                    letterSpacing: 1.6,
                  ),
                ),
              ],
            ),
    );
  }
}

class AbaKhqrBadge extends StatelessWidget {
  const AbaKhqrBadge({super.key, this.size = 44});

  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: NovaColors.abaNavy,
        borderRadius: BorderRadius.circular(size * 0.24),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          Expanded(
            flex: 56,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 3),
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: RichText(
                  text: const TextSpan(
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 0.4,
                      color: Colors.white,
                      height: 1.0,
                    ),
                    children: [
                      TextSpan(text: 'ABA'),
                      TextSpan(
                        text: "'",
                        style: TextStyle(color: NovaColors.abaRed),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          Expanded(
            flex: 44,
            child: Container(
              width: double.infinity,
              color: NovaColors.abaRed,
              padding: const EdgeInsets.symmetric(horizontal: 3),
              alignment: Alignment.center,
              child: const FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  'KHQR',
                  style: TextStyle(
                    fontSize: 9.5,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 0.75,
                    color: Colors.white,
                    height: 1.0,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class NovaStatusPill extends StatelessWidget {
  const NovaStatusPill({super.key, required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    final lower = status.toLowerCase();
    Color bg = NovaColors.bgHover;
    Color fg = NovaColors.inkSecondary;

    if (lower == 'paid' || lower == 'approved' || lower == 'delivered' || lower == 'confirmed') {
      bg = NovaColors.greenSoft;
      fg = NovaColors.greenPrimary;
    } else if (lower == 'pending' || lower == 'pre_auth' || lower == 'pre-auth' || lower == 'processing' || lower == 'packed' || lower == 'shipped') {
      bg = NovaColors.abaSoft;
      fg = NovaColors.abaBlue;
    } else if (lower == 'refunded') {
      bg = const Color(0xFFF3E8FF);
      fg = const Color(0xFF6B21A8);
    } else if (lower == 'unpaid' || lower == 'partially_refunded') {
      bg = NovaColors.warningSoft;
      fg = NovaColors.warning;
    } else if (lower == 'cancelled' || lower == 'failed' || lower == 'declined' || lower == 'returned') {
      bg = NovaColors.dangerSoft;
      fg = NovaColors.danger;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        status.replaceAll('_', ' ').toUpperCase(),
        style: TextStyle(
          fontSize: 10,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.5,
          color: fg,
        ),
      ),
    );
  }
}

class NovaProductCard extends StatefulWidget {
  const NovaProductCard({
    super.key,
    required this.product,
    required this.onTap,
    this.width,
  });

  final Product product;
  final VoidCallback onTap;
  final double? width;

  @override
  State<NovaProductCard> createState() => _NovaProductCardState();
}

class _NovaProductCardState extends State<NovaProductCard> {
  bool _adding = false;

  Future<void> _quickAdd() async {
    final variant = widget.product.defaultVariant;
    if (variant == null || !variant.inStock || _adding) return;

    setState(() => _adding = true);
    try {
      await context.read<AppState>().addToCart(variant.id, quantity: 1);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Added ${cleanCatalogLabel(widget.product.name)} to bag'),
          duration: const Duration(seconds: 2),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(e.toString()),
          backgroundColor: NovaColors.danger,
        ),
      );
    } finally {
      if (mounted) setState(() => _adding = false);
    }
  }

  Future<void> _toggleWishlist() async {
    final state = context.read<AppState>();
    if (!state.isAuthenticated) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Sign in under Account to save items to your wishlist.')),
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
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final variant = widget.product.defaultVariant;
    final inStock = variant?.inStock ?? false;
    final imageUrl = resolveProductImageUrl(
      widget.product,
      variantId: variant?.id,
      activeOrigin: state.apiOrigin,
    );
    final wishlisted = state.isInWishlist(widget.product.id);

    return GestureDetector(
      onTap: widget.onTap,
      child: Container(
        width: widget.width,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: NovaColors.border),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            AspectRatio(
              aspectRatio: 1.0,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  NovaNetworkImage(url: imageUrl),
                  if (!inStock)
                    Positioned(
                      left: 10,
                      top: 10,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: Colors.black.withValues(alpha: 0.72),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: const Text(
                          'SOLD OUT',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 9,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 0.8,
                          ),
                        ),
                      ),
                    )
                  else if (variant?.salePrice != null)
                    Positioned(
                      left: 10,
                      top: 10,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: NovaColors.greenPrimary,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: const Text(
                          'SALE',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 9,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 0.8,
                          ),
                        ),
                      ),
                    ),
                  Positioned(
                    right: 8,
                    top: 8,
                    child: Material(
                      color: Colors.white.withValues(alpha: 0.92),
                      shape: const CircleBorder(),
                      child: InkWell(
                        customBorder: const CircleBorder(),
                        onTap: _toggleWishlist,
                        child: Padding(
                          padding: const EdgeInsets.all(6),
                          child: Icon(
                            wishlisted ? Icons.favorite : Icons.favorite_border,
                            size: 16,
                            color: wishlisted ? NovaColors.abaRed : NovaColors.inkPrimary,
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
                padding: const EdgeInsets.fromLTRB(11, 10, 11, 10),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      cleanCatalogLabel(widget.product.brand?.name ?? 'NOVATREND').toUpperCase(),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.9,
                        color: NovaColors.greenSecondary,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      cleanCatalogLabel(widget.product.name),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        height: 1.25,
                        color: NovaColors.inkPrimary,
                      ),
                    ),
                    const Spacer(),
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                state.formatPrice(
                                  pair: variant?.pricing,
                                  usdAmount: variant?.effectivePrice,
                                ),
                                style: const TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w700,
                                  color: NovaColors.inkPrimary,
                                ),
                              ),
                              if (variant != null)
                                Text(
                                  cleanCatalogLabel(variant.variantName),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 10.5,
                                    color: NovaColors.inkMuted,
                                  ),
                                ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 6),
                        SizedBox(
                          width: 34,
                          height: 34,
                          child: Material(
                            color: inStock ? NovaColors.greenPrimary : NovaColors.border,
                            borderRadius: BorderRadius.circular(10),
                            child: InkWell(
                              borderRadius: BorderRadius.circular(10),
                              onTap: inStock ? _quickAdd : null,
                              child: Center(
                                child: _adding
                                    ? const SizedBox(
                                        width: 14,
                                        height: 14,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                          color: Colors.white,
                                        ),
                                      )
                                    : Icon(
                                        Icons.add_shopping_cart_rounded,
                                        size: 16,
                                        color: inStock ? Colors.white : NovaColors.inkMuted,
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
    );
  }
}

class NovaEmptyView extends StatelessWidget {
  const NovaEmptyView({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    this.actionLabel,
    this.onAction,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 56,
              height: 56,
              decoration: const BoxDecoration(
                color: NovaColors.greenSoft,
                shape: BoxShape.circle,
              ),
              child: Icon(icon, color: NovaColors.greenPrimary, size: 26),
            ),
            const SizedBox(height: 14),
            Text(
              title,
              textAlign: TextAlign.center,
              style: NovaTheme.display(fontSize: 17),
            ),
            const SizedBox(height: 6),
            Text(
              subtitle,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 13,
                height: 1.45,
                color: NovaColors.inkSecondary,
              ),
            ),
            if (actionLabel != null && onAction != null) ...[
              const SizedBox(height: 18),
              ElevatedButton(
                onPressed: onAction,
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                  child: Text(actionLabel!),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class NovaErrorView extends StatelessWidget {
  const NovaErrorView({
    super.key,
    required this.message,
    required this.onRetry,
  });

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return NovaEmptyView(
      icon: Icons.wifi_off_rounded,
      title: 'Unable to load data',
      subtitle: message,
      actionLabel: 'RETRY',
      onAction: onRetry,
    );
  }
}

/// Reusable on-demand ABA PayWay Transaction Detail bottom sheet (`transaction-detail` API).
/// Strictly called on user tap (ABA hard rate limit: 10 requests/minute).
Future<void> showPayWayTransactionDetailSheet(
  BuildContext context, {
  required String orderLabel,
  required Future<PayWayTransactionDetail> Function() loader,
}) async {
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.white,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
    ),
    builder: (sheetCtx) {
      return DraggableScrollableSheet(
        initialChildSize: 0.68,
        minChildSize: 0.42,
        maxChildSize: 0.92,
        expand: false,
        builder: (_, scrollCtrl) {
          return FutureBuilder<PayWayTransactionDetail>(
            future: loader(),
            builder: (ctx, snapshot) {
              return ListView(
                controller: scrollCtrl,
                padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
                children: [
                  Center(
                    child: Container(
                      width: 40,
                      height: 4,
                      decoration: BoxDecoration(
                        color: NovaColors.border,
                        borderRadius: BorderRadius.circular(99),
                      ),
                    ),
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      const AbaKhqrBadge(size: 38),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'ABA Transaction Details',
                              style: NovaTheme.display(fontSize: 17),
                            ),
                            Text(
                              orderLabel,
                              style: const TextStyle(
                                fontFamily: 'monospace',
                                fontSize: 12,
                                color: NovaColors.inkSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.close_rounded),
                        onPressed: () => Navigator.of(sheetCtx).pop(),
                      ),
                    ],
                  ),
                  const Divider(height: 22),
                  if (snapshot.connectionState == ConnectionState.waiting)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 42),
                      child: Center(
                        child: CircularProgressIndicator(color: NovaColors.abaBlue),
                      ),
                    )
                  else if (snapshot.hasError)
                    Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: NovaColors.dangerSoft,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: NovaColors.danger.withValues(alpha: 0.28)),
                      ),
                      child: Text(
                        cleanCatalogLabel(snapshot.error.toString()),
                        style: const TextStyle(fontSize: 13, color: NovaColors.inkPrimary),
                      ),
                    )
                  else if (snapshot.hasData) ...[
                    _PayWayDetailBody(detail: snapshot.data!),
                  ],
                ],
              );
            },
          );
        },
      );
    },
  );
}

class _PayWayDetailBody extends StatelessWidget {
  const _PayWayDetailBody({required this.detail});

  final PayWayTransactionDetail detail;

  Widget _kv(String label, String? value, {bool mono = false}) {
    if (value == null || value.trim().isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 132,
            child: Text(
              label,
              style: const TextStyle(fontSize: 12.5, color: NovaColors.inkSecondary),
            ),
          ),
          Expanded(
            child: Text(
              value,
              textAlign: TextAlign.right,
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                fontFamily: mono ? 'monospace' : null,
                color: NovaColors.inkPrimary,
              ),
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final ccy = detail.paymentCurrency ?? detail.originalCurrency ?? detail.localCurrency ?? 'USD';
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            NovaStatusPill(status: detail.paymentStatus),
            if (detail.totalAmount != null || detail.localAmount != null)
              Text(
                '${detail.totalAmount ?? detail.localAmount} $ccy',
                style: NovaTheme.display(fontSize: 20, color: NovaColors.abaNavy),
              ),
          ],
        ),
        const SizedBox(height: 16),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: NovaColors.bgSecondary,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: NovaColors.border),
          ),
          child: Column(
            children: [
              _kv('Transaction ID', detail.tranId, mono: true),
              _kv('Approval Code (APV)', detail.apv, mono: true),
              _kv('Payment Type', detail.paymentType),
              _kv('Bank Name', detail.bankName),
              _kv('Bank Ref', detail.bankRef, mono: true),
              _kv('Payer Account', detail.payerAccount, mono: true),
              _kv('Card Source', detail.cardSource),
              _kv(
                'Original Amount',
                detail.originalAmount != null
                    ? '${detail.originalAmount} ${detail.originalCurrency ?? ccy}'
                    : null,
              ),
              _kv(
                'Paid Amount',
                detail.paymentAmount != null
                    ? '${detail.paymentAmount} ${detail.paymentCurrency ?? ccy}'
                    : null,
              ),
              if (detail.discountAmount != null && detail.discountAmount != '0.00')
                _kv('Discount', '-${detail.discountAmount} $ccy'),
              if (detail.refundAmount != null && detail.refundAmount != '0.00')
                _kv('Total Refunded', '${detail.refundAmount} $ccy'),
              _kv('Gateway Date', detail.transactionDate),
            ],
          ),
        ),
        if (detail.transactionOperations.isNotEmpty) ...[
          const SizedBox(height: 16),
          const Text(
            'OPERATION HISTORY',
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.9,
              color: NovaColors.inkSecondary,
            ),
          ),
          const SizedBox(height: 8),
          for (final op in detail.transactionOperations)
            Container(
              margin: const EdgeInsets.only(bottom: 8),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: NovaColors.border),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          (op['status'] ?? op['type'] ?? 'OPERATION').toString().toUpperCase(),
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: NovaColors.abaNavy,
                          ),
                        ),
                        if (op['created_at'] != null || op['transaction_date'] != null)
                          Text(
                            (op['created_at'] ?? op['transaction_date']).toString(),
                            style: const TextStyle(fontSize: 11, color: NovaColors.inkMuted),
                          ),
                      ],
                    ),
                  ),
                  if (op['amount'] != null)
                    Text(
                      '${op['amount']} $ccy',
                      style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                    ),
                ],
              ),
            ),
        ],
        const SizedBox(height: 12),
        Text(
          detail.rateLimitNote ??
              'Retrieved on demand via ABA PayWay transaction-detail (10 req/min max; past transactions only).',
          style: const TextStyle(fontSize: 11, color: NovaColors.inkMuted, height: 1.4),
        ),
      ],
    );
  }
}

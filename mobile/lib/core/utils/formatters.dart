import 'package:intl/intl.dart';
import '../../models/catalog_models.dart';
import '../config/api_config.dart';

export 'clean_catalog_label.dart';

const Map<String, String> _productEditorialFallbacks = {
  'advanced-snail-96-mucin-power-essence-sample':
      'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=900&q=85',
  'anthelios-uvmune-400-invisible-fluid-spf50-sample':
      'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=900&q=85',
  'juicy-lasting-tint-sample':
      'https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=900&q=85',
};

const String _defaultProductFallbackUrl =
    'https://images.unsplash.com/photo-1612817288484-6f916006741a?auto=format&fit=crop&w=900&q=85';

const Map<String, String> _categoryEditorialFallbacks = {
  'skincare':
      'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=900&q=85',
  'serums-essences':
      'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85',
  'cleansers-toners':
      'https://images.unsplash.com/photo-1556228852-80b6e5eeff06?auto=format&fit=crop&w=900&q=85',
  'moisturizers':
      'https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?auto=format&fit=crop&w=900&q=85',
  'sunscreen-spf':
      'https://images.unsplash.com/photo-1526947425960-945c6e72858f?auto=format&fit=crop&w=900&q=85',
  'makeup-cosmetics':
      'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=900&q=85',
};

String formatDisplayPrice({
  FormattedPricePair? pair,
  String? usdAmount,
  required String currency,
  required double exchangeRate,
}) {
  if (pair != null) {
    return currency == 'KHR' ? pair.formattedKhr : pair.formattedUsd;
  }
  final parsed = double.tryParse(usdAmount ?? '0') ?? 0.0;
  if (currency == 'KHR') {
    final khr = (parsed * exchangeRate).round();
    final formatted = NumberFormat('#,##0', 'en_US').format(khr);
    return '$formatted ៛';
  }
  return '\$${parsed.toStringAsFixed(2)}';
}

/// Returns real integer discount percentage only when `salePrice` is strictly
/// lower than `sellingPrice` and both are positive numbers.
int? computeDiscountPercent({
  required String? sellingPrice,
  required String? salePrice,
}) {
  if (sellingPrice == null || salePrice == null) return null;
  final regular = double.tryParse(sellingPrice) ?? 0;
  final sale = double.tryParse(salePrice) ?? 0;
  if (regular <= 0 || sale <= 0 || sale >= regular) return null;
  final pct = (((regular - sale) / regular) * 100).round();
  return pct > 0 ? pct : null;
}

bool hasActiveDiscount(ProductVariant? variant) {
  if (variant == null) return false;
  return computeDiscountPercent(
        sellingPrice: variant.sellingPrice,
        salePrice: variant.salePrice,
      ) !=
      null;
}

String resolveProductImageUrl(
  Product product, {
  int? variantId,
  required String activeOrigin,
}) {
  if (product.images.isNotEmpty) {
    if (variantId != null) {
      for (final img in product.images) {
        if (img.productVariantId == variantId && img.url.isNotEmpty) {
          return ApiConfig.resolveRemoteUrl(img.url, activeOrigin);
        }
      }
    }
    final primary = product.images.firstWhere(
      (i) => i.isPrimary,
      orElse: () => product.images.first,
    );
    if (primary.url.isNotEmpty) {
      return ApiConfig.resolveRemoteUrl(primary.url, activeOrigin);
    }
  }

  return resolveProductImageFallbackBySlug(product.slug);
}

String resolveProductImageFallbackBySlug(String? slug) {
  if (slug != null && slug.isNotEmpty) {
    final fallback = _productEditorialFallbacks[slug];
    if (fallback != null) return fallback;
  }
  return _defaultProductFallbackUrl;
}

/// Returns deduplicated ordered gallery URLs for `ProductDetailScreen`.
List<String> resolveProductGalleryUrls(
  Product product, {
  int? preferredVariantId,
  required String activeOrigin,
}) {
  if (product.images.isEmpty) {
    return [resolveProductImageFallbackBySlug(product.slug)];
  }
  final sorted = [...product.images]
    ..sort((a, b) {
      final aVar = preferredVariantId != null && a.productVariantId == preferredVariantId ? 0 : 1;
      final bVar = preferredVariantId != null && b.productVariantId == preferredVariantId ? 0 : 1;
      if (aVar != bVar) return aVar.compareTo(bVar);
      if (a.isPrimary != b.isPrimary) return a.isPrimary ? -1 : 1;
      return a.sortOrder.compareTo(b.sortOrder);
    });

  final urls = <String>[];
  for (final img in sorted) {
    if (img.url.trim().isEmpty) continue;
    final resolved = ApiConfig.resolveRemoteUrl(img.url, activeOrigin);
    if (!urls.contains(resolved)) {
      urls.add(resolved);
    }
  }
  if (urls.isEmpty) {
    return [resolveProductImageFallbackBySlug(product.slug)];
  }
  return urls;
}

String resolveCategoryImageUrl(
  String slug, {
  String? backendUrl,
  required String activeOrigin,
}) {
  if (backendUrl != null && backendUrl.trim().isNotEmpty) {
    return ApiConfig.resolveRemoteUrl(backendUrl, activeOrigin);
  }
  return _categoryEditorialFallbacks[slug] ??
      'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=900&q=85';
}

String formatOrderTimestamp(String? iso) {
  if (iso == null || iso.isEmpty) return '—';
  final dt = DateTime.tryParse(iso)?.toLocal();
  if (dt == null) return iso;
  return DateFormat('dd MMM yyyy, HH:mm').format(dt);
}

bool looksLikeOfflineError(String message) {
  final lower = message.toLowerCase();
  return lower.contains('socketexception') ||
      lower.contains('failed host lookup') ||
      lower.contains('connection refused') ||
      lower.contains('connection failed') ||
      lower.contains('network is unreachable') ||
      lower.contains('clientexception') ||
      lower.contains('timed out') ||
      lower.contains('xmlhttprequest');
}

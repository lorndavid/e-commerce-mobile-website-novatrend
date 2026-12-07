import 'package:intl/intl.dart';
import '../../models/catalog_models.dart';
import '../config/api_config.dart';

const Map<String, String> _productEditorialFallbacks = {
  'advanced-snail-96-mucin-power-essence-sample':
      'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=900&q=85',
  'anthelios-uvmune-400-invisible-fluid-spf50-sample':
      'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=900&q=85',
  'juicy-lasting-tint-sample':
      'https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=900&q=85',
};

const Map<String, String> _categoryEditorialFallbacks = {
  'skincare':
      'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=800&q=80',
  'serums-essences':
      'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=800&q=80',
  'sunscreen-spf':
      'https://images.unsplash.com/photo-1526947425960-945c6e72858f?auto=format&fit=crop&w=800&q=80',
  'makeup-cosmetics':
      'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=800&q=80',
};

/// Removes dev seed/sample suffixes to match storefront visual hygiene.
String cleanCatalogLabel(String? label) {
  if (label == null || label.isEmpty) return '';
  return label
      .replaceAll(RegExp(r'\s*\[(Dev Seed|Dev Sample)\]', caseSensitive: false), '')
      .replaceAll(RegExp(r'\s*\((Dev Seed|Dev Sample)\)', caseSensitive: false), '')
      .trim();
}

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

  final fallback = _productEditorialFallbacks[product.slug];
  if (fallback != null) return fallback;

  return 'https://images.unsplash.com/photo-1612817288484-6f916006741a?auto=format&fit=crop&w=900&q=85';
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
      'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=800&q=80';
}

String formatOrderTimestamp(String? iso) {
  if (iso == null || iso.isEmpty) return '—';
  final dt = DateTime.tryParse(iso)?.toLocal();
  if (dt == null) return iso;
  return DateFormat('dd MMM yyyy, HH:mm').format(dt);
}

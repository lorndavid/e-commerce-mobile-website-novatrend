/// Removes development seed/sample suffixes consistently across brands,
/// products, variants, and cart/order snapshots.
String cleanCatalogLabel(String? label) {
  if (label == null || label.isEmpty) return '';
  return label
      .replaceAll(
        RegExp(r'\s*\[(Dev Seed|Dev Sample)\]', caseSensitive: false),
        '',
      )
      .replaceAll(
        RegExp(r'\s*\((Dev Seed|Dev Sample)\)', caseSensitive: false),
        '',
      )
      .trim();
}

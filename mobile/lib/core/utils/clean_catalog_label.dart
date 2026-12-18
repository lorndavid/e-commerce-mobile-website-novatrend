/// Removes development seed/sample tags like `[Dev Seed]` or `[DEVELOPMENT SEED DATA]`.
String cleanCatalogLabel(String? label) {
  if (label == null || label.isEmpty) return '';
  return label
      .replaceAll(
        RegExp(
          r'\s*[\[(]\s*(?:dev\s*(?:seed|sample|customer)|development\s*seed(?:\s*data)?|dev)\s*[\])]\s*',
          caseSensitive: false,
        ),
        ' ',
      )
      .replaceAll(RegExp(r'\s{2,}'), ' ')
      .trim();
}

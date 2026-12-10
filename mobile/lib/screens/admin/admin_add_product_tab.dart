import 'package:flutter/material.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/catalog_models.dart';

/// Quick catalog publishing form tab for `AdminHubScreen`.
class AdminAddProductTab extends StatelessWidget {
  const AdminAddProductTab({
    super.key,
    required this.brands,
    required this.categories,
    required this.selectedBrandId,
    required this.selectedCategoryId,
    required this.isFeatured,
    required this.creatingProduct,
    required this.nameController,
    required this.originController,
    required this.shortDescController,
    required this.variantNameController,
    required this.variantSkuController,
    required this.costController,
    required this.priceController,
    required this.onBrandChanged,
    required this.onCategoryChanged,
    required this.onFeaturedChanged,
    required this.onSubmit,
  });

  final List<Brand> brands;
  final List<Category> categories;
  final int? selectedBrandId;
  final int? selectedCategoryId;
  final bool isFeatured;
  final bool creatingProduct;
  final TextEditingController nameController;
  final TextEditingController originController;
  final TextEditingController shortDescController;
  final TextEditingController variantNameController;
  final TextEditingController variantSkuController;
  final TextEditingController costController;
  final TextEditingController priceController;
  final ValueChanged<int?> onBrandChanged;
  final ValueChanged<int?> onCategoryChanged;
  final ValueChanged<bool> onFeaturedChanged;
  final VoidCallback onSubmit;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final effectiveBrandId =
        brands.any((b) => b.id == selectedBrandId) ? selectedBrandId : null;
    final effectiveCategoryId = categories.any((c) => c.id == selectedCategoryId)
        ? selectedCategoryId
        : null;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(
          'Create Live Storefront Product',
          style: NovaTheme.display(fontSize: 18),
        ),
        const SizedBox(height: 4),
        const Text(
          'Products created here save directly to Laravel & appear immediately on both the Website and Mobile App.',
          style: TextStyle(fontSize: 12.5, color: NovaColors.inkSecondary),
        ),
        const SizedBox(height: 16),
        DropdownButtonFormField<int>(
          initialValue: effectiveBrandId,
          isExpanded: true,
          decoration: InputDecoration(labelText: l10n.brandLabel),
          items: brands
              .map(
                (b) => DropdownMenuItem(
                  value: b.id,
                  child: Text(
                    cleanCatalogLabel(b.name),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              )
              .toList(),
          onChanged: onBrandChanged,
        ),
        const SizedBox(height: 12),
        DropdownButtonFormField<int>(
          initialValue: effectiveCategoryId,
          isExpanded: true,
          decoration: InputDecoration(labelText: l10n.categoryLabel),
          items: categories
              .map(
                (c) => DropdownMenuItem(
                  value: c.id,
                  child: Text(
                    cleanCatalogLabel(c.name),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              )
              .toList(),
          onChanged: onCategoryChanged,
        ),
        const SizedBox(height: 12),
        TextField(
          controller: nameController,
          decoration: const InputDecoration(
            labelText: 'Product Name *',
            hintText: 'Centella Calming Barrier Serum',
          ),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: originController,
          decoration: const InputDecoration(labelText: 'Country of Origin *'),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: shortDescController,
          maxLines: 2,
          decoration: const InputDecoration(
            labelText: 'Short Clinical Description',
          ),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: variantSkuController,
          textCapitalization: TextCapitalization.characters,
          decoration: const InputDecoration(
            labelText: 'Variant SKU *',
            hintText: 'NT-CENTELLA-50ML',
          ),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: variantNameController,
          decoration: const InputDecoration(labelText: 'Variant Name *'),
        ),
        const SizedBox(height: 12),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: TextField(
                controller: costController,
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: const InputDecoration(labelText: 'Cost Price (USD)'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: TextField(
                controller: priceController,
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: const InputDecoration(
                  labelText: 'Selling Price (USD)',
                ),
              ),
            ),
          ],
        ),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('Featured on Storefront Home'),
          activeThumbColor: NovaColors.greenPrimary,
          value: isFeatured,
          onChanged: onFeaturedChanged,
        ),
        const SizedBox(height: 12),
        ElevatedButton.icon(
          onPressed: creatingProduct ? null : onSubmit,
          icon: creatingProduct
              ? const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: Colors.white,
                  ),
                )
              : const Icon(Icons.add_circle_outline),
          label: const Text('PUBLISH PRODUCT LIVE'),
        ),
      ],
    );
  }
}

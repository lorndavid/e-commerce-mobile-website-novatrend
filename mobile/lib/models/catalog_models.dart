int _toInt(dynamic v, [int fallback = 0]) {
  if (v is int) return v;
  if (v is num) return v.toInt();
  return int.tryParse(v?.toString() ?? '') ?? fallback;
}

bool _toBool(dynamic v, [bool fallback = false]) {
  if (v is bool) return v;
  if (v is num) return v != 0;
  if (v is String) return v.toLowerCase() == 'true' || v == '1';
  return fallback;
}

class PaginationMeta {
  const PaginationMeta({
    this.currentPage = 1,
    this.perPage = 15,
    this.total = 0,
    this.lastPage = 1,
  });

  final int currentPage;
  final int perPage;
  final int total;
  final int lastPage;

  factory PaginationMeta.fromJson(Map<String, dynamic> json) {
    return PaginationMeta(
      currentPage: _toInt(json['current_page'], 1),
      perPage: _toInt(json['per_page'], 15),
      total: _toInt(json['total'], 0),
      lastPage: _toInt(json['last_page'], 1),
    );
  }
}

class FormattedPricePair {
  const FormattedPricePair({
    required this.usd,
    required this.khr,
    required this.formattedUsd,
    required this.formattedKhr,
    required this.exchangeRate,
  });

  final String usd;
  final String khr;
  final String formattedUsd;
  final String formattedKhr;
  final String exchangeRate;

  factory FormattedPricePair.fromJson(Map<String, dynamic> json) {
    return FormattedPricePair(
      usd: json['usd']?.toString() ?? '0.00',
      khr: json['khr']?.toString() ?? '0',
      formattedUsd: json['formatted_usd']?.toString() ?? '\$0.00',
      formattedKhr: json['formatted_khr']?.toString() ?? '0 ៛',
      exchangeRate: json['exchange_rate']?.toString() ?? '4100.0000',
    );
  }
}

class Brand {
  const Brand({
    required this.id,
    required this.name,
    required this.slug,
    this.logo,
    this.country = '',
    this.description,
    this.officialWebsite,
    this.status = 'active',
    this.productsCount,
  });

  final int id;
  final String name;
  final String slug;
  final String? logo;
  final String country;
  final String? description;
  final String? officialWebsite;
  final String status;
  final int? productsCount;

  factory Brand.fromJson(Map<String, dynamic> json) {
    return Brand(
      id: _toInt(json['id']),
      name: json['name']?.toString() ?? '',
      slug: json['slug']?.toString() ?? '',
      logo: json['logo']?.toString(),
      country: json['country']?.toString() ?? '',
      description: json['description']?.toString(),
      officialWebsite: json['official_website']?.toString(),
      status: json['status']?.toString() ?? 'active',
      productsCount: json['products_count'] != null ? _toInt(json['products_count']) : null,
    );
  }
}

class Category {
  const Category({
    required this.id,
    this.parentId,
    required this.name,
    required this.slug,
    this.description,
    this.image,
    this.sortOrder = 0,
    this.status = 'active',
    this.children = const [],
    this.productsCount,
  });

  final int id;
  final int? parentId;
  final String name;
  final String slug;
  final String? description;
  final String? image;
  final int sortOrder;
  final String status;
  final List<Category> children;
  final int? productsCount;

  factory Category.fromJson(Map<String, dynamic> json) {
    final rawChildren = json['children'];
    return Category(
      id: _toInt(json['id']),
      parentId: json['parent_id'] != null ? _toInt(json['parent_id']) : null,
      name: json['name']?.toString() ?? '',
      slug: json['slug']?.toString() ?? '',
      description: json['description']?.toString(),
      image: json['image']?.toString(),
      sortOrder: _toInt(json['sort_order']),
      status: json['status']?.toString() ?? 'active',
      children: rawChildren is List
          ? rawChildren
              .whereType<Map<String, dynamic>>()
              .map(Category.fromJson)
              .toList()
          : const [],
      productsCount: json['products_count'] != null ? _toInt(json['products_count']) : null,
    );
  }
}

class ProductDetailsInfo {
  const ProductDetailsInfo({
    this.skinTypes = const [],
    this.skinConcerns = const [],
    this.benefits = const [],
    this.ingredients,
    this.howToUse,
    this.precautions,
    this.productOrigin,
  });

  final List<String> skinTypes;
  final List<String> skinConcerns;
  final List<String> benefits;
  final String? ingredients;
  final String? howToUse;
  final String? precautions;
  final String? productOrigin;

  factory ProductDetailsInfo.fromJson(Map<String, dynamic> json) {
    List<String> strList(dynamic raw) {
      if (raw is List) {
        return raw.map((e) => e.toString()).where((s) => s.isNotEmpty).toList();
      }
      return const [];
    }

    return ProductDetailsInfo(
      skinTypes: strList(json['skin_types']),
      skinConcerns: strList(json['skin_concerns']),
      benefits: strList(json['benefits']),
      ingredients: json['ingredients']?.toString(),
      howToUse: json['how_to_use']?.toString(),
      precautions: json['precautions']?.toString(),
      productOrigin: json['product_origin']?.toString(),
    );
  }
}

class ProductVariant {
  const ProductVariant({
    required this.id,
    required this.productId,
    required this.sku,
    this.barcode,
    required this.variantName,
    this.attributes = const {},
    required this.sellingPrice,
    this.salePrice,
    required this.effectivePrice,
    this.pricing,
    required this.inStock,
    required this.availableQuantity,
    this.isActive = true,
  });

  final int id;
  final int productId;
  final String sku;
  final String? barcode;
  final String variantName;
  final Map<String, String?> attributes;
  final String sellingPrice;
  final String? salePrice;
  final String effectivePrice;
  final FormattedPricePair? pricing;
  final bool inStock;
  final int availableQuantity;
  final bool isActive;

  factory ProductVariant.fromJson(Map<String, dynamic> json) {
    final attrs = <String, String?>{};
    if (json['attributes'] is Map) {
      (json['attributes'] as Map).forEach((k, v) {
        attrs[k.toString()] = v?.toString();
      });
    }
    return ProductVariant(
      id: _toInt(json['id']),
      productId: _toInt(json['product_id']),
      sku: json['sku']?.toString() ?? '',
      barcode: json['barcode']?.toString(),
      variantName: json['variant_name']?.toString() ?? '',
      attributes: attrs,
      sellingPrice: json['selling_price']?.toString() ?? '0.00',
      salePrice: json['sale_price']?.toString(),
      effectivePrice:
          json['effective_price']?.toString() ?? json['selling_price']?.toString() ?? '0.00',
      pricing: json['pricing'] is Map<String, dynamic>
          ? FormattedPricePair.fromJson(json['pricing'] as Map<String, dynamic>)
          : null,
      inStock: _toBool(json['in_stock']),
      availableQuantity: _toInt(json['available_quantity']),
      isActive: _toBool(json['is_active'], true),
    );
  }
}

class ProductImage {
  const ProductImage({
    required this.id,
    this.productVariantId,
    required this.url,
    this.altText,
    this.isPrimary = false,
    this.sortOrder = 0,
  });

  final int id;
  final int? productVariantId;
  final String url;
  final String? altText;
  final bool isPrimary;
  final int sortOrder;

  factory ProductImage.fromJson(Map<String, dynamic> json) {
    return ProductImage(
      id: _toInt(json['id']),
      productVariantId:
          json['product_variant_id'] != null ? _toInt(json['product_variant_id']) : null,
      url: json['url']?.toString() ?? '',
      altText: json['alt_text']?.toString(),
      isPrimary: _toBool(json['is_primary']),
      sortOrder: _toInt(json['sort_order']),
    );
  }
}

class Product {
  const Product({
    required this.id,
    required this.name,
    required this.slug,
    this.sku,
    this.shortDescription,
    this.description,
    this.countryOfOrigin = '',
    this.manufacturer,
    this.status = 'active',
    this.isFeatured = false,
    this.brand,
    this.category,
    this.details,
    this.variants = const [],
    this.images = const [],
    this.createdAt,
  });

  final int id;
  final String name;
  final String slug;
  final String? sku;
  final String? shortDescription;
  final String? description;
  final String countryOfOrigin;
  final String? manufacturer;
  final String status;
  final bool isFeatured;
  final Brand? brand;
  final Category? category;
  final ProductDetailsInfo? details;
  final List<ProductVariant> variants;
  final List<ProductImage> images;
  final String? createdAt;

  ProductVariant? get defaultVariant {
    if (variants.isEmpty) return null;
    for (final v in variants) {
      if (v.inStock && v.isActive) return v;
    }
    return variants.first;
  }

  factory Product.fromJson(Map<String, dynamic> json) {
    return Product(
      id: _toInt(json['id']),
      name: json['name']?.toString() ?? '',
      slug: json['slug']?.toString() ?? '',
      sku: json['sku']?.toString(),
      shortDescription: json['short_description']?.toString(),
      description: json['description']?.toString(),
      countryOfOrigin: json['country_of_origin']?.toString() ?? '',
      manufacturer: json['manufacturer']?.toString(),
      status: json['status']?.toString() ?? 'active',
      isFeatured: _toBool(json['is_featured']),
      brand: json['brand'] is Map<String, dynamic>
          ? Brand.fromJson(json['brand'] as Map<String, dynamic>)
          : null,
      category: json['category'] is Map<String, dynamic>
          ? Category.fromJson(json['category'] as Map<String, dynamic>)
          : null,
      details: json['details'] is Map<String, dynamic>
          ? ProductDetailsInfo.fromJson(json['details'] as Map<String, dynamic>)
          : null,
      variants: json['variants'] is List
          ? (json['variants'] as List)
              .whereType<Map<String, dynamic>>()
              .map(ProductVariant.fromJson)
              .toList()
          : const [],
      images: json['images'] is List
          ? (json['images'] as List)
              .whereType<Map<String, dynamic>>()
              .map(ProductImage.fromJson)
              .toList()
          : const [],
      createdAt: json['created_at']?.toString(),
    );
  }
}

class BannerModel {
  const BannerModel({
    required this.id,
    required this.title,
    this.badgeText,
    this.subtitle,
    this.highlightText,
    this.imageUrl,
    this.linkUrl,
    this.ctaLabel,
    this.secondaryCtaLabel,
    this.secondaryCtaUrl,
    this.textAlignment = 'left',
    this.showTextOverlay = true,
    this.overlayOpacity = 45,
    this.position = 'home_hero',
    this.sortOrder = 0,
  });

  final int id;
  final String title;
  final String? badgeText;
  final String? subtitle;
  final String? highlightText;
  final String? imageUrl;
  final String? linkUrl;
  final String? ctaLabel;
  final String? secondaryCtaLabel;
  final String? secondaryCtaUrl;
  final String textAlignment;
  final bool showTextOverlay;
  final int overlayOpacity;
  final String position;
  final int sortOrder;

  factory BannerModel.fromJson(Map<String, dynamic> json) {
    final alignment = json['text_alignment']?.toString() ?? 'left';
    final hasExplicitOverlay = json.containsKey('show_text_overlay');
    final rawOverlay = hasExplicitOverlay
        ? _toBool(json['show_text_overlay'])
        : alignment != 'image_only';
    return BannerModel(
      id: _toInt(json['id']),
      title: json['title']?.toString() ?? '',
      badgeText: json['badge_text']?.toString(),
      subtitle: json['subtitle']?.toString(),
      highlightText: json['highlight_text']?.toString(),
      imageUrl: json['image_url']?.toString(),
      linkUrl: json['link_url']?.toString(),
      ctaLabel: json['cta_label']?.toString(),
      secondaryCtaLabel: json['secondary_cta_label']?.toString(),
      secondaryCtaUrl: json['secondary_cta_url']?.toString(),
      textAlignment: alignment,
      showTextOverlay: rawOverlay && alignment != 'image_only',
      overlayOpacity: _toInt(json['overlay_opacity']) == 0 &&
              !json.containsKey('overlay_opacity')
          ? 45
          : _toInt(json['overlay_opacity']),
      position: json['position']?.toString() ?? 'home_hero',
      sortOrder: _toInt(json['sort_order']),
    );
  }
}

class HomeSectionConfig {
  const HomeSectionConfig({
    required this.key,
    this.label = '',
    this.visible = true,
    this.title = '',
    this.subtitle = '',
  });

  final String key;
  final String label;
  final bool visible;
  final String title;
  final String subtitle;

  factory HomeSectionConfig.fromJson(Map<String, dynamic> json) {
    return HomeSectionConfig(
      key: json['key']?.toString() ?? '',
      label: json['label']?.toString() ?? '',
      visible: json.containsKey('visible') ? _toBool(json['visible']) : true,
      title: json['title']?.toString() ?? '',
      subtitle: json['subtitle']?.toString() ?? '',
    );
  }
}

class HomePageCmsCopy {
  const HomePageCmsCopy({
    this.announcementText = '',
    this.announcementTextKm = '',
    this.closingTag = '',
    this.closingHeadline = '',
    this.homeSections = const [],
  });

  final String announcementText;
  final String announcementTextKm;
  final String closingTag;
  final String closingHeadline;
  final List<HomeSectionConfig> homeSections;

  factory HomePageCmsCopy.fromJson(Map<String, dynamic> json) {
    final sections = json['home_sections'] is List
        ? (json['home_sections'] as List)
            .whereType<Map<String, dynamic>>()
            .map(HomeSectionConfig.fromJson)
            .where((s) => s.key.isNotEmpty)
            .toList()
        : const <HomeSectionConfig>[];
    return HomePageCmsCopy(
      announcementText: json['announcement_text']?.toString() ?? '',
      announcementTextKm: json['announcement_text_km']?.toString() ?? '',
      closingTag: json['closing_tag']?.toString() ?? '',
      closingHeadline: json['closing_headline']?.toString() ?? '',
      homeSections: sections,
    );
  }
}

class CmsPageModel {
  const CmsPageModel({
    required this.id,
    required this.slug,
    this.eyebrow,
    required this.title,
    this.titleKm,
    this.metaDescription,
    required this.content,
    this.contentKm,
    this.isPublished = true,
  });

  final int id;
  final String slug;
  final String? eyebrow;
  final String title;
  final String? titleKm;
  final String? metaDescription;
  final String content;
  final String? contentKm;
  final bool isPublished;

  String localizedTitle({required bool isKhmer}) {
    if (isKhmer && titleKm != null && titleKm!.trim().isNotEmpty) {
      return titleKm!.trim();
    }
    return title;
  }

  String localizedContent({required bool isKhmer}) {
    if (isKhmer && contentKm != null && contentKm!.trim().isNotEmpty) {
      return contentKm!.trim();
    }
    return content;
  }

  factory CmsPageModel.fromJson(Map<String, dynamic> json) {
    return CmsPageModel(
      id: _toInt(json['id']),
      slug: json['slug']?.toString() ?? '',
      eyebrow: json['eyebrow']?.toString(),
      title: json['title']?.toString() ?? '',
      titleKm: json['title_km']?.toString(),
      metaDescription: json['meta_description']?.toString(),
      content: json['content']?.toString() ?? '',
      contentKm: json['content_km']?.toString(),
      isPublished: json.containsKey('is_published')
          ? _toBool(json['is_published'])
          : true,
    );
  }
}

class DeliveryProviderOption {
  const DeliveryProviderOption({
    this.id = 0,
    required this.name,
    required this.code,
    this.shippingFee = '1.50',
    this.estimatedDays = '1–3 business days',
    this.description,
  });

  final int id;
  final String name;
  final String code;
  final String shippingFee;
  final String estimatedDays;
  final String? description;

  static const List<DeliveryProviderOption> defaults = [
    DeliveryProviderOption(
      code: 'jnt_cambodia',
      name: 'J&T Express Cambodia',
      shippingFee: '1.50',
      estimatedDays: '1–2 business days',
      description: 'Doorstep parcel delivery across Phnom Penh & 25 provinces.',
    ),
    DeliveryProviderOption(
      code: 'vireak_buntham',
      name: 'Vireak Buntham Express',
      shippingFee: '1.50',
      estimatedDays: '1–3 business days',
      description: 'VET express branch pickup & nationwide courier delivery.',
    ),
  ];

  factory DeliveryProviderOption.fromJson(Map<String, dynamic> json) {
    return DeliveryProviderOption(
      id: _toInt(json['id']),
      name: json['name']?.toString() ?? '',
      code: json['code']?.toString() ?? '',
      shippingFee: json['shipping_fee']?.toString() ?? '1.50',
      estimatedDays: json['estimated_days']?.toString() ?? '1–3 business days',
      description: json['description']?.toString(),
    );
  }
}

class HomePageData {
  const HomePageData({
    this.banners = const [],
    this.featuredBrands = const [],
    this.categories = const [],
    this.featuredProducts = const [],
    this.newArrivals = const [],
    this.deliveryProviders = const [],
    this.usdToKhrRate = 4100.0,
    this.cms,
  });

  final List<BannerModel> banners;
  final List<Brand> featuredBrands;
  final List<Category> categories;
  final List<Product> featuredProducts;
  final List<Product> newArrivals;
  final List<DeliveryProviderOption> deliveryProviders;
  final double usdToKhrRate;
  final HomePageCmsCopy? cms;

  /// Flattens top-level categories together with any active child subcategories.
  List<Category> get flattenedCategories => flattenCategoryList(categories);

  static List<Category> flattenCategoryList(List<Category> roots) {
    final result = <Category>[];
    final seen = <String>{};
    for (final cat in roots) {
      if (seen.add(cat.slug)) result.add(cat);
      for (final child in cat.children) {
        if (seen.add(child.slug)) result.add(child);
      }
    }
    return result;
  }

  factory HomePageData.fromJson(Map<String, dynamic> json) {
    final currencyInfo = json['currency_info'];
    final rateStr = currencyInfo is Map<String, dynamic>
        ? currencyInfo['usd_to_khr_rate']?.toString()
        : null;
    final cmsRaw = json['cms'];

    return HomePageData(
      banners: json['banners'] is List
          ? (json['banners'] as List)
              .whereType<Map<String, dynamic>>()
              .map(BannerModel.fromJson)
              .toList()
          : const [],
      featuredBrands: json['featured_brands'] is List
          ? (json['featured_brands'] as List)
              .whereType<Map<String, dynamic>>()
              .map(Brand.fromJson)
              .toList()
          : const [],
      categories: json['categories'] is List
          ? (json['categories'] as List)
              .whereType<Map<String, dynamic>>()
              .map(Category.fromJson)
              .toList()
          : const [],
      featuredProducts: json['featured_products'] is List
          ? (json['featured_products'] as List)
              .whereType<Map<String, dynamic>>()
              .map(Product.fromJson)
              .toList()
          : const [],
      newArrivals: json['new_arrivals'] is List
          ? (json['new_arrivals'] as List)
              .whereType<Map<String, dynamic>>()
              .map(Product.fromJson)
              .toList()
          : const [],
      deliveryProviders: json['delivery_providers'] is List
          ? (json['delivery_providers'] as List)
              .whereType<Map<String, dynamic>>()
              .map(DeliveryProviderOption.fromJson)
              .toList()
          : const [],
      usdToKhrRate: double.tryParse(rateStr ?? '') ?? 4100.0,
      cms: cmsRaw is Map<String, dynamic>
          ? HomePageCmsCopy.fromJson(cmsRaw)
          : null,
    );
  }
}

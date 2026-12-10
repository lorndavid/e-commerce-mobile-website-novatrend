import 'package:flutter/widgets.dart';

/// Built-in English (`en`) and Khmer (`km`) localization delegate for NovaTrend Skin.
/// Ready to expand cleanly with additional locales without hardcoded widget strings.
class NovaStrings {
  const NovaStrings(this.locale);

  final Locale locale;

  bool get isKhmer => locale.languageCode.toLowerCase() == 'km';

  static const LocalizationsDelegate<NovaStrings> delegate =
      _NovaStringsDelegate();

  static const List<Locale> supportedLocales = [
    Locale('en'),
    Locale('km'),
  ];

  static NovaStrings of(BuildContext context) {
    return Localizations.of<NovaStrings>(context, NovaStrings) ??
        const NovaStrings(Locale('en'));
  }

  // Navigation Tabs
  String get navHome => isKhmer ? 'ទំព័រដើម' : 'Home';
  String get navShop => isKhmer ? 'ហាង' : 'Shop';
  String get navBag => isKhmer ? 'កន្ត្រក' : 'Bag';
  String get navOrders => isKhmer ? 'ការបញ្ជាទិញ' : 'Orders';
  String get navAccount => isKhmer ? 'គណនី' : 'Account';
  String get navAdmin => isKhmer ? 'អ្នកគ្រប់គ្រង' : 'Admin';

  // Common Actions & States
  String get retry => isKhmer ? 'សាកល្បងម្តងទៀត' : 'Try Again';
  String get clearAll => isKhmer ? 'សម្អាតទាំងអស់' : 'Clear all';
  String get apply => isKhmer ? 'អនុវត្ត' : 'Apply Filters';
  String get cancel => isKhmer ? 'បោះបង់' : 'Cancel';
  String get viewAll => isKhmer ? 'មើលទាំងអស់' : 'View all';
  String get shopAll => isKhmer ? 'ទិញទាំងអស់' : 'Shop all';
  String get seeMore => isKhmer ? 'មើលបន្ថែម' : 'See more';
  String get continueShopping =>
      isKhmer ? 'បន្តការទិញទំនិញ' : 'Continue Shopping';
  String get searchSkincare => isKhmer ? 'ស្វែងរកផលិតផលថែរក្សាស្បែក' : 'Search skincare';
  String get unableToLoad =>
      isKhmer ? 'មិនអាចផ្ទុកទិន្នន័យបានទេ' : 'Unable to load content';
  String get offlineTitle =>
      isKhmer ? 'គ្មានការតភ្ជាប់អ៊ីនធឺណិត' : 'Connection unavailable';
  String get offlineBanner => isKhmer
      ? 'កំពុងបង្ហាញទិន្នន័យដែលបានរក្សាទុក · ទាញចុះដើម្បីសាកល្បងម្តងទៀត'
      : 'Offline mode · Showing saved content';
  String get undo => isKhmer ? 'ត្រឡប់វិញ' : 'UNDO';
  String get copied => isKhmer ? 'បានចម្លង' : 'Copied';

  // Home Screen
  String get heroEyebrow => isKhmer ? 'វិទ្យាសាស្ត្រ និងរុក្ខជាតិ' : 'CLINICAL BOTANICAL';
  String get heroHeadline => isKhmer
      ? 'ស្បែកស្រស់ថ្លា\nតាមបែបធម្មជាតិ។'
      : 'Your Skin,\nNaturally Refined.';
  String get heroSubtitle => isKhmer
      ? 'ស្វែងរកផលិតផលថែរក្សាស្បែកដែលផ្សំឡើងដោយវិទ្យាសាស្ត្រ និងសារធាតុរុក្ខជាតិ។'
      : 'Discover thoughtful skincare powered by science and botanical ingredients.';
  String get heroCta => isKhmer ? 'ទិញឥឡូវនេះ' : 'SHOP NOW';
  String get heroIngredient => 'Panthenol (Vitamin B5)';
  String get collectionsEyebrow => isKhmer ? 'ជម្រើសពិសេស' : 'Curated Routines';
  String get collectionsTitle => isKhmer ? 'ប្រភេទផលិតផល' : 'Collections';
  String get bestSellersEyebrow => isKhmer ? 'ពេញនិយមបំផុត' : 'Loved by Real Skin';
  String get bestSellersTitle => isKhmer ? 'ផលិតផលលក់ដាច់' : 'Best Sellers';
  String get newArrivalsEyebrow => isKhmer ? 'មកដល់ថ្មីៗ' : 'Fresh Arrivals';
  String get newArrivalsTitle => isKhmer ? 'ផលិតផលថ្មី' : 'New Arrivals';
  String get brandsEyebrow => isKhmer ? 'ម៉ាកសញ្ញាដើមសុទ្ធ' : 'Partner Labs';
  String get brandsTitle => isKhmer ? 'ម៉ាកសញ្ញាឆ្នើម' : 'Featured Brands';
  String get closingTitle => isKhmer ? 'ភាពភ្លឺថ្លាចាប់ផ្តើមទីនេះ' : 'GLOW STARTS HERE';
  String get closingSubtitle => isKhmer
      ? 'ផលិតផលកូរ៉េ និងបារាំងសុទ្ធ ១០០% ទូទាត់តាម ABA KHQR រហ័ស និងដឹកជញ្ជូនទូទាំងកម្ពុជា។'
      : 'Batch-verified Korean & French skincare with instant ABA KHQR checkout across Cambodia.';
  String get closingCta => isKhmer ? 'ស្វែងរកផលិតផល' : 'EXPLORE COLLECTION';

  // Shop Screen
  String get shopTitle => isKhmer ? 'ហាងថែរក្សាស្បែក' : 'Shop';
  String get searchHint =>
      isKhmer ? 'ស្វែងរកសេរ៉ូម ឡេការពារកម្តៅថ្ងៃ ម៉ាក...' : 'Search serums, SPF, brands...';
  String get filters => isKhmer ? 'តម្រង' : 'Filters';
  String get sort => isKhmer ? 'តម្រៀប' : 'Sort';
  String get all => isKhmer ? 'ទាំងអស់' : 'All';
  String get inStockOnly => isKhmer ? 'មានក្នុងស្តុកតែប៉ុណ្ណោះ' : 'In-stock only';
  String get noMatchingProducts =>
      isKhmer ? 'រកមិនឃើញផលិតផលទេ' : 'No matching skincare found';
  String get noMatchingSubtitle => isKhmer
      ? 'សូមសម្អាតតម្រង ឬស្វែងរកដោយពាក្យផ្សេងទៀត។'
      : 'Try adjusting your filters or searching with another keyword.';
  String get resetFilters => isKhmer ? 'កំណត់តម្រងឡើងវិញ' : 'Reset Filters';

  // Product / Stock / Bag
  String get inStock => isKhmer ? 'មានក្នុងស្តុក' : 'In Stock';
  String get outOfStock => isKhmer ? 'អស់ស្តុក' : 'Out of Stock';
  String get soldOut => isKhmer ? 'អស់ស្តុក' : 'Sold out';
  String get addToBag => isKhmer ? 'ដាក់ចូលកន្ត្រក' : 'ADD TO BAG';
  String get viewBag => isKhmer ? 'មើលកន្ត្រក' : 'VIEW BAG';
  String get shoppingBag => isKhmer ? 'កន្ត្រកទិញទំនិញ' : 'Shopping Bag';
  String get emptyBagTitle => isKhmer ? 'កន្ត្រករបស់អ្នកទទេ' : 'Your bag is empty';
  String get emptyBagSubtitle => isKhmer
      ? 'ស្វែងរកផលិតផលថែរក្សាស្បែកកូរ៉េ និងបារាំងសុទ្ធដែលភ្ជាប់ផ្ទាល់ជាមួយ NovaTrend។'
      : 'Explore authentic Korean & French skincare formulas synced live with NovaTrend.';
  String get subtotal => isKhmer ? 'សរុបរង' : 'Subtotal';
  String get delivery => isKhmer ? 'ដឹកជញ្ជូន (១–៣ ថ្ងៃ)' : 'Delivery (1–3 days)';
  String get discount => isKhmer ? 'បញ្ចុះតម្លៃ' : 'Discount';
  String get estimatedTotal => isKhmer ? 'សរុបប៉ាន់ស្មាន' : 'Estimated Total';
  String get proceedToCheckout =>
      isKhmer ? 'បន្តទៅការទូទាត់' : 'PROCEED TO CHECKOUT';
  String get totalLabel => isKhmer ? 'សរុប' : 'TOTAL';

  // Orders & Account
  String get ordersTitle => isKhmer ? 'ការបញ្ជាទិញ និងតាមដាន' : 'Orders & Tracking';
  String get trackOrderTitle => isKhmer ? 'តាមដានការបញ្ជាទិញ' : 'Track an order';
  String get trackBtn => isKhmer ? 'តាមដាន' : 'Track';
  String get orderHistory => isKhmer ? 'ប្រវត្តិការបញ្ជាទិញ' : 'Order History';
  String get signInTitle => isKhmer ? 'ចូលគណនី NovaTrend' : 'Sign In to NovaTrend';
  String get createAccountTitle => isKhmer ? 'បង្កើតគណនីថ្មី' : 'Create Account';
  String get languageLabel => isKhmer ? 'ភាសាកម្មវិធី' : 'Language';
  String get currencyLabel => isKhmer ? 'រូបិយប័ណ្ណបង្ហាញ' : 'Display Currency';
  String get signOut => isKhmer ? 'ចាកចេញ' : 'Sign Out';

  String productsCountLabel(int count) {
    if (isKhmer) return '$count ផលិតផល';
    return '$count ${count == 1 ? 'formula' : 'formulas'}';
  }
}

class _NovaStringsDelegate extends LocalizationsDelegate<NovaStrings> {
  const _NovaStringsDelegate();

  @override
  bool isSupported(Locale locale) =>
      locale.languageCode == 'en' || locale.languageCode == 'km';

  @override
  Future<NovaStrings> load(Locale locale) async => NovaStrings(locale);

  @override
  bool shouldReload(_NovaStringsDelegate old) => false;
}

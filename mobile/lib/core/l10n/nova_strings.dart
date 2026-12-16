import 'package:flutter/widgets.dart';

/// Complete English (`en`) and Khmer (`km`) localization catalog for NovaTrend Skin.
/// Follows a calm, refined editorial tone (sentence/title case instead of all-caps
/// shouting, while preserving official brand/banking marks like ABA, KHQR, USD, KHR, COD).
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
  String get retryShort => isKhmer ? 'សាកល្បង' : 'Retry';
  String get close => isKhmer ? 'បិទ' : 'Close';
  String get save => isKhmer ? 'រក្សាទុក' : 'Save';
  String get delete => isKhmer ? 'លុប' : 'Delete';
  String get remove => isKhmer ? 'ដកចេញ' : 'Remove';
  String get edit => isKhmer ? 'កែប្រែ' : 'Edit';
  String get clearAll => isKhmer ? 'សម្អាតទាំងអស់' : 'Clear all';
  String get apply => isKhmer ? 'អនុវត្តតម្រង' : 'Apply Filters';
  String get cancel => isKhmer ? 'បោះបង់' : 'Cancel';
  String get refresh => isKhmer ? 'ផ្ទុកឡើងវិញ' : 'Refresh';
  String get viewAll => isKhmer ? 'មើលទាំងអស់' : 'View all';
  String get shopAll => isKhmer ? 'ទិញទាំងអស់' : 'Shop all';
  String get seeMore => isKhmer ? 'មើលបន្ថែម' : 'See more';
  String get share => isKhmer ? 'ចែករំលែក' : 'Share';
  String get continueShopping =>
      isKhmer ? 'បន្តការទិញទំនិញ' : 'Continue Shopping';
  String get searchSkincare =>
      isKhmer ? 'ស្វែងរកផលិតផលថែរក្សាស្បែក' : 'Search skincare';
  String get unableToLoad =>
      isKhmer ? 'មិនអាចផ្ទុកទិន្នន័យបានទេ' : 'Unable to load content';
  String get offlineTitle =>
      isKhmer ? 'គ្មានការតភ្ជាប់អ៊ីនធឺណិត' : 'Connection unavailable';
  String get offlineBanner => isKhmer
      ? 'កំពុងបង្ហាញទិន្នន័យដែលបានរក្សាទុក · ទាញចុះដើម្បីសាកល្បងម្តងទៀត'
      : 'Offline mode · Showing saved catalog';
  String get undo => isKhmer ? 'ត្រឡប់វិញ' : 'Undo';
  String get copied => isKhmer ? 'បានចម្លង' : 'Copied';
  String get requiredField => isKhmer ? 'ត្រូវការបំពេញ' : 'Required';

  // Home Screen
  String get heroEyebrow =>
      isKhmer ? 'វិទ្យាសាស្ត្រ និងរុក្ខជាតិ' : 'Clinical Botanical';
  String get heroHeadline => isKhmer
      ? 'ស្បែកស្រស់ថ្លា\nតាមបែបធម្មជាតិ។'
      : 'Your Skin,\nNaturally Refined.';
  String get heroSubtitle => isKhmer
      ? 'ស្វែងរកផលិតផលថែរក្សាស្បែកដែលផ្សំឡើងដោយវិទ្យាសាស្ត្រ និងសារធាតុរុក្ខជាតិ។'
      : 'Discover thoughtful skincare powered by science and botanical ingredients.';
  String get heroCta => isKhmer ? 'ទិញឥឡូវនេះ' : 'Shop Now';
  String get heroIngredient => 'Panthenol (Vitamin B5)';
  String get promiseAuthentic =>
      isKhmer ? 'ផលិតផលសុទ្ធ ១០០%' : '100% Authentic';
  String get promiseOrigin => isKhmer ? 'កូរ៉េ និងបារាំង' : 'Korean & French';
  String get promiseKhqr => isKhmer ? 'ABA KHQR' : 'ABA KHQR';
  String get promiseDelivery =>
      isKhmer ? 'ដឹកជញ្ជូនទូទាំងកម្ពុជា' : 'Cambodia Delivery';
  String get collectionsEyebrow =>
      isKhmer ? 'ជម្រើសពិសេស' : 'Curated Routines';
  String get collectionsTitle => isKhmer ? 'ប្រភេទផលិតផល' : 'Collections';
  String get skinConcernsEyebrow =>
      isKhmer ? 'តាមតម្រូវការស្បែក' : 'Tailored Care';
  String get skinConcernsTitle =>
      isKhmer ? 'ទិញតាមប្រភេទស្បែក' : 'Shop by Skin Type';
  String get recentlyViewedEyebrow =>
      isKhmer ? 'បានមើលថ្មីៗនេះ' : 'Pick Up Where You Left Off';
  String get recentlyViewedTitle =>
      isKhmer ? 'ទើបមើលថ្មីៗ' : 'Recently Viewed';
  String get wishlistShortcutLabel =>
      isKhmer ? 'ផលិតផលចូលចិត្ត' : 'Saved Favorites';
  String get bestSellersEyebrow =>
      isKhmer ? 'ពេញនិយមបំផុត' : 'Loved by Real Skin';
  String get bestSellersTitle => isKhmer ? 'ផលិតផលលក់ដាច់' : 'Best Sellers';
  String get newArrivalsEyebrow => isKhmer ? 'មកដល់ថ្មីៗ' : 'Fresh Arrivals';
  String get newArrivalsTitle => isKhmer ? 'ផលិតផលថ្មី' : 'New Arrivals';
  String get brandsEyebrow => isKhmer ? 'ម៉ាកសញ្ញាដើមសុទ្ធ' : 'Partner Labs';
  String get brandsTitle => isKhmer ? 'ម៉ាកសញ្ញាឆ្នើម' : 'Featured Brands';
  String get closingTitle =>
      isKhmer ? 'ភាពភ្លឺថ្លាចាប់ផ្តើមទីនេះ' : 'Glow Starts Here';
  String get closingSubtitle => isKhmer
      ? 'ផលិតផលកូរ៉េ និងបារាំងសុទ្ធ ១០០% ទូទាត់តាម ABA KHQR រហ័ស និងដឹកជញ្ជូនទូទាំងកម្ពុជា។'
      : 'Batch-verified Korean & French skincare with instant ABA KHQR checkout across Cambodia.';
  String get closingCta =>
      isKhmer ? 'ស្វែងរកផលិតផល' : 'Explore Collection';
  String get exploreLabel => isKhmer ? 'ស្វែងយល់' : 'Explore';
  String get exploreAll => isKhmer ? 'ស្វែងរកទាំងអស់' : 'Explore all';
  String get shopByCategoryTitle =>
      isKhmer ? 'ទិញតាមប្រភេទ' : 'Shop by Category';
  String get shopByIngredientsTitle =>
      isKhmer ? 'ទិញតាមសារធាតុសំខាន់' : 'Shop by Ingredients';
  String get shopByConcernTitle =>
      isKhmer ? 'ទិញតាមបញ្ហាស្បែក' : 'Shop by Concern';
  String get shopByProductTypeTitle =>
      isKhmer ? 'ទិញតាមប្រភេទផលិតផល' : 'Shop by Product Type';
  String get allProductsBanner =>
      isKhmer ? 'ផលិតផលទាំងអស់' : 'All Products';
  String get trackYourOrder =>
      isKhmer ? 'តាមដានការបញ្ជាទិញ' : 'Track your order';

  // Shop Screen
  String get shopTitle => isKhmer ? 'ហាងថែរក្សាស្បែក' : 'Shop';
  String get searchHint => isKhmer
      ? 'ស្វែងរកសេរ៉ូម ឡេការពារកម្តៅថ្ងៃ ម៉ាក...'
      : 'Search serums, SPF, brands...';
  String get filters => isKhmer ? 'តម្រង' : 'Filters';
  String get refineSelection =>
      isKhmer ? 'ជ្រើសរើសតាមលក្ខខណ្ឌ' : 'Refine Selection';
  String get sort => isKhmer ? 'តម្រៀប' : 'Sort';
  String get sortBy => isKhmer ? 'តម្រៀបតាម' : 'Sort By';
  String get sortNewest => isKhmer ? 'ថ្មីបំផុត' : 'Newest';
  String get sortFeatured => isKhmer ? 'ពិសេស' : 'Featured';
  String get sortPriceAsc =>
      isKhmer ? 'តម្លៃ៖ ទាប → ខ្ពស់' : 'Price: Low to High';
  String get sortPriceDesc =>
      isKhmer ? 'តម្លៃ៖ ខ្ពស់ → ទាប' : 'Price: High to Low';
  String get categoryLabel => isKhmer ? 'ប្រភេទផលិតផល' : 'Category';
  String get brandLabel => isKhmer ? 'ម៉ាកសញ្ញា' : 'Brand';
  String get skinTypeLabel => isKhmer ? 'ប្រភេទស្បែក' : 'Skin Type';
  String get priceRangeLabel => isKhmer ? 'ចន្លោះតម្លៃ (USD)' : 'Price Range (USD)';
  String get all => isKhmer ? 'ទាំងអស់' : 'All';
  String get inStockOnly =>
      isKhmer ? 'មានក្នុងស្តុកតែប៉ុណ្ណោះ' : 'In-stock only';
  String get inStockOnlySubtitle => isKhmer
      ? 'លាក់ផលិតផលដែលអស់ស្តុកបណ្តោះអាសន្ន'
      : 'Hide temporarily sold-out items';
  String get noMatchingProducts =>
      isKhmer ? 'រកមិនឃើញផលិតផលទេ' : 'No matching skincare found';
  String get noMatchingSubtitle => isKhmer
      ? 'សូមសម្អាតតម្រង ឬស្វែងរកដោយពាក្យផ្សេងទៀត។'
      : 'Try adjusting your filters or searching with another keyword.';
  String get resetFilters => isKhmer ? 'កំណត់តម្រងឡើងវិញ' : 'Reset Filters';

  // Product Detail, Stock & Bag
  String get inStock => isKhmer ? 'មានក្នុងស្តុក' : 'In Stock';
  String get outOfStock => isKhmer ? 'អស់ស្តុក' : 'Out of Stock';
  String get soldOut => isKhmer ? 'អស់ស្តុក' : 'Sold out';
  String get quantityLabel => isKhmer ? 'បរិមាណ' : 'Quantity';
  String get selectOption => isKhmer ? 'ជ្រើសរើសទំហំ / ជម្រើស' : 'Select Option';
  String get addToBag => isKhmer ? 'ដាក់ចូលកន្ត្រក' : 'Add to Bag';
  String get addingToBag => isKhmer ? 'កំពុងបន្ថែម...' : 'Adding...';
  String get viewBag => isKhmer ? 'មើលកន្ត្រក' : 'View Bag';
  String get addedToBag => isKhmer ? 'បានបន្ថែមចូលកន្ត្រក' : 'Added to bag';
  String get linkCopiedToShare =>
      isKhmer ? 'បានចម្លងព័ត៌មានផលិតផលសម្រាប់ចែករំលែក' : 'Product details copied to share.';
  String get signInForWishlist => isKhmer
      ? 'សូមចូលគណនីដើម្បីរក្សាទុកផលិតផលដែលចូលចិត្ត'
      : 'Sign in to save items to your wishlist.';
  String get trustAuthentic => isKhmer ? 'ផលិតផលដើមសុទ្ធ' : 'Authentic Products';
  String get trustBatch => isKhmer ? 'បានផ្ទៀងផ្ទាត់លេខឡូត៍' : 'Batch Verified';
  String get trustOrigin => isKhmer ? 'កូរ៉េ និងបារាំង' : 'Korean & French';
  String get trustDelivery =>
      isKhmer ? 'ដឹកជញ្ជូនទូទាំងកម្ពុជា' : 'Cambodia Delivery';
  String get trustKhqr => isKhmer ? 'សុវត្ថិភាព ABA KHQR' : 'Secure ABA KHQR';
  String get suitableSkinTypes =>
      isKhmer ? 'ប្រភេទស្បែកសមស្រប' : 'Suitable Skin Types';
  String get formulaOverview =>
      isKhmer ? 'ព័ត៌មានទូទៅអំពីរូបមន្ត' : 'Formula Overview';
  String get keyBenefits => isKhmer ? 'អត្ថប្រយោជន៍សំខាន់ៗ' : 'Key Benefits';
  String get howToUse => isKhmer ? 'វិធីប្រើប្រាស់' : 'How to Use';
  String get fullIngredients =>
      isKhmer ? 'គ្រឿងផ្សំពេញលេញ' : 'Full Ingredients';
  String get productUnavailable =>
      isKhmer ? 'ផលិតផលនេះមិនអាចផ្ទុកបានទេ' : 'Product unavailable';

  String get shoppingBag => isKhmer ? 'កន្ត្រកទិញទំនិញ' : 'Shopping Bag';
  String get emptyBagTitle =>
      isKhmer ? 'កន្ត្រករបស់អ្នកទទេ' : 'Your bag is empty';
  String get emptyBagSubtitle => isKhmer
      ? 'ស្វែងរកផលិតផលថែរក្សាស្បែកកូរ៉េ និងបារាំងសុទ្ធដែលភ្ជាប់ផ្ទាល់ជាមួយ NovaTrend។'
      : 'Explore authentic Korean & French skincare formulas synced live with NovaTrend.';
  String get subtotal => isKhmer ? 'សរុបរង' : 'Subtotal';
  String get delivery => isKhmer ? 'ដឹកជញ្ជូន (១–៣ ថ្ងៃ)' : 'Delivery (1–3 days)';
  String get deliveryShort => isKhmer ? 'ថ្លៃដឹកជញ្ជូន' : 'Delivery';
  String get discount => isKhmer ? 'បញ្ចុះតម្លៃ' : 'Discount';
  String get estimatedTotal => isKhmer ? 'សរុបប៉ាន់ស្មាន' : 'Estimated Total';
  String get proceedToCheckout =>
      isKhmer ? 'បន្តទៅការទូទាត់' : 'Proceed to Checkout';
  String get totalLabel => isKhmer ? 'សរុប' : 'Total';
  String get clearBag => isKhmer ? 'សម្អាតកន្ត្រក' : 'Clear';
  String get completeYourRoutine =>
      isKhmer ? 'បន្ថែមក្នុងទម្លាប់ថែស្បែក' : 'Complete Your Routine';
  String get pairsWellWith =>
      isKhmer ? 'ផ្គូផ្គងល្អជាមួយ' : 'Pairs Well With';
  String get cambodiaDeliveryPromise => isKhmer
      ? 'ដឹកជញ្ជូនទូទាំង ២៥ ខេត្ត-ក្រុង (១–៣ ថ្ងៃ) · ធានាផលិតផលសុទ្ធ ១០០%'
      : 'All-Cambodia express delivery (1–3 days) · Batch-verified authentic';
  String get itemRemovedFromBag =>
      isKhmer ? 'បានដកផលិតផលចេញពីកន្ត្រក' : 'Removed from bag';
  String get couldNotRestoreItem => isKhmer
      ? 'មិនអាចត្រឡប់ផលិតផលវិញបានទេ'
      : 'Could not restore item.';

  // Checkout Screen
  String get checkoutTitle => isKhmer ? 'ការទូទាត់' : 'Checkout';
  String get stepShippingTitle =>
      isKhmer ? '១. ព័ត៌មានដឹកជញ្ជូន' : '1. Shipping Details';
  String get stepPaymentTitle =>
      isKhmer ? '២. វិធីទូទាត់ប្រាក់' : '2. Payment Method';
  String get stepSummaryTitle =>
      isKhmer ? '៣. សង្ខេបការបញ្ជាទិញ' : '3. Order Summary';
  String get stepShippingShort => isKhmer ? 'ដឹកជញ្ជូន' : 'Shipping';
  String get stepPaymentShort => isKhmer ? 'ទូទាត់' : 'Payment';
  String get stepSummaryShort => isKhmer ? 'សង្ខេប' : 'Summary';
  String get savedAddresses =>
      isKhmer ? 'អាសយដ្ឋានដែលបានរក្សាទុក' : 'Saved Addresses';
  String get useSavedAddress =>
      isKhmer ? 'ប្រើអាសយដ្ឋានដែលបានរក្សាទុក' : 'Use Saved Address';
  String get fullNameLabel => isKhmer ? 'ឈ្មោះពេញ *' : 'Full Name *';
  String get phoneNumberLabel => isKhmer ? 'លេខទូរស័ព្ទ *' : 'Phone Number *';
  String get emailOptionalLabel =>
      isKhmer ? 'អ៊ីមែល (ជាជម្រើស)' : 'Email (optional)';
  String get provinceLabel =>
      isKhmer ? 'រាជធានី / ខេត្ត *' : 'City / Province *';
  String get streetAddressLabel =>
      isKhmer ? 'ផ្ទះលេខ និងផ្លូវ *' : 'Street & House Address *';
  String get deliveryNotesLabel =>
      isKhmer ? 'កំណត់ចំណាំដឹកជញ្ជូន (ជាជម្រើស)' : 'Delivery Notes (optional)';
  String get deliveryCourierTitle =>
      isKhmer ? 'ជ្រើសរើសក្រុមហ៊ុនដឹកជញ្ជូន' : 'Delivery Courier';
  String get deliveryCourierSubtitle => isKhmer
      ? 'ថ្លៃដឹកជញ្ជូនថេរ \$1.50 ទូទាំងប្រទេស'
      : 'Flat \$1.50 Cambodia express shipping';
  String get payAbaKhqrTitle => 'ABA KHQR';
  String get payAbaKhqrSubtitle => isKhmer
      ? 'ស្កេន ឬទូទាត់តាម ABA Mobile និងកម្មវិធីធនាគារណាមួយ'
      : 'Scan or pay with ABA Mobile & any bank app';
  String get payCodTitle =>
      isKhmer ? 'ទូទាត់ពេលទទួលទំនិញ (COD)' : 'Cash on Delivery (COD)';
  String get payCodSubtitle => isKhmer
      ? 'បង់ជាសាច់ប្រាក់ USD ឬ KHR ពេលអ្នកដឹកជញ្ជូនមកដល់'
      : 'Pay in USD or KHR cash upon delivery';
  String get payWithAbaKhqrCta =>
      isKhmer ? 'ទូទាត់តាម ABA KHQR' : 'Pay with ABA KHQR';
  String get placeCodOrderCta =>
      isKhmer ? 'បញ្ជាទិញ (COD)' : 'Place Order (COD)';
  String get processingOrder =>
      isKhmer ? 'កំពុងរៀបចំការបញ្ជាទិញ...' : 'Preparing order...';
  String get reopenAbaKhqr =>
      isKhmer ? 'បើក ABA KHQR ឡើងវិញ' : 'Re-open ABA KHQR';
  String get openAbaKhqr => isKhmer ? 'បើក ABA KHQR' : 'Open ABA KHQR';
  String get verifyPaymentStatus =>
      isKhmer ? 'ផ្ទៀងផ្ទាត់ការទូទាត់' : 'Verify Payment Status';
  String get freshSession => isKhmer ? 'បង្កើត QR ថ្មី' : 'New QR Session';
  String get closeTransaction =>
      isKhmer ? 'បិទប្រតិបត្តិការ' : 'Close Transaction';
  String get closingTransaction =>
      isKhmer ? 'កំពុងបិទប្រតិបត្តិការ...' : 'Closing transaction...';
  String get closePaymentDialogTitle =>
      isKhmer ? 'បិទការទូទាត់ដែលកំពុងរង់ចាំ?' : 'Close Open Payment?';
  String get closePaymentDialogBody => isKhmer
      ? 'លេខកូដ KHQR នេះនឹងឈប់ទទួលការទូទាត់ភ្លាមៗ។ អ្នកអាចបង្កើត QR ថ្មីម្តងទៀតបាននៅពេលក្រោយ។'
      : 'Calls ABA PayWay Close Transaction so the current KHQR code stops accepting payment. You can still start a fresh session afterward.';
  String get keepOpen => isKhmer ? 'ទុកបើកដដែល' : 'Keep Open';
  String get paymentApprovedToast =>
      isKhmer ? 'ការទូទាត់ត្រូវបានអនុម័ត និងផ្ទៀងផ្ទាត់រួចរាល់' : 'Payment approved and verified';
  String get paymentPendingToast => isKhmer
      ? 'កំពុងរង់ចាំការបញ្ជាក់ការទូទាត់។ សូមតាមដានក្នុងផ្ទាំងការបញ្ជាទិញ។'
      : 'Payment is still pending confirmation.';
  String get paymentDeclinedFallback => isKhmer
      ? 'ការទូទាត់ត្រូវបានបដិសេធ។ សូមបង្កើត KHQR ថ្មីដើម្បីសាកល្បងម្តងទៀត។'
      : 'Payment was declined. Start a fresh KHQR session to try again.';
  String get paymentCancelledFallback => isKhmer
      ? 'ការទូទាត់ត្រូវបានបោះបង់។'
      : 'Payment was cancelled before completion.';
  String get awaitingPaymentTitle =>
      isKhmer ? 'កំពុងរង់ចាំការទូទាត់' : 'Awaiting Payment';

  // KHQR Payment Sheet
  String get abaKhqrTitle => 'ABA KHQR';
  String get closeKhqrTooltip =>
      isKhmer ? 'បិទផ្ទាំង KHQR' : 'Close KHQR checkout';
  String get expiredLabel => isKhmer ? 'ផុតកំណត់' : 'Expired';
  String get khqrExpiredTitle => isKhmer ? 'KHQR ផុតកំណត់ហើយ' : 'KHQR Expired';
  String get tapToRefresh => isKhmer ? 'ចុចដើម្បីបង្កើតថ្មី' : 'Tap to refresh';
  String get openWithAbaBank =>
      isKhmer ? 'បើកតាម ABA Bank' : 'Open with ABA Bank';
  String get generateNewKhqr =>
      isKhmer ? 'បង្កើត KHQR ថ្មី' : 'Generate New KHQR';
  String get paymentApprovedTitle =>
      isKhmer ? 'ការទូទាត់បានជោគជ័យ!' : 'Payment Approved!';
  String get khqrUnavailable =>
      isKhmer ? 'មិនអាចបង្កើត KHQR បានទេ' : 'KHQR Unavailable';
  String get khqrWebHint => isKhmer
      ? 'សូមបើកលើទូរស័ព្ទដែលមាន ABA Mobile ឬស្កេនកូដ KHQR ខាងលើ។'
      : 'Open on a phone with ABA Mobile, or scan the KHQR code above.';
  String get abaNotInstalled => isKhmer
      ? 'មិនមានកម្មវិធី ABA Mobile លើឧបករណ៍នេះទេ។ សូមស្កេនកូដ KHQR ខាងលើ។'
      : 'ABA Mobile is not installed. Scan the KHQR code above.';
  String get couldNotOpenAba => isKhmer
      ? 'មិនអាចបើក ABA Mobile បានទេ។ សូមស្កេនកូដ KHQR ខាងលើ។'
      : 'Could not open ABA Mobile. Scan the KHQR code above.';
  String get paymentDeclinedShort =>
      isKhmer ? 'ការទូទាត់ត្រូវបានបដិសេធ។' : 'Payment was declined.';
  String get paymentCancelledShort =>
      isKhmer ? 'ការទូទាត់ត្រូវបានបោះបង់។' : 'Payment was cancelled.';

  // Order Success Screen
  String get successTitle => isKhmer ? 'ជោគជ័យ' : 'Success';
  String get paymentConfirmedLabel =>
      isKhmer ? 'ការទូទាត់ត្រូវបានបញ្ជាក់' : 'Payment Confirmed';
  String get orderConfirmedLabel =>
      isKhmer ? 'បានបញ្ជាក់ការបញ្ជាទិញ' : 'Order Confirmed';
  String get orderConfirmedSubtitle => isKhmer
      ? 'អរគុណសម្រាប់ការបញ្ជាទិញជាមួយ NovaTrend Skin។'
      : 'Thank you for shopping with NovaTrend Skin.';
  String get orderNumberLabel => isKhmer ? 'លេខការបញ្ជាទិញ' : 'Order Number';
  String get orderStatusLabel => isKhmer ? 'ស្ថានភាពបញ្ជាទិញ' : 'Order Status';
  String get paymentStatusLabel =>
      isKhmer ? 'ស្ថានភាពទូទាត់' : 'Payment Status';
  String get paymentMethodLabel => isKhmer ? 'វិធីទូទាត់' : 'Payment Method';
  String get verifiedAbaDetails =>
      isKhmer ? 'ព័ត៌មានផ្ទៀងផ្ទាត់ ABA' : 'Verified ABA Details';
  String get transactionRefLabel =>
      isKhmer ? 'លេខយោងប្រតិបត្តិការ' : 'Transaction Reference';
  String get approvalCodeLabel => isKhmer ? 'លេខកូដអនុម័ត (APV)' : 'Approval Code';
  String get gatewayDateLabel => isKhmer ? 'កាលបរិច្ឆេទទូទាត់' : 'Gateway Time';
  String get orderItemsLabel => isKhmer ? 'បញ្ជីផលិតផល' : 'Items';
  String get deliveryAddressLabel =>
      isKhmer ? 'អាសយដ្ឋានដឹកជញ្ជូន' : 'Delivery Address';
  String get downloadReceipt =>
      isKhmer ? 'ទាញយកវិក្កយបត្រ' : 'Download Receipt';
  String get savingReceipt => isKhmer ? 'កំពុងរក្សាទុក...' : 'Saving...';
  String get shareReceipt => isKhmer ? 'ចែករំលែកវិក្កយបត្រ' : 'Share Receipt';
  String get trackOrder => isKhmer ? 'តាមដានការបញ្ជាទិញ' : 'Track Order';
  String get receiptExportError => isKhmer
      ? 'មិនអាចរក្សាទុកវិក្កយបត្របានទេនៅពេលនេះ។'
      : 'Could not export receipt right now.';
  String receiptSavedMessage(String destination) => isKhmer
      ? 'បានរក្សាទុកវិក្កយបត្រនៅ $destination'
      : 'Receipt saved to $destination';

  // Orders & Tracking
  String get ordersTitle =>
      isKhmer ? 'ការបញ្ជាទិញ និងតាមដាន' : 'Orders & Tracking';
  String get trackOrderTitle =>
      isKhmer ? 'តាមដានការបញ្ជាទិញ' : 'Track an order';
  String get trackOrderHint => isKhmer
      ? 'បញ្ចូលលេខការបញ្ជាទិញ (ឧ. NT-2026...)'
      : 'Enter order number (e.g. NT-2026...)';
  String get trackBtn => isKhmer ? 'តាមដាន' : 'Track';
  String get orderHistory => isKhmer ? 'ប្រវត្តិការបញ្ជាទិញ' : 'Order History';
  String get noOrdersTitle =>
      isKhmer ? 'មិនទាន់មានការបញ្ជាទិញទេ' : 'No orders yet';
  String get noOrdersSubtitle => isKhmer
      ? 'ការបញ្ជាទិញរបស់អ្នកនឹងបង្ហាញនៅទីនេះបន្ទាប់ពីទូទាត់រួច។'
      : 'Your placed orders and live delivery updates will appear here.';
  String get signInOrdersHint => isKhmer
      ? 'ចូលគណនីដើម្បីមើលប្រវត្តិការបញ្ជាទិញទាំងអស់ ឬស្វែងរកតាមលេខខាងលើ។'
      : 'Sign in to view your full order history, or look up a guest order above.';
  String get recentDeviceOrders =>
      isKhmer ? 'ការបញ្ជាទិញថ្មីៗលើឧបករណ៍នេះ' : 'Recent on this device';
  String get buyAgain => isKhmer ? 'ទិញម្តងទៀត' : 'Buy Again';
  String get addedOrderItemsToBag => isKhmer
      ? 'បានបន្ថែមផលិតផលក្នុងការបញ្ជាទិញចូលកន្ត្រក'
      : 'Order items added to your bag';
  String get filterActiveOrders => isKhmer ? 'កំពុងដំណើរការ' : 'Active';
  String get careAndDeliveryTitle =>
      isKhmer ? 'ជំនួយ និងព័ត៌មានដឹកជញ្ជូន' : 'Care & Store Guide';
  String get deliveryGuideTitle =>
      isKhmer ? 'ការដឹកជញ្ជូនទូទាំងកម្ពុជា' : 'Cambodia Delivery (1–3 Days)';
  String get abaGuideTitle =>
      isKhmer ? 'របៀបទូទាត់ ABA KHQR' : 'ABA KHQR Instant Payment';
  String get authenticityGuideTitle =>
      isKhmer ? 'ការធានាផលិតផលសុទ្ធ ១០០%' : 'Batch-Verified Authenticity';
  String get diagnosticsLabel =>
      isKhmer ? 'ការតភ្ជាប់កម្មវិធី' : 'Connection & Diagnostics';
  String get abaDetailLabel => isKhmer ? 'ព័ត៌មាន ABA' : 'ABA Detail';
  String get copyOrderNumber =>
      isKhmer ? 'ចម្លងលេខការបញ្ជាទិញ' : 'Copy order number';
  String get timelinePlaced => isKhmer ? 'បានដាក់បញ្ជាទិញ' : 'Order Placed';
  String get timelinePaymentVerified =>
      isKhmer ? 'បានផ្ទៀងផ្ទាត់ការទូទាត់' : 'Payment Verified';
  String get timelineStockReservedNote => isKhmer
      ? 'បានដាក់បញ្ជាទិញ និងកក់ស្តុកផលិតផលរួចរាល់។'
      : 'Order placed and skincare stock reserved.';
  String get timelineConfirmed => isKhmer ? 'បានបញ្ជាក់' : 'Confirmed';
  String get timelineProcessing => isKhmer ? 'កំពុងរៀបចំ' : 'Processing';
  String get timelinePacked => isKhmer ? 'បានវេចខ្ចប់' : 'Packed';
  String get timelineShipped => isKhmer ? 'កំពុងដឹកជញ្ជូន' : 'Shipped';
  String get timelineDelivered => isKhmer ? 'បានដឹកជញ្ជូនរួច' : 'Delivered';
  String get stepPlaced => isKhmer ? 'បញ្ជាទិញ' : 'Placed';
  String get stepConfirmed => isKhmer ? 'បញ្ជាក់' : 'Confirmed';
  String get stepShipped => isKhmer ? 'ដឹកជញ្ជូន' : 'Shipped';
  String get stepDelivered => isKhmer ? 'ប្រគល់' : 'Delivered';
  String get paymentTag => isKhmer ? 'ការទូទាត់' : 'Payment';
  String get fulfillmentTag => isKhmer ? 'ស្ថានភាព' : 'Order';
  String get shippingAddressLabel =>
      isKhmer ? 'អាសយដ្ឋានដឹកជញ្ជូន' : 'Delivery Address';
  String get estDeliveryCambodia => isKhmer
      ? 'ប៉ាន់ស្មានដឹកជញ្ជូនទូទាំងកម្ពុជា៖ ១–៣ ថ្ងៃធ្វើការ'
      : 'Estimated Cambodia delivery: 1–3 business days';
  String get noFilteredOrdersTitle => isKhmer
      ? 'មិនមានការបញ្ជាទិញក្នុងក្រុមនេះទេ'
      : 'No matching orders in this filter';
  String get showAllOrders =>
      isKhmer ? 'បង្ហាញការបញ្ជាទិញទាំងអស់' : 'Show all orders';
  String ordersCountLabel(int count) => isKhmer
      ? '$count ការបញ្ជាទិញ'
      : '$count ${count == 1 ? 'order' : 'orders'}';
  String moreItemsCount(int count) =>
      isKhmer ? '+$count មុខទៀត' : '+$count more item${count == 1 ? '' : 's'}';

  String statusLabel(String raw) {
    final normalized = raw.trim().toLowerCase().replaceAll(' ', '_');
    return switch (normalized) {
      'pending' => isKhmer ? 'កំពុងរង់ចាំ' : 'Pending',
      'unpaid' => isKhmer ? 'មិនទាន់ទូទាត់' : 'Unpaid',
      'paid' => isKhmer ? 'បានទូទាត់' : 'Paid',
      'approved' => isKhmer ? 'បានអនុម័ត' : 'Approved',
      'pre_auth' || 'pre-auth' => isKhmer ? 'កក់ប្រាក់ទុក' : 'Pre-Auth',
      'confirmed' => isKhmer ? 'បានបញ្ជាក់' : 'Confirmed',
      'processing' => isKhmer ? 'កំពុងរៀបចំ' : 'Processing',
      'packed' => isKhmer ? 'បានវេចខ្ចប់' : 'Packed',
      'shipped' => isKhmer ? 'កំពុងដឹកជញ្ជូន' : 'Shipped',
      'delivered' => isKhmer ? 'បានប្រគល់' : 'Delivered',
      'completed' => isKhmer ? 'បានបញ្ចប់' : 'Completed',
      'cancelled' || 'canceled' => isKhmer ? 'បានបោះបង់' : 'Cancelled',
      'declined' || 'failed' => isKhmer ? 'បរាជ័យ' : 'Failed',
      'refunded' => isKhmer ? 'បានសងប្រាក់វិញ' : 'Refunded',
      _ => raw.isEmpty
          ? (isKhmer ? 'មិនស្គាល់' : 'Unknown')
          : raw[0].toUpperCase() + raw.substring(1).replaceAll('_', ' '),
    };
  }

  // Account & Auth
  String get signInTitle =>
      isKhmer ? 'ចូលគណនី NovaTrend' : 'Sign In to NovaTrend';
  String get createAccountTitle =>
      isKhmer ? 'បង្កើតគណនីថ្មី' : 'Create Account';
  String get signInTab => isKhmer ? 'ចូលគណនី' : 'Sign In';
  String get registerTab => isKhmer ? 'ចុះឈ្មោះ' : 'Create Account';
  String get guestWelcomeSubtitle => isKhmer
      ? 'រក្សាទុកផលិតផលចូលចិត្ត អាសយដ្ឋានដឹកជញ្ជូន និងតាមដានការបញ្ជាទិញរបស់អ្នក។'
      : 'Save wishlist picks, delivery addresses, and track every order effortlessly.';
  String get emailOrPhoneLabel =>
      isKhmer ? 'អ៊ីមែល ឬលេខទូរស័ព្ទ' : 'Email or Phone';
  String get passwordLabel => isKhmer ? 'ពាក្យសម្ងាត់' : 'Password';
  String get wishlistTitle => isKhmer ? 'បញ្ជីចូលចិត្ត' : 'Wishlist';
  String get emptyWishlist =>
      isKhmer ? 'មិនទាន់មានផលិតផលក្នុងបញ្ជីចូលចិត្តទេ' : 'Your wishlist is empty';
  String get addAddress => isKhmer ? 'បន្ថែមអាសយដ្ឋាន' : 'Add Address';
  String get noSavedAddresses =>
      isKhmer ? 'មិនទាន់មានអាសយដ្ឋានដែលបានរក្សាទុកទេ' : 'No saved addresses yet';
  String get setAsDefault => isKhmer ? 'កំណត់ជាលំនាំដើម' : 'Set as default';
  String get defaultBadge => isKhmer ? 'លំនាំដើម' : 'Default';
  String get languageLabel => isKhmer ? 'ភាសាកម្មវិធី' : 'Language';
  String get currencyLabel => isKhmer ? 'រូបិយប័ណ្ណបង្ហាញ' : 'Display Currency';
  String get serverConnectionLabel =>
      isKhmer ? 'ការភ្ជាប់ម៉ាស៊ីនមេ API' : 'API Server';
  String get adminConsoleTitle =>
      isKhmer ? 'ផ្ទាំងគ្រប់គ្រងបុគ្គលិក' : 'Admin Console';
  String get adminConsoleSubtitle => isKhmer
      ? 'មើលចំណូលផ្ទាល់ គ្រប់គ្រងការបញ្ជាទិញ និងបន្ថែមផលិតផល'
      : 'Live KPIs, order operations, and catalog publishing';
  String get signOut => isKhmer ? 'ចាកចេញ' : 'Sign Out';
  String get preferencesLabel => isKhmer ? 'ការកំណត់' : 'Preferences';
  String get orLabel => isKhmer ? 'ឬ' : 'or';
  String get continueWithGoogle =>
      isKhmer ? 'បន្តជាមួយ Google' : 'Continue with Google';
  String get connectingToGoogle =>
      isKhmer ? 'កំពុងភ្ជាប់ទៅ Google...' : 'Connecting to Google...';
  String get googleSignInNotConfigured => isKhmer
      ? 'ការចូលដោយ Google មិនទាន់ត្រូវបានកំណត់រចនាសម្ព័ន្ធនៅលើម៉ាស៊ីនមេទេ (GOOGLE_CLIENT_ID)។'
      : 'Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID in backend/.env.';
  String get googleSignInNeedsRedirect => isKhmer
      ? 'សូមបន្ថែម GOOGLE_CLIENT_SECRET នៅលើម៉ាស៊ីនមេ ដើម្បីប្រើការចូលតាមកម្មវិធីរុករក។'
      : 'Add GOOGLE_CLIENT_SECRET in backend/.env to finish Google sign-in via browser.';
  String get googleSignInFailed => isKhmer
      ? 'មិនអាចចូលគណនីដោយ Google បានទេ។ សូមសាកល្បងម្តងទៀត។'
      : 'Google sign-in failed. Please try again.';
  String welcomeMessage(String name) =>
      isKhmer ? 'សូមស្វាគមន៍, $name!' : 'Welcome, $name!';

  // Admin Hub
  String get adminTabKpis => isKhmer ? 'សង្ខេបផ្ទាល់' : 'Live KPIs';
  String get adminTabOrders => isKhmer ? 'ការបញ្ជាទិញ' : 'Orders';
  String get adminTabAddProduct => isKhmer ? 'បន្ថែមផលិតផល' : 'Add Product';
  String get kpiPaidRevenue => isKhmer ? 'ចំណូលបានទូទាត់' : 'Paid Revenue';
  String get kpiTotalOrders => isKhmer ? 'ការបញ្ជាទិញសរុប' : 'Total Orders';
  String get kpiPendingAba => isKhmer ? 'ABA កំពុងរង់ចាំ' : 'Pending ABA';
  String get kpiVerifiedAba => isKhmer ? 'ABA បានផ្ទៀងផ្ទាត់' : 'Verified ABA';
  String get kpiActiveProducts =>
      isKhmer ? 'ផលិតផលកំពុងលក់' : 'Active Products';
  String get kpiLowStock => isKhmer ? 'ស្តុកជិតអស់' : 'Low Stock';

  // Pluralized Helpers
  String productsCountLabel(int count) {
    if (isKhmer) return '$count ផលិតផល';
    return '$count ${count == 1 ? 'formula' : 'formulas'}';
  }

  String itemsCountLabel(int count) {
    if (isKhmer) return '$count មុខ';
    return '$count ${count == 1 ? 'item' : 'items'}';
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

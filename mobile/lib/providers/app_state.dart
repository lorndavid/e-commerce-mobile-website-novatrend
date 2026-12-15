import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../core/config/api_config.dart';
import '../core/network/api_client.dart';
import '../core/services/google_auth_service.dart';
import '../core/storage/secure_token_storage.dart';
import '../core/utils/formatters.dart';
import '../models/cart_order_models.dart';
import '../models/catalog_models.dart';
import '../models/user_admin_models.dart';
import '../services/novatrend_repository.dart';

/// Persisted minimal reference for an in-flight ABA PayWay mobile session so
/// cold-start `novatrend://payway-callback` returns can verify server-side even
/// if Android evicted the process while the user completed payment.
class PendingPayWayOrder {
  const PendingPayWayOrder({
    required this.orderNumber,
    this.tranId,
    this.email,
    this.phone,
    this.savedAtIso,
  });

  final String orderNumber;
  final String? tranId;
  final String? email;
  final String? phone;
  final String? savedAtIso;

  bool get isFresh {
    final dt = savedAtIso != null ? DateTime.tryParse(savedAtIso!) : null;
    if (dt == null) return true;
    return DateTime.now().toUtc().difference(dt.toUtc()).inHours < 24;
  }

  Map<String, dynamic> toJson() => {
        'order_number': orderNumber,
        if (tranId != null && tranId!.isNotEmpty) 'tran_id': tranId,
        if (email != null && email!.isNotEmpty) 'email': email,
        if (phone != null && phone!.isNotEmpty) 'phone': phone,
        'saved_at': savedAtIso ?? DateTime.now().toUtc().toIso8601String(),
      };

  static PendingPayWayOrder? fromJson(Map<String, dynamic> json) {
    final orderNumber = (json['order_number'] as String?)?.trim();
    if (orderNumber == null || orderNumber.isEmpty) return null;
    return PendingPayWayOrder(
      orderNumber: orderNumber,
      tranId: (json['tran_id'] as String?)?.trim(),
      email: (json['email'] as String?)?.trim(),
      phone: (json['phone'] as String?)?.trim(),
      savedAtIso: (json['saved_at'] as String?)?.trim(),
    );
  }
}

/// Persisted minimal reference for an order placed or tracked on this device
/// so guests and customers retain one-tap tracking in Orders without retyping.
class RecentOrderEntry {
  const RecentOrderEntry({
    required this.orderNumber,
    required this.grandTotal,
    required this.paymentMethod,
    required this.paymentStatus,
    required this.orderStatus,
    this.placedAt,
  });

  final String orderNumber;
  final String grandTotal;
  final String paymentMethod;
  final String paymentStatus;
  final String orderStatus;
  final String? placedAt;

  Map<String, dynamic> toJson() => {
        'order_number': orderNumber,
        'grand_total': grandTotal,
        'payment_method': paymentMethod,
        'payment_status': paymentStatus,
        'order_status': orderStatus,
        if (placedAt != null) 'placed_at': placedAt,
      };

  static RecentOrderEntry? fromJson(Map<String, dynamic> json) {
    final number = json['order_number']?.toString().trim() ?? '';
    if (number.isEmpty) return null;
    return RecentOrderEntry(
      orderNumber: number,
      grandTotal: json['grand_total']?.toString() ?? '0.00',
      paymentMethod: json['payment_method']?.toString() ?? 'aba_payway',
      paymentStatus: json['payment_status']?.toString() ?? 'pending',
      orderStatus: json['order_status']?.toString() ?? 'pending',
      placedAt: json['placed_at']?.toString(),
    );
  }
}

class AppState extends ChangeNotifier {
  AppState({http.Client? httpClient, TokenStorage? tokenStorage})
      : _tokenStorage = tokenStorage ?? const SecureTokenStorage() {
    _apiClient = NovaApiClient(
      httpClient: httpClient,
      getOrigin: () => _apiOrigin,
      getAccessToken: () => _accessToken,
      getGuestCartToken: () => _guestCartToken,
      onGuestCartTokenReceived: _saveGuestCartToken,
      onUnauthorized: _handleUnauthorized,
    );
    repository = NovaTrendRepository(_apiClient);
  }

  static const _kApiOrigin = 'nt_api_origin';
  static const _kLegacyAccessToken = 'nt_access_token';
  static const _kGuestCartToken = 'nt_guest_cart_token';
  static const _kCurrency = 'nt_currency';
  static const _kLanguage = 'nt_language';
  static const _kHomeCachePrefix = 'nt_home_cache_v1_';
  static const _kPendingPayWayOrder = 'nt_pending_payway_order';
  static const _kRecentViewedSlugsPrefix = 'nt_recent_viewed_v1_';
  static const _kRecentOrdersPrefix = 'nt_recent_orders_v1_';

  final TokenStorage _tokenStorage;
  late final NovaApiClient _apiClient;
  late final NovaTrendRepository repository;

  SharedPreferences? _prefs;
  bool _initialized = false;
  int _selectedTab = 0;

  String _apiOrigin = ApiConfig.envBaseUrl;
  String? _accessToken;
  String? _guestCartToken;
  final String _currency = 'USD';
  String _language = 'en';
  double _exchangeRate = 4100.0;
  AbaExchangeRateInfo? _abaExchangeRate;

  UserProfile? _user;
  HomePageData? _homeData;
  bool _homeLoading = false;
  bool _isShowingCachedHome = false;
  String? _homeError;

  CartData _cart = const CartData();
  bool _cartLoading = false;

  List<WishlistItem> _wishlist = const [];
  String? _shopCategoryFilter;
  String? _shopBrandFilter;
  String? _shopSkinTypeFilter;
  PendingPayWayOrder? _pendingPayWayOrder;
  String? _queuedTrackOrderNumber;
  int _ordersRevision = 0;
  String? _lastCatalogVersion;
  DateTime? _lastPulseCheckAt;
  List<String> _recentViewedSlugs = const [];
  List<RecentOrderEntry> _recentOrders = const [];

  // Lazily initialized so Flutter Web (DDC) stateful hot reload on an existing
  // AppState instance never hits `undefined` field access errors.
  Map<int, String>? _productImageCacheByIdStore;
  Map<int, String>? _variantImageCacheByIdStore;
  Map<String, String>? _productImageCacheBySlugStore;
  Map<String, Product>? _catalogProductsBySlugStore;
  Set<String>? _fetchingThumbSlugsStore;
  Map<String, CmsPageModel>? _cmsPagesCacheStore;

  Map<int, String> get _productImageCacheById =>
      _productImageCacheByIdStore ??= <int, String>{};
  Map<int, String> get _variantImageCacheById =>
      _variantImageCacheByIdStore ??= <int, String>{};
  Map<String, String> get _productImageCacheBySlug =>
      _productImageCacheBySlugStore ??= <String, String>{};
  Map<String, Product> get _catalogProductsBySlug =>
      _catalogProductsBySlugStore ??= <String, Product>{};
  Set<String> get _fetchingThumbSlugs =>
      _fetchingThumbSlugsStore ??= <String>{};
  Map<String, CmsPageModel> get _cmsPagesCache =>
      _cmsPagesCacheStore ??= <String, CmsPageModel>{};

  bool get initialized => _initialized;
  int get selectedTab => _selectedTab;
  String get apiOrigin => _apiOrigin;
  String get currency => _currency;
  String get language => _language;
  double get exchangeRate => _exchangeRate;
  AbaExchangeRateInfo? get abaExchangeRate => _abaExchangeRate;
  UserProfile? get user => _user;
  bool get isAuthenticated => _user != null && _accessToken != null;
  bool get isStaff => _user?.isStaff == true;
  String? get guestCartToken => _guestCartToken;
  int get ordersRevision => _ordersRevision;

  HomePageData? get homeData => _homeData;
  bool get homeLoading => _homeLoading;
  bool get isShowingCachedHome => _isShowingCachedHome;
  String? get homeError => _homeError;

  CartData get cart => _cart;
  bool get cartLoading => _cartLoading;
  int get cartCount => _cart.itemsCount;

  List<WishlistItem> get wishlist => _wishlist;
  String? get shopCategoryFilter => _shopCategoryFilter;
  String? get shopBrandFilter => _shopBrandFilter;
  String? get shopSkinTypeFilter => _shopSkinTypeFilter;
  PendingPayWayOrder? get pendingPayWayOrder =>
      _pendingPayWayOrder?.isFresh == true ? _pendingPayWayOrder : null;
  String? get queuedTrackOrderNumber => _queuedTrackOrderNumber;
  List<RecentOrderEntry> get recentOrders => _recentOrders;
  List<Product> get cachedProducts =>
      List<Product>.unmodifiable(_catalogProductsBySlug.values);

  /// Resolves up to 6 recently viewed catalog products available from home/session cache.
  List<Product> get recentlyViewedProducts {
    final result = <Product>[];
    for (final slug in _recentViewedSlugs) {
      final product = _catalogProductsBySlug[slug];
      if (product != null) {
        result.add(product);
      } else if (_homeData != null) {
        for (final candidate in [
          ..._homeData!.featuredProducts,
          ..._homeData!.newArrivals,
        ]) {
          if (candidate.slug == slug) {
            result.add(candidate);
            break;
          }
        }
      }
      if (result.length >= 6) break;
    }
    return result;
  }

  /// Resolves catalog products suitable for routine recommendations in Bag/PDP.
  List<Product> routineSuggestions({
    Set<int> excludeProductIds = const {},
    int limit = 6,
  }) {
    final seen = <int>{...excludeProductIds};
    final items = <Product>[];
    final pool = <Product>[
      if (_homeData != null) ..._homeData!.featuredProducts,
      if (_homeData != null) ..._homeData!.newArrivals,
      ..._catalogProductsBySlug.values,
    ];
    for (final p in pool) {
      if (seen.add(p.id) && p.variants.any((v) => v.inStock && v.isActive)) {
        items.add(p);
        if (items.length >= limit) break;
      }
    }
    return items;
  }

  String _homeCacheKey(String origin) => '$_kHomeCachePrefix$origin';
  String _recentViewedKey(String origin) => '$_kRecentViewedSlugsPrefix$origin';
  String _recentOrdersKey(String origin) => '$_kRecentOrdersPrefix$origin';

  void _hydrateRecentLocalHistory() {
    _recentViewedSlugs =
        _prefs?.getStringList(_recentViewedKey(_apiOrigin)) ?? const [];

    final rawOrders = _prefs?.getString(_recentOrdersKey(_apiOrigin));
    if (rawOrders == null || rawOrders.isEmpty) {
      _recentOrders = const [];
      return;
    }
    try {
      final decoded = jsonDecode(rawOrders);
      if (decoded is List) {
        _recentOrders = decoded
            .whereType<Map<String, dynamic>>()
            .map(RecentOrderEntry.fromJson)
            .whereType<RecentOrderEntry>()
            .take(6)
            .toList();
      }
    } catch (_) {
      _recentOrders = const [];
    }
  }

  void _hydrateCachedHome() {
    final raw = _prefs?.getString(_homeCacheKey(_apiOrigin));
    if (raw == null || raw.isEmpty) {
      _isShowingCachedHome = false;
      return;
    }
    try {
      final decoded = jsonDecode(raw);
      if (decoded is Map<String, dynamic>) {
        final cached = HomePageData.fromJson(decoded);
        _homeData = cached;
        _exchangeRate = cached.usdToKhrRate;
        _isShowingCachedHome = true;
        registerCatalogProducts(cached.featuredProducts);
        registerCatalogProducts(cached.newArrivals);
      }
    } catch (_) {
      _isShowingCachedHome = false;
    }
  }

  void _hydratePendingPayWayOrder() {
    final raw = _prefs?.getString(_kPendingPayWayOrder);
    if (raw == null || raw.isEmpty) return;
    try {
      final decoded = jsonDecode(raw);
      if (decoded is Map<String, dynamic>) {
        final parsed = PendingPayWayOrder.fromJson(decoded);
        if (parsed != null && parsed.isFresh) {
          _pendingPayWayOrder = parsed;
        } else {
          _prefs?.remove(_kPendingPayWayOrder);
        }
      }
    } catch (_) {
      _prefs?.remove(_kPendingPayWayOrder);
    }
  }

  Future<void> initialize() async {
    _prefs = await SharedPreferences.getInstance();
    final savedOrigin = _prefs?.getString(_kApiOrigin);
    _apiOrigin = ApiConfig.resolveInitialOrigin(savedOrigin);
    if (savedOrigin != null && savedOrigin != _apiOrigin) {
      await _prefs?.setString(_kApiOrigin, _apiOrigin);
    }

    // Read bearer token from encrypted storage, migrating any legacy plaintext entry once.
    _accessToken = await _tokenStorage.readAccessToken();
    final legacyToken = _prefs?.getString(_kLegacyAccessToken);
    if (legacyToken != null && legacyToken.isNotEmpty) {
      if (_accessToken == null || _accessToken!.isEmpty) {
        _accessToken = legacyToken;
        await _tokenStorage.writeAccessToken(legacyToken);
      }
      await _prefs?.remove(_kLegacyAccessToken);
    }

    _guestCartToken = _prefs?.getString(_kGuestCartToken);
    if (_prefs?.containsKey(_kCurrency) == true) {
      await _prefs?.remove(_kCurrency);
    }
    _language = _prefs?.getString(_kLanguage) ?? 'en';
    _hydrateCachedHome();
    _hydratePendingPayWayOrder();
    _hydrateRecentLocalHistory();
    _initialized = true;
    notifyListeners();

    await Future.wait([
      loadHome(),
      loadCart(),
      if (_accessToken != null) _restoreSession(),
    ]);
  }

  Future<void> savePendingPayWayOrder({
    required String orderNumber,
    String? tranId,
    String? email,
    String? phone,
  }) async {
    final pending = PendingPayWayOrder(
      orderNumber: orderNumber.trim(),
      tranId: tranId?.trim(),
      email: email?.trim(),
      phone: phone?.trim(),
      savedAtIso: DateTime.now().toUtc().toIso8601String(),
    );
    _pendingPayWayOrder = pending;
    await _prefs?.setString(_kPendingPayWayOrder, jsonEncode(pending.toJson()));
  }

  Future<void> clearPendingPayWayOrder({String? ifMatchesOrderNumber}) async {
    if (ifMatchesOrderNumber != null &&
        _pendingPayWayOrder?.orderNumber != ifMatchesOrderNumber) {
      return;
    }
    _pendingPayWayOrder = null;
    await _prefs?.remove(_kPendingPayWayOrder);
  }

  void openOrdersWithTracking(String orderNumber) {
    final cleaned = orderNumber.trim();
    if (cleaned.isNotEmpty) {
      _queuedTrackOrderNumber = cleaned;
    }
    _selectedTab = 3;
    notifyListeners();
  }

  String? consumeQueuedTrackOrderNumber() {
    final value = _queuedTrackOrderNumber;
    _queuedTrackOrderNumber = null;
    return value;
  }

  Future<void> _restoreSession() async {
    try {
      _user = await repository.getMe();
      notifyListeners();
      await loadWishlist();
    } catch (_) {
      // Handled by 401 interceptor if token expired
    }
  }

  Future<void> _saveGuestCartToken(String token) async {
    if (_guestCartToken == token) return;
    _guestCartToken = token;
    await _prefs?.setString(_kGuestCartToken, token);
  }

  Future<void> _handleUnauthorized() async {
    if (_accessToken == null && _user == null) return;
    _accessToken = null;
    _user = null;
    _wishlist = const [];
    await _tokenStorage.deleteAccessToken();
    await _prefs?.remove(_kLegacyAccessToken);
    notifyListeners();
  }

  void setSelectedTab(int index) {
    if (_selectedTab == index) return;
    _selectedTab = index;
    notifyListeners();
    if (index == 2) {
      loadCart();
    }
  }

  void openShopWithFilters({
    String? category,
    String? brand,
    String? skinType,
  }) {
    _shopCategoryFilter = category;
    _shopBrandFilter = brand;
    _shopSkinTypeFilter = skinType;
    _selectedTab = 1;
    notifyListeners();
  }

  void clearShopFilters() {
    _shopCategoryFilter = null;
    _shopBrandFilter = null;
    _shopSkinTypeFilter = null;
    notifyListeners();
  }

  Future<void> recordRecentlyViewed(Product product) async {
    registerCatalogProducts([product]);
    if (product.slug.isEmpty) return;
    final updated = [
      product.slug,
      ..._recentViewedSlugs.where((s) => s != product.slug),
    ].take(8).toList();
    if (listEquals(updated, _recentViewedSlugs)) return;
    _recentViewedSlugs = updated;
    notifyListeners();
    await _prefs?.setStringList(_recentViewedKey(_apiOrigin), updated);
  }

  Future<void> recordRecentOrder({
    required String orderNumber,
    required String grandTotal,
    required String paymentMethod,
    required String paymentStatus,
    required String orderStatus,
    String? placedAt,
  }) async {
    final cleanNum = orderNumber.trim();
    if (cleanNum.isEmpty) return;
    final entry = RecentOrderEntry(
      orderNumber: cleanNum,
      grandTotal: grandTotal,
      paymentMethod: paymentMethod,
      paymentStatus: paymentStatus,
      orderStatus: orderStatus,
      placedAt: placedAt,
    );
    final updated = [
      entry,
      ..._recentOrders.where((o) => o.orderNumber != cleanNum),
    ].take(6).toList();
    _recentOrders = updated;
    notifyListeners();
    await _prefs?.setString(
      _recentOrdersKey(_apiOrigin),
      jsonEncode(updated.map((o) => o.toJson()).toList()),
    );
  }

  /// Refreshes the cached official ABA Bank USD -> KHR rate without throwing into UI flows.
  Future<void> refreshAbaExchangeRate() async {
    try {
      final info = await repository.getAbaExchangeRate();
      _abaExchangeRate = info;
      if (info.isLiveAba && info.usdToKhrRate > 0) {
        _exchangeRate = info.usdToKhrRate;
      }
      notifyListeners();
    } catch (_) {
      // Keep last known store exchange rate
    }
  }

  /// Fetches a published CMS page by slug with per-session caching.
  Future<CmsPageModel?> loadCmsPage(String slug) async {
    final clean = slug.trim();
    if (clean.isEmpty) return null;
    final cached = _cmsPagesCache[clean];
    if (cached != null) return cached;
    try {
      final page = await repository.getCmsPage(clean);
      _cmsPagesCache[clean] = page;
      return page;
    } catch (_) {
      return null;
    }
  }

  /// Checks `/catalog/pulse` on resume/tab focus and reloads `/home` when Admin
  /// updates products, stock, prices, brands, categories, or banners.
  Future<bool> syncCatalogPulseIfChanged({bool force = false}) async {
    final now = DateTime.now();
    if (!force &&
        _lastPulseCheckAt != null &&
        now.difference(_lastPulseCheckAt!).inSeconds < 8) {
      return false;
    }
    _lastPulseCheckAt = now;
    try {
      final pulse = await repository.getCatalogPulse();
      final nextVersion = pulse['catalog_version']?.toString() ?? '';
      if (nextVersion.isEmpty) return false;
      final changed = _lastCatalogVersion != null && _lastCatalogVersion != nextVersion;
      _lastCatalogVersion = nextVersion;
      final rate = double.tryParse(pulse['usd_to_khr_rate']?.toString() ?? '');
      if (rate != null && rate > 0) _exchangeRate = rate;
      if (changed) {
        _cmsPagesCache.clear();
        await loadHome();
        return true;
      }
    } catch (_) {
      // Offline / transient network errors should never interrupt browsing
    }
    return false;
  }

  Future<void> setLanguage(String lang) async {
    _language = lang;
    await _prefs?.setString(_kLanguage, lang);
    notifyListeners();
  }

  Future<void> updateApiOrigin(String rawOrigin) async {
    _apiOrigin = ApiConfig.normalizeOrigin(rawOrigin);
    await _prefs?.setString(_kApiOrigin, _apiOrigin);
    _homeData = null;
    _hydrateCachedHome();
    _hydrateRecentLocalHistory();
    notifyListeners();
    await Future.wait([loadHome(), loadCart()]);
  }

  String formatPrice({FormattedPricePair? pair, String? usdAmount}) {
    return formatDisplayPrice(
      pair: pair,
      usdAmount: usdAmount,
      currency: _currency,
      exchangeRate: _exchangeRate,
    );
  }

  /// Caches resolved product & variant image URLs in memory so Shopping Bag items
  /// display real product thumbnails without altering the backend `/cart` API contract.
  void registerCatalogProducts(Iterable<Product> products) {
    for (final p in products) {
      final primaryUrl = resolveProductImageUrl(p, activeOrigin: _apiOrigin);
      _productImageCacheById[p.id] = primaryUrl;
      if (p.slug.isNotEmpty) {
        _productImageCacheBySlug[p.slug] = primaryUrl;
        _catalogProductsBySlug[p.slug] = p;
      }
      for (final v in p.variants) {
        _variantImageCacheById[v.id] = resolveProductImageUrl(
          p,
          variantId: v.id,
          activeOrigin: _apiOrigin,
        );
      }
    }
  }

  /// Resolves the best known real product thumbnail URL for a `CartItem`.
  String resolveCartItemImageUrl(CartItem item) {
    final direct = item.variant?.product?.imageUrl;
    if (direct != null && direct.trim().isNotEmpty) {
      return ApiConfig.resolveRemoteUrl(direct, _apiOrigin);
    }
    final byVariant = _variantImageCacheById[item.productVariantId];
    if (byVariant != null && byVariant.isNotEmpty) return byVariant;
    final prodId = item.variant?.product?.id;
    if (prodId != null) {
      final byProd = _productImageCacheById[prodId];
      if (byProd != null && byProd.isNotEmpty) return byProd;
    }
    final slug = item.variant?.product?.slug;
    if (slug != null && slug.isNotEmpty) {
      final bySlug = _productImageCacheBySlug[slug];
      if (bySlug != null && bySlug.isNotEmpty) return bySlug;
    }
    return resolveProductImageFallbackBySlug(slug);
  }

  /// Resolves the best known real product thumbnail URL for a purchased `OrderItemSnapshot`.
  String resolveOrderItemImageUrl(OrderItemSnapshot item) {
    final direct = item.imageUrl;
    if (direct != null && direct.trim().isNotEmpty) {
      return ApiConfig.resolveRemoteUrl(direct, _apiOrigin);
    }
    if (item.productVariantId != null) {
      final byVariant = _variantImageCacheById[item.productVariantId!];
      if (byVariant != null && byVariant.isNotEmpty) return byVariant;
    }
    if (item.productId != null) {
      final byProd = _productImageCacheById[item.productId!];
      if (byProd != null && byProd.isNotEmpty) return byProd;
    }
    final slug = item.productSlug;
    if (slug != null && slug.isNotEmpty) {
      final bySlug = _productImageCacheBySlug[slug];
      if (bySlug != null && bySlug.isNotEmpty) return bySlug;
    }
    return resolveProductImageFallbackBySlug(slug);
  }

  /// Clears/reloads the bag and bumps `ordersRevision` so Orders & Bag stay synced immediately after payment.
  Future<void> completeOrderAndSync() async {
    _ordersRevision += 1;
    await loadCart();
  }

  /// Lazily fetches a product thumbnail once if a cart item wasn't already cached.
  Future<void> prefetchMissingCartThumbnails() async {
    final pendingSlugs = <String>[];
    for (final item in _cart.items) {
      final direct = item.variant?.product?.imageUrl;
      if (direct != null && direct.trim().isNotEmpty) continue;
      if (_variantImageCacheById.containsKey(item.productVariantId)) continue;
      final prodId = item.variant?.product?.id;
      if (prodId != null && _productImageCacheById.containsKey(prodId)) continue;
      final slug = item.variant?.product?.slug;
      if (slug != null &&
          slug.isNotEmpty &&
          !_productImageCacheBySlug.containsKey(slug) &&
          !_fetchingThumbSlugs.contains(slug)) {
        pendingSlugs.add(slug);
      }
    }
    if (pendingSlugs.isEmpty) return;
    var updated = false;
    for (final slug in pendingSlugs.take(6)) {
      _fetchingThumbSlugs.add(slug);
      try {
        final product = await repository.getProductBySlug(slug);
        if (product.id > 0) {
          registerCatalogProducts([product]);
          updated = true;
        }
      } catch (_) {
        // Keep editorial fallback gracefully
      }
    }
    if (updated) notifyListeners();
  }

  Future<void> loadHome() async {
    _homeLoading = true;
    _homeError = null;
    notifyListeners();
    try {
      final raw = await repository.getHomeRaw();
      final data = HomePageData.fromJson(raw);
      _homeData = data;
      _isShowingCachedHome = false;
      _exchangeRate = data.usdToKhrRate;
      registerCatalogProducts(data.featuredProducts);
      registerCatalogProducts(data.newArrivals);
      await _prefs?.setString(_homeCacheKey(_apiOrigin), jsonEncode(raw));
    } catch (e) {
      _homeError = e.toString();
      if (_homeData != null) {
        _isShowingCachedHome = true;
      }
    } finally {
      _homeLoading = false;
      notifyListeners();
    }
  }

  Future<void> loadCart() async {
    _cartLoading = true;
    notifyListeners();
    try {
      _cart = await repository.getCart();
    } catch (_) {
      // Preserve last known cart if offline
    } finally {
      _cartLoading = false;
      notifyListeners();
    }
  }

  Future<void> addToCart(int variantId, {int quantity = 1}) async {
    _cart = await repository.addToCart(
      productVariantId: variantId,
      quantity: quantity,
      guestCartToken: _guestCartToken,
    );
    notifyListeners();
  }

  Future<void> updateCartItem(int itemId, int quantity) async {
    if (quantity <= 0) {
      await removeCartItem(itemId);
      return;
    }
    _cart = await repository.updateCartItem(itemId, quantity);
    notifyListeners();
  }

  Future<void> removeCartItem(int itemId) async {
    _cart = await repository.removeCartItem(itemId);
    notifyListeners();
  }

  Future<void> clearBag() async {
    final ids = _cart.items.map((e) => e.id).toList();
    if (ids.isEmpty) return;
    for (final id in ids) {
      _cart = await repository.removeCartItem(id);
    }
    notifyListeners();
  }

  Future<void> loadWishlist() async {
    if (!isAuthenticated) {
      _wishlist = const [];
      notifyListeners();
      return;
    }
    try {
      _wishlist = await repository.getWishlist();
      registerCatalogProducts(
        _wishlist.map((w) => w.product).whereType<Product>(),
      );
      notifyListeners();
    } catch (_) {}
  }

  bool isInWishlist(int productId) =>
      _wishlist.any((item) => item.productId == productId);

  Future<bool> toggleWishlist(int productId, {int? variantId}) async {
    if (!isAuthenticated) return false;
    final existing = _wishlist.where((i) => i.productId == productId).toList();
    if (existing.isNotEmpty) {
      _wishlist = await repository.removeWishlistItem(existing.first.id);
    } else {
      _wishlist = await repository.addWishlistItem(productId, variantId: variantId);
    }
    notifyListeners();
    return true;
  }

  Future<void> login(String login, String password) async {
    final payload = await repository.login(
      login: login,
      password: password,
      guestCartToken: _guestCartToken,
    );
    _accessToken = payload.accessToken;
    _user = payload.user;
    await _tokenStorage.writeAccessToken(payload.accessToken);
    await _prefs?.remove(_kLegacyAccessToken);
    notifyListeners();
    await Future.wait([loadCart(), loadWishlist()]);
  }

  Future<void> register({
    required String name,
    String? email,
    String? phone,
    required String password,
  }) async {
    final payload = await repository.register(
      name: name,
      email: email,
      phone: phone,
      password: password,
      passwordConfirmation: password,
      preferredLanguage: _language,
      preferredCurrency: _currency,
      guestCartToken: _guestCartToken,
    );
    _accessToken = payload.accessToken;
    _user = payload.user;
    await _tokenStorage.writeAccessToken(payload.accessToken);
    await _prefs?.remove(_kLegacyAccessToken);
    notifyListeners();
    await Future.wait([loadCart(), loadWishlist()]);
  }

  Uri buildGoogleOAuthRedirectUri({
    required String platform,
    required String redirectUri,
  }) {
    final base = Uri.parse('${ApiConfig.apiBaseUrl(_apiOrigin)}/auth/google/redirect');
    return base.replace(
      queryParameters: {
        'platform': platform,
        'redirect_uri': redirectUri,
        'preferred_language': _language,
        'preferred_currency': _currency,
        if (_guestCartToken != null && _guestCartToken!.isNotEmpty)
          'guest_cart_token': _guestCartToken!,
      },
    );
  }

  Future<AuthPayload> loginWithGoogleIdToken(String idToken) async {
    final payload = await repository.loginWithGoogle(
      idToken: idToken,
      preferredLanguage: _language,
      preferredCurrency: _currency,
      guestCartToken: _guestCartToken,
      deviceName: kIsWeb ? 'novatrend-mobile-web' : 'novatrend-android',
    );
    await _applyAuthenticatedSession(payload);
    return payload;
  }

  Future<AuthPayload> completeGoogleOAuthCode(String code) async {
    final payload = await repository.exchangeGoogleAuthCode(
      code: code,
      guestCartToken: _guestCartToken,
      deviceName: kIsWeb ? 'novatrend-mobile-web' : 'novatrend-android',
    );
    await _applyAuthenticatedSession(payload);
    return payload;
  }

  Future<void> _applyAuthenticatedSession(AuthPayload payload) async {
    _accessToken = payload.accessToken;
    _user = payload.user;
    await _tokenStorage.writeAccessToken(payload.accessToken);
    await _prefs?.remove(_kLegacyAccessToken);
    notifyListeners();
    await Future.wait([loadCart(), loadWishlist()]);
  }

  Future<void> logout() async {
    try {
      await repository.logout();
    } catch (_) {}
    await NovaGoogleAuthService.signOutSilently();
    _accessToken = null;
    _user = null;
    _wishlist = const [];
    await _tokenStorage.deleteAccessToken();
    await _prefs?.remove(_kLegacyAccessToken);
    notifyListeners();
    await loadCart();
  }
}

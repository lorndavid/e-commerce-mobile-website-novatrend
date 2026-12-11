int _parseInt(dynamic v, [int fallback = 0]) {
  if (v is int) return v;
  if (v is num) return v.toInt();
  return int.tryParse(v?.toString() ?? '') ?? fallback;
}

class UserProfile {
  const UserProfile({
    required this.id,
    required this.name,
    this.email,
    this.avatarUrl,
    this.authProvider = 'local',
    this.hasGoogleLinked = false,
    this.phone,
    required this.userType,
    this.status = 'active',
    this.preferredLanguage = 'en',
    this.preferredCurrency = 'USD',
    this.roles = const [],
    this.permissions = const [],
  });

  final int id;
  final String name;
  final String? email;
  final String? avatarUrl;
  final String authProvider;
  final bool hasGoogleLinked;
  final String? phone;
  final String userType;
  final String status;
  final String preferredLanguage;
  final String preferredCurrency;
  final List<String> roles;
  final List<String> permissions;

  bool get isStaff => userType == 'staff';

  bool hasPermission(String permission) =>
      isStaff && (roles.contains('super-admin') || permissions.contains(permission));

  factory UserProfile.fromJson(Map<String, dynamic> json) {
    List<String> listStr(dynamic v) =>
        v is List ? v.map((e) => e.toString()).toList() : const [];
    final rawAvatar = json['avatar_url']?.toString().trim();
    return UserProfile(
      id: _parseInt(json['id']),
      name: json['name']?.toString() ?? '',
      email: json['email']?.toString(),
      avatarUrl: (rawAvatar != null && rawAvatar.isNotEmpty) ? rawAvatar : null,
      authProvider: json['auth_provider']?.toString() ?? 'local',
      hasGoogleLinked: json['has_google_linked'] == true,
      phone: json['phone']?.toString(),
      userType: json['user_type']?.toString() ?? 'customer',
      status: json['status']?.toString() ?? 'active',
      preferredLanguage: json['preferred_language']?.toString() ?? 'en',
      preferredCurrency: json['preferred_currency']?.toString() ?? 'USD',
      roles: listStr(json['roles']),
      permissions: listStr(json['permissions']),
    );
  }
}

class AuthPayload {
  const AuthPayload({
    required this.user,
    required this.accessToken,
    this.isNewUser = false,
  });

  final UserProfile user;
  final String accessToken;
  final bool isNewUser;

  factory AuthPayload.fromJson(Map<String, dynamic> json) {
    return AuthPayload(
      user: UserProfile.fromJson(
        (json['user'] as Map<String, dynamic>?) ?? const {},
      ),
      accessToken: json['access_token']?.toString() ?? '',
      isNewUser: json['is_new_user'] == true,
    );
  }
}

class GoogleAuthConfig {
  const GoogleAuthConfig({
    required this.enabled,
    this.clientId,
    this.androidClientId,
    this.redirectEnabled = false,
    this.gmailOnly = false,
  });

  final bool enabled;
  final String? clientId;
  final String? androidClientId;
  final bool redirectEnabled;
  final bool gmailOnly;

  factory GoogleAuthConfig.fromJson(Map<String, dynamic> json) {
    String? optStr(String key) {
      final v = json[key]?.toString().trim();
      return (v != null && v.isNotEmpty) ? v : null;
    }

    return GoogleAuthConfig(
      enabled: json['enabled'] == true,
      clientId: optStr('client_id'),
      androidClientId: optStr('android_client_id'),
      redirectEnabled: json['redirect_enabled'] == true,
      gmailOnly: json['gmail_only'] == true,
    );
  }
}

class PendingAbaPaymentSummary {
  const PendingAbaPaymentSummary({
    required this.id,
    required this.orderId,
    this.orderNumber,
    this.customerName,
    required this.amount,
    required this.currency,
    required this.status,
    this.providerReference,
    this.createdAt,
  });

  final int id;
  final int orderId;
  final String? orderNumber;
  final String? customerName;
  final String amount;
  final String currency;
  final String status;
  final String? providerReference;
  final String? createdAt;

  factory PendingAbaPaymentSummary.fromJson(Map<String, dynamic> json) {
    return PendingAbaPaymentSummary(
      id: _parseInt(json['id']),
      orderId: _parseInt(json['order_id']),
      orderNumber: json['order_number']?.toString(),
      customerName: json['customer_name']?.toString(),
      amount: json['amount']?.toString() ?? '0.00',
      currency: json['currency']?.toString() ?? 'USD',
      status: json['status']?.toString() ?? 'pending',
      providerReference: json['provider_reference']?.toString(),
      createdAt: json['created_at']?.toString(),
    );
  }
}

class RecentPaidPaymentSummary {
  const RecentPaidPaymentSummary({
    required this.id,
    required this.orderId,
    this.orderNumber,
    this.customerName,
    required this.paymentMethod,
    required this.amount,
    required this.currency,
    this.providerReference,
    this.apv,
    this.paidAt,
  });

  final int id;
  final int orderId;
  final String? orderNumber;
  final String? customerName;
  final String paymentMethod;
  final String amount;
  final String currency;
  final String? providerReference;
  final String? apv;
  final String? paidAt;

  factory RecentPaidPaymentSummary.fromJson(Map<String, dynamic> json) {
    return RecentPaidPaymentSummary(
      id: _parseInt(json['id']),
      orderId: _parseInt(json['order_id']),
      orderNumber: json['order_number']?.toString(),
      customerName: json['customer_name']?.toString(),
      paymentMethod: json['payment_method']?.toString() ?? '',
      amount: json['amount']?.toString() ?? '0.00',
      currency: json['currency']?.toString() ?? 'USD',
      providerReference: json['provider_reference']?.toString(),
      apv: json['apv']?.toString(),
      paidAt: json['paid_at']?.toString(),
    );
  }
}

class AdminDashboardData {
  const AdminDashboardData({
    required this.totalRevenueUsd,
    required this.totalOrders,
    required this.pendingOrders,
    required this.pendingAbaPaymentsCount,
    required this.paidAbaOrdersCount,
    required this.totalCustomers,
    required this.activeProducts,
    required this.lowStockVariantsCount,
    this.pendingAbaPayments = const [],
    this.recentPaidPayments = const [],
  });

  final String totalRevenueUsd;
  final int totalOrders;
  final int pendingOrders;
  final int pendingAbaPaymentsCount;
  final int paidAbaOrdersCount;
  final int totalCustomers;
  final int activeProducts;
  final int lowStockVariantsCount;
  final List<PendingAbaPaymentSummary> pendingAbaPayments;
  final List<RecentPaidPaymentSummary> recentPaidPayments;

  factory AdminDashboardData.fromJson(Map<String, dynamic> json) {
    final summary = json['summary'] is Map<String, dynamic>
        ? json['summary'] as Map<String, dynamic>
        : const <String, dynamic>{};

    return AdminDashboardData(
      totalRevenueUsd: summary['total_revenue_usd']?.toString() ?? '0.00',
      totalOrders: _parseInt(summary['total_orders']),
      pendingOrders: _parseInt(summary['pending_orders']),
      pendingAbaPaymentsCount: _parseInt(summary['pending_aba_payments_count']),
      paidAbaOrdersCount: _parseInt(summary['paid_aba_orders_count']),
      totalCustomers: _parseInt(summary['total_customers']),
      activeProducts: _parseInt(summary['active_products']),
      lowStockVariantsCount: _parseInt(summary['low_stock_variants_count']),
      pendingAbaPayments: json['pending_aba_payments'] is List
          ? (json['pending_aba_payments'] as List)
              .whereType<Map<String, dynamic>>()
              .map(PendingAbaPaymentSummary.fromJson)
              .toList()
          : const [],
      recentPaidPayments: json['recent_paid_payments'] is List
          ? (json['recent_paid_payments'] as List)
              .whereType<Map<String, dynamic>>()
              .map(RecentPaidPaymentSummary.fromJson)
              .toList()
          : const [],
    );
  }
}

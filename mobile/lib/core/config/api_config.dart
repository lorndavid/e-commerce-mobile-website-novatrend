import 'package:flutter/foundation.dart';

class ApiConfig {
  ApiConfig._();

  static const String _definedBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: '',
  );

  static const String productionOrigin = 'https://apinovatrend.lorndavid.online';
  static const String androidEmulatorOrigin = 'http://10.0.2.2:8080';
  static const String adbReverseOrigin = 'http://127.0.0.1:8080';
  static const String webLocalhostOrigin = 'http://localhost:8080';

  /// Platform-aware default backend origin:
  /// - Uses `--dart-define=API_BASE_URL=...` when explicitly supplied.
  /// - In release builds (`kReleaseMode`), defaults directly to [productionOrigin]
  ///   so Android APKs connect over HTTPS with zero manual configuration.
  /// - On Flutter Web (Chrome/browsers), defaults to `http://localhost:8080`
  ///   for local development, or [productionOrigin] when served from a real domain.
  /// - On debug/profile Android / native targets, defaults to `http://10.0.2.2:8080`.
  static String get envBaseUrl {
    if (_definedBaseUrl.trim().isNotEmpty) {
      return _definedBaseUrl.trim();
    }
    if (kIsWeb) {
      final host = Uri.base.host.trim();
      if (host == '127.0.0.1') return adbReverseOrigin;
      if (host == 'localhost' || host.isEmpty) return webLocalhostOrigin;
      return productionOrigin;
    }
    if (kReleaseMode) {
      return productionOrigin;
    }
    return androidEmulatorOrigin;
  }

  /// Resolves a saved origin safely for the active runtime platform.
  /// - In release APKs, upgrades stale cleartext HTTP or emulator/localhost origins to HTTPS production.
  /// - On Web, replaces an unreachable `10.0.2.2` emulator origin automatically.
  static String resolveInitialOrigin(String? savedOrigin) {
    final raw = savedOrigin?.trim() ?? '';
    if (raw.isEmpty) return envBaseUrl;
    final normalized = normalizeOrigin(raw);
    final uri = Uri.tryParse(normalized);
    final host = uri?.host ?? '';
    if (kReleaseMode &&
        (uri?.scheme != 'https' ||
            host == '10.0.2.2' ||
            host == 'localhost' ||
            host == '127.0.0.1')) {
      return envBaseUrl;
    }
    if (kIsWeb && host == '10.0.2.2') {
      return envBaseUrl;
    }
    return normalized;
  }

  static String normalizeOrigin(String raw) {
    var trimmed = raw.trim();
    if (trimmed.isEmpty) return envBaseUrl;
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      trimmed = 'http://$trimmed';
    }
    trimmed = trimmed.replaceAll(RegExp(r'/+$'), '');
    if (trimmed.endsWith('/api/v1')) {
      trimmed = trimmed.substring(0, trimmed.length - '/api/v1'.length);
    }
    return trimmed;
  }

  static String apiBaseUrl(String origin) => '${normalizeOrigin(origin)}/api/v1';

  /// Rewrites localhost image URLs returned by the Docker backend so Android emulators
  /// and physical devices load uploaded product images through the active API origin.
  static String resolveRemoteUrl(String url, String activeOrigin) {
    final clean = url.trim();
    if (clean.isEmpty) return clean;
    final origin = normalizeOrigin(activeOrigin);

    if (clean.startsWith('/')) {
      return '$origin$clean';
    }

    final uri = Uri.tryParse(clean);
    if (uri != null &&
        (uri.host == 'localhost' || uri.host == '127.0.0.1')) {
      final activeUri = Uri.tryParse(origin);
      if (activeUri != null) {
        return uri
            .replace(
              scheme: activeUri.scheme,
              host: activeUri.host,
              port: activeUri.hasPort ? activeUri.port : uri.port,
            )
            .toString();
      }
    }
    return clean;
  }
}

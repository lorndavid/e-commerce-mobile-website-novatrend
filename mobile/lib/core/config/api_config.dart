import 'package:flutter/foundation.dart';

class ApiConfig {
  ApiConfig._();

  static const String _definedBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: '',
  );

  static const String androidEmulatorOrigin = 'http://10.0.2.2:8080';
  static const String adbReverseOrigin = 'http://127.0.0.1:8080';
  static const String webLocalhostOrigin = 'http://localhost:8080';

  /// Platform-aware default backend origin:
  /// - Uses `--dart-define=API_BASE_URL=...` when explicitly supplied.
  /// - On Flutter Web (Chrome/browsers), defaults to `http://localhost:8080`
  ///   (since `10.0.2.2` only exists inside the Android emulator).
  /// - On Android / native targets, defaults to `http://10.0.2.2:8080`.
  static String get envBaseUrl {
    if (_definedBaseUrl.trim().isNotEmpty) {
      return _definedBaseUrl.trim();
    }
    if (kIsWeb) {
      final host = Uri.base.host.trim();
      if (host == '127.0.0.1') return adbReverseOrigin;
      return webLocalhostOrigin;
    }
    return androidEmulatorOrigin;
  }

  /// Resolves a saved origin safely for the active runtime platform.
  /// Automatically replaces an unreachable `10.0.2.2` emulator origin on Web.
  static String resolveInitialOrigin(String? savedOrigin) {
    final raw = savedOrigin?.trim() ?? '';
    if (raw.isEmpty) return envBaseUrl;
    final normalized = normalizeOrigin(raw);
    if (kIsWeb && Uri.tryParse(normalized)?.host == '10.0.2.2') {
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

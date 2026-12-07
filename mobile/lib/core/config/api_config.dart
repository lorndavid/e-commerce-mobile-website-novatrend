class ApiConfig {
  ApiConfig._();

  /// Override at build/run time with:
  /// flutter run --dart-define=API_BASE_URL=http://192.168.1.10:8080
  static const String envBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:8080',
  );

  static const String androidEmulatorOrigin = 'http://10.0.2.2:8080';
  static const String adbReverseOrigin = 'http://127.0.0.1:8080';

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

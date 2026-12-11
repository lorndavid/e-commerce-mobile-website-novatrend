import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// Parsed reference fields carried on a `novatrend://payway-callback` redirect.
class PayWayCallbackPayload {
  const PayWayCallbackPayload({
    required this.rawUri,
    this.orderNumber,
    this.tranId,
  });

  final Uri rawUri;
  final String? orderNumber;
  final String? tranId;
}

/// Parsed one-time exchange ticket or error returned on `novatrend://auth-callback`.
class GoogleAuthCallbackPayload {
  const GoogleAuthCallbackPayload({
    required this.rawUri,
    this.code,
    this.error,
  });

  final Uri rawUri;
  final String? code;
  final String? error;
}

/// Shared native Android platform channel for public Downloads export,
/// `FileProvider` sharing, and cold/warm-start deep-link delivery.
class NovaPlatformChannel {
  NovaPlatformChannel._();

  static const MethodChannel channel =
      MethodChannel('com.novatrend.novatrend_mobile/platform');
}

/// Listens for cold-start and warm-start `novatrend://payway-callback` and
/// `novatrend://auth-callback` links emitted by `MainActivity`.
class NovaDeepLinkService {
  NovaDeepLinkService({
    Future<Uri?> Function()? getInitialUriOverride,
    Stream<Uri>? uriStreamOverride,
  })  : _getInitialUriOverride = getInitialUriOverride,
        _uriStreamOverride = uriStreamOverride;

  final Future<Uri?> Function()? _getInitialUriOverride;
  final Stream<Uri>? _uriStreamOverride;
  final StreamController<PayWayCallbackPayload> _payWayController =
      StreamController<PayWayCallbackPayload>.broadcast();
  final StreamController<GoogleAuthCallbackPayload> _googleAuthController =
      StreamController<GoogleAuthCallbackPayload>.broadcast();
  StreamSubscription<Uri>? _overrideSub;
  bool _started = false;
  bool _disposed = false;

  Stream<PayWayCallbackPayload> get payWayCallbacks => _payWayController.stream;
  Stream<GoogleAuthCallbackPayload> get googleAuthCallbacks =>
      _googleAuthController.stream;

  static PayWayCallbackPayload? parsePayWayCallback(Uri uri) {
    final scheme = uri.scheme.toLowerCase();
    final host = uri.host.toLowerCase();
    final path = uri.path.toLowerCase();
    final isPayWayCallback = scheme == 'novatrend' &&
        (host == 'payway-callback' || path.contains('payway-callback'));
    if (!isPayWayCallback) return null;

    String? pick(List<String> keys) {
      for (final k in keys) {
        final v = uri.queryParameters[k]?.trim();
        if (v != null && v.isNotEmpty) return v;
      }
      return null;
    }

    return PayWayCallbackPayload(
      rawUri: uri,
      orderNumber: pick(const ['order_number', 'order', 'orderNumber']),
      tranId: pick(const ['tran_id', 'tranId', 'transaction_id']),
    );
  }

  static GoogleAuthCallbackPayload? parseGoogleAuthCallback(Uri uri) {
    final scheme = uri.scheme.toLowerCase();
    final host = uri.host.toLowerCase();
    final path = uri.path.toLowerCase();
    final isAuthCallback = scheme == 'novatrend' &&
        (host == 'auth-callback' || path.contains('auth-callback'));
    if (!isAuthCallback) return null;

    final code = uri.queryParameters['google_code']?.trim();
    final error = uri.queryParameters['google_error']?.trim();
    if ((code == null || code.isEmpty) && (error == null || error.isEmpty)) {
      return null;
    }
    return GoogleAuthCallbackPayload(
      rawUri: uri,
      code: (code != null && code.isNotEmpty) ? code : null,
      error: (error != null && error.isNotEmpty) ? error : null,
    );
  }

  Future<void> start() async {
    if (_started || _disposed) return;
    _started = true;

    if (_uriStreamOverride != null) {
      _overrideSub = _uriStreamOverride.listen(_emitUri);
    } else if (!kIsWeb) {
      NovaPlatformChannel.channel.setMethodCallHandler((call) async {
        if (call.method == 'onDeepLink') {
          final raw = call.arguments as String?;
          final uri = raw != null ? Uri.tryParse(raw.trim()) : null;
          if (uri != null) _emitUri(uri);
        }
      });
    }

    Uri? initial;
    if (_getInitialUriOverride != null) {
      initial = await _getInitialUriOverride();
    } else if (!kIsWeb) {
      try {
        final raw = await NovaPlatformChannel.channel
            .invokeMethod<String>('getInitialLink');
        if (raw != null && raw.trim().isNotEmpty) {
          initial = Uri.tryParse(raw.trim());
        }
      } on MissingPluginException {
        initial = null;
      } on PlatformException {
        initial = null;
      }
    }

    if (initial != null) {
      _emitUri(initial);
    }
  }

  void _emitUri(Uri uri) {
    if (_disposed) return;
    final payway = parsePayWayCallback(uri);
    if (payway != null) {
      _payWayController.add(payway);
      return;
    }
    final googleAuth = parseGoogleAuthCallback(uri);
    if (googleAuth != null) {
      _googleAuthController.add(googleAuth);
    }
  }

  Future<void> dispose() async {
    if (_disposed) return;
    _disposed = true;
    await _overrideSub?.cancel();
    if (_uriStreamOverride == null && !kIsWeb) {
      NovaPlatformChannel.channel.setMethodCallHandler(null);
    }
    await _payWayController.close();
    await _googleAuthController.close();
  }
}

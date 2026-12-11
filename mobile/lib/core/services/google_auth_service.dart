import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../models/user_admin_models.dart';
import '../utils/web_callback_helper.dart';

enum GoogleSignInStatus {
  idToken,
  redirected,
  cancelled,
  notConfigured,
  needsRedirectConfig,
  failed,
}

class GoogleSignInOutcome {
  const GoogleSignInOutcome({
    required this.status,
    this.idToken,
    this.message,
  });

  final GoogleSignInStatus status;
  final String? idToken;
  final String? message;
}

/// Orchestrates real Google (Gmail) authentication across Android and Flutter Web:
/// - Native Android: attempts Google Sign-In SDK (`idToken` verified server-side
///   via RS256 JWKS), seamlessly falling back to the Laravel PKCE OAuth browser
///   redirect (`novatrend://auth-callback`) when `redirectEnabled` is true and
///   native Play Services / SHA-1 config is unavailable.
/// - Flutter Web: initializes Google Identity Services (`renderButton`) directly
///   using the public Web Client ID (emitting an `idToken` verified server-side
///   via RS256 JWKS — no `GOOGLE_CLIENT_SECRET` required), with optional fallback
///   to the Laravel PKCE OAuth redirect when `redirectEnabled` is true.
class NovaGoogleAuthService {
  static String? _initializedKey;
  static Future<bool>? _webInitFuture;

  static Stream<GoogleSignInAuthenticationEvent> get authenticationEvents =>
      GoogleSignIn.instance.authenticationEvents;

  /// Initializes the Google Identity Services SDK once on Flutter Web using
  /// only the public Web Client ID from `/api/v1/auth/google/config`.
  static Future<bool> initializeForWeb(GoogleAuthConfig config) {
    if (!kIsWeb) return Future<bool>.value(false);
    final webClientId = config.clientId?.trim() ?? '';
    if (webClientId.isEmpty) return Future<bool>.value(false);

    if (_webInitFuture != null) return _webInitFuture!;

    final future = () async {
      try {
        await GoogleSignIn.instance.initialize(
          clientId: webClientId,
          serverClientId: null,
        );
        _initializedKey = '|$webClientId';
        return true;
      } on StateError catch (e) {
        // google_sign_in_web forbids calling init() twice across widget rebuilds/hot reloads.
        if (e.message.contains('already been called')) {
          _initializedKey = '|$webClientId';
          return true;
        }
        _webInitFuture = null;
        return false;
      } catch (_) {
        _webInitFuture = null;
        return false;
      }
    }();

    _webInitFuture = future;
    return future;
  }

  static Future<void> _ensureInitialized(GoogleAuthConfig config) async {
    final key = '${config.androidClientId ?? ''}|${config.clientId ?? ''}';
    if (_initializedKey == key) return;
    await GoogleSignIn.instance.initialize(
      clientId: kIsWeb ? config.clientId : config.androidClientId,
      serverClientId: kIsWeb ? null : config.clientId,
    );
    _initializedKey = key;
  }

  static Future<GoogleSignInOutcome> startSignIn({
    required GoogleAuthConfig config,
    required Uri Function(String platform, String redirectUri) buildRedirectUri,
  }) async {
    if (!config.enabled) {
      return const GoogleSignInOutcome(status: GoogleSignInStatus.notConfigured);
    }

    if (kIsWeb) {
      if (!config.redirectEnabled) {
        return const GoogleSignInOutcome(
          status: GoogleSignInStatus.needsRedirectConfig,
        );
      }
      final origin = currentWebOrigin() ?? 'http://localhost:3003';
      final url = buildRedirectUri('mobile_web', origin);
      final launched = await launchUrl(url, webOnlyWindowName: '_self');
      return launched
          ? const GoogleSignInOutcome(status: GoogleSignInStatus.redirected)
          : const GoogleSignInOutcome(status: GoogleSignInStatus.failed);
    }

    // Native mobile: try official Google Sign-In bottom sheet first when web server clientId is present.
    if (config.clientId != null && config.clientId!.isNotEmpty) {
      try {
        await _ensureInitialized(config);
        if (GoogleSignIn.instance.supportsAuthenticate()) {
          final account = await GoogleSignIn.instance.authenticate(
            scopeHint: const ['email', 'profile'],
          );
          final token = account.authentication.idToken?.trim();
          if (token != null && token.isNotEmpty) {
            return GoogleSignInOutcome(
              status: GoogleSignInStatus.idToken,
              idToken: token,
            );
          }
        }
      } on GoogleSignInException catch (e) {
        if (e.code == GoogleSignInExceptionCode.canceled ||
            e.code == GoogleSignInExceptionCode.interrupted) {
          return const GoogleSignInOutcome(status: GoogleSignInStatus.cancelled);
        }
        if (!config.redirectEnabled) {
          return GoogleSignInOutcome(
            status: GoogleSignInStatus.failed,
            message: e.description,
          );
        }
      } on MissingPluginException {
        if (!config.redirectEnabled) {
          return const GoogleSignInOutcome(
            status: GoogleSignInStatus.needsRedirectConfig,
          );
        }
      } on PlatformException catch (e) {
        if (!config.redirectEnabled) {
          return GoogleSignInOutcome(
            status: GoogleSignInStatus.failed,
            message: e.message,
          );
        }
      }
    }

    if (config.redirectEnabled) {
      final url = buildRedirectUri('android', 'novatrend://auth-callback');
      final launched = await launchUrl(
        url,
        mode: LaunchMode.externalApplication,
      );
      return launched
          ? const GoogleSignInOutcome(status: GoogleSignInStatus.redirected)
          : const GoogleSignInOutcome(status: GoogleSignInStatus.failed);
    }

    return const GoogleSignInOutcome(
      status: GoogleSignInStatus.needsRedirectConfig,
    );
  }

  static Future<void> signOutSilently() async {
    if (_initializedKey == null) return;
    try {
      await GoogleSignIn.instance.signOut();
    } catch (_) {
      // Never block local logout on Google SDK sign-out errors.
    }
  }
}

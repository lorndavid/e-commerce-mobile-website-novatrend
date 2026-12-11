import 'web_callback_helper_stub.dart'
    if (dart.library.js_interop) 'web_callback_helper_web.dart';

/// Reads the current browser origin (e.g. `http://localhost:3003`) on Flutter Web,
/// or returns `null` on native platforms.
String? currentWebOrigin() => currentWebOriginImpl();

/// Returns and clears `?google_code=` / `?google_error=` from the browser URL
/// bar on Flutter Web so refreshing does not replay a single-use OAuth ticket.
({String? code, String? error}) consumeWebGoogleCallbackParams() =>
    consumeWebGoogleCallbackParamsImpl();

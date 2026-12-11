import 'package:web/web.dart' as web;

String? currentWebOriginImpl() {
  final origin = web.window.location.origin;
  return origin.isNotEmpty && origin != 'null' ? origin : null;
}

({String? code, String? error}) consumeWebGoogleCallbackParamsImpl() {
  final uri = Uri.tryParse(web.window.location.href);
  if (uri == null) return (code: null, error: null);
  final code = uri.queryParameters['google_code']?.trim();
  final error = uri.queryParameters['google_error']?.trim();
  if ((code == null || code.isEmpty) && (error == null || error.isEmpty)) {
    return (code: null, error: null);
  }
  final cleanedParams = Map<String, String>.from(uri.queryParameters)
    ..remove('google_code')
    ..remove('google_error');
  final cleaned = uri.replace(
    queryParameters: cleanedParams.isEmpty ? null : cleanedParams,
  );
  web.window.history.replaceState(null, '', cleaned.toString());
  return (
    code: (code != null && code.isNotEmpty) ? code : null,
    error: (error != null && error.isNotEmpty) ? error : null,
  );
}

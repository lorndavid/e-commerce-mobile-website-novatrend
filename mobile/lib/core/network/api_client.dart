import 'dart:async';
import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config/api_config.dart';

class ApiException implements Exception {
  ApiException(this.message, {this.statusCode, this.errors});

  final String message;
  final int? statusCode;
  final Map<String, List<String>>? errors;

  @override
  String toString() => message;
}

class ApiEnvelope {
  ApiEnvelope({
    required this.success,
    required this.message,
    required this.data,
    required this.meta,
  });

  final bool success;
  final String message;
  final dynamic data;
  final Map<String, dynamic> meta;
}

class NovaApiClient {
  NovaApiClient({
    http.Client? httpClient,
    required this.getOrigin,
    required this.getAccessToken,
    required this.getGuestCartToken,
    required this.onGuestCartTokenReceived,
    required this.onUnauthorized,
  }) : _http = httpClient ?? http.Client();

  final http.Client _http;
  final String Function() getOrigin;
  final String? Function() getAccessToken;
  final String? Function() getGuestCartToken;
  final Future<void> Function(String token) onGuestCartTokenReceived;
  final Future<void> Function() onUnauthorized;

  static const Duration _timeout = Duration(seconds: 20);

  Uri _buildUri(String path, [Map<String, dynamic>? query]) {
    final cleanPath = path.startsWith('/') ? path : '/$path';
    final base = Uri.parse('${ApiConfig.apiBaseUrl(getOrigin())}$cleanPath');
    if (query == null || query.isEmpty) return base;

    final filtered = <String, String>{};
    query.forEach((key, value) {
      if (value != null && value.toString().trim().isNotEmpty) {
        filtered[key] = value.toString();
      }
    });
    return filtered.isEmpty ? base : base.replace(queryParameters: filtered);
  }

  Map<String, String> _headers([Map<String, String>? extra]) {
    final headers = <String, String>{
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    };
    final token = getAccessToken();
    if (token != null && token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }
    final cartToken = getGuestCartToken();
    if (cartToken != null && cartToken.isNotEmpty) {
      headers['X-Cart-Token'] = cartToken;
    }
    if (extra != null) {
      headers.addAll(extra);
    }
    return headers;
  }

  Future<ApiEnvelope> get(String path, {Map<String, dynamic>? query}) async {
    try {
      final response = await _http
          .get(_buildUri(path, query), headers: _headers())
          .timeout(_timeout);
      return await _handleResponse(response);
    } on TimeoutException {
      throw ApiException('Request timed out. Check that the NovaTrend API server is reachable.');
    } catch (e) {
      if (e is ApiException) rethrow;
      throw ApiException('Unable to reach server (${ApiConfig.normalizeOrigin(getOrigin())}): $e');
    }
  }

  Future<ApiEnvelope> post(
    String path, {
    Map<String, dynamic>? body,
    Map<String, String>? headers,
  }) async {
    try {
      final response = await _http
          .post(
            _buildUri(path),
            headers: _headers(headers),
            body: body == null ? null : jsonEncode(body),
          )
          .timeout(_timeout);
      return await _handleResponse(response);
    } on TimeoutException {
      throw ApiException('Request timed out. Please retry shortly.');
    } catch (e) {
      if (e is ApiException) rethrow;
      throw ApiException('Network error contacting server: $e');
    }
  }

  Future<ApiEnvelope> patch(
    String path, {
    Map<String, dynamic>? body,
  }) async {
    try {
      final response = await _http
          .patch(
            _buildUri(path),
            headers: _headers(),
            body: body == null ? null : jsonEncode(body),
          )
          .timeout(_timeout);
      return await _handleResponse(response);
    } on TimeoutException {
      throw ApiException('Request timed out. Please retry shortly.');
    } catch (e) {
      if (e is ApiException) rethrow;
      throw ApiException('Network error contacting server: $e');
    }
  }

  Future<ApiEnvelope> delete(String path) async {
    try {
      final response = await _http
          .delete(_buildUri(path), headers: _headers())
          .timeout(_timeout);
      return await _handleResponse(response);
    } on TimeoutException {
      throw ApiException('Request timed out. Please retry shortly.');
    } catch (e) {
      if (e is ApiException) rethrow;
      throw ApiException('Network error contacting server: $e');
    }
  }

  Future<ApiEnvelope> _handleResponse(http.Response response) async {
    // Capture guest cart header automatically (matches frontend/src/services/api-client.ts)
    final headerCartToken =
        response.headers['x-cart-token'] ?? response.headers['X-Cart-Token'];
    if (headerCartToken != null && headerCartToken.isNotEmpty) {
      await onGuestCartTokenReceived(headerCartToken);
    }

    Map<String, dynamic> decoded = {};
    final bodyText = utf8.decode(response.bodyBytes, allowMalformed: true);
    if (bodyText.isNotEmpty) {
      try {
        final parsed = jsonDecode(bodyText);
        if (parsed is Map<String, dynamic>) {
          decoded = parsed;
        }
      } catch (_) {
        if (response.statusCode >= 400) {
          throw ApiException(
            'Server returned HTTP ${response.statusCode}.',
            statusCode: response.statusCode,
          );
        }
      }
    }

    final dataField = decoded['data'];
    if (dataField is Map<String, dynamic>) {
      final guestToken = dataField['guest_token'];
      if (guestToken is String && guestToken.isNotEmpty) {
        await onGuestCartTokenReceived(guestToken);
      }
    }

    if (response.statusCode == 401) {
      await onUnauthorized();
    }

    if (response.statusCode >= 400 || decoded['success'] == false) {
      final rawErrors = decoded['errors'];
      Map<String, List<String>>? parsedErrors;
      String? firstError;
      if (rawErrors is Map<String, dynamic>) {
        parsedErrors = {};
        for (final entry in rawErrors.entries) {
          final list = (entry.value is List)
              ? (entry.value as List).map((e) => e.toString()).toList()
              : [entry.value.toString()];
          parsedErrors[entry.key] = list;
          if (firstError == null && list.isNotEmpty) {
            firstError = list.first;
          }
        }
      }

      final message = firstError ??
          (decoded['message']?.toString().trim().isNotEmpty == true
              ? decoded['message'].toString()
              : 'Request failed (HTTP ${response.statusCode}).');

      throw ApiException(
        message,
        statusCode: response.statusCode,
        errors: parsedErrors,
      );
    }

    final metaField = decoded['meta'];
    return ApiEnvelope(
      success: decoded['success'] == true || response.statusCode < 300,
      message: decoded['message']?.toString() ?? '',
      data: dataField,
      meta: metaField is Map<String, dynamic> ? metaField : const {},
    );
  }
}

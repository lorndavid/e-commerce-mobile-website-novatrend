import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Abstraction for persisting sensitive session bearer tokens.
abstract class TokenStorage {
  Future<String?> readAccessToken();
  Future<void> writeAccessToken(String token);
  Future<void> deleteAccessToken();
}

/// Encrypted token storage backed by Android Keystore / Web Crypto via
/// `flutter_secure_storage` 11.x defaults.
class SecureTokenStorage implements TokenStorage {
  const SecureTokenStorage({FlutterSecureStorage? storage})
      : _storage = storage ?? const FlutterSecureStorage();

  static const _kAccessToken = 'nt_secure_access_token';
  final FlutterSecureStorage _storage;

  @override
  Future<String?> readAccessToken() async {
    try {
      return await _storage.read(key: _kAccessToken);
    } on MissingPluginException {
      return null;
    } on PlatformException {
      return null;
    }
  }

  @override
  Future<void> writeAccessToken(String token) async {
    try {
      await _storage.write(key: _kAccessToken, value: token);
    } on MissingPluginException {
      // No native channel registered (e.g. unit/widget test binding).
    } on PlatformException {
      // Preserve in-memory session if keystore is temporarily locked.
    }
  }

  @override
  Future<void> deleteAccessToken() async {
    try {
      await _storage.delete(key: _kAccessToken);
    } on MissingPluginException {
      // No native channel registered.
    } on PlatformException {
      // Ignore deletion errors when storage cannot be unlocked.
    }
  }
}

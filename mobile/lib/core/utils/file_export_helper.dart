import 'dart:typed_data';
import 'file_export_helper_stub.dart'
    if (dart.library.js_interop) 'file_export_helper_web.dart'
    if (dart.library.io) 'file_export_helper_io.dart';

/// Saves a generated file to the user's Downloads folder (MediaStore.Downloads
/// on Android 10+, browser download on Web) and returns a human-readable
/// destination label when available.
Future<String?> saveExportFile({
  required Uint8List bytes,
  required String fileName,
  required String mimeType,
}) {
  return saveExportFileImpl(
    bytes: bytes,
    fileName: fileName,
    mimeType: mimeType,
  );
}

/// Opens the native share sheet for a generated file on Android, returning
/// `true` if the chooser launched.
Future<bool> shareExportFile({
  required Uint8List bytes,
  required String fileName,
  required String mimeType,
  String? subject,
  String? text,
}) {
  return shareExportFileImpl(
    bytes: bytes,
    fileName: fileName,
    mimeType: mimeType,
    subject: subject,
    text: text,
  );
}

/// Opens the native Android text share sheet, returning `false` on platforms
/// without a native share sheet so callers can fall back to clipboard copy.
Future<bool> sharePlainText({
  required String text,
  String? subject,
}) {
  return sharePlainTextImpl(text: text, subject: subject);
}

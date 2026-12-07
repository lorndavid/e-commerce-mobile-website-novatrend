import 'dart:typed_data';
import 'file_export_helper_stub.dart'
    if (dart.library.io) 'file_export_helper_io.dart'
    if (dart.library.js_interop) 'file_export_helper_web.dart' as impl;

/// Saves/downloads binary or UTF-8 receipt files cleanly across Flutter Web & Android/iOS.
/// Returns a user-friendly confirmation label (e.g. file path or 'browser downloads'),
/// or null if only clipboard/manual screenshot fallback should be shown.
Future<String?> saveExportFile({
  required Uint8List bytes,
  required String fileName,
  required String mimeType,
}) {
  return impl.saveExportFileImpl(
    bytes: bytes,
    fileName: fileName,
    mimeType: mimeType,
  );
}

import 'dart:typed_data';

Future<String?> saveExportFileImpl({
  required Uint8List bytes,
  required String fileName,
  required String mimeType,
}) async =>
    null;

Future<bool> shareExportFileImpl({
  required Uint8List bytes,
  required String fileName,
  required String mimeType,
  String? subject,
  String? text,
}) async =>
    false;

Future<bool> sharePlainTextImpl({
  required String text,
  String? subject,
}) async =>
    false;

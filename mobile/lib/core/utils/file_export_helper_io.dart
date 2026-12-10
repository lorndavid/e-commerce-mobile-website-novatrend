import 'dart:io';
import 'package:flutter/services.dart';
import '../services/deep_link_service.dart';

Future<String?> saveExportFileImpl({
  required Uint8List bytes,
  required String fileName,
  required String mimeType,
}) async {
  final safeName = fileName.replaceAll(RegExp(r'[^a-zA-Z0-9._-]'), '_');
  if (Platform.isAndroid) {
    try {
      final saved = await NovaPlatformChannel.channel.invokeMethod<String>(
        'saveToDownloads',
        <String, Object>{
          'bytes': bytes,
          'fileName': safeName,
          'mimeType': mimeType,
        },
      );
      if (saved != null && saved.isNotEmpty) return saved;
    } on MissingPluginException {
      // Fallback for widget/unit test bindings.
    }
  }
  final file =
      File('${Directory.systemTemp.path}${Platform.pathSeparator}$safeName');
  await file.writeAsBytes(bytes, flush: true);
  return file.path;
}

Future<bool> shareExportFileImpl({
  required Uint8List bytes,
  required String fileName,
  required String mimeType,
  String? subject,
  String? text,
}) async {
  final safeName = fileName.replaceAll(RegExp(r'[^a-zA-Z0-9._-]'), '_');
  if (Platform.isAndroid) {
    try {
      final launched = await NovaPlatformChannel.channel.invokeMethod<bool>(
        'shareFile',
        <String, Object?>{
          'bytes': bytes,
          'fileName': safeName,
          'mimeType': mimeType,
          'subject': subject,
          'text': text,
        },
      );
      return launched == true;
    } on MissingPluginException {
      return false;
    }
  }
  return false;
}

Future<bool> sharePlainTextImpl({
  required String text,
  String? subject,
}) async {
  if (Platform.isAndroid) {
    try {
      final launched = await NovaPlatformChannel.channel.invokeMethod<bool>(
        'shareText',
        <String, Object?>{
          'text': text,
          'subject': subject,
        },
      );
      return launched == true;
    } on MissingPluginException {
      return false;
    }
  }
  return false;
}

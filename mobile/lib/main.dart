import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'app/nova_app.dart';
import 'core/theme/app_colors.dart';
import 'providers/app_state.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: Brightness.dark,
      statusBarBrightness: Brightness.light,
      systemNavigationBarColor: Colors.white,
      systemNavigationBarIconBrightness: Brightness.dark,
      systemNavigationBarDividerColor: NovaColors.border,
    ),
  );
  final appState = AppState();
  await appState.initialize();
  runApp(NovaTrendApp(appState: appState));
}

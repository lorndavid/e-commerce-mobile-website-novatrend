import 'package:flutter/material.dart';
import 'app/nova_app.dart';
import 'providers/app_state.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final appState = AppState();
  await appState.initialize();
  runApp(NovaTrendApp(appState: appState));
}

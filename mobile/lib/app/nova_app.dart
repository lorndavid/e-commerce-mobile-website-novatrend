import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:provider/provider.dart';
import '../core/l10n/nova_strings.dart';
import '../core/theme/app_theme.dart';
import '../providers/app_state.dart';
import '../screens/account/account_screen.dart';
import '../screens/cart/cart_screen.dart';
import '../screens/home/home_screen.dart';
import '../screens/orders/orders_screen.dart';
import '../screens/shop/shop_screen.dart';
import '../widgets/navigation/nova_bottom_navigation.dart';

class NovaTrendApp extends StatelessWidget {
  const NovaTrendApp({super.key, required this.appState});

  final AppState appState;

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider<AppState>.value(
      value: appState,
      child: Selector<AppState, String>(
        selector: (_, s) => s.language,
        builder: (_, lang, _) {
          final isKhmer = lang.toLowerCase() == 'km';
          return MaterialApp(
            title: 'NovaTrend Skin',
            debugShowCheckedModeBanner: false,
            locale: Locale(isKhmer ? 'km' : 'en'),
            supportedLocales: NovaStrings.supportedLocales,
            localizationsDelegates: const [
              NovaStrings.delegate,
              GlobalMaterialLocalizations.delegate,
              GlobalWidgetsLocalizations.delegate,
              GlobalCupertinoLocalizations.delegate,
            ],
            theme: NovaTheme.light(isKhmer: isKhmer),
            home: const NovaMainShell(),
          );
        },
      ),
    );
  }
}

class NovaMainShell extends StatelessWidget {
  const NovaMainShell({super.key});

  static const List<Widget> _pages = [
    HomeScreen(),
    ShopScreen(),
    CartScreen(),
    OrdersScreen(),
    AccountScreen(),
  ];

  @override
  Widget build(BuildContext context) {
    final selectedTab = context.select<AppState, int>((s) => s.selectedTab);
    final cartCount = context.select<AppState, int>((s) => s.cartCount);
    final isStaff = context.select<AppState, bool>((s) => s.isStaff);

    return Scaffold(
      body: IndexedStack(
        index: selectedTab,
        children: _pages,
      ),
      bottomNavigationBar: NovaBottomNavigation(
        selectedIndex: selectedTab,
        cartCount: cartCount,
        isStaff: isStaff,
        onSelected: context.read<AppState>().setSelectedTab,
      ),
    );
  }
}

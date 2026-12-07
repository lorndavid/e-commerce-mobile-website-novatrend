import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/theme/app_theme.dart';
import '../providers/app_state.dart';
import '../screens/account/account_screen.dart';
import '../screens/cart/cart_screen.dart';
import '../screens/home/home_screen.dart';
import '../screens/orders/orders_screen.dart';
import '../screens/shop/shop_screen.dart';

class NovaTrendApp extends StatelessWidget {
  const NovaTrendApp({super.key, required this.appState});

  final AppState appState;

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider<AppState>.value(
      value: appState,
      child: MaterialApp(
        title: 'NovaTrend Skin',
        debugShowCheckedModeBanner: false,
        theme: NovaTheme.light(),
        home: const NovaMainShell(),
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
    final state = context.watch<AppState>();

    return Scaffold(
      body: IndexedStack(
        index: state.selectedTab,
        children: _pages,
      ),
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(
          border: Border(top: BorderSide(color: NovaColors.border)),
        ),
        child: NavigationBar(
          selectedIndex: state.selectedTab,
          backgroundColor: Colors.white,
          indicatorColor: NovaColors.greenSoft,
          labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
          onDestinationSelected: state.setSelectedTab,
          destinations: [
            const NavigationDestination(
              icon: Icon(Icons.home_outlined),
              selectedIcon: Icon(Icons.home_rounded, color: NovaColors.greenPrimary),
              label: 'Home',
            ),
            const NavigationDestination(
              icon: Icon(Icons.storefront_outlined),
              selectedIcon: Icon(Icons.storefront_rounded, color: NovaColors.greenPrimary),
              label: 'Shop',
            ),
            NavigationDestination(
              icon: Badge(
                isLabelVisible: state.cartCount > 0,
                backgroundColor: NovaColors.greenPrimary,
                label: Text('${state.cartCount}'),
                child: const Icon(Icons.shopping_bag_outlined),
              ),
              selectedIcon: Badge(
                isLabelVisible: state.cartCount > 0,
                backgroundColor: NovaColors.greenPrimary,
                label: Text('${state.cartCount}'),
                child: const Icon(Icons.shopping_bag_rounded, color: NovaColors.greenPrimary),
              ),
              label: 'Bag',
            ),
            const NavigationDestination(
              icon: Icon(Icons.local_shipping_outlined),
              selectedIcon: Icon(Icons.local_shipping_rounded, color: NovaColors.greenPrimary),
              label: 'Orders',
            ),
            NavigationDestination(
              icon: Icon(
                state.isStaff ? Icons.admin_panel_settings_outlined : Icons.person_outline,
              ),
              selectedIcon: Icon(
                state.isStaff ? Icons.admin_panel_settings_rounded : Icons.person_rounded,
                color: NovaColors.greenPrimary,
              ),
              label: state.isStaff ? 'Admin' : 'Account',
            ),
          ],
        ),
      ),
    );
  }
}

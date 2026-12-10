import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/animations/app_motion.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/responsive/responsive_layout.dart';
import '../../core/theme/app_theme.dart';
import '../../providers/app_state.dart';
import '../admin/admin_hub_screen.dart';
import '../product/product_detail_screen.dart';
import 'account_auth_view.dart';
import 'account_preferences_section.dart';
import 'account_profile_sections.dart';
import 'saved_addresses_screen.dart';

class AccountScreen extends StatelessWidget {
  const AccountScreen({super.key});

  void _openAddressesScreen(BuildContext context) {
    NovaMotion.hapticSelection();
    Navigator.of(context).push(
      novaFadeSlideRoute(const SavedAddressesScreen()),
    );
  }

  void _openAdminHub(BuildContext context) {
    NovaMotion.hapticSelection();
    Navigator.of(context).push(
      novaFadeSlideRoute(const AdminHubScreen()),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final l10n = NovaStrings.of(context);
    final user = state.user;

    return Scaffold(
      backgroundColor: NovaColors.bgWarm,
      appBar: AppBar(
        backgroundColor: NovaColors.bgMain,
        title: Text(
          user?.isStaff == true ? l10n.navAdmin : l10n.navAccount,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1),
        ),
        actions: [
          IconButton(
            tooltip: l10n.serverConnectionLabel,
            icon: const Icon(Icons.dns_outlined, size: 21),
            onPressed: () => showApiServerSettingsDialog(context),
          ),
          const SizedBox(width: 6),
        ],
      ),
      body: LayoutBuilder(
        builder: (context, constraints) {
          final hPad = NovaBreakpoints.horizontalPadding(constraints.maxWidth);
          return ListView(
            padding: EdgeInsets.fromLTRB(hPad, 20, hPad, 40),
            children: [
              NovaMaxWidth(
                maxWidth: 680,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (user == null)
                      const AccountAuthView()
                    else ...[
                      AccountProfileCard(user: user),
                      if (user.isStaff) ...[
                        const SizedBox(height: 14),
                        AccountAdminConsoleTile(
                          onTap: () => _openAdminHub(context),
                        ),
                      ],
                      const SizedBox(height: 24),
                      AccountWishlistSection(
                        wishlist: state.wishlist,
                        onOpenProduct: (prod) => Navigator.of(context).push(
                          novaFadeSlideRoute(
                            ProductDetailScreen(
                              slug: prod.slug,
                              initialProduct: prod,
                              heroTag: 'acct-wish-${prod.id}',
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 20),
                      AccountShortcutsCard(
                        onOpenAddresses: () => _openAddressesScreen(context),
                        onOpenOrders: () {
                          NovaMotion.hapticSelection();
                          state.setSelectedTab(3);
                        },
                      ),
                    ],
                    const SizedBox(height: 20),
                    AccountPreferencesSection(
                      currency: state.currency,
                      language: state.language,
                      exchangeRate: state.exchangeRate,
                      apiOrigin: state.apiOrigin,
                      onCurrencyChanged: (isKhr) {
                        if ((state.currency == 'KHR') != isKhr) {
                          NovaMotion.hapticSelection();
                          state.toggleCurrency();
                        }
                      },
                      onLanguageChanged: (isKm) {
                        NovaMotion.hapticSelection();
                        state.setLanguage(isKm ? 'km' : 'en');
                      },
                      onOpenServerSettings: () =>
                          showApiServerSettingsDialog(context),
                    ),
                    if (user != null) ...[
                      const SizedBox(height: 20),
                      OutlinedButton.icon(
                        onPressed: () {
                          NovaMotion.hapticLight();
                          state.logout();
                        },
                        style: OutlinedButton.styleFrom(
                          foregroundColor: NovaColors.danger,
                          side: BorderSide(
                            color: NovaColors.danger.withValues(alpha: 0.32),
                          ),
                        ),
                        icon: const Icon(Icons.logout_rounded, size: 18),
                        label: Text(
                          l10n.signOut,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontFamily: l10n.isKhmer
                                ? NovaTypography.khmerFamily
                                : NovaTypography.sansFamily,
                            fontFamilyFallback: NovaTypography.khmerFallback,
                            letterSpacing: l10n.isKhmer ? 0 : 0.15,
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

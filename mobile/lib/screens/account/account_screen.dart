import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/animations/app_motion.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/responsive/responsive_layout.dart';
import '../../core/theme/app_theme.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';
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

  void _openAuthPage(BuildContext context, {bool register = false}) {
    NovaMotion.hapticLight();
    Navigator.of(context).push(
      novaFadeSlideRoute(
        AccountAuthScreen(initialRegisterMode: register),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final l10n = NovaStrings.of(context);
    final user = state.user;

    return Scaffold(
      backgroundColor: NovaColors.bgMain,
      appBar: AppBar(
        backgroundColor: NovaColors.bgMain,
        title: user == null
            ? const NovaBrandWordmark(compact: true)
            : Text(
                user.isStaff ? l10n.navAdmin : l10n.navAccount,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
        actions: user == null
            ? [
                IconButton(
                  tooltip: l10n.searchSkincare,
                  constraints:
                      const BoxConstraints(minWidth: 38, minHeight: 38),
                  icon: const Icon(Icons.search_rounded, size: 22),
                  onPressed: () {
                    NovaMotion.hapticSelection();
                    state.setSelectedTab(1);
                  },
                ),
                Stack(
                  clipBehavior: Clip.none,
                  children: [
                    IconButton(
                      tooltip: l10n.navBag,
                      constraints:
                          const BoxConstraints(minWidth: 38, minHeight: 38),
                      icon: const Icon(Icons.shopping_bag_outlined, size: 21),
                      onPressed: () {
                        NovaMotion.hapticSelection();
                        state.setSelectedTab(2);
                      },
                    ),
                    if (state.cartCount > 0)
                      Positioned(
                        right: 4,
                        top: 5,
                        child: Container(
                          constraints: const BoxConstraints(
                            minWidth: 15,
                            minHeight: 15,
                          ),
                          padding: const EdgeInsets.symmetric(horizontal: 3.5),
                          decoration: BoxDecoration(
                            color: NovaColors.greenPrimary,
                            borderRadius: BorderRadius.circular(99),
                          ),
                          alignment: Alignment.center,
                          child: Text(
                            state.cartCount > 9 ? '9+' : '${state.cartCount}',
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 9,
                              fontWeight: FontWeight.w700,
                              height: 1.0,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(width: 8),
              ]
            : null,
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1),
        ),
      ),
      body: LayoutBuilder(
        builder: (context, constraints) {
          final hPad = NovaBreakpoints.horizontalPadding(constraints.maxWidth);
          return ListView(
            padding: EdgeInsets.fromLTRB(hPad, 22, hPad, 40),
            children: [
              NovaMaxWidth(
                maxWidth: 680,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (user == null) ...[
                      _GuestMinimalistProfileHero(
                        onSignIn: () => _openAuthPage(context, register: false),
                        onCreateAccount: () =>
                            _openAuthPage(context, register: true),
                      ),
                      const SizedBox(height: 22),
                      const AccountCareGuideSection(flatHairline: true),
                      const SizedBox(height: 14),
                      AccountPreferencesSection(
                        language: state.language,
                        flatHairline: true,
                        onLanguageChanged: (isKm) {
                          NovaMotion.hapticSelection();
                          state.setLanguage(isKm ? 'km' : 'en');
                        },
                      ),
                    ] else ...[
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
                      const SizedBox(height: 20),
                      AccountPreferencesSection(
                        language: state.language,
                        onLanguageChanged: (isKm) {
                          NovaMotion.hapticSelection();
                          state.setLanguage(isKm ? 'km' : 'en');
                        },
                      ),
                      const SizedBox(height: 20),
                      const AccountCareGuideSection(),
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
                    const SizedBox(height: 18),
                    AccountDiagnosticsFooter(
                      apiOrigin: state.apiOrigin,
                      onTap: () => showApiServerSettingsDialog(context),
                    ),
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

class _GuestMinimalistProfileHero extends StatelessWidget {
  const _GuestMinimalistProfileHero({
    required this.onSignIn,
    required this.onCreateAccount,
  });

  final VoidCallback onSignIn;
  final VoidCallback onCreateAccount;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final isKhmer = l10n.isKhmer;

    return Padding(
      padding: const EdgeInsets.only(top: 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Center(
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 9,
                  height: 9,
                  decoration: const BoxDecoration(
                    color: NovaColors.greenPrimary,
                    borderRadius: BorderRadius.only(
                      topLeft: Radius.circular(6),
                      bottomRight: Radius.circular(6),
                      topRight: Radius.circular(2),
                      bottomLeft: Radius.circular(2),
                    ),
                  ),
                ),
                const SizedBox(width: 9),
                Text(
                  'NOVATREND',
                  style: NovaTypography.wordmark(
                    fontSize: 27,
                    color: NovaColors.inkPrimary,
                    letterSpacing: 3.0,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 24),
          SizedBox(
            height: 48,
            child: ElevatedButton(
              onPressed: onSignIn,
              style: ElevatedButton.styleFrom(
                backgroundColor: NovaColors.greenPrimary,
                foregroundColor: Colors.white,
                elevation: 0,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(NovaRadius.clinical),
                ),
              ),
              child: Text(
                l10n.signInTab,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontFamily: isKhmer
                      ? NovaTypography.khmerFamily
                      : NovaTypography.sansFamily,
                  fontFamilyFallback: NovaTypography.khmerFallback,
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                  letterSpacing: isKhmer ? 0 : 0.15,
                ),
              ),
            ),
          ),
          const SizedBox(height: 6),
          Center(
            child: TextButton(
              onPressed: onCreateAccount,
              style: TextButton.styleFrom(
                foregroundColor: NovaColors.greenSecondary,
                minimumSize: const Size(0, 36),
                padding: const EdgeInsets.symmetric(horizontal: 12),
              ),
              child: Text(
                l10n.registerTab,
                style: TextStyle(
                  fontFamily: isKhmer
                      ? NovaTypography.khmerFamily
                      : NovaTypography.sansFamily,
                  fontFamilyFallback: NovaTypography.khmerFallback,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

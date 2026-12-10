import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../../core/animations/app_motion.dart';
import '../../core/config/api_config.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/responsive/responsive_layout.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';
import '../admin/admin_hub_screen.dart';
import '../product/product_detail_screen.dart';

class AccountScreen extends StatefulWidget {
  const AccountScreen({super.key});

  @override
  State<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends State<AccountScreen> {
  final _formKey = GlobalKey<FormState>();
  final _loginCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  final _regNameCtrl = TextEditingController();
  final _regEmailCtrl = TextEditingController();
  final _regPhoneCtrl = TextEditingController();
  final _regPassCtrl = TextEditingController();

  bool _registerMode = false;
  bool _obscureLoginPass = true;
  bool _obscureRegPass = true;
  bool _authBusy = false;
  String? _authError;

  @override
  void dispose() {
    _loginCtrl.dispose();
    _passCtrl.dispose();
    _regNameCtrl.dispose();
    _regEmailCtrl.dispose();
    _regPhoneCtrl.dispose();
    _regPassCtrl.dispose();
    super.dispose();
  }

  Future<void> _submitAuth() async {
    if (_authBusy) return;
    if (_formKey.currentState != null && !_formKey.currentState!.validate()) {
      return;
    }

    NovaMotion.hapticLight();
    setState(() {
      _authBusy = true;
      _authError = null;
    });

    final state = context.read<AppState>();
    try {
      if (_registerMode) {
        await state.register(
          name: _regNameCtrl.text.trim(),
          email: _regEmailCtrl.text.trim(),
          phone: _regPhoneCtrl.text.trim(),
          password: _regPassCtrl.text,
        );
      } else {
        await state.login(_loginCtrl.text.trim(), _passCtrl.text);
      }
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Welcome, ${state.user?.name ?? 'Guest'}!'),
          backgroundColor: NovaColors.greenPrimary,
        ),
      );
    } catch (e) {
      if (mounted) setState(() => _authError = cleanCatalogLabel(e.toString()));
    } finally {
      if (mounted) setState(() => _authBusy = false);
    }
  }

  void _openServerSettingsDialog() {
    final state = context.read<AppState>();
    final urlCtrl = TextEditingController(text: state.apiOrigin);
    String? testResult;
    bool testing = false;

    showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('API Server Connection'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Connect this app to the shared NovaTrend Laravel REST API used by the website and Admin Dashboard.',
                  style: NovaTypography.bodySmall(
                    color: NovaColors.inkSecondary,
                  ),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: urlCtrl,
                  style: NovaTypography.mono(fontSize: 12.5),
                  decoration: const InputDecoration(
                    labelText: 'Backend Origin URL',
                    hintText: 'http://10.0.2.2:8080',
                  ),
                ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    ActionChip(
                      label: const Text('Web Localhost (localhost:8080)'),
                      onPressed: () =>
                          urlCtrl.text = ApiConfig.webLocalhostOrigin,
                    ),
                    ActionChip(
                      label: const Text('Emulator (10.0.2.2)'),
                      onPressed: () =>
                          urlCtrl.text = ApiConfig.androidEmulatorOrigin,
                    ),
                    ActionChip(
                      label: const Text('ADB Reverse (127.0.0.1)'),
                      onPressed: () =>
                          urlCtrl.text = ApiConfig.adbReverseOrigin,
                    ),
                  ],
                ),
                if (testResult != null) ...[
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: testResult!.startsWith('OK')
                          ? NovaColors.successSoft
                          : NovaColors.dangerSoft,
                      borderRadius: BorderRadius.circular(NovaRadius.sm),
                    ),
                    child: Text(
                      testResult!,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: testResult!.startsWith('OK')
                            ? NovaColors.success
                            : NovaColors.danger,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                minimumSize: const Size(0, 40),
                padding: const EdgeInsets.symmetric(horizontal: 16),
              ),
              onPressed: testing
                  ? null
                  : () async {
                      setDialogState(() {
                        testing = true;
                        testResult = null;
                      });
                      await state.updateApiOrigin(urlCtrl.text);
                      try {
                        final health = await state.repository.checkHealth();
                        setDialogState(() {
                          testResult =
                              'OK: Connected to ${health['service'] ?? 'NovaTrend API'} (${health['version'] ?? 'v1'})';
                        });
                      } catch (e) {
                        setDialogState(
                          () => testResult = 'Error: ${cleanCatalogLabel(e.toString())}',
                        );
                      } finally {
                        setDialogState(() => testing = false);
                      }
                    },
              child: Text(testing ? 'Testing...' : 'Save & Test'),
            ),
          ],
        ),
      ),
    );
  }

  void _openAddressesScreen() {
    NovaMotion.hapticSelection();
    Navigator.of(context).push(
      novaFadeSlideRoute(const _SavedAddressesScreen()),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final l10n = NovaStrings.of(context);
    final user = state.user;
    final fxFormatted =
        NumberFormat('#,##0', 'en_US').format(state.exchangeRate.round());
    final textScale = MediaQuery.textScalerOf(context).scale(14) / 14.0;
    final wishlistHeight = (160 / 0.88) + (128.0 * textScale.clamp(1.0, 1.35));

    return Scaffold(
      backgroundColor: NovaColors.bgWarm,
      appBar: AppBar(
        backgroundColor: NovaColors.bgMain,
        title: Text(user?.isStaff == true ? l10n.navAdmin : l10n.navAccount),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1),
        ),
        actions: [
          IconButton(
            tooltip: 'API Server Settings',
            icon: const Icon(Icons.dns_outlined, size: 21),
            onPressed: _openServerSettingsDialog,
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
                      _buildAuthCard(l10n)
                    else ...[
                      // Refined Deep Botanical Profile Card
                      Container(
                        padding: const EdgeInsets.all(22),
                        decoration: BoxDecoration(
                          color: NovaColors.greenDark,
                          borderRadius: BorderRadius.circular(NovaRadius.large),
                        ),
                        child: Row(
                          children: [
                            Container(
                              width: 56,
                              height: 56,
                              decoration: BoxDecoration(
                                color: Colors.white.withValues(alpha: 0.14),
                                shape: BoxShape.circle,
                                border: Border.all(
                                  color: Colors.white.withValues(alpha: 0.28),
                                ),
                              ),
                              alignment: Alignment.center,
                              child: Text(
                                user.name.isNotEmpty
                                    ? user.name[0].toUpperCase()
                                    : 'N',
                                style: NovaTypography.headingLarge(
                                  color: Colors.white,
                                ),
                              ),
                            ),
                            const SizedBox(width: 16),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Flexible(
                                        child: Text(
                                          user.name,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: NovaTypography.headingSmall(
                                            color: Colors.white,
                                          ).copyWith(fontSize: 18.5),
                                        ),
                                      ),
                                      if (user.isStaff) ...[
                                        const SizedBox(width: 8),
                                        Container(
                                          padding: const EdgeInsets.symmetric(
                                            horizontal: 8,
                                            vertical: 2.5,
                                          ),
                                          decoration: BoxDecoration(
                                            color: NovaColors.abaCyan,
                                            borderRadius: BorderRadius.circular(
                                              NovaRadius.pill,
                                            ),
                                          ),
                                          child: const Text(
                                            'STAFF',
                                            style: TextStyle(
                                              fontSize: 9.5,
                                              fontWeight: FontWeight.w800,
                                              letterSpacing: 0.4,
                                              color: NovaColors.abaNavy,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ],
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    [
                                      if (user.email != null &&
                                          user.email!.isNotEmpty)
                                        user.email!,
                                      if (user.phone != null &&
                                          user.phone!.isNotEmpty)
                                        user.phone!,
                                    ].join(' · '),
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      color:
                                          Colors.white.withValues(alpha: 0.78),
                                      fontSize: 12.5,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),

                      // Staff Admin Console Entry Point (preserved role check)
                      if (user.isStaff) ...[
                        const SizedBox(height: 14),
                        Material(
                          color: NovaColors.abaSoft,
                          shape: RoundedRectangleBorder(
                            borderRadius:
                                BorderRadius.circular(NovaRadius.card),
                            side: const BorderSide(color: NovaColors.abaBorder),
                          ),
                          clipBehavior: Clip.antiAlias,
                          child: InkWell(
                            onTap: () {
                              NovaMotion.hapticSelection();
                              Navigator.of(context).push(
                                novaFadeSlideRoute(const AdminHubScreen()),
                              );
                            },
                            child: Padding(
                              padding: const EdgeInsets.all(16),
                              child: Row(
                                children: [
                                  Container(
                                    width: 42,
                                    height: 42,
                                    decoration: BoxDecoration(
                                      color: Colors.white,
                                      borderRadius: BorderRadius.circular(11),
                                      border: Border.all(
                                        color: NovaColors.abaBorder,
                                      ),
                                    ),
                                    child: const Icon(
                                      Icons.admin_panel_settings_rounded,
                                      color: NovaColors.abaBlue,
                                      size: 22,
                                    ),
                                  ),
                                  const SizedBox(width: 14),
                                  const Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          'Admin Console Hub',
                                          style: TextStyle(
                                            fontWeight: FontWeight.w700,
                                            fontSize: 14.5,
                                            color: NovaColors.abaNavy,
                                          ),
                                        ),
                                        SizedBox(height: 2),
                                        Text(
                                          'Live KPIs, ABA PayWay sync, orders & catalog',
                                          style: TextStyle(
                                            fontSize: 12,
                                            color: NovaColors.inkSecondary,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  const Icon(
                                    Icons.chevron_right_rounded,
                                    color: NovaColors.abaBlue,
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ],

                      // Saved Wishlist Section
                      const SizedBox(height: 24),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'Saved wishlist',
                            style: NovaTypography.headingSmall(),
                          ),
                          if (state.wishlist.isNotEmpty)
                            Text(
                              '${state.wishlist.length} saved',
                              style: NovaTypography.caption(
                                color: NovaColors.inkSecondary,
                              ).copyWith(fontFeatures: NovaTypography.tabular),
                            ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      if (state.wishlist.isEmpty)
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 16,
                            vertical: 18,
                          ),
                          decoration: BoxDecoration(
                            color: NovaColors.bgMain,
                            borderRadius:
                                BorderRadius.circular(NovaRadius.card),
                            border: Border.all(color: NovaColors.border),
                          ),
                          child: Row(
                            children: [
                              Container(
                                width: 40,
                                height: 40,
                                decoration: const BoxDecoration(
                                  color: NovaColors.greenSoft,
                                  shape: BoxShape.circle,
                                ),
                                child: const Icon(
                                  Icons.favorite_border_rounded,
                                  size: 19,
                                  color: NovaColors.greenPrimary,
                                ),
                              ),
                              const SizedBox(width: 12),
                              const Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Your wishlist is empty',
                                      style: TextStyle(
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w600,
                                        color: NovaColors.inkPrimary,
                                      ),
                                    ),
                                    SizedBox(height: 2),
                                    Text(
                                      'Tap the heart icon on any formula to save it for later.',
                                      style: TextStyle(
                                        fontSize: 12,
                                        color: NovaColors.inkSecondary,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        )
                      else
                        SizedBox(
                          height: wishlistHeight,
                          child: ListView.separated(
                            scrollDirection: Axis.horizontal,
                            itemCount: state.wishlist.length,
                            separatorBuilder: (_, _) =>
                                const SizedBox(width: 12),
                            itemBuilder: (_, i) {
                              final prod = state.wishlist[i].product;
                              if (prod == null) return const SizedBox.shrink();
                              return NovaProductCard(
                                width: 160,
                                product: prod,
                                heroPrefix: 'acct-wish',
                                onTap: () => Navigator.of(context).push(
                                  novaFadeSlideRoute(
                                    ProductDetailScreen(
                                      slug: prod.slug,
                                      initialProduct: prod,
                                      heroTag: 'acct-wish-${prod.id}',
                                    ),
                                  ),
                                ),
                              );
                            },
                          ),
                        ),

                      const SizedBox(height: 20),
                      _AccountMenuCard(
                        children: [
                          ListTile(
                            leading: const _MenuIconBox(
                              Icons.location_on_outlined,
                            ),
                            title: const Text(
                              'Saved Delivery Addresses',
                              style: TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            subtitle: const Text(
                              'Manage addresses for faster checkout',
                              style: TextStyle(
                                fontSize: 12,
                                color: NovaColors.inkSecondary,
                              ),
                            ),
                            trailing: const Icon(
                              Icons.chevron_right_rounded,
                              color: NovaColors.inkMuted,
                            ),
                            onTap: _openAddressesScreen,
                          ),
                          const Divider(height: 1),
                          ListTile(
                            leading: const _MenuIconBox(
                              Icons.receipt_long_outlined,
                            ),
                            title: const Text(
                              'My Order History',
                              style: TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            subtitle: const Text(
                              'Track deliveries & view ABA receipts',
                              style: TextStyle(
                                fontSize: 12,
                                color: NovaColors.inkSecondary,
                              ),
                            ),
                            trailing: const Icon(
                              Icons.chevron_right_rounded,
                              color: NovaColors.inkMuted,
                            ),
                            onTap: () {
                              NovaMotion.hapticSelection();
                              state.setSelectedTab(3);
                            },
                          ),
                        ],
                      ),
                    ],

                    const SizedBox(height: 20),
                    Padding(
                      padding: const EdgeInsets.only(left: 2, bottom: 10),
                      child: Text(
                        'Preferences',
                        style: NovaTypography.bodySmall(
                          color: NovaColors.inkSecondary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    _AccountMenuCard(
                      children: [
                        ListTile(
                          leading:
                              const _MenuIconBox(Icons.currency_exchange_rounded),
                          title: Text(
                            l10n.currencyLabel,
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          subtitle: Text(
                            '${state.currency} · 1 USD = $fxFormatted ៛',
                            style: const TextStyle(
                              fontSize: 12,
                              color: NovaColors.inkSecondary,
                              fontFeatures: NovaTypography.tabular,
                            ),
                          ),
                          trailing: _InlineSegmentToggle(
                            leftLabel: 'USD',
                            rightLabel: 'KHR',
                            rightSelected: state.currency == 'KHR',
                            onChanged: (isKhr) {
                              if ((state.currency == 'KHR') != isKhr) {
                                NovaMotion.hapticSelection();
                                state.toggleCurrency();
                              }
                            },
                          ),
                        ),
                        const Divider(height: 1),
                        ListTile(
                          leading: const _MenuIconBox(Icons.translate_rounded),
                          title: Text(
                            l10n.languageLabel,
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          subtitle: Text(
                            state.language == 'km' ? 'ភាសាខ្មែរ (Khmer)' : 'English',
                            style: const TextStyle(
                              fontSize: 12,
                              color: NovaColors.inkSecondary,
                            ),
                          ),
                          trailing: _InlineSegmentToggle(
                            leftLabel: 'EN',
                            rightLabel: 'ខ្មែរ',
                            rightSelected: state.language == 'km',
                            onChanged: (isKm) {
                              NovaMotion.hapticSelection();
                              state.setLanguage(isKm ? 'km' : 'en');
                            },
                          ),
                        ),
                        const Divider(height: 1),
                        ListTile(
                          leading: const _MenuIconBox(Icons.cloud_done_outlined),
                          title: const Text(
                            'API Server',
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          subtitle: Text(
                            ApiConfig.apiBaseUrl(state.apiOrigin),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: NovaTypography.mono(
                              fontSize: 11,
                              fontWeight: FontWeight.w500,
                              color: NovaColors.inkSecondary,
                            ),
                          ),
                          trailing: const Icon(
                            Icons.edit_outlined,
                            size: 18,
                            color: NovaColors.inkMuted,
                          ),
                          onTap: _openServerSettingsDialog,
                        ),
                      ],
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
                        label: Text(l10n.signOut),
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

  Widget _buildAuthCard(NovaStrings l10n) {
    return Container(
      padding: const EdgeInsets.all(22),
      decoration: BoxDecoration(
        color: NovaColors.bgMain,
        borderRadius: BorderRadius.circular(NovaRadius.large),
        border: Border.all(color: NovaColors.border),
      ),
      child: Form(
        key: _formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const NovaBrandWordmark(compact: true),
            const SizedBox(height: 16),
            Text(
              _registerMode ? l10n.createAccountTitle : l10n.signInTitle,
              style: NovaTypography.headingLarge(isKhmer: l10n.isKhmer)
                  .copyWith(fontSize: 22),
            ),
            const SizedBox(height: 6),
            Text(
              _registerMode
                  ? 'Sync your shopping bag, wishlist, saved addresses, and verified receipts across web and mobile.'
                  : 'Access your orders, saved favorites, delivery addresses, or staff workspace.',
              style: NovaTypography.bodySmall(
                color: NovaColors.inkSecondary,
                isKhmer: l10n.isKhmer,
              ).copyWith(fontSize: 13),
            ),
            const SizedBox(height: 18),

            // Refined segmented mode switch
            Container(
              padding: const EdgeInsets.all(3),
              decoration: BoxDecoration(
                color: NovaColors.bgSoft,
                borderRadius: BorderRadius.circular(NovaRadius.pill),
                border: Border.all(color: NovaColors.border),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: _ModeTab(
                      label: 'Sign In',
                      active: !_registerMode,
                      onTap: () => setState(() {
                        _registerMode = false;
                        _authError = null;
                      }),
                    ),
                  ),
                  Expanded(
                    child: _ModeTab(
                      label: 'Create Account',
                      active: _registerMode,
                      onTap: () => setState(() {
                        _registerMode = true;
                        _authError = null;
                      }),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 18),

            if (_authError != null) ...[
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: NovaColors.dangerSoft,
                  borderRadius: BorderRadius.circular(NovaRadius.input),
                  border: Border.all(
                    color: NovaColors.danger.withValues(alpha: 0.25),
                  ),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Icon(
                      Icons.error_outline_rounded,
                      size: 16,
                      color: NovaColors.danger,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _authError!,
                        style: const TextStyle(
                          fontSize: 12.5,
                          color: NovaColors.danger,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
            ],

            if (_registerMode) ...[
              TextFormField(
                controller: _regNameCtrl,
                textInputAction: TextInputAction.next,
                decoration: const InputDecoration(labelText: 'Full Name'),
                validator: (v) => (v == null || v.trim().length < 2)
                    ? 'Please enter your name'
                    : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _regEmailCtrl,
                keyboardType: TextInputType.emailAddress,
                textInputAction: TextInputAction.next,
                decoration: const InputDecoration(labelText: 'Email Address'),
                validator: (v) {
                  final val = v?.trim() ?? '';
                  if (val.isEmpty || !val.contains('@')) {
                    return 'Enter a valid email address';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _regPhoneCtrl,
                keyboardType: TextInputType.phone,
                textInputAction: TextInputAction.next,
                decoration: const InputDecoration(
                  labelText: 'Phone Number (Optional)',
                  hintText: '+855 12 888 999',
                ),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _regPassCtrl,
                obscureText: _obscureRegPass,
                textInputAction: TextInputAction.done,
                decoration: InputDecoration(
                  labelText: 'Password (min 8 chars)',
                  suffixIcon: IconButton(
                    tooltip:
                        _obscureRegPass ? 'Show password' : 'Hide password',
                    icon: Icon(
                      _obscureRegPass
                          ? Icons.visibility_outlined
                          : Icons.visibility_off_outlined,
                      size: 19,
                      color: NovaColors.inkMuted,
                    ),
                    onPressed: () =>
                        setState(() => _obscureRegPass = !_obscureRegPass),
                  ),
                ),
                validator: (v) => (v == null || v.length < 8)
                    ? 'Password must be at least 8 characters'
                    : null,
                onFieldSubmitted: (_) => _submitAuth(),
              ),
            ] else ...[
              TextFormField(
                controller: _loginCtrl,
                keyboardType: TextInputType.emailAddress,
                textInputAction: TextInputAction.next,
                decoration: const InputDecoration(
                  labelText: 'Email or Phone',
                  hintText: 'customer@example.com',
                ),
                validator: (v) => (v == null || v.trim().isEmpty)
                    ? 'Enter your email or phone'
                    : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _passCtrl,
                obscureText: _obscureLoginPass,
                textInputAction: TextInputAction.done,
                decoration: InputDecoration(
                  labelText: 'Password',
                  suffixIcon: IconButton(
                    tooltip:
                        _obscureLoginPass ? 'Show password' : 'Hide password',
                    icon: Icon(
                      _obscureLoginPass
                          ? Icons.visibility_outlined
                          : Icons.visibility_off_outlined,
                      size: 19,
                      color: NovaColors.inkMuted,
                    ),
                    onPressed: () =>
                        setState(() => _obscureLoginPass = !_obscureLoginPass),
                  ),
                ),
                validator: (v) => (v == null || v.isEmpty)
                    ? 'Enter your password'
                    : null,
                onFieldSubmitted: (_) => _submitAuth(),
              ),
            ],
            const SizedBox(height: 20),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: _authBusy ? null : _submitAuth,
                child: _authBusy
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : Text(_registerMode ? 'CREATE ACCOUNT' : 'SIGN IN'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ModeTab extends StatelessWidget {
  const _ModeTab({
    required this.label,
    required this.active,
    required this.onTap,
  });

  final String label;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: () {
        if (!active) NovaMotion.hapticSelection();
        onTap();
      },
      child: AnimatedContainer(
        duration: NovaMotion.duration(context, NovaMotion.fast),
        padding: const EdgeInsets.symmetric(vertical: 9),
        decoration: BoxDecoration(
          color: active ? NovaColors.bgMain : Colors.transparent,
          borderRadius: BorderRadius.circular(NovaRadius.pill),
          border: active ? Border.all(color: NovaColors.border) : null,
        ),
        alignment: Alignment.center,
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12.5,
            fontWeight: active ? FontWeight.w600 : FontWeight.w500,
            color: active ? NovaColors.inkPrimary : NovaColors.inkSecondary,
          ),
        ),
      ),
    );
  }
}

class _MenuIconBox extends StatelessWidget {
  const _MenuIconBox(this.icon);

  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 38,
      height: 38,
      decoration: BoxDecoration(
        color: NovaColors.greenSoft,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Icon(icon, size: 19, color: NovaColors.greenPrimary),
    );
  }
}

class _InlineSegmentToggle extends StatelessWidget {
  const _InlineSegmentToggle({
    required this.leftLabel,
    required this.rightLabel,
    required this.rightSelected,
    required this.onChanged,
  });

  final String leftLabel;
  final String rightLabel;
  final bool rightSelected;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(2.5),
      decoration: BoxDecoration(
        color: NovaColors.bgSoft,
        borderRadius: BorderRadius.circular(NovaRadius.pill),
        border: Border.all(color: NovaColors.border),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          _SegOption(
            label: leftLabel,
            active: !rightSelected,
            onTap: () => onChanged(false),
          ),
          _SegOption(
            label: rightLabel,
            active: rightSelected,
            onTap: () => onChanged(true),
          ),
        ],
      ),
    );
  }
}

class _SegOption extends StatelessWidget {
  const _SegOption({
    required this.label,
    required this.active,
    required this.onTap,
  });

  final String label;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: NovaMotion.duration(context, NovaMotion.fast),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: active ? NovaColors.greenPrimary : Colors.transparent,
          borderRadius: BorderRadius.circular(NovaRadius.pill),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 11,
            fontWeight: FontWeight.w600,
            color: active ? Colors.white : NovaColors.inkSecondary,
          ),
        ),
      ),
    );
  }
}

class _AccountMenuCard extends StatelessWidget {
  const _AccountMenuCard({required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: NovaColors.bgMain,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(NovaRadius.card),
        side: const BorderSide(color: NovaColors.border),
      ),
      child: Column(children: children),
    );
  }
}

class _SavedAddressesScreen extends StatefulWidget {
  const _SavedAddressesScreen();

  @override
  State<_SavedAddressesScreen> createState() => _SavedAddressesScreenState();
}

class _SavedAddressesScreenState extends State<_SavedAddressesScreen> {
  List<CustomerAddress> _addresses = const [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final list = await context.read<AppState>().repository.getAddresses();
      if (mounted) setState(() => _addresses = list);
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _openAddDialog() {
    final user = context.read<AppState>().user;
    final labelCtrl = TextEditingController(text: 'Home');
    final nameCtrl = TextEditingController(text: user?.name ?? '');
    final phoneCtrl = TextEditingController(text: user?.phone ?? '');
    final cityCtrl = TextEditingController(text: 'Phnom Penh');
    final lineCtrl = TextEditingController();

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.of(ctx).viewInsets.bottom),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              NovaSheetHeader(
                title: 'Add delivery address',
                onClose: () => Navigator.of(ctx).pop(),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
                child: Column(
                  children: [
                    TextField(
                      controller: labelCtrl,
                      decoration: const InputDecoration(
                        labelText: 'Label (Home / Office)',
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: nameCtrl,
                      decoration:
                          const InputDecoration(labelText: 'Recipient Name'),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: phoneCtrl,
                      keyboardType: TextInputType.phone,
                      decoration:
                          const InputDecoration(labelText: 'Phone Number'),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: cityCtrl,
                      decoration:
                          const InputDecoration(labelText: 'City / Province'),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: lineCtrl,
                      decoration: const InputDecoration(
                        labelText: 'Street & House Address',
                      ),
                    ),
                    const SizedBox(height: 18),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        onPressed: () async {
                          try {
                            await context
                                .read<AppState>()
                                .repository
                                .createAddress({
                              'label': labelCtrl.text.trim(),
                              'recipient_name': nameCtrl.text.trim(),
                              'recipient_phone': phoneCtrl.text.trim(),
                              'address_line_1': lineCtrl.text.trim(),
                              'city_province': cityCtrl.text.trim(),
                              'country': 'Cambodia',
                              'is_default': _addresses.isEmpty,
                            });
                            if (!ctx.mounted) return;
                            Navigator.pop(ctx);
                            _load();
                          } catch (e) {
                            if (!ctx.mounted) return;
                            ScaffoldMessenger.of(ctx).showSnackBar(
                              SnackBar(
                                content: Text(cleanCatalogLabel(e.toString())),
                              ),
                            );
                          }
                        },
                        child: const Text('SAVE ADDRESS'),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _confirmDelete(CustomerAddress addr) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete address?'),
        content: Text('Remove "${addr.label} — ${addr.addressLine1}"?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: NovaColors.danger),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (ok == true && mounted) {
      await context.read<AppState>().repository.deleteAddress(addr.id);
      _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: NovaColors.bgWarm,
      appBar: AppBar(
        backgroundColor: NovaColors.bgMain,
        title: const Text('Saved Addresses'),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1),
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: NovaColors.greenPrimary,
        foregroundColor: Colors.white,
        elevation: 1,
        onPressed: _openAddDialog,
        icon: const Icon(Icons.add_rounded),
        label: const Text('Add Address'),
      ),
      body: _loading
          ? const Padding(
              padding: EdgeInsets.all(20),
              child: NovaProfileSkeleton(),
            )
          : _addresses.isEmpty
              ? NovaEmptyView(
                  icon: Icons.location_off_outlined,
                  title: 'No saved addresses',
                  subtitle:
                      'Add your Phnom Penh or provincial delivery address for effortless 1-tap checkout.',
                  actionLabel: 'Add Address',
                  onAction: _openAddDialog,
                )
              : ListView.separated(
                  padding: const EdgeInsets.fromLTRB(20, 20, 20, 96),
                  itemCount: _addresses.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 12),
                  itemBuilder: (_, i) {
                    final a = _addresses[i];
                    return NovaMaxWidth(
                      maxWidth: 680,
                      child: Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: NovaColors.bgMain,
                          borderRadius: BorderRadius.circular(NovaRadius.card),
                          border: Border.all(
                            color: a.isDefault
                                ? NovaColors.greenPrimary.withValues(alpha: 0.4)
                                : NovaColors.border,
                          ),
                        ),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const _MenuIconBox(Icons.location_on_outlined),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Text(
                                        a.label,
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w700,
                                          fontSize: 14,
                                        ),
                                      ),
                                      if (a.isDefault) ...[
                                        const SizedBox(width: 8),
                                        Container(
                                          padding: const EdgeInsets.symmetric(
                                            horizontal: 8,
                                            vertical: 2,
                                          ),
                                          decoration: BoxDecoration(
                                            color: NovaColors.greenSoft,
                                            borderRadius: BorderRadius.circular(
                                              NovaRadius.pill,
                                            ),
                                          ),
                                          child: const Text(
                                            'Default',
                                            style: TextStyle(
                                              fontSize: 10,
                                              fontWeight: FontWeight.w600,
                                              color: NovaColors.greenPrimary,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ],
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    a.recipientName,
                                    style: const TextStyle(
                                      fontSize: 13,
                                      fontWeight: FontWeight.w500,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    '${a.addressLine1}, ${a.cityProvince}',
                                    style: NovaTypography.bodySmall(),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    a.recipientPhone,
                                    style: NovaTypography.caption(),
                                  ),
                                ],
                              ),
                            ),
                            IconButton(
                              tooltip: 'Delete address',
                              icon: const Icon(
                                Icons.delete_outline_rounded,
                                color: NovaColors.inkMuted,
                              ),
                              onPressed: () => _confirmDelete(a),
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
    );
  }
}

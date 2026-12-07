import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/config/api_config.dart';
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
  final _loginCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  final _regNameCtrl = TextEditingController();
  final _regEmailCtrl = TextEditingController();
  final _regPhoneCtrl = TextEditingController();
  final _regPassCtrl = TextEditingController();

  bool _registerMode = false;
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
        SnackBar(content: Text('Welcome, ${state.user?.name ?? 'Guest'}!')),
      );
    } catch (e) {
      if (mounted) setState(() => _authError = e.toString());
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
                const Text(
                  'Connect this Android app to the same NovaTrend Laravel API used by the website and Admin Dashboard.',
                  style: TextStyle(fontSize: 12.5, color: NovaColors.inkSecondary),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: urlCtrl,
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
                      label: const Text('Android Emulator (10.0.2.2)'),
                      onPressed: () => urlCtrl.text = ApiConfig.androidEmulatorOrigin,
                    ),
                    ActionChip(
                      label: const Text('ADB Reverse (127.0.0.1)'),
                      onPressed: () => urlCtrl.text = ApiConfig.adbReverseOrigin,
                    ),
                  ],
                ),
                if (testResult != null) ...[
                  const SizedBox(height: 10),
                  Text(
                    testResult!,
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: testResult!.startsWith('OK')
                          ? NovaColors.greenPrimary
                          : NovaColors.danger,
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
            TextButton(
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
                        setDialogState(() => testResult = 'Error: $e');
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

  void _openAddressesSheet() {
    Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const _SavedAddressesScreen()),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final user = state.user;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Account'),
        actions: [
          IconButton(
            tooltip: 'API Server Settings',
            icon: const Icon(Icons.dns_outlined),
            onPressed: _openServerSettingsDialog,
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (user == null)
            _buildAuthCard()
          else ...[
            // Authenticated Profile Header
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: NovaColors.greenHero,
                borderRadius: BorderRadius.circular(20),
              ),
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 26,
                    backgroundColor: Colors.white.withValues(alpha: 0.16),
                    child: Text(
                      user.name.isNotEmpty ? user.name[0].toUpperCase() : 'N',
                      style: NovaTheme.display(fontSize: 22, color: Colors.white),
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Flexible(
                              child: Text(
                                user.name,
                                overflow: TextOverflow.ellipsis,
                                style: NovaTheme.display(fontSize: 18, color: Colors.white),
                              ),
                            ),
                            if (user.isStaff) ...[
                              const SizedBox(width: 8),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                decoration: BoxDecoration(
                                  color: NovaColors.abaCyan,
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: const Text(
                                  'STAFF',
                                  style: TextStyle(
                                    fontSize: 9.5,
                                    fontWeight: FontWeight.w800,
                                    color: NovaColors.abaNavy,
                                  ),
                                ),
                              ),
                            ],
                          ],
                        ),
                        const SizedBox(height: 3),
                        Text(
                          user.email ?? user.phone ?? '',
                          style: const TextStyle(color: Colors.white70, fontSize: 12.5),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),

            // Mobile Staff Admin Console Card (live sync + Create Product + ABA Sync!)
            if (user.isStaff) ...[
              const SizedBox(height: 14),
              InkWell(
                borderRadius: BorderRadius.circular(18),
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => const AdminHubScreen()),
                ),
                child: Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: NovaColors.abaSoft,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: NovaColors.abaBlue.withValues(alpha: 0.35)),
                  ),
                  child: const Row(
                    children: [
                      Icon(Icons.admin_panel_settings_rounded,
                          color: NovaColors.abaBlue, size: 28),
                      SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Admin Console Hub',
                              style: TextStyle(
                                fontWeight: FontWeight.w800,
                                fontSize: 15,
                                color: NovaColors.abaNavy,
                              ),
                            ),
                            SizedBox(height: 2),
                            Text(
                              'Live Dashboard, Sync ABA PayWay, Manage Orders & Create Products',
                              style: TextStyle(fontSize: 12, color: NovaColors.inkSecondary),
                            ),
                          ],
                        ),
                      ),
                      Icon(Icons.chevron_right_rounded, color: NovaColors.abaBlue),
                    ],
                  ),
                ),
              ),
            ],

            // Saved Wishlist Preview
            if (state.wishlist.isNotEmpty) ...[
              const SizedBox(height: 18),
              Text('SAVED WISHLIST (${state.wishlist.length})',
                  style: NovaTheme.display(fontSize: 15)),
              const SizedBox(height: 10),
              SizedBox(
                height: 220,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: state.wishlist.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 10),
                  itemBuilder: (ctx, i) {
                    final prod = state.wishlist[i].product;
                    if (prod == null) return const SizedBox.shrink();
                    return NovaProductCard(
                      width: 156,
                      product: prod,
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (_) => ProductDetailScreen(
                            slug: prod.slug,
                            initialProduct: prod,
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ],

            const SizedBox(height: 16),
            _AccountMenuCard(
              children: [
                ListTile(
                  leading: const Icon(Icons.location_on_outlined, color: NovaColors.greenPrimary),
                  title: const Text('Saved Delivery Addresses'),
                  trailing: const Icon(Icons.chevron_right_rounded),
                  onTap: _openAddressesSheet,
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.receipt_long_outlined, color: NovaColors.greenPrimary),
                  title: const Text('My Order History'),
                  trailing: const Icon(Icons.chevron_right_rounded),
                  onTap: () => state.setSelectedTab(3),
                ),
              ],
            ),
          ],

          const SizedBox(height: 16),

          // App Preferences & Shared REST API Connection
          _AccountMenuCard(
            children: [
              ListTile(
                leading: const Icon(Icons.currency_exchange, color: NovaColors.greenPrimary),
                title: const Text('Display Currency'),
                subtitle: Text(
                  '${state.currency} (1 USD = ${state.exchangeRate.toStringAsFixed(0)} ៛)',
                  style: const TextStyle(fontSize: 12),
                ),
                trailing: Switch(
                  value: state.currency == 'KHR',
                  activeThumbColor: NovaColors.greenPrimary,
                  onChanged: (_) => state.toggleCurrency(),
                ),
              ),
              const Divider(height: 1),
              ListTile(
                leading: const Icon(Icons.cloud_done_outlined, color: NovaColors.greenPrimary),
                title: const Text('Connected REST API Server'),
                subtitle: Text(
                  ApiConfig.apiBaseUrl(state.apiOrigin),
                  style: const TextStyle(fontFamily: 'monospace', fontSize: 11.5),
                ),
                trailing: const Icon(Icons.edit_outlined, size: 18),
                onTap: _openServerSettingsDialog,
              ),
            ],
          ),

          if (user != null) ...[
            const SizedBox(height: 18),
            OutlinedButton.icon(
              onPressed: () => state.logout(),
              style: OutlinedButton.styleFrom(
                foregroundColor: NovaColors.danger,
                side: BorderSide(color: NovaColors.danger.withValues(alpha: 0.35)),
              ),
              icon: const Icon(Icons.logout_rounded, size: 18),
              label: const Text('SIGN OUT'),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildAuthCard() {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: NovaColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            _registerMode ? 'Create Account' : 'Sign In to NovaTrend',
            style: NovaTheme.display(fontSize: 20),
          ),
          const SizedBox(height: 4),
          Text(
            _registerMode
                ? 'Sync your bag, wishlist, saved addresses, and orders across web & Android.'
                : 'Sign in with customer or staff credentials to sync orders or manage Admin tools.',
            style: const TextStyle(fontSize: 12.5, color: NovaColors.inkSecondary),
          ),
          const SizedBox(height: 16),
          if (_authError != null) ...[
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: NovaColors.dangerSoft,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(
                _authError!,
                style: const TextStyle(fontSize: 12, color: NovaColors.danger),
              ),
            ),
            const SizedBox(height: 12),
          ],
          if (_registerMode) ...[
            TextField(
              controller: _regNameCtrl,
              decoration: const InputDecoration(labelText: 'Full Name'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _regEmailCtrl,
              keyboardType: TextInputType.emailAddress,
              decoration: const InputDecoration(labelText: 'Email Address'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _regPhoneCtrl,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(labelText: 'Phone Number (Optional)'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _regPassCtrl,
              obscureText: true,
              decoration: const InputDecoration(labelText: 'Password (min 8 chars)'),
            ),
          ] else ...[
            TextField(
              controller: _loginCtrl,
              keyboardType: TextInputType.emailAddress,
              decoration: const InputDecoration(
                labelText: 'Email or Phone',
                hintText: 'customer@example.com or admin@novatrend.local',
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _passCtrl,
              obscureText: true,
              decoration: const InputDecoration(labelText: 'Password'),
              onSubmitted: (_) => _submitAuth(),
            ),
          ],
          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: _authBusy ? null : _submitAuth,
              child: _authBusy
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                    )
                  : Text(_registerMode ? 'CREATE ACCOUNT' : 'SIGN IN'),
            ),
          ),
          const SizedBox(height: 8),
          Center(
            child: TextButton(
              onPressed: () => setState(() {
                _registerMode = !_registerMode;
                _authError = null;
              }),
              child: Text(
                _registerMode
                    ? 'Already have an account? Sign In'
                    : 'New to NovaTrend? Create Account',
                style: const TextStyle(color: NovaColors.greenPrimary),
              ),
            ),
          ),
        ],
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
      color: Colors.white,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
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
    } catch (_) {} finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _openAddDialog() {
    final labelCtrl = TextEditingController(text: 'Home');
    final nameCtrl = TextEditingController(text: context.read<AppState>().user?.name ?? '');
    final phoneCtrl = TextEditingController(text: context.read<AppState>().user?.phone ?? '');
    final cityCtrl = TextEditingController(text: 'Phnom Penh');
    final lineCtrl = TextEditingController();

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(
          20,
          20,
          20,
          MediaQuery.of(ctx).viewInsets.bottom + 24,
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Add Delivery Address', style: NovaTheme.display(fontSize: 18)),
              const SizedBox(height: 14),
              TextField(controller: labelCtrl, decoration: const InputDecoration(labelText: 'Label (Home / Office)')),
              const SizedBox(height: 10),
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Recipient Name')),
              const SizedBox(height: 10),
              TextField(controller: phoneCtrl, decoration: const InputDecoration(labelText: 'Phone Number')),
              const SizedBox(height: 10),
              TextField(controller: cityCtrl, decoration: const InputDecoration(labelText: 'City / Province')),
              const SizedBox(height: 10),
              TextField(controller: lineCtrl, decoration: const InputDecoration(labelText: 'Street & House Address')),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: () async {
                    try {
                      await context.read<AppState>().repository.createAddress({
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
                        SnackBar(content: Text(cleanCatalogLabel(e.toString()))),
                      );
                    }
                  },
                  child: const Text('SAVE ADDRESS'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Saved Addresses')),
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: NovaColors.greenPrimary,
        foregroundColor: Colors.white,
        onPressed: _openAddDialog,
        icon: const Icon(Icons.add),
        label: const Text('Add Address'),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator(color: NovaColors.greenPrimary))
          : _addresses.isEmpty
              ? NovaEmptyView(
                  icon: Icons.location_off_outlined,
                  title: 'No saved addresses',
                  subtitle: 'Add your Phnom Penh or provincial delivery address for 1-tap checkout.',
                  actionLabel: 'ADD ADDRESS',
                  onAction: _openAddDialog,
                )
              : ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: _addresses.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (_, i) {
                    final a = _addresses[i];
                    return Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: NovaColors.border),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${a.label} • ${a.recipientName}',
                                  style: const TextStyle(fontWeight: FontWeight.w700),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  '${a.addressLine1}, ${a.cityProvince}',
                                  style: const TextStyle(
                                    fontSize: 12.5,
                                    color: NovaColors.inkSecondary,
                                  ),
                                ),
                                Text(
                                  a.recipientPhone,
                                  style: const TextStyle(fontSize: 12, color: NovaColors.inkMuted),
                                ),
                              ],
                            ),
                          ),
                          IconButton(
                            icon: const Icon(Icons.delete_outline, color: NovaColors.inkMuted),
                            onPressed: () async {
                              await context.read<AppState>().repository.deleteAddress(a.id);
                              _load();
                            },
                          ),
                        ],
                      ),
                    );
                  },
                ),
    );
  }
}

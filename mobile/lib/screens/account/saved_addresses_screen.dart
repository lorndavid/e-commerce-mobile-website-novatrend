import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/responsive/responsive_layout.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';
import 'account_profile_sections.dart';

/// Displays and manages the authenticated customer's saved delivery addresses.
class SavedAddressesScreen extends StatefulWidget {
  const SavedAddressesScreen({super.key});

  @override
  State<SavedAddressesScreen> createState() => _SavedAddressesScreenState();
}

class _SavedAddressesScreenState extends State<SavedAddressesScreen> {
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

  Future<void> _openAddDialog() async {
    final user = context.read<AppState>().user;
    final created = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (_) => _AddAddressSheet(
        initialName: user?.name ?? '',
        initialPhone: user?.phone ?? '',
        isFirstAddress: _addresses.isEmpty,
      ),
    );
    if (created == true && mounted) {
      _load();
    }
  }

  Future<void> _confirmDelete(CustomerAddress addr) async {
    final l10n = NovaStrings.of(context);
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(
          '${l10n.delete} ${addr.label}?',
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
        ),
        content: Text('${l10n.remove}: ${addr.label} — ${addr.addressLine1}'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(l10n.cancel),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: NovaColors.danger),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text(l10n.delete),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    try {
      await context.read<AppState>().repository.deleteAddress(addr.id);
      if (mounted) _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(cleanCatalogLabel(e.toString()))),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);

    return Scaffold(
      backgroundColor: NovaColors.bgWarm,
      appBar: AppBar(
        backgroundColor: NovaColors.bgMain,
        title: Text(
          l10n.savedAddresses,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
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
        label: Text(
          l10n.addAddress,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
      ),
      body: _loading
          ? const Padding(
              padding: EdgeInsets.all(20),
              child: NovaProfileSkeleton(),
            )
          : _addresses.isEmpty
              ? NovaEmptyView(
                  icon: Icons.location_off_outlined,
                  title: l10n.noSavedAddresses,
                  subtitle:
                      'Add your Phnom Penh or provincial delivery address for effortless 1-tap checkout.',
                  actionLabel: l10n.addAddress,
                  onAction: _openAddDialog,
                )
              : ListView.separated(
                  padding: const EdgeInsets.fromLTRB(20, 20, 20, 96),
                  itemCount: _addresses.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 12),
                  itemBuilder: (_, i) {
                    final address = _addresses[i];
                    return NovaMaxWidth(
                      maxWidth: 680,
                      child: _AddressCard(
                        address: address,
                        onDelete: () => _confirmDelete(address),
                      ),
                    );
                  },
                ),
    );
  }
}

class _AddressCard extends StatelessWidget {
  const _AddressCard({
    required this.address,
    required this.onDelete,
  });

  final CustomerAddress address;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: NovaColors.bgMain,
        borderRadius: BorderRadius.circular(NovaRadius.card),
        border: Border.all(
          color: address.isDefault
              ? NovaColors.greenPrimary.withValues(alpha: 0.4)
              : NovaColors.border,
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const AccountMenuIconBox(Icons.location_on_outlined),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Flexible(
                      child: Text(
                        address.label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 14,
                        ),
                      ),
                    ),
                    if (address.isDefault) ...[
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: NovaColors.greenSoft,
                          borderRadius: BorderRadius.circular(NovaRadius.pill),
                        ),
                        child: Text(
                          l10n.defaultBadge,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontFamilyFallback: NovaTypography.khmerFallback,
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
                  address.recipientName,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  '${address.addressLine1}, ${address.cityProvince}',
                  style: NovaTypography.bodySmall(),
                ),
                const SizedBox(height: 2),
                Text(
                  address.recipientPhone,
                  style: NovaTypography.caption(),
                ),
              ],
            ),
          ),
          IconButton(
            tooltip: l10n.delete,
            icon: const Icon(
              Icons.delete_outline_rounded,
              color: NovaColors.inkMuted,
            ),
            onPressed: onDelete,
          ),
        ],
      ),
    );
  }
}

class _AddAddressSheet extends StatefulWidget {
  const _AddAddressSheet({
    required this.initialName,
    required this.initialPhone,
    required this.isFirstAddress,
  });

  final String initialName;
  final String initialPhone;
  final bool isFirstAddress;

  @override
  State<_AddAddressSheet> createState() => _AddAddressSheetState();
}

class _AddAddressSheetState extends State<_AddAddressSheet> {
  late final TextEditingController _labelCtrl;
  late final TextEditingController _nameCtrl;
  late final TextEditingController _phoneCtrl;
  late final TextEditingController _cityCtrl;
  late final TextEditingController _lineCtrl;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _labelCtrl = TextEditingController(text: 'Home');
    _nameCtrl = TextEditingController(text: widget.initialName);
    _phoneCtrl = TextEditingController(text: widget.initialPhone);
    _cityCtrl = TextEditingController(text: 'Phnom Penh');
    _lineCtrl = TextEditingController();
  }

  @override
  void dispose() {
    _labelCtrl.dispose();
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _cityCtrl.dispose();
    _lineCtrl.dispose();
    super.dispose();
  }

  Future<void> _saveAddress() async {
    if (_saving) return;
    setState(() => _saving = true);
    try {
      await context.read<AppState>().repository.createAddress({
        'label': _labelCtrl.text.trim(),
        'recipient_name': _nameCtrl.text.trim(),
        'recipient_phone': _phoneCtrl.text.trim(),
        'address_line_1': _lineCtrl.text.trim(),
        'city_province': _cityCtrl.text.trim(),
        'country': 'Cambodia',
        'is_default': widget.isFirstAddress,
      });
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(cleanCatalogLabel(e.toString()))),
      );
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final isKhmer = l10n.isKhmer;

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            NovaSheetHeader(
              title: l10n.addAddress,
              onClose: () => Navigator.of(context).pop(),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
              child: Column(
                children: [
                  TextField(
                    controller: _labelCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Label (Home / Office)',
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _nameCtrl,
                    decoration: InputDecoration(labelText: l10n.fullNameLabel),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _phoneCtrl,
                    keyboardType: TextInputType.phone,
                    decoration:
                        InputDecoration(labelText: l10n.phoneNumberLabel),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _cityCtrl,
                    decoration: InputDecoration(labelText: l10n.provinceLabel),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _lineCtrl,
                    decoration:
                        InputDecoration(labelText: l10n.streetAddressLabel),
                  ),
                  const SizedBox(height: 18),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: _saving ? null : _saveAddress,
                      child: _saving
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            )
                          : Text(
                              l10n.save,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontFamily: isKhmer
                                    ? NovaTypography.khmerFamily
                                    : NovaTypography.sansFamily,
                                fontFamilyFallback:
                                    NovaTypography.khmerFallback,
                                letterSpacing: isKhmer ? 0 : 0.35,
                              ),
                            ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

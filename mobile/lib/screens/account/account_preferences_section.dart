import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/animations/app_motion.dart';
import '../../core/config/api_config.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/catalog_models.dart';
import '../../providers/app_state.dart';
import 'account_profile_sections.dart';

/// Consumer language selector & USD settlement badge shared by guests and signed-in members.
class AccountPreferencesSection extends StatelessWidget {
  const AccountPreferencesSection({
    super.key,
    required this.language,
    required this.onLanguageChanged,
    this.flatHairline = false,
  });

  final String language;
  final ValueChanged<bool> onLanguageChanged;
  final bool flatHairline;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final isKhmer = l10n.isKhmer;
    final titleStyle = NovaTypography.bodyMedium(
      fontWeight: FontWeight.w500,
      isKhmer: isKhmer,
    ).copyWith(fontSize: flatHairline ? 15 : 14);

    final tiles = <Widget>[
      ListTile(
        contentPadding: EdgeInsets.symmetric(
          horizontal: flatHairline ? 2 : 16,
          vertical: flatHairline ? 6 : 6,
        ),
        leading: flatHairline
            ? null
            : const AccountMenuIconBox(Icons.translate_rounded),
        title: Text(
          l10n.languageLabel,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: titleStyle,
        ),
        subtitle: flatHairline
            ? null
            : Text(
                language == 'km' ? 'ភាសាខ្មែរ (Khmer)' : 'English',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: NovaTypography.bodySmall(
                  color: NovaColors.inkSecondary,
                  isKhmer: language == 'km',
                ).copyWith(fontSize: 12),
              ),
        trailing: _InlineSegmentToggle(
          leftLabel: 'EN',
          rightLabel: 'ខ្មែរ',
          rightIsKhmer: true,
          rightSelected: language == 'km',
          onChanged: onLanguageChanged,
        ),
      ),
      const Divider(height: 1),
      ListTile(
        contentPadding: EdgeInsets.symmetric(
          horizontal: flatHairline ? 2 : 16,
          vertical: flatHairline ? 6 : 4,
        ),
        leading: flatHairline
            ? null
            : const AccountMenuIconBox(Icons.attach_money_rounded),
        title: Text(
          l10n.currencyLabel,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: titleStyle,
        ),
        subtitle: flatHairline
            ? null
            : Text(
                isKhmer
                    ? 'ប្រាក់ដុល្លារ USD · សម្រាប់ការបញ្ជាទិញ និង ABA KHQR'
                    : 'US Dollar · All store prices & ABA KHQR checkout',
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: NovaTypography.bodySmall(
                  color: NovaColors.inkSecondary,
                  isKhmer: isKhmer,
                ).copyWith(fontSize: 12),
              ),
        trailing: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
          decoration: BoxDecoration(
            color: NovaColors.greenSoft,
            borderRadius: BorderRadius.circular(NovaRadius.clinical),
            border: Border.all(
              color: NovaColors.greenPrimary.withValues(alpha: 0.2),
            ),
          ),
          child: const Text(
            'USD',
            style: TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.3,
              color: NovaColors.greenPrimary,
              fontFeatures: NovaTypography.tabular,
            ),
          ),
        ),
      ),
      if (flatHairline) const Divider(height: 1),
    ];

    if (flatHairline) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: tiles,
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.only(left: 2, bottom: 10),
          child: Text(
            l10n.preferencesLabel,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: NovaTypography.bodySmall(
              color: NovaColors.inkSecondary,
              fontWeight: FontWeight.w600,
              isKhmer: isKhmer,
            ),
          ),
        ),
        AccountMenuCard(children: tiles),
      ],
    );
  }
}

/// Editorial customer care & store guide section available to both guests and members.
class AccountCareGuideSection extends StatelessWidget {
  const AccountCareGuideSection({super.key, this.flatHairline = false});

  final bool flatHairline;

  void _showGuideSheet(
    BuildContext context, {
    required IconData icon,
    required String title,
    required String body,
    String? cmsSlug,
  }) {
    final l10n = NovaStrings.of(context);
    final pageFuture = cmsSlug != null
        ? context.read<AppState>().loadCmsPage(cmsSlug)
        : null;
    NovaMotion.hapticSelection();
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: NovaColors.bgMain,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (sheetCtx) => SafeArea(
        top: false,
        child: FutureBuilder<CmsPageModel?>(
          future: pageFuture,
          builder: (_, snapshot) {
            final page = snapshot.data;
            final displayTitle =
                page?.localizedTitle(isKhmer: l10n.isKhmer) ?? title;
            final displayBody =
                page?.localizedContent(isKhmer: l10n.isKhmer) ?? body;
            return SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(24, 14, 24, 24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Center(
                    child: Container(
                      width: 36,
                      height: 4,
                      decoration: BoxDecoration(
                        color: NovaColors.borderStrong,
                        borderRadius: BorderRadius.circular(99),
                      ),
                    ),
                  ),
                  const SizedBox(height: 18),
                  Row(
                    children: [
                      AccountMenuIconBox(icon),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Text(
                          displayTitle,
                          style:
                              NovaTypography.headingSmall(isKhmer: l10n.isKhmer),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  Text(
                    displayBody,
                    style: NovaTypography.bodyMedium(
                      color: NovaColors.inkSecondary,
                      isKhmer: l10n.isKhmer,
                    ).copyWith(height: 1.6),
                  ),
                  const SizedBox(height: 20),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: () => Navigator.of(sheetCtx).pop(),
                      child: Text(l10n.close),
                    ),
                  ),
                ],
              ),
            );
          },
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final isKhmer = l10n.isKhmer;
    final titleStyle = NovaTypography.bodyMedium(
      fontWeight: flatHairline ? FontWeight.w500 : FontWeight.w600,
      isKhmer: isKhmer,
    ).copyWith(fontSize: flatHairline ? 15 : 14);

    final rows = <Widget>[
      ListTile(
        contentPadding: EdgeInsets.symmetric(
          horizontal: flatHairline ? 2 : 16,
          vertical: flatHairline ? 6 : 4,
        ),
        leading: flatHairline
            ? null
            : const AccountMenuIconBox(Icons.receipt_long_outlined),
        title: Text(l10n.trackYourOrder, style: titleStyle),
        trailing: const Icon(
          Icons.chevron_right_rounded,
          size: 19,
          color: NovaColors.inkMuted,
        ),
        onTap: () {
          NovaMotion.hapticSelection();
          context.read<AppState>().setSelectedTab(3);
        },
      ),
      const Divider(height: 1),
      ListTile(
        contentPadding: EdgeInsets.symmetric(
          horizontal: flatHairline ? 2 : 16,
          vertical: flatHairline ? 6 : 4,
        ),
        leading: flatHairline
            ? null
            : const AccountMenuIconBox(Icons.local_shipping_outlined),
        title: Text(l10n.deliveryGuideTitle, style: titleStyle),
        subtitle: flatHairline
            ? null
            : Text(
                isKhmer
                    ? 'ថ្លៃដឹកជញ្ជូន \$2.00 ទូទាំង ២៥ ខេត្ត-ក្រុង'
                    : 'Flat \$2.00 courier rate across all 25 provinces',
                style: NovaTypography.caption(
                  color: NovaColors.inkSecondary,
                  isKhmer: isKhmer,
                ),
              ),
        trailing: const Icon(
          Icons.chevron_right_rounded,
          size: 19,
          color: NovaColors.inkMuted,
        ),
        onTap: () => _showGuideSheet(
          context,
          icon: Icons.local_shipping_outlined,
          title: l10n.deliveryGuideTitle,
          cmsSlug: 'shipping',
          body: isKhmer
              ? 'រាល់ការបញ្ជាទិញត្រូវបានវេចខ្ចប់ដោយប្រុងប្រយ័ត្ននៅភ្នំពេញ និងដឹកជញ្ជូនទូទាំង ២៥ ខេត្ត-ក្រុង ក្នុងរយៈពេល ១–៣ ថ្ងៃធ្វើការ ដោយគិតថ្លៃដឹកជញ្ជូនថេរ \$2.00។'
              : 'All orders are packed in Phnom Penh and delivered across all 25 Cambodian provinces within 1–3 business days at a flat \$2.00 courier rate.',
        ),
      ),
      const Divider(height: 1),
      ListTile(
        contentPadding: EdgeInsets.symmetric(
          horizontal: flatHairline ? 2 : 16,
          vertical: flatHairline ? 6 : 4,
        ),
        leading: flatHairline
            ? null
            : const AccountMenuIconBox(Icons.qr_code_2_rounded),
        title: Text(l10n.abaGuideTitle, style: titleStyle),
        subtitle: flatHairline
            ? null
            : Text(
                isKhmer
                    ? 'ស្កេនកូដ ឬបើកកម្មវិធី ABA Mobile ផ្ទាល់'
                    : 'Scan NBC KHQR or open ABA Mobile in one tap',
                style: NovaTypography.caption(
                  color: NovaColors.inkSecondary,
                  isKhmer: isKhmer,
                ),
              ),
        trailing: const Icon(
          Icons.chevron_right_rounded,
          size: 19,
          color: NovaColors.inkMuted,
        ),
        onTap: () => _showGuideSheet(
          context,
          icon: Icons.qr_code_2_rounded,
          title: l10n.abaGuideTitle,
          body: isKhmer
              ? 'បង្កើតកូដ ABA KHQR ភ្លាមៗនៅពេលទូទាត់។ លោកអ្នកអាចបើកកម្មវិធី ABA Mobile ដោយផ្ទាល់ ឬស្កេនកូដ QR ហើយប្រព័ន្ធនឹងផ្ទៀងផ្ទាត់ការទូទាត់ដោយស្វ័យប្រវត្តិ។'
              : 'Generate an official NBC Bakong KHQR session at checkout, launch ABA Mobile directly, or scan the QR card from another banking app. Payments verify automatically with server-side ABA PayWay confirmation.',
        ),
      ),
      const Divider(height: 1),
      ListTile(
        contentPadding: EdgeInsets.symmetric(
          horizontal: flatHairline ? 2 : 16,
          vertical: flatHairline ? 6 : 4,
        ),
        leading: flatHairline
            ? null
            : const AccountMenuIconBox(Icons.verified_outlined),
        title: Text(l10n.authenticityGuideTitle, style: titleStyle),
        subtitle: flatHairline
            ? null
            : Text(
                isKhmer
                    ? 'នាំចូលផ្ទាល់ពីមន្ទីរពិសោធន៍កូរ៉េ និងបារាំង'
                    : 'Direct sourcing from certified Korean & French labs',
                style: NovaTypography.caption(
                  color: NovaColors.inkSecondary,
                  isKhmer: isKhmer,
                ),
              ),
        trailing: const Icon(
          Icons.chevron_right_rounded,
          size: 19,
          color: NovaColors.inkMuted,
        ),
        onTap: () => _showGuideSheet(
          context,
          icon: Icons.verified_outlined,
          title: l10n.authenticityGuideTitle,
          cmsSlug: 'about',
          body: isKhmer
              ? 'រាល់ផលិតផល NovaTrend Skin ត្រូវបានត្រួតពិនិត្យលេខឡូត៍ និងកាលបរិច្ឆេទផលិតយ៉ាងត្រឹមត្រូវ ដើម្បីធានាគុណភាព និងសុវត្ថិភាពសម្រាប់ស្បែករបស់អ្នក។'
              : 'Every NovaTrend Skin formula is batch-verified and sourced directly from authorized Korean and French skincare distributors.',
        ),
      ),
      if (flatHairline) const Divider(height: 1),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: EdgeInsets.only(left: 2, bottom: flatHairline ? 4 : 10),
          child: Text(
            l10n.careAndDeliveryTitle,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: NovaTypography.bodySmall(
              color: NovaColors.inkMuted,
              fontWeight: FontWeight.w600,
              isKhmer: isKhmer,
            ).copyWith(fontSize: flatHairline ? 11.5 : 12),
          ),
        ),
        if (flatHairline)
          ...rows
        else
          AccountMenuCard(children: rows),
      ],
    );
  }
}

/// Discreet footer control exposing backend origin switching without cluttering preferences.
class AccountDiagnosticsFooter extends StatelessWidget {
  const AccountDiagnosticsFooter({
    super.key,
    required this.apiOrigin,
    required this.onTap,
  });

  final String apiOrigin;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final hostLabel = Uri.tryParse(apiOrigin)?.host ?? apiOrigin;
    return Center(
      child: InkWell(
        borderRadius: BorderRadius.circular(NovaRadius.pill),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(
                Icons.dns_outlined,
                size: 14,
                color: NovaColors.inkMuted,
              ),
              const SizedBox(width: 6),
              Flexible(
                child: Text(
                  '${l10n.diagnosticsLabel} · $hostLabel',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: NovaTypography.caption(
                    color: NovaColors.inkMuted,
                    isKhmer: l10n.isKhmer,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _InlineSegmentToggle extends StatelessWidget {
  const _InlineSegmentToggle({
    required this.leftLabel,
    required this.rightLabel,
    required this.rightSelected,
    required this.onChanged,
    this.rightIsKhmer = false,
  });

  final String leftLabel;
  final String rightLabel;
  final bool rightSelected;
  final ValueChanged<bool> onChanged;
  final bool rightIsKhmer;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(
        color: NovaColors.bgSoft,
        borderRadius: BorderRadius.circular(NovaRadius.button),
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
            isKhmer: rightIsKhmer,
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
    this.isKhmer = false,
  });

  final String label;
  final bool active;
  final VoidCallback onTap;
  final bool isKhmer;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: NovaMotion.duration(context, NovaMotion.fast),
        padding: EdgeInsets.symmetric(
          horizontal: 11,
          vertical: isKhmer ? 4.5 : 6,
        ),
        decoration: BoxDecoration(
          color: active ? NovaColors.greenPrimary : Colors.transparent,
          borderRadius: BorderRadius.circular(NovaRadius.clinical),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontFamily: isKhmer
                ? NovaTypography.khmerFamily
                : NovaTypography.sansFamily,
            fontFamilyFallback: NovaTypography.khmerFallback,
            fontSize: isKhmer ? 11.5 : 11,
            height: isKhmer ? 1.35 : 1.18,
            fontWeight: FontWeight.w600,
            color: active ? Colors.white : NovaColors.inkSecondary,
          ),
        ),
      ),
    );
  }
}

/// Opens the backend origin configuration and live health-check dialog.
Future<void> showApiServerSettingsDialog(BuildContext context) {
  final initialOrigin = context.read<AppState>().apiOrigin;
  return showDialog<void>(
    context: context,
    builder: (_) => _ApiServerSettingsDialog(initialOrigin: initialOrigin),
  );
}

class _ApiServerSettingsDialog extends StatefulWidget {
  const _ApiServerSettingsDialog({required this.initialOrigin});

  final String initialOrigin;

  @override
  State<_ApiServerSettingsDialog> createState() =>
      _ApiServerSettingsDialogState();
}

class _ApiServerSettingsDialogState extends State<_ApiServerSettingsDialog> {
  late final TextEditingController _urlCtrl;
  String? _testResult;
  bool _testing = false;

  @override
  void initState() {
    super.initState();
    _urlCtrl = TextEditingController(text: widget.initialOrigin);
  }

  @override
  void dispose() {
    _urlCtrl.dispose();
    super.dispose();
  }

  Future<void> _saveAndTest() async {
    final state = context.read<AppState>();
    setState(() {
      _testing = true;
      _testResult = null;
    });
    await state.updateApiOrigin(_urlCtrl.text);
    try {
      final health = await state.repository.checkHealth();
      if (!mounted) return;
      setState(() {
        _testResult =
            'OK: Connected to ${health['service'] ?? 'NovaTrend API'} (${health['version'] ?? 'v1'})';
      });
    } catch (e) {
      if (!mounted) return;
      setState(
        () => _testResult = 'Error: ${cleanCatalogLabel(e.toString())}',
      );
    } finally {
      if (mounted) setState(() => _testing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final isOk = _testResult?.startsWith('OK') ?? false;

    return AlertDialog(
      title: Text(
        l10n.serverConnectionLabel,
        maxLines: 2,
        overflow: TextOverflow.ellipsis,
      ),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Connect this app to the shared NovaTrend Laravel REST API used by the website and Admin Dashboard.',
              style: NovaTypography.bodySmall(color: NovaColors.inkSecondary),
            ),
            const SizedBox(height: 14),
            TextField(
              controller: _urlCtrl,
              style: NovaTypography.mono(fontSize: 12.5),
              decoration: InputDecoration(
                labelText: 'Backend Origin URL',
                hintText: kReleaseMode
                    ? ApiConfig.productionOrigin
                    : ApiConfig.androidEmulatorOrigin,
              ),
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                ActionChip(
                  label: const Text('Production (apinovatrend.lorndavid.online)'),
                  onPressed: () => _urlCtrl.text = ApiConfig.productionOrigin,
                ),
                if (!kReleaseMode) ...[
                  ActionChip(
                    label: const Text('Web Localhost (localhost:8080)'),
                    onPressed: () =>
                        _urlCtrl.text = ApiConfig.webLocalhostOrigin,
                  ),
                  ActionChip(
                    label: const Text('Emulator (10.0.2.2)'),
                    onPressed: () =>
                        _urlCtrl.text = ApiConfig.androidEmulatorOrigin,
                  ),
                  ActionChip(
                    label: const Text('ADB Reverse (127.0.0.1)'),
                    onPressed: () => _urlCtrl.text = ApiConfig.adbReverseOrigin,
                  ),
                ],
              ],
            ),
            if (_testResult != null) ...[
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: isOk ? NovaColors.successSoft : NovaColors.dangerSoft,
                  borderRadius: BorderRadius.circular(NovaRadius.sm),
                ),
                child: Text(
                  _testResult!,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: isOk ? NovaColors.success : NovaColors.danger,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(l10n.cancel),
        ),
        ElevatedButton(
          style: ElevatedButton.styleFrom(
            minimumSize: const Size(0, 40),
            padding: const EdgeInsets.symmetric(horizontal: 16),
          ),
          onPressed: _testing ? null : _saveAndTest,
          child: Text(_testing ? 'Testing...' : 'Save & Test'),
        ),
      ],
    );
  }
}

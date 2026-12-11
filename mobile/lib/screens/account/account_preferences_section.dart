import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../../core/animations/app_motion.dart';
import '../../core/config/api_config.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../providers/app_state.dart';
import 'account_profile_sections.dart';

/// Currency, language, and API server connection controls shared by guests and members.
class AccountPreferencesSection extends StatelessWidget {
  const AccountPreferencesSection({
    super.key,
    required this.currency,
    required this.language,
    required this.exchangeRate,
    required this.apiOrigin,
    required this.onCurrencyChanged,
    required this.onLanguageChanged,
    required this.onOpenServerSettings,
  });

  final String currency;
  final String language;
  final double exchangeRate;
  final String apiOrigin;
  final ValueChanged<bool> onCurrencyChanged;
  final ValueChanged<bool> onLanguageChanged;
  final VoidCallback onOpenServerSettings;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final isKhmer = l10n.isKhmer;
    final fxFormatted =
        NumberFormat('#,##0', 'en_US').format(exchangeRate.round());
    final titleStyle = NovaTypography.bodyMedium(
      fontWeight: FontWeight.w600,
      isKhmer: isKhmer,
    );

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
        AccountMenuCard(
          children: [
            ListTile(
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 16,
                vertical: 4,
              ),
              leading: const AccountMenuIconBox(
                Icons.currency_exchange_rounded,
              ),
              title: Text(
                l10n.currencyLabel,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: titleStyle,
              ),
              subtitle: Text(
                '$currency · 1 USD = $fxFormatted ៛',
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 12,
                  color: NovaColors.inkSecondary,
                  fontFeatures: NovaTypography.tabular,
                ),
              ),
              trailing: _InlineSegmentToggle(
                leftLabel: 'USD',
                rightLabel: 'KHR',
                rightSelected: currency == 'KHR',
                onChanged: onCurrencyChanged,
              ),
            ),
            const Divider(height: 1),
            ListTile(
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 16,
                vertical: 4,
              ),
              leading: const AccountMenuIconBox(Icons.translate_rounded),
              title: Text(
                l10n.languageLabel,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: titleStyle,
              ),
              subtitle: Text(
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
                rightSelected: language == 'km',
                onChanged: onLanguageChanged,
              ),
            ),
            const Divider(height: 1),
            ListTile(
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 16,
                vertical: 4,
              ),
              leading: const AccountMenuIconBox(Icons.cloud_done_outlined),
              title: Text(
                l10n.serverConnectionLabel,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: titleStyle,
              ),
              subtitle: Text(
                ApiConfig.apiBaseUrl(apiOrigin),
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
              onTap: onOpenServerSettings,
            ),
          ],
        ),
      ],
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
            fontFamilyFallback: NovaTypography.khmerFallback,
            fontSize: 11,
            height: 1.25,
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

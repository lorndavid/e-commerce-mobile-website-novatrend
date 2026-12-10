import 'package:flutter/material.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';

/// Minimalist, calm empty state view shared across storefront, bag, and orders.
class NovaEmptyView extends StatelessWidget {
  const NovaEmptyView({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    this.actionLabel,
    this.onAction,
    this.compact = false,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final String? actionLabel;
  final VoidCallback? onAction;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final isKhmer = NovaStrings.of(context).isKhmer;
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 360),
        child: Padding(
          padding: EdgeInsets.symmetric(
            horizontal: 28,
            vertical: compact ? 24 : 40,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: compact ? 52 : 64,
                height: compact ? 52 : 64,
                decoration: BoxDecoration(
                  color: NovaColors.greenSoft,
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: NovaColors.greenPrimary.withValues(alpha: 0.12),
                  ),
                ),
                child: Icon(
                  icon,
                  color: NovaColors.greenPrimary,
                  size: compact ? 22 : 26,
                ),
              ),
              SizedBox(height: compact ? 14 : 18),
              Text(
                title,
                textAlign: TextAlign.center,
                style: NovaTypography.headingSmall(isKhmer: isKhmer),
              ),
              const SizedBox(height: 6),
              Text(
                subtitle,
                textAlign: TextAlign.center,
                style: NovaTypography.bodySmall(
                  color: NovaColors.inkSecondary,
                  isKhmer: isKhmer,
                ).copyWith(fontSize: 13.5, height: isKhmer ? 1.6 : 1.5),
              ),
              if (actionLabel != null && onAction != null) ...[
                SizedBox(height: compact ? 18 : 24),
                ElevatedButton(
                  onPressed: onAction,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                    child: Text(actionLabel!),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// Offline-aware error view with clear recovery action.
class NovaErrorView extends StatelessWidget {
  const NovaErrorView({
    super.key,
    required this.message,
    required this.onRetry,
    this.actionLabel,
  });

  final String message;
  final VoidCallback onRetry;
  final String? actionLabel;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final isOffline = looksLikeOfflineError(message);
    return NovaEmptyView(
      icon: isOffline ? Icons.cloud_off_rounded : Icons.error_outline_rounded,
      title: isOffline ? l10n.offlineTitle : l10n.unableToLoad,
      subtitle: cleanCatalogLabel(message),
      actionLabel: actionLabel ?? l10n.retry,
      onAction: onRetry,
    );
  }
}

/// Non-intrusive inline banner shown when cached data exists during a network failure.
class NovaOfflineBanner extends StatelessWidget {
  const NovaOfflineBanner({super.key, required this.onRetry, this.message});

  final VoidCallback onRetry;
  final String? message;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    return Container(
      margin: const EdgeInsets.fromLTRB(20, 12, 20, 0),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: NovaColors.warningSoft,
        borderRadius: BorderRadius.circular(NovaRadius.input),
        border: Border.all(color: NovaColors.warning.withValues(alpha: 0.25)),
      ),
      child: Row(
        children: [
          const Icon(Icons.wifi_off_rounded, size: 16, color: NovaColors.warning),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message ?? l10n.offlineBanner,
              style: NovaTypography.bodySmall(
                color: NovaColors.inkPrimary,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
          TextButton(
            onPressed: onRetry,
            style: TextButton.styleFrom(
              foregroundColor: NovaColors.warning,
              minimumSize: const Size(44, 32),
              padding: const EdgeInsets.symmetric(horizontal: 8),
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            ),
            child: Text(l10n.retry, style: const TextStyle(fontSize: 12)),
          ),
        ],
      ),
    );
  }
}

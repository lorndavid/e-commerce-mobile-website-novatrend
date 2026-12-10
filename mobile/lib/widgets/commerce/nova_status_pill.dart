import 'package:flutter/material.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';

/// Semantic dot + pill status indicator used across Orders, Checkout, Receipts, and Admin.
class NovaStatusPill extends StatelessWidget {
  const NovaStatusPill({
    super.key,
    required this.status,
    this.showDot = true,
  });

  final String status;
  final bool showDot;

  static (Color bg, Color fg) colorsFor(String rawStatus) {
    final lower = rawStatus.toLowerCase();
    if (lower == 'paid' ||
        lower == 'approved' ||
        lower == 'delivered' ||
        lower == 'confirmed') {
      return (NovaColors.successSoft, NovaColors.success);
    }
    if (lower == 'pending' ||
        lower == 'pre_auth' ||
        lower == 'pre-auth' ||
        lower == 'processing' ||
        lower == 'packed' ||
        lower == 'shipped') {
      return (NovaColors.infoSoft, NovaColors.info);
    }
    if (lower == 'refunded') {
      return (NovaColors.refundedSoft, NovaColors.refunded);
    }
    if (lower == 'unpaid' || lower == 'partially_refunded') {
      return (NovaColors.warningSoft, NovaColors.warning);
    }
    if (lower == 'cancelled' ||
        lower == 'failed' ||
        lower == 'declined' ||
        lower == 'returned') {
      return (NovaColors.dangerSoft, NovaColors.danger);
    }
    return (NovaColors.bgSurfaceAlt, NovaColors.inkSecondary);
  }

  static String formatLabel(String raw) {
    final words = raw.replaceAll('_', ' ').trim().split(RegExp(r'\s+'));
    return words
        .where((w) => w.isNotEmpty)
        .map((w) => '${w[0].toUpperCase()}${w.substring(1).toLowerCase()}')
        .join(' ');
  }

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = colorsFor(status);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4.5),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(NovaRadius.pill),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (showDot) ...[
            Container(
              width: 5.5,
              height: 5.5,
              decoration: BoxDecoration(color: fg, shape: BoxShape.circle),
            ),
            const SizedBox(width: 5),
          ],
          Text(
            NovaStrings.of(context).statusLabel(status),
            style: TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w600,
              letterSpacing: 0.15,
              color: fg,
              height: 1.1,
            ),
          ),
        ],
      ),
    );
  }
}

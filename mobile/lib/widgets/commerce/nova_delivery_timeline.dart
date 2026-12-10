import 'package:flutter/material.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
import 'nova_status_pill.dart';

/// Connected vertical fulfillment timeline rail with semantic status icons & colors.
class NovaDeliveryTimeline extends StatelessWidget {
  const NovaDeliveryTimeline({super.key, required this.entries});

  final List<OrderTimelineEntry> entries;

  static IconData _iconFor(String status) {
    switch (status.toLowerCase()) {
      case 'delivered':
        return Icons.check_rounded;
      case 'shipped':
        return Icons.local_shipping_outlined;
      case 'packed':
        return Icons.inventory_2_outlined;
      case 'processing':
      case 'confirmed':
        return Icons.autorenew_rounded;
      case 'cancelled':
      case 'failed':
      case 'declined':
        return Icons.close_rounded;
      case 'refunded':
      case 'returned':
        return Icons.undo_rounded;
      default:
        return Icons.schedule_rounded;
    }
  }

  @override
  Widget build(BuildContext context) {
    if (entries.isEmpty) return const SizedBox.shrink();

    return Column(
      children: [
        for (var i = 0; i < entries.length; i++)
          _TimelineRow(
            entry: entries[i],
            isFirst: i == 0,
            isLast: i == entries.length - 1,
            icon: _iconFor(entries[i].toStatus),
          ),
      ],
    );
  }
}

class _TimelineRow extends StatelessWidget {
  const _TimelineRow({
    required this.entry,
    required this.isFirst,
    required this.isLast,
    required this.icon,
  });

  final OrderTimelineEntry entry;
  final bool isFirst;
  final bool isLast;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = NovaStatusPill.colorsFor(entry.toStatus);
    final isActive = isLast;

    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            width: 26,
            child: Column(
              children: [
                if (!isFirst)
                  Container(width: 1.5, height: 6, color: NovaColors.borderStrong),
                Container(
                  width: 24,
                  height: 24,
                  decoration: BoxDecoration(
                    color: isActive ? fg : bg,
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: isActive ? fg : fg.withValues(alpha: 0.35),
                      width: 1.2,
                    ),
                  ),
                  child: Icon(
                    icon,
                    size: 13,
                    color: isActive ? Colors.white : fg,
                  ),
                ),
                if (!isLast)
                  Expanded(
                    child: Container(
                      width: 1.5,
                      margin: const EdgeInsets.symmetric(vertical: 2),
                      color: NovaColors.borderStrong,
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(bottom: isLast ? 2 : 16, top: isFirst ? 2 : 5),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          NovaStrings.of(context).statusLabel(entry.toStatus),
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: isActive ? fg : NovaColors.inkPrimary,
                          ),
                        ),
                      ),
                      Text(
                        formatOrderTimestamp(entry.timestamp),
                        style: NovaTypography.caption(
                          color: NovaColors.inkMuted,
                        ).copyWith(fontFeatures: NovaTypography.tabular),
                      ),
                    ],
                  ),
                  if (entry.comment != null &&
                      entry.comment!.trim().isNotEmpty) ...[
                    const SizedBox(height: 3),
                    Text(
                      cleanCatalogLabel(entry.comment),
                      style: NovaTypography.bodySmall(
                        color: NovaColors.inkSecondary,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

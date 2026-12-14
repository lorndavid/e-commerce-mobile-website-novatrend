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

  static IconData _iconFor(OrderTimelineEntry entry, bool isFirst) {
    final lowerComment = (entry.comment ?? '').toLowerCase();
    final lowerStatus = entry.toStatus.toLowerCase();
    if (lowerComment.contains('payment verified') ||
        lowerComment.contains('aba payway') &&
            lowerComment.contains('verified')) {
      return Icons.verified_rounded;
    }
    switch (lowerStatus) {
      case 'delivered':
      case 'completed':
        return Icons.check_rounded;
      case 'shipped':
        return Icons.local_shipping_outlined;
      case 'packed':
        return Icons.inventory_2_outlined;
      case 'processing':
      case 'confirmed':
        return Icons.autorenew_rounded;
      case 'cancelled':
      case 'canceled':
      case 'failed':
      case 'declined':
        return Icons.close_rounded;
      case 'refunded':
      case 'returned':
        return Icons.undo_rounded;
      default:
        return isFirst
            ? Icons.receipt_long_outlined
            : Icons.schedule_rounded;
    }
  }

  static (String title, String? comment, Color bg, Color fg) _presentEntry(
    NovaStrings l10n,
    OrderTimelineEntry entry,
    bool isFirst,
  ) {
    final rawComment = cleanCatalogLabel(entry.comment);
    final lowerComment = rawComment.toLowerCase();
    final lowerStatus = entry.toStatus.toLowerCase();

    // Backend often stores `pending` as the order_status on both initial placement
    // and ABA PayWay payment verification. Present human-readable milestones so
    // the customer never sees duplicate "Pending" rows or internal warehouse jargon.
    if (lowerComment.contains('payment verified') ||
        (lowerComment.contains('aba payway') &&
            lowerComment.contains('verified'))) {
      return (
        l10n.timelinePaymentVerified,
        rawComment,
        NovaColors.successSoft,
        NovaColors.success,
      );
    }

    if (lowerStatus == 'pending' &&
        (isFirst ||
            lowerComment.contains('order placed') ||
            lowerComment.contains('inventory reserved'))) {
      final cleanNote = lowerComment.contains('fefo')
          ? l10n.timelineStockReservedNote
          : rawComment;
      return (
        l10n.timelinePlaced,
        cleanNote,
        NovaColors.greenSoft,
        NovaColors.greenPrimary,
      );
    }

    final (bg, fg) = NovaStatusPill.colorsFor(entry.toStatus);
    return (
      l10n.statusLabel(entry.toStatus),
      rawComment.isEmpty ? null : rawComment,
      bg,
      fg,
    );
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
            icon: _iconFor(entries[i], i == 0),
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
    final l10n = NovaStrings.of(context);
    final (title, note, bg, fg) = NovaDeliveryTimeline._presentEntry(
      l10n,
      entry,
      isFirst,
    );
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
                  Container(
                    width: 1.5,
                    height: 6,
                    color: NovaColors.borderStrong,
                  ),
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
              padding: EdgeInsets.only(
                bottom: isLast ? 2 : 16,
                top: isFirst ? 2 : 5,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: Text(
                          title,
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: isActive ? fg : NovaColors.inkPrimary,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        formatOrderTimestamp(entry.timestamp),
                        style: NovaTypography.caption(
                          color: NovaColors.inkMuted,
                        ).copyWith(fontFeatures: NovaTypography.tabular),
                      ),
                    ],
                  ),
                  if (note != null && note.isNotEmpty) ...[
                    const SizedBox(height: 3),
                    Text(
                      note,
                      style: NovaTypography.bodySmall(
                        color: NovaColors.inkSecondary,
                        isKhmer: l10n.isKhmer,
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

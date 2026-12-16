import 'package:flutter/material.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
import '../../widgets/nova_widgets.dart';

/// Orders operations tab for `AdminHubScreen` with pull-to-refresh and
/// status transition menu actions.
class AdminOrdersTab extends StatelessWidget {
  const AdminOrdersTab({
    super.key,
    required this.orders,
    required this.onRefresh,
    required this.onUpdateOrderStatus,
  });

  final List<OrderRecord> orders;
  final Future<void> Function() onRefresh;
  final void Function(OrderRecord order, String nextStatus) onUpdateOrderStatus;

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      color: NovaColors.greenPrimary,
      onRefresh: onRefresh,
      child: orders.isEmpty
          ? LayoutBuilder(
              builder: (_, constraints) => SingleChildScrollView(
                physics: const AlwaysScrollableScrollPhysics(),
                child: ConstrainedBox(
                  constraints: BoxConstraints(minHeight: constraints.maxHeight),
                  child: const Center(
                    child: Padding(
                      padding: EdgeInsets.all(24),
                      child: Text(
                        'No orders recorded yet.',
                        textAlign: TextAlign.center,
                      ),
                    ),
                  ),
                ),
              ),
            )
          : ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: orders.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (_, i) {
                final ord = orders[i];
                return Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: NovaColors.border),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              ord.orderNumber,
                              style: const TextStyle(
                                fontFamily: 'monospace',
                                fontWeight: FontWeight.w700,
                                color: NovaColors.greenPrimary,
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            '\$${ord.grandTotal} ${ord.currency}',
                            style: const TextStyle(fontWeight: FontWeight.w800),
                          ),
                        ],
                      ),
                      const SizedBox(height: 3),
                      Text(
                        [
                          ord.customerName,
                          formatOrderTimestamp(ord.placedAt),
                          if (ord.deliveryProviderName != null &&
                              ord.deliveryProviderName!.isNotEmpty)
                            '${ord.deliveryProviderName} (\$${ord.shippingFee})',
                        ].join(' • '),
                        style: const TextStyle(
                          fontSize: 12,
                          color: NovaColors.inkSecondary,
                        ),
                      ),
                      const SizedBox(height: 10),
                      SizedBox(
                        width: double.infinity,
                        child: Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          alignment: WrapAlignment.spaceBetween,
                          children: [
                            Wrap(
                              spacing: 8,
                              runSpacing: 6,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                NovaStatusPill(status: ord.paymentStatus),
                                NovaStatusPill(status: ord.orderStatus),
                              ],
                            ),
                            Wrap(
                              spacing: 6,
                              runSpacing: 6,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                if (ord.orderStatus.toLowerCase() == 'pending') ...[
                                  FilledButton(
                                    style: FilledButton.styleFrom(
                                      backgroundColor: NovaColors.greenPrimary,
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 10,
                                        vertical: 6,
                                      ),
                                      minimumSize: const Size(0, 32),
                                      textStyle: const TextStyle(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                    onPressed: () =>
                                        onUpdateOrderStatus(ord, 'confirmed'),
                                    child: const Text('Confirm'),
                                  ),
                                  const SizedBox(width: 6),
                                  OutlinedButton(
                                    style: OutlinedButton.styleFrom(
                                      foregroundColor: NovaColors.danger,
                                      side: const BorderSide(
                                        color: NovaColors.danger,
                                      ),
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 10,
                                        vertical: 6,
                                      ),
                                      minimumSize: const Size(0, 32),
                                      textStyle: const TextStyle(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                    onPressed: () =>
                                        onUpdateOrderStatus(ord, 'cancelled'),
                                    child: const Text('Cancel'),
                                  ),
                                  const SizedBox(width: 6),
                                ],
                                PopupMenuButton<String>(
                                  onSelected: (status) =>
                                      onUpdateOrderStatus(ord, status),
                                  itemBuilder: (_) {
                                    const allowedMap = <String, List<String>>{
                                      'pending': ['confirmed', 'cancelled'],
                                      'confirmed': ['processing', 'cancelled'],
                                      'processing': ['packed', 'cancelled'],
                                      'packed': ['shipped', 'cancelled'],
                                      'shipped': ['delivered', 'returned'],
                                      'delivered': ['returned'],
                                    };
                                    final choices =
                                        allowedMap[ord.orderStatus.toLowerCase()] ??
                                            const <String>[];
                                    if (choices.isEmpty) {
                                      return const [
                                        PopupMenuItem(
                                          enabled: false,
                                          value: 'none',
                                          child: Text('No further transitions'),
                                        ),
                                      ];
                                    }
                                    return [
                                      for (final next in choices)
                                        PopupMenuItem(
                                          value: next,
                                          child: Text(
                                            'Mark ${next[0].toUpperCase()}${next.substring(1)}',
                                          ),
                                        ),
                                    ];
                                  },
                                  child: const Chip(
                                    label: Text(
                                      'Status',
                                      style: TextStyle(fontSize: 11.5),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),
    );
  }
}

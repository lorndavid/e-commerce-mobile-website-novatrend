import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';

/// Opens the ABA PayWay gateway transaction list sheet (max 3-day range).
Future<void> showPayWayGatewayListSheet(BuildContext context) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.white,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
    ),
    builder: (_) => const PayWayGatewayListSheet(),
  );
}

/// Bottom sheet browsing ABA PayWay `transaction-list-2` (max 3-day range, 50 req/min).
class PayWayGatewayListSheet extends StatefulWidget {
  const PayWayGatewayListSheet({super.key});

  @override
  State<PayWayGatewayListSheet> createState() => _PayWayGatewayListSheetState();
}

class _PayWayGatewayListSheetState extends State<PayWayGatewayListSheet> {
  static const List<String> _statuses = [
    '',
    'APPROVED',
    'PENDING',
    'DECLINED',
    'REFUNDED',
    'CANCELLED',
  ];

  int _daysWindow = 1; // 1 = Today, 2 = 2 days, 3 = 3 days (ABA maximum)
  String _statusFilter = '';
  bool _loading = true;
  String? _error;
  PayWayGatewayListResponse? _response;

  @override
  void initState() {
    super.initState();
    _fetch();
  }

  Future<void> _fetch() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final repo = context.read<AppState>().repository;
    try {
      final now = DateTime.now();
      final fromDay = DateTime(now.year, now.month, now.day)
          .subtract(Duration(days: _daysWindow - 1));
      final toDay = DateTime(now.year, now.month, now.day, 23, 59, 59);
      final fmt = DateFormat('yyyy-MM-dd HH:mm:ss');

      final res = await repo.getAdminPayWayTransactions(
        fromDate: fmt.format(fromDay),
        toDate: fmt.format(toDay),
        status: _statusFilter.isEmpty ? null : _statusFilter,
        page: 1,
        pagination: 40,
      );
      if (!mounted) return;
      setState(() => _response = res);
    } catch (e) {
      if (mounted) setState(() => _error = cleanCatalogLabel(e.toString()));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final response = _response;

    return DraggableScrollableSheet(
      initialChildSize: 0.78,
      minChildSize: 0.5,
      maxChildSize: 0.94,
      expand: false,
      builder: (_, scrollCtrl) {
        return Column(
          children: [
            const SizedBox(height: 10),
            Container(
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: NovaColors.border,
                borderRadius: BorderRadius.circular(99),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 12, 10, 6),
              child: Row(
                children: [
                  const AbaKhqrBadge(size: 34),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'ABA Gateway Transactions',
                          style: NovaTheme.display(fontSize: 16),
                        ),
                        const Text(
                          'transaction-list-2 • Max 3 days • 50 req/min',
                          style: TextStyle(
                            fontSize: 11,
                            color: NovaColors.inkMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    tooltip: l10n.refresh,
                    icon: const Icon(Icons.refresh_rounded),
                    onPressed: _loading ? null : _fetch,
                  ),
                ],
              ),
            ),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
              child: Row(
                children: [
                  for (final days in const [1, 2, 3])
                    Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: ChoiceChip(
                        label: Text(days == 1 ? 'Today' : 'Last $days Days'),
                        selected: _daysWindow == days,
                        labelStyle: TextStyle(
                          fontSize: 11.5,
                          color: _daysWindow == days
                              ? Colors.white
                              : NovaColors.inkPrimary,
                        ),
                        onSelected: (_) {
                          setState(() => _daysWindow = days);
                          _fetch();
                        },
                      ),
                    ),
                  const SizedBox(width: 6),
                  for (final st in _statuses)
                    Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: ChoiceChip(
                        label: Text(st.isEmpty ? l10n.all : st),
                        selected: _statusFilter == st,
                        selectedColor: NovaColors.abaBlue,
                        labelStyle: TextStyle(
                          fontSize: 11,
                          color: _statusFilter == st
                              ? Colors.white
                              : NovaColors.inkPrimary,
                        ),
                        onSelected: (_) {
                          setState(() => _statusFilter = st);
                          _fetch();
                        },
                      ),
                    ),
                ],
              ),
            ),
            const Divider(height: 12),
            Expanded(
              child: _loading
                  ? const Center(
                      child: CircularProgressIndicator(color: NovaColors.abaBlue),
                    )
                  : _error != null
                      ? NovaErrorView(message: _error!, onRetry: _fetch)
                      : (response == null || response.items.isEmpty)
                          ? const Center(
                              child: Padding(
                                padding: EdgeInsets.all(24),
                                child: Text(
                                  'No ABA PayWay transactions found for this range.',
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    fontSize: 13,
                                    color: NovaColors.inkSecondary,
                                  ),
                                ),
                              ),
                            )
                          : ListView.separated(
                              controller: scrollCtrl,
                              padding: const EdgeInsets.fromLTRB(16, 6, 16, 24),
                              itemCount: response.items.length,
                              separatorBuilder: (_, _) => const SizedBox(height: 8),
                              itemBuilder: (_, idx) {
                                final item = response.items[idx];
                                return Container(
                                  padding: const EdgeInsets.all(12),
                                  decoration: BoxDecoration(
                                    color: NovaColors.bgSecondary,
                                    borderRadius: BorderRadius.circular(14),
                                    border: Border.all(color: NovaColors.border),
                                  ),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        children: [
                                          Expanded(
                                            child: Text(
                                              item.transactionId,
                                              style: const TextStyle(
                                                fontFamily: 'monospace',
                                                fontWeight: FontWeight.w700,
                                                fontSize: 13,
                                              ),
                                            ),
                                          ),
                                          const SizedBox(width: 8),
                                          Text(
                                            '${item.totalAmount} ${item.originalCurrency}',
                                            style: const TextStyle(
                                              fontWeight: FontWeight.w800,
                                              fontSize: 13.5,
                                            ),
                                          ),
                                        ],
                                      ),
                                      const SizedBox(height: 4),
                                      Text(
                                        [
                                          if (item.paymentType != null) item.paymentType!,
                                          if (item.bankName != null) item.bankName!,
                                          if (item.apv != null) 'APV ${item.apv}',
                                          if (item.transactionDate != null)
                                            item.transactionDate!,
                                        ].join(' • '),
                                        style: const TextStyle(
                                          fontSize: 11.5,
                                          color: NovaColors.inkSecondary,
                                        ),
                                      ),
                                      const SizedBox(height: 6),
                                      Wrap(
                                        spacing: 8,
                                        runSpacing: 6,
                                        crossAxisAlignment: WrapCrossAlignment.center,
                                        children: [
                                          NovaStatusPill(status: item.paymentStatus),
                                          if (item.refundAmount != '0.00')
                                            Text(
                                              'Refunded: ${item.refundAmount}',
                                              style: const TextStyle(
                                                fontSize: 11,
                                                color: NovaColors.danger,
                                                fontWeight: FontWeight.w600,
                                              ),
                                            ),
                                        ],
                                      ),
                                    ],
                                  ),
                                );
                              },
                            ),
            ),
          ],
        );
      },
    );
  }
}

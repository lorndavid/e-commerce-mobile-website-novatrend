import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';
import '../../models/cart_order_models.dart';
import '../../models/user_admin_models.dart';
import '../../widgets/nova_widgets.dart';

/// Live KPI overview tab for `AdminHubScreen`, showing summary metrics,
/// pending ABA PayWay checkouts, and recently verified paid payments.
class AdminKpisTab extends StatelessWidget {
  const AdminKpisTab({
    super.key,
    required this.dashboard,
    required this.fxInfo,
    required this.syncingPaymentId,
    required this.closingPaymentId,
    required this.refundingPaymentId,
    required this.onRefresh,
    required this.onOpenGatewayList,
    required this.onSyncPayment,
    required this.onClosePayment,
    required this.onRefundPayment,
    required this.onInspectPaymentDetail,
  });

  final AdminDashboardData dashboard;
  final AbaExchangeRateInfo? fxInfo;
  final int? syncingPaymentId;
  final int? closingPaymentId;
  final int? refundingPaymentId;
  final Future<void> Function() onRefresh;
  final VoidCallback onOpenGatewayList;
  final ValueChanged<int> onSyncPayment;
  final ValueChanged<PendingAbaPaymentSummary> onClosePayment;
  final ValueChanged<RecentPaidPaymentSummary> onRefundPayment;
  final void Function(int paymentId, String orderLabel) onInspectPaymentDetail;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final isKhmer = l10n.isKhmer;
    final fx = fxInfo;
    final d = dashboard;

    return RefreshIndicator(
      color: NovaColors.greenPrimary,
      onRefresh: onRefresh,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
            decoration: BoxDecoration(
              color: NovaColors.greenSoft,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              children: [
                const Icon(
                  Icons.sensors_rounded,
                  size: 16,
                  color: NovaColors.greenPrimary,
                ),
                const SizedBox(width: 8),
                const Expanded(
                  child: Text(
                    'Live Sync (5s) — Shared with Web Admin',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: NovaColors.greenPrimary,
                    ),
                  ),
                ),
                if (fx != null) ...[
                  const SizedBox(width: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 3,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      '1 USD = ${NumberFormat('#,##0', 'en_US').format(fx.usdToKhrRate.round())} ៛',
                      style: const TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w700,
                        color: NovaColors.abaNavy,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              style: OutlinedButton.styleFrom(
                foregroundColor: NovaColors.abaNavy,
                side: const BorderSide(color: NovaColors.abaBorder),
                backgroundColor: NovaColors.abaSoft,
              ),
              onPressed: onOpenGatewayList,
              icon: const Icon(Icons.receipt_long_rounded, size: 17),
              label: const Text(
                'Open ABA Gateway Transaction List (3-Day)',
                textAlign: TextAlign.center,
                softWrap: true,
              ),
            ),
          ),
          const SizedBox(height: 14),
          LayoutBuilder(
            builder: (context, constraints) {
              final cols = constraints.maxWidth >= 600 ? 3 : 2;
              final aspectRatio = isKhmer
                  ? (cols == 3 ? 1.42 : 1.32)
                  : (cols == 3 ? 1.55 : 1.52);
              return GridView.count(
                crossAxisCount: cols,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                crossAxisSpacing: 10,
                mainAxisSpacing: 10,
                childAspectRatio: aspectRatio,
                children: [
                  _KpiTile(
                    label: l10n.kpiPaidRevenue,
                    value: '\$${d.totalRevenueUsd}',
                    icon: Icons.payments_outlined,
                    accentColor: NovaColors.greenPrimary,
                    isKhmer: isKhmer,
                  ),
                  _KpiTile(
                    label: l10n.kpiTotalOrders,
                    value: '${d.totalOrders}',
                    icon: Icons.shopping_bag_outlined,
                    accentColor: NovaColors.inkPrimary,
                    isKhmer: isKhmer,
                  ),
                  _KpiTile(
                    label: l10n.kpiPendingAba,
                    value: '${d.pendingAbaPaymentsCount}',
                    icon: Icons.schedule_rounded,
                    accentColor: d.pendingAbaPaymentsCount > 0
                        ? NovaColors.abaBlue
                        : NovaColors.inkSecondary,
                    isKhmer: isKhmer,
                  ),
                  _KpiTile(
                    label: l10n.kpiVerifiedAba,
                    value: '${d.paidAbaOrdersCount}',
                    icon: Icons.verified_outlined,
                    accentColor: NovaColors.success,
                    isKhmer: isKhmer,
                  ),
                  _KpiTile(
                    label: l10n.kpiActiveProducts,
                    value: '${d.activeProducts}',
                    icon: Icons.spa_outlined,
                    accentColor: NovaColors.greenSecondary,
                    isKhmer: isKhmer,
                  ),
                  _KpiTile(
                    label: l10n.kpiLowStock,
                    value: '${d.lowStockVariantsCount}',
                    icon: Icons.inventory_2_outlined,
                    accentColor: d.lowStockVariantsCount > 0
                        ? NovaColors.warning
                        : NovaColors.inkSecondary,
                    isKhmer: isKhmer,
                  ),
                ],
              );
            },
          ),
          const SizedBox(height: 20),
          Text(
            'PENDING ABA PAYWAY PAYMENTS',
            style: NovaTheme.display(fontSize: 15),
          ),
          const SizedBox(height: 10),
          if (d.pendingAbaPayments.isEmpty)
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: NovaColors.bgSecondary,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: NovaColors.border),
              ),
              child: const Text(
                'No open ABA PayWay checkouts awaiting verification.',
                style: TextStyle(fontSize: 12.5, color: NovaColors.inkSecondary),
              ),
            )
          else
            for (final payment in d.pendingAbaPayments)
              _PendingAbaPaymentCard(
                payment: payment,
                isSyncing: syncingPaymentId == payment.id,
                isClosing: closingPaymentId == payment.id,
                detailLabel: l10n.abaDetailLabel,
                closeLabel: l10n.close,
                isKhmer: isKhmer,
                onSync: () => onSyncPayment(payment.id),
                onDetail: () => onInspectPaymentDetail(
                  payment.id,
                  payment.orderNumber ?? '#${payment.orderId}',
                ),
                onClose: () => onClosePayment(payment),
              ),
          if (d.recentPaidPayments.isNotEmpty) ...[
            const SizedBox(height: 18),
            Text(
              'RECENTLY VERIFIED PAID',
              style: NovaTheme.display(fontSize: 15),
            ),
            const SizedBox(height: 10),
            for (final paid in d.recentPaidPayments)
              _RecentPaidPaymentCard(
                payment: paid,
                isRefunding: refundingPaymentId == paid.id,
                detailLabel: l10n.abaDetailLabel,
                isKhmer: isKhmer,
                onDetail: () => onInspectPaymentDetail(
                  paid.id,
                  paid.orderNumber ?? '#${paid.orderId}',
                ),
                onRefund: () => onRefundPayment(paid),
              ),
          ],
        ],
      ),
    );
  }
}

class _PendingAbaPaymentCard extends StatelessWidget {
  const _PendingAbaPaymentCard({
    required this.payment,
    required this.isSyncing,
    required this.isClosing,
    required this.detailLabel,
    required this.closeLabel,
    required this.isKhmer,
    required this.onSync,
    required this.onDetail,
    required this.onClose,
  });

  final PendingAbaPaymentSummary payment;
  final bool isSyncing;
  final bool isClosing;
  final String detailLabel;
  final String closeLabel;
  final bool isKhmer;
  final VoidCallback onSync;
  final VoidCallback onDetail;
  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    final localizedBtnStyle = TextStyle(
      fontSize: 11.5,
      height: isKhmer ? 1.3 : null,
    );
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: NovaColors.abaBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      payment.orderNumber ?? '#${payment.orderId}',
                      style: const TextStyle(
                        fontFamily: 'monospace',
                        fontWeight: FontWeight.w700,
                        fontSize: 13.5,
                      ),
                    ),
                    Text(
                      '${payment.customerName ?? 'Guest'} • \$${payment.amount} ${payment.currency}',
                      style: const TextStyle(
                        fontSize: 12,
                        color: NovaColors.inkSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              NovaStatusPill(status: payment.status),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              OutlinedButton.icon(
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(0, 34),
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                ),
                onPressed: isSyncing ? null : onSync,
                icon: isSyncing
                    ? const SizedBox(
                        width: 12,
                        height: 12,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.sync, size: 14, color: NovaColors.abaBlue),
                label: const Text('Sync', style: TextStyle(fontSize: 11.5)),
              ),
              OutlinedButton.icon(
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(0, 34),
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                ),
                onPressed: onDetail,
                icon: const Icon(
                  Icons.info_outline,
                  size: 14,
                  color: NovaColors.abaNavy,
                ),
                label: Text(detailLabel, style: localizedBtnStyle),
              ),
              OutlinedButton.icon(
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(0, 34),
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                  foregroundColor: NovaColors.danger,
                  side: BorderSide(
                    color: NovaColors.danger.withValues(alpha: 0.35),
                  ),
                ),
                onPressed: isClosing ? null : onClose,
                icon: isClosing
                    ? const SizedBox(
                        width: 12,
                        height: 12,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: NovaColors.danger,
                        ),
                      )
                    : const Icon(Icons.cancel_outlined, size: 14),
                label: Text(closeLabel, style: localizedBtnStyle),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _RecentPaidPaymentCard extends StatelessWidget {
  const _RecentPaidPaymentCard({
    required this.payment,
    required this.isRefunding,
    required this.detailLabel,
    required this.isKhmer,
    required this.onDetail,
    required this.onRefund,
  });

  final RecentPaidPaymentSummary payment;
  final bool isRefunding;
  final String detailLabel;
  final bool isKhmer;
  final VoidCallback onDetail;
  final VoidCallback onRefund;

  @override
  Widget build(BuildContext context) {
    final methodLabel = payment.paymentMethod == 'aba_payway'
        ? 'ABA PayWay'
        : payment.paymentMethod.toUpperCase();
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: NovaColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      payment.orderNumber ?? '#${payment.orderId}',
                      style: const TextStyle(
                        fontFamily: 'monospace',
                        fontWeight: FontWeight.w700,
                        color: NovaColors.greenPrimary,
                      ),
                    ),
                    Text(
                      '$methodLabel${payment.apv != null ? ' • APV ${payment.apv}' : ''}',
                      style: const TextStyle(
                        fontSize: 12,
                        color: NovaColors.inkSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Text(
                '\$${payment.amount}',
                style: const TextStyle(fontWeight: FontWeight.w800),
              ),
            ],
          ),
          if (payment.paymentMethod == 'aba_payway') ...[
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 6,
              children: [
                OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(0, 32),
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                  ),
                  onPressed: onDetail,
                  icon: const Icon(
                    Icons.receipt_outlined,
                    size: 14,
                    color: NovaColors.abaNavy,
                  ),
                  label: Text(
                    detailLabel,
                    style: TextStyle(
                      fontSize: 11.5,
                      height: isKhmer ? 1.3 : null,
                    ),
                  ),
                ),
                OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(0, 32),
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                    foregroundColor: NovaColors.danger,
                    side: BorderSide(
                      color: NovaColors.danger.withValues(alpha: 0.35),
                    ),
                  ),
                  onPressed: isRefunding ? null : onRefund,
                  icon: isRefunding
                      ? const SizedBox(
                          width: 12,
                          height: 12,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: NovaColors.danger,
                          ),
                        )
                      : const Icon(Icons.undo_rounded, size: 14),
                  label: const Text('Refund', style: TextStyle(fontSize: 11.5)),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _KpiTile extends StatelessWidget {
  const _KpiTile({
    required this.label,
    required this.value,
    required this.icon,
    required this.isKhmer,
    this.accentColor = NovaColors.greenPrimary,
  });

  final String label;
  final String value;
  final IconData icon;
  final bool isKhmer;
  final Color accentColor;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: NovaColors.bgMain,
        borderRadius: BorderRadius.circular(NovaRadius.card),
        border: Border.all(color: NovaColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 28,
                height: 28,
                decoration: BoxDecoration(
                  color: accentColor.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(NovaRadius.sm),
                ),
                child: Icon(icon, size: 15, color: accentColor),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  label,
                  maxLines: 2,
                  softWrap: true,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontFamily: isKhmer
                        ? NovaTypography.khmerFamily
                        : NovaTypography.sansFamily,
                    fontFamilyFallback: NovaTypography.khmerFallback,
                    fontSize: 11.5,
                    fontWeight: FontWeight.w500,
                    height: isKhmer ? 1.3 : 1.2,
                    color: NovaColors.inkSecondary,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Flexible(
            child: FittedBox(
              fit: BoxFit.scaleDown,
              alignment: Alignment.centerLeft,
              child: Text(
                value,
                maxLines: 1,
                style: NovaTypography.price(
                  fontSize: 21,
                  fontWeight: FontWeight.w700,
                  color: accentColor,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

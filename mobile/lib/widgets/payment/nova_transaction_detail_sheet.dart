import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../core/animations/app_motion.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
import '../commerce/nova_status_pill.dart';
import '../common/nova_sheet_chrome.dart';
import '../common/nova_skeleton.dart';
import 'nova_aba_badge.dart';

/// Reusable on-demand ABA PayWay Transaction Detail bottom sheet (`transaction-detail` API).
/// Strictly called on explicit user tap (ABA hard rate limit: 10 requests/minute).
Future<void> showPayWayTransactionDetailSheet(
  BuildContext context, {
  required String orderLabel,
  required Future<PayWayTransactionDetail> Function() loader,
}) async {
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: NovaColors.bgMain,
    shape: const RoundedRectangleBorder(borderRadius: NovaRadius.sheetTop),
    builder: (sheetCtx) {
      return DraggableScrollableSheet(
        initialChildSize: 0.68,
        minChildSize: 0.44,
        maxChildSize: 0.92,
        expand: false,
        builder: (_, scrollCtrl) {
          return Column(
            children: [
              NovaSheetHeader(
                title: 'ABA Transaction Details',
                subtitle: orderLabel,
                leading: const AbaKhqrBadge(size: 38),
                onClose: () => Navigator.of(sheetCtx).pop(),
              ),
              Expanded(
                child: FutureBuilder<PayWayTransactionDetail>(
                  future: loader(),
                  builder: (ctx, snapshot) {
                    if (snapshot.connectionState == ConnectionState.waiting) {
                      return NovaShimmer(
                        child: ListView(
                          controller: scrollCtrl,
                          padding: const EdgeInsets.all(20),
                          children: const [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                NovaSkeletonBox(width: 84, height: 24, radius: 999),
                                NovaSkeletonBox(width: 110, height: 26, radius: 6),
                              ],
                            ),
                            SizedBox(height: 18),
                            NovaSkeletonBox(
                              width: double.infinity,
                              height: 220,
                              radius: NovaRadius.card,
                            ),
                          ],
                        ),
                      );
                    }
                    return ListView(
                      controller: scrollCtrl,
                      padding: const EdgeInsets.fromLTRB(20, 18, 20, 28),
                      children: [
                        if (snapshot.hasError)
                          Container(
                            padding: const EdgeInsets.all(14),
                            decoration: BoxDecoration(
                              color: NovaColors.dangerSoft,
                              borderRadius: BorderRadius.circular(NovaRadius.input),
                              border: Border.all(
                                color: NovaColors.danger.withValues(alpha: 0.25),
                              ),
                            ),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Icon(
                                  Icons.error_outline_rounded,
                                  size: 18,
                                  color: NovaColors.danger,
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Text(
                                    cleanCatalogLabel(snapshot.error.toString()),
                                    style: NovaTypography.bodySmall(
                                      color: NovaColors.inkPrimary,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          )
                        else if (snapshot.hasData)
                          _PayWayDetailBody(detail: snapshot.data!),
                      ],
                    );
                  },
                ),
              ),
            ],
          );
        },
      );
    },
  );
}

class _PayWayDetailBody extends StatelessWidget {
  const _PayWayDetailBody({required this.detail});

  final PayWayTransactionDetail detail;

  Widget _kv(
    BuildContext context,
    String label,
    String? value, {
    bool mono = false,
    bool copyable = false,
  }) {
    if (value == null || value.trim().isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: 11),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          SizedBox(
            width: 132,
            child: Text(
              label,
              style: NovaTypography.bodySmall(color: NovaColors.inkSecondary),
            ),
          ),
          Expanded(
            child: Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                Flexible(
                  child: Text(
                    value,
                    textAlign: TextAlign.right,
                    style: mono
                        ? NovaTypography.mono(fontSize: 12.5)
                        : const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: NovaColors.inkPrimary,
                            fontFeatures: NovaTypography.tabular,
                          ),
                  ),
                ),
                if (copyable) ...[
                  const SizedBox(width: 6),
                  InkWell(
                    borderRadius: BorderRadius.circular(6),
                    onTap: () async {
                      NovaMotion.hapticSelection();
                      await Clipboard.setData(ClipboardData(text: value));
                      if (!context.mounted) return;
                      ScaffoldMessenger.of(context)
                        ..hideCurrentSnackBar()
                        ..showSnackBar(
                          SnackBar(
                            content: Text('Copied $label'),
                            duration: const Duration(seconds: 1),
                          ),
                        );
                    },
                    child: const Padding(
                      padding: EdgeInsets.all(3),
                      child: Icon(
                        Icons.copy_rounded,
                        size: 13.5,
                        color: NovaColors.inkMuted,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final ccy = detail.paymentCurrency ??
        detail.originalCurrency ??
        detail.localCurrency ??
        'USD';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            NovaStatusPill(status: detail.paymentStatus),
            if (detail.totalAmount != null || detail.localAmount != null)
              Text(
                '${detail.totalAmount ?? detail.localAmount} $ccy',
                style: NovaTypography.price(
                  fontSize: 21,
                  fontWeight: FontWeight.w700,
                  color: NovaColors.abaNavy,
                ),
              ),
          ],
        ),
        const SizedBox(height: 16),
        Container(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 6),
          decoration: BoxDecoration(
            color: NovaColors.bgSoft,
            borderRadius: BorderRadius.circular(NovaRadius.card),
            border: Border.all(color: NovaColors.border),
          ),
          child: Column(
            children: [
              _kv(context, 'Transaction ID', detail.tranId,
                  mono: true, copyable: true),
              _kv(context, 'Approval Code (APV)', detail.apv,
                  mono: true, copyable: true),
              _kv(context, 'Payment Type', detail.paymentType),
              _kv(context, 'Bank Name', detail.bankName),
              _kv(context, 'Bank Ref', detail.bankRef, mono: true),
              _kv(context, 'Payer Account', detail.payerAccount, mono: true),
              _kv(context, 'Card Source', detail.cardSource),
              _kv(
                context,
                'Original Amount',
                detail.originalAmount != null
                    ? '${detail.originalAmount} ${detail.originalCurrency ?? ccy}'
                    : null,
              ),
              _kv(
                context,
                'Paid Amount',
                detail.paymentAmount != null
                    ? '${detail.paymentAmount} ${detail.paymentCurrency ?? ccy}'
                    : null,
              ),
              if (detail.discountAmount != null &&
                  detail.discountAmount != '0.00')
                _kv(context, 'Discount', '-${detail.discountAmount} $ccy'),
              if (detail.refundAmount != null && detail.refundAmount != '0.00')
                _kv(context, 'Total Refunded', '${detail.refundAmount} $ccy'),
              _kv(context, 'Gateway Date', detail.transactionDate),
            ],
          ),
        ),
        if (detail.transactionOperations.isNotEmpty) ...[
          const SizedBox(height: 20),
          Text(
            'Operation history',
            style: NovaTypography.bodySmall(
              color: NovaColors.inkSecondary,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 10),
          for (final op in detail.transactionOperations)
            Container(
              margin: const EdgeInsets.only(bottom: 8),
              padding: const EdgeInsets.all(13),
              decoration: BoxDecoration(
                color: NovaColors.bgMain,
                borderRadius: BorderRadius.circular(NovaRadius.input),
                border: Border.all(color: NovaColors.border),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          NovaStatusPill.formatLabel(
                            op['status']?.toString() ?? 'Operation',
                          ),
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: NovaColors.inkPrimary,
                          ),
                        ),
                        if (op['transaction_date'] != null) ...[
                          const SizedBox(height: 2),
                          Text(
                            op['transaction_date'].toString(),
                            style: NovaTypography.caption(),
                          ),
                        ],
                      ],
                    ),
                  ),
                  if (op['amount'] != null)
                    Text(
                      '${op['amount']} $ccy',
                      style: NovaTypography.price(
                        fontSize: 13.5,
                        color: NovaColors.abaNavy,
                      ),
                    ),
                ],
              ),
            ),
        ],
        if (detail.rateLimitNote != null &&
            detail.rateLimitNote!.isNotEmpty) ...[
          const SizedBox(height: 12),
          Text(
            detail.rateLimitNote!,
            style: NovaTypography.caption(color: NovaColors.inkMuted),
          ),
        ],
      ],
    );
  }
}

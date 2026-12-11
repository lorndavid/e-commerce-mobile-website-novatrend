import 'package:flutter/material.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';
import '../../models/cart_order_models.dart';
import '../../widgets/nova_widgets.dart';
import 'checkout_section_widgets.dart';

/// Step 2 payment method selector for ABA KHQR and Cash on Delivery (COD).
class CheckoutPaymentSection extends StatelessWidget {
  const CheckoutPaymentSection({
    super.key,
    required this.selectedMethod,
    required this.disabled,
    required this.onSelectMethod,
  });

  final String selectedMethod;
  final bool disabled;
  final ValueChanged<String> onSelectMethod;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    return CheckoutSectionCard(
      stepLabel: l10n.stepPaymentTitle,
      stepLabelColor: NovaColors.inkPrimary,
      backgroundColor: NovaColors.bgMain,
      child: Column(
        children: [
          _PaymentOptionCard(
            selected: selectedMethod == 'aba_payway',
            disabled: disabled,
            isKhmer: l10n.isKhmer,
            accentColor: NovaColors.abaBlue,
            selectedTint: NovaColors.abaSoft,
            leading: const AbaKhqrBadge(size: 44),
            title: l10n.payAbaKhqrTitle,
            subtitle: l10n.payAbaKhqrSubtitle,
            badgeText: 'KHQR',
            onTap: () => onSelectMethod('aba_payway'),
          ),
          const SizedBox(height: 12),
          _PaymentOptionCard(
            selected: selectedMethod == 'cod',
            disabled: disabled,
            isKhmer: l10n.isKhmer,
            accentColor: NovaColors.greenPrimary,
            selectedTint: NovaColors.greenSoft,
            leading: Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: NovaColors.greenSoft,
                borderRadius: BorderRadius.circular(11),
              ),
              child: const Icon(
                Icons.payments_outlined,
                color: NovaColors.greenPrimary,
                size: 21,
              ),
            ),
            title: l10n.payCodTitle,
            subtitle: l10n.payCodSubtitle,
            onTap: () => onSelectMethod('cod'),
          ),
        ],
      ),
    );
  }
}

/// Restrained inline recovery panel rendered after an active ABA KHQR modal
/// is dismissed or returns a non-terminal verification status.
class CheckoutPayWayStatusPanel extends StatelessWidget {
  const CheckoutPayWayStatusPanel({
    super.key,
    required this.order,
    required this.stage,
    required this.closingTransaction,
    required this.onOpenKhqr,
    required this.onVerifyStatus,
    required this.onPrepareFreshSession,
    required this.onCloseTransaction,
    required this.onViewReceipt,
    this.verificationResult,
    this.errorMessage,
  });

  final OrderRecord order;
  final CheckoutPayWayStage stage;
  final bool closingTransaction;
  final PayWayVerificationResult? verificationResult;
  final String? errorMessage;
  final VoidCallback onOpenKhqr;
  final VoidCallback onVerifyStatus;
  final VoidCallback onPrepareFreshSession;
  final VoidCallback onCloseTransaction;
  final VoidCallback onViewReceipt;

  static final _buttonShape = RoundedRectangleBorder(
    borderRadius: BorderRadius.circular(14),
  );

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final isOpening = stage == CheckoutPayWayStage.opening;
    final isPending = stage == CheckoutPayWayStage.pending;
    final isVerifying = stage == CheckoutPayWayStage.verifying;
    final isApproved = stage == CheckoutPayWayStage.approved;
    final isProblem = stage == CheckoutPayWayStage.cancelled ||
        stage == CheckoutPayWayStage.declined ||
        stage == CheckoutPayWayStage.error;

    if (isOpening) {
      return SizedBox(
        width: double.infinity,
        child: ElevatedButton.icon(
          style: ElevatedButton.styleFrom(
            backgroundColor: NovaColors.abaBlue,
            disabledBackgroundColor: NovaColors.abaBlue.withValues(alpha: 0.88),
            disabledForegroundColor: Colors.white,
            minimumSize: const Size(0, 46),
            shape: _buttonShape,
          ),
          onPressed: null,
          icon: const Icon(Icons.qr_code_2_rounded, size: 18),
          label: Text(
            '${l10n.openAbaKhqr}...',
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.center,
          ),
        ),
      );
    }

    if (isApproved) {
      return Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: NovaColors.greenSoft,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: NovaColors.greenPrimary.withValues(alpha: 0.25),
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const Icon(
                  Icons.check_circle_outline_rounded,
                  size: 18,
                  color: NovaColors.greenPrimary,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    l10n.paymentApprovedToast,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: NovaColors.greenPrimary,
                    ),
                  ),
                ),
              ],
            ),
            if (verificationResult?.apv != null) ...[
              const SizedBox(height: 6),
              Text(
                '${l10n.approvalCodeLabel}: ${verificationResult!.apv}',
                style: const TextStyle(
                  fontFamily: 'monospace',
                  fontSize: 11.5,
                  color: NovaColors.inkSecondary,
                ),
              ),
            ],
            const SizedBox(height: 12),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                minimumSize: const Size(0, 44),
                shape: _buttonShape,
              ),
              onPressed: onViewReceipt,
              child: const Text('View Order Receipt'),
            ),
          ],
        ),
      );
    }

    final problemTitle = switch (stage) {
      CheckoutPayWayStage.cancelled => 'Payment Cancelled',
      CheckoutPayWayStage.declined => 'Payment Declined',
      _ => 'Payment Verification Error',
    };
    final problemFallback = switch (stage) {
      CheckoutPayWayStage.declined => l10n.paymentDeclinedFallback,
      _ => l10n.paymentCancelledFallback,
    };

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: NovaColors.bgMain,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: NovaColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (isPending || isVerifying) ...[
            Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                Container(
                  width: 30,
                  height: 30,
                  decoration: BoxDecoration(
                    color: NovaColors.abaSoft,
                    borderRadius: BorderRadius.circular(NovaRadius.sm),
                    border: Border.all(color: NovaColors.abaBorder),
                  ),
                  alignment: Alignment.center,
                  child: isVerifying
                      ? const SizedBox(
                          width: 14,
                          height: 14,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: NovaColors.abaBlue,
                          ),
                        )
                      : const Icon(
                          Icons.schedule_rounded,
                          size: 16,
                          color: NovaColors.abaBlue,
                        ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        isVerifying
                            ? '${l10n.verifyPaymentStatus}...'
                            : l10n.awaitingPaymentTitle,
                        style: TextStyle(
                          fontSize: 13,
                          height: l10n.isKhmer ? 1.45 : 1.25,
                          fontWeight: FontWeight.w600,
                          color: NovaColors.inkPrimary,
                        ),
                      ),
                      const SizedBox(height: 1),
                      Text(
                        order.orderNumber,
                        style: const TextStyle(
                          fontFamily: 'monospace',
                          fontSize: 11,
                          color: NovaColors.inkSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
          ],
          if (isProblem) ...[
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: NovaColors.dangerSoft,
                borderRadius: BorderRadius.circular(NovaRadius.input),
                border: Border.all(
                  color: NovaColors.danger.withValues(alpha: 0.22),
                ),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(
                    Icons.error_outline_rounded,
                    size: 17,
                    color: NovaColors.danger,
                  ),
                  const SizedBox(width: 9),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          problemTitle,
                          style: const TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w600,
                            color: NovaColors.danger,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          errorMessage ??
                              verificationResult?.message ??
                              problemFallback,
                          style: const TextStyle(
                            fontSize: 12,
                            color: NovaColors.inkPrimary,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
          ],
          ElevatedButton.icon(
            style: ElevatedButton.styleFrom(
              backgroundColor: NovaColors.abaBlue,
              foregroundColor: Colors.white,
              elevation: 0,
              minimumSize: const Size(0, 44),
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
              shape: _buttonShape,
            ),
            onPressed: (isVerifying || closingTransaction) ? null : onOpenKhqr,
            icon: const Icon(Icons.qr_code_2_rounded, size: 18),
            label: Text(
              isPending ? l10n.reopenAbaKhqr : l10n.openAbaKhqr,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              textAlign: TextAlign.center,
            ),
          ),
          const SizedBox(height: 8),
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
              backgroundColor: NovaColors.bgMain,
              foregroundColor: NovaColors.inkPrimary,
              side: const BorderSide(color: NovaColors.border),
              minimumSize: const Size(0, 42),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              shape: _buttonShape,
            ),
            onPressed:
                (isVerifying || closingTransaction) ? null : onVerifyStatus,
            icon: const Icon(Icons.refresh_rounded, size: 16),
            label: Text(
              l10n.verifyPaymentStatus,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 12.5),
            ),
          ),
          if (isProblem) ...[
            const SizedBox(height: 8),
            OutlinedButton(
              style: OutlinedButton.styleFrom(
                backgroundColor: NovaColors.bgSoft,
                foregroundColor: NovaColors.inkPrimary,
                side: const BorderSide(color: NovaColors.border),
                minimumSize: const Size(0, 42),
                padding:
                    const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                shape: _buttonShape,
              ),
              onPressed: closingTransaction ? null : onPrepareFreshSession,
              child: Text(
                l10n.freshSession,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 12.5),
              ),
            ),
          ],
          if (isPending) ...[
            const SizedBox(height: 6),
            Center(
              child: TextButton(
                onPressed: closingTransaction ? null : onCloseTransaction,
                style: TextButton.styleFrom(
                  foregroundColor: NovaColors.danger,
                  minimumSize: const Size(0, 36),
                  padding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  shape: _buttonShape,
                  textStyle: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                child: Text(
                  closingTransaction
                      ? l10n.closingTransaction
                      : l10n.closeTransaction,
                  textAlign: TextAlign.center,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _PaymentOptionCard extends StatelessWidget {
  const _PaymentOptionCard({
    required this.selected,
    required this.disabled,
    required this.isKhmer,
    required this.accentColor,
    required this.selectedTint,
    required this.leading,
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.badgeText,
  });

  final bool selected;
  final bool disabled;
  final bool isKhmer;
  final Color accentColor;
  final Color selectedTint;
  final Widget leading;
  final String title;
  final String subtitle;
  final String? badgeText;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Opacity(
      opacity: disabled ? 0.62 : 1.0,
      child: InkWell(
        borderRadius: BorderRadius.circular(NovaRadius.productCard),
        onTap: disabled ? null : onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          curve: Curves.easeOutCubic,
          padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 14),
          decoration: BoxDecoration(
            color: selected ? selectedTint.withValues(alpha: 0.58) : NovaColors.bgMain,
            borderRadius: BorderRadius.circular(NovaRadius.productCard),
            border: Border.all(
              color: selected ? accentColor : NovaColors.border,
              width: selected ? 1.6 : 1,
            ),
            boxShadow: selected ? NovaShadows.subtle : NovaShadows.none,
          ),
          child: Row(
            children: [
              leading,
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            title,
                            style: TextStyle(
                              fontSize: 14.5,
                              height: isKhmer ? 1.45 : 1.25,
                              fontWeight: FontWeight.w600,
                              color: NovaColors.inkPrimary,
                            ),
                          ),
                        ),
                        if (badgeText != null) ...[
                          const SizedBox(width: 7),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 7,
                              vertical: 2,
                            ),
                            decoration: BoxDecoration(
                              color: accentColor.withValues(alpha: 0.1),
                              borderRadius: BorderRadius.circular(NovaRadius.pill),
                            ),
                            child: Text(
                              badgeText!,
                              style: TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.w700,
                                color: accentColor,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: TextStyle(
                        fontSize: 12.5,
                        height: isKhmer ? 1.5 : 1.35,
                        color: NovaColors.inkSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              AnimatedContainer(
                duration: const Duration(milliseconds: 180),
                width: 24,
                height: 24,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: selected ? accentColor : Colors.transparent,
                  border: Border.all(
                    color: selected ? accentColor : NovaColors.borderStrong,
                    width: 1.5,
                  ),
                ),
                child: selected
                    ? const Icon(
                        Icons.check_rounded,
                        size: 14,
                        color: Colors.white,
                      )
                    : null,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

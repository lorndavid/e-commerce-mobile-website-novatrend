import 'package:flutter/material.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';

/// In-memory stage of an active ABA PayWay KHQR checkout session.
enum CheckoutPayWayStage {
  ready,
  opening,
  pending,
  verifying,
  approved,
  cancelled,
  declined,
  error,
}

/// Three-step progress indicator tracking Shipping, Payment, and Summary.
class CheckoutStepIndicator extends StatelessWidget {
  const CheckoutStepIndicator({
    super.key,
    required this.currentStep,
    this.completed = false,
  });

  final int currentStep;
  final bool completed;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final labels = [
      l10n.stepShippingShort,
      l10n.stepPaymentShort,
      l10n.stepSummaryShort,
    ];

    return LayoutBuilder(
      builder: (context, constraints) {
        final compact = constraints.maxWidth < 420;
        return Container(
          padding: EdgeInsets.symmetric(
            horizontal: compact ? 12 : 16,
            vertical: 13,
          ),
          decoration: BoxDecoration(
            color: NovaColors.bgMain,
            borderRadius: BorderRadius.circular(NovaRadius.card),
            border: Border.all(color: NovaColors.border),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              for (var i = 0; i < labels.length; i++) ...[
                if (compact)
                  Flexible(
                    child: _StepItem(
                      number: i + 1,
                      label: labels[i],
                      isDone: completed || currentStep > i + 1,
                      isCurrent: !completed && currentStep == i + 1,
                      compact: true,
                      isKhmer: l10n.isKhmer,
                    ),
                  )
                else
                  _StepItem(
                    number: i + 1,
                    label: labels[i],
                    isDone: completed || currentStep > i + 1,
                    isCurrent: !completed && currentStep == i + 1,
                    compact: false,
                    isKhmer: l10n.isKhmer,
                  ),
                if (i < labels.length - 1)
                  if (compact)
                    AnimatedContainer(
                      duration: const Duration(milliseconds: 220),
                      width: 14,
                      height: 1.5,
                      margin: const EdgeInsets.symmetric(horizontal: 4),
                      decoration: BoxDecoration(
                        color: (completed || currentStep > i + 1)
                            ? NovaColors.greenPrimary.withValues(alpha: 0.45)
                            : NovaColors.border,
                        borderRadius: BorderRadius.circular(NovaRadius.pill),
                      ),
                    )
                  else
                    Expanded(
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 220),
                        height: 1.5,
                        margin: const EdgeInsets.symmetric(horizontal: 10),
                        decoration: BoxDecoration(
                          color: (completed || currentStep > i + 1)
                              ? NovaColors.greenPrimary.withValues(alpha: 0.45)
                              : NovaColors.border,
                          borderRadius: BorderRadius.circular(NovaRadius.pill),
                        ),
                      ),
                    ),
              ],
            ],
          ),
        );
      },
    );
  }
}

class _StepItem extends StatelessWidget {
  const _StepItem({
    required this.number,
    required this.label,
    required this.isDone,
    required this.isCurrent,
    required this.compact,
    required this.isKhmer,
  });

  final int number;
  final String label;
  final bool isDone;
  final bool isCurrent;
  final bool compact;
  final bool isKhmer;

  @override
  Widget build(BuildContext context) {
    final badgeSize = compact ? 22.0 : 26.0;
    final labelText = Text(
      label,
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
      style: TextStyle(
        fontSize: compact ? 11.5 : 12.5,
        height: isKhmer ? 1.4 : 1.25,
        fontWeight: isCurrent || isDone ? FontWeight.w600 : FontWeight.w500,
        color: isDone
            ? NovaColors.greenPrimary
            : isCurrent
                ? NovaColors.inkPrimary
                : NovaColors.inkSecondary,
      ),
    );

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        AnimatedContainer(
          duration: const Duration(milliseconds: 220),
          width: badgeSize,
          height: badgeSize,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: (isDone || isCurrent)
                ? NovaColors.greenPrimary
                : NovaColors.bgSoft,
            border: (!isDone && !isCurrent)
                ? Border.all(color: NovaColors.borderStrong)
                : null,
            boxShadow: isCurrent
                ? [
                    BoxShadow(
                      color: NovaColors.greenPrimary.withValues(alpha: 0.14),
                      spreadRadius: 3,
                    ),
                  ]
                : null,
          ),
          alignment: Alignment.center,
          child: isDone
              ? Icon(
                  Icons.check_rounded,
                  size: compact ? 12.5 : 14,
                  color: Colors.white,
                )
              : Text(
                  '$number',
                  style: TextStyle(
                    fontSize: compact ? 10.5 : 11.5,
                    fontWeight: FontWeight.w700,
                    color: isCurrent ? Colors.white : NovaColors.inkSecondary,
                    fontFeatures: NovaTypography.tabular,
                  ),
                ),
        ),
        SizedBox(width: compact ? 5 : 7),
        if (compact) Flexible(child: labelText) else labelText,
      ],
    );
  }
}

/// Hairline-bordered card shared across each numbered checkout step.
class CheckoutSectionCard extends StatelessWidget {
  const CheckoutSectionCard({
    super.key,
    required this.stepLabel,
    required this.child,
    this.backgroundColor = Colors.white,
    this.stepLabelColor = NovaColors.inkPrimary,
    this.trailingHeader,
  });

  final String stepLabel;
  final Widget child;
  final Color backgroundColor;
  final Color stepLabelColor;
  final Widget? trailingHeader;

  @override
  Widget build(BuildContext context) {
    final isKhmer = NovaStrings.of(context).isKhmer;
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: BorderRadius.circular(NovaRadius.card),
        border: Border.all(color: NovaColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  stepLabel,
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    letterSpacing: isKhmer ? 0 : -0.1,
                    height: isKhmer ? 1.45 : 1.25,
                    color: stepLabelColor,
                  ),
                ),
              ),
              if (trailingHeader != null) ...[
                const SizedBox(width: 10),
                trailingHeader!,
              ],
            ],
          ),
          const SizedBox(height: 16),
          child,
        ],
      ),
    );
  }
}

/// Top breadcrumb and editorial title header rendered above the step indicator.
class CheckoutPageHeader extends StatelessWidget {
  const CheckoutPageHeader({
    super.key,
    required this.isDesktopWide,
    required this.onTapBag,
  });

  final bool isDesktopWide;
  final VoidCallback onTapBag;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: 6,
          runSpacing: 2,
          children: [
            GestureDetector(
              onTap: onTapBag,
              child: Text(
                l10n.navBag,
                style: const TextStyle(
                  fontSize: 12,
                  color: NovaColors.inkSecondary,
                ),
              ),
            ),
            const Text(
              '/',
              style: TextStyle(
                fontSize: 12,
                color: NovaColors.inkMuted,
              ),
            ),
            Text(
              l10n.checkoutTitle,
              style: const TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: NovaColors.inkPrimary,
              ),
            ),
          ],
        ),
        const SizedBox(height: 6),
        Text(
          l10n.checkoutTitle,
          style: NovaTheme.display(
            fontSize: isDesktopWide ? 24 : 21,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 12),
        const Divider(height: 1, color: NovaColors.border),
      ],
    );
  }
}

/// Compact inline progress or error banner shown below the step indicator.
class CheckoutStatusBanner extends StatelessWidget {
  const CheckoutStatusBanner._({
    required this.message,
    required this.isError,
  });

  factory CheckoutStatusBanner.loading(String message) =>
      CheckoutStatusBanner._(message: message, isError: false);

  factory CheckoutStatusBanner.error(String message) =>
      CheckoutStatusBanner._(message: message, isError: true);

  final String message;
  final bool isError;

  @override
  Widget build(BuildContext context) {
    if (!isError) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
        decoration: BoxDecoration(
          color: NovaColors.abaSoft,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: NovaColors.abaBlue.withValues(alpha: 0.22)),
        ),
        child: Row(
          children: [
            const SizedBox(
              width: 15,
              height: 15,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: NovaColors.abaBlue,
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                message,
                style: const TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  color: NovaColors.abaBlue,
                ),
              ),
            ),
          ],
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: NovaColors.dangerSoft,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: NovaColors.danger.withValues(alpha: 0.3)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(
            Icons.error_outline_rounded,
            color: NovaColors.danger,
            size: 18,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Unable to prepare checkout',
                  style: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600,
                    color: NovaColors.danger,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  message,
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
    );
  }
}

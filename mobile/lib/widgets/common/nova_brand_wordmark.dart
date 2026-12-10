import 'package:flutter/material.dart';
import '../../core/theme/app_theme.dart';

/// Refined editorial NOVATREND SKIN wordmark with minimal botanical dot/leaf mark.
class NovaBrandWordmark extends StatelessWidget {
  const NovaBrandWordmark({
    super.key,
    this.compact = false,
    this.light = false,
    this.showSubtitle = true,
  });

  final bool compact;
  final bool light;
  final bool showSubtitle;

  @override
  Widget build(BuildContext context) {
    final fg = light ? Colors.white : NovaColors.inkPrimary;
    final accent =
        light ? Colors.white.withValues(alpha: 0.78) : NovaColors.greenPrimary;

    return Semantics(
      label: 'NovaTrend Skin',
      child: FittedBox(
        fit: BoxFit.scaleDown,
        alignment: Alignment.centerLeft,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            Container(
              width: compact ? 7 : 8,
              height: compact ? 7 : 8,
              decoration: BoxDecoration(
                color: accent,
                borderRadius: const BorderRadius.only(
                  topLeft: Radius.circular(6),
                  bottomRight: Radius.circular(6),
                  topRight: Radius.circular(1.5),
                  bottomLeft: Radius.circular(1.5),
                ),
              ),
            ),
            SizedBox(width: compact ? 7 : 8),
            Text(
              'NOVATREND',
              style: NovaTypography.wordmark(
                fontSize: compact ? 18 : 22,
                color: fg,
                letterSpacing: compact ? 2.1 : 2.6,
                fontWeight: FontWeight.w700,
              ),
            ),
            if (showSubtitle && !compact) ...[
              const SizedBox(width: 6),
              Container(
                width: 1,
                height: 12,
                color: light
                    ? Colors.white.withValues(alpha: 0.35)
                    : NovaColors.borderStrong,
              ),
              const SizedBox(width: 6),
              Text(
                'SKIN',
                style: NovaTypography.eyebrow(
                  fontSize: 9.5,
                  color: accent,
                ).copyWith(letterSpacing: 2.0, fontWeight: FontWeight.w600),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

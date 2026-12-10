import 'package:flutter/material.dart';
import '../../core/theme/app_theme.dart';

/// Official split-tone ABA' / KHQR payment badge.
/// Preserves exact ABA Navy (#004466) and Bakong Red (#E1232E) brand identity.
class AbaKhqrBadge extends StatelessWidget {
  const AbaKhqrBadge({super.key, this.size = 44});

  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: NovaColors.abaNavy,
        borderRadius: BorderRadius.circular(size * 0.24),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          Expanded(
            flex: 56,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 3),
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: RichText(
                  text: const TextSpan(
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 0.4,
                      color: Colors.white,
                      height: 1.0,
                    ),
                    children: [
                      TextSpan(text: 'ABA'),
                      TextSpan(
                        text: "'",
                        style: TextStyle(color: NovaColors.abaRed),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          Expanded(
            flex: 44,
            child: Container(
              width: double.infinity,
              color: NovaColors.abaRed,
              padding: const EdgeInsets.symmetric(horizontal: 3),
              alignment: Alignment.center,
              child: const FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  'KHQR',
                  style: TextStyle(
                    fontSize: 9.5,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 0.75,
                    color: Colors.white,
                    height: 1.0,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

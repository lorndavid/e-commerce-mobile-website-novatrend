import 'package:flutter/material.dart';

/// Subtle ambient elevation used only to convey floating hierarchy.
class NovaShadows {
  NovaShadows._();

  static const List<BoxShadow> none = <BoxShadow>[];

  static List<BoxShadow> subtle = [
    BoxShadow(
      color: const Color(0xFF10241A).withValues(alpha: 0.04),
      blurRadius: 14,
      offset: const Offset(0, 4),
    ),
  ];

  static List<BoxShadow> floating = [
    BoxShadow(
      color: const Color(0xFF10241A).withValues(alpha: 0.08),
      blurRadius: 24,
      offset: const Offset(0, 10),
    ),
  ];

  static List<BoxShadow> modal = [
    BoxShadow(
      color: Colors.black.withValues(alpha: 0.16),
      blurRadius: 40,
      offset: const Offset(0, 16),
    ),
  ];

  static List<BoxShadow> khqrCard = [
    BoxShadow(
      color: Colors.black.withValues(alpha: 0.075),
      blurRadius: 22,
      offset: const Offset(0, 8),
    ),
  ];

  static List<BoxShadow> stickyBar = [
    BoxShadow(
      color: const Color(0xFF10241A).withValues(alpha: 0.05),
      blurRadius: 16,
      offset: const Offset(0, -4),
    ),
  ];
}

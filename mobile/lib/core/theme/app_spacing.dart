import 'package:flutter/widgets.dart';

/// Consistent 4px spatial rhythm for NovaTrend Skin.
class NovaSpacing {
  NovaSpacing._();

  static const double xxs = 4;
  static const double xs = 8;
  static const double sm = 12;
  static const double md = 16;
  static const double lg = 20;
  static const double xl = 24;
  static const double xxl = 32;
  static const double xxxl = 40;
  static const double section = 48;

  /// Default mobile horizontal screen gutter (20px).
  static const double screenHorizontal = 20;
  static const double denseHorizontal = 16;

  static const EdgeInsets pagePadding = EdgeInsets.symmetric(horizontal: lg);
  static const EdgeInsets densePadding = EdgeInsets.symmetric(horizontal: md);
}

import 'package:flutter/widgets.dart';

/// Responsive breakpoint definitions covering 360px phones through 1200px+ desktops.
class NovaBreakpoints {
  NovaBreakpoints._();

  static const double phoneSmall = 360;
  static const double phoneStandard = 390;
  static const double compactTablet = 540;
  static const double tablet = 600;
  static const double desktop = 860;
  static const double wide = 1200;

  static bool isCompactPhone(double width) => width < 375;
  static bool isCompactTablet(double width) => width >= compactTablet;
  static bool isTablet(double width) => width >= tablet;
  static bool isDesktop(double width) => width >= desktop;
  static bool isWide(double width) => width >= wide;

  static double horizontalPadding(double width) {
    if (width >= wide) return 32;
    if (width >= desktop) return 28;
    if (width >= tablet) return 24;
    if (width < 375) return 16;
    return 20;
  }

  static int productGridColumns(double width) {
    if (width >= 1080) return 4;
    if (width >= 680) return 3;
    return 2;
  }

  /// Calculates balanced editorial portrait card height for grid layouts
  /// so zero RenderFlex overflow occurs across 360px–1440px and dynamic text scales.
  static double productCardMainAxisExtent(
    double availableWidth, {
    required int columns,
    required double spacing,
    double textScale = 1.0,
    bool isKhmer = false,
  }) {
    final cardWidth = (availableWidth - spacing * (columns - 1)) / columns;
    return productCarouselCardHeight(
      cardWidth,
      textScale: textScale,
      isKhmer: isKhmer,
    );
  }

  /// Shared height calculation for horizontal and grid [NovaProductCard] shelves.
  static double productCarouselCardHeight(
    double cardWidth, {
    double textScale = 1.0,
    bool isKhmer = false,
  }) {
    final imageHeight = cardWidth / 0.90; // crisp clinical portrait ratio
    final scaleFactor = textScale.clamp(1.0, 1.35);
    final infoHeight = 186.0 * scaleFactor + (isKhmer ? 10.0 : 0.0);
    return imageHeight + infoHeight;
  }

  static double maxContentWidth(double width) {
    return width >= wide ? 1240 : 1120;
  }
}

/// Centers content cleanly on tablet & desktop viewports while remaining full-width on phones.
class NovaMaxWidth extends StatelessWidget {
  const NovaMaxWidth({
    super.key,
    required this.child,
    this.maxWidth = 1180,
    this.padding,
  });

  final Widget child;
  final double maxWidth;
  final EdgeInsetsGeometry? padding;

  @override
  Widget build(BuildContext context) {
    Widget inner = SizedBox(
      width: double.infinity,
      child: child,
    );
    if (padding != null) {
      inner = Padding(padding: padding!, child: inner);
    }
    return Align(
      alignment: Alignment.topCenter,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxWidth),
        child: inner,
      ),
    );
  }
}

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Restrained, tactile motion tokens with reduced-motion accessibility support.
class NovaMotion {
  NovaMotion._();

  static const Duration button = Duration(milliseconds: 140);
  static const Duration fast = Duration(milliseconds: 200);
  static const Duration medium = Duration(milliseconds: 240);
  static const Duration sheet = Duration(milliseconds: 290);
  static const Duration page = Duration(milliseconds: 310);
  static const Duration success = Duration(milliseconds: 600);

  static const Curve easeOut = Curves.easeOutCubic;
  static const Curve easeInOut = Curves.easeInOutCubic;
  static const Curve standard = Curves.fastOutSlowIn;

  static bool reduceMotion(BuildContext context) {
    return MediaQuery.maybeDisableAnimationsOf(context) ?? false;
  }

  static Duration duration(BuildContext context, Duration normal) {
    return reduceMotion(context) ? Duration.zero : normal;
  }

  static void hapticSelection() {
    HapticFeedback.selectionClick();
  }

  static void hapticLight() {
    HapticFeedback.lightImpact();
  }

  static void hapticMedium() {
    HapticFeedback.mediumImpact();
  }
}

/// Smooth editorial fade + subtle vertical rise page route.
Route<T> novaFadeSlideRoute<T>(Widget page) {
  return PageRouteBuilder<T>(
    transitionDuration: NovaMotion.page,
    reverseTransitionDuration: NovaMotion.medium,
    pageBuilder: (_, _, _) => page,
    transitionsBuilder: (context, animation, _, child) {
      if (NovaMotion.reduceMotion(context)) return child;
      final curved = CurvedAnimation(
        parent: animation,
        curve: NovaMotion.easeOut,
        reverseCurve: Curves.easeInCubic,
      );
      return FadeTransition(
        opacity: curved,
        child: SlideTransition(
          position: Tween<Offset>(
            begin: const Offset(0, 0.025),
            end: Offset.zero,
          ).animate(curved),
          child: child,
        ),
      );
    },
  );
}

/// Gentle tactile scale wrapper for interactive cards and icon buttons.
class NovaTapScale extends StatefulWidget {
  const NovaTapScale({
    super.key,
    required this.child,
    this.onTap,
    this.scale = 0.975,
    this.haptic = false,
  });

  final Widget child;
  final VoidCallback? onTap;
  final double scale;
  final bool haptic;

  @override
  State<NovaTapScale> createState() => _NovaTapScaleState();
}

class _NovaTapScaleState extends State<NovaTapScale> {
  bool _pressed = false;

  void _setPressed(bool v) {
    if (_pressed == v || widget.onTap == null) return;
    setState(() => _pressed = v);
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTapDown: widget.onTap != null ? (_) => _setPressed(true) : null,
      onTapUp: widget.onTap != null ? (_) => _setPressed(false) : null,
      onTapCancel: () => _setPressed(false),
      onTap: widget.onTap != null
          ? () {
              if (widget.haptic) NovaMotion.hapticSelection();
              widget.onTap!();
            }
          : null,
      child: AnimatedScale(
        scale: _pressed ? widget.scale : 1.0,
        duration: NovaMotion.duration(context, NovaMotion.button),
        curve: NovaMotion.easeOut,
        child: widget.child,
      ),
    );
  }
}

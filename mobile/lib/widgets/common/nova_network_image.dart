import 'package:flutter/material.dart';
import '../../core/theme/app_theme.dart';
import 'nova_skeleton.dart';

/// Network image wrapper with warm shimmer loading backdrop, smooth cross-fade
/// when the first frame decodes, and a calm minimalist botanical fallback.
class NovaNetworkImage extends StatelessWidget {
  const NovaNetworkImage({
    super.key,
    required this.url,
    this.fit = BoxFit.cover,
    this.width,
    this.height,
    this.borderRadius,
    this.backgroundColor = NovaColors.bgSoft,
    this.semanticLabel,
    this.compactFallback = false,
  });

  final String url;
  final BoxFit fit;
  final double? width;
  final double? height;
  final BorderRadius? borderRadius;
  final Color backgroundColor;
  final String? semanticLabel;
  final bool compactFallback;

  @override
  Widget build(BuildContext context) {
    final trimmed = url.trim();
    Widget child = trimmed.isEmpty
        ? _fallback()
        : Image.network(
            trimmed,
            width: width,
            height: height,
            fit: fit,
            semanticLabel: semanticLabel,
            gaplessPlayback: true,
            frameBuilder: (context, img, frame, wasSync) {
              if (wasSync || frame != null) {
                return AnimatedOpacity(
                  opacity: 1.0,
                  duration: const Duration(milliseconds: 220),
                  curve: Curves.easeOut,
                  child: img,
                );
              }
              return _loadingPlaceholder();
            },
            errorBuilder: (_, _, _) => _fallback(),
          );

    if (borderRadius != null) {
      child = ClipRRect(borderRadius: borderRadius!, child: child);
    }
    return child;
  }

  Widget _loadingPlaceholder() {
    return NovaShimmer(
      child: Container(
        width: width,
        height: height,
        color: NovaColors.shimmerBase,
      ),
    );
  }

  Widget _fallback() {
    return Container(
      width: width,
      height: height,
      color: backgroundColor,
      alignment: Alignment.center,
      child: compactFallback
          ? Icon(
              Icons.spa_outlined,
              size: 20,
              color: NovaColors.greenPrimary.withValues(alpha: 0.38),
            )
          : Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.spa_outlined,
                  size: 24,
                  color: NovaColors.greenPrimary.withValues(alpha: 0.34),
                ),
                const SizedBox(height: 5),
                Text(
                  'NOVATREND',
                  style: NovaTypography.wordmark(
                    fontSize: 10.5,
                    color: NovaColors.inkMuted,
                    letterSpacing: 2.0,
                  ),
                ),
              ],
            ),
    );
  }
}

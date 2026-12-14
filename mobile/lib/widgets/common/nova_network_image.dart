import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../../core/theme/app_theme.dart';
import 'nova_skeleton.dart';

/// Network image wrapper backed by persistent disk caching on native platforms
/// (and browser HTTP caching on Web), with a shimmer loading backdrop and a
/// restrained botanical fallback.
class NovaNetworkImage extends StatelessWidget {
  const NovaNetworkImage({
    super.key,
    required this.url,
    this.fit = BoxFit.cover,
    this.alignment = Alignment.center,
    this.width,
    this.height,
    this.borderRadius,
    this.backgroundColor = NovaColors.bgSoft,
    this.semanticLabel,
    this.compactFallback = false,
  });

  /// Uses `cached_network_image` disk caching on non-Web native app builds.
  /// Tests without cache-manager platform channels may override this to `false`.
  static bool useDiskCache = !kIsWeb;

  final String url;
  final BoxFit fit;
  final Alignment alignment;
  final double? width;
  final double? height;
  final BorderRadius? borderRadius;
  final Color backgroundColor;
  final String? semanticLabel;
  final bool compactFallback;

  @override
  Widget build(BuildContext context) {
    final trimmed = url.trim();
    Widget child;
    if (trimmed.isEmpty) {
      child = _fallback();
    } else if (useDiskCache) {
      child = CachedNetworkImage(
        imageUrl: trimmed,
        width: width,
        height: height,
        fit: fit,
        alignment: alignment,
        fadeInDuration: const Duration(milliseconds: 220),
        fadeOutDuration: const Duration(milliseconds: 100),
        placeholder: (_, _) => _loadingPlaceholder(),
        errorWidget: (_, _, _) => _fallback(),
      );
      if (semanticLabel != null && semanticLabel!.isNotEmpty) {
        child = Semantics(image: true, label: semanticLabel, child: child);
      }
    } else {
      child = Image.network(
        trimmed,
        width: width,
        height: height,
        fit: fit,
        alignment: alignment,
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
    }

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

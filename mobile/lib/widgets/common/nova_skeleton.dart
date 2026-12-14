import 'package:flutter/material.dart';
import '../../core/animations/app_motion.dart';
import '../../core/theme/app_theme.dart';

/// Smooth, warm botanical shimmer placeholder built purely with Flutter primitives.
/// Automatically falls back to a calm static tint when reduced motion is enabled.
class NovaShimmer extends StatefulWidget {
  const NovaShimmer({super.key, required this.child});

  final Widget child;

  @override
  State<NovaShimmer> createState() => _NovaShimmerState();
}

class _NovaShimmerState extends State<NovaShimmer>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1450),
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final disable = NovaMotion.reduceMotion(context);
    if (disable) {
      if (_controller.isAnimating) _controller.stop();
    } else if (!_controller.isAnimating) {
      _controller.repeat();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (NovaMotion.reduceMotion(context)) {
      return widget.child;
    }
    return AnimatedBuilder(
      animation: _controller,
      child: widget.child,
      builder: (_, child) {
        final slide = (_controller.value * 2.4) - 0.7;
        return ShaderMask(
          blendMode: BlendMode.srcATop,
          shaderCallback: (bounds) {
            return LinearGradient(
              begin: Alignment(-1.0 + slide, -0.2),
              end: Alignment(0.2 + slide, 0.2),
              colors: const [
                NovaColors.shimmerBase,
                NovaColors.shimmerHighlight,
                NovaColors.shimmerBase,
              ],
              stops: const [0.1, 0.5, 0.9],
            ).createShader(bounds);
          },
          child: child,
        );
      },
    );
  }
}

class NovaSkeletonBox extends StatelessWidget {
  const NovaSkeletonBox({
    super.key,
    this.width,
    this.height,
    this.radius = NovaRadius.sm,
    this.shape = BoxShape.rectangle,
  });

  final double? width;
  final double? height;
  final double radius;
  final BoxShape shape;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        color: NovaColors.shimmerBase,
        shape: shape,
        borderRadius:
            shape == BoxShape.circle ? null : BorderRadius.circular(radius),
      ),
    );
  }
}

class NovaProductCardSkeleton extends StatelessWidget {
  const NovaProductCardSkeleton({super.key, this.width});

  final double? width;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      decoration: BoxDecoration(
        color: NovaColors.bgMain,
        borderRadius: BorderRadius.circular(NovaRadius.productCard),
        border: Border.all(color: NovaColors.border),
      ),
      clipBehavior: Clip.antiAlias,
      child: const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AspectRatio(
            aspectRatio: 0.90,
            child: NovaSkeletonBox(radius: 0),
          ),
          Expanded(
            child: Padding(
              padding: EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  NovaSkeletonBox(width: 58, height: 10, radius: 4),
                  SizedBox(height: 8),
                  NovaSkeletonBox(width: double.infinity, height: 12, radius: 4),
                  SizedBox(height: 5),
                  NovaSkeletonBox(width: 105, height: 12, radius: 4),
                  Spacer(),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          NovaSkeletonBox(width: 54, height: 14, radius: 4),
                          SizedBox(height: 4),
                          NovaSkeletonBox(width: 72, height: 9, radius: 4),
                        ],
                      ),
                      NovaSkeletonBox(width: 34, height: 34, shape: BoxShape.circle),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class NovaProductGridSkeleton extends StatelessWidget {
  const NovaProductGridSkeleton({
    super.key,
    this.itemCount = 6,
    this.columns = 2,
    this.horizontalPadding = 20,
    this.mainAxisExtent = 312,
  });

  final int itemCount;
  final int columns;
  final double horizontalPadding;
  final double mainAxisExtent;

  @override
  Widget build(BuildContext context) {
    return NovaShimmer(
      child: GridView.builder(
        padding: EdgeInsets.fromLTRB(horizontalPadding, 8, horizontalPadding, 24),
        physics: const NeverScrollableScrollPhysics(),
        itemCount: itemCount,
        gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: columns,
          crossAxisSpacing: 12,
          mainAxisSpacing: 14,
          mainAxisExtent: mainAxisExtent,
        ),
        itemBuilder: (_, _) => const NovaProductCardSkeleton(),
      ),
    );
  }
}

class NovaHomeSkeleton extends StatelessWidget {
  const NovaHomeSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    return NovaShimmer(
      child: ListView(
        physics: const NeverScrollableScrollPhysics(),
        padding: const EdgeInsets.only(bottom: 32),
        children: [
          const NovaSkeletonBox(width: double.infinity, height: 420, radius: 0),
          const SizedBox(height: 28),
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                NovaSkeletonBox(width: 96, height: 10, radius: 4),
                SizedBox(height: 6),
                NovaSkeletonBox(width: 150, height: 22, radius: 6),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20),
            child: Row(
              children: [
                Expanded(
                  child: NovaSkeletonBox(
                    height: 152,
                    radius: NovaRadius.card,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: NovaSkeletonBox(
                    height: 152,
                    radius: NovaRadius.card,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 32),
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                NovaSkeletonBox(width: 110, height: 10, radius: 4),
                SizedBox(height: 6),
                NovaSkeletonBox(width: 140, height: 22, radius: 6),
              ],
            ),
          ),
          const SizedBox(height: 16),
          SizedBox(
            height: 318,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              physics: const NeverScrollableScrollPhysics(),
              padding: const EdgeInsets.symmetric(horizontal: 20),
              itemCount: 3,
              separatorBuilder: (_, _) => const SizedBox(width: 12),
              itemBuilder: (_, _) => const NovaProductCardSkeleton(width: 176),
            ),
          ),
        ],
      ),
    );
  }
}

class NovaPdpSkeleton extends StatelessWidget {
  const NovaPdpSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    return NovaShimmer(
      child: ListView(
        physics: const NeverScrollableScrollPhysics(),
        children: const [
          AspectRatio(aspectRatio: 0.92, child: NovaSkeletonBox(radius: 0)),
          Padding(
            padding: EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                NovaSkeletonBox(width: 120, height: 11, radius: 4),
                SizedBox(height: 10),
                NovaSkeletonBox(width: double.infinity, height: 24, radius: 6),
                SizedBox(height: 6),
                NovaSkeletonBox(width: 210, height: 24, radius: 6),
                SizedBox(height: 16),
                NovaSkeletonBox(width: 104, height: 24, radius: 6),
                SizedBox(height: 18),
                NovaSkeletonBox(width: double.infinity, height: 14, radius: 4),
                SizedBox(height: 6),
                NovaSkeletonBox(width: 260, height: 14, radius: 4),
                SizedBox(height: 24),
                Row(
                  children: [
                    NovaSkeletonBox(width: 120, height: 38, radius: 999),
                    SizedBox(width: 8),
                    NovaSkeletonBox(width: 120, height: 38, radius: 999),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class NovaOrderCardSkeleton extends StatelessWidget {
  const NovaOrderCardSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: NovaColors.bgMain,
        borderRadius: BorderRadius.circular(NovaRadius.card),
        border: Border.all(color: NovaColors.border),
      ),
      child: const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              NovaSkeletonBox(width: 148, height: 14, radius: 4),
              NovaSkeletonBox(width: 64, height: 16, radius: 4),
            ],
          ),
          SizedBox(height: 8),
          NovaSkeletonBox(width: 185, height: 11, radius: 4),
          SizedBox(height: 14),
          Row(
            children: [
              NovaSkeletonBox(width: 68, height: 22, radius: 999),
              SizedBox(width: 8),
              NovaSkeletonBox(width: 78, height: 22, radius: 999),
            ],
          ),
        ],
      ),
    );
  }
}

class NovaProfileSkeleton extends StatelessWidget {
  const NovaProfileSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    return NovaShimmer(
      child: Column(
        children: [
          NovaSkeletonBox(
            width: double.infinity,
            height: 108,
            radius: NovaRadius.large,
          ),
          const SizedBox(height: 16),
          NovaSkeletonBox(
            width: double.infinity,
            height: 116,
            radius: NovaRadius.card,
          ),
          const SizedBox(height: 16),
          NovaSkeletonBox(
            width: double.infinity,
            height: 116,
            radius: NovaRadius.card,
          ),
        ],
      ),
    );
  }
}

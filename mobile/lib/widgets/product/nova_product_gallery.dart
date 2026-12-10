import 'package:flutter/material.dart';
import '../../core/animations/app_motion.dart';
import '../../core/theme/app_theme.dart';
import '../common/nova_network_image.dart';

/// Swipeable editorial product image gallery with pinch-to-zoom (`InteractiveViewer`),
/// animated capsule indicators, Hero transition on slide 0, and subtle photo counter.
class NovaProductGallery extends StatefulWidget {
  const NovaProductGallery({
    super.key,
    required this.imageUrls,
    required this.productName,
    this.heroTag,
  });

  final List<String> imageUrls;
  final String productName;
  final String? heroTag;

  @override
  State<NovaProductGallery> createState() => _NovaProductGalleryState();
}

class _NovaProductGalleryState extends State<NovaProductGallery> {
  late final PageController _pageCtrl;
  int _activeIndex = 0;

  @override
  void initState() {
    super.initState();
    _pageCtrl = PageController();
  }

  @override
  void didUpdateWidget(covariant NovaProductGallery oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.imageUrls.firstOrNull != widget.imageUrls.firstOrNull &&
        _pageCtrl.hasClients) {
      _activeIndex = 0;
      _pageCtrl.animateToPage(
        0,
        duration: NovaMotion.medium,
        curve: NovaMotion.easeOut,
      );
    }
  }

  @override
  void dispose() {
    _pageCtrl.dispose();
    super.dispose();
  }

  void _openLightbox(int index) {
    showDialog<void>(
      context: context,
      barrierColor: Colors.black.withValues(alpha: 0.92),
      builder: (ctx) => Stack(
        children: [
          PageView.builder(
            controller: PageController(initialPage: index),
            itemCount: widget.imageUrls.length,
            itemBuilder: (_, i) => InteractiveViewer(
              minScale: 1.0,
              maxScale: 3.5,
              child: Center(
                child: NovaNetworkImage(
                  url: widget.imageUrls[i],
                  fit: BoxFit.contain,
                  backgroundColor: Colors.transparent,
                ),
              ),
            ),
          ),
          Positioned(
            top: MediaQuery.paddingOf(ctx).top + 12,
            right: 16,
            child: Material(
              color: Colors.white.withValues(alpha: 0.16),
              shape: const CircleBorder(),
              child: IconButton(
                tooltip: 'Close zoom view',
                icon: const Icon(Icons.close_rounded, color: Colors.white),
                onPressed: () => Navigator.of(ctx).pop(),
              ),
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final urls = widget.imageUrls;
    final hasMultiple = urls.length > 1;

    return Container(
      color: NovaColors.bgSoft,
      child: Stack(
        fit: StackFit.expand,
        children: [
          PageView.builder(
            controller: _pageCtrl,
            itemCount: urls.length,
            onPageChanged: (i) => setState(() => _activeIndex = i),
            itemBuilder: (_, i) {
              Widget img = GestureDetector(
                onTap: () => _openLightbox(i),
                child: InteractiveViewer(
                  minScale: 1.0,
                  maxScale: 2.5,
                  panEnabled: false,
                  child: NovaNetworkImage(
                    url: urls[i],
                    fit: BoxFit.cover,
                    backgroundColor: NovaColors.bgSoft,
                    semanticLabel: '${widget.productName} photo ${i + 1}',
                  ),
                ),
              );
              if (i == 0 && widget.heroTag != null) {
                img = Hero(tag: widget.heroTag!, child: img);
              }
              return img;
            },
          ),
          if (hasMultiple)
            Positioned(
              left: 0,
              right: 0,
              bottom: 16,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 6,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.88),
                      borderRadius: BorderRadius.circular(NovaRadius.pill),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        for (var i = 0; i < urls.length; i++)
                          AnimatedContainer(
                            duration: NovaMotion.duration(
                              context,
                              NovaMotion.fast,
                            ),
                            curve: NovaMotion.easeOut,
                            margin: const EdgeInsets.symmetric(horizontal: 2.5),
                            width: _activeIndex == i ? 18 : 6,
                            height: 6,
                            decoration: BoxDecoration(
                              color: _activeIndex == i
                                  ? NovaColors.greenPrimary
                                  : NovaColors.borderStrong,
                              borderRadius:
                                  BorderRadius.circular(NovaRadius.pill),
                            ),
                          ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          if (hasMultiple)
            Positioned(
              right: 16,
              bottom: 16,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                decoration: BoxDecoration(
                  color: NovaColors.inkPrimary.withValues(alpha: 0.62),
                  borderRadius: BorderRadius.circular(NovaRadius.pill),
                ),
                child: Text(
                  '${_activeIndex + 1} / ${urls.length}',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    fontFeatures: NovaTypography.tabular,
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

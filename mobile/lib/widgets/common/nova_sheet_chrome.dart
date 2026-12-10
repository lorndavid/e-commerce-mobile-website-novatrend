import 'package:flutter/material.dart';
import '../../core/theme/app_theme.dart';

/// Standardized bottom-sheet grab handle and title header.
class NovaSheetHeader extends StatelessWidget {
  const NovaSheetHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.leading,
    this.trailing,
    this.onClose,
    this.showHandle = true,
  });

  final String title;
  final String? subtitle;
  final Widget? leading;
  final Widget? trailing;
  final VoidCallback? onClose;
  final bool showHandle;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (showHandle)
          Container(
            width: 36,
            height: 4,
            margin: const EdgeInsets.only(top: 10, bottom: 4),
            decoration: BoxDecoration(
              color: NovaColors.borderStrong,
              borderRadius: BorderRadius.circular(99),
            ),
          ),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 10, 12, 12),
          child: Row(
            children: [
              if (leading != null) ...[
                leading!,
                const SizedBox(width: 12),
              ],
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: NovaTypography.headingSmall(),
                    ),
                    if (subtitle != null && subtitle!.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(
                        subtitle!,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: NovaTypography.caption(
                          color: NovaColors.inkSecondary,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              ?trailing,
              if (onClose != null)
                NovaCircleIconButton(
                  icon: Icons.close_rounded,
                  tooltip: 'Close',
                  onTap: onClose,
                ),
            ],
          ),
        ),
        const Divider(height: 1),
      ],
    );
  }
}

/// Accessible circular icon button (minimum 40–44px interactive target).
class NovaCircleIconButton extends StatelessWidget {
  const NovaCircleIconButton({
    super.key,
    required this.icon,
    required this.tooltip,
    this.onTap,
    this.size = 40,
    this.iconSize = 19,
    this.backgroundColor = NovaColors.bgSoft,
    this.iconColor = NovaColors.inkPrimary,
    this.borderColor,
    this.shadows,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback? onTap;
  final double size;
  final double iconSize;
  final Color backgroundColor;
  final Color iconColor;
  final Color? borderColor;
  final List<BoxShadow>? shadows;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: Semantics(
        button: true,
        label: tooltip,
        child: Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            boxShadow: shadows,
          ),
          child: Material(
            color: backgroundColor,
            shape: CircleBorder(
              side: borderColor != null
                  ? BorderSide(color: borderColor!)
                  : BorderSide.none,
            ),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              customBorder: const CircleBorder(),
              onTap: onTap,
              child: Center(
                child: Icon(icon, size: iconSize, color: iconColor),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

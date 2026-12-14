import 'package:flutter/material.dart';
import '../../core/animations/app_motion.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';

/// Refined five-tab bottom navigation bar:
/// - Clean pure-white surface with thin top hairline border
/// - Small emerald top active indicator bar (non-intrusive, zero wasted height)
/// - Elegant icons with subtle active scale transition + haptic selection feedback
/// - Animated Bag count badge
/// - Respects Android system navigation and SafeArea insets
class NovaBottomNavigation extends StatelessWidget {
  const NovaBottomNavigation({
    super.key,
    required this.selectedIndex,
    required this.cartCount,
    required this.isStaff,
    required this.onSelected,
  });

  final int selectedIndex;
  final int cartCount;
  final bool isStaff;
  final ValueChanged<int> onSelected;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final items = [
      _NavItemData(
        icon: Icons.home_outlined,
        activeIcon: Icons.home_rounded,
        label: l10n.navHome,
      ),
      _NavItemData(
        icon: Icons.grid_view_outlined,
        activeIcon: Icons.grid_view_rounded,
        label: l10n.navShop,
      ),
      _NavItemData(
        icon: Icons.shopping_bag_outlined,
        activeIcon: Icons.shopping_bag_rounded,
        label: l10n.navBag,
        badgeCount: cartCount,
      ),
      _NavItemData(
        icon: Icons.receipt_long_outlined,
        activeIcon: Icons.receipt_long_rounded,
        label: l10n.navOrders,
      ),
      _NavItemData(
        icon: isStaff
            ? Icons.admin_panel_settings_outlined
            : Icons.person_outline_rounded,
        activeIcon: isStaff
            ? Icons.admin_panel_settings_rounded
            : Icons.person_rounded,
        label: isStaff ? l10n.navAdmin : l10n.navAccount,
      ),
    ];

    return Container(
      decoration: const BoxDecoration(
        color: NovaColors.bgMain,
        border: Border(top: BorderSide(color: NovaColors.border)),
      ),
      child: SafeArea(
        top: false,
        child: SizedBox(
          height: l10n.isKhmer ? 68 : 62,
          child: Row(
            children: [
              for (var i = 0; i < items.length; i++)
                Expanded(
                  child: _NovaNavTab(
                    data: items[i],
                    selected: selectedIndex == i,
                    isKhmer: l10n.isKhmer,
                    onTap: () {
                      if (selectedIndex != i) {
                        NovaMotion.hapticSelection();
                      }
                      onSelected(i);
                    },
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _NavItemData {
  const _NavItemData({
    required this.icon,
    required this.activeIcon,
    required this.label,
    this.badgeCount = 0,
  });

  final IconData icon;
  final IconData activeIcon;
  final String label;
  final int badgeCount;
}

class _NovaNavTab extends StatelessWidget {
  const _NovaNavTab({
    required this.data,
    required this.selected,
    required this.isKhmer,
    required this.onTap,
  });

  final _NavItemData data;
  final bool selected;
  final bool isKhmer;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final dur = NovaMotion.duration(context, NovaMotion.fast);
    final color = selected ? NovaColors.greenPrimary : NovaColors.inkMuted;

    return Semantics(
      selected: selected,
      button: true,
      label: data.badgeCount > 0
          ? '${data.label}, ${data.badgeCount}'
          : data.label,
      child: InkWell(
        onTap: onTap,
        splashColor: NovaColors.greenSoft.withValues(alpha: 0.6),
        highlightColor: Colors.transparent,
        child: AnimatedContainer(
          duration: dur,
          curve: NovaMotion.easeOut,
          margin: const EdgeInsets.symmetric(horizontal: 3, vertical: 2),
          padding: const EdgeInsets.symmetric(horizontal: 2),
          decoration: BoxDecoration(
            color: selected
                ? NovaColors.greenSoft.withValues(alpha: 0.85)
                : Colors.transparent,
            borderRadius: BorderRadius.circular(NovaRadius.sm),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              // Subtle top emerald hairline indicator
              AnimatedContainer(
                duration: dur,
                curve: NovaMotion.easeOut,
                width: selected ? 20 : 0,
                height: 2,
                margin: const EdgeInsets.only(bottom: 4),
                decoration: BoxDecoration(
                  color: selected ? NovaColors.greenPrimary : Colors.transparent,
                  borderRadius: BorderRadius.circular(99),
                ),
              ),
              AnimatedScale(
                scale: selected ? 1.08 : 1.0,
                duration: dur,
                curve: NovaMotion.easeOut,
                child: Stack(
                  clipBehavior: Clip.none,
                  children: [
                    Icon(
                      selected ? data.activeIcon : data.icon,
                      size: 22,
                      color: color,
                    ),
                    if (data.badgeCount > 0)
                      Positioned(
                        right: -8,
                        top: -5,
                        child: AnimatedSwitcher(
                          duration: dur,
                          transitionBuilder: (child, anim) =>
                              ScaleTransition(scale: anim, child: child),
                          child: Container(
                            key: ValueKey<int>(data.badgeCount),
                            constraints: const BoxConstraints(
                              minWidth: 16,
                              minHeight: 16,
                            ),
                            padding: const EdgeInsets.symmetric(horizontal: 4),
                            decoration: const BoxDecoration(
                              color: NovaColors.greenPrimary,
                              shape: BoxShape.rectangle,
                              borderRadius:
                                  BorderRadius.all(Radius.circular(99)),
                            ),
                            alignment: Alignment.center,
                            child: Text(
                              data.badgeCount > 99 ? '99+' : '${data.badgeCount}',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 9.5,
                                fontWeight: FontWeight.w700,
                                height: 1.0,
                                fontFeatures: [FontFeature.tabularFigures()],
                              ),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 3),
              AnimatedDefaultTextStyle(
                duration: dur,
                style: TextStyle(
                  fontFamily: isKhmer
                      ? NovaTypography.khmerFamily
                      : NovaTypography.sansFamily,
                  fontFamilyFallback: NovaTypography.khmerFallback,
                  fontSize: isKhmer ? 10 : 10.5,
                  fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
                  color: selected
                      ? NovaColors.greenPrimary
                      : NovaColors.inkSecondary,
                  letterSpacing: isKhmer ? 0 : 0.1,
                  height: isKhmer ? 1.35 : 1.15,
                ),
                child: Text(
                  data.label,
                  maxLines: 1,
                  softWrap: false,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

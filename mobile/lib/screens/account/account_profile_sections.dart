import 'package:flutter/material.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/responsive/responsive_layout.dart';
import '../../core/theme/app_theme.dart';
import '../../models/cart_order_models.dart';
import '../../models/catalog_models.dart';
import '../../models/user_admin_models.dart';
import '../../widgets/nova_widgets.dart';

/// Shared soft-botanical rounded icon badge for account and address tiles.
class AccountMenuIconBox extends StatelessWidget {
  const AccountMenuIconBox(this.icon, {super.key});

  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 36,
      height: 36,
      decoration: BoxDecoration(
        color: NovaColors.greenSoft,
        borderRadius: BorderRadius.circular(NovaRadius.button),
      ),
      child: Icon(icon, size: 18, color: NovaColors.greenPrimary),
    );
  }
}

/// Shared flat hairline-framed card grouping account list rows cleanly.
class AccountMenuCard extends StatelessWidget {
  const AccountMenuCard({super.key, required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: NovaColors.bgMain,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(NovaRadius.sm),
        side: const BorderSide(color: NovaColors.border),
      ),
      child: Column(children: children),
    );
  }
}

/// Deep botanical header card displaying the signed-in profile summary.
class AccountProfileCard extends StatelessWidget {
  const AccountProfileCard({super.key, required this.user});

  final UserProfile user;

  @override
  Widget build(BuildContext context) {
    final trimmedName = user.name.trim();
    final initial =
        trimmedName.isNotEmpty ? trimmedName[0].toUpperCase() : 'N';
    final contactLine = [
      if (user.email != null && user.email!.isNotEmpty) user.email!,
      if (user.phone != null && user.phone!.isNotEmpty) user.phone!,
    ].join(' · ');

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: NovaColors.greenDark,
        borderRadius: BorderRadius.circular(NovaRadius.sm),
      ),
      child: Row(
        children: [
          Container(
            width: 56,
            height: 56,
            clipBehavior: Clip.antiAlias,
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.14),
              shape: BoxShape.circle,
              border: Border.all(
                color: Colors.white.withValues(alpha: 0.28),
              ),
            ),
            alignment: Alignment.center,
            child: (user.avatarUrl != null && user.avatarUrl!.isNotEmpty)
                ? NovaNetworkImage(
                    url: user.avatarUrl!,
                    width: 56,
                    height: 56,
                    fit: BoxFit.cover,
                    compactFallback: true,
                    backgroundColor: Colors.white.withValues(alpha: 0.14),
                  )
                : Text(
                    initial,
                    style: NovaTypography.headingLarge(color: Colors.white),
                  ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Flexible(
                      child: Text(
                        user.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: NovaTypography.headingSmall(
                          color: Colors.white,
                        ).copyWith(fontSize: 18.5),
                      ),
                    ),
                    if (user.isStaff) ...[
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 2.5,
                        ),
                        decoration: BoxDecoration(
                          color: NovaColors.abaCyan,
                          borderRadius: BorderRadius.circular(NovaRadius.pill),
                        ),
                        child: const Text(
                          'STAFF',
                          style: TextStyle(
                            fontSize: 9.5,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 0.4,
                            color: NovaColors.abaNavy,
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
                if (contactLine.isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(
                    contactLine,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: Colors.white.withValues(alpha: 0.78),
                      fontSize: 12.5,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Role-gated entry tile opening the staff Admin Console hub.
class AccountAdminConsoleTile extends StatelessWidget {
  const AccountAdminConsoleTile({super.key, required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final isKhmer = l10n.isKhmer;

    return Material(
      color: NovaColors.abaSoft,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(NovaRadius.card),
        side: const BorderSide(color: NovaColors.abaBorder),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(11),
                  border: Border.all(color: NovaColors.abaBorder),
                ),
                child: const Icon(
                  Icons.admin_panel_settings_rounded,
                  color: NovaColors.abaBlue,
                  size: 22,
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      l10n.adminConsoleTitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: NovaTypography.bodyMedium(
                        color: NovaColors.abaNavy,
                        fontWeight: FontWeight.w700,
                        isKhmer: isKhmer,
                      ).copyWith(fontSize: 14.5),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      l10n.adminConsoleSubtitle,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: NovaTypography.bodySmall(
                        color: NovaColors.inkSecondary,
                        isKhmer: isKhmer,
                      ).copyWith(fontSize: 12),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              const Icon(
                Icons.chevron_right_rounded,
                color: NovaColors.abaBlue,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Horizontal preview of saved wishlist products with an empty-state callout.
class AccountWishlistSection extends StatelessWidget {
  const AccountWishlistSection({
    super.key,
    required this.wishlist,
    required this.onOpenProduct,
  });

  final List<WishlistItem> wishlist;
  final ValueChanged<Product> onOpenProduct;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final isKhmer = l10n.isKhmer;
    final textScale = MediaQuery.textScalerOf(context).scale(14) / 14.0;
    final wishlistHeight = NovaBreakpoints.productCarouselCardHeight(
      160,
      textScale: textScale,
      isKhmer: isKhmer,
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                l10n.wishlistTitle,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: NovaTypography.headingSmall(isKhmer: isKhmer),
              ),
            ),
            if (wishlist.isNotEmpty) ...[
              const SizedBox(width: 8),
              Text(
                l10n.itemsCountLabel(wishlist.length),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: NovaTypography.caption(
                  color: NovaColors.inkSecondary,
                  isKhmer: isKhmer,
                ).copyWith(fontFeatures: NovaTypography.tabular),
              ),
            ],
          ],
        ),
        const SizedBox(height: 12),
        if (wishlist.isEmpty)
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 18),
            decoration: BoxDecoration(
              color: NovaColors.bgMain,
              borderRadius: BorderRadius.circular(NovaRadius.card),
              border: Border.all(color: NovaColors.border),
            ),
            child: Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: const BoxDecoration(
                    color: NovaColors.greenSoft,
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(
                    Icons.favorite_border_rounded,
                    size: 19,
                    color: NovaColors.greenPrimary,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        l10n.emptyWishlist,
                        style: NovaTypography.bodyMedium(
                          color: NovaColors.inkPrimary,
                          fontWeight: FontWeight.w600,
                          isKhmer: isKhmer,
                        ).copyWith(fontSize: 13.5),
                      ),
                      const SizedBox(height: 2),
                      const Text(
                        'Tap the heart icon on any formula to save it for later.',
                        style: TextStyle(
                          fontSize: 12,
                          color: NovaColors.inkSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          )
        else
          SizedBox(
            height: wishlistHeight,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: wishlist.length,
              separatorBuilder: (_, _) => const SizedBox(width: 12),
              itemBuilder: (_, i) {
                final prod = wishlist[i].product;
                if (prod == null) return const SizedBox.shrink();
                return NovaProductCard(
                  width: 160,
                  product: prod,
                  heroPrefix: 'acct-wish',
                  onTap: () => onOpenProduct(prod),
                );
              },
            ),
          ),
      ],
    );
  }
}

/// Quick navigation rows for signed-in delivery addresses and order history.
class AccountShortcutsCard extends StatelessWidget {
  const AccountShortcutsCard({
    super.key,
    required this.onOpenAddresses,
    required this.onOpenOrders,
  });

  final VoidCallback onOpenAddresses;
  final VoidCallback onOpenOrders;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final isKhmer = l10n.isKhmer;
    final titleStyle = NovaTypography.bodyMedium(
      fontWeight: FontWeight.w600,
      isKhmer: isKhmer,
    );

    return AccountMenuCard(
      children: [
        ListTile(
          contentPadding: const EdgeInsets.symmetric(
            horizontal: 16,
            vertical: 4,
          ),
          leading: const AccountMenuIconBox(Icons.location_on_outlined),
          title: Text(
            l10n.savedAddresses,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: titleStyle,
          ),
          subtitle: const Text(
            'Manage addresses for faster checkout',
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(fontSize: 12, color: NovaColors.inkSecondary),
          ),
          trailing: const Icon(
            Icons.chevron_right_rounded,
            color: NovaColors.inkMuted,
          ),
          onTap: onOpenAddresses,
        ),
        const Divider(height: 1),
        ListTile(
          contentPadding: const EdgeInsets.symmetric(
            horizontal: 16,
            vertical: 4,
          ),
          leading: const AccountMenuIconBox(Icons.receipt_long_outlined),
          title: Text(
            l10n.orderHistory,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: titleStyle,
          ),
          subtitle: const Text(
            'Track deliveries & view ABA receipts',
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(fontSize: 12, color: NovaColors.inkSecondary),
          ),
          trailing: const Icon(
            Icons.chevron_right_rounded,
            color: NovaColors.inkMuted,
          ),
          onTap: onOpenOrders,
        ),
      ],
    );
  }
}

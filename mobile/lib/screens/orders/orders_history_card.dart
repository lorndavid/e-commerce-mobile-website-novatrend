part of 'orders_screen.dart';

/// Minimalist underline status filter strip matching the Shop tab system.
class _OrderStatusFilterStrip extends StatelessWidget {
  const _OrderStatusFilterStrip({
    required this.selected,
    required this.orders,
    required this.onSelect,
  });

  final String selected;
  final List<OrderRecord> orders;
  final ValueChanged<String> onSelect;

  int _countFor(String key) {
    if (key == 'all') return orders.length;
    return orders.where((o) => _matchesOrderFilter(o, key)).length;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final filters = [
      ('all', l10n.all),
      ('active', l10n.filterActiveOrders),
      ('paid', l10n.statusLabel('paid')),
      ('delivered', l10n.statusLabel('delivered')),
    ];

    return Container(
      decoration: const BoxDecoration(
        border: Border(bottom: BorderSide(color: NovaColors.border)),
      ),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          children: [
            for (var i = 0; i < filters.length; i++) ...[
              if (i > 0) const SizedBox(width: 16),
              _OrderUnderlineTab(
                label: filters[i].$2,
                count: _countFor(filters[i].$1),
                active: selected == filters[i].$1,
                isKhmer: l10n.isKhmer,
                onTap: () {
                  NovaMotion.hapticSelection();
                  onSelect(filters[i].$1);
                },
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _OrderUnderlineTab extends StatelessWidget {
  const _OrderUnderlineTab({
    required this.label,
    required this.count,
    required this.active,
    required this.isKhmer,
    required this.onTap,
  });

  final String label;
  final int count;
  final bool active;
  final bool isKhmer;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(4),
      child: Container(
        padding: const EdgeInsets.only(top: 6, bottom: 10),
        decoration: BoxDecoration(
          border: Border(
            bottom: BorderSide(
              color: active ? NovaColors.greenPrimary : Colors.transparent,
              width: 2,
            ),
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              label,
              style: TextStyle(
                fontFamily: isKhmer
                    ? NovaTypography.khmerFamily
                    : NovaTypography.sansFamily,
                fontFamilyFallback: NovaTypography.khmerFallback,
                fontSize: 13.5,
                fontWeight: active ? FontWeight.w700 : FontWeight.w500,
                color: active
                    ? NovaColors.inkPrimary
                    : NovaColors.inkSecondary,
              ),
            ),
            if (count > 0) ...[
              const SizedBox(width: 5),
              Text(
                '$count',
                style: TextStyle(
                  fontFamily: NovaTypography.sansFamily,
                  fontFeatures: NovaTypography.tabular,
                  fontSize: 11.5,
                  fontWeight: FontWeight.w600,
                  color: active
                      ? NovaColors.greenPrimary
                      : NovaColors.inkMuted,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _OrderHistoryCard extends StatelessWidget {
  const _OrderHistoryCard({
    required this.order,
    required this.formattedTotal,
    required this.onCopyNumber,
    required this.onTrack,
    required this.onOpenDetails,
    this.onOpenAbaDetail,
  });

  final OrderRecord order;
  final String formattedTotal;
  final VoidCallback onCopyNumber;
  final VoidCallback onTrack;
  final VoidCallback onOpenDetails;
  final VoidCallback? onOpenAbaDetail;

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final l10n = NovaStrings.of(context);
    final location = [
      if (order.addressLine1.trim().isNotEmpty) order.addressLine1.trim(),
      if (order.cityProvince.trim().isNotEmpty) order.cityProvince.trim(),
    ].join(', ');
    final paymentLabel =
        order.paymentMethod == 'aba_payway' ? 'ABA KHQR' : 'Cash on Delivery';

    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      decoration: BoxDecoration(
        color: NovaColors.bgMain,
        borderRadius: BorderRadius.circular(NovaRadius.productCard),
        border: Border.all(color: NovaColors.border),
      ),
      clipBehavior: Clip.antiAlias,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onOpenDetails,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Clean Header + Slim 4-stage mini progress bar
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 15, 16, 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        Expanded(
                          child: InkWell(
                            borderRadius: BorderRadius.circular(6),
                            onTap: onCopyNumber,
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Flexible(
                                  child: Text(
                                    order.orderNumber,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: NovaTypography.mono(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w700,
                                      color: NovaColors.greenPrimary,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 6),
                                const Icon(
                                  Icons.copy_rounded,
                                  size: 13.5,
                                  color: NovaColors.inkMuted,
                                ),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Text(
                          formattedTotal,
                          style: NovaTypography.price(
                            fontSize: 15.5,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 5),
                    Text(
                      [
                        formatOrderTimestamp(order.placedAt),
                        paymentLabel,
                        if (order.deliveryProviderName != null &&
                            order.deliveryProviderName!.isNotEmpty)
                          order.deliveryProviderName!,
                      ].join(' · '),
                      style: NovaTypography.caption(
                        color: NovaColors.inkSecondary,
                      ),
                    ),
                    if (location.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Row(
                        children: [
                          const Icon(
                            Icons.location_on_outlined,
                            size: 13,
                            color: NovaColors.inkMuted,
                          ),
                          const SizedBox(width: 4),
                          Expanded(
                            child: Text(
                              location,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: NovaTypography.caption(
                                color: NovaColors.inkSecondary,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                    const SizedBox(height: 11),
                    _MiniOrderProgressBar(orderStatus: order.orderStatus),
                  ],
                ),
              ),

              // Hairline-divided purchased items directly inside card (no box-in-box)
              if (order.items.isNotEmpty) ...[
                const Divider(height: 1, color: NovaColors.border),
                for (var i = 0; i < order.items.take(3).length; i++) ...[
                  if (i > 0)
                    const Divider(
                      height: 1,
                      indent: 16,
                      endIndent: 16,
                      color: NovaColors.border,
                    ),
                  _BoughtOrderItemRow(
                    state: state,
                    item: order.items[i],
                    horizontalPadding: 16,
                    compact: true,
                  ),
                ],
                if (order.items.length > 3)
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    decoration: const BoxDecoration(
                      color: NovaColors.bgSoft,
                      border: Border(top: BorderSide(color: NovaColors.border)),
                    ),
                    child: Text(
                      l10n.moreItemsCount(order.items.length - 3),
                      textAlign: TextAlign.center,
                      style: NovaTypography.caption(
                        color: NovaColors.greenPrimary,
                        fontWeight: FontWeight.w600,
                        isKhmer: l10n.isKhmer,
                      ),
                    ),
                  ),
              ],

              // Crisp bottom footer with clarified status pills & sleek action pills
              Container(
                width: double.infinity,
                decoration: const BoxDecoration(
                  color: NovaColors.bgSoft,
                  border: Border(top: BorderSide(color: NovaColors.border)),
                ),
                padding: const EdgeInsets.fromLTRB(16, 11, 14, 11),
                child: Wrap(
                  spacing: 10,
                  runSpacing: 8,
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    _ClarifiedStatusGroup(
                      paymentStatus: order.paymentStatus,
                      orderStatus: order.orderStatus,
                    ),
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (onOpenAbaDetail != null) ...[
                          _CompactOrderActionChip(
                            label: l10n.abaDetailLabel,
                            icon: Icons.verified_outlined,
                            fg: NovaColors.abaBlue,
                            bg: NovaColors.abaSoft,
                            border: NovaColors.abaBorder,
                            onTap: onOpenAbaDetail!,
                          ),
                          const SizedBox(width: 8),
                        ],
                        _CompactOrderActionChip(
                          label: l10n.trackBtn,
                          icon: Icons.local_shipping_outlined,
                          fg: NovaColors.greenPrimary,
                          bg: NovaColors.greenSoft,
                          border: NovaColors.greenPrimary.withValues(alpha: 0.22),
                          onTap: onTrack,
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _MiniOrderProgressBar extends StatelessWidget {
  const _MiniOrderProgressBar({required this.orderStatus});

  final String orderStatus;

  @override
  Widget build(BuildContext context) {
    if (_OrderProgressStepper.isTerminalIssue(orderStatus)) {
      final (_, fg) = NovaStatusPill.colorsFor(orderStatus);
      return Container(
        height: 3,
        width: double.infinity,
        decoration: BoxDecoration(
          color: fg.withValues(alpha: 0.45),
          borderRadius: BorderRadius.circular(NovaRadius.pill),
        ),
      );
    }

    final current = _OrderProgressStepper.stageIndex(orderStatus);
    return Row(
      children: [
        for (var i = 0; i < 4; i++) ...[
          if (i > 0) const SizedBox(width: 4),
          Expanded(
            child: Container(
              height: 3,
              decoration: BoxDecoration(
                color: i <= current
                    ? NovaColors.greenPrimary
                    : NovaColors.border,
                borderRadius: BorderRadius.circular(NovaRadius.pill),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

class _CompactOrderActionChip extends StatelessWidget {
  const _CompactOrderActionChip({
    required this.label,
    required this.icon,
    required this.fg,
    required this.bg,
    required this.border,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final Color fg;
  final Color bg;
  final Color border;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: bg,
      shape: StadiumBorder(side: BorderSide(color: border)),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 13.5, color: fg),
              const SizedBox(width: 5),
              Text(
                label,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: fg,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _BoughtOrderItemRow extends StatelessWidget {
  const _BoughtOrderItemRow({
    required this.state,
    required this.item,
    this.compact = false,
    this.horizontalPadding,
  });

  final AppState state;
  final OrderItemSnapshot item;
  final bool compact;
  final double? horizontalPadding;

  @override
  Widget build(BuildContext context) {
    final thumbSize = compact ? 44.0 : 52.0;
    final hPad = horizontalPadding ?? (compact ? 14.0 : 12.0);
    return Padding(
      padding: EdgeInsets.symmetric(
        horizontal: hPad,
        vertical: compact ? 10 : 12,
      ),
      child: Row(
        children: [
          Container(
            width: thumbSize,
            height: thumbSize,
            decoration: BoxDecoration(
              color: NovaColors.bgSoft,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: NovaColors.border),
            ),
            clipBehavior: Clip.antiAlias,
            child: NovaNetworkImage(
              url: state.resolveOrderItemImageUrl(item),
              compactFallback: true,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  cleanCatalogLabel(item.productName),
                  maxLines: compact ? 1 : 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: compact ? 12.5 : 13.5,
                    fontWeight: FontWeight.w600,
                    color: NovaColors.inkPrimary,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  '${cleanCatalogLabel(item.variantName)} × ${item.quantity}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: compact ? 11.5 : 12,
                    color: NovaColors.inkSecondary,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          Text(
            state.formatPrice(usdAmount: item.lineTotal),
            style: NovaTypography.price(
              fontSize: compact ? 12.5 : 13,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

class _OrderReceiptRow extends StatelessWidget {
  const _OrderReceiptRow({
    required this.label,
    required this.value,
    this.bold = false,
    this.mono = false,
    this.highlight = false,
  });

  final String label;
  final String value;
  final bool bold;
  final bool mono;
  final bool highlight;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Text(
            label,
            style: TextStyle(
              fontSize: bold ? 13.5 : 12,
              fontWeight: bold ? FontWeight.w700 : FontWeight.w400,
              color: bold ? NovaColors.inkPrimary : NovaColors.inkSecondary,
            ),
          ),
        ),
        Flexible(
          child: Text(
            value,
            textAlign: TextAlign.end,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: bold ? 15 : 12.5,
              fontFamily: mono ? 'monospace' : null,
              fontFeatures: NovaTypography.tabular,
              fontWeight: bold ? FontWeight.w700 : FontWeight.w600,
              color:
                  highlight ? NovaColors.greenPrimary : NovaColors.inkPrimary,
            ),
          ),
        ),
      ],
    );
  }
}

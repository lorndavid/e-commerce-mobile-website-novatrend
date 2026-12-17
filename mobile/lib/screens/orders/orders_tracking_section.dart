part of 'orders_screen.dart';

class _TrackLookupSection extends StatelessWidget {
  const _TrackLookupSection({
    required this.hPad,
    required this.controller,
    required this.trackingLoading,
    required this.trackingError,
    required this.tracked,
    required this.onTrack,
    required this.onClearInput,
    required this.onInputChanged,
    required this.onDismissTracked,
    required this.onCopyOrderNumber,
  });

  final double hPad;
  final TextEditingController controller;
  final bool trackingLoading;
  final String? trackingError;
  final OrderTrackingResponse? tracked;
  final ValueChanged<String?> onTrack;
  final VoidCallback onClearInput;
  final VoidCallback onInputChanged;
  final VoidCallback onDismissTracked;
  final ValueChanged<String> onCopyOrderNumber;

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final l10n = NovaStrings.of(context);

    return Container(
      width: double.infinity,
      decoration: const BoxDecoration(
        color: NovaColors.bgMain,
        border: Border(bottom: BorderSide(color: NovaColors.border)),
      ),
      padding: EdgeInsets.fromLTRB(hPad, 20, hPad, 22),
      child: NovaMaxWidth(
        maxWidth: 820,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        l10n.trackOrderTitle,
                        style: NovaTypography.headingSmall(
                          isKhmer: l10n.isKhmer,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        l10n.trackOrderHint,
                        style: NovaTypography.bodySmall(
                          color: NovaColors.inkSecondary,
                          isKhmer: l10n.isKhmer,
                        ),
                      ),
                    ],
                  ),
                ),
                if (tracked != null)
                  IconButton(
                    tooltip: l10n.close,
                    onPressed: onDismissTracked,
                    icon: const Icon(
                      Icons.close_rounded,
                      size: 19,
                      color: NovaColors.inkSecondary,
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 14),
            // Full-width integrated pill lookup bar so long NT-... codes never clip
            Container(
              height: 50,
              decoration: BoxDecoration(
                color: NovaColors.bgSoft,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: NovaColors.borderStrong),
              ),
              padding: const EdgeInsets.fromLTRB(12, 4, 5, 4),
              child: Row(
                children: [
                  const Icon(
                    Icons.search_rounded,
                    size: 19,
                    color: NovaColors.inkMuted,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: TextField(
                      controller: controller,
                      textCapitalization: TextCapitalization.characters,
                      style: NovaTypography.mono(
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                      decoration: InputDecoration(
                        isDense: true,
                        filled: false,
                        border: InputBorder.none,
                        enabledBorder: InputBorder.none,
                        focusedBorder: InputBorder.none,
                        contentPadding: const EdgeInsets.symmetric(vertical: 8),
                        hintText: 'NT-20261214-XXXXXX',
                        hintStyle: const TextStyle(
                          fontFamily: 'monospace',
                          fontSize: 12.5,
                          color: NovaColors.inkMuted,
                        ),
                      ),
                      onChanged: (_) => onInputChanged(),
                      onSubmitted: (_) => onTrack(null),
                    ),
                  ),
                  if (controller.text.isNotEmpty)
                    IconButton(
                      tooltip: 'Clear order number',
                      padding: EdgeInsets.zero,
                      constraints: const BoxConstraints(
                        minWidth: 30,
                        minHeight: 30,
                      ),
                      icon: const Icon(
                        Icons.close_rounded,
                        size: 16,
                        color: NovaColors.inkMuted,
                      ),
                      onPressed: onClearInput,
                    ),
                  const SizedBox(width: 4),
                  SizedBox(
                    height: 38,
                    child: ElevatedButton(
                      onPressed: trackingLoading ? null : () => onTrack(null),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: NovaColors.greenPrimary,
                        foregroundColor: Colors.white,
                        elevation: 0,
                        minimumSize: const Size(74, 38),
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(9),
                        ),
                      ),
                      child: trackingLoading
                          ? const SizedBox(
                              width: 15,
                              height: 15,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            )
                          : Text(
                              l10n.trackBtn,
                              style: const TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                    ),
                  ),
                ],
              ),
            ),

            if (state.recentOrders.isNotEmpty) ...[
              const SizedBox(height: 14),
              Text(
                l10n.recentDeviceOrders,
                style: NovaTypography.caption(
                  color: NovaColors.inkSecondary,
                  fontWeight: FontWeight.w600,
                  isKhmer: l10n.isKhmer,
                ),
              ),
              const SizedBox(height: 8),
              SizedBox(
                height: 36,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: state.recentOrders.length,
                  separatorBuilder: (_, _) => const SizedBox(width: 8),
                  itemBuilder: (_, i) {
                    final recent = state.recentOrders[i];
                    final isSelected =
                        tracked?.orderNumber == recent.orderNumber;
                    final isPaid =
                        recent.paymentStatus.toLowerCase() == 'paid' ||
                            recent.paymentStatus.toLowerCase() == 'approved';

                    return Material(
                      color: isSelected
                          ? NovaColors.greenPrimary
                          : NovaColors.bgMain,
                      shape: StadiumBorder(
                        side: BorderSide(
                          color: isSelected
                              ? NovaColors.greenPrimary
                              : NovaColors.border,
                        ),
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: InkWell(
                        onTap: () => onTrack(recent.orderNumber),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 12),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Container(
                                width: 6,
                                height: 6,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: isSelected
                                      ? Colors.white
                                      : (isPaid
                                          ? NovaColors.success
                                          : NovaColors.info),
                                ),
                              ),
                              const SizedBox(width: 7),
                              Text(
                                recent.orderNumber,
                                style: NovaTypography.mono(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w700,
                                  color: isSelected
                                      ? Colors.white
                                      : NovaColors.greenPrimary,
                                ),
                              ),
                              const SizedBox(width: 7),
                              Text(
                                state.formatPrice(usdAmount: recent.grandTotal),
                                style: NovaTypography.price(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w600,
                                  color: isSelected
                                      ? Colors.white.withValues(alpha: 0.88)
                                      : NovaColors.inkSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ],

            if (trackingError != null) ...[
              const SizedBox(height: 12),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                decoration: BoxDecoration(
                  color: NovaColors.dangerSoft,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(
                    color: NovaColors.danger.withValues(alpha: 0.25),
                  ),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.info_outline_rounded,
                      size: 16,
                      color: NovaColors.danger,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        trackingError!,
                        style: const TextStyle(
                          fontSize: 12.5,
                          color: NovaColors.danger,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],

            AnimatedSwitcher(
              duration: NovaMotion.duration(context, NovaMotion.medium),
              child: tracked == null
                  ? const SizedBox.shrink()
                  : Padding(
                      key: ValueKey(tracked!.orderNumber),
                      padding: const EdgeInsets.only(top: 16),
                      child: _TrackingResultPanel(
                        tracking: tracked!,
                        onCopy: () => onCopyOrderNumber(tracked!.orderNumber),
                      ),
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

class _TrackingResultPanel extends StatelessWidget {
  const _TrackingResultPanel({
    required this.tracking,
    required this.onCopy,
  });

  final OrderTrackingResponse tracking;
  final VoidCallback onCopy;

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final l10n = NovaStrings.of(context);
    final total = tracking.grandTotal;
    final paymentLabel =
        tracking.paymentMethod == 'aba_payway' ? 'ABA KHQR' : 'Cash on Delivery';

    return Container(
      decoration: BoxDecoration(
        color: NovaColors.bgSoft,
        borderRadius: BorderRadius.circular(NovaRadius.productCard),
        border: Border.all(color: NovaColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Top Header: Order code never shares horizontal row with pills
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: InkWell(
                        borderRadius: BorderRadius.circular(6),
                        onTap: onCopy,
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Flexible(
                              child: Text(
                                tracking.orderNumber,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: NovaTypography.mono(
                                  fontSize: 14,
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
                    if (total != null && total.isNotEmpty) ...[
                      const SizedBox(width: 8),
                      Text(
                        state.formatPrice(usdAmount: total),
                        style: NovaTypography.price(
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 5),
                Text(
                  [
                    if (tracking.placedAt != null &&
                        tracking.placedAt!.isNotEmpty)
                      formatOrderTimestamp(tracking.placedAt),
                    if (tracking.paymentMethod != null) paymentLabel,
                    if (tracking.deliveryProviderName != null &&
                        tracking.deliveryProviderName!.isNotEmpty)
                      '${tracking.deliveryProviderName}${tracking.shippingFee != null ? ' (\$${tracking.shippingFee})' : ''}',
                  ].join(' · '),
                  style: NovaTypography.caption(
                    color: NovaColors.inkSecondary,
                  ),
                ),
                if (tracking.trackingNumber != null &&
                    tracking.trackingNumber!.isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(
                    'Waybill #: ${tracking.trackingNumber}',
                    style: NovaTypography.mono(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                      color: NovaColors.greenPrimary,
                    ),
                  ),
                ],
                const SizedBox(height: 10),
                _ClarifiedStatusGroup(
                  paymentStatus: tracking.paymentStatus,
                  orderStatus: tracking.orderStatus,
                ),
              ],
            ),
          ),

          // Visual 4-Stage Milestone Stepper on pure white sub-band
          Container(
            width: double.infinity,
            decoration: const BoxDecoration(
              color: NovaColors.bgMain,
              border: Border.symmetric(
                horizontal: BorderSide(color: NovaColors.border),
              ),
            ),
            padding: const EdgeInsets.fromLTRB(14, 14, 14, 14),
            child: _OrderProgressStepper(orderStatus: tracking.orderStatus),
          ),

          // Flat Hairline Items List (no redundant inner border box)
          if (tracking.items.isNotEmpty)
            Container(
              color: NovaColors.bgMain,
              child: Column(
                children: [
                  for (var i = 0; i < tracking.items.length; i++) ...[
                    if (i > 0)
                      const Divider(
                        height: 1,
                        indent: 14,
                        endIndent: 14,
                        color: NovaColors.border,
                      ),
                    _BoughtOrderItemRow(
                      state: state,
                      item: tracking.items[i],
                      compact: true,
                    ),
                  ],
                ],
              ),
            ),

          if (tracking.timeline.isNotEmpty) ...[
            if (tracking.items.isNotEmpty)
              const Divider(height: 1, color: NovaColors.border),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    l10n.isKhmer ? 'កំណត់ត្រាដំណើរការ' : 'Activity Log',
                    style: NovaTypography.caption(
                      color: NovaColors.inkSecondary,
                      fontWeight: FontWeight.w700,
                      isKhmer: l10n.isKhmer,
                    ),
                  ),
                  const SizedBox(height: 12),
                  NovaDeliveryTimeline(entries: tracking.timeline),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// Visual 4-stage journey tracker (Placed -> Confirmed -> Shipped -> Delivered).
class _OrderProgressStepper extends StatelessWidget {
  const _OrderProgressStepper({required this.orderStatus});

  final String orderStatus;

  static int stageIndex(String raw) {
    final s = raw.trim().toLowerCase();
    return switch (s) {
      'delivered' || 'completed' => 3,
      'shipped' || 'in_transit' => 2,
      'confirmed' || 'processing' || 'packed' => 1,
      _ => 0,
    };
  }

  static bool isTerminalIssue(String raw) {
    final s = raw.trim().toLowerCase();
    return s == 'cancelled' ||
        s == 'canceled' ||
        s == 'failed' ||
        s == 'declined' ||
        s == 'refunded' ||
        s == 'returned';
  }

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    if (isTerminalIssue(orderStatus)) {
      final (bg, fg) = NovaStatusPill.colorsFor(orderStatus);
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(10),
        ),
        child: Row(
          children: [
            Icon(Icons.info_outline_rounded, size: 17, color: fg),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                l10n.statusLabel(orderStatus),
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  color: fg,
                ),
              ),
            ),
          ],
        ),
      );
    }

    final current = stageIndex(orderStatus);
    final steps = [
      (l10n.stepPlaced, Icons.receipt_long_outlined),
      (l10n.stepConfirmed, Icons.inventory_2_outlined),
      (l10n.stepShipped, Icons.local_shipping_outlined),
      (l10n.stepDelivered, Icons.check_rounded),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            for (var i = 0; i < steps.length; i++) ...[
              _StepperNode(
                icon: steps[i].$2,
                completed: i < current,
                active: i == current,
              ),
              if (i < steps.length - 1)
                Expanded(
                  child: Container(
                    height: 2.5,
                    margin: const EdgeInsets.symmetric(horizontal: 4),
                    decoration: BoxDecoration(
                      color: i < current
                          ? NovaColors.greenPrimary
                          : NovaColors.border,
                      borderRadius: BorderRadius.circular(NovaRadius.pill),
                    ),
                  ),
                ),
            ],
          ],
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            for (var i = 0; i < steps.length; i++)
              Expanded(
                child: Text(
                  steps[i].$1,
                  textAlign: i == 0
                      ? TextAlign.left
                      : (i == steps.length - 1
                          ? TextAlign.right
                          : TextAlign.center),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontFamily: l10n.isKhmer
                        ? NovaTypography.khmerFamily
                        : NovaTypography.sansFamily,
                    fontFamilyFallback: NovaTypography.khmerFallback,
                    fontSize: 11,
                    fontWeight:
                        i <= current ? FontWeight.w700 : FontWeight.w500,
                    color: i == current
                        ? NovaColors.greenPrimary
                        : (i < current
                            ? NovaColors.inkPrimary
                            : NovaColors.inkMuted),
                  ),
                ),
              ),
          ],
        ),
        if (current < 3) ...[
          const SizedBox(height: 10),
          Row(
            children: [
              const Icon(
                Icons.schedule_rounded,
                size: 13.5,
                color: NovaColors.greenSecondary,
              ),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  l10n.estDeliveryCambodia,
                  style: NovaTypography.caption(
                    color: NovaColors.inkSecondary,
                    isKhmer: l10n.isKhmer,
                  ),
                ),
              ),
            ],
          ),
        ],
      ],
    );
  }
}

class _StepperNode extends StatelessWidget {
  const _StepperNode({
    required this.icon,
    required this.completed,
    required this.active,
  });

  final IconData icon;
  final bool completed;
  final bool active;

  @override
  Widget build(BuildContext context) {
    final bg = completed || active ? NovaColors.greenPrimary : NovaColors.bgMain;
    final fg = completed || active ? Colors.white : NovaColors.inkMuted;
    final border = completed || active
        ? NovaColors.greenPrimary
        : NovaColors.borderStrong;

    return Container(
      width: 26,
      height: 26,
      decoration: BoxDecoration(
        color: bg,
        shape: BoxShape.circle,
        border: Border.all(color: border, width: 1.5),
        boxShadow: active
            ? [
                BoxShadow(
                  color: NovaColors.greenPrimary.withValues(alpha: 0.16),
                  spreadRadius: 3,
                  blurRadius: 0,
                ),
              ]
            : null,
      ),
      child: Icon(
        completed ? Icons.check_rounded : icon,
        size: 13.5,
        color: fg,
      ),
    );
  }
}

/// Clearly labels Payment vs Order status so Paid + Pending never confuse shoppers.
class _ClarifiedStatusGroup extends StatelessWidget {
  const _ClarifiedStatusGroup({
    required this.paymentStatus,
    required this.orderStatus,
  });

  final String paymentStatus;
  final String orderStatus;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    return Wrap(
      spacing: 10,
      runSpacing: 6,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              '${l10n.paymentTag}:',
              style: NovaTypography.caption(
                color: NovaColors.inkSecondary,
                fontWeight: FontWeight.w600,
                isKhmer: l10n.isKhmer,
              ),
            ),
            const SizedBox(width: 5),
            NovaStatusPill(status: paymentStatus),
          ],
        ),
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              '${l10n.fulfillmentTag}:',
              style: NovaTypography.caption(
                color: NovaColors.inkSecondary,
                fontWeight: FontWeight.w600,
                isKhmer: l10n.isKhmer,
              ),
            ),
            const SizedBox(width: 5),
            NovaStatusPill(status: orderStatus),
          ],
        ),
      ],
    );
  }
}

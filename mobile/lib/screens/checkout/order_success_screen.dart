import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import '../../core/animations/app_motion.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/file_export_helper.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
import '../../providers/app_state.dart';
import '../../widgets/nova_widgets.dart';

/// Order confirmation & receipt screen uniting the exact website `OrderSuccessPage.tsx`
/// architecture (4 status summary tiles, APV/reference verification box, itemized snapshot,
/// delivery destination) with ABA PayWay's official mobile guideline (`Success` checkmark
/// banner, `Download Receipt`, and `Continue Shopping`).
class OrderSuccessScreen extends StatefulWidget {
  const OrderSuccessScreen({
    super.key,
    required this.order,
    this.verification,
  });

  final OrderRecord order;
  final PayWayVerificationResult? verification;

  @override
  State<OrderSuccessScreen> createState() => _OrderSuccessScreenState();
}

class _OrderSuccessScreenState extends State<OrderSuccessScreen> {
  bool _exportingReceipt = false;
  bool _sharingReceipt = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final state = context.read<AppState>();
      final isConfirmed = widget.verification?.isApproved == true ||
          widget.order.paymentStatus == 'paid' ||
          widget.order.paymentMethod == 'cod';
      unawaited(
        state.recordRecentOrder(
          orderNumber: widget.order.orderNumber,
          grandTotal: widget.order.grandTotal,
          paymentMethod: widget.order.paymentMethod,
          paymentStatus: isConfirmed && widget.order.paymentMethod == 'aba_payway'
              ? 'paid'
              : widget.order.paymentStatus,
          orderStatus: isConfirmed && widget.order.orderStatus == 'pending'
              ? 'confirmed'
              : widget.order.orderStatus,
          placedAt: widget.order.placedAt,
        ),
      );
      if (isConfirmed) {
        state.completeOrderAndSync();
      }
    });
  }

  String _buildPlainTextReceipt(bool paid) {
    final v = widget.verification;
    final buf = StringBuffer()
      ..writeln('========================================')
      ..writeln('         NOVATREND SKIN CAMBODIA        ')
      ..writeln('             ORDER RECEIPT              ')
      ..writeln('========================================')
      ..writeln('Order Number : ${widget.order.orderNumber}')
      ..writeln('Customer     : ${widget.order.customerName}');
    if (widget.order.customerPhone != null &&
        widget.order.customerPhone!.isNotEmpty) {
      buf.writeln('Phone        : ${widget.order.customerPhone}');
    }
    if (widget.order.customerEmail != null &&
        widget.order.customerEmail!.isNotEmpty) {
      buf.writeln('Email        : ${widget.order.customerEmail}');
    }
    buf
      ..writeln(
        'Delivery     : ${widget.order.deliveryProviderName ?? 'Standard Delivery'} (\$${widget.order.shippingFee})',
      )
      ..writeln(
        'Payment      : ${widget.order.paymentMethod == 'aba_payway' ? 'ABA PayWay (KHQR / ABA PAY)' : 'Cash on Delivery'}',
      )
      ..writeln(
        'Status       : ${paid ? 'PAID (VERIFIED)' : widget.order.paymentStatus.toUpperCase()}',
      );
    if (v?.tranId != null && v!.tranId.isNotEmpty) {
      buf.writeln('ABA Tran ID  : ${v.tranId}');
    }
    if (v?.apv != null && v!.apv!.isNotEmpty) {
      buf.writeln('Approval APV : ${v.apv}');
    }
    if (v?.transactionDate != null && v!.transactionDate!.isNotEmpty) {
      buf.writeln('Gateway Date : ${v.transactionDate}');
    }
    if (widget.order.items.isNotEmpty) {
      buf.writeln('----------------------------------------');
      for (final item in widget.order.items) {
        buf.writeln(
          '${cleanCatalogLabel(item.productName)} x${item.quantity}  \$${item.lineTotal}',
        );
      }
    }
    buf
      ..writeln('----------------------------------------')
      ..writeln(
          'Subtotal     : \$${widget.order.subtotal} ${widget.order.currency}')
      ..writeln(
          'Delivery     : \$${widget.order.shippingFee} ${widget.order.currency}')
      ..writeln(
          'GRAND TOTAL  : \$${widget.order.grandTotal} ${widget.order.currency}')
      ..writeln('========================================')
      ..writeln('Thank you for shopping with NovaTrend Skin.');
    return buf.toString();
  }

  Future<void> _downloadReceipt(bool paid) async {
    if (_exportingReceipt) return;
    final l10n = NovaStrings.of(context);
    setState(() => _exportingReceipt = true);
    try {
      final text = _buildPlainTextReceipt(paid);
      final bytes = Uint8List.fromList(utf8.encode(text));
      final fileName = 'NovaTrend-Receipt-${widget.order.orderNumber}.txt';
      final savedPath = await saveExportFile(
        bytes: bytes,
        fileName: fileName,
        mimeType: 'text/plain;charset=utf-8',
      );
      if (!mounted) return;
      final label = (savedPath != null && savedPath.isNotEmpty)
          ? savedPath
          : fileName;
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            content: Text(l10n.receiptSavedMessage(label)),
            duration: const Duration(seconds: 3),
          ),
        );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(l10n.receiptExportError)));
    } finally {
      if (mounted) setState(() => _exportingReceipt = false);
    }
  }

  Future<void> _shareReceipt(bool paid) async {
    if (_sharingReceipt) return;
    final l10n = NovaStrings.of(context);
    setState(() => _sharingReceipt = true);
    try {
      final text = _buildPlainTextReceipt(paid);
      final bytes = Uint8List.fromList(utf8.encode(text));
      final fileName = 'NovaTrend-Receipt-${widget.order.orderNumber}.txt';
      final shared = await shareExportFile(
        bytes: bytes,
        fileName: fileName,
        mimeType: 'text/plain',
        subject: 'NovaTrend Receipt ${widget.order.orderNumber}',
        text: text,
      );
      if (!shared) {
        await Clipboard.setData(ClipboardData(text: text));
        if (!mounted) return;
        ScaffoldMessenger.of(context)
          ..hideCurrentSnackBar()
          ..showSnackBar(
            SnackBar(
              content: Text('${l10n.copied}: $fileName'),
              duration: const Duration(seconds: 2),
            ),
          );
      }
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(l10n.receiptExportError)));
    } finally {
      if (mounted) setState(() => _sharingReceipt = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final l10n = NovaStrings.of(context);
    final isKhmer = l10n.isKhmer;
    final order = widget.order;
    final paid =
        widget.verification?.isApproved == true || order.paymentStatus == 'paid';
    final apv = widget.verification?.apv ?? order.payments.firstOrNull?.apv;
    final tranId = widget.verification?.tranId ??
        order.payments.firstOrNull?.providerReference;
    final discountVal = double.tryParse(order.discountTotal) ?? 0;
    final destinationParts = [
      if (order.addressLine1.trim().isNotEmpty &&
          order.addressLine1.trim().toLowerCase() !=
              order.cityProvince.trim().toLowerCase())
        order.addressLine1.trim(),
      if (order.cityProvince.trim().isNotEmpty) order.cityProvince.trim(),
    ];

    return Scaffold(
      backgroundColor: NovaColors.bgWarm,
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          color: NovaColors.bgMain,
          border: const Border(top: BorderSide(color: NovaColors.border)),
          boxShadow: NovaShadows.stickyBar,
        ),
        child: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
            child: Center(
              widthFactor: 1,
              heightFactor: 1,
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 680),
                child: Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        style: OutlinedButton.styleFrom(
                          minimumSize: const Size(0, 48),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14),
                          ),
                        ),
                        onPressed: () {
                          NovaMotion.hapticSelection();
                          state.openOrdersWithTracking(order.orderNumber);
                          Navigator.of(context).popUntil((r) => r.isFirst);
                        },
                        child: Text(
                          l10n.trackOrder,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      flex: 2,
                      child: ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: NovaColors.greenPrimary,
                          foregroundColor: Colors.white,
                          minimumSize: const Size(0, 48),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14),
                          ),
                        ),
                        onPressed: () {
                          NovaMotion.hapticLight();
                          state.setSelectedTab(0);
                          Navigator.of(context).popUntil((r) => r.isFirst);
                        },
                        child: Text(
                          l10n.continueShopping,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final isWide = constraints.maxWidth >= 640;

            return SingleChildScrollView(
              padding: EdgeInsets.fromLTRB(
                isWide ? 28 : 16,
                isWide ? 32 : 20,
                isWide ? 28 : 16,
                28,
              ),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 680),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      // Clean Centered Editorial Confirmation Hero (no boxy wrapper)
                      _AnimatedSuccessEmblem(paid: paid),
                      const SizedBox(height: 16),
                      Center(
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 5,
                          ),
                          decoration: BoxDecoration(
                            color: NovaColors.greenSoft,
                            borderRadius:
                                BorderRadius.circular(NovaRadius.pill),
                            border: Border.all(
                              color:
                                  NovaColors.greenPrimary.withValues(alpha: 0.16),
                            ),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(
                                Icons.verified_outlined,
                                size: 13.5,
                                color: NovaColors.greenPrimary,
                              ),
                              const SizedBox(width: 5),
                              Text(
                                paid
                                    ? l10n.paymentConfirmedLabel
                                    : l10n.orderConfirmedLabel,
                                style: NovaTypography.caption(
                                  color: NovaColors.greenPrimary,
                                  fontWeight: FontWeight.w700,
                                  isKhmer: isKhmer,
                                ).copyWith(fontSize: 11.5),
                              ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        paid ? l10n.successTitle : order.customerName,
                        textAlign: TextAlign.center,
                        style: NovaTypography.displayMedium(
                          fontSize: 28,
                          color: NovaColors.inkPrimary,
                          isKhmer: isKhmer,
                        ),
                      ),
                      if (paid && order.customerName.trim().isNotEmpty) ...[
                        const SizedBox(height: 3),
                        Text(
                          order.customerName.trim(),
                          textAlign: TextAlign.center,
                          style: NovaTypography.bodyMedium(
                            color: NovaColors.inkSecondary,
                            isKhmer: isKhmer,
                          ),
                        ),
                      ] else ...[
                        const SizedBox(height: 4),
                        Text(
                          l10n.orderConfirmedSubtitle,
                          textAlign: TextAlign.center,
                          style: NovaTypography.bodySmall(
                            color: NovaColors.inkSecondary,
                            isKhmer: isKhmer,
                          ),
                        ),
                      ],
                      const SizedBox(height: 14),
                      Center(
                        child: InkWell(
                          borderRadius: BorderRadius.circular(NovaRadius.pill),
                          onTap: () async {
                            HapticFeedback.selectionClick();
                            await Clipboard.setData(
                              ClipboardData(text: order.orderNumber),
                            );
                            if (!context.mounted) return;
                            ScaffoldMessenger.of(context)
                              ..hideCurrentSnackBar()
                              ..showSnackBar(
                                SnackBar(
                                  content: Text(
                                    '${l10n.copied} ${order.orderNumber}',
                                  ),
                                  duration: const Duration(seconds: 2),
                                ),
                              );
                          },
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 7,
                            ),
                            decoration: BoxDecoration(
                              color: NovaColors.bgMain,
                              borderRadius:
                                  BorderRadius.circular(NovaRadius.pill),
                              border: Border.all(color: NovaColors.border),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  '${l10n.orderNumberLabel} · ',
                                  style: NovaTypography.caption(
                                    color: NovaColors.inkSecondary,
                                    isKhmer: isKhmer,
                                  ).copyWith(fontSize: 12),
                                ),
                                Flexible(
                                  child: Text(
                                    order.orderNumber,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: NovaTypography.mono(
                                      fontSize: 12.5,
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
                      ),

                      const SizedBox(height: 22),

                      // Clean Unified 2x2 Summary Matrix Card (zero nested mini-boxes)
                      Container(
                        decoration: BoxDecoration(
                          color: NovaColors.bgMain,
                          borderRadius: BorderRadius.circular(NovaRadius.card),
                          border: Border.all(color: NovaColors.border),
                          boxShadow: NovaShadows.subtle,
                        ),
                        child: Column(
                          children: [
                            IntrinsicHeight(
                              child: Row(
                                children: [
                                  Expanded(
                                    child: _MetricCell(
                                      label: l10n.orderStatusLabel,
                                      valueWidget: NovaStatusPill(
                                        status: order.orderStatus,
                                      ),
                                    ),
                                  ),
                                  const VerticalDivider(
                                    width: 1,
                                    color: NovaColors.border,
                                  ),
                                  Expanded(
                                    child: _MetricCell(
                                      label: l10n.paymentStatusLabel,
                                      valueWidget: NovaStatusPill(
                                        status:
                                            paid ? 'paid' : order.paymentStatus,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const Divider(height: 1, color: NovaColors.border),
                            IntrinsicHeight(
                              child: Row(
                                children: [
                                  Expanded(
                                    child: _MetricCell(
                                      label: l10n.paymentMethodLabel,
                                      valueWidget: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          if (order.paymentMethod ==
                                              'aba_payway') ...[
                                            const AbaKhqrBadge(size: 18),
                                            const SizedBox(width: 6),
                                          ],
                                          Flexible(
                                            child: Text(
                                              order.paymentMethod ==
                                                      'aba_payway'
                                                  ? 'ABA PayWay'
                                                  : 'COD',
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: const TextStyle(
                                                fontSize: 13.5,
                                                fontWeight: FontWeight.w700,
                                                color: NovaColors.inkPrimary,
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                  const VerticalDivider(
                                    width: 1,
                                    color: NovaColors.border,
                                  ),
                                  Expanded(
                                    child: _MetricCell(
                                      label: l10n.totalLabel,
                                      valueWidget: Text(
                                        state.formatPrice(
                                          usdAmount: order.grandTotal,
                                        ),
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: NovaTypography.price(
                                          fontSize: 15,
                                          fontWeight: FontWeight.w700,
                                          color: NovaColors.greenPrimary,
                                        ),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),

                      // Verified ABA Details (rendered strictly once with clean hierarchy)
                      if (tranId != null || apv != null) ...[
                        const SizedBox(height: 14),
                        Container(
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: NovaColors.bgMain,
                            borderRadius:
                                BorderRadius.circular(NovaRadius.card),
                            border: Border.all(
                              color: NovaColors.abaBorder,
                            ),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  const AbaKhqrBadge(size: 22),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      l10n.verifiedAbaDetails,
                                      style: NovaTypography.bodySmall(
                                        color: NovaColors.abaNavy,
                                        fontWeight: FontWeight.w700,
                                        isKhmer: isKhmer,
                                      ).copyWith(fontSize: 13),
                                    ),
                                  ),
                                ],
                              ),
                              const Padding(
                                padding: EdgeInsets.symmetric(vertical: 11),
                                child: Divider(
                                  height: 1,
                                  color: NovaColors.border,
                                ),
                              ),
                              if (tranId != null && tranId.isNotEmpty)
                                _metaRow(
                                  l10n.transactionRefLabel,
                                  tranId,
                                  mono: true,
                                ),
                              if (apv != null && apv.isNotEmpty) ...[
                                const SizedBox(height: 7),
                                _metaRow(
                                  l10n.approvalCodeLabel,
                                  apv,
                                  mono: true,
                                  highlight: true,
                                ),
                              ],
                              if (widget.verification?.transactionDate !=
                                  null) ...[
                                const SizedBox(height: 7),
                                _metaRow(
                                  l10n.gatewayDateLabel,
                                  widget.verification!.transactionDate!,
                                ),
                              ],
                            ],
                          ),
                        ),
                      ],

                      // Clean Unified Receipt Card (Items + Financials + Address + Export)
                      const SizedBox(height: 14),
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: NovaColors.bgMain,
                          borderRadius: BorderRadius.circular(NovaRadius.card),
                          border: Border.all(color: NovaColors.border),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    l10n.orderItemsLabel,
                                    style: NovaTypography.headingSmall(
                                      isKhmer: isKhmer,
                                    ).copyWith(fontSize: 15),
                                  ),
                                ),
                                if (order.items.isNotEmpty)
                                  Text(
                                    l10n.itemsCountLabel(order.items.length),
                                    style: NovaTypography.caption(
                                      color: NovaColors.inkMuted,
                                      isKhmer: isKhmer,
                                    ),
                                  ),
                              ],
                            ),
                            if (order.items.isNotEmpty) ...[
                              const SizedBox(height: 12),
                              for (var i = 0; i < order.items.length; i++) ...[
                                if (i > 0)
                                  const Padding(
                                    padding: EdgeInsets.symmetric(vertical: 10),
                                    child: Divider(
                                      height: 1,
                                      color: NovaColors.border,
                                    ),
                                  ),
                                Row(
                                  children: [
                                    Container(
                                      width: 48,
                                      height: 54,
                                      decoration: BoxDecoration(
                                        color: NovaColors.bgSoft,
                                        borderRadius: BorderRadius.circular(10),
                                        border: Border.all(
                                          color: NovaColors.border,
                                        ),
                                      ),
                                      clipBehavior: Clip.antiAlias,
                                      child: NovaNetworkImage(
                                        url: state.resolveOrderItemImageUrl(
                                          order.items[i],
                                        ),
                                        compactFallback: true,
                                      ),
                                    ),
                                    const SizedBox(width: 12),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            cleanCatalogLabel(
                                              order.items[i].productName,
                                            ),
                                            maxLines: 2,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(
                                              fontSize: 13.5,
                                              fontWeight: FontWeight.w600,
                                              height: 1.28,
                                              color: NovaColors.inkPrimary,
                                            ),
                                          ),
                                          const SizedBox(height: 2),
                                          Text(
                                            '${cleanCatalogLabel(order.items[i].variantName)} × ${order.items[i].quantity}',
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(
                                              fontSize: 12,
                                              color: NovaColors.inkSecondary,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    const SizedBox(width: 10),
                                    Text(
                                      state.formatPrice(
                                        usdAmount: order.items[i].lineTotal,
                                      ),
                                      style: NovaTypography.price(
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ],
                            const Padding(
                              padding: EdgeInsets.symmetric(vertical: 14),
                              child:
                                  Divider(height: 1, color: NovaColors.border),
                            ),
                            _metaRow(
                              l10n.subtotal,
                              state.formatPrice(usdAmount: order.subtotal),
                            ),
                            if (discountVal > 0) ...[
                              const SizedBox(height: 6),
                              _metaRow(
                                l10n.discount,
                                '-${state.formatPrice(usdAmount: order.discountTotal)}',
                                highlight: true,
                              ),
                            ],
                            const SizedBox(height: 6),
                            _metaRow(
                              order.deliveryProviderName != null &&
                                      order.deliveryProviderName!.isNotEmpty
                                  ? '${l10n.deliveryShort} (${order.deliveryProviderName})'
                                  : l10n.deliveryShort,
                              state.formatPrice(usdAmount: order.shippingFee),
                            ),
                            const Padding(
                              padding: EdgeInsets.symmetric(vertical: 12),
                              child:
                                  Divider(height: 1, color: NovaColors.border),
                            ),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [
                                Text(
                                  l10n.totalLabel,
                                  style: NovaTypography.bodyLarge(
                                    fontWeight: FontWeight.w700,
                                    isKhmer: isKhmer,
                                  ),
                                ),
                                Text(
                                  state.formatPrice(
                                    usdAmount: order.grandTotal,
                                  ),
                                  style: NovaTypography.price(
                                    fontSize: 18,
                                    fontWeight: FontWeight.w800,
                                    color: NovaColors.greenPrimary,
                                  ),
                                ),
                              ],
                            ),
                            if (destinationParts.isNotEmpty) ...[
                              const Padding(
                                padding: EdgeInsets.symmetric(vertical: 14),
                                child: Divider(
                                  height: 1,
                                  color: NovaColors.border,
                                ),
                              ),
                              Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const Icon(
                                    Icons.location_on_outlined,
                                    size: 16,
                                    color: NovaColors.greenPrimary,
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          l10n.deliveryAddressLabel,
                                          style: NovaTypography.caption(
                                            color: NovaColors.inkMuted,
                                            fontWeight: FontWeight.w600,
                                            isKhmer: isKhmer,
                                          ),
                                        ),
                                        const SizedBox(height: 2),
                                        Text(
                                          '${order.customerName}${order.customerPhone != null && order.customerPhone!.isNotEmpty ? ' · ${order.customerPhone}' : ''}\n${destinationParts.join(', ')}',
                                          style: NovaTypography.bodySmall(
                                            color: NovaColors.inkSecondary,
                                            isKhmer: isKhmer,
                                          ).copyWith(height: 1.45),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ],
                            const Padding(
                              padding: EdgeInsets.symmetric(vertical: 14),
                              child:
                                  Divider(height: 1, color: NovaColors.border),
                            ),
                            Row(
                              children: [
                                Expanded(
                                  child: OutlinedButton.icon(
                                    style: OutlinedButton.styleFrom(
                                      minimumSize: const Size(0, 44),
                                      foregroundColor: NovaColors.greenPrimary,
                                      side: BorderSide(
                                        color: NovaColors.greenPrimary
                                            .withValues(alpha: 0.38),
                                      ),
                                      shape: RoundedRectangleBorder(
                                        borderRadius: BorderRadius.circular(12),
                                      ),
                                    ),
                                    onPressed: _exportingReceipt
                                        ? null
                                        : () => _downloadReceipt(paid),
                                    icon: _exportingReceipt
                                        ? const SizedBox(
                                            width: 15,
                                            height: 15,
                                            child: CircularProgressIndicator(
                                              strokeWidth: 2,
                                              color: NovaColors.greenPrimary,
                                            ),
                                          )
                                        : const Icon(
                                            Icons.download_rounded,
                                            size: 17,
                                          ),
                                    label: Text(
                                      _exportingReceipt
                                          ? l10n.savingReceipt
                                          : l10n.downloadReceipt,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 8),
                                OutlinedButton.icon(
                                  style: OutlinedButton.styleFrom(
                                    minimumSize: const Size(0, 44),
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 14,
                                    ),
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(12),
                                    ),
                                  ),
                                  onPressed: _sharingReceipt
                                      ? null
                                      : () => _shareReceipt(paid),
                                  icon: _sharingReceipt
                                      ? const SizedBox(
                                          width: 15,
                                          height: 15,
                                          child: CircularProgressIndicator(
                                            strokeWidth: 2,
                                          ),
                                        )
                                      : const Icon(
                                          Icons.ios_share_rounded,
                                          size: 16,
                                        ),
                                  label: Text(l10n.share),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),

                      const SizedBox(height: 16),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          const Icon(
                            Icons.verified_user_outlined,
                            size: 13.5,
                            color: NovaColors.greenPrimary,
                          ),
                          const SizedBox(width: 6),
                          Flexible(
                            child: Text(
                              'Verified server-side with ABA PayWay.',
                              textAlign: TextAlign.center,
                              style: NovaTypography.caption(
                                color: NovaColors.inkMuted,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }

  Widget _metaRow(
    String label,
    String value, {
    bool mono = false,
    bool highlight = false,
  }) {
    return Row(
      children: [
        Text(
          label,
          style: const TextStyle(fontSize: 12.5, color: NovaColors.inkSecondary),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.end,
            style: TextStyle(
              fontSize: 12.5,
              fontFamily: mono ? 'monospace' : NovaTypography.sansFamily,
              fontFamilyFallback: NovaTypography.khmerFallback,
              fontWeight: FontWeight.w700,
              fontFeatures: NovaTypography.tabular,
              color: highlight ? NovaColors.greenPrimary : NovaColors.inkPrimary,
            ),
          ),
        ),
      ],
    );
  }
}

class _MetricCell extends StatelessWidget {
  const _MetricCell({
    required this.label,
    required this.valueWidget,
  });

  final String label;
  final Widget valueWidget;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w500,
              color: NovaColors.inkMuted,
            ),
          ),
          const SizedBox(height: 6),
          valueWidget,
        ],
      ),
    );
  }
}

class _AnimatedSuccessEmblem extends StatelessWidget {
  const _AnimatedSuccessEmblem({required this.paid});

  final bool paid;

  @override
  Widget build(BuildContext context) {
    final reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final accent = paid ? NovaColors.success : NovaColors.greenPrimary;
    return Center(
      child: TweenAnimationBuilder<double>(
        tween: Tween(begin: reduceMotion ? 1.0 : 0.72, end: 1.0),
        duration: reduceMotion
            ? Duration.zero
            : const Duration(milliseconds: 520),
        curve: Curves.easeOutCubic,
        builder: (_, val, child) => Opacity(
          opacity: val.clamp(0.0, 1.0),
          child: Transform.scale(scale: val, child: child),
        ),
        child: Container(
          width: 78,
          height: 78,
          decoration: BoxDecoration(
            color: accent.withValues(alpha: 0.12),
            shape: BoxShape.circle,
          ),
          child: Center(
            child: Container(
              width: 54,
              height: 54,
              decoration: BoxDecoration(
                color: accent,
                shape: BoxShape.circle,
                boxShadow: [
                  BoxShadow(
                    color: accent.withValues(alpha: 0.25),
                    blurRadius: 16,
                    offset: const Offset(0, 6),
                  ),
                ],
              ),
              child: const Icon(
                Icons.check_rounded,
                size: 29,
                color: Colors.white,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

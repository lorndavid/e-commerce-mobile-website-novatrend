import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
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
      final isConfirmed = widget.verification?.isApproved == true ||
          widget.order.paymentStatus == 'paid' ||
          widget.order.paymentMethod == 'cod';
      if (isConfirmed) {
        context.read<AppState>().completeOrderAndSync();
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
    final order = widget.order;
    final paid =
        widget.verification?.isApproved == true || order.paymentStatus == 'paid';
    final apv = widget.verification?.apv ?? order.payments.firstOrNull?.apv;
    final tranId = widget.verification?.tranId ??
        order.payments.firstOrNull?.providerReference;
    final discountVal = double.tryParse(order.discountTotal) ?? 0;

    return Scaffold(
      backgroundColor: NovaColors.bgSecondary,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final isWide = constraints.maxWidth >= 640;

            return SingleChildScrollView(
              padding: EdgeInsets.symmetric(
                horizontal: isWide ? 24 : 16,
                vertical: isWide ? 28 : 16,
              ),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 720),
                  child: Container(
                    padding: EdgeInsets.all(isWide ? 32 : 20),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: NovaColors.border),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: 0.04),
                          blurRadius: 24,
                          offset: const Offset(0, 10),
                        ),
                      ],
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        // Subtle editorial botanical confirmation emblem
                        _AnimatedSuccessEmblem(paid: paid),
                        const SizedBox(height: 18),

                        // Website OrderSuccessPage header
                        Center(
                          child: Column(
                            children: [
                              Text(
                                paid
                                    ? l10n.verifiedAbaDetails
                                    : l10n.orderConfirmedSubtitle,
                                textAlign: TextAlign.center,
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w600,
                                  letterSpacing: 0.4,
                                  color: NovaColors.greenPrimary,
                                ),
                              ),
                              const SizedBox(height: 6),
                              Text(
                                paid ? l10n.successTitle : order.customerName,
                                textAlign: TextAlign.center,
                                style: NovaTheme.display(
                                  fontSize: 26,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              if (paid && order.customerName.isNotEmpty) ...[
                                const SizedBox(height: 2),
                                Text(
                                  order.customerName,
                                  style: const TextStyle(
                                    fontSize: 14,
                                    color: NovaColors.inkSecondary,
                                  ),
                                ),
                              ],
                              const SizedBox(height: 6),
                              Wrap(
                                alignment: WrapAlignment.center,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                spacing: 4,
                                children: [
                                  Text(
                                    '${l10n.orderNumberLabel}: ',
                                    style: const TextStyle(
                                      fontSize: 12.5,
                                      color: NovaColors.inkSecondary,
                                    ),
                                  ),
                                  Text(
                                    order.orderNumber,
                                    style: NovaTypography.mono(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  InkWell(
                                    borderRadius: BorderRadius.circular(6),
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
                                              'Copied ${order.orderNumber}',
                                            ),
                                            duration:
                                                const Duration(seconds: 2),
                                          ),
                                        );
                                    },
                                    child: const Padding(
                                      padding: EdgeInsets.all(4),
                                      child: Icon(
                                        Icons.copy_rounded,
                                        size: 14,
                                        color: NovaColors.inkMuted,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),

                        const Padding(
                          padding: EdgeInsets.symmetric(vertical: 18),
                          child: Divider(height: 1, color: NovaColors.border),
                        ),

                        // Exact website 4 status summary tiles
                        GridView.count(
                          crossAxisCount: isWide ? 4 : 2,
                          shrinkWrap: true,
                          physics: const NeverScrollableScrollPhysics(),
                          crossAxisSpacing: 10,
                          mainAxisSpacing: 10,
                          childAspectRatio: isWide ? 2.15 : 2.35,
                          children: [
                            _StatusTile(
                              label: l10n.orderStatusLabel,
                              value: l10n.statusLabel(order.orderStatus),
                            ),
                            _StatusTile(
                              label: l10n.paymentStatusLabel,
                              value: l10n.statusLabel(
                                  paid ? 'paid' : order.paymentStatus),
                              valueColor: paid
                                  ? NovaColors.greenPrimary
                                  : NovaColors.inkPrimary,
                            ),
                            _StatusTile(
                              label: l10n.paymentMethodLabel,
                              value: order.paymentMethod == 'aba_payway'
                                  ? 'ABA PayWay'
                                  : 'COD',
                            ),
                            _StatusTile(
                              label: l10n.totalLabel,
                              value: state.formatPrice(
                                  usdAmount: order.grandTotal),
                            ),
                          ],
                        ),

                        // Server verification details block (matches website #F1F6F3 panel)
                        if (tranId != null || apv != null) ...[
                          const SizedBox(height: 16),
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(15),
                            decoration: BoxDecoration(
                              color: NovaColors.greenSoft,
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(
                                color: NovaColors.greenPrimary
                                    .withValues(alpha: 0.22),
                              ),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  l10n.verifiedAbaDetails,
                                  style: const TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700,
                                    color: NovaColors.greenPrimary,
                                  ),
                                ),
                                const SizedBox(height: 10),
                                if (tranId != null && tranId.isNotEmpty)
                                  _metaRow(l10n.transactionRefLabel, tranId,
                                      mono: true),
                                if (apv != null && apv.isNotEmpty) ...[
                                  const SizedBox(height: 5),
                                  _metaRow(
                                    l10n.approvalCodeLabel,
                                    apv,
                                    mono: true,
                                    highlight: true,
                                  ),
                                ],
                                if (widget.verification?.transactionDate !=
                                    null) ...[
                                  const SizedBox(height: 5),
                                  _metaRow(
                                    l10n.gatewayDateLabel,
                                    widget.verification!.transactionDate!,
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ],

                        // Purchased Items & Financial Breakdown
                        const SizedBox(height: 20),
                        Text(
                          l10n.orderItemsLabel,
                          style: NovaTypography.headingSmall(
                            isKhmer: l10n.isKhmer,
                          ).copyWith(fontSize: 14.5),
                        ),
                        if (order.items.isNotEmpty) ...[
                          const SizedBox(height: 10),
                          Container(
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: NovaColors.border),
                            ),
                            child: Column(
                              children: [
                                for (var i = 0; i < order.items.length; i++) ...[
                                  if (i > 0)
                                    const Divider(
                                        height: 1, color: NovaColors.border),
                                  Padding(
                                    padding: const EdgeInsets.all(12),
                                    child: Row(
                                      children: [
                                        Container(
                                          width: 44,
                                          height: 50,
                                          decoration: BoxDecoration(
                                            color: NovaColors.bgSoft,
                                            borderRadius:
                                                BorderRadius.circular(8),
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
                                        const SizedBox(width: 11),
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment:
                                                CrossAxisAlignment.start,
                                            children: [
                                              Text(
                                                cleanCatalogLabel(
                                                    order.items[i].productName),
                                                style: const TextStyle(
                                                  fontSize: 12.5,
                                                  fontWeight: FontWeight.w600,
                                                ),
                                              ),
                                              const SizedBox(height: 2),
                                              Text(
                                                '${cleanCatalogLabel(order.items[i].variantName)} × ${order.items[i].quantity}',
                                                style: const TextStyle(
                                                  fontSize: 11.5,
                                                  color:
                                                      NovaColors.inkSecondary,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                        const SizedBox(width: 8),
                                        Text(
                                          state.formatPrice(
                                            usdAmount: order.items[i].lineTotal,
                                          ),
                                          style: const TextStyle(
                                            fontWeight: FontWeight.w700,
                                            fontSize: 12.5,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ],
                        const SizedBox(height: 12),
                        _metaRow(
                          l10n.subtotal,
                          state.formatPrice(usdAmount: order.subtotal),
                        ),
                        if (discountVal > 0) ...[
                          const SizedBox(height: 5),
                          _metaRow(
                            l10n.discount,
                            '-${state.formatPrice(usdAmount: order.discountTotal)}',
                            highlight: true,
                          ),
                        ],
                        const SizedBox(height: 5),
                        _metaRow(
                          l10n.deliveryShort,
                          state.formatPrice(usdAmount: order.shippingFee),
                        ),
                        const Padding(
                          padding: EdgeInsets.symmetric(vertical: 10),
                          child: Divider(height: 1, color: NovaColors.border),
                        ),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              l10n.totalLabel,
                              style: const TextStyle(
                                fontSize: 14.5,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            Text(
                              state.formatPrice(usdAmount: order.grandTotal),
                              style: const TextStyle(
                                fontSize: 16.5,
                                fontWeight: FontWeight.w800,
                                color: NovaColors.greenPrimary,
                              ),
                            ),
                          ],
                        ),

                        // Delivery Destination
                        if (order.addressLine1.isNotEmpty ||
                            order.cityProvince.isNotEmpty) ...[
                          const Padding(
                            padding: EdgeInsets.symmetric(vertical: 16),
                            child: Divider(height: 1, color: NovaColors.border),
                          ),
                          Text(
                            l10n.deliveryAddressLabel,
                            style: NovaTypography.headingSmall(
                              isKhmer: l10n.isKhmer,
                            ).copyWith(fontSize: 13.5),
                          ),
                          const SizedBox(height: 5),
                          Text(
                            '${order.customerName}${order.customerPhone != null && order.customerPhone!.isNotEmpty ? ' (${order.customerPhone})' : ''} — ${[
                              if (order.addressLine1.trim().isNotEmpty &&
                                  order.addressLine1.trim().toLowerCase() !=
                                      order.cityProvince.trim().toLowerCase())
                                order.addressLine1.trim(),
                              if (order.cityProvince.trim().isNotEmpty)
                                order.cityProvince.trim(),
                            ].join(', ')}',
                            style: const TextStyle(
                              fontSize: 12.5,
                              color: NovaColors.inkSecondary,
                            ),
                          ),
                        ],

                        const Padding(
                          padding: EdgeInsets.symmetric(vertical: 18),
                          child: Divider(height: 1, color: NovaColors.border),
                        ),

                        // Save to Downloads + Native Share Receipt
                        Row(
                          children: [
                            Expanded(
                              child: OutlinedButton.icon(
                                style: OutlinedButton.styleFrom(
                                  minimumSize: const Size(0, 46),
                                  foregroundColor: NovaColors.greenPrimary,
                                  side: BorderSide(
                                    color: NovaColors.greenPrimary
                                        .withValues(alpha: 0.45),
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
                                    : const Icon(Icons.download_rounded,
                                        size: 18),
                                label: Text(
                                  _exportingReceipt
                                      ? l10n.savingReceipt
                                      : l10n.downloadReceipt,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                            ),
                            const SizedBox(width: 10),
                            OutlinedButton.icon(
                              style: OutlinedButton.styleFrom(
                                minimumSize: const Size(0, 46),
                                padding:
                                    const EdgeInsets.symmetric(horizontal: 14),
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
                                  : const Icon(Icons.ios_share_rounded,
                                      size: 17),
                              label: Text(l10n.share),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            Expanded(
                              child: OutlinedButton(
                                style: OutlinedButton.styleFrom(
                                  minimumSize: const Size(0, 46),
                                ),
                                onPressed: () {
                                  state.openOrdersWithTracking(
                                      order.orderNumber);
                                  Navigator.of(context)
                                      .popUntil((r) => r.isFirst);
                                },
                                child: Text(
                                  l10n.trackOrder,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: ElevatedButton(
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: NovaColors.greenPrimary,
                                  minimumSize: const Size(0, 46),
                                ),
                                onPressed: () {
                                  state.setSelectedTab(0);
                                  Navigator.of(context)
                                      .popUntil((r) => r.isFirst);
                                },
                                child: Text(
                                  l10n.continueShopping,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                            ),
                          ],
                        ),

                        const SizedBox(height: 14),
                        const Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(
                              Icons.verified_user_outlined,
                              size: 14,
                              color: NovaColors.greenPrimary,
                            ),
                            SizedBox(width: 6),
                            Flexible(
                              child: Text(
                                'Online payments are marked paid only after server-side ABA PayWay verification.',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  fontSize: 11,
                                  color: NovaColors.inkSecondary,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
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
          style: const TextStyle(fontSize: 12, color: NovaColors.inkSecondary),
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
              fontFamily: mono ? 'monospace' : null,
              fontWeight: FontWeight.w700,
              color: highlight ? NovaColors.greenPrimary : NovaColors.inkPrimary,
            ),
          ),
        ),
      ],
    );
  }
}

class _StatusTile extends StatelessWidget {
  const _StatusTile({
    required this.label,
    required this.value,
    this.valueColor,
  });

  final String label;
  final String value;
  final Color? valueColor;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: NovaColors.bgSoft,
        borderRadius: BorderRadius.circular(NovaRadius.input),
        border: Border.all(color: NovaColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 11, color: NovaColors.inkSecondary),
          ),
          const SizedBox(height: 3),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 12.5,
              fontWeight: FontWeight.w700,
              color: valueColor ?? NovaColors.inkPrimary,
            ),
          ),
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
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(vertical: 26),
      decoration: BoxDecoration(
        color: NovaColors.greenSoft,
        borderRadius: BorderRadius.circular(NovaRadius.card),
        border: Border.all(
          color: NovaColors.greenPrimary.withValues(alpha: 0.12),
        ),
      ),
      child: Center(
        child: TweenAnimationBuilder<double>(
          tween: Tween(begin: reduceMotion ? 1.0 : 0.76, end: 1.0),
          duration: reduceMotion
              ? Duration.zero
              : const Duration(milliseconds: 560),
          curve: Curves.easeOutCubic,
          builder: (_, val, child) => Opacity(
            opacity: val.clamp(0.0, 1.0),
            child: Transform.scale(scale: val, child: child),
          ),
          child: Container(
            width: 82,
            height: 82,
            decoration: BoxDecoration(
              color: Colors.white,
              shape: BoxShape.circle,
              border: Border.all(
                color: accent.withValues(alpha: 0.2),
                width: 6,
              ),
              boxShadow: NovaShadows.subtle,
            ),
            child: Center(
              child: Container(
                width: 54,
                height: 54,
                decoration: BoxDecoration(
                  color: accent,
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.check_rounded,
                  color: Colors.white,
                  size: 30,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

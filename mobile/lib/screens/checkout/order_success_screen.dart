import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/file_export_helper.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
import '../../providers/app_state.dart';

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
    setState(() => _exportingReceipt = true);
    try {
      final text = _buildPlainTextReceipt(paid);
      final bytes = Uint8List.fromList(utf8.encode(text));
      final fileName = 'NovaTrend-Receipt-${widget.order.orderNumber}.txt';
      await saveExportFile(
        bytes: bytes,
        fileName: fileName,
        mimeType: 'text/plain;charset=utf-8',
      );
      await Clipboard.setData(ClipboardData(text: text));
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            kIsWeb
                ? 'Receipt downloaded ($fileName) and copied to clipboard.'
                : 'Receipt saved ($fileName) and copied to clipboard.',
          ),
          duration: const Duration(seconds: 3),
        ),
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not export receipt right now.')),
      );
    } finally {
      if (mounted) setState(() => _exportingReceipt = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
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
                        // Minimalist ABA Mobile guideline Success Banner
                        ClipRRect(
                          borderRadius: BorderRadius.circular(16),
                          child: const SizedBox(
                            height: 126,
                            width: double.infinity,
                            child: CustomPaint(
                              painter: _OfficialSuccessBannerPainter(),
                            ),
                          ),
                        ),
                        const SizedBox(height: 18),

                        // Website OrderSuccessPage header
                        Center(
                          child: Column(
                            children: [
                              Text(
                                paid
                                    ? 'ORDER CONFIRMED & PAYMENT VERIFIED'
                                    : 'ORDER RECEIVED & STOCK RESERVED',
                                textAlign: TextAlign.center,
                                style: const TextStyle(
                                  fontSize: 10.5,
                                  fontWeight: FontWeight.w700,
                                  letterSpacing: 1.3,
                                  color: NovaColors.greenPrimary,
                                ),
                              ),
                              const SizedBox(height: 6),
                              Text(
                                paid ? 'Success' : 'Thank you, ${order.customerName}',
                                textAlign: TextAlign.center,
                                style: NovaTheme.display(
                                  fontSize: 26,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              if (paid && order.customerName.isNotEmpty) ...[
                                const SizedBox(height: 2),
                                Text(
                                  'Thank you, ${order.customerName}',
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
                                children: [
                                  const Text(
                                    'Order Number: ',
                                    style: TextStyle(
                                      fontSize: 12.5,
                                      color: NovaColors.inkSecondary,
                                    ),
                                  ),
                                  Text(
                                    order.orderNumber,
                                    style: const TextStyle(
                                      fontFamily: 'monospace',
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w700,
                                      color: NovaColors.inkPrimary,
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
                              label: 'Order Status',
                              value: order.orderStatus.toUpperCase(),
                            ),
                            _StatusTile(
                              label: 'Payment Status',
                              value: (paid ? 'PAID' : order.paymentStatus)
                                  .toUpperCase(),
                              valueColor: paid
                                  ? NovaColors.greenPrimary
                                  : NovaColors.inkPrimary,
                            ),
                            _StatusTile(
                              label: 'Payment Method',
                              value: order.paymentMethod == 'aba_payway'
                                  ? 'ABA PAYWAY'
                                  : 'COD',
                            ),
                            _StatusTile(
                              label: 'Total',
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
                                  'PAYMENT DETAILS — ${order.paymentMethod == 'aba_payway' ? 'ABA PAYWAY' : 'COD'}',
                                  style: const TextStyle(
                                    fontSize: 10.5,
                                    fontWeight: FontWeight.w700,
                                    letterSpacing: 1.0,
                                    color: NovaColors.greenPrimary,
                                  ),
                                ),
                                const SizedBox(height: 10),
                                if (tranId != null && tranId.isNotEmpty)
                                  _metaRow('ABA PayWay Reference', tranId,
                                      mono: true),
                                if (apv != null && apv.isNotEmpty) ...[
                                  const SizedBox(height: 5),
                                  _metaRow(
                                    'Approval Code (APV)',
                                    apv,
                                    mono: true,
                                    highlight: true,
                                  ),
                                ],
                                if (widget.verification?.transactionDate !=
                                    null) ...[
                                  const SizedBox(height: 5),
                                  _metaRow(
                                    'Gateway Date',
                                    widget.verification!.transactionDate!,
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ],

                        // Purchased Items & Financial Breakdown
                        const SizedBox(height: 20),
                        const Text(
                          'ORDER SUMMARY & SNAPSHOTS',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 1.0,
                            color: NovaColors.inkPrimary,
                          ),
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
                          'Subtotal',
                          state.formatPrice(usdAmount: order.subtotal),
                        ),
                        if (discountVal > 0) ...[
                          const SizedBox(height: 5),
                          _metaRow(
                            'Discount',
                            '-${state.formatPrice(usdAmount: order.discountTotal)}',
                            highlight: true,
                          ),
                        ],
                        const SizedBox(height: 5),
                        _metaRow(
                          'Shipping Fee',
                          state.formatPrice(usdAmount: order.shippingFee),
                        ),
                        const Padding(
                          padding: EdgeInsets.symmetric(vertical: 10),
                          child: Divider(height: 1, color: NovaColors.border),
                        ),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const Text(
                              'Grand Total',
                              style: TextStyle(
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
                          const Text(
                            'DELIVERY DESTINATION',
                            style: TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 1.0,
                              color: NovaColors.inkPrimary,
                            ),
                          ),
                          const SizedBox(height: 5),
                          Text(
                            '${order.customerName}${order.customerPhone != null && order.customerPhone!.isNotEmpty ? ' (${order.customerPhone})' : ''} — ${[
                              if (order.addressLine1.isNotEmpty)
                                order.addressLine1,
                              if (order.cityProvince.isNotEmpty)
                                order.cityProvince,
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

                        // Stacked / Responsive Action Buttons
                        SizedBox(
                          width: double.infinity,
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
                                : const Icon(Icons.download_rounded, size: 18),
                            label: const Text('Download Receipt'),
                          ),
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
                                  state.setSelectedTab(3);
                                  Navigator.of(context)
                                      .popUntil((r) => r.isFirst);
                                },
                                child: const Text('Track Order'),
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
                                child: const Text('Continue Shopping'),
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
        const Spacer(),
        Text(
          value,
          style: TextStyle(
            fontSize: 12.5,
            fontFamily: mono ? 'monospace' : null,
            fontWeight: FontWeight.w700,
            color: highlight ? NovaColors.greenPrimary : NovaColors.inkPrimary,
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
        color: NovaColors.bgSecondary,
        borderRadius: BorderRadius.circular(12),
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

class _OfficialSuccessBannerPainter extends CustomPainter {
  const _OfficialSuccessBannerPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final bgPaint = Paint()
      ..shader = const LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [Color(0xFFEAF7FC), Color(0xFFF3FBF7)],
      ).createShader(Rect.fromLTWH(0, 0, size.width, size.height));
    canvas.drawRect(Rect.fromLTWH(0, 0, size.width, size.height), bgPaint);

    final hillPaint = Paint()..color = const Color(0xFFD8F0E5);
    final hill = Path()
      ..moveTo(0, size.height * 0.80)
      ..quadraticBezierTo(
        size.width * 0.28,
        size.height * 0.68,
        size.width * 0.56,
        size.height * 0.78,
      )
      ..quadraticBezierTo(
        size.width * 0.82,
        size.height * 0.86,
        size.width,
        size.height * 0.72,
      )
      ..lineTo(size.width, size.height)
      ..lineTo(0, size.height)
      ..close();
    canvas.drawPath(hill, hillPaint);

    final cloudPaint = Paint()..color = Colors.white.withValues(alpha: 0.72);
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(size.width * 0.14, size.height * 0.20, 50, 12),
        const Radius.circular(99),
      ),
      cloudPaint,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(size.width * 0.74, size.height * 0.22, 42, 11),
        const Radius.circular(99),
      ),
      cloudPaint,
    );

    const flagWidth = 96.0;
    const flagHeight = 56.0;
    final poleX = (size.width - flagWidth) / 2;
    final flagTop = size.height * 0.22;

    final flagRect = RRect.fromRectAndRadius(
      Rect.fromLTWH(poleX, flagTop, flagWidth, flagHeight),
      const Radius.circular(10),
    );
    canvas.drawShadow(
      Path()..addRRect(flagRect),
      Colors.black.withValues(alpha: 0.12),
      8,
      false,
    );
    canvas.drawRRect(flagRect, Paint()..color = Colors.white);

    final polePaint = Paint()
      ..color = const Color(0xFF4E7A69)
      ..strokeWidth = 2.5
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(
      Offset(poleX, flagTop - 7),
      Offset(poleX, size.height * 0.86),
      polePaint,
    );
    canvas.drawCircle(
      Offset(poleX, flagTop - 9),
      3.2,
      Paint()..color = NovaColors.greenPrimary,
    );

    final center = Offset(poleX + flagWidth / 2, flagTop + flagHeight / 2);
    canvas.drawCircle(center, 18, Paint()..color = const Color(0xFF22A05B));
    final checkPaint = Paint()
      ..color = Colors.white
      ..strokeWidth = 3.0
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    final check = Path()
      ..moveTo(center.dx - 7.5, center.dy + 0.5)
      ..lineTo(center.dx - 2.0, center.dy + 6.0)
      ..lineTo(center.dx + 8.0, center.dy - 5.0);
    canvas.drawPath(check, checkPaint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

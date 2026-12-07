import 'dart:async';
import 'dart:ui' as ui;
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/file_export_helper.dart';
import '../../core/utils/formatters.dart';
import '../../models/cart_order_models.dart';
import '../../providers/app_state.dart';
import '../../services/payway_sdk_adapter.dart';
import '../../widgets/nova_widgets.dart';
import 'order_success_screen.dart';

typedef ExternalUriLauncher = Future<bool> Function(Uri uri);

class KhqrCheckoutOutcome {
  const KhqrCheckoutOutcome({
    required this.state,
    this.session,
    this.verification,
    this.message,
  });

  final String state;
  final PayWayMobileKhqrSession? session;
  final PayWayVerificationResult? verification;
  final String? message;
}

/// Presents the redesigned NovaTrend × ABA KHQR checkout right over CheckoutScreen:
/// - Desktop / Chrome / Tablet (>= 600px): crisp floating centered modal dialog
/// - Mobile phones (< 600px): balanced rounded bottom sheet with safe viewport height
Future<KhqrCheckoutOutcome?> showKhqrCheckoutModal(
  BuildContext context, {
  required OrderRecord order,
  PayWayMobileKhqrSession? initialSession,
  int lifetimeMinutes = 15,
  Duration pollInterval = const Duration(milliseconds: 2500),
  bool enablePolling = true,
  Duration celebrationDelay = const Duration(milliseconds: 700),
  ExternalUriLauncher? onLaunchExternalUri,
}) {
  final isWide = MediaQuery.sizeOf(context).width >= 600;

  if (isWide) {
    return showGeneralDialog<KhqrCheckoutOutcome>(
      context: context,
      barrierDismissible: false,
      barrierLabel: 'ABA KHQR Checkout',
      barrierColor: Colors.black.withValues(alpha: 0.48),
      transitionDuration: const Duration(milliseconds: 200),
      pageBuilder: (dialogCtx, _, _) {
        final screenH = MediaQuery.sizeOf(dialogCtx).height;
        final modalH = (screenH * 0.90).clamp(520.0, 720.0);
        return Center(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
            child: Material(
              color: Colors.transparent,
              child: Container(
                width: 416,
                height: modalH,
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: NovaColors.border),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.18),
                      blurRadius: 42,
                      offset: const Offset(0, 18),
                    ),
                  ],
                ),
                clipBehavior: Clip.antiAlias,
                child: KhqrCheckoutView(
                  order: order,
                  initialSession: initialSession,
                  lifetimeMinutes: lifetimeMinutes,
                  pollInterval: pollInterval,
                  enablePolling: enablePolling,
                  celebrationDelay: celebrationDelay,
                  onLaunchExternalUri: onLaunchExternalUri,
                  isModal: true,
                  navigateOnSuccess: false,
                ),
              ),
            ),
          ),
        );
      },
      transitionBuilder: (_, anim, _, child) {
        final curved = CurvedAnimation(parent: anim, curve: Curves.easeOutCubic);
        return FadeTransition(
          opacity: curved,
          child: ScaleTransition(
            scale: Tween<double>(begin: 0.96, end: 1.0).animate(curved),
            child: child,
          ),
        );
      },
    );
  }

  return showModalBottomSheet<KhqrCheckoutOutcome>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    isDismissible: false,
    enableDrag: false,
    backgroundColor: Colors.white,
    barrierColor: Colors.black.withValues(alpha: 0.48),
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
    ),
    clipBehavior: Clip.antiAlias,
    builder: (sheetCtx) {
      final h = (MediaQuery.sizeOf(sheetCtx).height * 0.92).clamp(520.0, 780.0);
      return SizedBox(
        height: h,
        child: KhqrCheckoutView(
          order: order,
          initialSession: initialSession,
          lifetimeMinutes: lifetimeMinutes,
          pollInterval: pollInterval,
          enablePolling: enablePolling,
          celebrationDelay: celebrationDelay,
          onLaunchExternalUri: onLaunchExternalUri,
          isModal: true,
          navigateOnSuccess: false,
        ),
      );
    },
  );
}

/// Official native ABA PayWay KHQR checkout view aligned with:
/// - NovaTrend Skin website aesthetics (`#FFFFFF` clean white, `#164A36` emerald, `#E7EAE7` hairlines)
/// - NBC Bakong KHQR card visual guideline (`#E1232E` top fold header, crisp merchant & tabular amount,
///   dashed divider, clean scannable QR with zero third-party card/COD badges inside the card)
/// - Real-time ABA Mobile UAT Sandbox auto-verification (`check-transaction-2` every 2.5s + instant
///   `AppLifecycleState.resumed` check + animated green approval handoff to `OrderSuccessScreen`)
/// - Clean `close-transaction` cancellation so closed QRs cannot accept late payments.
class KhqrCheckoutView extends StatefulWidget {
  const KhqrCheckoutView({
    super.key,
    required this.order,
    this.initialSession,
    this.lifetimeMinutes = 15,
    this.pollInterval = const Duration(milliseconds: 2500),
    this.enablePolling = true,
    this.celebrationDelay = const Duration(milliseconds: 700),
    this.onLaunchExternalUri,
    this.isModal = false,
    this.navigateOnSuccess = true,
  });

  final OrderRecord order;
  final PayWayMobileKhqrSession? initialSession;
  final int lifetimeMinutes;
  final Duration pollInterval;
  final bool enablePolling;
  final Duration celebrationDelay;
  final ExternalUriLauncher? onLaunchExternalUri;
  final bool isModal;
  final bool navigateOnSuccess;

  @override
  State<KhqrCheckoutView> createState() => _KhqrCheckoutViewState();
}

class _KhqrCheckoutViewState extends State<KhqrCheckoutView>
    with WidgetsBindingObserver {
  PayWayMobileKhqrSession? _session;
  Uint8List? _decodedQrBytes;
  PayWayVerificationResult? _approvedResult;

  bool _loadingSession = false;
  bool _verifying = false;
  bool _closing = false;
  bool _downloadingQr = false;
  bool _launchingApp = false;
  bool _launchedExternalApp = false;
  bool _showStoreFallback = false;
  bool _pulseHigh = true;
  bool _finished = false;
  int _consecutivePollErrors = 0;

  String? _fatalError;
  String? _inlineNotice;
  String _lastState = 'pending';
  String _statusText = 'Auto-verifying · Scan with ABA Mobile';

  int _remainingSeconds = 0;
  Timer? _countdownTimer;
  Timer? _pollTimer;

  bool get _isExpired => _session != null && _remainingSeconds <= 0;
  bool get _isFailed => _lastState == 'declined' || _lastState == 'cancelled';
  bool get _isApproved => _approvedResult != null;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);

    final initial = widget.initialSession;
    if (initial != null) {
      _applySession(initial);
    } else {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _generateSession();
      });
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _countdownTimer?.cancel();
    _pollTimer?.cancel();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Returning from ABA Mobile (or ABA UAT app) triggers immediate server-side verification.
    if (state == AppLifecycleState.resumed &&
        mounted &&
        _session != null &&
        !_finished &&
        !_isApproved &&
        (_launchedExternalApp || !_isExpired)) {
      _verifyNow(silent: false, fromResume: true);
    }
  }

  void _applySession(PayWayMobileKhqrSession session) {
    final nowUtc = DateTime.now().toUtc();
    final expiresAt = session.expiresAtDateTime;
    final seconds = expiresAt != null
        ? expiresAt.difference(nowUtc).inSeconds
        : session.lifetimeMinutes * 60;

    setState(() {
      _session = session;
      _decodedQrBytes = session.decodeQrImageBytes();
      _remainingSeconds = seconds > 0 ? seconds : 0;
      _loadingSession = false;
      _fatalError = null;
      _inlineNotice = null;
      _showStoreFallback = false;
      _consecutivePollErrors = 0;
      _lastState = 'pending';
      _statusText = _remainingSeconds > 0
          ? 'Auto-verifying · Scan with ABA Mobile'
          : 'KHQR expired — generate a new code';
    });

    _startCountdown();
    if (_remainingSeconds > 0 && widget.enablePolling) {
      _startAutoPolling();
    }
  }

  Future<void> _generateSession() async {
    if (_loadingSession || _isApproved) return;
    _countdownTimer?.cancel();
    _pollTimer?.cancel();

    setState(() {
      _loadingSession = true;
      _fatalError = null;
      _inlineNotice = null;
      _showStoreFallback = false;
      _statusText = 'Generating official ABA KHQR...';
    });

    try {
      final session = await context.read<AppState>().repository.createMobilePayWayKhqr(
            orderNumber: widget.order.orderNumber,
            email: widget.order.customerEmail,
            phone: widget.order.customerPhone,
            lifetime: widget.lifetimeMinutes,
            returnDeeplinkScheme:
                PayWaySdkAdapter.defaultReturnDeeplink.androidScheme,
          );
      if (!mounted) return;
      _applySession(session);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loadingSession = false;
        _fatalError = cleanCatalogLabel(e.toString());
        _statusText = 'Unable to create KHQR';
      });
    }
  }

  void _startCountdown() {
    _countdownTimer?.cancel();
    if (_remainingSeconds <= 0) return;

    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted || _isApproved) {
        timer.cancel();
        return;
      }
      if (_remainingSeconds <= 1) {
        timer.cancel();
        _pollTimer?.cancel();
        setState(() {
          _remainingSeconds = 0;
          _statusText = 'KHQR expired — generate a new code';
        });
      } else {
        setState(() {
          _remainingSeconds -= 1;
          _pulseHigh = !_pulseHigh;
        });
      }
    });
  }

  void _startAutoPolling() {
    _pollTimer?.cancel();
    if (!widget.enablePolling) return;
    _pollTimer = Timer.periodic(widget.pollInterval, (_) {
      if (mounted &&
          _session != null &&
          !_isExpired &&
          !_isFailed &&
          !_isApproved &&
          !_finished) {
        _verifyNow(silent: true);
      }
    });
  }

  Future<void> _verifyNow({bool silent = false, bool fromResume = false}) async {
    if (_verifying || _closing || _finished || _isApproved) return;
    final tranId =
        _session?.tranId ?? widget.order.payments.firstOrNull?.providerReference;

    _verifying = true;
    if (!silent && mounted) {
      setState(() {
        _inlineNotice = null;
        _statusText = fromResume
            ? 'Checking ABA Mobile payment...'
            : 'Verifying with ABA PayWay...';
      });
    }

    try {
      final state = context.read<AppState>();
      final res = await state.repository.verifyPayWayPayment(
        orderNumber: widget.order.orderNumber,
        tranId: tranId,
        email: widget.order.customerEmail,
        phone: widget.order.customerPhone,
      );

      if (!mounted || _finished) return;
      _consecutivePollErrors = 0;

      if (res.isApproved) {
        _countdownTimer?.cancel();
        _pollTimer?.cancel();
        setState(() {
          _approvedResult = res;
          _lastState = 'approved';
          _inlineNotice = null;
          _statusText = 'Payment verified by ABA PayWay';
        });

        await state.loadCart();
        if (widget.celebrationDelay > Duration.zero) {
          await Future<void>.delayed(widget.celebrationDelay);
        }
        if (!mounted || _finished) return;
        _finished = true;

        final outcome = KhqrCheckoutOutcome(
          state: 'approved',
          session: _session,
          verification: res,
          message: res.message,
        );
        if (!widget.navigateOnSuccess) {
          Navigator.of(context).pop(outcome);
          return;
        }
        Navigator.of(context).pushReplacement<void, KhqrCheckoutOutcome>(
          MaterialPageRoute(
            builder: (_) => OrderSuccessScreen(
              order: widget.order,
              verification: res,
            ),
          ),
          result: outcome,
        );
        return;
      }

      if (res.state == 'pre_auth') {
        setState(() {
          _lastState = 'pre_auth';
          _statusText = 'Pre-authorized · Awaiting capture';
        });
      } else if (res.state == 'declined' || res.state == 'cancelled') {
        _pollTimer?.cancel();
        setState(() {
          _lastState = res.state;
          _statusText = res.state == 'declined'
              ? 'Payment declined by ABA PayWay'
              : 'Payment closed / cancelled';
          _inlineNotice = res.message.isNotEmpty
              ? res.message
              : 'Generate a new KHQR code to try again.';
        });
      } else if (!silent) {
        setState(() {
          _lastState = 'pending';
          _statusText = _isExpired
              ? 'KHQR expired — still awaiting payment'
              : 'Auto-verifying · Scan with ABA Mobile';
        });
      }
    } catch (e) {
      if (!mounted || _finished) return;
      _consecutivePollErrors += 1;
      final cleaned = cleanCatalogLabel(e.toString());
      if (!silent || _consecutivePollErrors >= 2) {
        setState(() {
          _inlineNotice = cleaned;
          _statusText = 'Verification check paused — tap Verify Now';
        });
      }
    } finally {
      _verifying = false;
      if (!silent && mounted && !_isApproved) {
        setState(() {});
      }
    }
  }

  Future<void> _openAbaMobileApp() async {
    final session = _session;
    if (session == null || !session.hasDeeplink || _isExpired || _launchingApp) {
      return;
    }

    final uri = Uri.tryParse(session.abapayDeeplink!.trim());
    if (uri == null) {
      setState(() {
        _inlineNotice =
            'Deep link unavailable. Scan the KHQR code with your banking app.';
      });
      return;
    }

    if (kIsWeb && widget.onLaunchExternalUri == null) {
      setState(() {
        _inlineNotice =
            'App-to-app handoff runs on Android & iOS phones. Scan this KHQR directly with your ABA Mobile UAT app — status auto-verifies here.';
        _showStoreFallback =
            session.playStore != null || session.appStore != null;
      });
      return;
    }

    setState(() {
      _launchingApp = true;
      _inlineNotice = null;
    });

    try {
      final launched = widget.onLaunchExternalUri != null
          ? await widget.onLaunchExternalUri!(uri)
          : await launchUrl(uri, mode: LaunchMode.externalApplication);

      if (!mounted) return;
      if (launched) {
        setState(() {
          _launchedExternalApp = true;
          _showStoreFallback = false;
          _statusText = 'Opened ABA Mobile · Return to confirm';
        });
      } else {
        setState(() {
          _showStoreFallback =
              session.playStore != null || session.appStore != null;
          _inlineNotice =
              'ABA Mobile is not installed on this device. Scan or download the KHQR above.';
        });
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _showStoreFallback =
            session.playStore != null || session.appStore != null;
        _inlineNotice =
            'Could not launch ABA Mobile. Scan or download the KHQR above instead.';
      });
    } finally {
      if (mounted) setState(() => _launchingApp = false);
    }
  }

  Future<void> _openExternalUrl(String url, String label) async {
    final uri = Uri.tryParse(url.trim());
    if (uri == null) return;
    try {
      final ok = widget.onLaunchExternalUri != null
          ? await widget.onLaunchExternalUri!(uri)
          : await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (!ok && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not open $label.')),
        );
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not open $label.')),
        );
      }
    }
  }

  Future<void> _downloadQrPng() async {
    final session = _session;
    if (session == null || _isExpired || _downloadingQr) return;

    setState(() => _downloadingQr = true);
    try {
      Uint8List? pngBytes = _decodedQrBytes;

      if ((pngBytes == null || pngBytes.isEmpty) && session.hasQrString) {
        final painter = QrPainter(
          data: session.qrString!.trim(),
          version: QrVersions.auto,
          gapless: true,
          errorCorrectionLevel: QrErrorCorrectLevel.H,
          eyeStyle: const QrEyeStyle(
            eyeShape: QrEyeShape.square,
            color: Colors.black,
          ),
          dataModuleStyle: const QrDataModuleStyle(
            dataModuleShape: QrDataModuleShape.square,
            color: Colors.black,
          ),
        );
        const totalSize = 680.0;
        const pad = 52.0;
        final recorder = ui.PictureRecorder();
        final canvas = Canvas(recorder);
        canvas.drawRect(
          const Rect.fromLTWH(0, 0, totalSize, totalSize),
          Paint()..color = Colors.white,
        );
        canvas.save();
        canvas.translate(pad, pad);
        painter.paint(canvas, const Size(totalSize - pad * 2, totalSize - pad * 2));
        canvas.restore();
        final image = await recorder.endRecording().toImage(
              totalSize.toInt(),
              totalSize.toInt(),
            );
        final byteData = await image.toByteData(format: ui.ImageByteFormat.png);
        pngBytes = byteData?.buffer.asUint8List();
      }

      if (pngBytes == null || pngBytes.isEmpty) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('QR image is unavailable for export.')),
        );
        return;
      }

      final fileName = 'NovaTrend-KHQR-${session.tranId}.png';
      final saved = await saveExportFile(
        bytes: pngBytes,
        fileName: fileName,
        mimeType: 'image/png',
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            kIsWeb
                ? 'Downloaded $fileName — upload it inside ABA Mobile or any KHQR app.'
                : saved != null
                    ? 'Saved $fileName. You can also screenshot the KHQR card.'
                    : 'Take a screenshot of the KHQR card to upload in your banking app.',
          ),
          duration: const Duration(seconds: 3),
        ),
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not export PNG — screenshot the QR card instead.')),
      );
    } finally {
      if (mounted) setState(() => _downloadingQr = false);
    }
  }

  Future<void> _copyKhqr() async {
    final qr = _session?.qrString?.trim();
    if (qr == null || qr.isEmpty) return;
    await Clipboard.setData(ClipboardData(text: qr));
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('KHQR string copied to clipboard.'),
        duration: Duration(seconds: 2),
      ),
    );
  }

  Future<void> _confirmCancelPayment() async {
    final session = _session;
    if (session == null || _closing || _isApproved) return;

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogCtx) => AlertDialog(
        title: const Text('Cancel & Close Payment?'),
        content: const Text(
          'Calls ABA PayWay Close Transaction so this KHQR stops accepting payment immediately. Any late scan will be rejected or reversed.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogCtx).pop(false),
            child: const Text('Keep Open'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: NovaColors.danger),
            onPressed: () => Navigator.of(dialogCtx).pop(true),
            child: const Text('Close Payment'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    _countdownTimer?.cancel();
    _pollTimer?.cancel();
    setState(() {
      _closing = true;
      _statusText = 'Closing transaction at ABA PayWay...';
    });

    try {
      final res = await context.read<AppState>().repository.closePayWayTransaction(
            orderNumber: widget.order.orderNumber,
            tranId: session.tranId,
            email: widget.order.customerEmail,
            phone: widget.order.customerPhone,
          );
      if (!mounted) return;
      _finished = true;
      Navigator.of(context).pop(
        KhqrCheckoutOutcome(
          state: 'cancelled',
          session: null,
          message: res.message,
        ),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _closing = false;
        _inlineNotice = cleanCatalogLabel(e.toString());
        _statusText = 'Could not close — tap Verify Now first';
      });
      if (!_isExpired && widget.enablePolling) _startAutoPolling();
    }
  }

  void _dismiss() {
    if (_closing || _isApproved) return;
    Navigator.of(context).pop(
      KhqrCheckoutOutcome(
        state: _lastState,
        session: _session,
        message: _statusText,
      ),
    );
  }

  String _fmtTimer(int totalSeconds) {
    final s = totalSeconds < 0 ? 0 : totalSeconds;
    return '${(s ~/ 60).toString().padLeft(2, '0')}:${(s % 60).toString().padLeft(2, '0')}';
  }

  String _fmtAmount(String raw, String currency) {
    final n = double.tryParse(raw) ?? 0;
    return currency.toUpperCase() == 'KHR'
        ? NumberFormat('#,##0', 'en_US').format(n.round())
        : NumberFormat('#,##0.00', 'en_US').format(n);
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final session = _session;
    final warningTime =
        session != null && _remainingSeconds > 0 && _remainingSeconds <= 120;

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _dismiss();
      },
      child: Scaffold(
        backgroundColor: NovaColors.bgSecondary,
        body: SafeArea(
          top: !widget.isModal,
          bottom: false,
          child: Column(
            children: [
              _buildTopHeader(session, warningTime),
              Expanded(
                child: _isApproved
                    ? _buildApprovedCelebration(_approvedResult!)
                    : _loadingSession
                        ? _buildLoadingView()
                        : _fatalError != null && session == null
                            ? _buildErrorView(_fatalError!)
                            : session == null
                                ? _buildLoadingView()
                                : _buildMainContent(session),
              ),
              if (session != null && !_isApproved)
                _CompactTotalsBar(
                  order: widget.order,
                  session: session,
                  exchangeRate: state.exchangeRate,
                  isLiveAbaRate: state.abaExchangeRate?.isLiveAba == true,
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildTopHeader(PayWayMobileKhqrSession? session, bool warningTime) {
    final isPhoneSheet = widget.isModal && MediaQuery.sizeOf(context).width < 600;

    return Container(
      color: Colors.white,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (isPhoneSheet)
            Container(
              width: 36,
              height: 4,
              margin: const EdgeInsets.only(top: 8),
              decoration: BoxDecoration(
                color: const Color(0xFFD5DCE2),
                borderRadius: BorderRadius.circular(99),
              ),
            ),
          Padding(
            padding: EdgeInsets.fromLTRB(16, isPhoneSheet ? 8 : 12, 12, 11),
            child: Row(
              children: [
                const AbaKhqrBadge(size: 36),
                const SizedBox(width: 11),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Pay with ABA KHQR',
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                          color: NovaColors.inkPrimary,
                          letterSpacing: -0.2,
                        ),
                      ),
                      Text(
                        widget.order.orderNumber,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontFamily: 'monospace',
                          fontSize: 11,
                          color: NovaColors.inkSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
                if (session != null && !_isApproved) ...[
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                    decoration: BoxDecoration(
                      color: _isExpired
                          ? NovaColors.dangerSoft
                          : warningTime
                              ? NovaColors.warningSoft
                              : NovaColors.greenSoft,
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(
                        color: _isExpired
                            ? NovaColors.abaRed.withValues(alpha: 0.35)
                            : warningTime
                                ? NovaColors.warning.withValues(alpha: 0.35)
                                : NovaColors.greenPrimary.withValues(alpha: 0.2),
                      ),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.schedule_rounded,
                          size: 13,
                          color: _isExpired
                              ? NovaColors.abaRed
                              : warningTime
                                  ? NovaColors.warning
                                  : NovaColors.greenPrimary,
                        ),
                        const SizedBox(width: 4),
                        Text(
                          _isExpired ? 'EXPIRED' : _fmtTimer(_remainingSeconds),
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w700,
                            color: _isExpired
                                ? NovaColors.abaRed
                                : warningTime
                                    ? NovaColors.warning
                                    : NovaColors.greenPrimary,
                            fontFeatures: const [FontFeature.tabularFigures()],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                ],
                Material(
                  color: NovaColors.bgHover,
                  shape: const CircleBorder(),
                  child: InkWell(
                    customBorder: const CircleBorder(),
                    onTap: (_closing || _isApproved) ? null : _dismiss,
                    child: const Tooltip(
                      message: 'Close KHQR checkout',
                      child: SizedBox(
                        width: 32,
                        height: 32,
                        child: Icon(
                          Icons.close_rounded,
                          size: 18,
                          color: NovaColors.inkPrimary,
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const Divider(height: 1, color: NovaColors.border),
        ],
      ),
    );
  }

  Widget _buildMainContent(PayWayMobileKhqrSession session) {
    final merchantName = cleanCatalogLabel(session.merchantName);
    final amountText = _fmtAmount(session.amount, session.currency);
    final hasImage = _decodedQrBytes != null && _decodedQrBytes!.isNotEmpty;
    final hasQr = hasImage || session.hasQrString;

    return LayoutBuilder(
      builder: (context, constraints) {
        // Dynamically size QR square so card + utility row + primary CTA fit above the fold
        final qrSize = (constraints.maxHeight - 290).clamp(148.0, 208.0);
        final cardWidth = (qrSize + (hasImage ? 32.0 : 48.0)).clamp(228.0, 282.0);

        return SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(18, 12, 18, 12),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 364),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  // Live pulsing auto-verify status badge
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 12, vertical: 5.5),
                    decoration: BoxDecoration(
                      color: (_isFailed || _isExpired)
                          ? NovaColors.dangerSoft
                          : Colors.white,
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(
                        color: (_isFailed || _isExpired)
                            ? NovaColors.danger.withValues(alpha: 0.28)
                            : NovaColors.border,
                      ),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (_closing)
                          const SizedBox(
                            width: 10,
                            height: 10,
                            child: CircularProgressIndicator(
                              strokeWidth: 1.8,
                              color: NovaColors.abaBlue,
                            ),
                          )
                        else
                          AnimatedContainer(
                            duration: const Duration(milliseconds: 450),
                            width: 7,
                            height: 7,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: (_isFailed || _isExpired)
                                  ? NovaColors.danger
                                  : NovaColors.greenSecondary.withValues(
                                      alpha: _pulseHigh ? 1.0 : 0.35,
                                    ),
                            ),
                          ),
                        const SizedBox(width: 7),
                        Flexible(
                          child: Text(
                            _statusText,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w600,
                              color: (_isFailed || _isExpired)
                                  ? NovaColors.danger
                                  : NovaColors.inkSecondary,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),

                  const SizedBox(height: 12),

                  // Official NBC Bakong KHQR Digital Card — crisp proportions, zero clutter
                  _OfficialKhqrCard(
                    width: cardWidth,
                    qrSize: qrSize,
                    merchantName:
                        merchantName.isEmpty ? 'NovaTrend Skin' : merchantName,
                    formattedAmount: amountText,
                    currency: session.currency,
                    qrImageBytes: _decodedQrBytes,
                    qrString: session.qrString,
                    expired: _isExpired,
                    onRegenerate: _generateSession,
                  ),

                  const SizedBox(height: 11),
                  const Text(
                    'Scan with ABA Mobile or any KHQR banking app',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w500,
                      color: NovaColors.inkSecondary,
                    ),
                  ),

                  // Single clean utility bar: Download QR · Copy KHQR · Verify Now (wraps safely on narrow phones)
                  if (!_isExpired && !_isFailed) ...[
                    const SizedBox(height: 10),
                    Wrap(
                      alignment: WrapAlignment.center,
                      spacing: 8,
                      runSpacing: 6,
                      children: [
                        if (hasQr)
                          _UtilityPill(
                            icon: Icons.download_rounded,
                            label: _downloadingQr ? 'Saving...' : 'Download QR',
                            onTap: _downloadingQr ? null : _downloadQrPng,
                          ),
                        if (session.hasQrString)
                          _UtilityPill(
                            icon: Icons.copy_rounded,
                            label: 'Copy KHQR',
                            onTap: _closing ? null : _copyKhqr,
                          ),
                        _UtilityPill(
                          icon: Icons.refresh_rounded,
                          label: 'Verify Now',
                          accent: true,
                          onTap: _closing ? null : () => _verifyNow(silent: false),
                        ),
                      ],
                    ),
                  ],

                  if (_inlineNotice != null) ...[
                    const SizedBox(height: 10),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 9,
                      ),
                      decoration: BoxDecoration(
                        color: NovaColors.warningSoft,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: NovaColors.warning.withValues(alpha: 0.28),
                        ),
                      ),
                      child: Text(
                        _inlineNotice!,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontSize: 11.5,
                          height: 1.35,
                          color: NovaColors.inkPrimary,
                        ),
                      ),
                    ),
                  ],

                  const SizedBox(height: 12),

                  // Primary CTA (fits cleanly above footer!)
                  if (_isExpired || _isFailed)
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: NovaColors.greenPrimary,
                          minimumSize: const Size(0, 44),
                        ),
                        onPressed: _loadingSession ? null : _generateSession,
                        icon: const Icon(Icons.qr_code_2_rounded, size: 18),
                        label: const Text('GENERATE NEW KHQR'),
                      ),
                    )
                  else if (session.hasDeeplink)
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: NovaColors.abaBlue,
                          minimumSize: const Size(0, 44),
                        ),
                        onPressed:
                            (_launchingApp || _closing) ? null : _openAbaMobileApp,
                        icon: _launchingApp
                            ? const SizedBox(
                                width: 15,
                                height: 15,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : const Icon(Icons.open_in_new_rounded, size: 17),
                        label: const Text('OPEN ABA MOBILE APP'),
                      ),
                    )
                  else if (session.hasCheckoutQrUrl)
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: NovaColors.abaBlue,
                          minimumSize: const Size(0, 44),
                        ),
                        onPressed: () => _openExternalUrl(
                          session.checkoutQrUrl!,
                          'ABA KHQR page',
                        ),
                        icon: const Icon(Icons.qr_code_scanner_rounded, size: 17),
                        label: const Text('OPEN HOSTED KHQR'),
                      ),
                    ),

                  if (_showStoreFallback &&
                      (session.playStore != null || session.appStore != null)) ...[
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        if (session.playStore != null)
                          Expanded(
                            child: OutlinedButton.icon(
                              style: OutlinedButton.styleFrom(
                                minimumSize: const Size(0, 36),
                                backgroundColor: Colors.white,
                              ),
                              onPressed: () => _openExternalUrl(
                                session.playStore!,
                                'Google Play',
                              ),
                              icon: const Icon(Icons.shop_rounded, size: 15),
                              label: const Text('Google Play', style: TextStyle(fontSize: 12)),
                            ),
                          ),
                        if (session.playStore != null && session.appStore != null)
                          const SizedBox(width: 8),
                        if (session.appStore != null)
                          Expanded(
                            child: OutlinedButton.icon(
                              style: OutlinedButton.styleFrom(
                                minimumSize: const Size(0, 36),
                                backgroundColor: Colors.white,
                              ),
                              onPressed: () => _openExternalUrl(
                                session.appStore!,
                                'App Store',
                              ),
                              icon: const Icon(Icons.phone_iphone_rounded, size: 15),
                              label: const Text('App Store', style: TextStyle(fontSize: 12)),
                            ),
                          ),
                      ],
                    ),
                  ],

                  if (!_isExpired && !_isFailed) ...[
                    const SizedBox(height: 6),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        TextButton(
                          onPressed:
                              (_loadingSession || _closing) ? null : _generateSession,
                          style: TextButton.styleFrom(
                            foregroundColor: NovaColors.inkSecondary,
                            minimumSize: Size.zero,
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 4,
                            ),
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            textStyle: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          child: const Text('New QR'),
                        ),
                        const Text('·', style: TextStyle(color: NovaColors.inkMuted)),
                        TextButton(
                          onPressed: _closing ? null : _confirmCancelPayment,
                          style: TextButton.styleFrom(
                            foregroundColor: NovaColors.danger,
                            minimumSize: Size.zero,
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 4,
                            ),
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            textStyle: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          child: const Text('Cancel Payment'),
                        ),
                        if (session.hasCheckoutQrUrl && session.hasDeeplink) ...[
                          const Text('·', style: TextStyle(color: NovaColors.inkMuted)),
                          TextButton(
                            onPressed: () => _openExternalUrl(
                              session.checkoutQrUrl!,
                              'ABA QR page',
                            ),
                            style: TextButton.styleFrom(
                              foregroundColor: NovaColors.abaBlue,
                              minimumSize: Size.zero,
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 4,
                              ),
                              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              textStyle: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            child: const Text('QR Link'),
                          ),
                        ],
                      ],
                    ),
                  ],

                  const SizedBox(height: 2),
                  Text(
                    'Ref ${session.tranId}${session.traceId != null ? ' · ${session.traceId}' : ''}',
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 10,
                      color: NovaColors.inkMuted,
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildApprovedCelebration(PayWayVerificationResult res) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 72,
              height: 72,
              decoration: BoxDecoration(
                color: NovaColors.greenSoft,
                shape: BoxShape.circle,
                border: Border.all(
                  color: NovaColors.greenPrimary.withValues(alpha: 0.25),
                  width: 2,
                ),
              ),
              child: const Icon(
                Icons.check_rounded,
                color: NovaColors.greenPrimary,
                size: 38,
              ),
            ),
            const SizedBox(height: 16),
            Text(
              'Payment Approved!',
              style: NovaTheme.display(
                fontSize: 22,
                color: NovaColors.greenPrimary,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              '\$${res.amount} ${res.currency}${res.apv != null ? ' · APV ${res.apv}' : ''}',
              style: const TextStyle(
                fontFamily: 'monospace',
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: NovaColors.inkPrimary,
              ),
            ),
            const SizedBox(height: 8),
            const Text(
              'Verified server-side by ABA PayWay. Opening receipt...',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 12.5, color: NovaColors.inkSecondary),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildLoadingView() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 58,
              height: 58,
              decoration: BoxDecoration(
                color: Colors.white,
                shape: BoxShape.circle,
                border: Border.all(color: NovaColors.border),
              ),
              padding: const EdgeInsets.all(16),
              child: const CircularProgressIndicator(
                strokeWidth: 2.5,
                color: NovaColors.greenPrimary,
              ),
            ),
            const SizedBox(height: 14),
            Text('Preparing ABA KHQR', style: NovaTheme.display(fontSize: 17)),
            const SizedBox(height: 5),
            const Text(
              'Generating your dynamic KHQR code securely via the server...',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 12.5, color: NovaColors.inkSecondary),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildErrorView(String message) {
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(22),
        child: Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: NovaColors.danger.withValues(alpha: 0.25)),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const CircleAvatar(
                radius: 24,
                backgroundColor: NovaColors.dangerSoft,
                child: Icon(Icons.error_outline_rounded, color: NovaColors.danger),
              ),
              const SizedBox(height: 12),
              Text('KHQR Unavailable', style: NovaTheme.display(fontSize: 17)),
              const SizedBox(height: 6),
              Text(
                message,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 12.5,
                  height: 1.4,
                  color: NovaColors.inkSecondary,
                ),
              ),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(backgroundColor: NovaColors.abaBlue),
                  onPressed: _generateSession,
                  icon: const Icon(Icons.refresh_rounded, size: 17),
                  label: const Text('RETRY KHQR'),
                ),
              ),
              const SizedBox(height: 8),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: _dismiss,
                  child: const Text('Back to Checkout'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _UtilityPill extends StatelessWidget {
  const _UtilityPill({
    required this.icon,
    required this.label,
    required this.onTap,
    this.accent = false,
  });

  final IconData icon;
  final String label;
  final VoidCallback? onTap;
  final bool accent;

  @override
  Widget build(BuildContext context) {
    final fg = accent ? NovaColors.greenPrimary : NovaColors.inkPrimary;
    return Material(
      color: accent ? NovaColors.greenSoft : Colors.white,
      borderRadius: BorderRadius.circular(999),
      child: InkWell(
        borderRadius: BorderRadius.circular(999),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(999),
            border: Border.all(
              color: accent
                  ? NovaColors.greenPrimary.withValues(alpha: 0.28)
                  : NovaColors.border,
            ),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 14, color: fg),
              const SizedBox(width: 5),
              Text(
                label,
                style: TextStyle(
                  fontSize: 11.5,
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

/// Sleek 2-row pinned bottom totals bar (matches website editorial style without clipping buttons).
class _CompactTotalsBar extends StatelessWidget {
  const _CompactTotalsBar({
    required this.order,
    required this.session,
    required this.exchangeRate,
    required this.isLiveAbaRate,
  });

  final OrderRecord order;
  final PayWayMobileKhqrSession session;
  final double exchangeRate;
  final bool isLiveAbaRate;

  String _fmtMoney(double v, String ccy) {
    if (ccy == 'KHR') {
      return '${NumberFormat('#,##0', 'en_US').format(v.round())} ៛';
    }
    return '\$${NumberFormat('#,##0.00', 'en_US').format(v)}';
  }

  @override
  Widget build(BuildContext context) {
    final ccy = session.currency.toUpperCase();
    final subtotal = double.tryParse(order.subtotal) ?? 0;
    final shipping = double.tryParse(order.shippingFee) ?? 0;
    final discount = double.tryParse(order.discountTotal) ?? 0;
    final total = double.tryParse(session.amount) ??
        double.tryParse(order.grandTotal) ??
        (subtotal + shipping - discount);
    final khrApprox =
        NumberFormat('#,##0', 'en_US').format((total * exchangeRate).round());
    final fxLabel = NumberFormat('#,##0', 'en_US').format(exchangeRate.round());

    final parts = <String>[
      'Subtotal ${_fmtMoney(subtotal, ccy)}',
      if (shipping > 0) 'Delivery ${_fmtMoney(shipping, ccy)}',
      if (discount > 0) 'Discount -${_fmtMoney(discount, ccy)}',
    ];

    return Container(
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(top: BorderSide(color: NovaColors.border)),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(18, 9, 18, 11),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                parts.join('  ·  '),
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 11,
                  color: NovaColors.inkSecondary,
                  fontFeatures: [FontFeature.tabularFigures()],
                ),
              ),
              const SizedBox(height: 4),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  const Text(
                    'TOTAL:',
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 0.4,
                      color: NovaColors.inkPrimary,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Flexible(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          '${NumberFormat(ccy == 'KHR' ? '#,##0' : '#,##0.00', 'en_US').format(ccy == 'KHR' ? total.round() : total)} $ccy',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 15.5,
                            fontWeight: FontWeight.w800,
                            color: NovaColors.inkPrimary,
                            fontFeatures: [FontFeature.tabularFigures()],
                          ),
                        ),
                        if (ccy == 'USD')
                          Text(
                            '≈ $khrApprox ៛ · ${isLiveAbaRate ? 'ABA FX' : 'FX'} $fxLabel',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 10.5,
                              color: NovaColors.inkMuted,
                            ),
                          ),
                      ],
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Official NBC Bakong KHQR Digital Card with tight authentic proportions & zero double padding.
class _OfficialKhqrCard extends StatelessWidget {
  const _OfficialKhqrCard({
    required this.width,
    required this.qrSize,
    required this.merchantName,
    required this.formattedAmount,
    required this.currency,
    required this.qrImageBytes,
    required this.qrString,
    required this.expired,
    required this.onRegenerate,
  });

  final double width;
  final double qrSize;
  final String merchantName;
  final String formattedAmount;
  final String currency;
  final Uint8List? qrImageBytes;
  final String? qrString;
  final bool expired;
  final VoidCallback onRegenerate;

  @override
  Widget build(BuildContext context) {
    final hasImage = qrImageBytes != null && qrImageBytes!.isNotEmpty;
    final hasString = qrString != null && qrString!.trim().isNotEmpty;

    return Container(
      width: width,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFFECEFF2)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.08),
            blurRadius: 20,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Bakong Bravery Red (#E1232E) top header with official downward right-edge fold
          SizedBox(
            height: 55,
            child: Stack(
              fit: StackFit.expand,
              children: [
                CustomPaint(painter: _KhqrHeaderFoldPainter()),
                const Positioned(
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 43,
                  child: Center(
                    child: Text(
                      'KHQR',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 2.5,
                        height: 1.0,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),

          // Merchant Name & Bold Raven Black Amount
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 2, 20, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  merchantName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Colors.black,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                const SizedBox(height: 3),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.baseline,
                  textBaseline: TextBaseline.alphabetic,
                  children: [
                    Flexible(
                      child: Text(
                        formattedAmount,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: Colors.black,
                          fontSize: 24,
                          fontWeight: FontWeight.w800,
                          letterSpacing: -0.5,
                          height: 1.05,
                          fontFeatures: [FontFeature.tabularFigures()],
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Text(
                      currency,
                      style: const TextStyle(
                        color: Colors.black,
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.4,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),

          // Dashed horizontal divider
          const SizedBox(
            height: 1,
            width: double.infinity,
            child: CustomPaint(painter: _DashedLinePainter()),
          ),

          // Crisp QR Quiet Zone (avoids double white gap when ABA sends pre-padded qrImage)
          Padding(
            padding: EdgeInsets.symmetric(
              horizontal: hasImage ? 12 : 20,
              vertical: hasImage ? 10 : 16,
            ),
            child: Center(
              child: SizedBox(
                width: qrSize,
                height: qrSize,
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    Opacity(
                      opacity: expired ? 0.16 : 1.0,
                      child: hasImage
                          ? Image.memory(
                              qrImageBytes!,
                              width: qrSize,
                              height: qrSize,
                              fit: BoxFit.contain,
                              gaplessPlayback: true,
                              semanticLabel: 'ABA KHQR payment code',
                              errorBuilder: (_, _, _) => hasString
                                  ? _KhqrMatrix(
                                      data: qrString!.trim(),
                                      currency: currency,
                                    )
                                  : _fallbackBox(),
                            )
                          : hasString
                              ? _KhqrMatrix(
                                  data: qrString!.trim(),
                                  currency: currency,
                                )
                              : _fallbackBox(),
                    ),
                    if (expired)
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 10,
                        ),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.96),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: NovaColors.abaRed.withValues(alpha: 0.4),
                          ),
                        ),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              Icons.timer_off_outlined,
                              color: NovaColors.abaRed,
                              size: 22,
                            ),
                            const SizedBox(height: 4),
                            const Text(
                              'KHQR Expired',
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w800,
                                color: Colors.black,
                              ),
                            ),
                            TextButton(
                              onPressed: onRegenerate,
                              style: TextButton.styleFrom(
                                foregroundColor: NovaColors.abaRed,
                                minimumSize: Size.zero,
                                padding: const EdgeInsets.only(top: 4),
                                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              ),
                              child: const Text(
                                'Tap to refresh',
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _fallbackBox() {
    return Container(
      color: NovaColors.bgSecondary,
      alignment: Alignment.center,
      padding: const EdgeInsets.all(14),
      child: const Text(
        'Tap "Open ABA Mobile App" below to complete payment.',
        textAlign: TextAlign.center,
        style: TextStyle(fontSize: 11.5, color: NovaColors.inkSecondary),
      ),
    );
  }
}

class _KhqrMatrix extends StatelessWidget {
  const _KhqrMatrix({required this.data, required this.currency});

  final String data;
  final String currency;

  @override
  Widget build(BuildContext context) {
    final symbol = currency.toUpperCase() == 'KHR' ? '៛' : r'$';
    return Stack(
      alignment: Alignment.center,
      children: [
        QrImageView(
          data: data,
          version: QrVersions.auto,
          backgroundColor: Colors.white,
          padding: EdgeInsets.zero,
          errorCorrectionLevel: QrErrorCorrectLevel.H,
          eyeStyle: const QrEyeStyle(
            eyeShape: QrEyeShape.square,
            color: Colors.black,
          ),
          dataModuleStyle: const QrDataModuleStyle(
            dataModuleShape: QrDataModuleShape.square,
            color: Colors.black,
          ),
        ),
        Container(
          width: 34,
          height: 34,
          decoration: const BoxDecoration(
            color: Colors.white,
            shape: BoxShape.circle,
          ),
          padding: const EdgeInsets.all(3),
          child: Container(
            decoration: const BoxDecoration(
              color: Colors.black,
              shape: BoxShape.circle,
            ),
            alignment: Alignment.center,
            child: Text(
              symbol,
              style: const TextStyle(
                color: Colors.white,
                fontSize: 16,
                fontWeight: FontWeight.w800,
                height: 1.0,
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _KhqrHeaderFoldPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    const barHeight = 43.0;
    final fold = size.height - barHeight;
    final path = Path()
      ..moveTo(0, 0)
      ..lineTo(size.width, 0)
      ..lineTo(size.width, barHeight + fold)
      ..lineTo(size.width - fold, barHeight)
      ..lineTo(0, barHeight)
      ..close();

    canvas.drawPath(
      path,
      Paint()
        ..color = NovaColors.abaRed
        ..style = PaintingStyle.fill,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _DashedLinePainter extends CustomPainter {
  const _DashedLinePainter();

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = const Color(0xFFD0D5DD)
      ..strokeWidth = 1.0;
    const dash = 5.5;
    const gap = 4.0;
    double x = 0;
    while (x < size.width) {
      final end = (x + dash < size.width) ? x + dash : size.width;
      canvas.drawLine(Offset(x, 0.5), Offset(end, 0.5), paint);
      x += dash + gap;
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

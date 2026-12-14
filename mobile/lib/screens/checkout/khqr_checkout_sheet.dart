import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';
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

/// Presents the minimal NovaTrend × ABA KHQR checkout modal:
/// - Desktop / Tablet (>= 600px): compact centered floating dialog
/// - Mobile phones (< 600px): balanced rounded bottom sheet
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
      barrierLabel: 'ABA KHQR',
      barrierColor: Colors.black.withValues(alpha: 0.46),
      transitionDuration: const Duration(milliseconds: 200),
      pageBuilder: (dialogCtx, _, _) {
        final screenH = MediaQuery.sizeOf(dialogCtx).height;
        final modalH =
            (screenH * 0.78).clamp(470.0, 580.0).clamp(320.0, screenH * 0.94);
        return Center(
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Material(
              color: Colors.transparent,
              child: Container(
                width: 392,
                height: modalH,
                decoration: BoxDecoration(
                  color: NovaColors.bgSoft,
                  borderRadius: BorderRadius.circular(NovaRadius.sheet),
                  border: Border.all(color: NovaColors.border),
                  boxShadow: NovaShadows.modal,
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
    backgroundColor: NovaColors.bgSoft,
    barrierColor: Colors.black.withValues(alpha: 0.46),
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(NovaRadius.sheet)),
    ),
    clipBehavior: Clip.antiAlias,
    builder: (sheetCtx) {
      final screenH = MediaQuery.sizeOf(sheetCtx).height;
      final h =
          (screenH * 0.78).clamp(490.0, 610.0).clamp(320.0, screenH * 0.94);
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

/// Minimal native ABA PayWay KHQR checkout view:
/// Displays only the official NBC Bakong KHQR card (`#E1232E` fold header,
/// black merchant name & tabular amount, dashed divider, unobstructed QR)
/// paired with the primary ABA Mobile deep-link button.
///
/// Server-side verification continues silently in the background every
/// [pollInterval] (default 2.5s) and immediately on [AppLifecycleState.resumed].
class KhqrCheckoutView extends StatefulWidget {
  static int _activeInstances = 0;

  /// True while any `KhqrCheckoutView` is mounted so root deep-link handling
  /// avoids double-navigating while the active sheet verifies on resume.
  static bool get isActive => _activeInstances > 0;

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
  bool _launchingApp = false;
  bool _launchedExternalApp = false;
  bool _showStoreFallback = false;
  bool _canRetryVerify = false;
  bool _finished = false;
  int _consecutivePollErrors = 0;

  String? _fatalError;
  String? _inlineNotice;
  String _lastState = 'pending';

  int _remainingSeconds = 0;
  Timer? _countdownTimer;
  Timer? _pollTimer;

  bool get _isExpired => _session != null && _remainingSeconds <= 0;
  bool get _isFailed => _lastState == 'declined' || _lastState == 'cancelled';
  bool get _isApproved => _approvedResult != null;

  @override
  void initState() {
    super.initState();
    KhqrCheckoutView._activeInstances += 1;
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
    KhqrCheckoutView._activeInstances =
        (KhqrCheckoutView._activeInstances - 1).clamp(0, 999);
    WidgetsBinding.instance.removeObserver(this);
    _countdownTimer?.cancel();
    _pollTimer?.cancel();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Returning from ABA Mobile triggers an immediate silent server verification.
    if (state == AppLifecycleState.resumed &&
        mounted &&
        _session != null &&
        !_finished &&
        !_isApproved &&
        (_launchedExternalApp || !_isExpired)) {
      _verifyInBackground(surfaceErrorImmediately: true);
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
      _canRetryVerify = false;
      _showStoreFallback = false;
      _consecutivePollErrors = 0;
      _lastState = 'pending';
    });

    _startCountdown();
    if (_remainingSeconds > 0) {
      context.read<AppState>().savePendingPayWayOrder(
            orderNumber: widget.order.orderNumber,
            tranId: session.tranId,
            email: widget.order.customerEmail,
            phone: widget.order.customerPhone,
          );
      if (widget.enablePolling) {
        _startAutoPolling();
      }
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
      _canRetryVerify = false;
      _showStoreFallback = false;
    });

    try {
      final session =
          await context.read<AppState>().repository.createMobilePayWayKhqr(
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
          _canRetryVerify = false;
        });
      } else {
        setState(() => _remainingSeconds -= 1);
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
        _verifyInBackground();
      }
    });
  }

  Future<void> _verifyInBackground({
    bool surfaceErrorImmediately = false,
  }) async {
    if (_verifying || _finished || _isApproved) return;
    final tranId =
        _session?.tranId ?? widget.order.payments.firstOrNull?.providerReference;

    _verifying = true;
    if (surfaceErrorImmediately && mounted && _canRetryVerify) {
      setState(() {
        _inlineNotice = null;
        _canRetryVerify = false;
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
        HapticFeedback.mediumImpact();
        unawaited(
          state.clearPendingPayWayOrder(
            ifMatchesOrderNumber: widget.order.orderNumber,
          ),
        );
        setState(() {
          _approvedResult = res;
          _lastState = 'approved';
          _inlineNotice = null;
          _canRetryVerify = false;
        });

        await state.completeOrderAndSync();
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

      if (res.state == 'declined' || res.state == 'cancelled') {
        _pollTimer?.cancel();
        unawaited(
          state.clearPendingPayWayOrder(
            ifMatchesOrderNumber: widget.order.orderNumber,
          ),
        );
        final s = NovaStrings.of(context);
        setState(() {
          _lastState = res.state;
          _canRetryVerify = false;
          _inlineNotice = res.message.isNotEmpty
              ? res.message
              : (res.state == 'declined'
                  ? s.paymentDeclinedShort
                  : s.paymentCancelledShort);
        });
      } else if (_canRetryVerify) {
        setState(() {
          _lastState = res.state == 'pre_auth' ? 'pre_auth' : 'pending';
          _inlineNotice = null;
          _canRetryVerify = false;
        });
      }
    } catch (e) {
      if (!mounted || _finished) return;
      _consecutivePollErrors += 1;
      if (surfaceErrorImmediately || _consecutivePollErrors >= 2) {
        setState(() {
          _inlineNotice = cleanCatalogLabel(e.toString());
          _canRetryVerify = true;
        });
      }
    } finally {
      _verifying = false;
    }
  }

  Future<void> _openAbaMobileApp() async {
    final session = _session;
    if (session == null || !session.hasDeeplink || _isExpired || _launchingApp) {
      return;
    }

    final s = NovaStrings.of(context);
    final uri = Uri.tryParse(session.abapayDeeplink!.trim());
    if (uri == null) {
      setState(() {
        _canRetryVerify = false;
        _inlineNotice = s.couldNotOpenAba;
      });
      return;
    }

    if (kIsWeb && widget.onLaunchExternalUri == null) {
      setState(() {
        _canRetryVerify = false;
        _inlineNotice = s.khqrWebHint;
        _showStoreFallback =
            session.playStore != null || session.appStore != null;
      });
      return;
    }

    setState(() {
      _launchingApp = true;
      _inlineNotice = null;
      _canRetryVerify = false;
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
        });
      } else {
        setState(() {
          _showStoreFallback =
              session.playStore != null || session.appStore != null;
          _inlineNotice = s.abaNotInstalled;
        });
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _showStoreFallback =
            session.playStore != null || session.appStore != null;
        _inlineNotice = s.couldNotOpenAba;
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

  void _dismiss() {
    if (_isApproved) return;
    Navigator.of(context).pop(
      KhqrCheckoutOutcome(
        state: _lastState,
        session: _session,
        message: _inlineNotice,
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
    final session = _session;
    final warningTime =
        session != null && _remainingSeconds > 0 && _remainingSeconds <= 120;

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _dismiss();
      },
      child: Scaffold(
        backgroundColor: NovaColors.bgSoft,
        body: SafeArea(
          top: !widget.isModal,
          child: Column(
            children: [
              _buildTopHeader(session, warningTime),
              Expanded(
                child: AnimatedSwitcher(
                  duration: const Duration(milliseconds: 220),
                  switchInCurve: Curves.easeOutCubic,
                  child: _isApproved
                      ? KeyedSubtree(
                          key: const ValueKey('approved'),
                          child: _buildApprovedCelebration(_approvedResult!),
                        )
                      : _loadingSession ||
                              (session == null && _fatalError == null)
                          ? KeyedSubtree(
                              key: const ValueKey('loading'),
                              child: _buildLoadingView(),
                            )
                          : _fatalError != null && session == null
                              ? KeyedSubtree(
                                  key: const ValueKey('error'),
                                  child: _buildErrorView(_fatalError!),
                                )
                              : KeyedSubtree(
                                  key: ValueKey('session-${session!.tranId}'),
                                  child: _buildMainContent(session),
                                ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildTopHeader(PayWayMobileKhqrSession? session, bool warningTime) {
    final s = NovaStrings.of(context);
    final isPhoneSheet = widget.isModal && MediaQuery.sizeOf(context).width < 600;
    final timerBg = _isExpired
        ? NovaColors.dangerSoft
        : warningTime
            ? NovaColors.warningSoft
            : Colors.white;
    final timerBorder = _isExpired
        ? NovaColors.abaRed.withValues(alpha: 0.3)
        : warningTime
            ? NovaColors.warning.withValues(alpha: 0.32)
            : NovaColors.border;
    final timerFg = _isExpired
        ? NovaColors.abaRed
        : warningTime
            ? NovaColors.warning
            : NovaColors.inkSecondary;

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (isPhoneSheet)
          Container(
            width: 36,
            height: 4,
            margin: const EdgeInsets.only(top: 10),
            decoration: BoxDecoration(
              color: NovaColors.borderStrong,
              borderRadius: BorderRadius.circular(999),
            ),
          ),
        Padding(
          padding: EdgeInsets.fromLTRB(20, isPhoneSheet ? 10 : 16, 16, 8),
          child: Row(
            children: [
              const AbaKhqrBadge(size: 32),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  s.abaKhqrTitle,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w700,
                    color: NovaColors.inkPrimary,
                    letterSpacing: -0.25,
                  ),
                ),
              ),
              if (session != null && !_isApproved) ...[
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(
                    color: timerBg,
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: timerBorder),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.schedule_rounded, size: 13, color: timerFg),
                      const SizedBox(width: 4),
                      Text(
                        _isExpired ? s.expiredLabel : _fmtTimer(_remainingSeconds),
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: timerFg,
                          fontFeatures: const [FontFeature.tabularFigures()],
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
              ],
              Material(
                color: Colors.white,
                shape: CircleBorder(
                  side: BorderSide(color: NovaColors.border),
                ),
                child: InkWell(
                  customBorder: const CircleBorder(),
                  onTap: _isApproved ? null : _dismiss,
                  child: Tooltip(
                    message: s.closeKhqrTooltip,
                    child: const SizedBox(
                      width: 36,
                      height: 36,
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
      ],
    );
  }

  Widget _buildMainContent(PayWayMobileKhqrSession session) {
    final merchantName = cleanCatalogLabel(session.merchantName);
    const khqrCurrency = 'USD';
    final amountText = _fmtAmount(session.amount, khqrCurrency);
    final hasImage = _decodedQrBytes != null && _decodedQrBytes!.isNotEmpty;

    return LayoutBuilder(
      builder: (context, constraints) {
        final maxCardWidth = (constraints.maxWidth - 40).clamp(220.0, 304.0);
        final qrSize = (constraints.maxHeight - 210).clamp(172.0, 236.0);
        final cardWidth = (qrSize + (hasImage ? 36.0 : 52.0))
            .clamp(220.0, maxCardWidth);
        final effectiveQrSize =
            (cardWidth - (hasImage ? 36.0 : 52.0)).clamp(156.0, 236.0);

        return SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
          child: ConstrainedBox(
            constraints: BoxConstraints(
              minHeight: (constraints.maxHeight - 36).clamp(0.0, double.infinity),
            ),
            child: Center(
              child: SizedBox(
                width: cardWidth,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _OfficialKhqrCard(
                      width: cardWidth,
                      qrSize: effectiveQrSize,
                      merchantName:
                          merchantName.isEmpty ? 'NovaTrend Skin' : merchantName,
                      formattedAmount: amountText,
                      currency: khqrCurrency,
                      qrImageBytes: _decodedQrBytes,
                      qrString: session.qrString,
                      expired: _isExpired,
                      onRegenerate: _generateSession,
                    ),
                    if (_inlineNotice != null) ...[
                      const SizedBox(height: 16),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 10,
                        ),
                        decoration: BoxDecoration(
                          color: _isFailed
                              ? NovaColors.dangerSoft
                              : Colors.white,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: _isFailed
                                ? NovaColors.danger.withValues(alpha: 0.25)
                                : NovaColors.borderStrong,
                          ),
                        ),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              _inlineNotice!,
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontSize: 12,
                                height: 1.35,
                                color: _isFailed
                                    ? NovaColors.danger
                                    : NovaColors.inkSecondary,
                              ),
                            ),
                            if (_canRetryVerify) ...[
                              const SizedBox(height: 6),
                              TextButton(
                                onPressed: () => _verifyInBackground(
                                  surfaceErrorImmediately: true,
                                ),
                                style: TextButton.styleFrom(
                                  foregroundColor: NovaColors.greenPrimary,
                                  minimumSize: Size.zero,
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 10,
                                    vertical: 4,
                                  ),
                                  tapTargetSize:
                                      MaterialTapTargetSize.shrinkWrap,
                                  textStyle: const TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                child: Text(NovaStrings.of(context).retryShort),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ],
                    const SizedBox(height: 22),
                    _buildPrimaryAction(session),
                    if (_showStoreFallback &&
                        (session.playStore != null ||
                            session.appStore != null)) ...[
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          if (session.playStore != null)
                            Expanded(
                              child: OutlinedButton.icon(
                                style: OutlinedButton.styleFrom(
                                  minimumSize: const Size(0, 40),
                                  backgroundColor: Colors.white,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                ),
                                onPressed: () => _openExternalUrl(
                                  session.playStore!,
                                  'Google Play',
                                ),
                                icon: const Icon(Icons.shop_rounded, size: 16),
                                label: const Text(
                                  'Google Play',
                                  style: TextStyle(fontSize: 12.5),
                                ),
                              ),
                            ),
                          if (session.playStore != null &&
                              session.appStore != null)
                            const SizedBox(width: 8),
                          if (session.appStore != null)
                            Expanded(
                              child: OutlinedButton.icon(
                                style: OutlinedButton.styleFrom(
                                  minimumSize: const Size(0, 40),
                                  backgroundColor: Colors.white,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                ),
                                onPressed: () => _openExternalUrl(
                                  session.appStore!,
                                  'App Store',
                                ),
                                icon: const Icon(
                                  Icons.phone_iphone_rounded,
                                  size: 16,
                                ),
                                label: const Text(
                                  'App Store',
                                  style: TextStyle(fontSize: 12.5),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildPrimaryAction(PayWayMobileKhqrSession session) {
    final s = NovaStrings.of(context);
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(14),
    );
    final labelStyle = TextStyle(
      fontFamily:
          s.isKhmer ? NovaTypography.khmerFamily : NovaTypography.sansFamily,
      fontFamilyFallback: NovaTypography.khmerFallback,
      fontSize: 15,
      fontWeight: FontWeight.w600,
      letterSpacing: s.isKhmer ? 0 : -0.1,
    );

    if (_isExpired || _isFailed) {
      return ElevatedButton.icon(
        style: ElevatedButton.styleFrom(
          backgroundColor: NovaColors.greenPrimary,
          foregroundColor: Colors.white,
          elevation: 0,
          minimumSize: const Size(double.infinity, 50),
          shape: shape,
          textStyle: labelStyle,
        ),
        onPressed: _loadingSession ? null : _generateSession,
        icon: const Icon(Icons.refresh_rounded, size: 18),
        label: Text(s.generateNewKhqr),
      );
    }

    if (session.hasDeeplink) {
      return ElevatedButton.icon(
        style: ElevatedButton.styleFrom(
          backgroundColor: NovaColors.abaBlue,
          foregroundColor: Colors.white,
          elevation: 0,
          minimumSize: const Size(double.infinity, 50),
          shape: shape,
          textStyle: labelStyle,
        ),
        onPressed: _launchingApp ? null : _openAbaMobileApp,
        icon: _launchingApp
            ? const SizedBox(
                width: 16,
                height: 16,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: Colors.white,
                ),
              )
            : const Icon(Icons.open_in_new_rounded, size: 18),
        label: Text(s.openWithAbaBank),
      );
    }

    if (session.hasCheckoutQrUrl) {
      return ElevatedButton.icon(
        style: ElevatedButton.styleFrom(
          backgroundColor: NovaColors.abaBlue,
          foregroundColor: Colors.white,
          elevation: 0,
          minimumSize: const Size(double.infinity, 50),
          shape: shape,
          textStyle: labelStyle,
        ),
        onPressed: () => _openExternalUrl(
          session.checkoutQrUrl!,
          s.abaKhqrTitle,
        ),
        icon: const Icon(Icons.open_in_new_rounded, size: 18),
        label: Text(s.openWithAbaBank),
      );
    }

    return const SizedBox.shrink();
  }

  Widget _buildApprovedCelebration(PayWayVerificationResult res) {
    final reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    const ccy = 'USD';
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: TweenAnimationBuilder<double>(
          tween: Tween(begin: reduceMotion ? 1.0 : 0.84, end: 1.0),
          duration: reduceMotion
              ? Duration.zero
              : const Duration(milliseconds: 480),
          curve: Curves.easeOutCubic,
          builder: (_, value, child) => Opacity(
            opacity: value.clamp(0.0, 1.0),
            child: Transform.scale(scale: value, child: child),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 84,
                height: 84,
                decoration: BoxDecoration(
                  color: NovaColors.successSoft,
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: NovaColors.success.withValues(alpha: 0.18),
                    width: 8,
                  ),
                ),
                child: const Center(
                  child: CircleAvatar(
                    radius: 28,
                    backgroundColor: NovaColors.success,
                    child: Icon(
                      Icons.check_rounded,
                      color: Colors.white,
                      size: 32,
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 18),
              Text(
                NovaStrings.of(context).paymentApprovedTitle,
                style: NovaTypography.headingMedium(
                  color: NovaColors.greenPrimary,
                ).copyWith(fontSize: 21),
              ),
              const SizedBox(height: 6),
              Text(
                '${_fmtAmount(res.amount, ccy)} $ccy',
                style: NovaTypography.bodyLarge(
                  color: NovaColors.inkPrimary,
                ).copyWith(
                  fontWeight: FontWeight.w700,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildLoadingView() {
    return const Center(
      child: CircularProgressIndicator(
        strokeWidth: 2.5,
        color: NovaColors.greenPrimary,
      ),
    );
  }

  Widget _buildErrorView(String message) {
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Container(
          width: double.infinity,
          constraints: const BoxConstraints(maxWidth: 320),
          padding: const EdgeInsets.all(22),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: NovaColors.border),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const CircleAvatar(
                radius: 24,
                backgroundColor: NovaColors.dangerSoft,
                child: Icon(
                  Icons.error_outline_rounded,
                  color: NovaColors.danger,
                ),
              ),
              const SizedBox(height: 14),
              Text(
                NovaStrings.of(context).khqrUnavailable,
                style: NovaTheme.display(fontSize: 17),
              ),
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
              const SizedBox(height: 18),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: NovaColors.abaBlue,
                    foregroundColor: Colors.white,
                    elevation: 0,
                    minimumSize: const Size(0, 46),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                  onPressed: _generateSession,
                  child: Text(NovaStrings.of(context).retry),
                ),
              ),
              const SizedBox(height: 6),
              TextButton(
                onPressed: _dismiss,
                child: Text(NovaStrings.of(context).close),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Official NBC Bakong KHQR Digital Card preserving brand header fold,
/// black typography, dashed divider, quiet zone, and centered currency emblem.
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
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: const Color(0xFFEAEEF2)),
        boxShadow: NovaShadows.khqrCard,
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Bakong Bravery Red (#E1232E) header with downward right-edge fold
          SizedBox(
            height: 56,
            child: Stack(
              fit: StackFit.expand,
              children: [
                CustomPaint(painter: _KhqrHeaderFoldPainter()),
                const Positioned(
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 44,
                  child: Center(
                    child: Text(
                      'KHQR',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 2.6,
                        height: 1.0,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),

          // Merchant Name & Bold Amount
          Padding(
            padding: const EdgeInsets.fromLTRB(22, 4, 22, 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  merchantName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Colors.black,
                    fontSize: 13,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                const SizedBox(height: 4),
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
                          fontSize: 26,
                          fontWeight: FontWeight.w800,
                          letterSpacing: -0.6,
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
                        fontSize: 12,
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

          // Unobstructed QR quiet zone
          Padding(
            padding: EdgeInsets.symmetric(
              horizontal: hasImage ? 14 : 22,
              vertical: hasImage ? 12 : 20,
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
                            Text(
                              NovaStrings.of(context).khqrExpiredTitle,
                              style: const TextStyle(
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
                              child: Text(
                                NovaStrings.of(context).tapToRefresh,
                                style: const TextStyle(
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
        'Tap "Open with ABA Bank" below.',
        textAlign: TextAlign.center,
        style: TextStyle(fontSize: 12, color: NovaColors.inkSecondary),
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
          width: 36,
          height: 36,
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
                fontSize: 17,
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
    const barHeight = 44.0;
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

import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:provider/provider.dart';
import '../../core/animations/app_motion.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/responsive/responsive_layout.dart';
import '../../core/services/google_auth_service.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../providers/app_state.dart';
import '../../widgets/auth/google_web_button.dart';
import '../../widgets/nova_widgets.dart';

/// Full-page Sign In & Create Account screen pushed when a guest taps Sign In.
class AccountAuthScreen extends StatefulWidget {
  const AccountAuthScreen({
    super.key,
    this.initialRegisterMode = false,
  });

  final bool initialRegisterMode;

  @override
  State<AccountAuthScreen> createState() => _AccountAuthScreenState();
}

class _AccountAuthScreenState extends State<AccountAuthScreen> {
  bool _poppedOnAuth = false;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final isAuthenticated = context.watch<AppState>().isAuthenticated;
    if (isAuthenticated && !_poppedOnAuth) {
      _poppedOnAuth = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && Navigator.of(context).canPop()) {
          Navigator.of(context).pop();
        }
      });
    }

    return Scaffold(
      backgroundColor: NovaColors.bgMain,
      appBar: AppBar(
        backgroundColor: NovaColors.bgMain,
        title: Text(
          l10n.signInTab,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, color: NovaColors.border),
        ),
      ),
      body: LayoutBuilder(
        builder: (context, constraints) {
          final hPad = NovaBreakpoints.horizontalPadding(constraints.maxWidth);
          return SingleChildScrollView(
            padding: EdgeInsets.fromLTRB(hPad, 20, hPad, 36),
            child: NovaMaxWidth(
              maxWidth: 480,
              child: AccountAuthView(
                embeddedFullPage: true,
                initialRegisterMode: widget.initialRegisterMode,
              ),
            ),
          );
        },
      ),
    );
  }
}

/// Guest authentication view supporting segmented Sign In and Create Account flows.
class AccountAuthView extends StatefulWidget {
  const AccountAuthView({
    super.key,
    this.embeddedFullPage = false,
    this.initialRegisterMode = false,
  });

  final bool embeddedFullPage;
  final bool initialRegisterMode;

  @override
  State<AccountAuthView> createState() => _AccountAuthViewState();
}

class _AccountAuthViewState extends State<AccountAuthView> {
  final _formKey = GlobalKey<FormState>();
  final _loginCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  final _regNameCtrl = TextEditingController();
  final _regEmailCtrl = TextEditingController();
  final _regPhoneCtrl = TextEditingController();
  final _regPassCtrl = TextEditingController();

  late bool _registerMode = widget.initialRegisterMode;
  bool _obscureLoginPass = true;
  bool _obscureRegPass = true;
  bool _authBusy = false;
  bool _googleBusy = false;
  bool _webGisReady = false;
  bool _webGisLoading = false;
  String? _lastSubmittedIdToken;
  String? _authError;
  StreamSubscription<GoogleSignInAuthenticationEvent>? _googleEventSub;

  @override
  void initState() {
    super.initState();
    if (kIsWeb) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) unawaited(_prepareWebGoogleSignIn());
      });
    }
  }

  @override
  void dispose() {
    _googleEventSub?.cancel();
    _loginCtrl.dispose();
    _passCtrl.dispose();
    _regNameCtrl.dispose();
    _regEmailCtrl.dispose();
    _regPhoneCtrl.dispose();
    _regPassCtrl.dispose();
    super.dispose();
  }

  Future<bool> _prepareWebGoogleSignIn() async {
    if (!kIsWeb) return false;
    if (_webGisReady) return true;
    if (_webGisLoading) return false;
    _webGisLoading = true;
    try {
      final state = context.read<AppState>();
      final config = await state.repository.getGoogleAuthConfig();
      if (!mounted) return false;
      final ready = await NovaGoogleAuthService.initializeForWeb(config);
      if (!mounted) return false;
      if (ready) {
        _googleEventSub ??= NovaGoogleAuthService.authenticationEvents.listen(
          (event) {
            if (event is GoogleSignInAuthenticationEventSignIn) {
              final token = event.user.authentication.idToken?.trim();
              if (token != null && token.isNotEmpty) {
                unawaited(_completeGoogleIdToken(token));
              }
            }
          },
          onError: (Object error) {
            if (!mounted) return;
            final l10n = NovaStrings.of(context);
            final message = error is GoogleSignInException
                ? (error.description?.trim().isNotEmpty == true
                    ? error.description!.trim()
                    : l10n.googleSignInFailed)
                : cleanCatalogLabel(error.toString());
            setState(() {
              _googleBusy = false;
              _authError = message;
            });
          },
        );
        setState(() {
          _webGisReady = true;
          _authError = null;
        });
      }
      return ready;
    } catch (_) {
      return false;
    } finally {
      _webGisLoading = false;
    }
  }

  Future<void> _completeGoogleIdToken(String idToken) async {
    if (!mounted || _authBusy || _googleBusy) return;
    if (_lastSubmittedIdToken == idToken) return;
    _lastSubmittedIdToken = idToken;
    setState(() {
      _googleBusy = true;
      _authError = null;
    });
    final state = context.read<AppState>();
    final l10n = NovaStrings.of(context);
    try {
      final payload = await state.loginWithGoogleIdToken(idToken);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(l10n.welcomeMessage(payload.user.name)),
          backgroundColor: NovaColors.greenPrimary,
        ),
      );
    } catch (e) {
      _lastSubmittedIdToken = null;
      if (mounted) {
        setState(() => _authError = cleanCatalogLabel(e.toString()));
      }
    } finally {
      if (mounted) setState(() => _googleBusy = false);
    }
  }

  void _switchMode(bool registerMode) {
    setState(() {
      _registerMode = registerMode;
      _authError = null;
    });
  }

  Future<void> _submitAuth() async {
    if (_authBusy || _googleBusy) return;
    if (_formKey.currentState != null && !_formKey.currentState!.validate()) {
      return;
    }

    NovaMotion.hapticLight();
    setState(() {
      _authBusy = true;
      _authError = null;
    });

    final state = context.read<AppState>();
    try {
      if (_registerMode) {
        await state.register(
          name: _regNameCtrl.text.trim(),
          email: _regEmailCtrl.text.trim(),
          phone: _regPhoneCtrl.text.trim(),
          password: _regPassCtrl.text,
        );
      } else {
        await state.login(_loginCtrl.text.trim(), _passCtrl.text);
      }
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Welcome, ${state.user?.name ?? 'Guest'}!'),
          backgroundColor: NovaColors.greenPrimary,
        ),
      );
    } catch (e) {
      if (mounted) {
        setState(() => _authError = cleanCatalogLabel(e.toString()));
      }
    } finally {
      if (mounted) setState(() => _authBusy = false);
    }
  }

  Future<void> _signInWithGoogle() async {
    if (_authBusy || _googleBusy) return;
    NovaMotion.hapticLight();
    setState(() {
      _googleBusy = true;
      _authError = null;
    });

    final state = context.read<AppState>();
    final l10n = NovaStrings.of(context);
    try {
      if (kIsWeb && !_webGisReady) {
        final ready = await _prepareWebGoogleSignIn();
        if (!mounted || ready) return;
      }
      final config = await state.repository.getGoogleAuthConfig();
      if (!mounted) return;
      final outcome = await NovaGoogleAuthService.startSignIn(
        config: config,
        buildRedirectUri: (platform, redirectUri) =>
            state.buildGoogleOAuthRedirectUri(
          platform: platform,
          redirectUri: redirectUri,
        ),
      );
      if (!mounted) return;

      switch (outcome.status) {
        case GoogleSignInStatus.idToken:
          final payload = await state.loginWithGoogleIdToken(outcome.idToken!);
          if (!mounted) return;
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(l10n.welcomeMessage(payload.user.name)),
              backgroundColor: NovaColors.greenPrimary,
            ),
          );
        case GoogleSignInStatus.redirected:
        case GoogleSignInStatus.cancelled:
          break;
        case GoogleSignInStatus.notConfigured:
          setState(() => _authError = l10n.googleSignInNotConfigured);
        case GoogleSignInStatus.needsRedirectConfig:
          setState(() => _authError = l10n.googleSignInNeedsRedirect);
        case GoogleSignInStatus.failed:
          final msg = outcome.message?.trim();
          setState(
            () => _authError =
                (msg != null && msg.isNotEmpty) ? msg : l10n.googleSignInFailed,
          );
      }
    } catch (e) {
      if (mounted) {
        setState(() => _authError = cleanCatalogLabel(e.toString()));
      }
    } finally {
      if (mounted) setState(() => _googleBusy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final isKhmer = l10n.isKhmer;

    return Container(
      padding: widget.embeddedFullPage
          ? const EdgeInsets.symmetric(vertical: 6)
          : const EdgeInsets.fromLTRB(20, 22, 20, 22),
      decoration: widget.embeddedFullPage
          ? null
          : BoxDecoration(
              color: NovaColors.bgMain,
              borderRadius: BorderRadius.circular(NovaRadius.sm),
              border: Border.all(color: NovaColors.border),
            ),
      child: Form(
        key: _formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Center(child: NovaBrandWordmark(compact: true)),
            const SizedBox(height: 18),
            Text(
              _registerMode ? l10n.createAccountTitle : l10n.signInTitle,
              style: NovaTypography.headingLarge(isKhmer: isKhmer)
                  .copyWith(fontSize: 21),
            ),
            const SizedBox(height: 6),
            Text(
              l10n.guestWelcomeSubtitle,
              style: NovaTypography.bodySmall(
                color: NovaColors.inkSecondary,
                isKhmer: isKhmer,
              ).copyWith(fontSize: 13),
            ),
            const SizedBox(height: 18),
            Container(
              padding: const EdgeInsets.all(3),
              decoration: BoxDecoration(
                color: NovaColors.bgSoft,
                borderRadius: BorderRadius.circular(NovaRadius.button),
                border: Border.all(color: NovaColors.border),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: _ModeTab(
                      label: l10n.signInTab,
                      active: !_registerMode,
                      isKhmer: isKhmer,
                      onTap: () => _switchMode(false),
                    ),
                  ),
                  Expanded(
                    child: _ModeTab(
                      label: l10n.registerTab,
                      active: _registerMode,
                      isKhmer: isKhmer,
                      onTap: () => _switchMode(true),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 18),
            if (_authError != null) ...[
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: NovaColors.dangerSoft,
                  borderRadius: BorderRadius.circular(NovaRadius.input),
                  border: Border.all(
                    color: NovaColors.danger.withValues(alpha: 0.25),
                  ),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Icon(
                      Icons.error_outline_rounded,
                      size: 16,
                      color: NovaColors.danger,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _authError!,
                        style: NovaTypography.bodySmall(
                          color: NovaColors.danger,
                          isKhmer: isKhmer,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
            ],
            if (_registerMode)
              ..._buildRegisterFields(l10n)
            else
              ..._buildLoginFields(l10n),
            const SizedBox(height: 20),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: (_authBusy || _googleBusy) ? null : _submitAuth,
                child: _authBusy
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : Text(
                        _registerMode ? l10n.registerTab : l10n.signInTab,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontFamily: isKhmer
                              ? NovaTypography.khmerFamily
                              : NovaTypography.sansFamily,
                          fontFamilyFallback: NovaTypography.khmerFallback,
                          letterSpacing: isKhmer ? 0 : 0.1,
                        ),
                      ),
              ),
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                const Expanded(child: Divider(height: 1, color: NovaColors.border)),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  child: Text(
                    l10n.orLabel,
                    style: NovaTypography.caption(
                      color: NovaColors.inkMuted,
                      isKhmer: isKhmer,
                    ),
                  ),
                ),
                const Expanded(child: Divider(height: 1, color: NovaColors.border)),
              ],
            ),
            const SizedBox(height: 16),
            if (kIsWeb && _webGisReady && !_googleBusy)
              NovaGoogleWebButton(
                isRegister: _registerMode,
                isKhmer: isKhmer,
              )
            else
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  style: OutlinedButton.styleFrom(
                    backgroundColor: Colors.white,
                    foregroundColor: NovaColors.inkPrimary,
                    side: const BorderSide(color: NovaColors.borderStrong),
                    minimumSize: const Size(double.infinity, 48),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(NovaRadius.button),
                    ),
                  ),
                  onPressed:
                      (_authBusy || _googleBusy) ? null : _signInWithGoogle,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (_googleBusy)
                        const SizedBox(
                          width: 17,
                          height: 17,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: NovaColors.inkPrimary,
                          ),
                        )
                      else
                        const SizedBox(
                          width: 18,
                          height: 18,
                          child: CustomPaint(painter: _GoogleMarkPainter()),
                        ),
                      const SizedBox(width: 10),
                      Flexible(
                        child: Text(
                          _googleBusy
                              ? l10n.connectingToGoogle
                              : l10n.continueWithGoogle,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontFamily: isKhmer
                                ? NovaTypography.khmerFamily
                                : NovaTypography.sansFamily,
                            fontFamilyFallback: NovaTypography.khmerFallback,
                            fontSize: 13.5,
                            fontWeight: FontWeight.w600,
                            color: NovaColors.inkPrimary,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  List<Widget> _buildRegisterFields(NovaStrings l10n) {
    return [
      TextFormField(
        controller: _regNameCtrl,
        textInputAction: TextInputAction.next,
        decoration: InputDecoration(labelText: l10n.fullNameLabel),
        validator: (v) =>
            (v == null || v.trim().length < 2) ? l10n.requiredField : null,
      ),
      const SizedBox(height: 12),
      TextFormField(
        controller: _regEmailCtrl,
        keyboardType: TextInputType.emailAddress,
        textInputAction: TextInputAction.next,
        decoration: const InputDecoration(labelText: 'Email Address'),
        validator: (v) {
          final val = v?.trim() ?? '';
          if (val.isEmpty) return l10n.requiredField;
          if (!val.contains('@')) return 'Enter a valid email address';
          return null;
        },
      ),
      const SizedBox(height: 12),
      TextFormField(
        controller: _regPhoneCtrl,
        keyboardType: TextInputType.phone,
        textInputAction: TextInputAction.next,
        decoration: const InputDecoration(
          labelText: 'Phone Number (Optional)',
          hintText: '+855 12 888 999',
        ),
      ),
      const SizedBox(height: 12),
      TextFormField(
        controller: _regPassCtrl,
        obscureText: _obscureRegPass,
        textInputAction: TextInputAction.done,
        decoration: InputDecoration(
          labelText: l10n.passwordLabel,
          helperText: 'Min 8 characters',
          suffixIcon: IconButton(
            tooltip: _obscureRegPass ? 'Show password' : 'Hide password',
            icon: Icon(
              _obscureRegPass
                  ? Icons.visibility_outlined
                  : Icons.visibility_off_outlined,
              size: 19,
              color: NovaColors.inkMuted,
            ),
            onPressed: () =>
                setState(() => _obscureRegPass = !_obscureRegPass),
          ),
        ),
        validator: (v) {
          if (v == null || v.isEmpty) return l10n.requiredField;
          if (v.length < 8) return 'Password must be at least 8 characters';
          return null;
        },
        onFieldSubmitted: (_) => _submitAuth(),
      ),
    ];
  }

  List<Widget> _buildLoginFields(NovaStrings l10n) {
    return [
      TextFormField(
        controller: _loginCtrl,
        keyboardType: TextInputType.emailAddress,
        textInputAction: TextInputAction.next,
        decoration: InputDecoration(
          labelText: l10n.emailOrPhoneLabel,
          hintText: 'customer@example.com',
        ),
        validator: (v) =>
            (v == null || v.trim().isEmpty) ? l10n.requiredField : null,
      ),
      const SizedBox(height: 12),
      TextFormField(
        controller: _passCtrl,
        obscureText: _obscureLoginPass,
        textInputAction: TextInputAction.done,
        decoration: InputDecoration(
          labelText: l10n.passwordLabel,
          suffixIcon: IconButton(
            tooltip: _obscureLoginPass ? 'Show password' : 'Hide password',
            icon: Icon(
              _obscureLoginPass
                  ? Icons.visibility_outlined
                  : Icons.visibility_off_outlined,
              size: 19,
              color: NovaColors.inkMuted,
            ),
            onPressed: () =>
                setState(() => _obscureLoginPass = !_obscureLoginPass),
          ),
        ),
        validator: (v) =>
            (v == null || v.isEmpty) ? l10n.requiredField : null,
        onFieldSubmitted: (_) => _submitAuth(),
      ),
    ];
  }
}

class _ModeTab extends StatelessWidget {
  const _ModeTab({
    required this.label,
    required this.active,
    required this.isKhmer,
    required this.onTap,
  });

  final String label;
  final bool active;
  final bool isKhmer;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: () {
        if (!active) NovaMotion.hapticSelection();
        onTap();
      },
      child: AnimatedContainer(
        duration: NovaMotion.duration(context, NovaMotion.fast),
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 9),
        decoration: BoxDecoration(
          color: active ? NovaColors.bgMain : Colors.transparent,
          borderRadius: BorderRadius.circular(NovaRadius.clinical),
          border: active ? Border.all(color: NovaColors.border) : null,
        ),
        alignment: Alignment.center,
        child: Text(
          label,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          textAlign: TextAlign.center,
          style: TextStyle(
            fontFamily: isKhmer
                ? NovaTypography.khmerFamily
                : NovaTypography.sansFamily,
            fontFamilyFallback: NovaTypography.khmerFallback,
            fontSize: 12.5,
            height: isKhmer ? 1.35 : 1.2,
            fontWeight: active ? FontWeight.w600 : FontWeight.w500,
            color: active ? NovaColors.inkPrimary : NovaColors.inkSecondary,
          ),
        ),
      ),
    );
  }
}

class _GoogleMarkPainter extends CustomPainter {
  const _GoogleMarkPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final s = size.shortestSide;
    final stroke = s * 0.2;
    final rect = Rect.fromLTWH(stroke / 2, stroke / 2, s - stroke, s - stroke);
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.butt;

    // Red top-left arc
    paint.color = const Color(0xFFEA4335);
    canvas.drawArc(rect, -2.38, 1.62, false, paint);
    // Yellow left arc
    paint.color = const Color(0xFFFBBC05);
    canvas.drawArc(rect, 2.52, 1.40, false, paint);
    // Green bottom arc
    paint.color = const Color(0xFF34A853);
    canvas.drawArc(rect, 0.72, 1.84, false, paint);
    // Blue right arc
    paint.color = const Color(0xFF4285F4);
    canvas.drawArc(rect, -0.04, 0.80, false, paint);

    // Horizontal blue crossbar
    final barPaint = Paint()
      ..color = const Color(0xFF4285F4)
      ..style = PaintingStyle.fill;
    canvas.drawRect(
      Rect.fromLTWH(s * 0.51, s * 0.405, s * 0.48, stroke),
      barPaint,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

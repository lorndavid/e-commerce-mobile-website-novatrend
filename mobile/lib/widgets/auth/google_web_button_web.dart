import 'package:flutter/widgets.dart';
import 'package:google_sign_in_web/web_only.dart' as web_google;

/// Renders the official Google Identity Services pill button on Flutter Web so
/// real Gmail sign-in works with only `GOOGLE_CLIENT_ID` (ID token verified
/// server-side via RS256 JWKS).
class NovaGoogleWebButton extends StatelessWidget {
  const NovaGoogleWebButton({
    super.key,
    required this.isRegister,
    required this.isKhmer,
  });

  final bool isRegister;
  final bool isKhmer;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final rawWidth = constraints.maxWidth.isFinite
            ? constraints.maxWidth.floorToDouble()
            : 320.0;
        // Google Identity Services caps button width at 400px.
        final buttonWidth = rawWidth.clamp(200.0, 400.0);
        return Center(
          child: SizedBox(
            width: buttonWidth,
            height: 48,
            child: web_google.renderButton(
              configuration: web_google.GSIButtonConfiguration(
                type: web_google.GSIButtonType.standard,
                theme: web_google.GSIButtonTheme.outline,
                size: web_google.GSIButtonSize.large,
                text: isRegister
                    ? web_google.GSIButtonText.signupWith
                    : web_google.GSIButtonText.continueWith,
                shape: web_google.GSIButtonShape.pill,
                logoAlignment: web_google.GSIButtonLogoAlignment.center,
                minimumWidth: buttonWidth,
                locale: isKhmer ? 'km' : 'en',
              ),
            ),
          ),
        );
      },
    );
  }
}

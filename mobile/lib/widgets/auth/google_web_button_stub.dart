import 'package:flutter/widgets.dart';

/// Non-web stub; Android/iOS use the native Google Sign-In button and picker.
class NovaGoogleWebButton extends StatelessWidget {
  const NovaGoogleWebButton({
    super.key,
    required this.isRegister,
    required this.isKhmer,
  });

  final bool isRegister;
  final bool isKhmer;

  @override
  Widget build(BuildContext context) => const SizedBox.shrink();
}

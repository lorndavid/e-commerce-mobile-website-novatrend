import 'package:flutter/widgets.dart';

/// Restrained, harmonious corner radius tokens.
class NovaRadius {
  NovaRadius._();

  static const double sm = 8;
  static const double input = 12;
  static const double productCard = 14;
  static const double card = 16;
  static const double large = 20;
  static const double sheet = 24;
  static const double pill = 999;

  static final BorderRadius smAll = BorderRadius.circular(sm);
  static final BorderRadius inputAll = BorderRadius.circular(input);
  static final BorderRadius productCardAll = BorderRadius.circular(productCard);
  static final BorderRadius cardAll = BorderRadius.circular(card);
  static final BorderRadius largeAll = BorderRadius.circular(large);
  static final BorderRadius pillAll = BorderRadius.circular(pill);
  static const BorderRadius sheetTop =
      BorderRadius.vertical(top: Radius.circular(sheet));
}

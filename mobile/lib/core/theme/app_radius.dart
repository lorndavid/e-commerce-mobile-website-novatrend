import 'package:flutter/widgets.dart';

/// Restrained, harmonious corner radius tokens.
class NovaRadius {
  NovaRadius._();

  static const double clinical = 4;
  static const double button = 6;
  static const double sm = 8;
  static const double input = 10;
  static const double productCard = 8;
  static const double card = 12;
  static const double large = 16;
  static const double sheet = 24;
  static const double pill = 999;

  static final BorderRadius clinicalAll = BorderRadius.circular(clinical);
  static final BorderRadius buttonAll = BorderRadius.circular(button);
  static final BorderRadius smAll = BorderRadius.circular(sm);
  static final BorderRadius inputAll = BorderRadius.circular(input);
  static final BorderRadius productCardAll = BorderRadius.circular(productCard);
  static final BorderRadius cardAll = BorderRadius.circular(card);
  static final BorderRadius largeAll = BorderRadius.circular(large);
  static final BorderRadius pillAll = BorderRadius.circular(pill);
  static const BorderRadius sheetTop =
      BorderRadius.vertical(top: Radius.circular(sheet));
}

import 'package:flutter/material.dart';
import 'app_colors.dart';

/// Editorial skincare typography system powered by locally bundled offline fonts:
/// `Manrope`, `Inter`, `BarlowCondensed`, and `NotoSansKhmer` fallback for crisp,
/// zero-flicker English and Khmer rendering with no runtime font fetches.
class NovaTypography {
  NovaTypography._();

  static const String sansFamily = 'Inter';
  static const String displayFamily = 'Manrope';
  static const String wordmarkFamily = 'BarlowCondensed';
  static const String khmerFamily = 'NotoSansKhmer';
  static const List<String> khmerFallback = [khmerFamily];
  static const List<FontFeature> tabular = [FontFeature.tabularFigures()];

  static TextStyle wordmark({
    double fontSize = 22,
    Color color = NovaColors.inkPrimary,
    double letterSpacing = 1.6,
    double height = 1.0,
    FontWeight fontWeight = FontWeight.w700,
  }) {
    return TextStyle(
      fontFamily: wordmarkFamily,
      fontSize: fontSize,
      fontWeight: fontWeight,
      color: color,
      letterSpacing: letterSpacing,
      height: height,
    );
  }

  static TextStyle displayLarge({
    Color color = NovaColors.inkPrimary,
    double? fontSize,
    bool isKhmer = false,
  }) {
    return TextStyle(
      fontFamily: isKhmer ? khmerFamily : displayFamily,
      fontFamilyFallback: khmerFallback,
      fontSize: fontSize ?? 38,
      fontWeight: FontWeight.w700,
      color: color,
      letterSpacing: isKhmer ? 0 : -0.9,
      height: isKhmer ? 1.32 : 1.08,
    );
  }

  static TextStyle displayMedium({
    Color color = NovaColors.inkPrimary,
    double? fontSize,
    bool isKhmer = false,
  }) {
    return TextStyle(
      fontFamily: isKhmer ? khmerFamily : displayFamily,
      fontFamilyFallback: khmerFallback,
      fontSize: fontSize ?? 30,
      fontWeight: FontWeight.w700,
      color: color,
      letterSpacing: isKhmer ? 0 : -0.65,
      height: isKhmer ? 1.32 : 1.12,
    );
  }

  static TextStyle headingLarge({
    Color color = NovaColors.inkPrimary,
    FontWeight fontWeight = FontWeight.w700,
    bool isKhmer = false,
  }) {
    return TextStyle(
      fontFamily: isKhmer ? khmerFamily : displayFamily,
      fontFamilyFallback: khmerFallback,
      fontSize: 24,
      fontWeight: fontWeight,
      color: color,
      letterSpacing: isKhmer ? 0 : -0.45,
      height: isKhmer ? 1.35 : 1.18,
    );
  }

  static TextStyle headingMedium({
    Color color = NovaColors.inkPrimary,
    FontWeight fontWeight = FontWeight.w700,
    bool isKhmer = false,
  }) {
    return TextStyle(
      fontFamily: isKhmer ? khmerFamily : displayFamily,
      fontFamilyFallback: khmerFallback,
      fontSize: 20,
      fontWeight: fontWeight,
      color: color,
      letterSpacing: isKhmer ? 0 : -0.35,
      height: isKhmer ? 1.36 : 1.2,
    );
  }

  static TextStyle headingSmall({
    Color color = NovaColors.inkPrimary,
    FontWeight fontWeight = FontWeight.w700,
    bool isKhmer = false,
  }) {
    return TextStyle(
      fontFamily: isKhmer ? khmerFamily : displayFamily,
      fontFamilyFallback: khmerFallback,
      fontSize: 17,
      fontWeight: fontWeight,
      color: color,
      letterSpacing: isKhmer ? 0 : -0.25,
      height: isKhmer ? 1.38 : 1.24,
    );
  }

  static TextStyle bodyLarge({
    Color color = NovaColors.inkPrimary,
    FontWeight fontWeight = FontWeight.w400,
    bool isKhmer = false,
  }) {
    return TextStyle(
      fontFamily: isKhmer ? khmerFamily : sansFamily,
      fontFamilyFallback: khmerFallback,
      fontSize: 16,
      fontWeight: fontWeight,
      color: color,
      height: isKhmer ? 1.65 : 1.5,
    );
  }

  static TextStyle bodyMedium({
    Color color = NovaColors.inkPrimary,
    FontWeight fontWeight = FontWeight.w400,
    bool isKhmer = false,
  }) {
    return TextStyle(
      fontFamily: isKhmer ? khmerFamily : sansFamily,
      fontFamilyFallback: khmerFallback,
      fontSize: 14,
      fontWeight: fontWeight,
      color: color,
      height: isKhmer ? 1.62 : 1.48,
    );
  }

  static TextStyle bodySmall({
    Color color = NovaColors.inkSecondary,
    FontWeight fontWeight = FontWeight.w400,
    bool isKhmer = false,
  }) {
    return TextStyle(
      fontFamily: isKhmer ? khmerFamily : sansFamily,
      fontFamilyFallback: khmerFallback,
      fontSize: 12.5,
      fontWeight: fontWeight,
      color: color,
      height: isKhmer ? 1.55 : 1.42,
    );
  }

  static TextStyle caption({
    Color color = NovaColors.inkMuted,
    FontWeight fontWeight = FontWeight.w500,
    bool isKhmer = false,
  }) {
    return TextStyle(
      fontFamily: isKhmer ? khmerFamily : sansFamily,
      fontFamilyFallback: khmerFallback,
      fontSize: 11,
      fontWeight: fontWeight,
      color: color,
      height: isKhmer ? 1.48 : 1.3,
    );
  }

  static TextStyle eyebrow({
    Color color = NovaColors.greenSecondary,
    double fontSize = 10.5,
  }) {
    return TextStyle(
      fontFamily: sansFamily,
      fontFamilyFallback: khmerFallback,
      fontSize: fontSize,
      fontWeight: FontWeight.w600,
      letterSpacing: 1.0,
      color: color,
      height: 1.25,
    );
  }

  static TextStyle price({
    double fontSize = 14.5,
    FontWeight fontWeight = FontWeight.w700,
    Color color = NovaColors.inkPrimary,
    bool strikethrough = false,
  }) {
    return TextStyle(
      fontFamily: sansFamily,
      fontFamilyFallback: khmerFallback,
      fontSize: fontSize,
      fontWeight: fontWeight,
      color: color,
      letterSpacing: -0.15,
      height: 1.2,
      decoration: strikethrough ? TextDecoration.lineThrough : null,
      decorationColor: color,
      fontFeatures: tabular,
    );
  }

  static TextStyle mono({
    double fontSize = 12.5,
    FontWeight fontWeight = FontWeight.w600,
    Color color = NovaColors.inkPrimary,
  }) {
    return TextStyle(
      fontFamily: 'monospace',
      fontSize: fontSize,
      fontWeight: fontWeight,
      color: color,
      fontFeatures: tabular,
      letterSpacing: 0.15,
    );
  }

  static TextTheme textTheme({bool isKhmer = false}) {
    final primary = isKhmer ? khmerFamily : sansFamily;
    return Typography.material2021().black
        .copyWith(
          displayLarge: displayLarge(isKhmer: isKhmer),
          displayMedium: displayMedium(isKhmer: isKhmer),
          headlineLarge: headingLarge(isKhmer: isKhmer),
          headlineMedium: headingMedium(isKhmer: isKhmer),
          headlineSmall: headingSmall(isKhmer: isKhmer),
          titleLarge: headingMedium(isKhmer: isKhmer),
          titleMedium: headingSmall(isKhmer: isKhmer),
          titleSmall: bodyMedium(fontWeight: FontWeight.w600, isKhmer: isKhmer),
          bodyLarge: bodyLarge(isKhmer: isKhmer),
          bodyMedium: bodyMedium(isKhmer: isKhmer),
          bodySmall: bodySmall(isKhmer: isKhmer),
          labelSmall: caption(isKhmer: isKhmer),
        )
        .apply(
          fontFamily: primary,
          bodyColor: NovaColors.inkPrimary,
          displayColor: NovaColors.inkPrimary,
          fontFamilyFallback: khmerFallback,
        );
  }
}

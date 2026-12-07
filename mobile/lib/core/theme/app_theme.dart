import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class NovaColors {
  NovaColors._();

  // Exact NovaTrend Skin web design tokens
  static const Color greenPrimary = Color(0xFF164A36);
  static const Color greenHero = Color(0xFF134431);
  static const Color greenDark = Color(0xFF103D2D);
  static const Color greenSecondary = Color(0xFF2F7655);
  static const Color greenSoft = Color(0xFFF1F6F3);

  static const Color bgMain = Color(0xFFFFFFFF);
  static const Color bgSecondary = Color(0xFFFAFBFA);
  static const Color bgHover = Color(0xFFF4F7F5);

  static const Color inkPrimary = Color(0xFF111111);
  static const Color inkSecondary = Color(0xFF5F665F);
  static const Color inkMuted = Color(0xFF858B85);
  static const Color border = Color(0xFFE7EAE7);

  // ABA PayWay brand colors matching storefront checkout
  static const Color abaBlue = Color(0xFF005A7C);
  static const Color abaNavy = Color(0xFF004466);
  static const Color abaCyan = Color(0xFF00B2E3);
  static const Color abaRed = Color(0xFFE1232E);
  static const Color abaSoft = Color(0xFFF4FAFC);
  static const Color abaBorder = Color(0xFFDCE8EE);

  static const Color danger = Color(0xFFB91C1C);
  static const Color dangerSoft = Color(0xFFFEF2F2);
  static const Color warning = Color(0xFFB45309);
  static const Color warningSoft = Color(0xFFFFFBEB);
}

class NovaTheme {
  NovaTheme._();

  static TextStyle wordmark({
    double fontSize = 24,
    Color color = NovaColors.inkPrimary,
    double letterSpacing = 0.2,
    double height = 1.0,
  }) {
    return GoogleFonts.barlowCondensed(
      fontSize: fontSize,
      fontWeight: FontWeight.w700,
      color: color,
      letterSpacing: letterSpacing,
      height: height,
    );
  }

  static TextStyle display({
    double fontSize = 22,
    FontWeight fontWeight = FontWeight.w700,
    Color color = NovaColors.inkPrimary,
    double letterSpacing = -0.4,
    double height = 1.15,
  }) {
    return GoogleFonts.manrope(
      fontSize: fontSize,
      fontWeight: fontWeight,
      color: color,
      letterSpacing: letterSpacing,
      height: height,
    );
  }

  static ThemeData light() {
    final baseText = GoogleFonts.interTextTheme();
    final colorScheme = ColorScheme.fromSeed(
      seedColor: NovaColors.greenPrimary,
      primary: NovaColors.greenPrimary,
      onPrimary: Colors.white,
      secondary: NovaColors.greenSecondary,
      surface: NovaColors.bgMain,
      onSurface: NovaColors.inkPrimary,
      error: NovaColors.danger,
      brightness: Brightness.light,
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: NovaColors.bgMain,
      textTheme: baseText.apply(
        bodyColor: NovaColors.inkPrimary,
        displayColor: NovaColors.inkPrimary,
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: NovaColors.bgMain,
        foregroundColor: NovaColors.inkPrimary,
        elevation: 0,
        scrolledUnderElevation: 0.5,
        surfaceTintColor: Colors.white,
        centerTitle: false,
        titleTextStyle: GoogleFonts.manrope(
          fontSize: 17,
          fontWeight: FontWeight.w700,
          color: NovaColors.inkPrimary,
          letterSpacing: -0.2,
        ),
      ),
      dividerColor: NovaColors.border,
      cardTheme: CardThemeData(
        color: NovaColors.bgMain,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: const BorderSide(color: NovaColors.border),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: NovaColors.bgSecondary,
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
        hintStyle: const TextStyle(color: NovaColors.inkMuted, fontSize: 14),
        labelStyle: const TextStyle(color: NovaColors.inkSecondary, fontSize: 13),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: NovaColors.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: NovaColors.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: NovaColors.greenPrimary, width: 1.5),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: NovaColors.danger),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: NovaColors.greenPrimary,
          foregroundColor: Colors.white,
          elevation: 0,
          minimumSize: const Size(0, 48),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(999),
          ),
          textStyle: GoogleFonts.inter(
            fontSize: 13,
            fontWeight: FontWeight.w600,
            letterSpacing: 0.7,
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: NovaColors.inkPrimary,
          side: const BorderSide(color: NovaColors.border),
          minimumSize: const Size(0, 44),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(999),
          ),
          textStyle: GoogleFonts.inter(
            fontSize: 13,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: NovaColors.bgSecondary,
        selectedColor: NovaColors.greenPrimary,
        labelStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w500),
        side: const BorderSide(color: NovaColors.border),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: NovaColors.inkPrimary,
        contentTextStyle: const TextStyle(color: Colors.white, fontSize: 13),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
  }
}

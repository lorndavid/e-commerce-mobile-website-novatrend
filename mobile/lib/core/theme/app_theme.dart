import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'app_colors.dart';
import 'app_radius.dart';
import 'app_typography.dart';

export 'app_colors.dart';
export 'app_radius.dart';
export 'app_shadows.dart';
export 'app_spacing.dart';
export 'app_typography.dart';

class NovaTheme {
  NovaTheme._();

  static TextStyle wordmark({
    double fontSize = 22,
    Color color = NovaColors.inkPrimary,
    double letterSpacing = 1.4,
    double height = 1.0,
    FontWeight fontWeight = FontWeight.w700,
  }) =>
      NovaTypography.wordmark(
        fontSize: fontSize,
        color: color,
        letterSpacing: letterSpacing,
        height: height,
        fontWeight: fontWeight,
      );

  static TextStyle display({
    double fontSize = 22,
    FontWeight fontWeight = FontWeight.w700,
    Color color = NovaColors.inkPrimary,
    double letterSpacing = -0.35,
    double height = 1.18,
  }) {
    return TextStyle(
      fontFamily: NovaTypography.displayFamily,
      fontFamilyFallback: NovaTypography.khmerFallback,
      fontSize: fontSize,
      fontWeight: fontWeight,
      color: color,
      letterSpacing: letterSpacing,
      height: height,
    );
  }

  static ThemeData light({bool isKhmer = false}) {
    final colorScheme = ColorScheme.fromSeed(
      seedColor: NovaColors.greenPrimary,
      primary: NovaColors.greenPrimary,
      onPrimary: Colors.white,
      secondary: NovaColors.greenSecondary,
      onSecondary: Colors.white,
      surface: NovaColors.bgMain,
      onSurface: NovaColors.inkPrimary,
      surfaceContainerLowest: NovaColors.bgMain,
      surfaceContainerLow: NovaColors.bgWarm,
      surfaceContainer: NovaColors.bgSoft,
      surfaceContainerHigh: NovaColors.bgSurfaceAlt,
      outline: NovaColors.border,
      outlineVariant: NovaColors.borderStrong,
      error: NovaColors.danger,
      onError: Colors.white,
      brightness: Brightness.light,
    );

    final textTheme = NovaTypography.textTheme(isKhmer: isKhmer);

    return ThemeData(
      useMaterial3: true,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: NovaColors.bgWarm,
      textTheme: textTheme,
      splashFactory: InkSparkle.splashFactory,
      highlightColor: NovaColors.greenSoft.withValues(alpha: 0.45),
      splashColor: NovaColors.greenSoft.withValues(alpha: 0.65),
      appBarTheme: AppBarTheme(
        backgroundColor: NovaColors.bgMain,
        foregroundColor: NovaColors.inkPrimary,
        systemOverlayStyle: const SystemUiOverlayStyle(
          statusBarColor: Colors.transparent,
          statusBarIconBrightness: Brightness.dark,
          statusBarBrightness: Brightness.light,
        ),
        elevation: 0,
        scrolledUnderElevation: 0.5,
        shadowColor: const Color(0xFF10241A).withValues(alpha: 0.08),
        surfaceTintColor: Colors.white,
        centerTitle: false,
        titleSpacing: 20,
        toolbarHeight: 58,
        titleTextStyle: NovaTypography.headingSmall(
          color: NovaColors.inkPrimary,
          isKhmer: isKhmer,
        ),
      ),
      dividerTheme: const DividerThemeData(
        color: NovaColors.border,
        thickness: 1,
        space: 1,
      ),
      dividerColor: NovaColors.border,
      cardTheme: CardThemeData(
        color: NovaColors.bgMain,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NovaRadius.card),
          side: const BorderSide(color: NovaColors.border),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: NovaColors.bgSoft,
        isDense: false,
        contentPadding: const EdgeInsets.symmetric(horizontal: 15, vertical: 14),
        hintStyle: const TextStyle(color: NovaColors.inkMuted, fontSize: 14),
        labelStyle: const TextStyle(color: NovaColors.inkSecondary, fontSize: 13.5),
        floatingLabelStyle: const TextStyle(
          color: NovaColors.greenPrimary,
          fontSize: 12.5,
          fontWeight: FontWeight.w600,
        ),
        errorStyle: const TextStyle(
          color: NovaColors.danger,
          fontSize: 11.5,
          fontWeight: FontWeight.w500,
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(NovaRadius.input),
          borderSide: const BorderSide(color: NovaColors.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(NovaRadius.input),
          borderSide: const BorderSide(color: NovaColors.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(NovaRadius.input),
          borderSide: const BorderSide(color: NovaColors.greenPrimary, width: 1.5),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(NovaRadius.input),
          borderSide: const BorderSide(color: NovaColors.danger),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(NovaRadius.input),
          borderSide: const BorderSide(color: NovaColors.danger, width: 1.5),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: NovaColors.greenPrimary,
          foregroundColor: Colors.white,
          disabledBackgroundColor: NovaColors.bgSurfaceAlt,
          disabledForegroundColor: NovaColors.inkDisabled,
          elevation: 0,
          shadowColor: Colors.transparent,
          minimumSize: const Size(0, 48),
          padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 12),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(NovaRadius.button),
          ),
          textStyle: TextStyle(
            fontFamily: isKhmer
                ? NovaTypography.khmerFamily
                : NovaTypography.sansFamily,
            fontFamilyFallback: NovaTypography.khmerFallback,
            fontSize: 13.5,
            fontWeight: FontWeight.w600,
            letterSpacing: isKhmer ? 0 : 0.1,
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: NovaColors.inkPrimary,
          backgroundColor: NovaColors.bgMain,
          side: const BorderSide(color: NovaColors.borderStrong),
          minimumSize: const Size(0, 46),
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 10),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(NovaRadius.button),
          ),
          textStyle: TextStyle(
            fontFamily: isKhmer
                ? NovaTypography.khmerFamily
                : NovaTypography.sansFamily,
            fontFamilyFallback: NovaTypography.khmerFallback,
            fontSize: 13,
            fontWeight: FontWeight.w600,
            letterSpacing: isKhmer ? 0 : 0.1,
          ),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: NovaColors.greenPrimary,
          minimumSize: const Size(44, 40),
          textStyle: TextStyle(
            fontFamily: isKhmer
                ? NovaTypography.khmerFamily
                : NovaTypography.sansFamily,
            fontFamilyFallback: NovaTypography.khmerFallback,
            fontSize: 13,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: NovaColors.bgMain,
        selectedColor: NovaColors.greenPrimary,
        disabledColor: NovaColors.bgSurfaceAlt,
        showCheckmark: false,
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        labelStyle: const TextStyle(
          fontSize: 12.5,
          fontWeight: FontWeight.w500,
          color: NovaColors.inkPrimary,
        ),
        secondaryLabelStyle: const TextStyle(
          fontSize: 12.5,
          fontWeight: FontWeight.w600,
          color: Colors.white,
        ),
        side: const BorderSide(color: NovaColors.border),
        shape: const StadiumBorder(),
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: NovaColors.bgMain,
        surfaceTintColor: Colors.white,
        shape: RoundedRectangleBorder(borderRadius: NovaRadius.sheetTop),
        clipBehavior: Clip.antiAlias,
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: NovaColors.bgMain,
        surfaceTintColor: Colors.white,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NovaRadius.large),
          side: const BorderSide(color: NovaColors.border),
        ),
        titleTextStyle: NovaTypography.headingSmall(isKhmer: isKhmer),
        contentTextStyle: NovaTypography.bodyMedium(
          color: NovaColors.inkSecondary,
          isKhmer: isKhmer,
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        elevation: 2,
        backgroundColor: NovaColors.inkPrimary,
        contentTextStyle: const TextStyle(
          color: Colors.white,
          fontSize: 13,
          height: 1.35,
        ),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NovaRadius.input),
        ),
      ),
      pageTransitionsTheme: const PageTransitionsTheme(
        builders: {
          TargetPlatform.android: FadeUpwardsPageTransitionsBuilder(),
          TargetPlatform.iOS: FadeUpwardsPageTransitionsBuilder(),
          TargetPlatform.windows: FadeUpwardsPageTransitionsBuilder(),
          TargetPlatform.macOS: FadeUpwardsPageTransitionsBuilder(),
          TargetPlatform.linux: FadeUpwardsPageTransitionsBuilder(),
        },
      ),
    );
  }
}

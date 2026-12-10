import 'package:material_ui/material_ui.dart';

/// Couleurs reprises du site (app/globals.css) pour que l'application
/// et le site aient la même identité.
class AppColors {
  const AppColors._();

  static const Color primary = Color(0xFFCC2A1B);
  static const Color primaryDark = Color(0xFFDE3E2D);
  static const Color accent = Color(0xFF0099A3);
  static const Color accentDark = Color(0xFF008994);

  static const Color background = Color(0xFFF6F9FC);
  static const Color surface = Colors.white;
  static const Color foreground = Color(0xFF13171C);
  static const Color muted = Color(0xFFE3E8EE);
  static const Color mutedForeground = Color(0xFF4D5660);
  static const Color border = Color(0xFFD9DFE5);
  static const Color destructive = Color(0xFFD40924);

  static const Color darkBackground = Color(0xFF0B1016);
  static const Color darkSurface = Color(0xFF131A22);
  static const Color darkForeground = Color(0xFFEEEEEE);
  static const Color darkMuted = Color(0xFF1C242D);
  static const Color darkMutedForeground = Color(0xFF8B9095);
  static const Color darkBorder = Color(0xFF26303A);

  /// Vert réservé aux états positifs : commande livrée, produit frais.
  static const Color success = Color(0xFF1B7F4B);

  /// Ambre réservé aux attentes : paiement en cours, hors saison.
  static const Color warning = Color(0xFFB4690E);
}

class AppTheme {
  const AppTheme._();

  static ThemeData get light => _build(Brightness.light);
  static ThemeData get dark => _build(Brightness.dark);

  static ThemeData _build(Brightness brightness) {
    final isDark = brightness == Brightness.dark;

    final scheme = ColorScheme.fromSeed(
      seedColor: AppColors.primary,
      brightness: brightness,
    ).copyWith(
      primary: isDark ? AppColors.primaryDark : AppColors.primary,
      onPrimary: Colors.white,
      secondary: isDark ? AppColors.accentDark : AppColors.accent,
      onSecondary: Colors.white,
      surface: isDark ? AppColors.darkSurface : AppColors.surface,
      onSurface: isDark ? AppColors.darkForeground : AppColors.foreground,
      error: AppColors.destructive,
      outline: isDark ? AppColors.darkBorder : AppColors.border,
    );

    final mutedFg =
        isDark ? AppColors.darkMutedForeground : AppColors.mutedForeground;

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      colorScheme: scheme,
      scaffoldBackgroundColor:
          isDark ? AppColors.darkBackground : AppColors.background,
      appBarTheme: AppBarTheme(
        backgroundColor: isDark ? AppColors.darkSurface : AppColors.surface,
        foregroundColor:
            isDark ? AppColors.darkForeground : AppColors.foreground,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0.5,
        centerTitle: false,
        titleTextStyle: TextStyle(
          fontSize: 18,
          fontWeight: FontWeight.w600,
          color: isDark ? AppColors.darkForeground : AppColors.foreground,
        ),
      ),
      cardTheme: CardThemeData(
        color: isDark ? AppColors.darkSurface : AppColors.surface,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(
            color: isDark ? AppColors.darkBorder : AppColors.border,
          ),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: isDark ? AppColors.darkMuted : AppColors.surface,
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        border: _inputBorder(isDark ? AppColors.darkBorder : AppColors.border),
        enabledBorder:
            _inputBorder(isDark ? AppColors.darkBorder : AppColors.border),
        focusedBorder: _inputBorder(scheme.primary, width: 1.6),
        errorBorder: _inputBorder(AppColors.destructive),
        focusedErrorBorder: _inputBorder(AppColors.destructive, width: 1.6),
        labelStyle: TextStyle(color: mutedFg),
        hintStyle: TextStyle(color: mutedFg),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size.fromHeight(50),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: const Size.fromHeight(50),
          side: BorderSide(
            color: isDark ? AppColors.darkBorder : AppColors.border,
          ),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(foregroundColor: scheme.primary),
      ),
      chipTheme: ChipThemeData(
        side: BorderSide(
          color: isDark ? AppColors.darkBorder : AppColors.border,
        ),
        backgroundColor: isDark ? AppColors.darkMuted : AppColors.muted,
        selectedColor: scheme.primary.withValues(alpha: 0.12),
        labelStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
        shape: const StadiumBorder(),
      ),
      dividerTheme: DividerThemeData(
        color: isDark ? AppColors.darkBorder : AppColors.border,
        thickness: 1,
        space: 1,
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: isDark ? AppColors.darkSurface : AppColors.surface,
        surfaceTintColor: Colors.transparent,
        indicatorColor: scheme.primary.withValues(alpha: 0.14),
        elevation: 0,
        labelTextStyle: WidgetStatePropertyAll(
          const TextStyle(fontSize: 12, fontWeight: FontWeight.w500),
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(10),
        ),
      ),
      textTheme: Typography.material2021(platform: TargetPlatform.android)
          .black
          .apply(
            bodyColor: isDark ? AppColors.darkForeground : AppColors.foreground,
            displayColor:
                isDark ? AppColors.darkForeground : AppColors.foreground,
          ),
    );
  }

  static OutlineInputBorder _inputBorder(Color color, {double width = 1}) {
    return OutlineInputBorder(
      borderRadius: BorderRadius.circular(12),
      borderSide: BorderSide(color: color, width: width),
    );
  }
}

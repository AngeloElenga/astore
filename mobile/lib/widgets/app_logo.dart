import 'package:material_ui/material_ui.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Logo AStore officiel : horizontal par défaut, icône seule si [showText] est faux.
class AppLogo extends StatelessWidget {
  const AppLogo({super.key, this.size = 28, this.showText = true});

  final double size;
  final bool showText;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final asset = switch ((showText, isDark)) {
      (true, false) => 'assets/brand/logo-horizontal.svg',
      (true, true) => 'assets/brand/logo-horizontal-white.svg',
      (false, false) => 'assets/brand/icon.svg',
      (false, true) => 'assets/brand/icon-white.svg',
    };
    final width = showText
        ? size * 1364 / 587
        : size * (isDark ? 947 / 1295 : 886 / 1204);

    return SvgPicture.asset(
      asset,
      width: width,
      height: size,
      fit: BoxFit.contain,
      semanticsLabel: 'AStore',
    );
  }
}

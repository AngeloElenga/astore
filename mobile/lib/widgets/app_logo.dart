import 'package:material_ui/material_ui.dart';

/// Logo écrit : « AStore » avec le A dans un carré rouge.
class AppLogo extends StatelessWidget {
  const AppLogo({super.key, this.size = 28, this.showText = true});

  final double size;
  final bool showText;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    final mark = Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: scheme.primary,
        borderRadius: BorderRadius.circular(size * 0.26),
      ),
      child: Text(
        'A',
        style: TextStyle(
          color: scheme.onPrimary,
          fontSize: size * 0.6,
          fontWeight: FontWeight.w800,
          height: 1,
        ),
      ),
    );

    if (!showText) return mark;

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        mark,
        SizedBox(width: size * 0.3),
        Text(
          'AStore',
          style: TextStyle(
            fontSize: size * 0.68,
            fontWeight: FontWeight.w700,
            letterSpacing: -0.4,
          ),
        ),
      ],
    );
  }
}

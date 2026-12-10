import 'package:material_ui/material_ui.dart';

import '../core/theme.dart';

/// Petite étiquette colorée : « Frais du jour », « Direct producteur », « -20 % ».
class AppBadge extends StatelessWidget {
  const AppBadge({
    super.key,
    required this.label,
    this.icon,
    this.color,
    this.compact = false,
  });

  /// Produit récolté le jour même.
  const AppBadge.fresh({super.key, this.compact = false})
      : label = 'Frais du jour',
        icon = Icons.eco_rounded,
        color = AppColors.success;

  /// La boutique est un producteur qui vend sa propre production.
  const AppBadge.producer({super.key, this.compact = false})
      : label = 'Direct producteur',
        icon = Icons.agriculture_rounded,
        color = AppColors.accent;

  /// Produit hors saison : on ne peut pas le commander maintenant.
  const AppBadge.outOfSeason({super.key, required this.label, this.compact = false})
      : icon = Icons.schedule_rounded,
        color = AppColors.warning;

  final String label;
  final IconData? icon;
  final Color? color;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final tone = color ?? Theme.of(context).colorScheme.primary;

    return Container(
      padding: EdgeInsets.symmetric(
        horizontal: compact ? 6 : 8,
        vertical: compact ? 2 : 4,
      ),
      decoration: BoxDecoration(
        color: tone.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(6),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: compact ? 11 : 13, color: tone),
            SizedBox(width: compact ? 3 : 4),
          ],
          Text(
            label,
            style: TextStyle(
              color: tone,
              fontSize: compact ? 10 : 11.5,
              fontWeight: FontWeight.w600,
              height: 1.2,
            ),
          ),
        ],
      ),
    );
  }
}

/// Badge de confiance d'une boutique : Vendeur Approuvé / Vendeur Vérifié.
class VerificationBadge extends StatelessWidget {
  const VerificationBadge({super.key, required this.tier});

  final String tier;

  @override
  Widget build(BuildContext context) {
    if (tier != 'simplified' && tier != 'official') {
      return const SizedBox.shrink();
    }

    final isOfficial = tier == 'official';
    final tone = isOfficial ? AppColors.accent : AppColors.success;

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(
          isOfficial ? Icons.verified_rounded : Icons.check_circle_rounded,
          size: 14,
          color: tone,
        ),
        const SizedBox(width: 4),
        Text(
          isOfficial ? 'Vendeur Vérifié' : 'Vendeur Approuvé',
          style: TextStyle(
            color: tone,
            fontSize: 11.5,
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    );
  }
}

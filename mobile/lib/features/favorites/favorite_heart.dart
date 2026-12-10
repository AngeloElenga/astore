import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme.dart';
import '../../widgets/state_views.dart';
import '../auth/auth_controller.dart';
import 'favorites_controller.dart';

/// Ce que le cœur met en favori.
enum FavoriteKind { product, shop }

/// Cœur de mise en favori, pour un produit ou pour une boutique.
///
/// Masqué pour un vendeur, un livreur ou un admin : ils n'ont pas de favoris.
/// Sans compte, il renvoie vers la connexion plutôt que d'échouer en silence.
class FavoriteHeart extends ConsumerWidget {
  const FavoriteHeart({
    super.key,
    required this.id,
    required this.kind,
    this.filled = false,
    this.size = 20,
  });

  final int id;
  final FavoriteKind kind;

  /// Pastille claire posée sur une photo, plutôt qu'une simple icône.
  final bool filled;

  final double size;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(currentUserProvider);

    // Un vendeur, un livreur ou un admin n'a pas de favoris.
    if (user != null && !user.isClient) return const SizedBox.shrink();

    final ids = kind == FavoriteKind.product
        ? ref.watch(favoriteProductIdsProvider)
        : ref.watch(favoriteShopIdsProvider);
    final active = ids.value?.contains(id) ?? false;

    final scheme = Theme.of(context).colorScheme;
    final icon = Icon(
      active ? Icons.favorite_rounded : Icons.favorite_border_rounded,
      size: size,
      color: active ? AppColors.destructive : scheme.onSurfaceVariant,
    );

    final button = IconButton(
      onPressed: () => _toggle(context, ref, user == null),
      icon: icon,
      iconSize: size,
      visualDensity: VisualDensity.compact,
      tooltip: _label(active),
      style: filled
          ? IconButton.styleFrom(
              backgroundColor: scheme.surface.withValues(alpha: 0.92),
            )
          : null,
    );

    return Semantics(
      button: true,
      label: _label(active),
      child: button,
    );
  }

  String _label(bool active) {
    if (kind == FavoriteKind.product) {
      return active ? 'Retirer des favoris' : 'Ajouter aux favoris';
    }
    return active
        ? 'Retirer des boutiques favorites'
        : 'Ajouter aux boutiques favorites';
  }

  Future<void> _toggle(
    BuildContext context,
    WidgetRef ref,
    bool signedOut,
  ) async {
    if (signedOut) {
      context.push('/connexion');
      return;
    }

    final FavoriteIdsController notifier = kind == FavoriteKind.product
        ? ref.read(favoriteProductIdsProvider.notifier)
        : ref.read(favoriteShopIdsProvider.notifier);

    try {
      await notifier.toggle(id);
      if (!context.mounted) return;
      // La liste de l'écran Favoris doit refléter le changement.
      ref.invalidate(
        kind == FavoriteKind.product
            ? favoriteProductsProvider
            : favoriteShopsProvider,
      );
    } on FavoriteRefused catch (error) {
      if (!context.mounted) return;
      showSnack(context, error.reason, isError: true);
    }
  }
}

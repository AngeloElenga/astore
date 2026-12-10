import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../widgets/state_views.dart';
import '../auth/auth_controller.dart';
import '../catalog/product_card.dart';
import 'favorites_controller.dart';
import 'shop_card_tile.dart';

/// Favoris du client : produits d'un côté, boutiques de l'autre.
class FavoritesScreen extends ConsumerWidget {
  const FavoritesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(currentUserProvider);

    if (user == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Mes favoris')),
        body: EmptyView(
          icon: Icons.favorite_border_rounded,
          title: 'Connectez-vous',
          message: 'Vos produits et vos boutiques favorites apparaîtront ici.',
          action: FilledButton(
            onPressed: () => context.push('/connexion'),
            style: FilledButton.styleFrom(minimumSize: const Size(200, 48)),
            child: const Text('Se connecter'),
          ),
        ),
      );
    }

    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Mes favoris'),
          bottom: const TabBar(
            tabs: [
              Tab(icon: Icon(Icons.favorite_border_rounded), text: 'Produits'),
              Tab(icon: Icon(Icons.storefront_outlined), text: 'Boutiques'),
            ],
          ),
        ),
        body: const TabBarView(
          children: [_FavoriteProducts(), _FavoriteShops()],
        ),
      ),
    );
  }
}

class _FavoriteProducts extends ConsumerWidget {
  const _FavoriteProducts();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final favorites = ref.watch(favoriteProductsProvider);
    final ids = ref.watch(favoriteProductIdsProvider).value ?? const <int>{};

    return favorites.when(
      loading: () => const LoadingView(),
      error: (error, _) => ErrorView(
        error: error,
        onRetry: () => ref.invalidate(favoriteProductsProvider),
      ),
      data: (page) {
        // Un cœur retiré fait disparaître la carte tout de suite.
        final items = page.items.where((p) => ids.contains(p.id)).toList();

        if (items.isEmpty) {
          return EmptyView(
            icon: Icons.favorite_border_rounded,
            title: 'Aucun produit favori',
            message: 'Touchez le cœur d\'un produit pour le retrouver ici.',
            action: FilledButton(
              onPressed: () => context.go('/'),
              style: FilledButton.styleFrom(minimumSize: const Size(220, 48)),
              child: const Text('Parcourir le catalogue'),
            ),
          );
        }

        return RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(favoriteProductIdsProvider);
            ref.invalidate(favoriteProductsProvider);
            await ref.read(favoriteProductsProvider.future);
          },
          child: GridView.builder(
            padding: const EdgeInsets.fromLTRB(12, 12, 12, 24),
            gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
              maxCrossAxisExtent: 220,
              mainAxisSpacing: 10,
              crossAxisSpacing: 10,
              childAspectRatio: 0.62,
            ),
            itemCount: items.length,
            itemBuilder: (context, index) => ProductCard(product: items[index]),
          ),
        );
      },
    );
  }
}

class _FavoriteShops extends ConsumerWidget {
  const _FavoriteShops();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final favorites = ref.watch(favoriteShopsProvider);
    final ids = ref.watch(favoriteShopIdsProvider).value ?? const <int>{};

    return favorites.when(
      loading: () => const LoadingView(),
      error: (error, _) => ErrorView(
        error: error,
        onRetry: () => ref.invalidate(favoriteShopsProvider),
      ),
      data: (page) {
        final items = page.items.where((s) => ids.contains(s.id)).toList();

        if (items.isEmpty) {
          return EmptyView(
            icon: Icons.storefront_outlined,
            title: 'Aucune boutique suivie',
            message: 'Touchez le cœur d\'une boutique pour la retrouver ici.',
            action: FilledButton(
              onPressed: () => context.push('/boutiques'),
              style: FilledButton.styleFrom(minimumSize: const Size(220, 48)),
              child: const Text('Parcourir les boutiques'),
            ),
          );
        }

        return RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(favoriteShopIdsProvider);
            ref.invalidate(favoriteShopsProvider);
            await ref.read(favoriteShopsProvider.future);
          },
          child: ListView.separated(
            padding: const EdgeInsets.fromLTRB(12, 12, 12, 24),
            itemCount: items.length,
            separatorBuilder: (_, _) => const SizedBox(height: 10),
            itemBuilder: (context, index) => ShopCardTile(shop: items[index]),
          ),
        );
      },
    );
  }
}

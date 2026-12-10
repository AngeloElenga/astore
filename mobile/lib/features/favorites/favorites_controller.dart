import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../models/paginated.dart';
import '../../models/product.dart';
import '../../models/shop_card.dart';
import '../../services/api_exception.dart';
import '../../services/providers.dart';
import '../auth/auth_controller.dart';
import 'favorites_service.dart';

final favoritesServiceProvider = Provider<FavoritesService>((ref) {
  return FavoritesService(ref.watch(apiClientProvider));
});

/// Ce que le cœur répond quand il échoue, pour l'afficher à la personne.
class FavoriteRefused implements Exception {
  const FavoriteRefused(this.reason);
  final String reason;
}

/// Identifiants des produits favoris. Vide quand personne n'est connecté.
final favoriteProductIdsProvider =
    AsyncNotifierProvider<FavoriteProductIds, Set<int>>(FavoriteProductIds.new);

class FavoriteProductIds extends FavoriteIdsController {
  @override
  String get base => FavoritesService.productsBase;
}

/// Identifiants des boutiques suivies.
final favoriteShopIdsProvider =
    AsyncNotifierProvider<FavoriteShopIds, Set<int>>(FavoriteShopIds.new);

class FavoriteShopIds extends FavoriteIdsController {
  @override
  String get base => FavoritesService.shopsBase;
}

/// Logique commune aux deux listes de favoris.
///
/// Le cœur change d'état tout de suite, puis l'API est appelée. Si elle
/// refuse, on revient en arrière : la personne ne reste jamais devant un
/// cœur qui ment.
abstract class FavoriteIdsController extends AsyncNotifier<Set<int>> {
  String get base;

  @override
  Future<Set<int>> build() async {
    final user = ref.watch(currentUserProvider);
    // Seul un client a des favoris ; un vendeur ou un livreur n'en a pas.
    if (user == null || !user.isClient) return <int>{};

    try {
      return await ref.watch(favoritesServiceProvider).ids(base);
    } on ApiException {
      // Une liste vide vaut mieux qu'un écran d'erreur pour un détail d'affichage.
      return <int>{};
    }
  }

  bool has(int id) => state.value?.contains(id) ?? false;

  /// Ajoute ou retire. Lève [FavoriteRefused] quand l'API refuse.
  Future<void> toggle(int id) async {
    final current = state.value ?? <int>{};
    final had = current.contains(id);

    state = AsyncData(
      had ? ({...current}..remove(id)) : ({...current}..add(id)),
    );

    try {
      final service = ref.read(favoritesServiceProvider);
      if (had) {
        await service.remove(base, id);
      } else {
        await service.add(base, id);
      }
    } on ApiException catch (error) {
      state = AsyncData(current);   // retour en arrière
      throw FavoriteRefused(error.message);
    }
  }
}

/// Liste des produits favoris, pour l'écran Favoris.
final favoriteProductsProvider = FutureProvider<Paginated<Product>>((ref) async {
  final user = ref.watch(currentUserProvider);
  if (user == null) return Paginated.empty<Product>();
  return ref.watch(favoritesServiceProvider).products();
});

/// Liste des boutiques suivies, pour l'écran Favoris.
final favoriteShopsProvider = FutureProvider<Paginated<ShopCard>>((ref) async {
  final user = ref.watch(currentUserProvider);
  if (user == null) return Paginated.empty<ShopCard>();
  return ref.watch(favoritesServiceProvider).shops();
});

import '../../models/json.dart';
import '../../models/paginated.dart';
import '../../models/product.dart';
import '../../models/shop_card.dart';
import '../../services/api_client.dart';

/// Favoris du client : produits et boutiques.
///
/// Les deux listes exposent les mêmes gestes côté API — lire les
/// identifiants, ajouter, retirer — à l'adresse de base près.
class FavoritesService {
  const FavoritesService(this._api);

  final ApiClient _api;

  static const String productsBase = '/me/favorites';
  static const String shopsBase = '/me/favorite-vendors';

  Future<Paginated<Product>> products({int page = 1}) async {
    final json = await _api.get<dynamic>(productsBase, query: {'page': page});
    return Paginated.fromJson(json, Product.fromJson);
  }

  Future<Paginated<ShopCard>> shops({int page = 1}) async {
    final json = await _api.get<dynamic>(shopsBase, query: {'page': page});
    return Paginated.fromJson(json, ShopCard.fromJson);
  }

  /// Identifiants seuls, pour colorer les cœurs dans tout le catalogue.
  Future<Set<int>> ids(String base) async {
    final json = await _api.get<Map<String, dynamic>>('$base/ids');
    return Json.integers(json['ids']).toSet();
  }

  Future<void> add(String base, int id) async {
    await _api.put<dynamic>('$base/$id');
  }

  Future<void> remove(String base, int id) async {
    await _api.delete<dynamic>('$base/$id');
  }
}

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../models/category.dart';
import '../../models/paginated.dart';
import '../../models/product.dart';
import '../../models/shop_card.dart';
import '../../services/location_service.dart';
import '../../services/providers.dart';
import 'catalog_service.dart';

final catalogServiceProvider = Provider<CatalogService>((ref) {
  return CatalogService(ref.watch(apiClientProvider));
});

/// Catégories du catalogue. Elles changent rarement : une seule requête.
final categoriesProvider = FutureProvider<List<Category>>((ref) async {
  return ref.watch(catalogServiceProvider).categories();
});

/// Contenu de l'accueil. La position est facultative :
/// sans elle, « Près de vous » revient simplement vide.
final homeFeedProvider = FutureProvider<HomeFeed>((ref) async {
  final location = await ref.watch(currentLocationProvider.future);
  return ref.watch(catalogServiceProvider).home(
        latitude: location?.latitude,
        longitude: location?.longitude,
      );
});

/// Une fiche produit, par identifiant.
final productProvider = FutureProvider.family<Product, int>((ref, id) async {
  final product = await ref.watch(catalogServiceProvider).product(id);
  // Compte la consultation pour « Vus récemment », sans bloquer l'affichage.
  ref.watch(catalogServiceProvider).trackView(id);
  return product;
});

/// Filtres de la recherche, partagés par la barre de recherche,
/// les puces de catégorie et le panneau de filtres.
final productFiltersProvider =
    NotifierProvider<ProductFiltersController, ProductFilters>(
  ProductFiltersController.new,
);

class ProductFiltersController extends Notifier<ProductFilters> {
  @override
  ProductFilters build() => const ProductFilters();

  void setSearch(String? value) {
    final text = value?.trim();
    state = state.copyWith(search: text == null || text.isEmpty ? '' : text);
  }

  void setCategory(int? id) {
    state = id == null
        ? state.copyWith(clearCategory: true)
        : state.copyWith(categoryId: id);
  }

  void setCurrency(String? currency) {
    state = currency == null
        ? state.copyWith(clearCurrency: true)
        : state.copyWith(currency: currency);
  }

  void setPriceRange(double? min, double? max) {
    state = (min == null && max == null)
        ? state.copyWith(clearPrices: true)
        : state.copyWith(minPrice: min, maxPrice: max);
  }

  void setInStock(bool value) => state = state.copyWith(inStock: value);
  void setOnSale(bool value) => state = state.copyWith(onSale: value);

  /// « Direct producteur » : ne garder que les boutiques de producteurs.
  void setProducer(bool value) => state = state.copyWith(producer: value);

  void setMinRating(int? value) {
    state = value == null
        ? state.copyWith(clearRating: true)
        : state.copyWith(minRating: value);
  }

  void setSort(String? value) => state = state.copyWith(sort: value);

  /// Trier par distance : demande aussi la position à envoyer à l'API.
  void setNearest(double latitude, double longitude) {
    state = state.copyWith(
      sort: 'nearest',
      latitude: latitude,
      longitude: longitude,
    );
  }

  /// Vide tout sauf le texte cherché.
  void reset() {
    state = ProductFilters(search: state.search);
  }

  void clearAll() => state = const ProductFilters();
}

/// Liste paginée des produits qui correspondent aux filtres.
///
/// Elle se recharge d'elle-même quand les filtres changent, et garde les
/// pages déjà vues quand on défile (`loadMore`).
final productListProvider =
    AsyncNotifierProvider<ProductListController, Paginated<Product>>(
  ProductListController.new,
);

class ProductListController extends AsyncNotifier<Paginated<Product>> {
  bool _loadingMore = false;

  @override
  Future<Paginated<Product>> build() async {
    final filters = ref.watch(productFiltersProvider);
    return ref.watch(catalogServiceProvider).products(filters);
  }

  /// Page suivante, ajoutée à la liste déjà affichée.
  Future<void> loadMore() async {
    final current = state.value;
    if (current == null || !current.hasMore || _loadingMore) return;

    _loadingMore = true;
    try {
      final filters = ref.read(productFiltersProvider);
      final next = await ref
          .read(catalogServiceProvider)
          .products(filters, page: current.nextPage);
      // L'état a pu changer pendant la requête (nouveaux filtres) :
      // dans ce cas on jette la page reçue.
      if (state.value == current) {
        state = AsyncData(current.append(next));
      }
    } on Object catch (error, stack) {
      state = AsyncError(error, stack);
    } finally {
      _loadingMore = false;
    }
  }

  Future<void> refresh() async {
    ref.invalidateSelf();
    await future;
  }
}

/// Annuaire des boutiques. La recherche se fait par le texte saisi.
final shopSearchProvider = NotifierProvider<ShopSearchController, String>(
  ShopSearchController.new,
);

class ShopSearchController extends Notifier<String> {
  @override
  String build() => '';

  void set(String value) => state = value.trim();
}

final shopsProvider = FutureProvider<Paginated<ShopCard>>((ref) async {
  final search = ref.watch(shopSearchProvider);
  return ref.watch(catalogServiceProvider).shops(
        search: search.isEmpty ? null : search,
      );
});

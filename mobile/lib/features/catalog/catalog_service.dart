import '../../models/category.dart';
import '../../models/json.dart';
import '../../models/paginated.dart';
import '../../models/product.dart';
import '../../models/shop_card.dart';
import '../../services/api_client.dart';

/// Filtres de `GET /products`, tels que l'API les attend.
class ProductFilters {
  const ProductFilters({
    this.search,
    this.categoryId,
    this.vendorId,
    this.currency,
    this.minPrice,
    this.maxPrice,
    this.inStock = false,
    this.onSale = false,
    this.producer = false,
    this.minRating,
    this.latitude,
    this.longitude,
    this.radiusKm,
    this.sort,
  });

  final String? search;
  final int? categoryId;
  final int? vendorId;

  /// `USD` ou `CDF` : filtre les produits vendus dans cette devise.
  final String? currency;

  final double? minPrice;
  final double? maxPrice;
  final bool inStock;
  final bool onSale;

  /// Ne garder que les boutiques de producteurs.
  final bool producer;

  final int? minRating;
  final double? latitude;
  final double? longitude;
  final double? radiusKm;

  /// `newest`, `price_asc`, `price_desc`, `rating`, `popular`, `nearest`.
  final String? sort;

  bool get isEmpty =>
      (search == null || search!.trim().isEmpty) &&
      categoryId == null &&
      vendorId == null &&
      currency == null &&
      minPrice == null &&
      maxPrice == null &&
      !inStock &&
      !onSale &&
      !producer &&
      minRating == null &&
      (sort == null || sort == 'newest');

  /// Nombre de filtres actifs, pour la pastille du bouton « Filtrer ».
  int get activeCount {
    var count = 0;
    if (categoryId != null) count++;
    if (currency != null) count++;
    if (minPrice != null || maxPrice != null) count++;
    if (inStock) count++;
    if (onSale) count++;
    if (producer) count++;
    if (minRating != null) count++;
    return count;
  }

  Map<String, dynamic> toQuery({int page = 1}) {
    return {
      'page': page,
      'search': search,
      'category': categoryId,
      'vendor': vendorId,
      'currency': currency,
      'min_price': minPrice,
      'max_price': maxPrice,
      if (inStock) 'in_stock': 1,
      if (onSale) 'on_sale': 1,
      if (producer) 'producer': 1,
      'min_rating': minRating,
      'lat': latitude,
      'lng': longitude,
      'radius_km': radiusKm,
      'sort': sort,
    };
  }

  ProductFilters copyWith({
    String? search,
    int? categoryId,
    int? vendorId,
    String? currency,
    double? minPrice,
    double? maxPrice,
    bool? inStock,
    bool? onSale,
    bool? producer,
    int? minRating,
    double? latitude,
    double? longitude,
    double? radiusKm,
    String? sort,
    bool clearCategory = false,
    bool clearCurrency = false,
    bool clearPrices = false,
    bool clearRating = false,
  }) {
    return ProductFilters(
      search: search ?? this.search,
      categoryId: clearCategory ? null : (categoryId ?? this.categoryId),
      vendorId: vendorId ?? this.vendorId,
      currency: clearCurrency ? null : (currency ?? this.currency),
      minPrice: clearPrices ? null : (minPrice ?? this.minPrice),
      maxPrice: clearPrices ? null : (maxPrice ?? this.maxPrice),
      inStock: inStock ?? this.inStock,
      onSale: onSale ?? this.onSale,
      producer: producer ?? this.producer,
      minRating: clearRating ? null : (minRating ?? this.minRating),
      latitude: latitude ?? this.latitude,
      longitude: longitude ?? this.longitude,
      radiusKm: radiusKm ?? this.radiusKm,
      sort: sort ?? this.sort,
    );
  }

  @override
  bool operator ==(Object other) {
    return other is ProductFilters &&
        other.search == search &&
        other.categoryId == categoryId &&
        other.vendorId == vendorId &&
        other.currency == currency &&
        other.minPrice == minPrice &&
        other.maxPrice == maxPrice &&
        other.inStock == inStock &&
        other.onSale == onSale &&
        other.producer == producer &&
        other.minRating == minRating &&
        other.latitude == latitude &&
        other.longitude == longitude &&
        other.radiusKm == radiusKm &&
        other.sort == sort;
  }

  @override
  int get hashCode => Object.hash(
        search,
        categoryId,
        vendorId,
        currency,
        minPrice,
        maxPrice,
        inStock,
        onSale,
        producer,
        minRating,
        latitude,
        longitude,
        radiusKm,
        sort,
      );
}

/// Contenu de l'accueil (`GET /home`).
class HomeFeed {
  const HomeFeed({
    this.forYou = const [],
    this.nearYou = const [],
    this.popular = const [],
    this.recentlyViewed = const [],
  });

  /// Choisis d'après les centres d'intérêt du compte.
  final List<Product> forYou;

  /// Près de la position envoyée dans la requête.
  final List<Product> nearYou;

  final List<Product> popular;
  final List<Product> recentlyViewed;

  bool get isEmpty =>
      forYou.isEmpty &&
      nearYou.isEmpty &&
      popular.isEmpty &&
      recentlyViewed.isEmpty;

  factory HomeFeed.fromJson(Map<String, dynamic> json) {
    return HomeFeed(
      forYou: Json.objects(json['forYou'], Product.fromJson),
      nearYou: Json.objects(json['nearYou'], Product.fromJson),
      popular: Json.objects(json['popular'], Product.fromJson),
      recentlyViewed: Json.objects(json['recentlyViewed'], Product.fromJson),
    );
  }
}

/// Appels du catalogue : produits, catégories, accueil.
class CatalogService {
  const CatalogService(this._api);

  final ApiClient _api;

  Future<Paginated<Product>> products(
    ProductFilters filters, {
    int page = 1,
  }) async {
    final json = await _api.get<dynamic>(
      '/products',
      query: filters.toQuery(page: page),
    );
    return Paginated.fromJson(json, Product.fromJson);
  }

  Future<Product> product(int id) async {
    final json = await _api.get<Map<String, dynamic>>('/products/$id');
    return Product.fromJson(json);
  }

  Future<List<Category>> categories() async {
    final json = await _api.get<dynamic>('/categories');
    // L'API renvoie soit un tableau, soit `{ data: [...] }`.
    if (json is List) return Json.objects(json, Category.fromJson);
    return Json.objects(Json.map(json)['data'], Category.fromJson);
  }

  Future<HomeFeed> home({double? latitude, double? longitude}) async {
    final json = await _api.get<Map<String, dynamic>>(
      '/home',
      query: {
        if (latitude != null && longitude != null) 'lat': latitude,
        if (latitude != null && longitude != null) 'lng': longitude,
      },
    );
    return HomeFeed.fromJson(json);
  }

  /// Annuaire des boutiques (`GET /vendors`).
  Future<Paginated<ShopCard>> shops({
    String? search,
    String? sort,
    double? latitude,
    double? longitude,
    int page = 1,
  }) async {
    final json = await _api.get<dynamic>(
      '/vendors',
      query: {
        'page': page,
        'search': search,
        'sort': sort,
        if (latitude != null && longitude != null) 'lat': latitude,
        if (latitude != null && longitude != null) 'lng': longitude,
      },
    );
    return Paginated.fromJson(json, ShopCard.fromJson);
  }

  /// Signale une consultation, pour « Vus récemment » et les suggestions.
  Future<void> trackView(int productId) async {
    try {
      await _api.post<dynamic>(
        '/events',
        body: {'name': 'product_view', 'product_id': productId},
      );
    } on Object {
      // Une statistique perdue ne doit jamais casser un écran.
    }
  }
}

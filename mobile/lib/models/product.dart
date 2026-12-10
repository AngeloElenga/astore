import '../core/formats.dart';
import 'category.dart';
import 'json.dart';
import 'rating.dart';

/// Prix de gros : à partir de [minQty], chaque unité coûte [price].
class BulkPrice {
  const BulkPrice({required this.price, required this.minQty});

  final double price;
  final int minQty;

  factory BulkPrice.fromJson(Map<String, dynamic> json) {
    return BulkPrice(
      price: Json.decimalOr(json['price'], 0),
      minQty: Json.integerOr(json['minQty'], 1),
    );
  }
}

/// La boutique telle qu'elle apparaît dans une fiche produit.
class ProductVendor {
  const ProductVendor({
    required this.id,
    required this.name,
    this.verification = 'unverified',
    this.isProducer = false,
    this.productionPlace,
    this.rating = const Rating(),
  });

  final int id;
  final String name;

  /// `unverified`, `simplified` (Vendeur Approuvé) ou `official` (Vendeur Vérifié).
  final String verification;

  /// Producteur (agriculteur, éleveur…) qui vend sa propre production.
  final bool isProducer;

  /// Lieu de production, ex. « Kinkole ».
  final String? productionPlace;

  final Rating rating;

  bool get isVerified => verification == 'official';
  bool get isApproved => verification == 'simplified' || isVerified;

  String? get verificationLabel {
    if (verification == 'official') return 'Vendeur Vérifié';
    if (verification == 'simplified') return 'Vendeur Approuvé';
    return null;
  }

  factory ProductVendor.fromJson(Map<String, dynamic> json) {
    return ProductVendor(
      id: Json.integerOr(json['id'], 0),
      name: Json.textOr(json['name'], 'Boutique'),
      verification: Json.textOr(json['verification'], 'unverified'),
      isProducer: Json.boolean(json['isProducer']),
      productionPlace: Json.text(json['productionPlace']),
      rating: Rating.fromJson(json['rating']),
    );
  }
}

/// Achat groupé proposé par la boutique.
class GroupBuy {
  const GroupBuy({required this.price, required this.size, required this.hours});

  final double price;
  final int size;
  final int hours;

  factory GroupBuy.fromJson(Map<String, dynamic> json) {
    return GroupBuy(
      price: Json.decimalOr(json['price'], 0),
      size: Json.integerOr(json['size'], 0),
      hours: Json.integerOr(json['hours'], 48),
    );
  }
}

/// Produit du catalogue (`GET /products`, `GET /products/{id}`).
class Product {
  const Product({
    required this.id,
    required this.name,
    required this.price,
    required this.finalPrice,
    required this.currency,
    required this.stock,
    this.description,
    this.onSale = false,
    this.salePercent,
    this.saleEndsAt,
    this.unit = 'piece',
    this.unitLabel = 'pièce',
    this.harvestedAt,
    this.freshToday = false,
    this.seasonMonths = const [],
    this.inSeason = true,
    this.minOrderQty = 1,
    this.bulk,
    this.isLowStock = false,
    this.isActive = true,
    this.negotiable = false,
    this.groupBuy,
    this.images = const [],
    this.thumbnails = const [],
    this.category,
    this.vendor,
    this.rating = const Rating(),
    this.distanceKm,
    this.priceFrom,
    this.priceTo,
    this.hasVariants = false,
    this.defaultVariantId,
    this.viewsCount = 0,
    this.createdAt,
  });

  final int id;
  final String name;
  final String? description;

  /// Prix affiché barré quand il y a une promotion.
  final double price;

  /// Prix réellement payé aujourd'hui, promotion comprise.
  final double finalPrice;

  /// `USD` ou `CDF`. Jamais additionnées entre elles.
  final String currency;

  final int stock;
  final bool onSale;
  final int? salePercent;
  final DateTime? saleEndsAt;

  /// Unité de vente : `piece`, `kg`, `g`, `litre`, `bunch`, `crate`, `bag`, `pack`.
  final String unit;

  /// Libellé français de l'unité, envoyé par l'API.
  final String unitLabel;

  /// Date de récolte, pour les produits frais.
  final DateTime? harvestedAt;

  /// Récolté aujourd'hui.
  final bool freshToday;

  /// Mois de saison (1 = janvier) ; vide = toute l'année.
  final List<int> seasonMonths;

  /// Le produit est dans sa saison en ce moment.
  final bool inSeason;

  /// Quantité minimale par commande (vente en gros).
  final int minOrderQty;

  /// Prix de gros à partir d'un seuil.
  final BulkPrice? bulk;

  final bool isLowStock;
  final bool isActive;
  final bool negotiable;
  final GroupBuy? groupBuy;

  final List<String> images;
  final List<String> thumbnails;
  final Category? category;
  final ProductVendor? vendor;
  final Rating rating;

  /// Distance depuis la position envoyée dans la requête.
  final double? distanceKm;

  /// Fourchette de prix des variantes : « dès 5 $ ».
  final double? priceFrom;
  final double? priceTo;
  final bool hasVariants;
  final int? defaultVariantId;

  final int viewsCount;
  final DateTime? createdAt;

  bool get inStock => stock > 0;

  /// Le produit ne peut pas être commandé aujourd'hui.
  bool get isUnavailable => !isActive || !inStock || !inSeason;

  /// Premier visuel, ou null si la boutique n'a pas mis de photo.
  String? get cover =>
      images.isNotEmpty ? images.first : (thumbnails.isNotEmpty ? thumbnails.first : null);

  String? get thumbnail =>
      thumbnails.isNotEmpty ? thumbnails.first : (images.isNotEmpty ? images.first : null);

  /// « 35,00 $ / caisse ».
  String get priceLabel =>
      Formats.money(finalPrice, currency) + ProductUnits.suffix(unit, unitLabel);

  /// Prix barré, quand il y a une promotion.
  String? get strikePriceLabel =>
      onSale && price > finalPrice ? Formats.money(price, currency) : null;

  /// Prix unitaire pour une quantité donnée : applique le prix de gros.
  /// Même règle que `Product::priceFor()` côté API.
  double unitPriceFor(int quantity) {
    final deal = bulk;
    if (deal != null && quantity >= deal.minQty) return deal.price;
    return finalPrice;
  }

  /// Total d'une ligne de panier.
  double totalFor(int quantity) => unitPriceFor(quantity) * quantity;

  /// « Dès 20 caisses : 28,00 $ l'unité ».
  String? get bulkLabel {
    final deal = bulk;
    if (deal == null) return null;
    final unitName = ProductUnits.quantity(deal.minQty, unit, unitLabel);
    return 'Dès $unitName : ${Formats.money(deal.price, currency)} l\'unité';
  }

  /// « De retour en mars » quand le produit est hors saison.
  String? get backInSeasonLabel {
    if (inSeason) return null;
    final month = Months.nextSeasonMonth(seasonMonths);
    return month == null ? 'Hors saison' : 'De retour en ${month.toLowerCase()}';
  }

  /// « Récolté le 28/11 » ou « Frais du jour ».
  String? get freshnessLabel {
    if (freshToday) return 'Frais du jour';
    final harvest = harvestedAt;
    if (harvest == null) return null;
    return 'Récolté le ${Formats.shortDate(harvest)}';
  }

  factory Product.fromJson(Map<String, dynamic> json) {
    final price = Json.decimalOr(json['price'], 0);
    final vendorJson = Json.map(json['vendor']);
    final categoryJson = Json.map(json['category']);
    final bulkJson = Json.map(json['bulk']);
    final groupJson = Json.map(json['groupBuy']);

    return Product(
      id: Json.integerOr(json['id'], 0),
      name: Json.textOr(json['name'], 'Produit'),
      description: Json.text(json['description']),
      price: price,
      finalPrice: Json.decimalOr(json['finalPrice'], price),
      currency: Json.textOr(json['currency'], 'USD'),
      stock: Json.integerOr(json['stock'], 0),
      onSale: Json.boolean(json['onSale']),
      salePercent: Json.integer(json['salePercent']),
      saleEndsAt: Json.date(json['saleEndsAt']),
      unit: Json.textOr(json['unit'], 'piece'),
      unitLabel: Json.textOr(json['unitLabel'], 'pièce'),
      harvestedAt: Json.date(json['harvestedAt']),
      freshToday: Json.boolean(json['freshToday']),
      seasonMonths: Json.integers(json['seasonMonths']),
      inSeason: Json.boolean(json['inSeason'], fallback: true),
      minOrderQty: Json.integerOr(json['minOrderQty'], 1),
      bulk: bulkJson.isEmpty ? null : BulkPrice.fromJson(bulkJson),
      isLowStock: Json.boolean(json['isLowStock']),
      isActive: Json.boolean(json['isActive'], fallback: true),
      negotiable: Json.boolean(json['negotiable']),
      groupBuy: groupJson.isEmpty ? null : GroupBuy.fromJson(groupJson),
      images: Json.strings(json['images']),
      thumbnails: Json.strings(json['thumbnails']),
      category: categoryJson.isEmpty ? null : Category.fromJson(categoryJson),
      vendor: vendorJson.isEmpty ? null : ProductVendor.fromJson(vendorJson),
      rating: Rating.fromJson(json['rating']),
      distanceKm: Json.decimal(json['distanceKm']),
      priceFrom: Json.decimal(json['priceFrom']),
      priceTo: Json.decimal(json['priceTo']),
      hasVariants: Json.boolean(json['hasVariants']),
      defaultVariantId: Json.integer(json['defaultVariantId']),
      viewsCount: Json.integerOr(json['viewsCount'], 0),
      createdAt: Json.date(json['createdAt']),
    );
  }
}

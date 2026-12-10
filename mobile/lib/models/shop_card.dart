import 'json.dart';
import 'rating.dart';

/// Carte d'une boutique dans une liste.
///
/// Même forme dans l'annuaire (`GET /vendors`) et dans les boutiques
/// favorites (`GET /me/favorite-vendors`) : côté API, App\Support\VendorCard.
class ShopCard {
  const ShopCard({
    required this.id,
    required this.businessName,
    this.slogan,
    this.description,
    this.logo,
    this.banner,
    this.district,
    this.city,
    this.rating = const Rating(),
    this.productsCount = 0,
    this.featured = false,
    this.verification = 'unverified',
    this.isProducer = false,
    this.productionPlace,
    this.isOpenNow,
    this.isTemporarilyClosed = false,
    this.distanceKm,
  });

  final int id;
  final String businessName;
  final String? slogan;
  final String? description;
  final String? logo;
  final String? banner;
  final String? district;
  final String? city;
  final Rating rating;
  final int productsCount;

  /// Mise en avant par la formule d'abonnement de la boutique.
  final bool featured;

  /// `unverified`, `simplified` (Vendeur Approuvé), `official` (Vendeur Vérifié).
  final String verification;

  /// Producteur qui vend sa propre production.
  final bool isProducer;
  final String? productionPlace;

  /// Null quand la boutique n'a pas renseigné ses horaires.
  final bool? isOpenNow;

  final bool isTemporarilyClosed;
  final double? distanceKm;

  /// « Limete, Kinshasa ».
  String get area => [district, city]
      .whereType<String>()
      .where((part) => part.isNotEmpty)
      .join(', ');

  /// Phrase courte sous le nom : le slogan, sinon le début de la description.
  String? get tagline {
    final line = slogan ?? description;
    return line == null || line.isEmpty ? null : line;
  }

  /// La boutique ne prend pas de commande en ce moment.
  bool get isClosed => isTemporarilyClosed || isOpenNow == false;

  factory ShopCard.fromJson(Map<String, dynamic> json) {
    return ShopCard(
      id: Json.integerOr(json['id'], 0),
      businessName: Json.textOr(json['businessName'], 'Boutique'),
      slogan: Json.text(json['slogan']),
      description: Json.text(json['description']),
      logo: Json.text(json['logo']),
      banner: Json.text(json['banner']),
      district: Json.text(json['district']),
      city: Json.text(json['city']),
      rating: Rating.fromJson(json['rating']),
      productsCount: Json.integerOr(json['productsCount'], 0),
      featured: Json.boolean(json['featured']),
      verification: Json.textOr(json['verification'], 'unverified'),
      isProducer: Json.boolean(json['isProducer']),
      productionPlace: Json.text(json['productionPlace']),
      // Absent ou null = horaires non renseignés : on n'affiche rien.
      isOpenNow: json['isOpenNow'] == null ? null : Json.boolean(json['isOpenNow']),
      isTemporarilyClosed: Json.boolean(json['isTemporarilyClosed']),
      distanceKm: Json.decimal(json['distanceKm']),
    );
  }
}

import 'geo_point.dart';
import 'json.dart';

/// Adresse de livraison (`GET /addresses`).
class Address {
  const Address({
    required this.id,
    required this.street,
    required this.city,
    this.label,
    this.district,
    this.commune,
    this.postalCode,
    this.country,
    this.location,
    this.isDefault = false,
  });

  final int id;
  final String street;
  final String city;

  /// Nom donné par la personne : « Maison », « Bureau ».
  final String? label;

  final String? district;
  final String? commune;
  final String? postalCode;
  final String? country;

  /// Position GPS : obligatoire pour commander une livraison.
  final GeoPoint? location;

  final bool isDefault;

  bool get hasLocation => location != null;

  /// « Limete, Kinshasa ».
  String get area => [commune ?? district, city]
      .whereType<String>()
      .where((part) => part.isNotEmpty)
      .join(', ');

  /// « Maison — 12 av. des Manguiers, Limete, Kinshasa ».
  String get fullLine {
    final parts = [street, area].where((p) => p.isNotEmpty).join(', ');
    final name = label;
    return name == null || name.isEmpty ? parts : '$name — $parts';
  }

  factory Address.fromJson(Map<String, dynamic> json) {
    return Address(
      id: Json.integerOr(json['id'], 0),
      street: Json.textOr(json['street'], ''),
      city: Json.textOr(json['city'], 'Kinshasa'),
      label: Json.text(json['label']),
      district: Json.text(json['district']),
      commune: Json.text(json['commune']),
      postalCode: Json.text(json['postalCode']),
      country: Json.text(json['country']),
      location: GeoPoint.tryFromJson(json['location']),
      isDefault: Json.boolean(json['isDefault']),
    );
  }
}

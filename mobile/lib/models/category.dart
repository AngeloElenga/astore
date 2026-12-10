import 'json.dart';

/// Catégorie du catalogue (`GET /categories`).
class Category {
  const Category({
    required this.id,
    required this.name,
    this.slug,
    this.icon,
    this.image,
    this.productsCount,
  });

  final int id;
  final String name;
  final String? slug;
  final String? icon;
  final String? image;
  final int? productsCount;

  factory Category.fromJson(Map<String, dynamic> json) {
    return Category(
      id: Json.integerOr(json['id'], 0),
      name: Json.textOr(json['name'], 'Catégorie'),
      slug: Json.text(json['slug']),
      icon: Json.text(json['icon']),
      image: Json.text(json['image']),
      productsCount: Json.integer(json['productsCount']),
    );
  }
}

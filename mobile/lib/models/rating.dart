import 'json.dart';

/// Note moyenne d'un produit ou d'une boutique.
class Rating {
  const Rating({this.average, this.count = 0});

  final double? average;
  final int count;

  bool get hasVotes => count > 0 && average != null;

  /// « 4,8 » ; vide tant que personne n'a noté.
  String get display {
    final value = average;
    if (value == null || count == 0) return '';
    return value.toStringAsFixed(1).replaceAll('.', ',');
  }

  factory Rating.fromJson(Object? raw) {
    final json = Json.map(raw);
    return Rating(
      average: Json.decimal(json['average']),
      count: Json.integerOr(json['count'], 0),
    );
  }
}

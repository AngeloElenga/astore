import 'json.dart';

/// Liste paginée de l'API : `{ data, links, meta }`.
///
/// Les listes courtes (adresses, courses disponibles) arrivent au contraire
/// comme un tableau simple : [Paginated.fromJson] accepte les deux formes.
class Paginated<T> {
  const Paginated({
    required this.items,
    required this.currentPage,
    required this.lastPage,
    required this.total,
  });

  final List<T> items;
  final int currentPage;
  final int lastPage;
  final int total;

  bool get hasMore => currentPage < lastPage;
  int get nextPage => currentPage + 1;
  bool get isEmpty => items.isEmpty;

  static Paginated<T> empty<T>() => Paginated<T>(
        items: const [],
        currentPage: 1,
        lastPage: 1,
        total: 0,
      );

  factory Paginated.fromJson(
    Object? raw,
    T Function(Map<String, dynamic> json) build,
  ) {
    // Tableau simple : une seule page.
    if (raw is List) {
      final items = Json.objects(raw, build);
      return Paginated<T>(
        items: items,
        currentPage: 1,
        lastPage: 1,
        total: items.length,
      );
    }

    final json = Json.map(raw);
    final meta = Json.map(json['meta']);
    final items = Json.objects(json['data'], build);

    return Paginated<T>(
      items: items,
      currentPage: Json.integerOr(meta['current_page'], 1),
      lastPage: Json.integerOr(meta['last_page'], 1),
      total: Json.integerOr(meta['total'], items.length),
    );
  }

  /// Ajoute la page suivante à la liste déjà affichée.
  Paginated<T> append(Paginated<T> next) {
    return Paginated<T>(
      items: [...items, ...next.items],
      currentPage: next.currentPage,
      lastPage: next.lastPage,
      total: next.total,
    );
  }
}

/// Lectures tolérantes d'un JSON d'API.
///
/// Les ressources Laravel omettent un champ quand il n'est pas chargé
/// (`whenLoaded`) ou pas autorisé (`when`). Un modèle ne doit donc jamais
/// supposer qu'une clé existe, sinon l'écran plante sur un cas de bord.
class Json {
  const Json._();

  static Map<String, dynamic> map(Object? value) {
    if (value is Map<String, dynamic>) return value;
    if (value is Map) return value.map((k, v) => MapEntry('$k', v));
    return const {};
  }

  static List<dynamic> list(Object? value) {
    if (value is List) return value;
    return const [];
  }

  static String? text(Object? value) {
    if (value == null) return null;
    final result = '$value'.trim();
    return result.isEmpty ? null : result;
  }

  /// Texte obligatoire, avec un repli pour ne pas afficher « null ».
  static String textOr(Object? value, String fallback) =>
      text(value) ?? fallback;

  static int? integer(Object? value) {
    if (value is int) return value;
    if (value is num) return value.round();
    if (value is String) return int.tryParse(value.trim());
    return null;
  }

  static int integerOr(Object? value, int fallback) =>
      integer(value) ?? fallback;

  static double? decimal(Object? value) {
    if (value is double) return value;
    if (value is num) return value.toDouble();
    if (value is String) return double.tryParse(value.trim());
    return null;
  }

  static double decimalOr(Object? value, double fallback) =>
      decimal(value) ?? fallback;

  static bool boolean(Object? value, {bool fallback = false}) {
    if (value is bool) return value;
    if (value is num) return value != 0;
    if (value is String) {
      final text = value.trim().toLowerCase();
      if (text == 'true' || text == '1') return true;
      if (text == 'false' || text == '0') return false;
    }
    return fallback;
  }

  /// Dates ISO 8601 envoyées par l'API ; null si la chaîne est illisible.
  static DateTime? date(Object? value) {
    final text = Json.text(value);
    if (text == null) return null;
    return DateTime.tryParse(text);
  }

  static List<String> strings(Object? value) =>
      list(value).map(text).whereType<String>().toList();

  static List<int> integers(Object? value) =>
      list(value).map(integer).whereType<int>().toList();

  /// Applique [build] à chaque élément d'une liste JSON.
  static List<T> objects<T>(
    Object? value,
    T Function(Map<String, dynamic> json) build,
  ) {
    return list(value)
        .map(map)
        .where((item) => item.isNotEmpty)
        .map(build)
        .toList();
  }
}

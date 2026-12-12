import '../../core/formats.dart';
import '../../models/json.dart';

/// Un tronçon de trajet (`GET /driver/orders/{id}/route`).
class RouteLeg {
  const RouteLeg({
    required this.distanceKm,
    required this.minutes,
    this.level,
    this.source,
  });

  final double distanceKm;
  final int minutes;

  /// Circulation : `green`, `yellow`, `red`.
  final String? level;

  /// D'où vient l'estimation (`google`, `estimate`…).
  final String? source;

  String get distanceLabel => Formats.distance(distanceKm);

  String get durationLabel => minutes < 60
      ? '$minutes min'
      : '${minutes ~/ 60} h ${(minutes % 60).toString().padLeft(2, '0')}';

  static RouteLeg? tryFromJson(Object? raw) {
    final json = Json.map(raw);
    final distance = Json.decimal(json['distanceKm']);
    if (distance == null) return null;
    return RouteLeg(
      distanceKm: distance,
      minutes: Json.integerOr(json['minutes'], 0),
      level: Json.text(json['level']),
      source: Json.text(json['source']),
    );
  }
}

/// Les deux tronçons d'une course : vers la boutique, puis vers le client.
class DeliveryRoute {
  const DeliveryRoute({this.toPickup, this.toClient});

  final RouteLeg? toPickup;
  final RouteLeg? toClient;

  /// Durée totale estimée, quand les deux tronçons sont connus.
  String? get totalLabel {
    final a = toPickup, b = toClient;
    if (a == null || b == null) return null;
    final total = a.minutes + b.minutes;
    return total < 60
        ? '$total min'
        : '${total ~/ 60} h ${(total % 60).toString().padLeft(2, '0')}';
  }

  factory DeliveryRoute.fromJson(Map<String, dynamic> json) {
    return DeliveryRoute(
      toPickup: RouteLeg.tryFromJson(json['toPickup']),
      toClient: RouteLeg.tryFromJson(json['toClient']),
    );
  }
}

/// Ce que le livreur détient et ce qu'il doit (`GET /driver/money`).
class DriverMoney {
  const DriverMoney({
    this.cashOwed = const {},
    this.deposit = const {},
    this.maxHolding = const {},
  });

  /// Espèces encaissées et dues à AStore, par devise.
  final Map<String, double> cashOwed;

  /// Caution bloquée, par devise.
  final Map<String, double> deposit;

  /// Plafond d'espèces autorisé, par devise.
  final Map<String, double> maxHolding;

  /// Au-delà du plafond, l'API refuse les nouvelles courses en espèces.
  bool isOverLimit(String currency) {
    final owed = cashOwed[currency] ?? 0;
    final cap = maxHolding[currency] ?? 0;
    return cap > 0 && owed >= cap;
  }

  /// Part du plafond déjà utilisée, de 0 à 1.
  double usage(String currency) {
    final cap = maxHolding[currency] ?? 0;
    if (cap <= 0) return 0;
    return ((cashOwed[currency] ?? 0) / cap).clamp(0, 1).toDouble();
  }

  static Map<String, double> _amounts(Object? raw) {
    final json = Json.map(raw);
    final result = <String, double>{};
    json.forEach((key, value) {
      final amount = Json.decimal(value);
      if (amount != null) result[key] = amount;
    });
    return result;
  }

  factory DriverMoney.fromJson(Map<String, dynamic> json) {
    return DriverMoney(
      cashOwed: _amounts(json['cashOwed'] ?? json['cash']),
      deposit: _amounts(json['deposit']),
      maxHolding: _amounts(json['maxHolding'] ?? json['limit']),
    );
  }
}

import '../../models/json.dart';
import '../../models/order.dart';
import '../../services/api_client.dart';
import 'driver_models.dart';

/// Appels de l'espace livreur (section 9 de docs/API.md).
class DriverService {
  const DriverService(this._api);

  final ApiClient _api;

  /// Se mettre en ligne ou hors ligne. La position part avec, car l'API
  /// s'en sert pour classer les courses par proximité.
  Future<void> setAvailable({
    required bool available,
    double? latitude,
    double? longitude,
  }) async {
    await _api.patch<dynamic>(
      '/driver/availability',
      body: {
        'is_available': available,
        'latitude': ?latitude,
        'longitude': ?longitude,
      },
    );
  }

  /// Position du livreur. C'est elle qui alimente la carte de suivi du
  /// client : sans ces envois, il voit une course sans livreur dessus.
  /// L'API accepte 30 envois par minute.
  Future<void> sendLocation(double latitude, double longitude) async {
    await _api.post<dynamic>(
      '/driver/location',
      body: {'latitude': latitude, 'longitude': longitude},
    );
  }

  /// Courses proches à prendre. Liste simple, sans pagination.
  Future<List<Order>> availableOrders() async {
    final json = await _api.get<dynamic>('/driver/orders/available');
    final list = json is List ? json : Json.list(Json.map(json)['data']);
    return Json.objects(list, Order.fromJson);
  }

  /// Distances et durées vers la boutique puis vers le client.
  Future<DeliveryRoute> route(int orderId) async {
    final json =
        await _api.get<Map<String, dynamic>>('/driver/orders/$orderId/route');
    return DeliveryRoute.fromJson(json);
  }

  /// Prend la course. L'API répond 409 si elle n'est plus prenable :
  /// déjà prise, véhicule inadapté, trop d'espèces, grosse commande.
  /// Renvoie l'identifiant de la livraison créée.
  Future<int> claim(int orderId) async {
    final json =
        await _api.post<Map<String, dynamic>>('/driver/orders/$orderId/claim');
    return Json.integerOr(json['id'], 0);
  }

  /// Ses livraisons, la plus récente d'abord.
  Future<List<Delivery>> deliveries() async {
    final json = await _api.get<dynamic>('/driver/deliveries');
    final list = json is List ? json : Json.list(Json.map(json)['data']);
    return Json.objects(list, Delivery.fromJson);
  }

  Future<Delivery> delivery(int id) async {
    final json =
        await _api.get<Map<String, dynamic>>('/driver/deliveries/$id');
    final data = Json.map(json['data']);
    return Delivery.fromJson(data.isEmpty ? json : data);
  }

  /// Retrait à la boutique : le vendeur dicte le code.
  Future<void> pickup(int deliveryId, String code) async {
    await _api.post<dynamic>(
      '/driver/deliveries/$deliveryId/pickup',
      body: {'code': code.trim()},
    );
  }

  /// Arrivé chez le client : le prévient sans clore la course.
  Future<void> arrived(int deliveryId) async {
    await _api.post<dynamic>('/driver/deliveries/$deliveryId/arrived');
  }

  /// Remise : le client dicte son code. La position sert au contrôle de
  /// remise côté API (une confirmation loin de l'adresse est signalée).
  Future<void> confirm(
    int deliveryId,
    String code, {
    double? latitude,
    double? longitude,
  }) async {
    await _api.post<dynamic>(
      '/driver/deliveries/$deliveryId/confirm',
      body: {
        'code': code.trim(),
        'latitude': ?latitude,
        'longitude': ?longitude,
      },
    );
  }

  /// Se désister, seulement avant d'avoir récupéré le colis.
  Future<void> release(int deliveryId) async {
    await _api.post<dynamic>('/driver/deliveries/$deliveryId/release');
  }

  /// Livraison impossible : client absent, refus, adresse introuvable.
  Future<void> fail(int deliveryId, String reason, {String? note}) async {
    await _api.post<dynamic>(
      '/driver/deliveries/$deliveryId/fail',
      body: {
        'reason': reason,
        if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
      },
    );
  }

  /// Caution et espèces à reverser.
  Future<DriverMoney> money() async {
    final json = await _api.get<Map<String, dynamic>>('/driver/money');
    return DriverMoney.fromJson(json);
  }
}

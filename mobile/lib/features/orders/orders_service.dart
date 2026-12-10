import '../../models/json.dart';
import '../../models/order.dart';
import '../../models/paginated.dart';
import '../../services/api_client.dart';

/// Appels des commandes du client (section 7 de docs/API.md).
class OrdersService {
  const OrdersService(this._api);

  final ApiClient _api;

  Future<Paginated<Order>> orders({int page = 1, String? status}) async {
    final json = await _api.get<dynamic>(
      '/orders',
      query: {'page': page, 'status': status},
    );
    return Paginated.fromJson(json, Order.fromJson);
  }

  Future<Order> order(int id) async {
    final json = await _api.get<Map<String, dynamic>>('/orders/$id');
    final data = Json.map(json['data']);
    return Order.fromJson(data.isEmpty ? json : data);
  }

  /// Annulation, possible seulement avant que la boutique accepte.
  Future<void> cancel(int id, {String? reason}) async {
    await _api.post<dynamic>(
      '/orders/$id/cancel',
      body: {if (reason != null && reason.trim().isNotEmpty) 'reason': reason.trim()},
    );
  }
}

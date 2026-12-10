import 'json.dart';

/// Position GPS envoyée par l'API : `{ latitude, longitude }`.
class GeoPoint {
  const GeoPoint({required this.latitude, required this.longitude});

  final double latitude;
  final double longitude;

  static GeoPoint? tryFromJson(Object? raw) {
    final json = Json.map(raw);
    final lat = Json.decimal(json['latitude']);
    final lng = Json.decimal(json['longitude']);
    if (lat == null || lng == null) return null;
    return GeoPoint(latitude: lat, longitude: lng);
  }

  @override
  String toString() => '$latitude, $longitude';
}

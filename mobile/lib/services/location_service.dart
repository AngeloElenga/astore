import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';

import '../models/geo_point.dart';

/// Position de la personne, utilisée pour « Près de vous » et les distances.
///
/// La position est facultative : si elle est refusée ou indisponible,
/// le catalogue fonctionne quand même, sans les distances.
class LocationService {
  const LocationService();

  /// Demande la permission puis renvoie la position, ou null si impossible.
  Future<GeoPoint?> current() async {
    try {
      if (!await Geolocator.isLocationServiceEnabled()) return null;

      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        return null;
      }

      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.medium,
          timeLimit: Duration(seconds: 12),
        ),
      );
      return GeoPoint(
        latitude: position.latitude,
        longitude: position.longitude,
      );
    } on Object {
      // Permission refusée, GPS éteint, délai dépassé : on continue sans.
      return null;
    }
  }

  /// Dernière position connue, immédiate : utile pour centrer une carte
  /// sans faire attendre la personne.
  Future<GeoPoint?> lastKnown() async {
    try {
      final position = await Geolocator.getLastKnownPosition();
      if (position == null) return null;
      return GeoPoint(
        latitude: position.latitude,
        longitude: position.longitude,
      );
    } on Object {
      return null;
    }
  }

  /// Ouvre les réglages du téléphone pour que la personne active le GPS.
  Future<void> openSettings() async {
    try {
      await Geolocator.openLocationSettings();
    } on Object {
      // Rien à faire si le téléphone refuse d'ouvrir les réglages.
    }
  }
}

final locationServiceProvider = Provider<LocationService>((ref) {
  return const LocationService();
});

/// Position courante, demandée une seule fois par session.
/// Null quand la personne a refusé ou que le GPS est éteint.
final currentLocationProvider = FutureProvider<GeoPoint?>((ref) async {
  return ref.watch(locationServiceProvider).current();
});

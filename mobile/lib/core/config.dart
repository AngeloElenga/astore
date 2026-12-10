import 'package:flutter/foundation.dart';

/// Réglages de l'application, fixés au moment de la compilation.
///
/// L'adresse de l'API se change sans toucher au code :
///
///   flutter run --dart-define=ASTORE_API_URL=http://192.168.1.167:8000/api
///
/// Sans cette option, l'application devine l'adresse :
///   - émulateur Android : 10.0.2.2 est le « localhost » du PC ;
///   - navigateur, simulateur iOS, Windows : localhost suffit.
///
/// Sur un vrai téléphone, localhost désigne le téléphone lui-même. Il faut
/// alors donner l'adresse du PC sur le Wi-Fi (192.168.x.x), ou brancher le
/// téléphone en USB et faire `adb reverse tcp:8000 tcp:8000`, ce qui rend
/// localhost valable depuis le téléphone.
class AppConfig {
  const AppConfig._();

  static const String _override = String.fromEnvironment('ASTORE_API_URL');

  /// Adresse de base de l'API Laravel, sans barre oblique finale.
  ///
  /// La plateforme est lue avec `defaultTargetPlatform` et non avec
  /// `Platform` de `dart:io`, qui n'existe pas sur le web : importer
  /// `dart:io` empêcherait toute compilation pour le navigateur.
  static String get apiBaseUrl {
    if (_override.isNotEmpty) {
      return _trimSlash(_override);
    }
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:8000/api';
    }
    return 'http://localhost:8000/api';
  }

  /// Langue envoyée à l'API dans l'en-tête X-Locale.
  static const String locale = 'fr';

  /// Ville par défaut tant que le multi-ville est éteint côté serveur.
  static const String defaultCity = 'Kinshasa';

  /// Centre de la carte quand la position n'est pas encore connue : Kinshasa.
  static const double defaultLatitude = -4.4419;
  static const double defaultLongitude = 15.2663;

  /// Articles par page dans le catalogue (l'API en renvoie 12).
  static const int pageSize = 12;

  /// Quantité maximale par ligne de panier, alignée sur l'API.
  static const int maxQuantity = 1000;

  /// Fond de carte OpenStreetMap : gratuit, sans clé d'API.
  static const String tileUrl =
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  static const String tileUserAgent = 'cd.astore.astore_mobile';

  static String _trimSlash(String value) {
    var result = value.trim();
    while (result.endsWith('/')) {
      result = result.substring(0, result.length - 1);
    }
    return result;
  }
}

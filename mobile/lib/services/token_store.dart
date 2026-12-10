import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Garde le token Sanctum dans le coffre du téléphone
/// (Keystore sur Android, Keychain sur iOS) et non dans un simple fichier.
class TokenStore {
  TokenStore({FlutterSecureStorage? storage})
      : _storage = storage ??
            const FlutterSecureStorage(
              // Android chiffre désormais par défaut (AES-GCM) : il n'y a
              // plus d'option à activer. Sur iOS, le token redevient
              // lisible dès le premier déverrouillage du téléphone, pour
              // que l'application reste connectée.
              iOptions: IOSOptions(
                accessibility: KeychainAccessibility.first_unlock,
              ),
            );

  static const String _key = 'astore_token';

  final FlutterSecureStorage _storage;

  /// Copie en mémoire, pour que l'intercepteur n'attende pas le coffre
  /// à chaque requête.
  String? _cached;
  bool _loaded = false;

  Future<String?> read() async {
    if (_loaded) return _cached;
    try {
      _cached = await _storage.read(key: _key);
    } on Exception {
      // Coffre indisponible (appareil verrouillé, émulateur mal configuré) :
      // l'application continue, la personne se reconnectera.
      _cached = null;
    }
    _loaded = true;
    return _cached;
  }

  /// Valeur déjà lue, sans aller au coffre. Null tant que `read()` n'a pas tourné.
  String? get cached => _cached;

  Future<void> write(String token) async {
    _cached = token;
    _loaded = true;
    try {
      await _storage.write(key: _key, value: token);
    } on Exception {
      // Le token reste utilisable pendant la session même si l'écriture échoue.
    }
  }

  Future<void> clear() async {
    _cached = null;
    _loaded = true;
    try {
      await _storage.delete(key: _key);
    } on Exception {
      // Rien à faire : la copie en mémoire est déjà vidée.
    }
  }
}
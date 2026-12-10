import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../models/user.dart';
import '../../services/api_exception.dart';
import '../../services/providers.dart';
import 'auth_service.dart';

final authServiceProvider = Provider<AuthService>((ref) {
  return AuthService(ref.watch(apiClientProvider));
});

/// Compte connecté, ou null si personne n'est connecté.
///
/// L'état part en chargement au démarrage : le temps de lire le token
/// dans le coffre et de demander `GET /me` à l'API.
final authControllerProvider =
    AsyncNotifierProvider<AuthController, User?>(AuthController.new);

class AuthController extends AsyncNotifier<User?> {
  @override
  Future<User?> build() async {
    final tokens = ref.watch(tokenStoreProvider);
    final token = await tokens.read();
    if (token == null || token.isEmpty) return null;

    try {
      return await ref.watch(authServiceProvider).me();
    } on ApiException catch (error) {
      // Token refusé ou périmé : on repart propre, sans écran d'erreur.
      if (error.isUnauthenticated) {
        await tokens.clear();
        return null;
      }
      // Serveur injoignable : on ne jette pas la session pour autant.
      if (error.statusCode == null) {
        debugPrint('AStore : /me injoignable (${error.message})');
        return null;
      }
      rethrow;
    }
  }

  AuthService get _service => ref.read(authServiceProvider);

  /// Connexion par e-mail. Renvoie le défi 2FA si l'API en demande un.
  Future<AuthResult> signIn({
    required String email,
    required String password,
  }) async {
    final result = await _service.login(email: email, password: password);
    await _apply(result);
    return result;
  }

  Future<AuthResult> signUp({
    required String name,
    required String email,
    required String phone,
    required String password,
    required String passwordConfirmation,
    required bool acceptWhatsapp,
    required bool acceptTerms,
    String? referralCode,
  }) async {
    final result = await _service.register(
      name: name,
      email: email,
      phone: phone,
      password: password,
      passwordConfirmation: passwordConfirmation,
      acceptWhatsapp: acceptWhatsapp,
      acceptTerms: acceptTerms,
      referralCode: referralCode,
    );
    await _apply(result);
    return result;
  }

  Future<AuthResult> confirmTwoFactor({
    required String challenge,
    required String code,
  }) async {
    final result =
        await _service.confirmTwoFactor(challenge: challenge, code: code);
    await _apply(result);
    return result;
  }

  Future<AuthResult> signInWithOtp({
    required String phone,
    required String code,
  }) async {
    final result = await _service.loginWithOtp(phone: phone, code: code);
    await _apply(result);
    return result;
  }

  /// Recharge le compte depuis l'API (après la vérification du numéro…).
  Future<void> refreshUser() async {
    final token = await ref.read(tokenStoreProvider).read();
    if (token == null || token.isEmpty) {
      state = const AsyncData(null);
      return;
    }
    try {
      state = AsyncData(await _service.me());
    } on ApiException {
      // On garde l'état courant : un échec réseau ne déconnecte pas.
    }
  }

  /// Remplace le compte en mémoire, sans appeler l'API.
  void setUser(User user) {
    state = AsyncData(user);
  }

  Future<void> signOut() async {
    try {
      await _service.logout();
    } on ApiException {
      // Même si l'API ne répond pas, on efface le token local.
    }
    await ref.read(tokenStoreProvider).clear();
    state = const AsyncData(null);
  }

  /// Appelé quand l'API refuse le token au milieu d'un écran.
  void forgetSession() {
    state = const AsyncData(null);
  }

  Future<void> _apply(AuthResult result) async {
    final token = result.token;
    final user = result.user;
    if (token == null || user == null) return;
    await ref.read(tokenStoreProvider).write(token);
    state = AsyncData(user);
  }
}

/// Raccourcis de lecture, pour éviter `.value?.` partout dans les écrans.
final currentUserProvider = Provider<User?>((ref) {
  return ref.watch(authControllerProvider).value;
});

final isSignedInProvider = Provider<bool>((ref) {
  return ref.watch(currentUserProvider) != null;
});

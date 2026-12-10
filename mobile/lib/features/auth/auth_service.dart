import '../../models/json.dart';
import '../../models/user.dart';
import '../../services/api_client.dart';

/// Résultat d'une connexion : soit un compte, soit une double authentification.
class AuthResult {
  const AuthResult({this.user, this.token, this.twoFactorChallenge});

  final User? user;
  final String? token;

  /// Jeton de défi à renvoyer avec le code, quand la 2FA est active.
  final String? twoFactorChallenge;

  bool get needsTwoFactor => twoFactorChallenge != null;
  bool get isSignedIn => user != null && token != null;

  factory AuthResult.fromJson(Map<String, dynamic> json) {
    final challenge = Json.text(json['challenge']);
    if (Json.boolean(json['twoFactorRequired']) && challenge != null) {
      return AuthResult(twoFactorChallenge: challenge);
    }
    final userJson = Json.map(json['user']);
    return AuthResult(
      user: userJson.isEmpty ? null : User.fromJson(userJson),
      token: Json.text(json['token']),
    );
  }
}

/// Appels d'authentification de l'API (section 5 de docs/API.md).
class AuthService {
  const AuthService(this._api);

  final ApiClient _api;

  Future<AuthResult> login({
    required String email,
    required String password,
  }) async {
    final json = await _api.post<Map<String, dynamic>>(
      '/login',
      body: {'email': email.trim(), 'password': password},
    );
    return AuthResult.fromJson(json);
  }

  Future<AuthResult> register({
    required String name,
    required String email,
    required String phone,
    required String password,
    required String passwordConfirmation,
    required bool acceptWhatsapp,
    required bool acceptTerms,
    String? referralCode,
  }) async {
    final json = await _api.post<Map<String, dynamic>>(
      '/register',
      body: {
        'name': name.trim(),
        'email': email.trim(),
        'phone': phone.trim(),
        'password': password,
        'password_confirmation': passwordConfirmation,
        'role': 'client',
        'accept_whatsapp': acceptWhatsapp,
        'accept_terms': acceptTerms,
        if (referralCode != null && referralCode.trim().isNotEmpty)
          'referral_code': referralCode.trim(),
      },
    );
    return AuthResult.fromJson(json);
  }

  /// Deuxième étape quand la double authentification est active.
  Future<AuthResult> confirmTwoFactor({
    required String challenge,
    required String code,
  }) async {
    final json = await _api.post<Map<String, dynamic>>(
      '/auth/2fa',
      body: {'challenge': challenge, 'code': code.trim()},
    );
    return AuthResult.fromJson(json);
  }

  /// Connexion par code reçu sur WhatsApp ou par SMS.
  Future<void> requestOtp(String phone) async {
    await _api.post<dynamic>(
      '/auth/otp/request',
      body: {'phone': phone.trim()},
    );
  }

  Future<AuthResult> loginWithOtp({
    required String phone,
    required String code,
  }) async {
    final json = await _api.post<Map<String, dynamic>>(
      '/auth/otp/login',
      body: {'phone': phone.trim(), 'code': code.trim()},
    );
    return AuthResult.fromJson(json);
  }

  Future<void> forgotPassword(String phone) async {
    await _api.post<dynamic>(
      '/auth/forgot-password',
      body: {'phone': phone.trim()},
    );
  }

  Future<void> resetPassword({
    required String phone,
    required String code,
    required String password,
    required String passwordConfirmation,
  }) async {
    await _api.post<dynamic>(
      '/auth/reset-password',
      body: {
        'phone': phone.trim(),
        'code': code.trim(),
        'password': password,
        'password_confirmation': passwordConfirmation,
      },
    );
  }

  Future<User> me() async {
    final json = await _api.get<Map<String, dynamic>>('/me');
    return User.fromJson(json);
  }

  Future<void> logout() async {
    await _api.post<dynamic>('/logout');
  }

  /// Renvoie le code de vérification du numéro (1 par minute côté API).
  Future<void> sendPhoneCode() async {
    await _api.post<dynamic>('/me/phone/verification');
  }

  Future<User> verifyPhone(String code) async {
    final json = await _api.post<Map<String, dynamic>>(
      '/me/phone/verify',
      body: {'code': code.trim()},
    );
    // Selon les versions, l'API renvoie le compte ou seulement un message.
    final userJson = Json.map(json['user']);
    return User.fromJson(userJson.isEmpty ? json : userJson);
  }
}

import 'json.dart';

/// Compte connecté (`GET /me`).
class User {
  const User({
    required this.id,
    required this.name,
    required this.role,
    this.email,
    this.phone,
    this.avatar,
    this.isActive = true,
    this.phoneVerified = false,
    this.emailVerified = false,
    this.whatsappOptIn = false,
    this.pushEnabled = false,
    this.locale = 'fr',
    this.legalPending = const [],
    this.twoFactorEnabled = false,
  });

  final int id;
  final String name;

  /// `client`, `vendeur`, `livreur` ou `admin`.
  final String role;

  final String? email;
  final String? phone;
  final String? avatar;
  final bool isActive;
  final bool phoneVerified;
  final bool emailVerified;
  final bool whatsappOptIn;
  final bool pushEnabled;
  final String locale;

  /// Documents légaux à accepter (`terms`, `privacy`) avant de continuer.
  final List<String> legalPending;

  final bool twoFactorEnabled;

  bool get isClient => role == 'client';
  bool get isVendor => role == 'vendeur';
  bool get isDriver => role == 'livreur';
  bool get isAdmin => role == 'admin';

  /// Le numéro doit être vérifié avant de pouvoir commander.
  bool get needsPhoneVerification => !phoneVerified;

  /// Deux premières lettres, pour l'avatar par défaut.
  String get initials {
    final parts = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty);
    if (parts.isEmpty) return '?';
    if (parts.length == 1) {
      return parts.first.substring(0, 1).toUpperCase();
    }
    return (parts.first.substring(0, 1) + parts.last.substring(0, 1))
        .toUpperCase();
  }

  factory User.fromJson(Map<String, dynamic> json) {
    return User(
      id: Json.integerOr(json['id'], 0),
      name: Json.textOr(json['name'], 'Sans nom'),
      role: Json.textOr(json['role'], 'client'),
      email: Json.text(json['email']),
      phone: Json.text(json['phone']),
      avatar: Json.text(json['avatar']),
      isActive: Json.boolean(json['isActive'], fallback: true),
      phoneVerified: Json.boolean(json['phoneVerified']),
      emailVerified: Json.boolean(json['emailVerified']),
      whatsappOptIn: Json.boolean(json['whatsappOptIn']),
      pushEnabled: Json.boolean(json['pushEnabled']),
      locale: Json.textOr(json['locale'], 'fr'),
      legalPending: Json.strings(json['legalPending']),
      twoFactorEnabled: Json.boolean(json['twoFactorEnabled']),
    );
  }
}

import 'package:dio/dio.dart';

/// Erreur renvoyée par l'API, déjà traduite en message affichable.
///
/// L'API répond toujours sur le même modèle (voir docs/API.md) :
///   - 422 : `{ message, errors: { champ: ["..."] } }`
///   - 403 : `{ message, code }` où `code` dit quoi faire
///     (`phone_not_verified`, `terms_not_accepted`…)
class ApiException implements Exception {
  ApiException({
    required this.message,
    this.statusCode,
    this.code,
    this.errors = const {},
  });

  /// Message prêt à montrer à la personne.
  final String message;

  /// Code HTTP (401, 403, 422…) ; absent si la requête n'a pas abouti.
  final int? statusCode;

  /// Code métier de l'API : `phone_not_verified`, `plan_required`…
  final String? code;

  /// Erreurs par champ, pour les afficher sous chaque case du formulaire.
  final Map<String, List<String>> errors;

  bool get isUnauthenticated => statusCode == 401;
  bool get isNotFound => statusCode == 404;
  bool get isValidation => statusCode == 422;
  bool get isConflict => statusCode == 409;
  bool get isThrottled => statusCode == 429;
  bool get needsPhoneVerification => code == 'phone_not_verified';
  bool get needsTermsAcceptance => code == 'terms_not_accepted';

  /// Premier message d'erreur d'un champ donné, pour un `TextFormField`.
  String? fieldError(String field) {
    final messages = errors[field];
    if (messages == null || messages.isEmpty) return null;
    return messages.first;
  }

  /// Traduit une erreur Dio en message compréhensible.
  factory ApiException.fromDio(DioException error) {
    switch (error.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.transformTimeout:
        return ApiException(
          message: 'La connexion est trop lente. Réessayez.',
        );
      case DioExceptionType.connectionError:
      case DioExceptionType.unknown:
        return ApiException(
          message:
              'Impossible de joindre AStore. Vérifiez votre connexion Internet.',
        );
      case DioExceptionType.cancel:
        return ApiException(message: 'Requête annulée.');
      case DioExceptionType.badCertificate:
        return ApiException(
          message: 'Le certificat du serveur est refusé.',
        );
      case DioExceptionType.badResponse:
        break;
    }

    final response = error.response;
    final status = response?.statusCode;
    final body = response?.data;
    final data = body is Map ? body : const {};

    return ApiException(
      statusCode: status,
      code: data['code'] as String?,
      errors: _parseErrors(data['errors']),
      message: _message(status, data['message']),
    );
  }

  static Map<String, List<String>> _parseErrors(Object? raw) {
    if (raw is! Map) return const {};
    final result = <String, List<String>>{};
    raw.forEach((key, value) {
      if (value is List) {
        result['$key'] = value.map((item) => '$item').toList();
      } else if (value != null) {
        result['$key'] = ['$value'];
      }
    });
    return result;
  }

  static String _message(int? status, Object? apiMessage) {
    // L'API écrit déjà ses messages en français : on les garde.
    if (apiMessage is String && apiMessage.trim().isNotEmpty) {
      return apiMessage.trim();
    }
    switch (status) {
      case 401:
        return 'Votre session a expiré. Reconnectez-vous.';
      case 403:
        return "Vous n'avez pas le droit de faire cela.";
      case 404:
        return 'Introuvable.';
      case 409:
        return "Cette action n'est plus possible.";
      case 422:
        return 'Certaines informations sont invalides.';
      case 429:
        return 'Trop de tentatives. Attendez un instant.';
      case 503:
        return 'Le service est momentanément indisponible. Réessayez.';
      default:
        return "Une erreur s'est produite. Réessayez.";
    }
  }

  @override
  String toString() => 'ApiException($statusCode): $message';
}

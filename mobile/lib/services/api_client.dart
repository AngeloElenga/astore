import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import '../core/config.dart';
import 'api_exception.dart';
import 'token_store.dart';

/// Seul point de passage vers l'API Laravel.
///
/// Il ajoute à chaque requête les en-têtes attendus par l'API
/// (`Accept`, `X-Locale`, `X-City`, `Authorization`), et transforme
/// toute erreur en [ApiException] déjà traduite.
class ApiClient {
  ApiClient(this._tokens, {Dio? dio}) : _dio = dio ?? Dio() {
    _dio.options = _dio.options.copyWith(
      baseUrl: AppConfig.apiBaseUrl,
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 30),
      sendTimeout: const Duration(seconds: 30),
      headers: {
        'Accept': 'application/json',
        'X-Locale': AppConfig.locale,
        'X-City': AppConfig.defaultCity,
      },
      // L'API renvoie du JSON même pour les erreurs : on les lit nous-mêmes.
      validateStatus: (status) => status != null && status < 400,
    );

    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await _tokens.read();
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          handler.next(options);
        },
        onError: (error, handler) async {
          // Token refusé : on l'efface pour renvoyer vers la connexion.
          if (error.response?.statusCode == 401) {
            await _tokens.clear();
            _onUnauthenticated?.call();
          }
          handler.next(error);
        },
      ),
    );

    if (kDebugMode) {
      _dio.interceptors.add(
        LogInterceptor(
          request: false,
          requestHeader: false,
          requestBody: true,
          responseHeader: false,
          responseBody: false,
          logPrint: (line) => debugPrint('$line'),
        ),
      );
    }
  }

  final Dio _dio;
  final TokenStore _tokens;
  void Function()? _onUnauthenticated;

  /// Appelé quand l'API refuse le token : l'application repart à la connexion.
  void onUnauthenticated(void Function() callback) {
    _onUnauthenticated = callback;
  }

  String get baseUrl => _dio.options.baseUrl;

  Future<T> get<T>(
    String path, {
    Map<String, dynamic>? query,
    CancelToken? cancelToken,
  }) {
    return _send<T>(
      () => _dio.get(path, queryParameters: _clean(query), cancelToken: cancelToken),
    );
  }

  Future<T> post<T>(
    String path, {
    Object? body,
    Map<String, dynamic>? query,
    CancelToken? cancelToken,
  }) {
    return _send<T>(
      () => _dio.post(
        path,
        data: body,
        queryParameters: _clean(query),
        cancelToken: cancelToken,
        options: Options(contentType: Headers.jsonContentType),
      ),
    );
  }

  Future<T> put<T>(String path, {Object? body}) {
    return _send<T>(
      () => _dio.put(
        path,
        data: body,
        options: Options(contentType: Headers.jsonContentType),
      ),
    );
  }

  Future<T> patch<T>(String path, {Object? body}) {
    return _send<T>(
      () => _dio.patch(
        path,
        data: body,
        options: Options(contentType: Headers.jsonContentType),
      ),
    );
  }

  Future<T> delete<T>(String path, {Object? body}) {
    return _send<T>(
      () => _dio.delete(
        path,
        data: body,
        options: Options(contentType: Headers.jsonContentType),
      ),
    );
  }

  Future<T> _send<T>(Future<Response<dynamic>> Function() request) async {
    try {
      final response = await request();
      return response.data as T;
    } on DioException catch (error) {
      throw ApiException.fromDio(error);
    }
  }

  /// Retire les paramètres vides pour ne pas envoyer `?search=&city=`.
  Map<String, dynamic>? _clean(Map<String, dynamic>? query) {
    if (query == null) return null;
    final result = <String, dynamic>{};
    query.forEach((key, value) {
      if (value == null) return;
      if (value is String && value.trim().isEmpty) return;
      if (value is Iterable) {
        if (value.isEmpty) return;
        result[key] = value.join(',');
        return;
      }
      result[key] = value;
    });
    return result.isEmpty ? null : result;
  }
}

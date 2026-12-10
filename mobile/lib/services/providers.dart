import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'api_client.dart';
import 'token_store.dart';

/// Coffre du token. Un seul pour toute l'application.
final tokenStoreProvider = Provider<TokenStore>((ref) => TokenStore());

/// Client HTTP vers l'API Laravel. Un seul pour toute l'application.
final apiClientProvider = Provider<ApiClient>((ref) {
  return ApiClient(ref.watch(tokenStoreProvider));
});

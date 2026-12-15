import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';

import '../core/config.dart';

/// Photo de produit, avec un repli quand la boutique n'en a pas mis.
///
/// Deux chemins selon la plateforme :
///
/// - **Téléphone** : `CachedNetworkImage`, qui garde les photos sur le
///   disque. Le catalogue ne recharge donc pas les mêmes images à chaque
///   défilement, ce qui compte beaucoup sur une connexion mobile.
///
/// - **Navigateur** : `Image.network` avec `WebHtmlElementStrategy.prefer`.
///   Les photos viennent de `/storage/...`, servi en statique par Laravel
///   sans passer par ses middlewares : ces fichiers n'ont donc aucun en-tête
///   CORS, et le navigateur refuse d'en lire les octets depuis une autre
///   origine, même quand la requête répond 200. Avec `prefer`, Flutter
///   affiche directement l'image dans une balise HTML, qui n'est pas soumise
///   à cette règle, au lieu d'essayer une lecture vouée à échouer.
///   Ce réglage ne change rien sur téléphone.
///
///   En production, l'application et les images partageront la même origine
///   et ce détour deviendra inutile.
class ProductImage extends StatelessWidget {
  const ProductImage({
    super.key,
    required this.url,
    this.fit = BoxFit.cover,
    this.radius = 0,
  });

  final String? url;
  final BoxFit fit;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final address = url;
    final placeholderColor = scheme.surfaceContainerHighest;

    Widget content;
    if (address == null || address.isEmpty) {
      content = _Placeholder(color: placeholderColor);
    } else if (kIsWeb) {
      content = Image.network(
        address,
        fit: fit,
        webHtmlElementStrategy: WebHtmlElementStrategy.prefer,
        errorBuilder: (context, error, stack) =>
            _Placeholder(color: placeholderColor),
      );
    } else {
      final imageAddress = Uri.parse(AppConfig.apiBaseUrl)
          .resolve(address)
          .toString();
      content = CachedNetworkImage(
        imageUrl: imageAddress,
        fit: fit,
        fadeInDuration: const Duration(milliseconds: 180),
        placeholder: (_, _) => _Placeholder(color: placeholderColor),
        errorWidget: (_, _, _) => _Placeholder(color: placeholderColor),
      );
    }

    if (radius <= 0) return content;
    return ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      child: content,
    );
  }
}

class _Placeholder extends StatelessWidget {
  const _Placeholder({required this.color});

  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      color: color,
      alignment: Alignment.center,
      child: Icon(
        Icons.image_outlined,
        color: Theme.of(context).colorScheme.outline,
        size: 28,
      ),
    );
  }
}

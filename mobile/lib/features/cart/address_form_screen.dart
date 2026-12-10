import 'package:material_ui/material_ui.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:latlong2/latlong.dart';

import '../../core/config.dart';
import '../../services/api_exception.dart';
import '../../services/location_service.dart';
import '../../widgets/state_views.dart';
import 'checkout_providers.dart';

/// Nouvelle adresse de livraison.
///
/// La position GPS est obligatoire : l'API s'en sert pour calculer la
/// distance et les frais de livraison. La personne place le point sur la
/// carte, ou utilise sa position actuelle.
class AddressFormScreen extends ConsumerStatefulWidget {
  const AddressFormScreen({super.key});

  @override
  ConsumerState<AddressFormScreen> createState() => _AddressFormScreenState();
}

class _AddressFormScreenState extends ConsumerState<AddressFormScreen> {
  final _form = GlobalKey<FormState>();
  final _label = TextEditingController();
  final _street = TextEditingController();
  final _map = MapController();

  String? _commune;
  LatLng _point = const LatLng(
    AppConfig.defaultLatitude,
    AppConfig.defaultLongitude,
  );
  bool _busy = false;
  bool _locating = false;
  ApiException? _error;

  @override
  void initState() {
    super.initState();
    _useCurrentPosition(silent: true);
  }

  @override
  void dispose() {
    _label.dispose();
    _street.dispose();
    _map.dispose();
    super.dispose();
  }

  Future<void> _useCurrentPosition({bool silent = false}) async {
    setState(() => _locating = true);
    final location = await ref.read(locationServiceProvider).current();
    if (!mounted) return;
    setState(() => _locating = false);

    if (location == null) {
      if (!silent) {
        showSnack(
          context,
          'Position indisponible. Placez le point sur la carte.',
          isError: true,
        );
      }
      return;
    }

    final point = LatLng(location.latitude, location.longitude);
    setState(() => _point = point);
    _map.move(point, 16);
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;

    setState(() {
      _busy = true;
      _error = null;
    });

    try {
      final address = await ref.read(checkoutServiceProvider).createAddress(
            street: _street.text,
            city: AppConfig.defaultCity,
            latitude: _point.latitude,
            longitude: _point.longitude,
            label: _label.text,
            commune: _commune,
            isDefault: true,
          );
      if (!mounted) return;
      ref.invalidate(addressesProvider);
      context.pop(address.id);
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() => _error = error);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final error = _error;
    final communes = ref.watch(communesProvider).value ?? const [];
    final scheme = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(title: const Text('Nouvelle adresse')),
      body: Form(
        key: _form,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
          children: [
            if (error != null)
              Container(
                margin: const EdgeInsets.only(bottom: 16),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: scheme.errorContainer,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  error.message,
                  style: TextStyle(color: scheme.onErrorContainer),
                ),
              ),
            TextFormField(
              controller: _label,
              enabled: !_busy,
              textCapitalization: TextCapitalization.sentences,
              decoration: const InputDecoration(
                labelText: 'Nom de l\'adresse',
                hintText: 'Maison, bureau…',
                prefixIcon: Icon(Icons.bookmark_outline_rounded),
              ),
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _street,
              enabled: !_busy,
              textCapitalization: TextCapitalization.sentences,
              decoration: InputDecoration(
                labelText: 'Avenue et numéro',
                hintText: '12, av. des Manguiers',
                prefixIcon: const Icon(Icons.signpost_outlined),
                errorText: error?.fieldError('street'),
              ),
              validator: (value) => (value == null || value.trim().isEmpty)
                  ? 'Indiquez l\'avenue et le numéro.'
                  : null,
            ),
            const SizedBox(height: 14),
            DropdownButtonFormField<String>(
              initialValue: _commune,
              decoration: InputDecoration(
                labelText: 'Commune',
                prefixIcon: const Icon(Icons.location_city_outlined),
                errorText: error?.fieldError('commune'),
              ),
              items: [
                for (final commune in communes)
                  DropdownMenuItem(value: commune, child: Text(commune)),
              ],
              onChanged: _busy ? null : (value) => setState(() => _commune = value),
              validator: (value) =>
                  value == null ? 'Choisissez votre commune.' : null,
            ),
            const SizedBox(height: 20),
            Row(
              children: [
                const Expanded(
                  child: Text(
                    'Position exacte',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                  ),
                ),
                TextButton.icon(
                  onPressed: _locating || _busy
                      ? null
                      : () => _useCurrentPosition(),
                  icon: _locating
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.my_location_rounded, size: 18),
                  label: const Text('Ma position'),
                ),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              'Déplacez la carte pour placer le point sur votre porte. '
              'Les frais de livraison en dépendent.',
              style: TextStyle(
                fontSize: 12.5,
                color: scheme.onSurfaceVariant,
                height: 1.4,
              ),
            ),
            const SizedBox(height: 12),
            ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: SizedBox(
                height: 260,
                child: Stack(
                  children: [
                    FlutterMap(
                      mapController: _map,
                      options: MapOptions(
                        initialCenter: _point,
                        initialZoom: 14,
                        onPositionChanged: (position, hasGesture) {
                          if (hasGesture) {
                            setState(() => _point = position.center);
                          }
                        },
                      ),
                      children: [
                        TileLayer(
                          urlTemplate: AppConfig.tileUrl,
                          userAgentPackageName: AppConfig.tileUserAgent,
                        ),
                      ],
                    ),
                    // Le repère reste au centre : c'est la carte qui bouge.
                    IgnorePointer(
                      child: Center(
                        child: Padding(
                          padding: const EdgeInsets.only(bottom: 22),
                          child: Icon(
                            Icons.location_on_rounded,
                            size: 44,
                            color: scheme.primary,
                            shadows: const [
                              Shadow(color: Colors.black38, blurRadius: 6),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 24),
            FilledButton(
              onPressed: _busy ? null : _submit,
              child: _busy
                  ? const SizedBox(
                      width: 22,
                      height: 22,
                      child: CircularProgressIndicator(
                        strokeWidth: 2.4,
                        color: Colors.white,
                      ),
                    )
                  : const Text('Enregistrer l\'adresse'),
            ),
          ],
        ),
      ),
    );
  }
}

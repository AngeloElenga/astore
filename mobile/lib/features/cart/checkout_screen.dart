import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/formats.dart';
import '../../core/theme.dart';
import '../../models/address.dart';
import '../../models/checkout.dart';
import '../../services/api_exception.dart';
import '../../widgets/choice_tile.dart';
import '../../widgets/state_views.dart';
import '../auth/auth_controller.dart';
import 'cart_controller.dart';
import 'checkout_providers.dart';
import 'checkout_service.dart';

/// Écran de commande : adresse, mode de remise, paiement, puis confirmation.
///
/// Les montants affichés viennent toujours du devis de l'API
/// (`POST /checkouts/quote`), jamais d'un calcul local.
class CheckoutScreen extends ConsumerStatefulWidget {
  const CheckoutScreen({super.key});

  @override
  ConsumerState<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends ConsumerState<CheckoutScreen> {
  final _phone = TextEditingController();
  final _promo = TextEditingController();

  int? _addressId;
  String _paymentMethod = 'mobile_money';
  String _paymentCurrency = 'CDF';
  String _operator = 'mpesa';
  final Map<int, String> _fulfillment = {};
  bool _groupedDelivery = true;

  Checkout? _quote;
  bool _quoting = false;
  bool _placing = false;
  ApiException? _error;
  List<VendorFulfillment> _options = const [];

  @override
  void initState() {
    super.initState();
    _phone.text = ref.read(currentUserProvider)?.phone ?? '';
    WidgetsBinding.instance.addPostFrameCallback((_) => _bootstrap());
  }

  @override
  void dispose() {
    _phone.dispose();
    _promo.dispose();
    super.dispose();
  }

  Future<void> _bootstrap() async {
    final vendorIds = ref.read(cartByVendorProvider).keys.toList();

    try {
      final options =
          await ref.read(checkoutServiceProvider).fulfillmentOptions(vendorIds);
      if (!mounted) return;
      setState(() {
        _options = options;
        for (final option in options) {
          // Mode par défaut : le livreur AStore quand la boutique l'accepte.
          _fulfillment[option.vendorId] = option.modes.contains('driver')
              ? 'driver'
              : option.modes.first;
        }
      });
    } on ApiException {
      // Sans ces options, on reste sur le livreur AStore par défaut.
      if (!mounted) return;
      setState(() {
        for (final id in vendorIds) {
          _fulfillment[id] = 'driver';
        }
      });
    }

    final addresses = await ref.read(addressesProvider.future);
    if (!mounted) return;
    final preferred = addresses.where((a) => a.isDefault).firstOrNull ??
        addresses.firstOrNull;
    setState(() => _addressId = preferred?.id);

    await _refreshQuote();
  }

  /// Toutes les boutiques sont en retrait : pas besoin d'adresse.
  bool get _allPickup =>
      _fulfillment.isNotEmpty &&
      _fulfillment.values.every((mode) => mode == 'pickup');

  Future<void> _refreshQuote() async {
    final lines = ref.read(cartProvider);
    if (lines.isEmpty) return;
    if (!_allPickup && _addressId == null) {
      setState(() => _quote = null);
      return;
    }

    setState(() {
      _quoting = true;
      _error = null;
    });

    try {
      final quote = await ref.read(checkoutServiceProvider).quote(
            lines: lines,
            addressId: _allPickup ? null : _addressId,
            fulfillment: _fulfillment,
            paymentMethod: _paymentMethod,
            paymentCurrency: _paymentCurrency,
            promoCode: _promo.text,
            groupedDelivery: _groupedDelivery,
          );
      if (!mounted) return;
      setState(() => _quote = quote);
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _error = error;
        _quote = null;
      });
    } finally {
      if (mounted) setState(() => _quoting = false);
    }
  }

  Future<void> _place() async {
    final lines = ref.read(cartProvider);
    if (lines.isEmpty) return;

    if (_paymentMethod == 'mobile_money' && _phone.text.trim().isEmpty) {
      setState(() {
        _error = ApiException(
          message: 'Entrez le numéro qui recevra la demande de paiement.',
        );
      });
      return;
    }

    setState(() {
      _placing = true;
      _error = null;
    });

    try {
      final checkout = await ref.read(checkoutServiceProvider).create(
            lines: lines,
            addressId: _allPickup ? null : _addressId,
            fulfillment: _fulfillment,
            paymentMethod: _paymentMethod,
            paymentCurrency: _paymentCurrency,
            operator: _paymentMethod == 'mobile_money' ? _operator : null,
            phone: _paymentMethod == 'mobile_money' ? _phone.text : null,
            promoCode: _promo.text,
            groupedDelivery: _groupedDelivery,
          );

      if (!mounted) return;
      // La commande est créée : le panier n'a plus de raison d'exister.
      ref.read(cartProvider.notifier).clear();
      ref.invalidate(addressesProvider);

      final id = checkout.id;
      if (id == null) {
        context.go('/commandes');
        return;
      }
      context.go('/paiement/$id');
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() => _error = error);
    } finally {
      if (mounted) setState(() => _placing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final lines = ref.watch(cartProvider);
    final addresses = ref.watch(addressesProvider);
    final error = _error;

    if (lines.isEmpty) {
      return Scaffold(
        appBar: AppBar(title: const Text('Commander')),
        body: EmptyView(
          icon: Icons.shopping_cart_outlined,
          title: 'Votre panier est vide',
          action: FilledButton(
            onPressed: () => context.go('/'),
            style: FilledButton.styleFrom(minimumSize: const Size(200, 48)),
            child: const Text('Voir le catalogue'),
          ),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(title: const Text('Commander')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
        children: [
          if (error != null) _ErrorBox(message: error.message),
          if (!_allPickup) ...[
            const _Heading('Adresse de livraison'),
            addresses.when(
              loading: () => const Padding(
                padding: EdgeInsets.symmetric(vertical: 20),
                child: Center(child: CircularProgressIndicator()),
              ),
              error: (error, _) => _ErrorBox(
                message: error is ApiException
                    ? error.message
                    : 'Impossible de lire vos adresses.',
              ),
              data: (items) => _AddressPicker(
                addresses: items,
                selectedId: _addressId,
                onSelected: (id) {
                  setState(() => _addressId = id);
                  _refreshQuote();
                },
                onAdd: () async {
                  final created = await context.push<int>('/adresses/nouvelle');
                  if (created != null && mounted) {
                    setState(() => _addressId = created);
                    _refreshQuote();
                  }
                },
              ),
            ),
            const SizedBox(height: 20),
          ],
          if (_options.isNotEmpty) ...[
            const _Heading('Mode de remise'),
            for (final option in _options)
              _FulfillmentPicker(
                option: option,
                selected: _fulfillment[option.vendorId] ?? 'driver',
                onSelected: (mode) {
                  setState(() => _fulfillment[option.vendorId] = mode);
                  _refreshQuote();
                },
              ),
            const SizedBox(height: 20),
          ],
          if (_fulfillment.length > 1 && !_allPickup) ...[
            Card(
              child: SwitchListTile(
                value: _groupedDelivery,
                onChanged: (value) {
                  setState(() => _groupedDelivery = value);
                  _refreshQuote();
                },
                title: const Text('Livraison groupée'),
                subtitle: const Text(
                  'Un seul livreur passe par toutes les boutiques. '
                  'Moins cher, un peu plus long.',
                  style: TextStyle(fontSize: 13),
                ),
              ),
            ),
            const SizedBox(height: 20),
          ],
          const _Heading('Paiement'),
          _PaymentPicker(
            method: _paymentMethod,
            currency: _paymentCurrency,
            operator: _operator,
            phone: _phone,
            allowCash: _allPickup || _fulfillment.values.contains('driver'),
            onMethodChanged: (value) {
              setState(() => _paymentMethod = value);
              _refreshQuote();
            },
            onCurrencyChanged: (value) {
              setState(() => _paymentCurrency = value);
              _refreshQuote();
            },
            onOperatorChanged: (value) => setState(() => _operator = value),
          ),
          const SizedBox(height: 20),
          const _Heading('Code promo'),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _promo,
                  textCapitalization: TextCapitalization.characters,
                  decoration: const InputDecoration(
                    hintText: 'Code promo',
                    prefixIcon: Icon(Icons.local_offer_outlined),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              OutlinedButton(
                onPressed: _quoting ? null : _refreshQuote,
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(90, 52),
                ),
                child: const Text('Appliquer'),
              ),
            ],
          ),
          const SizedBox(height: 24),
          _QuoteCard(quote: _quote, loading: _quoting),
        ],
      ),
      bottomNavigationBar: _ConfirmBar(
        quote: _quote,
        busy: _placing,
        ready: _quote != null && !_quoting,
        onConfirm: _place,
      ),
    );
  }
}

class _Heading extends StatelessWidget {
  const _Heading(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Text(
        text,
        style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w700),
      ),
    );
  }
}

class _ErrorBox extends StatelessWidget {
  const _ErrorBox({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: scheme.errorContainer,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        children: [
          Icon(Icons.error_outline_rounded,
              size: 20, color: scheme.onErrorContainer),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: TextStyle(color: scheme.onErrorContainer, fontSize: 14),
            ),
          ),
        ],
      ),
    );
  }
}

class _AddressPicker extends StatelessWidget {
  const _AddressPicker({
    required this.addresses,
    required this.selectedId,
    required this.onSelected,
    required this.onAdd,
  });

  final List<Address> addresses;
  final int? selectedId;
  final ValueChanged<int> onSelected;
  final VoidCallback onAdd;

  @override
  Widget build(BuildContext context) {
    if (addresses.isEmpty) {
      return Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            children: [
              const Text(
                'Aucune adresse enregistrée.',
                style: TextStyle(fontSize: 14),
              ),
              const SizedBox(height: 12),
              FilledButton.icon(
                onPressed: onAdd,
                icon: const Icon(Icons.add_location_alt_outlined, size: 20),
                label: const Text('Ajouter une adresse'),
              ),
            ],
          ),
        ),
      );
    }

    return Card(
      child: Column(
        children: [
          for (final address in addresses)
            ChoiceTile(
              selected: selectedId == address.id,
              onTap: () => onSelected(address.id),
              title: address.label ?? address.street,
              subtitle: address.label == null
                  ? address.area
                  : '${address.street}, ${address.area}',
              trailing: address.hasLocation
                  ? null
                  : const Icon(
                      Icons.warning_amber_rounded,
                      color: AppColors.warning,
                      size: 20,
                    ),
            ),
          const Divider(height: 1),
          TextButton.icon(
            onPressed: onAdd,
            icon: const Icon(Icons.add_rounded, size: 20),
            label: const Text('Ajouter une adresse'),
          ),
        ],
      ),
    );
  }
}

class _FulfillmentPicker extends StatelessWidget {
  const _FulfillmentPicker({
    required this.option,
    required this.selected,
    required this.onSelected,
  });

  final VendorFulfillment option;
  final String selected;
  final ValueChanged<String> onSelected;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 4),
            child: Row(
              children: [
                Icon(Icons.storefront_rounded, size: 16, color: scheme.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    option.name,
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ),
          for (final mode in option.modes)
            ChoiceTile(
              selected: selected == mode,
              onTap: () => onSelected(mode),
              title: VendorFulfillment.label(mode),
              subtitle: VendorFulfillment.description(mode),
              dense: true,
            ),
        ],
      ),
    );
  }
}

class _PaymentPicker extends StatelessWidget {
  const _PaymentPicker({
    required this.method,
    required this.currency,
    required this.operator,
    required this.phone,
    required this.allowCash,
    required this.onMethodChanged,
    required this.onCurrencyChanged,
    required this.onOperatorChanged,
  });

  final String method;
  final String currency;
  final String operator;
  final TextEditingController phone;
  final bool allowCash;
  final ValueChanged<String> onMethodChanged;
  final ValueChanged<String> onCurrencyChanged;
  final ValueChanged<String> onOperatorChanged;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SegmentedButton<String>(
              segments: [
                const ButtonSegment(
                  value: 'mobile_money',
                  label: Text('Mobile money'),
                  icon: Icon(Icons.phone_android_rounded, size: 18),
                ),
                ButtonSegment(
                  value: 'cash',
                  label: const Text('Espèces'),
                  icon: const Icon(Icons.payments_outlined, size: 18),
                  enabled: allowCash,
                ),
              ],
              selected: {method},
              onSelectionChanged: (values) => onMethodChanged(values.first),
            ),
            const SizedBox(height: 16),
            const Text(
              'Devise du paiement',
              style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 8),
            SegmentedButton<String>(
              segments: const [
                ButtonSegment(value: 'CDF', label: Text('Francs')),
                ButtonSegment(value: 'USD', label: Text('Dollars')),
              ],
              selected: {currency},
              onSelectionChanged: (values) => onCurrencyChanged(values.first),
            ),
            if (method == 'mobile_money') ...[
              const SizedBox(height: 18),
              const Text(
                'Opérateur',
                style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final entry in MobileOperators.labels.entries)
                    ChoiceChip(
                      label: Text(entry.value),
                      selected: operator == entry.key,
                      onSelected: (_) => onOperatorChanged(entry.key),
                    ),
                ],
              ),
              const SizedBox(height: 14),
              TextField(
                controller: phone,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(
                  labelText: 'Numéro à débiter',
                  hintText: '+243 81 234 5678',
                  prefixIcon: Icon(Icons.phone_outlined),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Montants du devis. Tant qu'il n'est pas arrivé, on n'affiche aucun total :
/// un chiffre calculé sur le téléphone pourrait être faux.
class _QuoteCard extends StatelessWidget {
  const _QuoteCard({required this.quote, required this.loading});

  final Checkout? quote;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    if (loading) {
      return const Card(
        child: Padding(
          padding: EdgeInsets.all(28),
          child: Center(child: CircularProgressIndicator()),
        ),
      );
    }

    final data = quote;
    if (data == null) {
      return Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Text(
            'Choisissez une adresse pour voir les frais.',
            style: TextStyle(color: scheme.onSurfaceVariant),
          ),
        ),
      );
    }

    final currency = data.currency;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            _Row(label: 'Articles', value: Formats.money(data.subtotal, currency)),
            if (data.deliveryFee > 0)
              _Row(
                label: 'Livraison',
                value: Formats.money(data.deliveryFee, currency),
              ),
            if (data.clientFee > 0)
              _Row(
                label: 'Frais de service',
                value: Formats.money(data.clientFee, currency),
              ),
            if (data.discount > 0)
              _Row(
                label: 'Remise',
                value: '-${Formats.money(data.discount, currency)}',
                color: AppColors.success,
              ),
            if (data.passDiscount > 0)
              _Row(
                label: 'Abonnement livraison',
                value: '-${Formats.money(data.passDiscount, currency)}',
                color: AppColors.success,
              ),
            const Divider(height: 22),
            _Row(
              label: 'Total à payer',
              value: Formats.money(data.total, currency),
              bold: true,
            ),
            if (data.exchangeRate != null && currency == 'CDF') ...[
              const SizedBox(height: 6),
              Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  'Taux appliqué : 1 \$ = ${Formats.money(data.exchangeRate, 'CDF')}',
                  style: TextStyle(
                    fontSize: 12.5,
                    color: scheme.onSurfaceVariant,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _Row extends StatelessWidget {
  const _Row({
    required this.label,
    required this.value,
    this.bold = false,
    this.color,
  });

  final String label;
  final String value;
  final bool bold;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Row(
        children: [
          Expanded(
            child: Text(
              label,
              style: TextStyle(
                color: bold ? null : scheme.onSurfaceVariant,
                fontWeight: bold ? FontWeight.w700 : null,
                fontSize: bold ? 15.5 : 14,
              ),
            ),
          ),
          Text(
            value,
            style: TextStyle(
              fontWeight: bold ? FontWeight.w800 : FontWeight.w600,
              fontSize: bold ? 17 : 14,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}

class _ConfirmBar extends StatelessWidget {
  const _ConfirmBar({
    required this.quote,
    required this.busy,
    required this.ready,
    required this.onConfirm,
  });

  final Checkout? quote;
  final bool busy;
  final bool ready;
  final VoidCallback onConfirm;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final data = quote;

    return SafeArea(
      child: Container(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
        decoration: BoxDecoration(
          color: scheme.surface,
          border: Border(top: BorderSide(color: scheme.outline)),
        ),
        child: FilledButton(
          onPressed: ready && !busy ? onConfirm : null,
          child: busy
              ? const SizedBox(
                  width: 22,
                  height: 22,
                  child: CircularProgressIndicator(
                    strokeWidth: 2.4,
                    color: Colors.white,
                  ),
                )
              : Text(
                  data == null
                      ? 'Confirmer la commande'
                      : 'Payer ${Formats.money(data.total, data.currency)}',
                ),
        ),
      ),
    );
  }
}

import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../services/api_exception.dart';
import '../../widgets/state_views.dart';
import 'auth_controller.dart';
import 'auth_scaffold.dart';
import 'validators.dart';

/// Vérification du numéro : obligatoire avant de pouvoir commander
/// (l'API répond 403 `phone_not_verified` sinon).
class VerifyPhoneScreen extends ConsumerStatefulWidget {
  const VerifyPhoneScreen({super.key});

  @override
  ConsumerState<VerifyPhoneScreen> createState() => _VerifyPhoneScreenState();
}

class _VerifyPhoneScreenState extends ConsumerState<VerifyPhoneScreen> {
  final _form = GlobalKey<FormState>();
  final _code = TextEditingController();

  bool _busy = false;
  ApiException? _error;

  /// L'API n'accepte qu'un envoi par minute : on bloque le bouton en attendant.
  int _secondsLeft = 0;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _startCooldown();
  }

  @override
  void dispose() {
    _timer?.cancel();
    _code.dispose();
    super.dispose();
  }

  void _startCooldown() {
    _timer?.cancel();
    setState(() => _secondsLeft = 60);
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      setState(() => _secondsLeft -= 1);
      if (_secondsLeft <= 0) timer.cancel();
    });
  }

  Future<void> _resend() async {
    setState(() {
      _busy = true;
      _error = null;
    });

    try {
      await ref.read(authServiceProvider).sendPhoneCode();
      if (!mounted) return;
      showSnack(context, 'Nouveau code envoyé.');
      _startCooldown();
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() => _error = error);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;

    setState(() {
      _busy = true;
      _error = null;
    });

    try {
      final user = await ref.read(authServiceProvider).verifyPhone(_code.text);
      if (!mounted) return;
      ref.read(authControllerProvider.notifier).setUser(user);
      showSnack(context, 'Numéro vérifié. Bienvenue sur AStore.');
      context.go('/');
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
    final phone = ref.watch(currentUserProvider)?.phone;

    return AuthScaffold(
      title: 'Vérifier votre numéro',
      subtitle: phone == null
          ? 'Entrez le code à 6 chiffres que nous venons de vous envoyer.'
          : 'Nous avons envoyé un code à 6 chiffres au $phone, '
              'sur WhatsApp (ou par SMS).',
      fields: [
        if (error != null) AuthErrorBanner(message: error.message),
        Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                controller: _code,
                keyboardType: TextInputType.number,
                autofocus: true,
                enabled: !_busy,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 8,
                ),
                decoration: InputDecoration(
                  hintText: '000000',
                  counterText: '',
                  errorText: error?.fieldError('code'),
                ),
                maxLength: 6,
                validator: (value) => Validators.code(value),
                onChanged: (value) {
                  // Dès les 6 chiffres saisis, on envoie : un écran de code
                  // ne devrait pas demander un appui en plus.
                  if (value.replaceAll(RegExp(r'\D'), '').length == 6) {
                    _submit();
                  }
                },
              ),
              const SizedBox(height: 18),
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
                    : const Text('Vérifier'),
              ),
              const SizedBox(height: 8),
              TextButton(
                onPressed: _busy || _secondsLeft > 0 ? null : _resend,
                child: Text(
                  _secondsLeft > 0
                      ? 'Renvoyer le code dans $_secondsLeft s'
                      : 'Renvoyer le code',
                ),
              ),
            ],
          ),
        ),
      ],
      footer: TextButton(
        onPressed: _busy ? null : () => context.go('/'),
        child: const Text('Plus tard'),
      ),
    );
  }
}

/// Deuxième étape de la connexion quand la double authentification est active.
class TwoFactorScreen extends ConsumerStatefulWidget {
  const TwoFactorScreen({super.key, required this.challenge});

  final String challenge;

  @override
  ConsumerState<TwoFactorScreen> createState() => _TwoFactorScreenState();
}

class _TwoFactorScreenState extends ConsumerState<TwoFactorScreen> {
  final _form = GlobalKey<FormState>();
  final _code = TextEditingController();

  bool _busy = false;
  ApiException? _error;

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;

    setState(() {
      _busy = true;
      _error = null;
    });

    try {
      await ref.read(authControllerProvider.notifier).confirmTwoFactor(
            challenge: widget.challenge,
            code: _code.text,
          );
      // go_router renvoie vers l'accueil dès que le compte est connu.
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

    return AuthScaffold(
      title: 'Double authentification',
      subtitle: "Entrez le code de votre application d'authentification.",
      fields: [
        if (error != null) AuthErrorBanner(message: error.message),
        Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                controller: _code,
                keyboardType: TextInputType.number,
                autofocus: true,
                enabled: !_busy,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 8,
                ),
                decoration: InputDecoration(
                  hintText: '000000',
                  counterText: '',
                  errorText: error?.fieldError('code'),
                ),
                maxLength: 6,
                validator: (value) => Validators.code(value),
              ),
              const SizedBox(height: 18),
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
                    : const Text('Valider'),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// Mot de passe oublié : code par WhatsApp, puis nouveau mot de passe.
class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  ConsumerState<ForgotPasswordScreen> createState() =>
      _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  final _form = GlobalKey<FormState>();
  final _phone = TextEditingController();
  final _code = TextEditingController();
  final _password = TextEditingController();
  final _confirmation = TextEditingController();

  bool _busy = false;
  bool _codeSent = false;
  ApiException? _error;

  @override
  void dispose() {
    _phone.dispose();
    _code.dispose();
    _password.dispose();
    _confirmation.dispose();
    super.dispose();
  }

  Future<void> _sendCode() async {
    if (Validators.phone(_phone.text) != null) {
      _form.currentState!.validate();
      return;
    }

    setState(() {
      _busy = true;
      _error = null;
    });

    try {
      await ref.read(authServiceProvider).forgotPassword(_phone.text);
      if (!mounted) return;
      setState(() => _codeSent = true);
      showSnack(context, 'Code envoyé.');
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() => _error = error);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;

    setState(() {
      _busy = true;
      _error = null;
    });

    try {
      await ref.read(authServiceProvider).resetPassword(
            phone: _phone.text,
            code: _code.text,
            password: _password.text,
            passwordConfirmation: _confirmation.text,
          );
      if (!mounted) return;
      showSnack(context, 'Mot de passe changé. Connectez-vous.');
      context.go('/connexion');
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

    return AuthScaffold(
      title: 'Mot de passe oublié',
      subtitle: _codeSent
          ? 'Entrez le code reçu et choisissez un nouveau mot de passe.'
          : 'Entrez votre numéro : nous envoyons un code sur WhatsApp.',
      fields: [
        if (error != null) AuthErrorBanner(message: error.message),
        Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                controller: _phone,
                keyboardType: TextInputType.phone,
                enabled: !_busy && !_codeSent,
                decoration: InputDecoration(
                  labelText: 'Numéro de téléphone',
                  prefixIcon: const Icon(Icons.phone_outlined),
                  errorText: error?.fieldError('phone'),
                ),
                validator: Validators.phone,
              ),
              if (_codeSent) ...[
                const SizedBox(height: 14),
                TextFormField(
                  controller: _code,
                  keyboardType: TextInputType.number,
                  autofocus: true,
                  enabled: !_busy,
                  decoration: InputDecoration(
                    labelText: 'Code reçu',
                    prefixIcon: const Icon(Icons.pin_outlined),
                    errorText: error?.fieldError('code'),
                  ),
                  validator: (value) => Validators.code(value),
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _password,
                  obscureText: true,
                  enabled: !_busy,
                  decoration: InputDecoration(
                    labelText: 'Nouveau mot de passe',
                    prefixIcon: const Icon(Icons.lock_outline_rounded),
                    errorText: error?.fieldError('password'),
                  ),
                  validator: Validators.password,
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _confirmation,
                  obscureText: true,
                  enabled: !_busy,
                  decoration: const InputDecoration(
                    labelText: 'Confirmer le mot de passe',
                    prefixIcon: Icon(Icons.lock_outline_rounded),
                  ),
                  validator: (value) =>
                      Validators.passwordConfirmation(value, _password.text),
                ),
              ],
              const SizedBox(height: 18),
              FilledButton(
                onPressed: _busy ? null : (_codeSent ? _submit : _sendCode),
                child: _busy
                    ? const SizedBox(
                        width: 22,
                        height: 22,
                        child: CircularProgressIndicator(
                          strokeWidth: 2.4,
                          color: Colors.white,
                        ),
                      )
                    : Text(_codeSent
                        ? 'Changer le mot de passe'
                        : 'Envoyer le code'),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

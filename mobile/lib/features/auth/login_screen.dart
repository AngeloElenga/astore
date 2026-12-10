import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../services/api_exception.dart';
import '../../widgets/state_views.dart';
import 'auth_controller.dart';
import 'auth_scaffold.dart';
import 'validators.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();

  bool _busy = false;
  bool _hidePassword = true;
  ApiException? _error;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;

    setState(() {
      _busy = true;
      _error = null;
    });

    try {
      final result = await ref.read(authControllerProvider.notifier).signIn(
            email: _email.text,
            password: _password.text,
          );

      if (!mounted) return;

      if (result.needsTwoFactor) {
        context.push('/connexion/2fa', extra: result.twoFactorChallenge);
        return;
      }
      // La redirection vers l'accueil est faite par go_router,
      // qui surveille l'état de connexion.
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
      title: 'Connexion',
      subtitle: 'Entrez vos identifiants pour retrouver vos commandes.',
      fields: [
        if (error != null) AuthErrorBanner(message: error.message),
        Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                autofillHints: const [AutofillHints.email],
                textInputAction: TextInputAction.next,
                enabled: !_busy,
                decoration: InputDecoration(
                  labelText: 'E-mail',
                  prefixIcon: const Icon(Icons.mail_outline_rounded),
                  errorText: error?.fieldError('email'),
                ),
                validator: Validators.email,
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _password,
                obscureText: _hidePassword,
                autofillHints: const [AutofillHints.password],
                textInputAction: TextInputAction.done,
                enabled: !_busy,
                onFieldSubmitted: (_) => _submit(),
                decoration: InputDecoration(
                  labelText: 'Mot de passe',
                  prefixIcon: const Icon(Icons.lock_outline_rounded),
                  errorText: error?.fieldError('password'),
                  suffixIcon: IconButton(
                    onPressed: () =>
                        setState(() => _hidePassword = !_hidePassword),
                    icon: Icon(
                      _hidePassword
                          ? Icons.visibility_outlined
                          : Icons.visibility_off_outlined,
                    ),
                    tooltip: _hidePassword
                        ? 'Afficher le mot de passe'
                        : 'Masquer le mot de passe',
                  ),
                ),
                validator: (value) => Validators.required(value, 'Le mot de passe'),
              ),
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                  onPressed: _busy
                      ? null
                      : () => context.push('/connexion/mot-de-passe-oublie'),
                  child: const Text('Mot de passe oublié ?'),
                ),
              ),
              const SizedBox(height: 6),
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
                    : const Text('Se connecter'),
              ),
              const SizedBox(height: 12),
              OutlinedButton.icon(
                onPressed: _busy ? null : () => context.push('/connexion/code'),
                icon: const Icon(Icons.sms_outlined, size: 20),
                label: const Text('Recevoir un code par WhatsApp'),
              ),
            ],
          ),
        ),
      ],
      footer: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Text('Pas encore de compte ?'),
              TextButton(
                onPressed: _busy ? null : () => context.push('/inscription'),
                child: const Text("S'inscrire"),
              ),
            ],
          ),
          TextButton(
            onPressed: _busy ? null : () => context.go('/'),
            child: const Text('Continuer sans compte'),
          ),
        ],
      ),
    );
  }
}

/// Connexion par code reçu sur WhatsApp (ou par SMS si WhatsApp échoue).
class OtpLoginScreen extends ConsumerStatefulWidget {
  const OtpLoginScreen({super.key});

  @override
  ConsumerState<OtpLoginScreen> createState() => _OtpLoginScreenState();
}

class _OtpLoginScreenState extends ConsumerState<OtpLoginScreen> {
  final _form = GlobalKey<FormState>();
  final _phone = TextEditingController();
  final _code = TextEditingController();

  bool _busy = false;
  bool _codeSent = false;
  ApiException? _error;

  @override
  void dispose() {
    _phone.dispose();
    _code.dispose();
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
      await ref.read(authServiceProvider).requestOtp(_phone.text);
      if (!mounted) return;
      setState(() => _codeSent = true);
      showSnack(context, 'Code envoyé au ${_phone.text}.');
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
      await ref.read(authControllerProvider.notifier).signInWithOtp(
            phone: _phone.text,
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
      title: 'Connexion par code',
      subtitle: _codeSent
          ? 'Entrez le code à 6 chiffres reçu sur WhatsApp.'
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
                  hintText: '+243 81 234 5678',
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
                    : Text(_codeSent ? 'Se connecter' : 'Envoyer le code'),
              ),
              if (_codeSent) ...[
                const SizedBox(height: 8),
                TextButton(
                  onPressed: _busy ? null : _sendCode,
                  child: const Text('Renvoyer le code'),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

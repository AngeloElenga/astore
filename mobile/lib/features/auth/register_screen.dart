import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../services/api_exception.dart';
import 'auth_controller.dart';
import 'auth_scaffold.dart';
import 'validators.dart';

class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _form = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _password = TextEditingController();
  final _confirmation = TextEditingController();
  final _referral = TextEditingController();

  bool _busy = false;
  bool _hidePassword = true;
  bool _acceptWhatsapp = true;
  bool _acceptTerms = false;
  ApiException? _error;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _phone.dispose();
    _password.dispose();
    _confirmation.dispose();
    _referral.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;

    if (!_acceptTerms) {
      setState(() {
        _error = ApiException(
          message: "Vous devez accepter les conditions pour créer un compte.",
        );
      });
      return;
    }

    setState(() {
      _busy = true;
      _error = null;
    });

    try {
      await ref.read(authControllerProvider.notifier).signUp(
            name: _name.text,
            email: _email.text,
            phone: _phone.text,
            password: _password.text,
            passwordConfirmation: _confirmation.text,
            acceptWhatsapp: _acceptWhatsapp,
            acceptTerms: _acceptTerms,
            referralCode: _referral.text,
          );

      if (!mounted) return;
      // L'API envoie un code de vérification : on l'enchaîne tout de suite.
      context.go('/verification-numero');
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
    final scheme = Theme.of(context).colorScheme;

    return AuthScaffold(
      title: 'Créer un compte',
      subtitle:
          'Un numéro WhatsApp suffit pour suivre vos commandes et recevoir '
          'le code du livreur.',
      fields: [
        if (error != null) AuthErrorBanner(message: error.message),
        Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                controller: _name,
                textCapitalization: TextCapitalization.words,
                textInputAction: TextInputAction.next,
                enabled: !_busy,
                decoration: InputDecoration(
                  labelText: 'Nom complet',
                  prefixIcon: const Icon(Icons.person_outline_rounded),
                  errorText: error?.fieldError('name'),
                ),
                validator: (value) => Validators.required(value, 'Le nom'),
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _phone,
                keyboardType: TextInputType.phone,
                textInputAction: TextInputAction.next,
                enabled: !_busy,
                decoration: InputDecoration(
                  labelText: 'Numéro WhatsApp',
                  hintText: '+243 81 234 5678',
                  prefixIcon: const Icon(Icons.phone_outlined),
                  errorText: error?.fieldError('phone'),
                ),
                validator: Validators.phone,
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _email,
                keyboardType: TextInputType.emailAddress,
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
                textInputAction: TextInputAction.next,
                enabled: !_busy,
                decoration: InputDecoration(
                  labelText: 'Mot de passe',
                  helperText: '8 caractères au minimum',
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
                  ),
                ),
                validator: Validators.password,
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _confirmation,
                obscureText: _hidePassword,
                textInputAction: TextInputAction.next,
                enabled: !_busy,
                decoration: const InputDecoration(
                  labelText: 'Confirmer le mot de passe',
                  prefixIcon: Icon(Icons.lock_outline_rounded),
                ),
                validator: (value) =>
                    Validators.passwordConfirmation(value, _password.text),
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _referral,
                textCapitalization: TextCapitalization.characters,
                enabled: !_busy,
                decoration: InputDecoration(
                  labelText: 'Code de parrainage (facultatif)',
                  prefixIcon: const Icon(Icons.card_giftcard_outlined),
                  errorText: error?.fieldError('referral_code'),
                ),
              ),
              const SizedBox(height: 10),
              CheckboxListTile(
                value: _acceptWhatsapp,
                onChanged: _busy
                    ? null
                    : (value) =>
                        setState(() => _acceptWhatsapp = value ?? false),
                controlAffinity: ListTileControlAffinity.leading,
                contentPadding: EdgeInsets.zero,
                title: const Text(
                  'Recevoir les nouvelles de ma commande sur WhatsApp',
                  style: TextStyle(fontSize: 14),
                ),
              ),
              CheckboxListTile(
                value: _acceptTerms,
                onChanged: _busy
                    ? null
                    : (value) => setState(() => _acceptTerms = value ?? false),
                controlAffinity: ListTileControlAffinity.leading,
                contentPadding: EdgeInsets.zero,
                title: Text.rich(
                  TextSpan(
                    text: "J'accepte les ",
                    children: [
                      TextSpan(
                        text: "conditions d'utilisation",
                        style: TextStyle(
                          color: scheme.primary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const TextSpan(text: ' et la '),
                      TextSpan(
                        text: 'politique de confidentialité',
                        style: TextStyle(
                          color: scheme.primary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                  style: const TextStyle(fontSize: 14),
                ),
              ),
              const SizedBox(height: 16),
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
                    : const Text('Créer mon compte'),
              ),
            ],
          ),
        ),
      ],
      footer: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const Text('Déjà un compte ?'),
          TextButton(
            onPressed: _busy ? null : () => context.go('/connexion'),
            child: const Text('Se connecter'),
          ),
        ],
      ),
    );
  }
}

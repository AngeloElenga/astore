/// Contrôles faits avant d'appeler l'API, pour éviter un aller-retour inutile.
/// L'API revalide tout de son côté : ces règles ne font que gagner du temps.
class Validators {
  const Validators._();

  static String? required(String? value, [String label = 'Ce champ']) {
    if (value == null || value.trim().isEmpty) return '$label est obligatoire.';
    return null;
  }

  static String? email(String? value) {
    final text = value?.trim() ?? '';
    if (text.isEmpty) return "L'e-mail est obligatoire.";
    // Contrôle volontairement souple : l'API fait le vrai contrôle.
    if (!RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(text)) {
      return "Cet e-mail ne semble pas valide.";
    }
    return null;
  }

  /// Accepte « +243 81 234 5678 », « 0812345678 », « 243812345678 ».
  static String? phone(String? value) {
    final digits = (value ?? '').replaceAll(RegExp(r'\D'), '');
    if (digits.isEmpty) return 'Le numéro est obligatoire.';
    if (digits.length < 9) return 'Ce numéro est trop court.';
    if (digits.length > 15) return 'Ce numéro est trop long.';
    return null;
  }

  static String? password(String? value) {
    final text = value ?? '';
    if (text.isEmpty) return 'Le mot de passe est obligatoire.';
    if (text.length < 8) {
      return 'Le mot de passe doit faire au moins 8 caractères.';
    }
    return null;
  }

  static String? passwordConfirmation(String? value, String password) {
    if (value != password) return 'Les deux mots de passe sont différents.';
    return null;
  }

  static String? code(String? value, {int length = 6}) {
    final digits = (value ?? '').replaceAll(RegExp(r'\D'), '');
    if (digits.isEmpty) return 'Entrez le code reçu.';
    if (digits.length != length) return 'Le code fait $length chiffres.';
    return null;
  }
}

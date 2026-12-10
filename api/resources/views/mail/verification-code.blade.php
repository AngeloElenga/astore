<x-mail::message>
# @t($purpose === 'reset' ? 'Réinitialisation du mot de passe' : 'Vérification de votre adresse email')

@t('Voici votre code AStore :')

<x-mail::panel>
<div style="font-size: 28px; letter-spacing: 6px; text-align: center;"><strong>{{ $code }}</strong></div>
</x-mail::panel>

@t('Il expire dans ' . ($purpose === 'reset' ? '10' : '30') . ' minutes. Ne le communiquez à personne : AStore ne vous le demandera jamais.')

@t("Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.")

@t('Merci,')<br>
@t("L'équipe AStore")
</x-mail::message>

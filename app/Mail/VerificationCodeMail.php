<?php

namespace App\Mail;

use App\Support\Translate;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class VerificationCodeMail extends Mailable
{
    /** Langue du message : fr, ln ou sw (les textes sont traduits avec @t dans la vue). */
    public string $lang = 'fr';

    /** $purpose : verify (vérification de l'adresse) ou reset (mot de passe oublié) */
    public function __construct(public string $code, public string $purpose = 'verify') {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: Translate::text($this->purpose === 'reset'
            ? 'Votre code de réinitialisation AStore'
            : 'Vérifiez votre adresse email AStore', $this->lang));
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.verification-code');
    }
}

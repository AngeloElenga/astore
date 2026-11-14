<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class VerificationCodeMail extends Mailable
{
    /** $purpose : verify (vérification de l'adresse) ou reset (mot de passe oublié) */
    public function __construct(public string $code, public string $purpose = 'verify') {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->purpose === 'reset'
            ? 'Votre code de réinitialisation AStore'
            : 'Vérifiez votre adresse email AStore');
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.verification-code');
    }
}
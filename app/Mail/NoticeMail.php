<?php

namespace App\Mail;

use App\Support\Translate;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class NoticeMail extends Mailable
{
    /** Langue du message : fr, ln ou sw (les textes sont traduits avec @t dans la vue). */
    public string $lang = 'fr';

    /** @param string[] $lines */
    public function __construct(public string $subjectLine, public string $heading, public array $lines) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: Translate::text($this->subjectLine, $this->lang));
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.notice');
    }
}

<?php

namespace App\Mail;

use App\Models\User;
use App\Support\Translate;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class VendorSalesReportMail extends Mailable
{
    /** Langue du message : fr, ln ou sw (les textes sont traduits avec @t dans la vue). */
    public string $lang = 'fr';

    // « periodFrom/periodTo » : $from et $to sont déjà des propriétés de Mailable (expéditeur, destinataires)
    public function __construct(public User $vendor, public array $stats, public string $periodFrom = '', public string $periodTo = '') {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: Translate::text('Votre rapport de ventes AStore', $this->lang));
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.vendor-sales-report', with: [
            'shop' => $this->vendor->vendorProfile?->business_name ?? $this->vendor->name,
            'periodFrom' => $this->periodFrom,
            'periodTo' => $this->periodTo,
        ]);
    }
}

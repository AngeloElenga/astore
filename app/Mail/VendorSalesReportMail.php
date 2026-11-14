<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class VendorSalesReportMail extends Mailable
{
    public function __construct(public User $vendor, public array $stats) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "Votre rapport de ventes AStore");
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.vendor-sales-report', with: [
            'shop' => $this->vendor->vendorProfile?->business_name ?? $this->vendor->name,
        ]);
    }
}
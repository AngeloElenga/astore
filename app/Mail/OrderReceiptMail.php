<?php

namespace App\Mail;

use App\Models\Order;
use App\Support\Translate;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class OrderReceiptMail extends Mailable
{
    /** Langue du message : fr, ln ou sw (les textes sont traduits avec @t dans la vue). */
    public string $lang = 'fr';

    public function __construct(public Order $order) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: Translate::text("Votre reçu AStore, commande {$this->order->order_number}", $this->lang));
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.order-receipt', with: [
            'shop' => $this->order->vendor->vendorProfile?->business_name ?? $this->order->vendor->name,
            'currency' => $this->order->currency->value,
            'payCurrency' => ($this->order->payment_currency ?? $this->order->currency)->value,
        ]);
    }

    public function attachments(): array
    {
        return [
            Attachment::fromData(
                fn () => Pdf::loadView('pdf.receipt', ['order' => $this->order])->output(),
                "recu-{$this->order->order_number}.pdf"
            )->withMime('application/pdf'),
        ];
    }
}

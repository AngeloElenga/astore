<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ContactMessage extends Model
{
    public const SUBJECTS = [
        'commande'    => 'Une commande',
        'vendeur'     => 'Vendre sur AStore',
        'livreur'     => 'Devenir livreur',
        'paiement'    => 'Paiement ou remboursement',
        'partenariat' => 'Partenariat ou presse',
        'autre'       => 'Autre',
    ];

    protected $fillable = ['user_id', 'name', 'email', 'phone', 'subject', 'message', 'ip'];

    protected function casts(): array
    {
        return ['handled_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function handler(): BelongsTo
    {
        return $this->belongsTo(User::class, 'handled_by');
    }

    public function toApi(): array
    {
        return [
            'id'           => $this->id,
            'name'         => $this->name,
            'email'        => $this->email,
            'phone'        => $this->phone,
            'subject'      => $this->subject,
            'subjectLabel' => self::SUBJECTS[$this->subject] ?? $this->subject,
            'message'      => $this->message,
            'status'       => $this->status,
            'adminNote'    => $this->admin_note,
            'handledBy'    => $this->handler?->name,
            'handledAt'    => $this->handled_at?->toIso8601String(),
            'userId'       => $this->user_id,
            'userRole'     => $this->user?->role?->value,
            'createdAt'    => $this->created_at?->toIso8601String(),
        ];
    }
}

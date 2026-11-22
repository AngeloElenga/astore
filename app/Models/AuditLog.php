<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AuditLog extends Model
{
    public const UPDATED_AT = null;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['payload' => 'array', 'changes' => 'array', 'created_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function toApi(): array
    {
        return [
            'id'          => $this->id,
            'area'        => $this->area,
            'action'      => $this->action,
            'label'       => $this->label,
            'subjectType' => $this->subject_type,
            'subjectId'   => $this->subject_id,
            'payload'     => $this->payload,
            'changes'     => $this->changes,
            'ip'          => $this->ip,
            'user'        => $this->user ? ['id' => $this->user->id, 'name' => $this->user->name, 'title' => $this->user->admin_title] : null,
            'vendorId'    => $this->vendor_id,
            'createdAt'   => $this->created_at?->toIso8601String(),
        ];
    }
}

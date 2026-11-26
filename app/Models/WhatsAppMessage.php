<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class WhatsAppMessage extends Model
{
    use HasUuids;

    protected $table = 'whatsapp_messages';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['variables' => 'array', 'sent_at' => 'datetime'];
    }
}

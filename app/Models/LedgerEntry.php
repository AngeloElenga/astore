<?php

namespace App\Models;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use Illuminate\Database\Eloquent\Model;

class LedgerEntry extends Model
{
    public const UPDATED_AT = null;   // une ligne du registre ne se modifie jamais

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'account'      => LedgerAccount::class,
            'currency'     => Currency::class,
            'amount'       => 'decimal:2',
            'available_at' => 'datetime',
        ];
    }
}
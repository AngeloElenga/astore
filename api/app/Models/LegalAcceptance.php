<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class LegalAcceptance extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['user_id', 'legal_document_id', 'ip'];
}

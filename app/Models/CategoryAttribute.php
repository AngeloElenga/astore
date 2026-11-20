<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CategoryAttribute extends Model
{
    public const TYPES = ['text', 'number', 'select'];

    protected $fillable = ['name', 'key', 'type', 'options', 'unit', 'is_required', 'is_variant', 'position'];

    protected function casts(): array
    {
        return [
            'options'     => 'array',
            'is_required' => 'boolean',
            'is_variant'  => 'boolean',
            'position'    => 'integer',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function toApi(): array
    {
        return [
            'id'         => $this->id,
            'name'       => $this->name,
            'key'        => $this->key,
            'type'       => $this->type,
            'options'    => $this->options ?? [],
            'unit'       => $this->unit,
            'isRequired' => $this->is_required,
            'isVariant'  => $this->is_variant,
            'position'   => $this->position,
        ];
    }
}

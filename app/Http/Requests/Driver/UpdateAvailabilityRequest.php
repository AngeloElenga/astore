<?php

namespace App\Http\Requests\Driver;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAvailabilityRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // routes réservées aux livreurs validés (middlewares)
    }

    public function rules(): array
    {
        // Pour se mettre « disponible », le livreur doit envoyer sa position
        $online = fn () => $this->boolean('is_available');

        return [
            'is_available' => ['required', 'boolean'],
            'latitude'     => [Rule::requiredIf($online), 'nullable', 'numeric', 'between:-90,90'],
            'longitude'    => [Rule::requiredIf($online), 'nullable', 'numeric', 'between:-180,180'],
        ];
    }
}
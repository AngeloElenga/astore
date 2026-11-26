<?php

namespace App\Http\Requests;

use App\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;

class CancelOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // le droit d'annuler est vérifié par OrderWorkflow (Policy, sous verrou)
    }

    public function rules(): array
    {
        // Un vendeur doit toujours justifier un refus ou une annulation
        $presence = ($this->user()->isAdmin() || $this->user()->hasRole(UserRole::Vendeur))
            ? 'required'
            : 'nullable';

        return [
            'reason' => [$presence, 'string', 'max:300'],
        ];
    }
}

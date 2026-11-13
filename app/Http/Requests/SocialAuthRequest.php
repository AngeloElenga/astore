<?php

namespace App\Http\Requests;

use App\Enums\UserRole;
use App\Models\LegalDocument;
use App\Support\Phone;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SocialAuthRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->filled('phone')) {
            $this->merge(['phone' => Phone::normalize((string) $this->input('phone'))]);
        }
    }

    public function rules(): array
    {
        return [
            'provider'        => ['required', Rule::in(['google', 'apple'])],
            'id_token'        => ['required', 'string'],
            'name'            => ['nullable', 'string', 'max:255'],   // Apple ne l'envoie que la première fois
            'role'            => ['nullable', Rule::in(UserRole::registrableValues())],
            'phone'           => ['nullable', 'regex:/^243[0-9]{9}$/'],
            'accept_whatsapp' => ['nullable', 'boolean', 'accepted_if:role,vendeur,livreur'],
            'accept_terms' => ['nullable', 'boolean'],
        ];
    }
}

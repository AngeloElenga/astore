<?php

namespace App\Http\Requests\Auth;

use App\Enums\UserRole;
use App\Models\LegalDocument;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;


class RegisterRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true; // tout le monde peut s'inscrire
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name'            => ['required', 'string', 'max:255'],
            'email'           => ['required', 'email:rfc', 'max:255', 'unique:users,email'],
            'phone'           => ['required', 'string', 'regex:/^\+?[0-9\s\-]{7,20}$/'],
            'referral_code'   => ['nullable', 'string', 'max:12'],
            'accept_whatsapp' => ['nullable', 'boolean', 'accepted_if:role,vendeur,livreur'],
            'password'        => ['required', 'string', 'min:8', 'confirmed'],
            'role'            => ['nullable', Rule::in(UserRole::registrableValues())],
            'accept_terms' => LegalDocument::query()->exists() ? ['accepted'] : ['nullable', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'email.unique'       => 'Cette adresse email est déjà utilisée.',
            'password.confirmed' => 'La confirmation du mot de passe ne correspond pas.',
            'password.min'       => 'Le mot de passe doit contenir au moins 8 caractères.',
            'phone.regex'        => 'Le numéro de téléphone n\'est pas valide.',
            'phone.required'     => 'Le numéro de téléphone est obligatoire pour un vendeur ou un livreur.',
            'accept_whatsapp.required' => 'Vous devez accepter de recevoir des messages WhatsApp.',
            'role.in'            => 'Rôle non autorisé.',
        ];
    }
}

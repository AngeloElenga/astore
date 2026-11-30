<?php

namespace App\Http\Requests\Vendor;

use App\Support\Cities;
use App\Support\Communes;
use App\Support\Phone;
use Illuminate\Foundation\Http\FormRequest;

class UpdateVendorProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // la route est réservée aux vendeurs (middleware role:vendeur)
    }

    public function rules(): array
    {
        $city = $this->input('city');

        return [
            'business_name' => ['required', 'string', 'max:255'],
            'business_description' => ['nullable', 'string', 'max:1000'],
            'street' => ['required', 'string', 'max:255'],
            'district' => ['nullable', 'string', 'max:100'],
            'commune' => ['nullable', Communes::rule($city)],
            'delivery_communes' => ['nullable', 'array', 'max:24'],
            'delivery_communes.*' => [Communes::rule($city)],
            'city' => ['required', 'string', 'max:100', function (string $attribute, mixed $value, \Closure $fail) {
                // Plusieurs villes ouvertes : la boutique choisit l'une d'elles
                if (Cities::multi() && ! in_array(Cities::normalize((string) $value), Cities::enabled(), true)) {
                    $fail('AStore n’est pas encore ouvert dans cette ville. Villes ouvertes : '.implode(', ', Cities::enabled()).'.');
                }
            }],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            // Vitrine
            'slogan' => ['nullable', 'string', 'max:120'],
            'whatsapp' => ['nullable', 'regex:/^243[0-9]{9}$/'],
            'socials' => ['nullable', 'array'],
            'socials.facebook' => ['nullable', 'url', 'max:200'],
            'socials.instagram' => ['nullable', 'url', 'max:200'],
            'socials.tiktok' => ['nullable', 'url', 'max:200'],
            'opening_hours' => ['nullable', 'array'],
            'opening_hours.*' => ['nullable', 'array'],
            'opening_hours.*.open' => ['nullable', 'date_format:H:i'],
            'opening_hours.*.close' => ['nullable', 'date_format:H:i'],
            'is_temporarily_closed' => ['sometimes', 'boolean'],
            'closed_message' => ['nullable', 'string', 'max:200'],
            // Producteur : vend sa propre production (champ, élevage, pêche…)
            'is_producer' => ['sometimes', 'boolean'],
            'production_place' => ['nullable', 'string', 'max:120'],
            // Retrait en boutique et livraison par la boutique
            'offers_pickup' => ['sometimes', 'boolean'],
            'pickup_instructions' => ['sometimes', 'nullable', 'string', 'max:300'],
            'offers_own_delivery' => ['sometimes', 'boolean'],
            'own_delivery_fee' => ['sometimes', 'nullable', 'array:USD,CDF'],
            'own_delivery_fee.USD' => ['nullable', 'numeric', 'min:0', 'max:500'],
            'own_delivery_fee.CDF' => ['nullable', 'numeric', 'min:0', 'max:1500000'],
        ];
    }

    /** Numéro WhatsApp accepté en +243…, 08…, avec espaces. */
    protected function prepareForValidation(): void
    {
        if ($this->filled('whatsapp')) {
            $this->merge(['whatsapp' => Phone::normalize((string) $this->input('whatsapp'))]);
        }
    }

    public function messages(): array
    {
        return ['whatsapp.regex' => 'Numéro WhatsApp invalide (ex. : +243 81 234 5678).'];
    }
}

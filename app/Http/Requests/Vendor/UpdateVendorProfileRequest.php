<?php

namespace App\Http\Requests\Vendor;

use Illuminate\Foundation\Http\FormRequest;

class UpdateVendorProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // la route est réservée aux vendeurs (middleware role:vendeur)
    }

    public function rules(): array
    {
        return [
            'business_name'        => ['required', 'string', 'max:255'],
            'business_description' => ['nullable', 'string', 'max:1000'],
            'street'               => ['required', 'string', 'max:255'],
            'district'             => ['nullable', 'string', 'max:100'],
            'city'                 => ['required', 'string', 'max:100'],
            'latitude'             => ['required', 'numeric', 'between:-90,90'],
            'longitude'            => ['required', 'numeric', 'between:-180,180'],
            // Vitrine
            'slogan'                => ['nullable', 'string', 'max:120'],
            'whatsapp'              => ['nullable', 'regex:/^243[0-9]{9}$/'],
            'socials'               => ['nullable', 'array'],
            'socials.facebook'      => ['nullable', 'url', 'max:200'],
            'socials.instagram'     => ['nullable', 'url', 'max:200'],
            'socials.tiktok'        => ['nullable', 'url', 'max:200'],
            'opening_hours'         => ['nullable', 'array'],
            'opening_hours.*'       => ['nullable', 'array'],
            'opening_hours.*.open'  => ['nullable', 'date_format:H:i'],
            'opening_hours.*.close' => ['nullable', 'date_format:H:i'],
            'is_temporarily_closed' => ['sometimes', 'boolean'],
            'closed_message'        => ['nullable', 'string', 'max:200'],
        ];
    }

    /** Numéro WhatsApp accepté en +243…, 08…, avec espaces. */
    protected function prepareForValidation(): void
    {
        if ($this->filled('whatsapp')) {
            $this->merge(['whatsapp' => \App\Support\Phone::normalize((string) $this->input('whatsapp'))]);
        }
    }

    public function messages(): array
    {
        return ['whatsapp.regex' => 'Numéro WhatsApp invalide (ex. : +243 81 234 5678).'];
    }
}

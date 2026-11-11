<?php

namespace App\Http\Requests\Driver;

use App\Enums\VehicleType;
use App\Support\Phone;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateDriverProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // route réservée aux livreurs (middleware role:livreur)
    }

    public function rules(): array
    {
        return [
            // Véhicule & Plaque (plaque obligatoire uniquement si moto ou voiture)
            'vehicle_type'          => ['required', Rule::enum(VehicleType::class)],
            'license_plate'         => ['nullable', 'required_if:vehicle_type,moto,car', 'string', 'max:20'],

            // Identité du livreur
            'id_document_type'      => ['required', Rule::in(['carte_electeur', 'passeport', 'permis_conduire'])],
            'id_document_number'    => ['required', 'string', 'max:50'],
            // Correction : accepte une image jusqu'à 5 Mo (5120 Ko) au lieu de 50 Ko
            'id_document_photo'     => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],

            // Informations du Garant (Sécurité)
            'guarantor_name'        => ['required', 'string', 'max:100'],
            'guarantor_phone'       => [
                'required',
                'regex:/^243[0-9]{9}$/',
                // Empêche le livreur de mettre son propre numéro comme garant
                Rule::notIn([$this->user()?->phone]),
            ],

            // Paiement Mobile Money du livreur
            'mobile_money_provider' => ['required', Rule::in(['mpesa', 'orange', 'airtel', 'afrimoney'])],
            'mobile_money_number'   => ['required', 'regex:/^243[0-9]{9}$/'],
        ];
    }

    protected function prepareForValidation(): void
    {
        $data = [];

        if ($this->filled('guarantor_phone')) {
            $data['guarantor_phone'] = Phone::normalize((string) $this->input('guarantor_phone'));
        }

        if ($this->filled('mobile_money_number')) {
            $data['mobile_money_number'] = Phone::normalize((string) $this->input('mobile_money_number'));
        }

        if (! empty($data)) {
            $this->merge($data);
        }
    }

    public function messages(): array
    {
        return [
            'guarantor_phone.not_in'      => 'Le numéro du garant doit être différent de votre propre numéro.',
            'guarantor_phone.regex'       => 'Le numéro du garant doit être au format valide (ex: 24381XXXXXXX).',
            'mobile_money_number.regex'   => 'Le numéro Mobile Money doit être au format valide (ex: 24381XXXXXXX).',
            'id_document_photo.max'       => 'La photo de la pièce d\'identité ne doit pas dépasser 5 Mo.',
            'license_plate.required_if'   => 'La plaque d\'immatriculation est obligatoire pour une moto ou une voiture.',
        ];
    }
}

<?php

namespace App\Http\Requests\Driver;

use App\Enums\MobileOperator;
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
        $profile  = $this->user() ? \App\Models\DriverProfile::where('user_id', $this->user()->id)->first() : null;
        $locked   = (bool) $profile?->is_validated;                 // validé : l'identité ne change plus
        $hasPhoto = filled($profile?->id_document_photo);

        // Les champs d'identité sont interdits une fois le profil validé
        $identity = fn (array $rules) => $locked ? ['prohibited'] : $rules;

        return [
            'vehicle_type'  => ['required', Rule::enum(VehicleType::class)],
            'license_plate' => ['nullable', 'required_if:vehicle_type,moto,voiture,camionnette', 'string', 'max:20'],

            'id_document_type'   => $identity(['required', Rule::in(['carte_electeur', 'passeport', 'permis_conduire'])]),
            'id_document_number' => $identity(['required', 'string', 'max:50']),
            'id_document_photo'  => $identity([Rule::requiredIf(! $hasPhoto), 'nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120']),
            'guarantor_name'     => $identity(['required', 'string', 'max:100']),
            'guarantor_phone'    => $identity(['required', 'regex:/^243[0-9]{9}$/', Rule::notIn([$this->user()?->phone])]),

            // Mêmes opérateurs que pour les paiements et les retraits
            'mobile_money_provider' => ['required', Rule::enum(MobileOperator::class)],
            'mobile_money_number'   => ['required', 'regex:/^243[0-9]{9}$/'],
        ];
    }

    public function messages(): array
    {
        $locked = 'Votre profil est validé : pour modifier votre identité ou votre garant, contactez le support.';

        return [
            'id_document_type.prohibited'   => $locked,
            'id_document_number.prohibited' => $locked,
            'id_document_photo.prohibited'  => $locked,
            'guarantor_name.prohibited'     => $locked,
            'guarantor_phone.prohibited'    => $locked,
            'id_document_photo.required'    => "Ajoutez une photo lisible de votre pièce d'identité.",
            'guarantor_phone.not_in'        => 'Le numéro du garant doit être différent du vôtre.',
            'guarantor_phone.regex'         => 'Numéro du garant invalide (ex. : +243 81 234 5678).',
            'mobile_money_number.regex'     => 'Numéro mobile money invalide (ex. : +243 81 234 5678).',
            'id_document_photo.max'         => "La photo de la pièce d'identité ne doit pas dépasser 5 Mo.",
            'license_plate.required_if'     => "La plaque est obligatoire pour une moto ou une voiture.",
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
}

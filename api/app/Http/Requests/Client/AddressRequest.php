<?php

namespace App\Http\Requests\Client;

use App\Support\Communes;
use Illuminate\Foundation\Http\FormRequest;

class AddressRequest extends FormRequest
{
    public function authorize(): bool
    {
        $address = $this->route('address');

        // Création : pas d'adresse dans l'URL. Modification : la Policy décide.
        return $address ? $this->user()->can('update', $address) : true;
    }

    public function rules(): array
    {
        // À la création les champs sont obligatoires, à la modification ils sont facultatifs
        $presence = $this->isMethod('POST') ? 'required' : 'sometimes';

        return [
            'label' => [$presence, 'string', 'max:50'],
            'street' => [$presence, 'string', 'max:255'],
            'district' => ['nullable', 'string', 'max:100'],
            'commune' => ['nullable', Communes::rule($this->input('city') ?? $this->route('address')?->city)],
            'city' => [$presence, 'string', 'max:100'],
            'postal_code' => ['nullable', 'string', 'max:20'],
            'country' => ['sometimes', 'string', 'max:100'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90', 'required_with:longitude'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180', 'required_with:latitude'],
            'is_default' => ['sometimes', 'boolean'],
        ];
    }
}

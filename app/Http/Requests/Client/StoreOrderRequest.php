<?php

namespace App\Http\Requests\Client;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // la route est déjà réservée aux clients (middleware role:client)
    }

    public function rules(): array
    {
        return [
            'address_id' => [
                'required', 'integer',
                Rule::exists('addresses', 'id')->where('user_id', $this->user()->id),
            ],
            'items'                => ['required', 'array', 'min:1', 'max:50'],
            'items.*.product_id'   => ['required', 'integer', 'distinct'],
            'items.*.quantity'     => ['required', 'integer', 'min:1', 'max:100'],
            'notes'                => ['nullable', 'string', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'address_id.exists'          => 'Adresse de livraison invalide.',
            'items.*.product_id.distinct' => 'Un même produit ne peut apparaître qu\'une seule fois.',
        ];
    }
}
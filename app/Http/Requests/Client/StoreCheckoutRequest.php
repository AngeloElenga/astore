<?php

namespace App\Http\Requests\Client;

use App\Enums\Currency;
use App\Enums\MobileOperator;
use App\Enums\PaymentMethod;
use App\Support\Phone;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreCheckoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // route réservée aux clients
    }

    protected function prepareForValidation(): void
    {
        if ($this->filled('phone')) {
            $this->merge(['phone' => Phone::normalize((string) $this->input('phone'))]);
        }
    }

    public function rules(): array
    {
        $mobile = fn () => $this->input('payment_method') === PaymentMethod::MobileMoney->value;

        return [
            'address_id' => [
                'required', 'integer',
                Rule::exists('addresses', 'id')->where('user_id', $this->user()->id),
            ],
            'items'              => ['required', 'array', 'min:1', 'max:50'],
            'items.*.product_id' => ['required', 'integer', 'distinct'],
            'items.*.quantity'   => ['required', 'integer', 'min:1', 'max:100'],
            'notes'              => ['nullable', 'string', 'max:500'],

            'payment_method'   => ['required', Rule::enum(PaymentMethod::class)],
            'payment_currency' => ['required', Rule::enum(Currency::class)],
            'operator'         => [Rule::requiredIf($mobile), 'nullable', Rule::enum(MobileOperator::class)],
            'phone'            => [Rule::requiredIf($mobile), 'nullable', 'regex:/^243[0-9]{9}$/'],

            'promo_code' => ['nullable', 'string', 'max:20'],
        ];
    }

    public function messages(): array
    {
        return [
            'address_id.exists'           => 'Adresse de livraison invalide.',
            'items.*.product_id.distinct' => "Un même produit ne peut apparaître qu'une seule fois.",
            'phone.regex'                 => "Le numéro de téléphone n'est pas valide.",
        ];
    }
}
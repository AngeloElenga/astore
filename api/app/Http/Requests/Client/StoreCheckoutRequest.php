<?php

namespace App\Http\Requests\Client;

use App\Enums\Currency;
use App\Enums\MobileOperator;
use App\Enums\PaymentMethod;
use App\Payments\PaymentGateway;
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
            // Pas d'adresse pour un cadeau livré chez l'organisateur ou un retrait en boutique :
            // le panier vérifie qu'une adresse est donnée dès que quelque chose est livré
            'address_id' => [
                'nullable', 'integer',
                Rule::exists('addresses', 'id')->where('user_id', $this->user()->id),
            ],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.product_id' => ['required', 'integer'],
            'items.*.variant_id' => ['nullable', 'integer'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:1000'],   // commandes en gros
            'items.*.offer_id' => ['nullable', 'integer'],
            'items.*.group_buy' => ['nullable', 'string', 'max:12', 'regex:/^(new|[A-Za-z0-9]{6,12})$/'],
            'items.*.wishlist_item_id' => ['nullable', 'integer'],
            'grouped_delivery' => ['sometimes', 'boolean'],
            // Mode de remise par boutique : {"12": "pickup", "15": "vendor"} (par défaut : livreur AStore)
            'fulfillment' => ['sometimes', 'array', 'max:50'],
            'fulfillment.*' => [Rule::in(['driver', 'pickup', 'vendor'])],
            'notes' => ['nullable', 'string', 'max:500'],

            'payment_method' => ['required', Rule::enum(PaymentMethod::class)],
            'payment_currency' => ['required', Rule::enum(Currency::class)],
            'operator' => [Rule::requiredIf($mobile), 'nullable', Rule::enum(MobileOperator::class), Rule::in(app(PaymentGateway::class)->operators())],
            'phone' => [Rule::requiredIf($mobile), 'nullable', 'regex:/^243[0-9]{9}$/'],

            'promo_code' => ['nullable', 'string', 'max:20'],
        ];
    }

    public function messages(): array
    {
        return [
            'address_id.exists' => 'Adresse de livraison invalide.',
            'phone.regex' => "Le numéro de téléphone n'est pas valide.",
        ];
    }
}

<?php

namespace App\Http\Requests;

use App\Enums\Currency;
use App\Enums\MobileOperator;
use App\Payments\PaymentGateway;
use App\Support\Phone;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PayoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // routes réservées aux vendeurs et livreurs validés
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
            'currency' => ['required', Rule::enum(Currency::class)],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'operator' => ['required', Rule::enum(MobileOperator::class), Rule::in(app(PaymentGateway::class)->operators())],
            'phone' => ['required', 'regex:/^243[0-9]{9}$/'],
        ];
    }
}

<?php

namespace App\Http\Requests\Client;

use App\Enums\MobileOperator;
use App\Payments\PaymentGateway;
use App\Support\Phone;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StartPaymentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('pay', $this->route('checkout'));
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
            'operator' => ['required', Rule::enum(MobileOperator::class), Rule::in(app(PaymentGateway::class)->operators())],
            'phone' => ['required', 'regex:/^243[0-9]{9}$/'],
        ];
    }
}

<?php

namespace App\Http\Requests\Driver;

use Illuminate\Foundation\Http\FormRequest;

class ConfirmDeliveryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('delivery'));
    }

    public function rules(): array
    {
        return [
            'code' => ['required', 'digits:4'],
        ];
    }
}
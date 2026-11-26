<?php

namespace App\Http\Requests\Client;

class QuoteCheckoutRequest extends StoreCheckoutRequest
{
    public function rules(): array
    {
        $rules = parent::rules();
        unset($rules['operator'], $rules['phone']);

        return $rules;
    }
}

<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreRatingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('rate', $this->route('order'));
    }

    public function rules(): array
    {
        return [
            'ratings'                => ['required_without:products', 'array', 'max:2'],
            'ratings.*.target'       => ['required', Rule::in(['client', 'vendeur', 'livreur'])],
            'ratings.*.score'        => ['required', 'integer', 'between:1,5'],
            'ratings.*.comment'      => ['nullable', 'string', 'max:500'],
            'products'               => ['required_without:ratings', 'array', 'max:50'],
            'products.*.product_id'  => ['required', 'integer'],
            'products.*.score'       => ['required', 'integer', 'between:1,5'],
            'products.*.comment'     => ['nullable', 'string', 'max:1000'],
        ];
    }
}
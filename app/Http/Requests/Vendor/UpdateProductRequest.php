<?php

namespace App\Http\Requests\Vendor;

use App\Enums\Currency;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('product'));
    }

    public function rules(): array
    {
        return [
            'category_id' => ['sometimes', 'integer', 'exists:categories,id'],
            'name'        => ['sometimes', 'string', 'max:255'],
            'description' => ['sometimes', 'string', 'max:5000'],
            'price'       => ['sometimes', 'numeric', 'min:0.01', 'max:9999999999'],
            'currency'    => ['sometimes', Rule::enum(Currency::class)],
            'stock'       => ['sometimes', 'integer', 'min:0', 'max:1000000'],
            'is_active'   => ['sometimes', 'boolean'],
        ];
    }
}
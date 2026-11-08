<?php

namespace App\Http\Requests\Vendor;

use App\Enums\Currency;
use App\Models\Product;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', Product::class);
    }

    public function rules(): array
    {
        return [
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'name'        => ['required', 'string', 'max:255'],
            'description' => ['required', 'string', 'max:5000'],
            'price'       => ['required', 'numeric', 'min:0.01', 'max:9999999999'],
            'currency'    => ['required', Rule::enum(Currency::class)],
            'stock'       => ['required', 'integer', 'min:0', 'max:1000000'],
            'is_active'   => ['sometimes', 'boolean'],
        ];
    }
}
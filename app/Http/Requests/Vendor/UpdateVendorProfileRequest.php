<?php

namespace App\Http\Requests\Vendor;

use Illuminate\Foundation\Http\FormRequest;

class UpdateVendorProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // la route est réservée aux vendeurs (middleware role:vendeur)
    }

    public function rules(): array
    {
        return [
            'business_name'        => ['required', 'string', 'max:255'],
            'business_description' => ['nullable', 'string', 'max:1000'],
            'street'               => ['required', 'string', 'max:255'],
            'district'             => ['nullable', 'string', 'max:100'],
            'city'                 => ['required', 'string', 'max:100'],
            'latitude'             => ['required', 'numeric', 'between:-90,90'],
            'longitude'            => ['required', 'numeric', 'between:-180,180'],
        ];
    }
}
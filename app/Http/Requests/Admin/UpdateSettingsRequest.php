<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class UpdateSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->isAdmin();
    }

    public function rules(): array
    {
        return [
            'service_fee_percent'         => ['sometimes', 'numeric', 'min:0', 'max:50'],
            'delivery'                    => ['sometimes', 'array'],
            'delivery.base_fee.USD'       => ['sometimes', 'numeric', 'min:0'],
            'delivery.base_fee.CDF'       => ['sometimes', 'numeric', 'min:0'],
            'delivery.per_km_fee.USD'     => ['sometimes', 'numeric', 'min:0'],
            'delivery.per_km_fee.CDF'     => ['sometimes', 'numeric', 'min:0'],
            'delivery.road_factor'        => ['sometimes', 'numeric', 'min:1', 'max:3'],
            'delivery.max_distance_km'    => ['sometimes', 'numeric', 'min:1', 'max:200'],
            'delivery.driver_radius_km' => ['sometimes', 'numeric', 'min:1', 'max:100'],
        ];
    }
}
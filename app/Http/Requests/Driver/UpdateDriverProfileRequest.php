<?php

namespace App\Http\Requests\Driver;

use App\Enums\VehicleType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateDriverProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // route réservée aux livreurs (middleware role:livreur)
    }

    public function rules(): array
    {
        return [
            'vehicle_type'  => ['required', Rule::enum(VehicleType::class)],
            'license_plate' => ['nullable', 'string', 'max:20'],
        ];
    }
}
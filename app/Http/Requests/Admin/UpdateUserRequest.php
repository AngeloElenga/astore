<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class UpdateUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('user'));
    }

    public function rules(): array
    {
        return [
            'is_active'    => ['required_without:is_validated', 'boolean'],
            'is_validated' => ['required_without:is_active', 'boolean'],
        ];
    }
}
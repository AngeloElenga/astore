<?php

namespace App\Http\Requests;

use Carbon\CarbonInterface;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Carbon;

class StatsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // les routes sont protégées par rôle
    }

    public function rules(): array
    {
        return [
            'from' => ['nullable', 'date'],
            'to'   => ['nullable', 'date', 'after_or_equal:from'],
        ];
    }

    public function from(): ?CarbonInterface
    {
        return $this->filled('from') ? Carbon::parse($this->input('from'))->startOfDay() : null;
    }

    public function to(): ?CarbonInterface
    {
        return $this->filled('to') ? Carbon::parse($this->input('to'))->endOfDay() : null;
    }
}
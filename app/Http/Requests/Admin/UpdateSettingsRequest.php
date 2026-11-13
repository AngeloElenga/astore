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
            'fees'                      => ['sometimes', 'array'],
            'fees.client_percent'       => ['sometimes', 'numeric', 'min:0', 'max:20'],
            'fees.client_minimum.USD'   => ['sometimes', 'numeric', 'min:0'],
            'fees.client_minimum.CDF'   => ['sometimes', 'numeric', 'min:0'],
            'fees.vendor_percent'       => ['sometimes', 'numeric', 'min:0', 'max:50'],
            'fx'                        => ['sometimes', 'array'],
            'fx.margin_percent'         => ['sometimes', 'numeric', 'min:0', 'max:10'],
            'fx.max_age_hours'          => ['sometimes', 'integer', 'min:1', 'max:168'],
            'payment'                   => ['sometimes', 'array'],
            'payment.pending_minutes'   => ['sometimes', 'integer', 'min:5', 'max:60'],
            'cash'                      => ['sometimes', 'array'],
            'cash.enabled'              => ['sometimes', 'boolean'],
            'cash.max_per_order.USD'    => ['sometimes', 'numeric', 'min:0'],
            'cash.max_per_order.CDF'    => ['sometimes', 'numeric', 'min:0'],
            'cash.min_completed_orders' => ['sometimes', 'integer', 'min:0', 'max:100'],
            'payout'                      => ['sometimes', 'array'],
            'payout.minimum.USD'          => ['sometimes', 'numeric', 'min:0'],
            'payout.minimum.CDF'          => ['sometimes', 'numeric', 'min:0'],
            'cash.driver_max_holding.USD' => ['sometimes', 'numeric', 'min:0'],
            'cash.driver_max_holding.CDF' => ['sometimes', 'numeric', 'min:0'],
            'cash.warn_at_percent'     => ['sometimes', 'numeric', 'min:10', 'max:100'],
            'driver'                 => ['sometimes', 'array'],
            'driver.deposit_min.USD' => ['sometimes', 'numeric', 'min:0'],
            'driver.deposit_min.CDF' => ['sometimes', 'numeric', 'min:0'],
            'driver.trusted_after'   => ['sometimes', 'integer', 'min:0', 'max:1000'],
            'driver.high_value.USD'  => ['sometimes', 'numeric', 'min:0'],
            'driver.high_value.CDF'  => ['sometimes', 'numeric', 'min:0'],
            'reviews'                 => ['sometimes', 'array'],
            'reviews.window_days'     => ['sometimes', 'integer', 'min:1', 'max:60'],
            'reviews.alert_below'     => ['sometimes', 'numeric', 'min:1', 'max:5'],
            'reviews.alert_min_count' => ['sometimes', 'integer', 'min:1', 'max:1000'],
            'delivery.proof_photo_required' => ['sometimes', 'boolean'],
            'history'                       => ['sometimes', 'array'],
            'history.retention_days'        => ['sometimes', 'integer', 'min:7', 'max:730'],
            'history.proof_photo_days'      => ['sometimes', 'integer', 'min:7', 'max:365'],
        ];
    }
}
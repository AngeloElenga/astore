<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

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
            'routing'                      => ['sometimes', 'array'],
            'routing.driver'               => ['sometimes', Rule::in(['estimate', 'google'])],
            'routing.average_speed_kmh'    => ['sometimes', 'numeric', 'min:5', 'max:80'],
            'routing.recompute_minutes'    => ['sometimes', 'integer', 'min:1', 'max:60'],
            'routing.recompute_min_meters' => ['sometimes', 'integer', 'min:50', 'max:5000'],
            'routing.yellow_ratio'         => ['sometimes', 'numeric', 'min:1', 'max:3'],
            'routing.red_ratio'            => ['sometimes', 'numeric', 'gt:routing.yellow_ratio', 'max:5'],
            'routing.cache_minutes'        => ['sometimes', 'integer', 'min:0', 'max:60'],
            'otp'               => ['sometimes', 'array'],
            'otp.channel'       => ['sometimes', Rule::in(['whatsapp', 'sms'])],
            'otp.fallback'      => ['sometimes', 'boolean'],
            'otp.daily_sms_cap' => ['sometimes', 'integer', 'min:0', 'max:100000'],
            'fees.delivery_commision_percent' => ['sometimes', 'numeric', 'min:0', 'max:50'],
            'delivery'                        => ['sometimes', 'array'],
            'delivery.base_fee.USD'           => ['sometimes', 'numeric', 'min:0'],
            'delivery.base_fee.CDF'           => ['sometimes', 'numeric', 'min:0'],
            'delivery.per_km_fee.USD'         => ['sometimes', 'numeric', 'min:0'],
            'delivery.per_km_fee.CDF'         => ['sometimes', 'numeric', 'min:0'],
            'delivery.max_distance_km'        => ['sometimes', 'numeric', 'min:1', 'max:200'],
            'delivery.driver_radius_km'       => ['sometimes', 'numeric', 'min:1', 'max:100'],
            'payout.hold_hours'               => ['sometimes', 'integer', 'min:0', 'max:168'],
            'features'   => ['sometimes', 'array'],
            'features.*' => ['boolean'],
            'claims'             => ['sometimes', 'array'],
            'claims.window_days' => ['sometimes', 'integer', 'min:1', 'max:30'],
        ];
    }
}

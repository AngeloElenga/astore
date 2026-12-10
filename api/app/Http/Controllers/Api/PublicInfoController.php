<?php

namespace App\Http\Controllers\Api;

use App\Enums\DeliveryStatus;
use App\Enums\MobileOperator;
use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Enums\VehicleType;
use App\Http\Controllers\Controller;
use App\Models\Delivery;
use App\Models\DriverProfile;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Models\VendorProfile;
use App\Payments\PaymentGateway;
use App\Services\PlatformSettings;
use Illuminate\Support\Facades\Cache;

/**
 * Tout ce que les pages publiques affichent : coordonnées, règles réelles (frais, espèces, délais)
 * et chiffres réels (seulement quand l'admin les publie et qu'ils dépassent le seuil).
 */
class PublicInfoController extends Controller
{
    private const OPERATORS = [
        'mpesa' => 'M-Pesa (Vodacom)',
        'orange_money' => 'Orange Money',
        'airtel_money' => 'Airtel Money',
        'afrimoney' => 'Afrimoney (Africell)',
    ];

    private const VEHICLES = ['velo' => 'Vélo', 'moto' => 'Moto', 'voiture' => 'Voiture', 'camionnette' => 'Camionnette'];

    public function __invoke(PlatformSettings $settings)
    {
        return response()->json(Cache::remember('public_info', 300, fn () => $this->build($settings->all())));
    }

    private function build(array $s): array
    {
        $company = $s['company'];
        $digits = fn (?string $v) => $v ? preg_replace('/\D/', '', $v) : null;

        return [
            'company' => [
                'name' => $company['name'],
                'tagline' => $company['tagline'],
                'about' => $company['about'],
                'phone' => $digits($company['phone']),
                'whatsapp' => $digits($company['whatsapp']),
                'email' => $company['email'] ?: null,
                'address' => $company['address'],
                'hours' => $company['hours'],
                'location' => $company['latitude'] !== null && $company['longitude'] !== null
                    ? ['latitude' => (float) $company['latitude'], 'longitude' => (float) $company['longitude']]
                    : null,
                'socials' => array_filter([
                    'facebook' => $company['facebook'] ?: null,
                    'instagram' => $company['instagram'] ?: null,
                    'tiktok' => $company['tiktok'] ?: null,
                ]),
                'validationDelay' => $company['validation_delay'],
            ],

            'rules' => [
                'clientFeePercent' => (float) $s['fees']['client_percent'],
                'clientFeeMinimum' => $s['fees']['client_minimum'],
                'vendorCommission' => (float) $s['fees']['vendor_percent'],
                'driverSharePercent' => round(100 - (float) $s['fees']['delivery_commission_percent'], 2),
                'deliveryBaseFee' => $s['delivery']['base_fee'],
                'deliveryPerKm' => $s['delivery']['per_km_fee'],
                'maxDistanceKm' => (float) $s['delivery']['max_distance_km'],
                'proofPhoto' => (bool) $s['delivery']['proof_photo_required'],
                'cashEnabled' => (bool) $s['cash']['enabled'],
                'cashMaxPerOrder' => $s['cash']['max_per_order'],
                'cashMinOrders' => (int) $s['cash']['min_completed_orders'],
                'paymentMinutes' => (int) $s['payment']['pending_minutes'],
                'payoutMinimum' => $s['payout']['minimum'],
                'payoutHoldHours' => (int) $s['payout']['hold_hours'],
                'driverDeposit' => $s['driver']['deposit_min'],
                'driverTrustedAfter' => (int) $s['driver']['trusted_after'],
                'driverHighValue' => $s['driver']['high_value'],
                'driverCashCap' => $s['cash']['driver_max_holding'],
                'reviewDays' => (int) $s['reviews']['window_days'],
                'claimsEnabled' => (bool) ($s['features']['claims'] ?? false),
                'claimDays' => (int) $s['claims']['window_days'],
                'promoCodes' => (bool) ($s['features']['promo_codes'] ?? false),
                'contactForm' => (bool) ($s['features']['contact_form'] ?? true),
                'groupedDelivery' => (bool) ($s['features']['grouped_delivery'] ?? false),
                'groupDeliveryDiscount' => (float) ($s['delivery']['group_discount_percent'] ?? 0),
                'groupBuy' => (bool) ($s['features']['group_buy'] ?? false),
                'subscriptions' => (bool) ($s['features']['subscriptions'] ?? false),
                'groupBuyMaxQuantity' => (int) ($s['group_buy']['max_quantity'] ?? 5),
                'operators' => collect(MobileOperator::cases())->filter(fn ($o) => in_array($o->value, app(PaymentGateway::class)->operators(), true))->map(fn ($o) => ['value' => $o->value, 'label' => self::OPERATORS[$o->value] ?? $o->value])->values()->all(),
                'vehicles' => collect(VehicleType::cases())->map(fn ($v) => ['value' => $v->value, 'label' => self::VEHICLES[$v->value] ?? $v->value])->values()->all(),
            ],

            'stats' => ($s['features']['public_stats'] ?? false) ? $this->stats((int) $company['stats_min']) : null,
        ];
    }

    /** Chiffres réels ; un chiffre sous le seuil n'est pas publié (mieux vaut rien qu'un « 3 vendeurs »). */
    private function stats(int $min): array
    {
        $delivered = Order::where('status', OrderStatus::Livree->value);

        $avgMinutes = Delivery::where('status', DeliveryStatus::Confirmee->value)
            ->whereNotNull('started_at')->whereNotNull('completed_at')
            ->latest('completed_at')->limit(500)->get(['started_at', 'completed_at'])
            ->avg(fn ($d) => $d->started_at->diffInMinutes($d->completed_at));

        $districts = (clone $delivered)->whereNotNull('delivery_district')
            ->selectRaw('delivery_district, COUNT(*) as n')->groupBy('delivery_district')
            ->orderByDesc('n')->limit(24)->pluck('delivery_district')->filter()->values();

        $raw = [
            'vendors' => VendorProfile::where('is_validated', true)->count(),
            'products' => Product::purchasable()->count(),
            'drivers' => DriverProfile::where('is_validated', true)->count(),
            'clients' => User::where('role', UserRole::Client->value)->where('is_active', true)->count(),
            'deliveries' => (clone $delivered)->count(),
        ];

        return [
            ...array_map(fn ($n) => $n >= $min ? $n : null, $raw),
            'averageDeliveryMinutes' => $raw['deliveries'] >= $min && $avgMinutes ? (int) round($avgMinutes) : null,
            'districts' => $districts->count() >= 3 ? $districts : [],
        ];
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Formule d'abonnement d'une boutique : prix, commission, limites et fonctionnalités incluses. */
class SubscriptionPlan extends Model
{
    public const FREE = 'free';

    public const PERIODS = ['weekly' => 7, 'monthly' => 30, 'yearly' => 365];   // durée en jours

    /** Fonctionnalités qu'une formule peut inclure (libellés affichés). */
    public const FEATURES = [
        'promo_codes' => 'Codes promo de la boutique',
        'sales_charts' => 'Statistiques de ventes détaillées',
        'picking_slip' => 'Bon de préparation imprimable',
        'price_offers' => 'Négociation du prix avec les clients',
        'group_buy' => 'Achat groupé',
        'product_import' => 'Import / export Excel du catalogue',
        'ai_assistant' => 'Fiches produit rédigées par l’IA',
        'featured' => 'Boutique mise en avant',
    ];

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'commission_percent' => 'float',
            'prices' => 'array',
            'limits' => 'array',
            'trial_days' => 'integer',
            'position' => 'integer',
        ];
    }

    public function isFree(): bool
    {
        return $this->code === self::FREE;
    }

    public function allows(string $feature): bool
    {
        return (bool) ($this->limits[$feature] ?? false);
    }

    /** null : illimité */
    public function limit(string $key): ?int
    {
        $value = $this->limits[$key] ?? null;

        return $value === null ? null : (int) $value;
    }

    /** Prix d'une période dans une devise (null : non proposé). */
    public function price(string $period, string $currency): ?float
    {
        $value = $this->prices[$period][$currency] ?? null;

        return $value === null || (float) $value <= 0 ? null : (float) $value;
    }

    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'name' => $this->name,
            'tagline' => $this->tagline,
            'position' => $this->position,
            'isActive' => $this->is_active,
            'commissionPercent' => $this->commission_percent,
            'prices' => $this->prices ?? (object) [],
            'trialDays' => $this->trial_days,
            'maxProducts' => $this->limit('max_products'),
            'maxStaff' => $this->limit('max_staff'),
            'features' => collect(self::FEATURES)->map(fn ($label, $key) => ['key' => $key, 'label' => $label, 'included' => $this->allows($key)])->values()->all(),
        ];
    }
}

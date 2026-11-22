<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Employé d'une boutique. Il agit « au nom » du vendeur, dans les limites de son rôle.
 * Jamais d'accès à l'argent (portefeuille, retraits) ni à la gestion des employés.
 */
class VendorStaff extends Model
{
    protected $table = 'vendor_staff';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    /** Espaces de la boutique : orders (commandes), catalog (produits, promos), shop (boutique, stats, réclamations) */
    public const ROLES = [
        'manager'  => ['label' => 'Gérant', 'areas' => ['orders', 'catalog', 'shop'], 'description' => 'Tout sauf l’argent et les employés'],
        'preparer' => ['label' => 'Préparateur', 'areas' => ['orders'], 'description' => 'Accepter, préparer et remettre les commandes'],
        'catalog'  => ['label' => 'Catalogue', 'areas' => ['catalog'], 'description' => 'Produits, stock, photos, promotions'],
    ];

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'vendor_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    public function areas(): array
    {
        return self::ROLES[$this->role]['areas'] ?? [];
    }

    public function can(string $area): bool
    {
        return in_array($area, $this->areas(), true);
    }

    public static function enabled(): bool
    {
        return (bool) (app(\App\Services\PlatformSettings::class)->all()['features']['vendor_staff'] ?? false);
    }

    /** L'emploi actif de cette personne (si l'interrupteur est allumé et la boutique active). */
    public static function activeFor(User $user): ?self
    {
        if (! self::enabled()) {
            return null;
        }

        return self::active()->with('vendor.vendorProfile')->where('user_id', $user->id)
            ->whereHas('vendor', fn ($q) => $q->where('is_active', true))
            ->first();
    }

    public function toApi(): array
    {
        return [
            'id'          => $this->id,
            'role'        => $this->role,
            'roleLabel'   => self::ROLES[$this->role]['label'] ?? $this->role,
            'areas'       => $this->areas(),
            'isActive'    => $this->is_active,
            'user'        => $this->relationLoaded('user') && $this->user ? [
                'id' => $this->user->id, 'name' => $this->user->name, 'phone' => $this->user->phone, 'email' => $this->user->email,
            ] : null,
            'createdAt'   => $this->created_at?->toIso8601String(),
        ];
    }
}

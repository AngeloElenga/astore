<?php

namespace App\Models;

use App\Enums\UserRole;
use App\Services\PlatformSettings;
use App\Support\Translate;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Collection;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * Champs remplissables en masse.
     * 'role' et 'is_active' sont VOLONTAIREMENT absents.
     */
    protected $fillable = [
        'name',
        'email',
        'phone',
        'avatar',
        'password',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'two_factor_secret',
        'two_factor_recovery_codes',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => UserRole::class,
            'is_active' => 'boolean',
            'whatsapp_opt_in_at' => 'datetime',
            'phone_verified_at' => 'datetime',
            'rating_alert_at' => 'datetime',
            'anonymized' => 'datetime',
            'push_enabled' => 'boolean',
            'two_factor_secret' => 'encrypted',
            'two_factor_recovery_codes' => 'encrypted:array',
            'two_factor_confirmed_at' => 'datetime',
            'is_super_admin' => 'boolean',
            'admin_permissions' => 'array',
            'admin_refund_limit' => 'decimal:2',
            'passwordless' => 'boolean',
        ];
    }

    /** Langue des messages envoyés à ce compte : celle choisie sur le site au moment de l'inscription. */
    protected static function booted(): void
    {
        static::creating(function (User $user) {
            if (blank($user->locale)) {
                $user->locale = Translate::current();
            }
        });
    }

    /** fr, ln, sw (et en, pt, es quand elles sont ouvertes) */
    public function messageLocale(): string
    {
        return Translate::normalize($this->locale);
    }

    public function hasRole(UserRole ...$roles): bool
    {
        return in_array($this->role, $roles, true);
    }

    public function isAdmin(): bool
    {
        return $this->role === UserRole::Admin;
    }

    /** Rôles de l'équipe admin activés ? Sinon, tout admin a tous les droits (comme au début). */
    public static function adminRolesEnabled(): bool
    {
        return (bool) (app(PlatformSettings::class)->all()['features']['admin_roles'] ?? false);
    }

    public function isSuperAdmin(): bool
    {
        return $this->isAdmin() && ($this->is_super_admin || ! self::adminRolesEnabled());
    }

    /** L'admin a-t-il cette permission ? (« team.manage » : Super Admin seulement) */
    public function adminCan(string $permission): bool
    {
        if (! $this->isAdmin()) {
            return false;
        }
        if ($this->is_super_admin || ! self::adminRolesEnabled()) {
            return true;
        }
        if ($permission === 'team.manage') {
            return false;
        }

        return in_array($permission, $this->admin_permissions ?? [], true);
    }

    /** Admins actifs qui ont cette permission : chacun ne reçoit que les alertes de son rôle. */
    /** A-t-il un mot de passe qu'il connaît ? (pas pour un compte Google/Apple ni un compte express) */
    public function hasOwnPassword(): bool
    {
        return ! $this->passwordless && ! SocialAccount::where('user_id', $this->id)->exists();
    }

    public static function adminsWho(string $permission): Collection
    {
        return self::where('role', UserRole::Admin->value)->where('is_active', true)->get()
            ->filter(fn (self $u) => $u->adminCan($permission))
            ->values();
    }

    /** Liste complète des droits effectifs (pour l'interface). */
    public function effectiveAdminPermissions(): array
    {
        if (! $this->isAdmin()) {
            return [];
        }

        $all = [...array_keys(config('admin_permissions.permissions')), 'team.manage'];

        return array_values(array_filter($all, fn ($p) => $this->adminCan($p)));
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class, 'vendor_id');
    }

    public function addresses(): HasMany
    {
        return $this->hasMany(Address::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'client_id');
    }

    public function vendorProfile(): HasOne
    {
        return $this->hasOne(VendorProfile::class);
    }

    public function vendorOrders(): HasMany
    {
        return $this->hasMany(Order::class, 'vendor_id');
    }

    public function driverProfile(): HasOne
    {
        return $this->hasOne(DriverProfile::class);
    }

    public function driverDeliveries(): HasMany
    {
        return $this->hasMany(Delivery::class, 'driver_id');
    }

    public function preferredCategories(): BelongsToMany
    {
        return $this->belongsToMany(Category::class, 'user_category_preferences');
    }

    public function favorites(): BelongsToMany
    {
        return $this->belongsToMany(Product::class, 'favorites')->withPivot('created_at');
    }

    /** Boutiques suivies par ce client. */
    public function favoriteVendors(): BelongsToMany
    {
        return $this->belongsToMany(self::class, 'favorite_vendors', 'user_id', 'vendor_id')
            ->withPivot('created_at');
    }

    /** Clients qui ont mis cette boutique en favori. */
    public function followers(): BelongsToMany
    {
        return $this->belongsToMany(self::class, 'favorite_vendors', 'vendor_id', 'user_id')
            ->withPivot('created_at');
    }
}

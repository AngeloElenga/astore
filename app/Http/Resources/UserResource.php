<?php

namespace App\Http\Resources;

use App\Enums\UserRole;
use App\Models\VendorStaff;
use App\Services\LegalService;
use App\Support\Translate;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class UserResource extends JsonResource
{
    /* Sans Resource,
    Laravel renverrait la ligne de la base telle quelle
    (is_active, created_at...). Ton frontend attend isActive,
    createdAt. La Resource décide exactement ce qui sort, avec
    les bons noms, et empêche de divulguer un champ par accident.
    */

    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'locale' => Translate::normalize($this->locale),
            'role' => $this->role->value,
            'avatar' => $this->avatar,
            'isActive' => (bool) $this->is_active,
            'createdAt' => $this->created_at?->toIso8601String(),
            'vendorProfile' => $this->whenLoaded('vendorProfile', fn () => $this->vendorProfile ? new VendorProfileResource($this->vendorProfile) : null),
            'driverProfile' => $this->whenLoaded('driverProfile', fn () => $this->driverProfile ? new DriverProfileResource($this->driverProfile) : null),
            'whatsappOptIn' => $this->whatsapp_opt_in_at !== null,
            'phoneVerified' => $this->phone_verified_at !== null,
            'hasPassword' => ! $this->passwordless,   // compte express : mot de passe à créer
            'displayCurrency' => $this->display_currency,
            // Équipe admin : ce que cette personne peut faire (l'interface masque le reste)
            'isSuperAdmin' => $this->when($this->isAdmin(), fn () => $this->isSuperAdmin()),
            'adminTitle' => $this->when($this->isAdmin(), fn () => $this->admin_title ?? ($this->is_super_admin ? 'Super Admin' : null)),
            'adminPermissions' => $this->when($this->isAdmin(), fn () => $this->effectiveAdminPermissions()),
            // Employé d'une boutique : laquelle, et ce qu'il peut y faire
            'staffOf' => $this->when($this->role === UserRole::Client, function () {
                $staff = VendorStaff::activeFor($this->resource);

                return $staff ? [
                    'vendorId' => $staff->vendor_id,
                    'businessName' => $staff->vendor?->vendorProfile?->business_name ?? $staff->vendor?->name,
                    'role' => $staff->role,
                    'roleLabel' => VendorStaff::ROLES[$staff->role]['label'] ?? $staff->role,
                    'areas' => $staff->areas(),
                ] : null;
            }),
            'emailVerified' => $this->email_verified_at !== null,
            'legalPending' => $this->when(
                ! $request->user() || $request->user()->id === $this->id,   // inscription, connexion, ou sa propre fiche
                fn () => app(LegalService::class)->pending($this->resource)
            ),
            'avatar' => $this->avatar ? Storage::disk('public')->url($this->avatar) : null,
            'isValidated' => (bool) ($this->vendorProfile?->is_validated ?? $this->driverProfile?->is_validated ?? false),
            'twoFactorEnabled' => $this->two_factor_confirmed_at !== null,
        ];
    }
}

<?php

namespace App\Http\Resources;

use App\Services\LegalService;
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
            'id'        => $this->id,
            'name'      => $this->name,
            'email'     => $this->email,
            'phone'     => $this->phone,
            'role'      => $this->role->value,
            'avatar'    => $this->avatar,
            'isActive'  => (bool)$this->is_active,
            'createdAt' => $this->created_at?->toIso8601String(),
            'vendorProfile' => $this->whenLoaded('vendorProfile', fn () => $this->vendorProfile ? new VendorProfileResource($this->vendorProfile) : null),
            'driverProfile' => $this->whenLoaded('driverProfile', fn () => $this->driverProfile ? new DriverProfileResource($this->driverProfile) : null),
            'whatsappOptIn' => $this->whatsapp_opt_in_at !== null,
            'phoneVerified' => $this->phone_verified_at !== null,
            'emailVerified' => $this->email_verified_at !== null,
            'legalPending' => $this->when(
                ! $request->user() || $request->user()->id === $this->id,   // inscription, connexion, ou sa propre fiche
                fn () => app(LegalService::class)->pending($this->resource)
            ),
            'avatar' => $this->avatar ? Storage::disk('public')->url($this->avatar) : null,
            'isValidated'   => (bool) ($this->vendorProfile?->is_validated ?? $this->driverProfile?->is_validated ?? false),
            'twoFactorEnabled' => $this->two_factor_confirmed_at !== null,
        ];
    }
}
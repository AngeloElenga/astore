<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class DriverProfileResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'vehicleType' => $this->vehicle_type?->value,
            'licensePlate' => $this->license_plate,
            'zones' => $this->zones ?? [],
            'schedule' => (object) ($this->schedule ?? []),
            'onShift' => $this->resource->onShift(),
            'isValidated' => (bool) $this->is_validated,
            'isAvailable' => (bool) $this->is_available,
            'currentLocation' => ($this->current_latitude !== null && $this->current_longitude !== null)
                ? [
                    'latitude' => (float) $this->current_latitude,
                    'longitude' => (float) $this->current_longitude,
                ]
                : null,

            // Informations de vérification (KYC) et paiement
            'idDocumentType' => $this->id_document_type,
            'idDocumentNumber' => $this->id_document_number,
            'hasIdDocumentPhoto' => filled($this->id_document_photo),
            // Adresse de consultation réservée à l'admin (le fichier n'est jamais public)
            'idDocumentPhotoUrl' => $this->when(
                $request->user()?->isAdmin() && filled($this->id_document_photo),
                fn () => "/admin/users/{$this->user_id}/id-document",
            ),
            'guarantorName' => $this->guarantor_name,
            'guarantorPhone' => $this->guarantor_phone,
            'mobileMoneyProvider' => $this->mobile_money_provider,
            'mobileMoneyNumber' => $this->mobile_money_number,
        ];
    }
}

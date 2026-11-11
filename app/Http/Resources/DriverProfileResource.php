<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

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
            'vehicleType'         => $this->vehicle_type?->value,
            'licensePlate'        => $this->license_plate,
            'isValidated'         => (bool) $this->is_validated,
            'isAvailable'         => (bool) $this->is_available,
            'currentLocation'     => ($this->current_latitude !== null && $this->current_longitude !== null)
                ? [
                    'latitude'  => (float) $this->current_latitude,
                    'longitude' => (float) $this->current_longitude,
                ]
                : null,

            // Informations de vérification (KYC) et paiement
            'idDocumentType'      => $this->id_document_type,
            'idDocumentNumber'    => $this->id_document_number,
            'idDocumentPhotoUrl'  => $this->id_document_photo
                ? Storage::url($this->id_document_photo)
                : null,
            'guarantorName'       => $this->guarantor_name,
            'guarantorPhone'      => $this->guarantor_phone,
            'mobileMoneyProvider' => $this->mobile_money_provider,
            'mobileMoneyNumber'   => $this->mobile_money_number,
        ];
    }
}

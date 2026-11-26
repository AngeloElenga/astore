<?php

namespace App\Http\Controllers\Api\Vendor;

use App\Http\Controllers\Controller;
use App\Services\VendorVerificationService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Page « Vérification » de la boutique (propriétaire seulement : ce sont ses documents personnels). */
class VerificationController extends Controller
{
    public function __construct(private VendorVerificationService $kyb) {}

    public function show(Request $request)
    {
        $vendor = $request->user();
        $profile = $vendor->vendorProfile;
        abort_unless($profile, 422, "Renseignez d'abord votre boutique.");

        return response()->json($this->kyb->forVendor($profile, $vendor));
    }

    public function submit(Request $request)
    {
        $file = ['nullable', 'file', 'mimetypes:'.implode(',', VendorVerificationService::MIMES), 'max:'.VendorVerificationService::MAX_KB];
        $data = $request->validate([
            'legal_name' => ['required', 'string', 'min:2', 'max:150'],
            'rccm_number' => ['required', 'string', 'min:5', 'max:60', 'regex:/^[A-Za-z0-9\/\-\. ]+$/'],
            'tax_id' => ['required', 'string', 'min:5', 'max:60', 'regex:/^[A-Za-z0-9\/\-\. ]+$/'],
            'id_type' => ['required', Rule::in(array_keys(VendorVerificationService::ID_TYPES))],
            'id_number' => ['required', 'string', 'min:4', 'max:50'],
            'id_expires_at' => ['nullable', 'date', 'after:today'],
        ] + collect(VendorVerificationService::DOCUMENTS)->keys()->mapWithKeys(fn ($k) => [$k => $file])->all(), [
            '*.mimetypes' => 'Format refusé : envoyez un PDF, PNG ou JPEG.',
            '*.max' => 'Fichier trop lourd : 5 Mo au maximum.',
            'rccm_number.regex' => 'Le numéro RCCM ne doit contenir que des lettres, chiffres, tirets, points ou barres obliques.',
            'tax_id.regex' => 'Le numéro d’identification ne doit contenir que des lettres, chiffres, tirets, points ou barres obliques.',
        ]);

        $files = collect(VendorVerificationService::DOCUMENTS)->keys()
            ->filter(fn ($k) => $request->hasFile($k))->mapWithKeys(fn ($k) => [$k => $request->file($k)])->all();

        $vendor = $request->user();
        $profile = $this->kyb->submit($vendor, $data, $files);

        return response()->json($this->kyb->forVendor($profile, $vendor));
    }

    public function confirmLocation(Request $request)
    {
        $data = $request->validate([
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'accuracy' => ['nullable', 'numeric', 'min:0'],
        ]);
        $vendor = $request->user();
        $profile = $this->kyb->confirmLocationByGps($vendor, (float) $data['latitude'], (float) $data['longitude'],
            isset($data['accuracy']) ? (float) $data['accuracy'] : null);

        return response()->json($this->kyb->forVendor($profile, $vendor));
    }
}

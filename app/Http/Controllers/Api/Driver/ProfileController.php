<?php

namespace App\Http\Controllers\Api\Driver;

use App\Http\Controllers\Controller;
use App\Http\Requests\Driver\UpdateDriverProfileRequest;
use App\Http\Resources\DriverProfileResource;
use App\Services\ImageService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ProfileController extends Controller
{
    public function show(Request $request)
    {
        $profile = $request->user()->driverProfile;

        abort_unless($profile, 404, 'Profil livreur non renseigné.');

        return new DriverProfileResource($profile);
    }

    public function update(UpdateDriverProfileRequest $request, ImageService $images)
    {
        $user = $request->user();
        $data = $request->safe()->except('id_document_photo');
        $old  = null;

        // La pièce d'identité est enregistrée en privé (jamais accessible par une adresse publique)
        if ($request->hasFile('id_document_photo')) {
            $old = $user->driverProfile?->id_document_photo_path;
            $data['id_document_photo_path'] = $images->storePrivate($request->file('id_document_photo'), "id-documents/{$user->id}");
        }

        $profile = $user->driverProfile()->updateOrCreate([], $data);

        if ($old) {
            Storage::disk('local')->delete($old);
        }

        return new DriverProfileResource($profile);
    }
}
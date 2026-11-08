<?php

namespace App\Http\Controllers\Api\Vendor;

use App\Http\Controllers\Controller;
use App\Http\Requests\Vendor\UpdateVendorProfileRequest;
use App\Http\Resources\VendorProfileResource;
use Illuminate\Http\Request;

class ProfileController extends Controller
{
    public function show(Request $request)
    {
        $profile = $request->user()->vendorProfile;

        abort_unless($profile, 404, 'Profil boutique non renseigné.');

        return new VendorProfileResource($profile);
    }

    public function update(UpdateVendorProfileRequest $request)
    {
        $profile = $request->user()->vendorProfile()->updateOrCreate([], $request->validated());

        return new VendorProfileResource($profile);
    }
}
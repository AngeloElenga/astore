<?php

namespace App\Http\Controllers\Api\Driver;

use App\Http\Controllers\Controller;
use App\Http\Requests\Driver\UpdateDriverProfileRequest;
use App\Http\Resources\DriverProfileResource;
use Illuminate\Http\Request;

class ProfileController extends Controller
{
    public function show(Request $request)
    {
        $profile = $request->user()->driverProfile;

        abort_unless($profile, 404, 'Profil livreur non renseigné.');

        return new DriverProfileResource($profile);
    }

    public function update(UpdateDriverProfileRequest $request)
    {
        $profile = $request->user()->driverProfile()->updateOrCreate([], $request->validated());

        return new DriverProfileResource($profile);
    }
}
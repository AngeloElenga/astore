<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateSettingsRequest;
use App\Services\PlatformSettings;

class SettingsController extends Controller
{
    public function show(PlatformSettings $settings)
    {
        return response()->json($settings->all());
    }

    public function update(UpdateSettingsRequest $request, PlatformSettings $settings)
    {
        return response()->json($settings->update($request->validated()));
    }
}
<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateSettingsRequest;
use App\Services\PlatformSettings;
use App\Support\Audit;

class SettingsController extends Controller
{
    public function show(PlatformSettings $settings)
    {
        return response()->json($settings->all());
    }

    public function update(UpdateSettingsRequest $request, PlatformSettings $settings)
    {
        $before = $settings->all();
        $after = $settings->update($request->validated());

        // Journal d'audit : seulement ce qui a vraiment changé
        // app('request') : la requête vue par le journal (un FormRequest en est une copie)
        app('request')->attributes->set('audit_changes', Audit::diff(
            array_intersect_key($before, $request->validated()),
            array_intersect_key($after, $request->validated()),
        ));

        return response()->json($after);
    }
}

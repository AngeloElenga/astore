<?php

namespace App\Http\Controllers\Api\Vendor;

use App\Http\Controllers\Controller;
use App\Http\Requests\Vendor\UpdateVendorProfileRequest;
use App\Http\Resources\VendorProfileResource;
use App\Services\ImageService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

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

    public const MAX_BANNERS = 5;

    public function uploadLogo(Request $request, ImageService $images)
    {
        $request->validate(['logo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:8192']]);
        $profile = $this->profile($request);

        $old = $profile->logo_path;
        $profile->forceFill(['logo_path' => $images->storeLogo($request->file('logo'), $request->user()->id)])->save();
        if ($old) {
            Storage::disk('public')->delete($old);
        }

        return new VendorProfileResource($profile);
    }

    public function uploadBanners(Request $request, ImageService $images)
    {
        $profile = $this->profile($request);
        $room    = self::MAX_BANNERS - count($profile->banners ?? []);

        $request->validate([
            'banners'   => ['required', 'array', 'min:1', 'max:' . max(1, $room)],
            'banners.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:8192'],
        ], ['banners.max' => 'Maximum ' . self::MAX_BANNERS . ' images en tout.']);

        abort_if($room <= 0, 422, 'Maximum ' . self::MAX_BANNERS . ' images : supprimez-en une d’abord.');

        $paths = collect($request->file('banners'))->map(fn ($f) => $images->storeBanner($f, $request->user()->id))->all();
        $profile->forceFill(['banners' => array_values([...($profile->banners ?? []), ...$paths])])->save();

        return new VendorProfileResource($profile);
    }

    public function deleteBanner(Request $request, int $index)
    {
        $profile = $this->profile($request);
        $banners = $profile->banners ?? [];
        abort_unless(isset($banners[$index]), 404);

        Storage::disk('public')->delete($banners[$index]);
        unset($banners[$index]);
        $profile->forceFill(['banners' => array_values($banners)])->save();

        return new VendorProfileResource($profile);
    }

    private function profile(Request $request)
    {
        $profile = $request->user()->vendorProfile;
        abort_unless($profile, 422, 'Enregistrez d’abord le nom et l’adresse de la boutique.');

        return $profile;
    }
}

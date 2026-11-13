<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Services\HomeFeed;
use Illuminate\Http\Request;

class HomeController extends Controller
{
    public function index(Request $request, HomeFeed $feed)
    {
        $data = $request->validate([
            'lat' => ['nullable', 'required_with:lng', 'numeric', 'between:-90,90'],
            'lng' => ['nullable', 'required_with:lat', 'numeric', 'between:-180,180'],
        ]);

        $user = auth('sanctum')->user();

        return response()->json([
            'forYou'           => $user ? ProductResource::collection($feed->forYou($user)) : [],
            'nearYou'          => isset($data['lat'])
                ? ProductResource::collection($feed->nearby((float) $data['lat'], (float) $data['lng']))
                : [],
            'popular'          => ProductResource::collection($feed->popular()),
            'recentlyViewed'   => $user ? ProductResource::collection($feed->recentlyViewed($user)) : [],
            'needsPreferences' => $user ? ! $user->preferredCategories()->exists() : false,
        ]);
    }
}
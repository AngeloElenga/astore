<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\TeamAlert;
use App\Services\PlatformSettings;
use App\Services\TeamAlertService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class TeamAlertController extends Controller
{
    public function __construct(private TeamAlertService $alerts) {}

    public function store(Request $request)
    {
        $data = $request->validate([
            'kind' => ['required', Rule::in(array_keys(TeamAlert::KINDS))],
            'message' => ['nullable', 'string', 'max:500'],
            'order_id' => ['nullable', 'integer'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
        ]);

        $alert = $this->alerts->raise($request->user(), $data['kind'], $data['message'] ?? null, $data['order_id'] ?? null,
            isset($data['latitude']) ? (float) $data['latitude'] : null, isset($data['longitude']) ? (float) $data['longitude'] : null);

        return response()->json(['alert' => $this->alerts->toApi($alert->fresh(['user', 'order', 'handler'])), 'phone' => app(PlatformSettings::class)->all()['company']['phone'] ?? null], 201);
    }

    /** Position mise à jour pendant un SOS (toutes les 30 s environ) */
    public function position(Request $request, TeamAlert $alert)
    {
        abort_unless((int) $alert->user_id === (int) $request->user()->id && $alert->status !== 'resolved', 404);
        $data = $request->validate(['latitude' => ['required', 'numeric', 'between:-90,90'], 'longitude' => ['required', 'numeric', 'between:-180,180']]);
        $this->alerts->updatePosition($alert, (float) $data['latitude'], (float) $data['longitude']);

        return response()->noContent();
    }

    public function mine(Request $request)
    {
        return response()->json(['data' => TeamAlert::with(['order', 'handler'])->where('user_id', $request->user()->id)
            ->latest('id')->limit(10)->get()->map(fn ($a) => $this->alerts->toApi($a))->values()]);
    }

    // ---------------------------------------------------------------- admin

    public function index(Request $request)
    {
        $status = $request->query('status', 'active');

        return response()->json([
            'open' => TeamAlert::where('status', 'open')->count(),
            'data' => TeamAlert::with(['user', 'order', 'handler'])
                ->when($status === 'active', fn ($q) => $q->where('status', '!=', 'resolved'))
                ->when($status === 'resolved', fn ($q) => $q->where('status', 'resolved'))
                ->orderByRaw("CASE WHEN status = 'open' THEN 0 WHEN status = 'acknowledged' THEN 1 ELSE 2 END")
                ->latest('id')->limit(100)->get()->map(fn ($a) => $this->alerts->toApi($a))->values(),
        ]);
    }

    public function acknowledge(Request $request, TeamAlert $alert)
    {
        return response()->json($this->alerts->toApi($this->alerts->acknowledge($alert, $request->user())->fresh(['user', 'order', 'handler'])));
    }

    public function resolve(Request $request, TeamAlert $alert)
    {
        $data = $request->validate(['note' => ['nullable', 'string', 'max:500']]);

        return response()->json($this->alerts->toApi($this->alerts->resolve($alert, $request->user(), $data['note'] ?? null)->fresh(['user', 'order', 'handler'])));
    }
}

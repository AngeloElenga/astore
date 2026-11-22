<?php

namespace App\Http\Controllers\Api;

use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Resources\ClaimResource;
use App\Models\Claim;
use App\Models\Order;
use App\Models\User;
use App\Services\ImageService;
use App\Services\Notifier;
use App\Services\PlatformSettings;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class ClaimController extends Controller
{
    private const RELATIONS = ['order:id,order_number', 'client:id,name', 'vendor:id,name', 'vendor.vendorProfile:id,user_id,business_name'];

    public function __construct(private Notifier $notifier) {}

    // ─── Client ───────────────────────────────────────────────

    public function show(Request $request, Order $order)
    {
        abort_unless((int) $order->client_id === (int) $request->user()->id, 404);

        $claim = $order->claim()->with(self::RELATIONS)->first();

        // Pas de réclamation : réponse vide explicite
        return $claim ? new ClaimResource($claim) : response()->json(['claim' => null]);
    }

    public function store(Request $request, Order $order, ImageService $images, PlatformSettings $settings)
    {
        $client = $request->user();

        abort_unless((int) $order->client_id === (int) $client->id, 404);
        abort_unless($order->status === OrderStatus::Livree, 422, 'On ne peut signaler un problème que sur une commande livrée.');
        abort_if($order->claim()->exists(), 409, 'Un problème a déjà été signalé pour cette commande.');

        $deliveredAt = $order->delivery?->completed_at ?? $order->updated_at;
        $window      = (int) ($settings->all()['claims']['window_days'] ?? 3);

        abort_if($deliveredAt->lt(now()->subDays($window)), 422, "Le délai de {$window} jours pour signaler un problème est dépassé. Contactez le support.");

        $data = $request->validate([
            'reason'      => ['required', Rule::in(Claim::REASONS)],
            'description' => ['required', 'string', 'min:10', 'max:2000'],
            'photos'      => ['nullable', 'array', 'max:3'],
            'photos.*'    => ['image', 'mimes:jpg,jpeg,png,webp', 'max:8192'],
        ]);

        $paths = collect($request->file('photos', []))
            ->map(fn ($file) => $images->storePrivate($file, "claims/{$order->id}"))
            ->all();

        $claim = Claim::create([
            'order_id'    => $order->id,
            'client_id'   => $client->id,
            'vendor_id'   => $order->vendor_id,
            'reason'      => $data['reason'],
            'description' => $data['description'],
            'photos'      => $paths,
            'status'      => Claim::OPEN,
        ]);

        $title = "Problème signalé : {$order->order_number}";

        $this->notifier->notify($order->vendor, 'claim.opened', $title, 'Un client signale un problème. Donnez votre version.', ['claimId' => $claim->id, 'orderId' => $order->id]);

        foreach (User::adminsWho('claims.manage') as $admin) {
            $this->notifier->notify($admin, 'claim.opened', $title, 'Nouvelle réclamation à traiter.', ['claimId' => $claim->id, 'orderId' => $order->id]);
        }

        return (new ClaimResource($claim->load(self::RELATIONS)))->response()->setStatusCode(201);
    }

    /** Photo d'une réclamation : client, boutique concernée ou admin uniquement. */
    public function photo(Request $request, Claim $claim, int $index)
    {
        $user    = $request->user();
        $allowed = $user->isAdmin() || in_array((int) $user->id, [(int) $claim->client_id, (int) $claim->vendor_id], true);

        abort_unless($allowed, 403);

        $path = $claim->photos[$index] ?? null;
        abort_unless($path && Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path, null, ['Cache-Control' => 'private, no-store']);
    }

    // ─── Boutique ─────────────────────────────────────────────

    public function vendorIndex(Request $request)
    {
        $claims = Claim::where('vendor_id', $request->user()->id)->with(self::RELATIONS)->latest()->paginate(15);

        return ClaimResource::collection($claims);
    }

    public function vendorRespond(Request $request, Claim $claim)
    {
        abort_unless((int) $claim->vendor_id === (int) $request->user()->id, 404);
        abort_unless($claim->status === Claim::OPEN, 409, 'Cette réclamation est déjà traitée.');
        abort_if($claim->vendor_response !== null, 409, 'Vous avez déjà donné votre version.');

        $data = $request->validate(['response' => ['required', 'string', 'min:5', 'max:2000']]);

        $claim->update(['vendor_response' => $data['response'], 'vendor_responded_at' => now()]);

        $this->notifier->claimVendorResponded($claim);

        return new ClaimResource($claim->load(self::RELATIONS));
    }

    // ─── Admin ────────────────────────────────────────────────

    public function adminIndex(Request $request)
    {
        $claims = Claim::query()
            ->with(self::RELATIONS)
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->latest()
            ->paginate(20);

        return ClaimResource::collection($claims);
    }

    public function resolve(Request $request, Claim $claim)
    {
        abort_unless($claim->status === Claim::OPEN, 409, 'Cette réclamation est déjà traitée.');

        $data = $request->validate([
            'decision' => ['required', Rule::in([Claim::RESOLVED, Claim::REJECTED])],
            'response' => ['required', 'string', 'min:5', 'max:2000'],
        ]);

        $claim->update([
            'status'         => $data['decision'],
            'admin_response' => $data['response'],
            'resolved_by'    => $request->user()->id,
            'resolved_at'    => now(),
        ]);

        $this->notifier->notify(
            $claim->client,
            'claim.closed',
            $data['decision'] === Claim::RESOLVED ? 'Votre réclamation est acceptée' : 'Votre réclamation est clôturée',
            $data['response'],
            ['claimId' => $claim->id, 'orderId' => $claim->order_id],
        );

        $this->notifier->claimClosedForVendor($claim, $data['decision'] === Claim::RESOLVED, $data['response']);

        return new ClaimResource($claim->load(self::RELATIONS));
    }
}
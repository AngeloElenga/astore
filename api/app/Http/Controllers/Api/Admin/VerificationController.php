<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\VendorProfile;
use App\Services\VendorVerificationService;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/** Examen des dossiers de vérification des boutiques. */
class VerificationController extends Controller
{
    public function __construct(private VendorVerificationService $kyb) {}

    public function index(Request $request)
    {
        $status = $request->query('status', 'pending');

        $profiles = VendorProfile::with('user:id,name,phone,phone_verified_at')
            ->when($status === 'pending', fn ($q) => $q->where('verification_status', 'pending'))
            ->when($status === 'location', fn ($q) => $q->where('is_validated', false)->whereNull('location_confirmed_at'))
            ->when(in_array($status, ['approved', 'rejected'], true), fn ($q) => $q->where('verification_status', $status))
            ->when($request->query('search'), fn ($q, $s) => $q->where('business_name', 'like', '%'.addcslashes($s, '%_\\').'%'))
            ->orderByRaw('verification_submitted_at IS NULL')->orderBy('verification_submitted_at')
            ->paginate(25);

        return response()->json([
            'data' => $profiles->getCollection()->map(fn (VendorProfile $p) => [
                'vendorId' => $p->user_id,
                'shop' => $p->business_name,
                'owner' => $p->user?->name,
                'tier' => $p->verification_tier,
                'status' => $p->verification_status,
                'submittedAt' => $p->verification_submitted_at?->toIso8601String(),
                'isValidated' => (bool) $p->is_validated,
                'phoneVerified' => $p->user?->phone_verified_at !== null,
                'locationConfirmed' => $p->location_confirmed_at !== null,
            ])->values(),
            'meta' => ['current_page' => $profiles->currentPage(), 'last_page' => $profiles->lastPage(), 'total' => $profiles->total()],
            'pending' => VendorProfile::where('verification_status', 'pending')->count(),
        ]);
    }

    public function show(User $user)
    {
        $profile = $this->profile($user);

        return response()->json($this->kyb->forAdmin($profile, $user));
    }

    public function approve(User $user, Request $request)
    {
        $this->profile($user);
        $profile = $this->kyb->approve($request->user(), $user);

        return response()->json($this->kyb->forAdmin($profile, $user->fresh()));
    }

    public function reject(User $user, Request $request)
    {
        $data = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:500']]);
        $this->profile($user);
        $profile = $this->kyb->reject($request->user(), $user, $data['reason']);

        return response()->json($this->kyb->forAdmin($profile, $user->fresh()));
    }

    public function confirmLocation(User $user)
    {
        $this->profile($user);
        $profile = $this->kyb->confirmLocationByAdmin($user);

        return response()->json($this->kyb->forAdmin($profile, $user));
    }

    /** Document du dossier : lien signé de 10 minutes, consultation notée au journal d'audit. */
    public function file(Request $request, User $user, string $key)
    {
        $profile = $this->profile($user);
        $path = $this->kyb->documentPath($profile, $key);
        abort_unless($path && Storage::disk('local')->exists($path), 404, 'Document introuvable.');

        $request->attributes->set('audit_label', 'Document de vérification consulté : '.(VendorVerificationService::DOCUMENTS[$key]['label'] ?? $key));
        $request->query->remove('signature');
        Audit::fromRequest($request, 'admin');

        return Storage::disk('local')->response($path, null, [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
            'Content-Disposition' => 'inline',
            'Content-Security-Policy' => "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
        ]);
    }

    private function profile(User $user): VendorProfile
    {
        abort_unless($user->role === UserRole::Vendeur && $user->vendorProfile, 404);

        return $user->vendorProfile;
    }
}

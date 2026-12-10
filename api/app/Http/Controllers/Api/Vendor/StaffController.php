<?php

namespace App\Http\Controllers\Api\Vendor;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use App\Models\VendorStaff;
use App\Services\Notifier;
use App\Services\SubscriptionService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Le vendeur gère ses employés (réservé au propriétaire de la boutique). */
class StaffController extends Controller
{
    private const MAX_STAFF = 10;

    public function index(Request $request)
    {
        $staff = VendorStaff::with('user')->where('vendor_id', $request->user()->id)->orderByDesc('is_active')->orderBy('id')->get();

        return response()->json([
            'data' => $staff->map->toApi()->values(),
            'roles' => collect(VendorStaff::ROLES)->map(fn ($r, $key) => ['value' => $key, 'label' => $r['label'], 'description' => $r['description']])->values(),
            'max' => self::MAX_STAFF,
        ]);
    }

    /** Ajoute un employé déjà inscrit (compte client), retrouvé par son téléphone ou son email. */
    public function store(Request $request, Notifier $notifier)
    {
        $data = $request->validate([
            'login' => ['required', 'string', 'max:150'],
            'role' => ['required', Rule::in(array_keys(VendorStaff::ROLES))],
        ]);
        $vendor = $request->user();

        abort_if(VendorStaff::where('vendor_id', $vendor->id)->count() >= self::MAX_STAFF, 422, 'Maximum '.self::MAX_STAFF.' employés par boutique.');
        app(SubscriptionService::class)->assertCanAddStaff($vendor->id);   // limite de la formule

        $login = trim($data['login']);
        $phone = preg_replace('/\D/', '', $login);
        if (str_starts_with($phone, '0')) {
            $phone = '243'.substr($phone, 1);
        }

        $user = User::where('email', $login)->orWhere(fn ($q) => strlen($phone) >= 9 ? $q->where('phone', $phone) : $q->whereRaw('1 = 0'))->first();

        $fail = fn (string $m) => throw ValidationException::withMessages(['login' => [$m]]);
        if (! $user) {
            $fail("Aucun compte avec ce numéro ou cet email. L'employé doit d'abord créer un compte client sur AStore.");
        }
        if ((int) $user->id === (int) $vendor->id) {
            $fail('Vous êtes déjà le propriétaire de la boutique.');
        }
        if ($user->role !== UserRole::Client || ! $user->is_active) {
            $fail('Seul un compte client actif peut devenir employé (pas un autre vendeur, un livreur ni un admin).');
        }
        if (VendorStaff::where('user_id', $user->id)->exists()) {
            $fail('Cette personne est déjà employée par une boutique.');
        }

        $staff = VendorStaff::create(['vendor_id' => $vendor->id, 'user_id' => $user->id, 'role' => $data['role'], 'added_by' => $vendor->id]);
        $user->tokens()->delete();   // reconnexion : l'espace boutique apparaît

        $shop = $vendor->vendorProfile?->business_name ?? $vendor->name;
        $notifier->notify($user, 'staff.added', "Vous travaillez pour {$shop}",
            'Vous êtes '.VendorStaff::ROLES[$data['role']]['label']." de la boutique {$shop}. Reconnectez-vous : l’espace boutique apparaît dans votre menu.");

        return response()->json($staff->load('user')->toApi(), 201);
    }

    public function update(Request $request, VendorStaff $staff)
    {
        abort_unless((int) $staff->vendor_id === (int) $request->user()->id, 404);

        $data = $request->validate([
            'role' => ['sometimes', Rule::in(array_keys(VendorStaff::ROLES))],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (($data['is_active'] ?? false) === true && ! $staff->is_active) {
            app(SubscriptionService::class)->assertCanAddStaff($staff->vendor_id);
        }
        $staff->update($data);
        if (($data['is_active'] ?? true) === false) {
            $staff->user?->tokens()->delete();   // désactivé : déconnecté tout de suite
        }

        return response()->json($staff->load('user')->toApi());
    }

    public function destroy(Request $request, VendorStaff $staff)
    {
        abort_unless((int) $staff->vendor_id === (int) $request->user()->id, 404);

        $staff->user?->tokens()->delete();
        $staff->delete();

        return response()->noContent();
    }

    /** Ce que les employés (et le vendeur) ont fait dans la boutique. */
    public function activity(Request $request)
    {
        $page = AuditLog::with('user')
            ->where('vendor_id', $request->user()->id)
            ->when($request->query('user_id'), fn ($q, $v) => $q->where('user_id', $v))
            ->latest('id')
            ->paginate(30);

        return response()->json([
            'data' => $page->getCollection()->map(fn (AuditLog $l) => [
                'id' => $l->id,
                'label' => $l->label,
                'user' => $l->user ? ['id' => $l->user->id, 'name' => $l->user->name] : null,
                'subjectType' => $l->subject_type,
                'subjectId' => $l->subject_id,
                'createdAt' => $l->created_at?->toIso8601String(),
            ]),
            'meta' => ['currentPage' => $page->currentPage(), 'lastPage' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }
}

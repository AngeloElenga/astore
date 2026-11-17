<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\SocialAuthRequest;
use App\Http\Resources\UserResource;
use App\Models\LegalDocument;
use App\Models\SocialAccount;
use App\Models\User;
use App\Services\LegalService;
use App\Services\OidcVerifier;
use App\Services\PhoneVerificationService;
use Faker\Provider\PhoneNumber;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class SocialAuthController extends Controller
{
    public function login(SocialAuthRequest $request, OidcVerifier $oidc)
    {
        $provider = $request->validated('provider');
        $claims   = $oidc->verify($provider, $request->validated('id_token'));

        $subject  = (string) $claims['sub'];
        $email    = isset($claims['email']) ? strtolower((string) $claims['email']) : null;
        $verified = filter_var($claims['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN);

        // 1. Compte déjà lié : simple connexion
        $account = SocialAccount::where('provider', $provider)->where('provider_user_id', $subject)->first();

        if ($account) {
            return $this->respond($account->user, 200);
        }

        // 2. Un compte avec mot de passe porte déjà cet email : jamais de fusion automatique
        if ($email && User::where('email', $email)->exists()) {
            return response()->json([
                'code'    => 'account_exists',
                'message' => 'Un compte existe déjà avec cet email. Connectez-vous avec votre mot de passe, puis liez ce compte dans vos paramètres.',
            ], 409);
        }

        // 3. Nouveau compte
        if (! $email || ! $verified) {
            throw ValidationException::withMessages([
                'id_token' => ["Le fournisseur n'a pas confirmé votre adresse email."],
            ]);
        }

        $termsMissing = LegalDocument::query()->exists() && ! $request->boolean('accept_terms');

        if (! $request->filled('phone') || $termsMissing) {
            return response()->json([
                'code'          => 'signup_required',
                'message'       => "Complétez votre inscription : le numéro de téléphone et l'acceptation des conditions sont obligatoires.",
                'profile'       => ['email' => $email, 'name' => $claims['name'] ?? $request->input('name')],
                'termsRequired' => LegalDocument::query()->exists(),
            ], 422);
        }

        $user = DB::transaction(function () use ($request, $provider, $subject, $email, $claims) {
            $user = new User([
                'name'     => $claims['name'] ?? $request->input('name') ?? Str::before($email, '@'),
                'email'    => $email,
                'phone'    => $request->validated('phone'),
                'password' => Str::random(40),   // jamais utilisé : la connexion se fait par le fournisseur
            ]);
            $user->role               = UserRole::from($request->validated('role') ?? 'client');
            $user->is_active          = true;
            $user->email_verified_at  = now();
            $user->whatsapp_opt_in_at = $request->boolean('accept_whatsapp') ? now() : null;
            $user->save();
            
            if ($request->boolean('accept_terms')) {
                app(LegalService::class)->acceptAll($user, $request->ip());
            }

            SocialAccount::create([
                'user_id'          => $user->id,
                'provider'         => $provider,
                'provider_user_id' => $subject,
                'email'            => $email,
            ]);
            

            return $user;
        });

        // Le code part tout de suite ; en cas d'échec, l'utilisateur pourra le redemander
        try {
            app(PhoneVerificationService::class)->send($user);
        } catch (\Throwable $e) {
            // volontairement ignoré
        }

        return $this->respond($user, 201);
    }

    /** Un utilisateur déjà connecté lie son compte Google ou Apple. */
    public function link(SocialAuthRequest $request, OidcVerifier $oidc)
    {
        $provider = $request->validated('provider');
        $claims   = $oidc->verify($provider, $request->validated('id_token'));
        $subject  = (string) $claims['sub'];

        $existing = SocialAccount::where('provider', $provider)->where('provider_user_id', $subject)->first();

        abort_if(
            $existing && (int) $existing->user_id !== (int) $request->user()->id,
            409,
            'Ce compte est déjà lié à un autre utilisateur.'
        );

        SocialAccount::updateOrCreate(
            ['user_id' => $request->user()->id, 'provider' => $provider],
            ['provider_user_id' => $subject, 'email' => $claims['email'] ?? null],
        );

        return response()->json(['linked' => true]);
    }

    private function respond(User $user, int $status)
    {
        abort_unless($user->is_active, 403, 'Ce compte est désactivé.');

        abort_if($user->isAdmin(), 403, 'Les administrateurs se connectent avec leur mot de passe et leur code.');

        return response()->json([
            'user'  => new UserResource($user->load(['vendorProfile', 'driverProfile'])),
            'token' => $user->createToken('auth_token')->plainTextToken,
        ], $status);
    }
}
<?php

namespace App\Services;

use App\Models\User;
use App\Models\VendorProfile;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Vérification des boutiques (KYB), en deux paliers :
 *  - « Vendeur Approuvé » (simplifié) : téléphone vérifié + position de l'échoppe confirmée sur place, puis
 *    validation par l'équipe. Pour les petits commerces sans documents officiels.
 *  - « Vendeur Vérifié » (officiel) : pièce d'identité du responsable, preuve d'adresse, RCCM et numéro
 *    d'identification nationale, examinés par l'équipe. Badge de confiance sur la boutique et ses produits.
 *
 * Les documents sont rangés hors du dossier public et ne s'ouvrent que par un lien signé de 10 minutes,
 * réservé à l'équipe ; chaque consultation est notée au journal d'audit.
 */
class VendorVerificationService
{
    public const TIERS = ['unverified', 'simplified', 'official'];

    /** Documents du dossier officiel */
    public const DOCUMENTS = [
        'id_front' => ['label' => "Pièce d'identité du responsable (recto)", 'required' => true, 'expires' => true],
        'id_back' => ['label' => "Pièce d'identité (verso)", 'required' => false, 'expires' => false],
        'address_proof' => ['label' => "Preuve d'adresse de la boutique", 'required' => true, 'expires' => false],
        'rccm_certificate' => ['label' => 'Extrait du RCCM', 'required' => false, 'expires' => false],
        'tax_certificate' => ['label' => "Attestation d'identification nationale (impôt)", 'required' => false, 'expires' => false],
    ];

    public const ID_TYPES = ['carte_electeur' => "Carte d'électeur", 'passeport' => 'Passeport', 'permis_conduire' => 'Permis de conduire'];

    public const MAX_KB = 5120;   // 5 Mo par fichier

    public const MIMES = ['application/pdf', 'image/png', 'image/jpeg'];

    public const RADIUS_M = 200;    // confirmation de position : à moins de 200 m de l'adresse enregistrée

    public const LINK_MIN = 10;     // durée de vie d'un lien de document

    public function __construct(
        private Notifier $notifier,
        private ImageService $images,
        private DistanceCalculator $distance,
        private PlatformSettings $settings,
    ) {}

    public function enabled(): bool
    {
        return (bool) ($this->settings->all()['features']['vendor_kyb'] ?? false);
    }

    /** Empreinte d'un numéro (RCCM, impôt) : sans espaces ni tirets, insensible à la casse. */
    public static function fingerprint(?string $value): ?string
    {
        $clean = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) $value));

        return $clean === '' ? null : hash_hmac('sha256', $clean, (string) config('app.key'));
    }

    // ─── Côté boutique ────────────────────────────────────────────

    /**
     * Le vendeur envoie (ou complète) son dossier officiel. Tout nouvel envoi repasse le dossier « en attente »
     * et prévient l'équipe.
     *
     * @param  array<string, UploadedFile>  $files
     */
    public function submit(User $vendor, array $data, array $files): VendorProfile
    {
        $profile = $vendor->vendorProfile;
        abort_unless($profile, 422, "Renseignez d'abord votre boutique (nom, adresse et position).");
        abort_if($profile->verification_status === 'pending' && empty($files) && ! $this->changed($profile, $data), 422,
            'Votre dossier est déjà en cours d’examen.');

        $rccmHash = self::fingerprint($data['rccm_number']);
        $taxHash = self::fingerprint($data['tax_id']);
        $errors = [];
        if ($rccmHash && VendorProfile::where('rccm_hash', $rccmHash)->where('id', '!=', $profile->id)->exists()) {
            $errors['rccm_number'] = ['Ce numéro RCCM est déjà utilisé par une autre boutique. Contactez-nous si c’est une erreur.'];
        }
        if ($taxHash && VendorProfile::where('tax_id_hash', $taxHash)->where('id', '!=', $profile->id)->exists()) {
            $errors['tax_id'] = ['Ce numéro d’identification nationale est déjà utilisé par une autre boutique.'];
        }

        $documents = (array) ($profile->documents_data ?? []);
        foreach (self::DOCUMENTS as $key => $doc) {
            if ($doc['required'] && empty($documents[$key]) && empty($files[$key])) {
                $errors[$key] = ["Ajoutez : {$doc['label']}."];
            }
        }
        if ($errors) {
            throw ValidationException::withMessages($errors);
        }

        // Fichiers : rangés à part, l'ancienne version est effacée
        foreach ($files as $key => $file) {
            if (! isset(self::DOCUMENTS[$key])) {
                continue;
            }
            $old = $documents[$key]['path'] ?? null;
            $documents[$key] = $this->store($file, $vendor->id) + [
                'uploaded_at' => now()->toIso8601String(),
                'expires_at' => null,
            ];
            if ($old) {
                Storage::disk('local')->delete($old);
            }
        }
        if (! empty($data['id_expires_at']) && isset($documents['id_front'])) {
            $documents['id_front']['expires_at'] = $data['id_expires_at'];
        }

        DB::transaction(function () use ($profile, $data, $documents, $rccmHash, $taxHash) {
            $profile->forceFill([
                'legal_name' => trim($data['legal_name']),
                'rccm_number' => trim($data['rccm_number']),
                'rccm_hash' => $rccmHash,
                'tax_id' => trim($data['tax_id']),
                'tax_id_hash' => $taxHash,
                'id_type' => $data['id_type'],
                'id_number' => trim($data['id_number']),
                'documents_data' => $documents,
                'verification_status' => 'pending',
                'rejection_reason' => null,
                'verification_submitted_at' => now(),
                'verification_reviewed_at' => null,
                'documents_expiry_notified_at' => null,
            ])->save();
        });

        $shop = $profile->business_name ?: $vendor->name;
        foreach (User::adminsWho('users.manage') as $admin) {
            $this->notifier->notify($admin, 'kyb.submitted', 'Dossier de vérification à examiner',
                "{$shop} demande le badge « Vendeur Vérifié » : comparez les documents avec les registres officiels.",
                ['userId' => $vendor->id]);
        }

        return $profile->refresh();
    }

    /** Le vendeur, sur place, confirme la position de son échoppe avec le GPS de son téléphone. */
    public function confirmLocationByGps(User $vendor, float $lat, float $lng, ?float $accuracy): VendorProfile
    {
        $profile = $vendor->vendorProfile;
        abort_unless($profile && $profile->latitude !== null, 422, "Placez d'abord votre boutique sur la carte (page Ma boutique).");
        abort_if($accuracy !== null && $accuracy > 150, 422, 'Position trop imprécise : sortez à l’air libre, attendez quelques secondes et réessayez.');

        $meters = (int) round($this->distance->km($lat, $lng, $profile->latitude, $profile->longitude) * 1000);
        abort_if($meters > self::RADIUS_M, 422,
            "Vous êtes à {$meters} m de l'adresse enregistrée. Confirmez depuis la boutique, ou corrigez sa position sur la carte.");

        $profile->forceFill(['location_confirmed_at' => now(), 'location_confirmed_by' => 'gps'])->save();

        return $profile;
    }

    // ─── Côté équipe ──────────────────────────────────────────────

    public function approve(User $admin, User $vendor): VendorProfile
    {
        $profile = $vendor->vendorProfile;
        abort_unless($profile && $profile->verification_status === 'pending', 422, "Ce dossier n'est pas en attente d'examen.");

        $profile->forceFill([
            'verification_status' => 'approved',
            'verification_tier' => 'official',
            'rejection_reason' => null,
            'verification_reviewed_at' => now(),
            'verification_reviewed_by' => $admin->id,
            // Dossier officiel complet : la boutique peut vendre (si son numéro est vérifié)
            'is_validated' => $profile->is_validated || $vendor->phone_verified_at !== null,
        ])->save();

        $this->notifier->notify($vendor, 'kyb.approved', 'Badge « Vendeur Vérifié » obtenu ✅',
            'Vos documents sont validés. Le badge apparaît sur votre boutique et vos produits : les clients savent que vous êtes un commerce officiel.');

        return $profile;
    }

    public function reject(User $admin, User $vendor, string $reason): VendorProfile
    {
        $profile = $vendor->vendorProfile;
        abort_unless($profile && in_array($profile->verification_status, ['pending', 'approved'], true), 422, 'Aucun dossier à refuser.');

        $profile->forceFill([
            'verification_status' => 'rejected',
            'verification_tier' => $profile->is_validated ? 'simplified' : 'unverified',
            'rejection_reason' => $reason,
            'verification_reviewed_at' => now(),
            'verification_reviewed_by' => $admin->id,
        ])->save();

        $this->notifier->notify($vendor, 'kyb.rejected', 'Dossier de vérification refusé',
            "Motif : {$reason} Corrigez votre dossier depuis la page Vérification : il sera examiné à nouveau.");

        return $profile;
    }

    public function confirmLocationByAdmin(User $vendor): VendorProfile
    {
        $profile = $vendor->vendorProfile;
        abort_unless($profile && $profile->latitude !== null, 422, "La boutique n'a pas encore de position sur la carte.");
        $profile->forceFill(['location_confirmed_at' => now(), 'location_confirmed_by' => 'admin'])->save();

        return $profile;
    }

    /** Validation (ou retrait) de la boutique par l'équipe : met le palier à jour. */
    public function syncTier(VendorProfile $profile): void
    {
        $tier = match (true) {
            ! $profile->is_validated => 'unverified',
            $profile->verification_status === 'approved' => 'official',
            default => 'simplified',
        };
        if ($profile->verification_tier !== $tier) {
            $profile->forceFill(['verification_tier' => $tier])->save();
        }
    }

    /** Avant de valider une boutique (palier simplifié) : position confirmée, ou dossier officiel approuvé. */
    public function assertReadyForValidation(User $vendor): void
    {
        if (! $this->enabled()) {
            return;
        }
        $profile = $vendor->vendorProfile;
        if ($profile && ($profile->location_confirmed_at !== null || $profile->verification_status === 'approved')) {
            return;
        }

        throw ValidationException::withMessages(['is_validated' => [
            "Position de l'échoppe non confirmée : le vendeur la confirme depuis sa boutique (page Vérification), ou confirmez-la après une visite.",
        ]]);
    }

    /** Pièce d'identité qui expire : prévenu 30 jours avant ; expirée, le dossier repasse en examen. */
    public function checkExpiry(): array
    {
        $stats = ['warned' => 0, 'expired' => 0];

        VendorProfile::with('user')->where('verification_status', 'approved')->whereNotNull('documents_data')->get()
            ->each(function (VendorProfile $profile) use (&$stats) {
                $dates = collect((array) $profile->documents_data)->pluck('expires_at')->filter()
                    ->map(fn ($d) => Carbon::parse($d));
                $soonest = $dates->sort()->first();
                if (! $soonest || ! $profile->user) {
                    return;
                }

                if ($soonest->isPast()) {
                    $profile->forceFill([
                        'verification_status' => 'pending', 'verification_tier' => $profile->is_validated ? 'simplified' : 'unverified',
                        'rejection_reason' => null,
                    ])->save();
                    $this->notifier->notify($profile->user, 'kyb.expired', 'Pièce d’identité expirée',
                        'Votre badge « Vendeur Vérifié » est suspendu : envoyez une pièce d’identité valide depuis la page Vérification.');
                    $stats['expired']++;
                } elseif ($soonest->lte(now()->addDays(30)) && $profile->documents_expiry_notified_at === null) {
                    $profile->forceFill(['documents_expiry_notified_at' => now()])->save();
                    $this->notifier->notify($profile->user, 'kyb.expiring', 'Votre pièce d’identité expire bientôt',
                        'Elle expire le '.$soonest->format('d/m/Y').'. Envoyez la nouvelle depuis la page Vérification pour garder votre badge.');
                    $stats['warned']++;
                }
            });

        return $stats;
    }

    // ─── Affichage ────────────────────────────────────────────────

    /** Ce que voit le vendeur : numéros masqués, état de chaque document. */
    public function forVendor(VendorProfile $profile, User $vendor): array
    {
        return $this->base($profile, $vendor) + [
            'rccmNumber' => $this->mask($profile->rccm_number),
            'taxId' => $this->mask($profile->tax_id),
            'idNumber' => $this->mask($profile->id_number),
        ];
    }

    /** Ce que voit l'équipe : numéros en clair et liens signés vers chaque document. */
    public function forAdmin(VendorProfile $profile, User $vendor): array
    {
        $base = $this->base($profile, $vendor);
        foreach ($base['documents'] as &$doc) {
            if ($doc['uploaded']) {
                $doc['url'] = '/'.ltrim(preg_replace('#^/?api/#', '', URL::temporarySignedRoute(
                    'admin.kyb.file', now()->addMinutes(self::LINK_MIN), ['user' => $vendor->id, 'key' => $doc['key']], absolute: false,
                )), '/');
            }
        }

        return array_merge($base, [
            'rccmNumber' => $profile->rccm_number,
            'taxId' => $profile->tax_id,
            'idNumber' => $profile->id_number,
            'vendor' => [
                'id' => $vendor->id, 'name' => $vendor->name, 'phone' => $vendor->phone,
                'phoneVerified' => $vendor->phone_verified_at !== null, 'emailVerified' => $vendor->email_verified_at !== null,
                'isValidated' => (bool) $profile->is_validated,
                'address' => trim(implode(', ', array_filter([$profile->street, $profile->district, $profile->city])), ', '),
                'location' => $profile->latitude !== null ? ['latitude' => $profile->latitude, 'longitude' => $profile->longitude] : null,
            ],
        ]);
    }

    private function base(VendorProfile $profile, User $vendor): array
    {
        $docs = (array) ($profile->documents_data ?? []);

        return [
            'enabled' => $this->enabled(),
            'tier' => $profile->verification_tier ?? 'unverified',
            'status' => $profile->verification_status,
            'rejectionReason' => $profile->rejection_reason,
            'legalName' => $profile->legal_name,
            'idType' => $profile->id_type,
            'submittedAt' => $profile->verification_submitted_at?->toIso8601String(),
            'reviewedAt' => $profile->verification_reviewed_at?->toIso8601String(),
            'shopName' => $profile->business_name,
            'phoneVerified' => $vendor->phone_verified_at !== null,
            'locationConfirmed' => $profile->location_confirmed_at !== null,
            'locationConfirmedAt' => $profile->location_confirmed_at?->toIso8601String(),
            'hasLocation' => $profile->latitude !== null,
            'idTypes' => collect(self::ID_TYPES)->map(fn ($l, $v) => ['value' => $v, 'label' => $l])->values()->all(),
            'documents' => collect(self::DOCUMENTS)->map(fn ($d, $key) => [
                'key' => $key,
                'label' => $d['label'],
                'required' => $d['required'],
                'expires' => $d['expires'],
                'uploaded' => ! empty($docs[$key]['path']),
                'mime' => $docs[$key]['mime'] ?? null,
                'size' => $docs[$key]['size'] ?? null,
                'uploadedAt' => $docs[$key]['uploaded_at'] ?? null,
                'expiresAt' => $docs[$key]['expires_at'] ?? null,
            ])->values()->all(),
        ];
    }

    /** Chemin d'un document (pour l'ouvrir via le lien signé). */
    public function documentPath(VendorProfile $profile, string $key): ?string
    {
        return ((array) ($profile->documents_data ?? []))[$key]['path'] ?? null;
    }

    /** Images : réenregistrées (les métadonnées, dont la position GPS, disparaissent). PDF : gardés tels quels. */
    private function store(UploadedFile $file, int $vendorId): array
    {
        $mime = (string) $file->getMimeType();   // lu dans le contenu du fichier, pas dans son nom
        abort_unless(in_array($mime, self::MIMES, true), 422, 'Format refusé : envoyez un PDF, PNG ou JPEG.');

        $path = $mime === 'application/pdf'
            ? $file->storeAs("kyb/{$vendorId}", Str::random(40).'.pdf', 'local')
            : $this->images->storePrivate($file, "kyb/{$vendorId}");

        return ['path' => $path, 'mime' => $mime === 'application/pdf' ? 'application/pdf' : 'image', 'size' => (int) $file->getSize()];
    }

    private function changed(VendorProfile $profile, array $data): bool
    {
        return trim((string) ($data['legal_name'] ?? '')) !== (string) $profile->legal_name
            || trim((string) ($data['rccm_number'] ?? '')) !== (string) $profile->rccm_number
            || trim((string) ($data['tax_id'] ?? '')) !== (string) $profile->tax_id
            || trim((string) ($data['id_number'] ?? '')) !== (string) $profile->id_number
            || ($data['id_type'] ?? null) !== $profile->id_type;
    }

    private function mask(?string $value): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }

        return str_repeat('•', max(0, mb_strlen($value) - 4)).mb_substr($value, -4);
    }
}

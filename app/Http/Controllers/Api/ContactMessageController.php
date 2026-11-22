<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\ContactMessage;
use App\Models\User;
use App\Services\Notifier;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ContactMessageController extends Controller
{
    /** Formulaire de contact public (connecté ou non). */
    public function store(Request $request, Notifier $notifier)
    {
        // Piège à robots : un champ caché que les humains ne remplissent jamais
        if (filled($request->input('website'))) {
            return response()->json(['ok' => true], 201);
        }

        $user = $request->user('sanctum');

        $data = $request->validate([
            'name'    => ['required', 'string', 'min:2', 'max:100'],
            'email'   => ['nullable', 'required_without:phone', 'email', 'max:150'],
            'phone'   => ['nullable', 'required_without:email', 'string', 'regex:/^\+?[0-9 ]{9,16}$/'],
            'subject' => ['required', Rule::in(array_keys(ContactMessage::SUBJECTS))],
            'message' => ['required', 'string', 'min:10', 'max:3000'],
        ], [
            'email.required_without' => 'Indiquez un email ou un téléphone pour que nous puissions vous répondre.',
            'phone.required_without' => 'Indiquez un téléphone ou un email pour que nous puissions vous répondre.',
            'phone.regex'            => 'Numéro de téléphone invalide.',
        ]);

        $phone = isset($data['phone']) ? preg_replace('/\D/', '', $data['phone']) : null;
        if ($phone && str_starts_with($phone, '0')) {
            $phone = '243' . substr($phone, 1);
        }

        $message = ContactMessage::create([
            ...$data,
            'phone'   => $phone,
            'user_id' => $user?->id,
            'ip'      => $request->ip(),
        ]);

        foreach (User::adminsWho('messages.manage') as $admin) {
            $notifier->notify(
                $admin, 'contact.new', 'Nouveau message : ' . ContactMessage::SUBJECTS[$message->subject],
                "{$message->name} : « " . Str::limit($message->message, 140) . ' »',
                ['contactMessageId' => $message->id],
            );
        }

        return response()->json(['ok' => true, 'id' => $message->id], 201);
    }

    // ─── Admin ────────────────────────────────────────────────

    public function index(Request $request)
    {
        $page = ContactMessage::with(['user', 'handler'])
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($request->query('search'), fn ($q, $s) => $q->where(fn ($w) => $w
                ->where('name', 'like', '%' . addcslashes($s, '%_\\') . '%')
                ->orWhere('email', 'like', '%' . addcslashes($s, '%_\\') . '%')
                ->orWhere('phone', 'like', '%' . addcslashes($s, '%_\\') . '%')))
            ->latest()
            ->paginate(20);

        return response()->json([
            'data' => $page->getCollection()->map->toApi(),
            'meta' => [
                'currentPage' => $page->currentPage(),
                'lastPage'    => $page->lastPage(),
                'total'       => $page->total(),
                'newCount'    => ContactMessage::where('status', 'new')->count(),
            ],
        ]);
    }

    public function update(Request $request, ContactMessage $message)
    {
        $data = $request->validate([
            'status'    => ['required', Rule::in(['new', 'handled'])],
            'adminNote' => ['nullable', 'string', 'max:2000'],
        ]);

        $handled = $data['status'] === 'handled';

        $message->forceFill([
            'status'     => $data['status'],
            'admin_note' => $data['adminNote'] ?? $message->admin_note,
            'handled_by' => $handled ? $request->user()->id : null,
            'handled_at' => $handled ? now() : null,
        ])->save();

        return response()->json($message->load(['user', 'handler'])->toApi());
    }
}

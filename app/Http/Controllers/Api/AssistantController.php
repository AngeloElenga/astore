<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Ai\AiException;
use App\Services\Ai\ChatAssistant;
use App\Services\Ai\ChatLimitReached;
use Illuminate\Http\Request;

/**
 * Assistant IA ouvert à tous : visiteurs (informations publiques), clients, vendeurs, livreurs et admin
 * (chacun avec ses propres données). Une personne connectée est reconnue par son jeton, sans être obligatoire.
 */
class AssistantController extends Controller
{
    /** Combien de questions il reste aujourd'hui. */
    public function status(Request $request, ChatAssistant $assistant)
    {
        $user = $this->person($request);

        return response()->json([
            'remaining' => $assistant->remainingToday($user, (string) $request->ip()),
            'dailyLimit' => $assistant->limitPerDay($user === null),
        ]);
    }

    public function chat(Request $request, ChatAssistant $assistant)
    {
        $data = $request->validate([
            'question' => ['required', 'string', 'min:2', 'max:'.ChatAssistant::MAX_QUESTION],
            // On accepte un historique plus long : le service n'en garde que les derniers échanges
            'history' => ['nullable', 'array', 'max:20'],
            'history.*.role' => ['required', 'in:user,assistant'],
            'history.*.content' => ['required', 'string', 'max:1000'],
        ]);

        try {
            return response()->json($assistant->answer(
                $this->person($request), (string) $request->ip(), $data['question'], $data['history'] ?? [],
            ));
        } catch (ChatLimitReached $e) {
            return response()->json(['message' => $e->getMessage()], 429);
        } catch (AiException $e) {
            abort(503, $e->getMessage());
        }
    }

    /** La personne connectée si son jeton est valide et son compte actif ; sinon un visiteur (null). */
    private function person(Request $request): ?User
    {
        $user = $request->user('sanctum');

        return $user instanceof User && $user->is_active ? $user : null;
    }
}

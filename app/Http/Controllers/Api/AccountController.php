<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SocialAccount;
use App\Services\AccountService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AccountController extends Controller
{
    public function export(Request $request, AccountService $accounts)
    {
        return response()
            ->json($accounts->export($request->user()), 200, [], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE)
            ->header('Content-Disposition', 'attachment; filename="astore-mes-donnees.json"');
    }

    public function destroy(Request $request, AccountService $accounts)
    {
        $user = $request->user();

        // Un compte Google ou Apple n'a pas de vrai mot de passe : la phrase de confirmation suffit
        $hasPassword = ! SocialAccount::where('user_id', $user->id)->exists();

        $request->validate([
            'confirmation'     => ['required', Rule::in(['SUPPRIMER'])],
            'current_password' => [Rule::requiredIf($hasPassword), 'nullable', 'current_password:sanctum'],
        ], [
            'confirmation.in' => 'Écrivez SUPPRIMER en majuscules pour confirmer.',
        ]);

        $accounts->delete($user);

        return response()->json(['deleted' => true]);
    }
}
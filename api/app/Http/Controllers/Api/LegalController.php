<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LegalDocument;
use App\Services\LegalService;
use App\Support\HtmlSanitizer;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class LegalController extends Controller
{
    /** Public : la dernière version d'un document. */
    public function show(string $type)
    {
        abort_unless(in_array($type, LegalService::TYPES, true), 404);

        $document = LegalDocument::where('type', $type)->latest('version')->firstOrFail();

        return response()->json([
            'type' => $document->type,
            'version' => $document->version,
            'content' => $document->content,
            // Texte mis en forme, nettoyé (gras, couleurs, titres…) ; l'ancien texte simple est mis en paragraphes
            'html' => HtmlSanitizer::clean((string) $document->content),
            'publishedAt' => $document->created_at->toIso8601String(),
        ]);
    }

    public function accept(Request $request, LegalService $legal)
    {
        $legal->acceptAll($request->user(), $request->ip());

        return response()->json(['legalPending' => []]);
    }

    /** Admin : publie une nouvelle version (tout le monde devra l'accepter). */
    public function publish(Request $request, LegalService $legal)
    {
        $data = $request->validate([
            'type' => ['required', Rule::in(LegalService::TYPES)],
            'content' => ['required', 'string', 'min:50', 'max:500000'],
        ]);

        // Seule la mise en forme autorisée est gardée : jamais de script dans une page publique
        $html = HtmlSanitizer::clean($data['content']);
        abort_if(mb_strlen(trim(strip_tags($html))) < 50, 422, 'Le document est trop court.');

        $document = $legal->publish($request->user(), $data['type'], $html);

        return response()->json(['type' => $document->type, 'version' => $document->version], 201);
    }
}

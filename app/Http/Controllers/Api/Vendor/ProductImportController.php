<?php

namespace App\Http\Controllers\Api\Vendor;

use App\Http\Controllers\Controller;
use App\Services\ProductImportService;
use Illuminate\Http\Request;

/** Catalogue en Excel : modèle vide, export de tous ses produits, import (aperçu puis validation). */
class ProductImportController extends Controller
{
    public function template(Request $request, ProductImportService $service)
    {
        return response()->download($service->spreadsheet($request->user(), false), 'modele-produits-astore.xlsx')->deleteFileAfterSend();
    }

    public function export(Request $request, ProductImportService $service)
    {
        return response()->download($service->spreadsheet($request->user(), true), 'mes-produits-' . now()->format('Y-m-d') . '.xlsx')->deleteFileAfterSend();
    }

    public function import(Request $request, ProductImportService $service)
    {
        $request->validate([
            'file'    => ['required', 'file', 'max:4096', 'mimes:xlsx,xls,csv,txt'],
            'confirm' => ['sometimes', 'boolean'],
        ]);

        return response()->json($service->import($request->user(), $request->file('file'), $request->boolean('confirm')));
    }
}

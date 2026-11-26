<?php

namespace App\Services;

use App\Enums\Currency;
use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use App\Services\Ai\ProductModerator;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use PhpOffice\PhpSpreadsheet\Cell\DataValidation;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Reader\Csv;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

/**
 * Import / export du catalogue en Excel (ou CSV).
 * Ligne avec « ID AStore » = mise à jour d'un produit existant ; sans = nouveau produit (en brouillon, à compléter par des photos).
 */
class ProductImportService
{
    public const MAX_ROWS = 500;

    /** En-tête du fichier → champ */
    public const COLUMNS = [
        'ID AStore' => 'id',
        'Nom' => 'name',
        'Description' => 'description',
        'Catégorie' => 'category',
        'Prix' => 'price',
        'Devise' => 'currency',
        'Stock' => 'stock',
        'Prix promo' => 'sale_price',
        'Mots-clés' => 'search_keywords',
        'Actif (oui/non)' => 'is_active',
    ];

    /** Fichier modèle (vide) ou export du catalogue actuel. */
    public function spreadsheet(User $vendor, bool $withProducts): string
    {
        $book = new Spreadsheet;
        $sheet = $book->getActiveSheet()->setTitle('Produits');
        $headers = array_keys(self::COLUMNS);
        $sheet->fromArray($headers, null, 'A1');

        $last = chr(ord('A') + count($headers) - 1);
        $sheet->getStyle("A1:{$last}1")->getFont()->setBold(true)->getColor()->setRGB('FFFFFF');
        $sheet->getStyle("A1:{$last}1")->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('C8301F');
        $sheet->freezePane('A2');

        $row = 2;
        if ($withProducts) {
            foreach (Product::with('category')->where('vendor_id', $vendor->id)->orderBy('name')->cursor() as $p) {
                $sheet->fromArray([
                    $p->id, $p->name, $p->description, $p->category?->name, (float) $p->price, $p->currency->value,
                    $p->stock, $p->sale_price !== null ? (float) $p->sale_price : null, $p->search_keywords, $p->is_active ? 'oui' : 'non',
                ], null, "A{$row}");
                $row++;
            }
        } else {
            $sheet->fromArray(['', 'Exemple : Robe pagne wax', 'Robe longue en pagne wax, tailles S à XL.', Category::where('is_active', true)->orderBy('position')->value('name'), 25, 'USD', 10, '', 'robe, wax, pagne', 'non'], null, 'A2');
        }

        // Listes déroulantes : catégories, devise, oui/non
        $lists = $book->createSheet()->setTitle('Listes');
        $categories = Category::where('is_active', true)->orderBy('name')->pluck('name')->values();
        foreach ($categories as $i => $name) {
            $lists->setCellValue('A'.($i + 1), $name);
        }
        $lists->setSheetState(Worksheet::SHEETSTATE_HIDDEN);

        $validate = function (string $col, string $formula) use ($sheet) {
            $v = $sheet->getCell("{$col}2")->getDataValidation();
            $v->setType(DataValidation::TYPE_LIST)->setAllowBlank(true)->setShowDropDown(true)->setFormula1($formula);
            $sheet->setDataValidation("{$col}2:{$col}".(self::MAX_ROWS + 1), $v);
        };
        if ($categories->isNotEmpty()) {
            $validate('D', 'Listes!$A$1:$A$'.$categories->count());
        }
        $validate('F', '"USD,CDF"');
        $validate('J', '"oui,non"');

        foreach ([8, 30, 50, 22, 10, 8, 8, 11, 28, 14] as $i => $width) {
            $sheet->getColumnDimension(chr(ord('A') + $i))->setWidth($width);
        }
        $book->setActiveSheetIndex(0);

        $path = tempnam(sys_get_temp_dir(), 'astore').'.xlsx';
        (new Xlsx($book))->save($path);

        return $path;
    }

    /**
     * Lit le fichier et contrôle chaque ligne. Avec $apply, enregistre les lignes valides.
     *
     * @return array{rows: array, created: int, updated: int, invalid: int}
     */
    public function import(User $vendor, UploadedFile $file, bool $apply): array
    {
        $rows = $this->read($file);
        abort_if(count($rows) === 0, 422, 'Le fichier ne contient aucun produit.');
        abort_if(count($rows) > self::MAX_ROWS, 422, 'Trop de lignes : '.self::MAX_ROWS.' produits au maximum par fichier.');

        $categories = Category::where('is_active', true)->get()->keyBy(fn ($c) => $this->key($c->name));
        $own = Product::where('vendor_id', $vendor->id)->withCount('variants')->get()->keyBy('id');

        $report = [];
        $created = $updated = $invalid = 0;

        $activeRoom = null;   // produits encore possibles en vente (formule d'abonnement)
        foreach ($rows as $line => $raw) {
            $data = [];
            foreach (self::COLUMNS as $field) {
                $data[$field] = isset($raw[$field]) && trim((string) $raw[$field]) !== '' ? trim((string) $raw[$field]) : null;
            }

            $existing = $data['id'] ? $own->get((int) $data['id']) : null;
            $errors = [];
            $warnings = [];

            if ($data['id'] && ! $existing) {
                $errors[] = "Aucun de vos produits n'a l'ID {$data['id']}.";
            }

            $category = null;
            if ($data['category'] !== null) {
                $category = is_numeric($data['category'])
                    ? $categories->first(fn ($c) => (int) $c->id === (int) $data['category'])
                    : $categories->get($this->key($data['category']));
                if (! $category) {
                    $errors[] = "Catégorie inconnue : « {$data['category']} ».";
                }
            }

            $values = array_filter([
                'name' => $data['name'],
                'description' => $data['description'],
                'category_id' => $category?->id,
                'price' => $data['price'] !== null ? $this->number($data['price']) : null,
                'currency' => $data['currency'] !== null ? strtoupper($data['currency']) : null,
                'stock' => $data['stock'] !== null ? $this->number($data['stock']) : null,
                'sale_price' => $data['sale_price'] !== null ? $this->number($data['sale_price']) : null,
                'search_keywords' => $data['search_keywords'],
            ], fn ($v) => $v !== null);

            if ($data['is_active'] !== null) {
                $values['is_active'] = in_array(Str::lower(Str::ascii($data['is_active'])), ['oui', 'o', 'yes', '1', 'vrai', 'x'], true);
            }

            $required = $existing ? 'sometimes' : 'required';
            $validator = Validator::make($values, [
                'name' => [$required, 'string', 'max:255'],
                'description' => [$required, 'string', 'max:5000'],
                'category_id' => [$required, 'integer'],
                'price' => [$required, 'numeric', 'min:0.01', 'max:9999999999'],
                'currency' => [$required, 'in:'.implode(',', array_map(fn ($c) => $c->value, Currency::cases()))],
                'stock' => [$required, 'integer', 'min:0', 'max:1000000'],
                'sale_price' => ['nullable', 'numeric', 'min:0.01'],
                'search_keywords' => ['nullable', 'string', 'max:300'],
            ], [
                'name.required' => 'Nom manquant.', 'description.required' => 'Description manquante.',
                'category_id.required' => 'Catégorie manquante.', 'price.required' => 'Prix manquant.',
                'currency.required' => 'Devise manquante (USD ou CDF).', 'currency.in' => 'Devise : USD ou CDF.',
                'stock.required' => 'Stock manquant.', 'stock.integer' => 'Le stock doit être un nombre entier.',
                'price.numeric' => 'Le prix doit être un nombre.', 'price.min' => 'Le prix doit être positif.',
            ]);
            if ($validator->fails() && ! ($data['category'] !== null && ! $category)) {
                $errors = array_merge($errors, $validator->errors()->all());
            } elseif ($validator->fails()) {
                $errors = array_merge($errors, array_values(array_diff($validator->errors()->all(), ['Catégorie manquante.'])));
            }

            $price = $values['price'] ?? ($existing ? (float) $existing->price : null);
            if (isset($values['sale_price']) && $price !== null && $values['sale_price'] >= $price) {
                $errors[] = 'Le prix promo doit être inférieur au prix.';
            }
            if ($existing && $existing->variants_count > 0 && isset($values['stock'])) {
                unset($values['stock']);
                $warnings[] = 'Stock ignoré : ce produit a des variantes (stock par variante).';
            }
            if (! $existing && ! array_key_exists('is_active', $values)) {
                $values['is_active'] = false;
            }
            if (! $existing && ($values['is_active'] ?? false)) {
                $warnings[] = 'Pensez à ajouter des photos : un produit sans photo se vend mal.';
            }

            // Limite de produits en vente de la formule d'abonnement : au-delà, enregistré mais pas mis en vente
            if (! $errors && ($values['is_active'] ?? false) && ! ($existing?->is_active)) {
                $activeRoom ??= ($max = app(SubscriptionService::class)->limit($vendor->id, 'max_products')) === null
                    ? PHP_INT_MAX
                    : max(0, $max - $vendor->products()->where('is_active', true)->count());
                if ($activeRoom <= 0) {
                    $values['is_active'] = false;
                    $warnings[] = 'Limite de produits en vente de votre formule atteinte : enregistré sans être mis en vente.';
                } else {
                    $activeRoom--;
                }
            }

            $action = $errors ? 'error' : ($existing ? 'update' : 'create');
            $errors ? $invalid++ : ($existing ? $updated++ : $created++);

            if ($apply && ! $errors) {
                DB::transaction(function () use ($existing, $vendor, $values) {
                    if ($existing) {
                        $previous = $existing->stock;
                        $existing->update($values);
                        app(StockAlertService::class)->restocked($existing->refresh(), $previous);
                        if (isset($values['name']) || isset($values['description'])) {
                            ProductModerator::queue($existing);
                        }
                    } else {
                        $product = $vendor->products()->create($values + ['specs' => []]);
                        ProductModerator::queue($product);
                    }
                });
            }

            $report[] = [
                'line' => $line,
                'action' => $action,
                'name' => $values['name'] ?? $existing?->name,
                'errors' => $errors,
                'warnings' => $warnings,
            ];
        }

        return ['rows' => $report, 'created' => $created, 'updated' => $updated, 'invalid' => $invalid, 'applied' => $apply];
    }

    /** @return array<int, array<string, mixed>> numéro de ligne Excel → valeurs par champ */
    private function read(UploadedFile $file): array
    {
        try {
            $type = match (strtolower($file->getClientOriginalExtension())) {
                'csv', 'txt' => 'Csv',
                'xls' => 'Xls',
                default => 'Xlsx',
            };
            $reader = IOFactory::createReader($type);
            if ($reader instanceof Csv) {
                $reader->setInputEncoding(Csv::GUESS_ENCODING);   // Excel enregistre souvent en Windows-1252
            }
            $reader->setReadDataOnly(true);
            $sheet = $reader->load($file->getRealPath())->getSheet(0);
        } catch (\Throwable) {
            abort(422, 'Fichier illisible : envoyez le modèle Excel (.xlsx) ou un fichier CSV.');
        }

        $data = $sheet->toArray(null, true, false, false);
        $header = array_map(fn ($h) => $this->key((string) $h), array_shift($data) ?? []);
        $map = [];
        foreach (self::COLUMNS as $label => $field) {
            $index = array_search($this->key($label), $header, true);
            if ($index === false && $field === 'is_active') {
                $index = array_search($this->key('Actif'), $header, true);
            }
            if ($index !== false) {
                $map[$field] = $index;
            }
        }
        abort_unless(isset($map['name']) || isset($map['id']), 422, 'Colonnes introuvables : utilisez le modèle AStore (colonnes « Nom », « Prix »…).');

        $rows = [];
        foreach ($data as $i => $cells) {
            if (! array_filter($cells, fn ($c) => trim((string) $c) !== '')) {
                continue;   // ligne vide
            }
            if (str_starts_with((string) ($cells[$map['name'] ?? 0] ?? ''), 'Exemple :')) {
                continue;   // la ligne d'exemple du modèle
            }
            $rows[$i + 2] = array_map(fn ($index) => $cells[$index] ?? null, $map);
        }

        return $rows;
    }

    private function key(string $text): string
    {
        return Str::of($text)->ascii()->lower()->replaceMatches('/[^a-z0-9]+/', ' ')->trim()->toString();
    }

    /** « 1 250,50 » ou « 1250.5 » → 1250.5 */
    private function number(string $value): float|string
    {
        $clean = str_replace([' ', "\u{00A0}", '$', 'FC', 'USD', 'CDF'], '', $value);
        if (substr_count($clean, ',') === 1 && ! str_contains($clean, '.')) {
            $clean = str_replace(',', '.', $clean);
        }
        $clean = str_replace(',', '', $clean);

        return is_numeric($clean) ? (float) $clean : $value;
    }
}

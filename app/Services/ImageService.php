<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\ImageManager;
use Intervention\Image\Interfaces\ImageInterface;

class ImageService
{
    private const LARGE = 1200;   // largeur ou hauteur maximale de la grande image
    private const THUMB = 400;    // miniature des listes

    /** @return array{path: string, thumb_path: string} */
    public function storeProductImage(UploadedFile $file, int $productId): array
    {
        $manager = new ImageManager(new Driver());
        $base    = "products/{$productId}/" . Str::random(32);

        return [
            'path'       => $this->save($manager->read($file->getRealPath())->scaleDown(self::LARGE, self::LARGE), $base),
            'thumb_path' => $this->save($manager->read($file->getRealPath())->scaleDown(self::THUMB, self::THUMB), "{$base}_thumb"),
        ];
    }

    /** Réécrire l'image retire aussi ses métadonnées (position GPS, appareil...). */
    private function save(ImageInterface $image, string $base): string
    {
        [$path, $data] = function_exists('imagewebp')
            ? ["{$base}.webp", (string) $image->toWebp(80)]    // bien plus léger
            : ["{$base}.jpg", (string) $image->toJpeg(80)];    // secours si GD ne gère pas le WebP

        Storage::disk('public')->put($path, $data);

        return $path;
    }
}
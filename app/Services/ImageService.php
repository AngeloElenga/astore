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

    /** Photo jointe à un avis : grande image + miniature, métadonnées retirées. @return array{path: string, thumb: string} */
    public function storeReviewPhoto(UploadedFile $file, int $reviewId): array
    {
        $manager = new ImageManager(new Driver());
        $base    = "reviews/{$reviewId}/" . Str::random(24);

        return [
            'path'  => $this->save($manager->read($file->getRealPath())->scaleDown(self::LARGE, self::LARGE), $base),
            'thumb' => $this->save($manager->read($file->getRealPath())->cover(240, 240), "{$base}_thumb"),
        ];
    }

    /** Photo privée (preuve de livraison) : stockée hors de l'accès public. */
    public function storePrivate(UploadedFile $file, string $dir): string
    {
        $image = (new ImageManager(new Driver()))->read($file->getRealPath())->scaleDown(self::LARGE, self::LARGE);

        return $this->save($image, "{$dir}/" . Str::random(32), 'local');
    }

    /** Réécrire l'image retire aussi ses métadonnées (position GPS, appareil...). */
    private function save(ImageInterface $image, string $base, string $disk = 'public'): string
    {
        [$path, $data] = function_exists('imagewebp')
            ? ["{$base}.webp", (string) $image->toWebp(80)]
            : ["{$base}.jpg", (string) $image->toJpeg(80)];

        Storage::disk($disk)->put($path, $data);

        return $path;
    }

    /** Logo de boutique : carré 400 px. */
    public function storeLogo(UploadedFile $file, int $userId): string
    {
        return $this->save((new ImageManager(new Driver()))->read($file->getRealPath())->cover(400, 400), "shops/{$userId}/logo-" . Str::random(16));
    }

    /** Bannière de boutique : 1600 × 600, recadrée. */
    public function storeBanner(UploadedFile $file, int $userId): string
    {
        return $this->save((new ImageManager(new Driver()))->read($file->getRealPath())->cover(1600, 600), "shops/{$userId}/banner-" . Str::random(16));
    }

    /** Photo de profil : carrée, 400 px, métadonnées retirées. */
    public function storeAvatar(UploadedFile $file, int $userId): string
    {
        $image = (new ImageManager(new Driver()))->read($file->getRealPath())->cover(400, 400);

        return $this->save($image, "avatars/{$userId}/" . Str::random(32));
    }
}

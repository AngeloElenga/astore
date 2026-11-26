<?php

namespace App\Services;

use App\Enums\DeliveryStatus;
use App\Models\Delivery;
use App\Models\DriverProfile;
use App\Models\User;

/**
 * Niveaux des livreurs (Débutant, Confirmé, Expert, Or) selon les livraisons réussies et la note.
 * La note est pondérée (moyenne « bayésienne ») : un livreur part d'une note supposée qui compte comme
 * plusieurs avis, si bien qu'un mauvais avis isolé ne fait pas chuter un livreur qui a beaucoup de bonnes courses.
 *
 * Avantages : argent retirable plus vite après la livraison, et courses vues avant les autres niveaux.
 */
class DriverLevelService
{
    public function __construct(
        private PlatformSettings $settings,
        private Notifier $notifier,
    ) {}

    public function enabled(): bool
    {
        return (bool) ($this->settings->all()['features']['driver_levels'] ?? false);
    }

    /** @return list<array{code:string,name:string,deliveries:int,rating:float,hold_hours:?int,priority_seconds:int}> */
    public function levels(): array
    {
        $levels = array_values((array) $this->settings->all()['driver_levels']['levels']);
        usort($levels, fn ($a, $b) => ((int) $a['deliveries'] <=> (int) $b['deliveries']) ?: ((float) $a['rating'] <=> (float) $b['rating']));

        return $levels;
    }

    public function weightedRating(User $driver): float
    {
        $rules = $this->settings->all()['driver_levels'];
        $prior = (float) $rules['rating_prior'];
        $weight = max(0, (int) $rules['rating_weight']);
        $n = (int) $driver->rating_count;
        $avg = (float) ($driver->rating_average ?? $prior);

        return $weight + $n === 0 ? $prior : round(($prior * $weight + $avg * $n) / ($weight + $n), 2);
    }

    public function deliveries(User $driver): int
    {
        return Delivery::where('driver_id', $driver->id)->where('status', DeliveryStatus::Confirmee->value)->count();
    }

    public function compute(User $driver): array
    {
        $count = $this->deliveries($driver);
        $rating = $this->weightedRating($driver);
        $levels = $this->levels();
        $level = $levels[0];
        foreach ($levels as $l) {
            if ($count >= (int) $l['deliveries'] && $rating >= (float) $l['rating']) {
                $level = $l;
            }
        }

        return $level;
    }

    /** Recalcule le niveau (après une livraison ou une note) et prévient le livreur s'il change. */
    public function refresh(User $driver): void
    {
        $profile = $driver->driverProfile;
        if (! $this->enabled() || ! $profile) {
            return;
        }
        $level = $this->compute($driver);
        if ($profile->level === $level['code']) {
            return;
        }

        $codes = array_column($this->levels(), 'code');
        $up = array_search($level['code'], $codes, true) > array_search($profile->level, $codes, true);
        $profile->forceFill(['level' => $level['code'], 'level_updated_at' => now()])->save();

        $this->notifier->notify($driver, 'driver.level', $up ? "Bravo, vous êtes livreur {$level['name']} 🏅" : "Votre niveau passe à {$level['name']}",
            $up ? $this->benefitsText($level) : 'Votre note ou votre nombre de livraisons a baissé. Soignez vos prochaines courses pour remonter.');
    }

    /** Délai avant que l'argent d'une course soit retirable, en heures. */
    public function holdHours(int $driverId): int
    {
        $default = (int) $this->settings->all()['payout']['hold_hours'];
        if (! $this->enabled()) {
            return $default;
        }
        $level = $this->levelOf($driverId);

        return $level && $level['hold_hours'] !== null ? min($default, (int) $level['hold_hours']) : $default;
    }

    /** Délai avant de voir une nouvelle course (les meilleurs niveaux la voient en premier), en secondes. */
    public function prioritySeconds(int $driverId): int
    {
        if (! $this->enabled()) {
            return 0;
        }

        return (int) ($this->levelOf($driverId)['priority_seconds'] ?? 0);
    }

    public function summary(User $driver): array
    {
        $levels = $this->levels();
        $current = $this->compute($driver);
        $index = array_search($current['code'], array_column($levels, 'code'), true);
        $next = $levels[$index + 1] ?? null;

        return [
            'enabled' => $this->enabled(),
            'level' => $this->format($current),
            'next' => $next ? $this->format($next) : null,
            'deliveries' => $this->deliveries($driver),
            'rating' => $this->weightedRating($driver),
            'ratingRaw' => $driver->rating_average !== null ? (float) $driver->rating_average : null,
            'ratingCount' => (int) $driver->rating_count,
            'levels' => array_map(fn ($l) => $this->format($l), $levels),
        ];
    }

    private function levelOf(int $driverId): ?array
    {
        $code = DriverProfile::where('user_id', $driverId)->value('level') ?? 'debutant';

        return collect($this->levels())->firstWhere('code', $code) ?? $this->levels()[0] ?? null;
    }

    private function format(array $l): array
    {
        return [
            'code' => $l['code'], 'name' => $l['name'], 'deliveries' => (int) $l['deliveries'], 'rating' => (float) $l['rating'],
            'holdHours' => $l['hold_hours'] !== null ? (int) $l['hold_hours'] : null, 'prioritySeconds' => (int) $l['priority_seconds'],
            'benefits' => $this->benefitsText($l),
        ];
    }

    private function benefitsText(array $l): string
    {
        $default = (int) $this->settings->all()['payout']['hold_hours'];
        $parts = [];
        if ($l['hold_hours'] !== null && (int) $l['hold_hours'] < $default) {
            $parts[] = (int) $l['hold_hours'] === 0 ? 'gains retirables dès la livraison' : "gains retirables {$l['hold_hours']} h après la livraison";
        }
        if ((int) $l['priority_seconds'] === 0) {
            $parts[] = 'nouvelles courses vues en premier';
        }

        return $parts ? 'Avantages : '.implode(', ', $parts).'.' : 'Faites de bonnes livraisons pour monter de niveau.';
    }
}

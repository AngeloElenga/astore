<?php

namespace App\Routing;

final class RouteEstimate
{
    public function __construct(
        public float $distanceKm,
        public int $minutes,
        public ?string $level,     // green | yellow | red, ou null sans données de trafic
        public string $source,     // estimate | google
    ) {}

    public function toArray(): array
    {
        return [
            'distanceKm' => $this->distanceKm,
            'minutes'    => $this->minutes,
            'level'      => $this->level,
            'source'     => $this->source,
        ];
    }

    public static function fromArray(array $data): self
    {
        return new self((float) $data['distanceKm'], (int) $data['minutes'], $data['level'], (string) $data['source']);
    }
}
<?php

namespace App\Enums;

enum Currency: string
{
    case Usd = 'USD';
    case Cdf = 'CDF';

    public static function values(): array
    {
        return array_map(fn (self $c) => $c->value, self::cases());
    }
}

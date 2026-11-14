<?php

namespace App\Support;

class Money
{
    public static function format(string|float|int $amount, string $currency): string
    {
        return $currency === 'CDF'
            ? number_format((float) $amount, 0, ',', ' ') . ' FC'
            : number_format((float) $amount, 2, ',', ' ') . ' USD';
    }
}
<?php

namespace App\Support;

class Phone
{
    /** « +243 81 234 5678 » ou « 081 234 5678 » devient « 243812345678 ». */
    public static function normalize(string $phone): string
    {
        $digits = preg_replace('/\D+/', '', $phone);

        if (str_starts_with($digits, '243')) {
            $digits = substr($digits, 3);
        }

        return '243' . ltrim($digits, '0');
    }
}
<?php

namespace App\Enums;

// PayoutType.php
enum PayoutType: string
{
    case Refund = 'refund';
    case Vendor = 'vendor';
    case Driver = 'driver';
}

<?php

namespace App\Enums;

// PayoutStatus.php
enum PayoutStatus: string
{
    case Pending    = 'pending';
    case Processing = 'processing';
    case Succeeded  = 'succeeded';
    case Failed     = 'failed';
}
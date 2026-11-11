<?php

namespace App\Enums;

enum PaymentStatus: string
{
    case Pending   = 'pending';
    case Succeeded = 'succeeded';
    case Failed    = 'failed';
    case Expired   = 'expired';
    case Review    = 'review';     // anomalie : à examiner par l'admin
    case Refunded  = 'refunded';
}
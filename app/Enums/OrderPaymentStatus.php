<?php

namespace App\Enums;

enum OrderPaymentStatus: string
{
    case Unpaid   = 'unpaid';
    case Paid     = 'paid';
    case CashDue  = 'cash_due';
    case Refunded = 'refunded';
}
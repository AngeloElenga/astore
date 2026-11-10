<?php

namespace App\Enums;

enum CheckoutStatus: string
{
    case PendingPayment = 'pending_payment';
    case Paid           = 'paid';
    case CashDue        = 'cash_due';
    case Expired        = 'expired';
}
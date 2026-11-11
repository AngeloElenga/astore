<?php

namespace App\Enums;

// LedgerAccount.php
enum LedgerAccount: string
{
    case Escrow     = 'escrow';       // argent des clients bloqué en attendant la livraison
    case Platform   = 'platform';     // revenus de la plateforme
    case Vendor     = 'vendor';       // portefeuille d'un vendeur
    case Driver     = 'driver';       // portefeuille d'un livreur
    case DriverCash = 'driver_cash';  // espèces détenues par un livreur et dues à la plateforme
    case DriverDeposit = 'driver_deposit';
}
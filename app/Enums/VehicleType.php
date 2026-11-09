<?php

namespace App\Enums;

enum VehicleType: string
{
    case Velo        = 'velo';
    case Moto        = 'moto';
    case Voiture     = 'voiture';
    case Camionnette = 'camionnette';
}
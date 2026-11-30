<?php

namespace App\Enums;

/**
 * Unité dans laquelle le produit est vendu. Le prix s'applique à une unité.
 * Les quantités restent entières : pour vendre du poids par petits lots,
 * le vendeur crée un produit « sachet 500 g » ou « caisse de 10 kg ».
 */
enum ProductUnit: string
{
    case Piece = 'piece';   // pièce, unité
    case Kg = 'kg';         // kilogramme
    case G = 'g';           // gramme
    case Litre = 'litre';   // litre
    case Bunch = 'bunch';   // botte (légumes feuillus, herbes)
    case Crate = 'crate';   // caisse
    case Bag = 'bag';       // sac
    case Pack = 'pack';     // lot, paquet

    public static function values(): array
    {
        return array_map(fn (self $u) => $u->value, self::cases());
    }

    /** Libellé court affiché après le prix, ex. « 3 $ / caisse ». */
    public function label(): string
    {
        return match ($this) {
            self::Piece => 'pièce',
            self::Kg => 'kg',
            self::G => 'g',
            self::Litre => 'litre',
            self::Bunch => 'botte',
            self::Crate => 'caisse',
            self::Bag => 'sac',
            self::Pack => 'lot',
        };
    }
}

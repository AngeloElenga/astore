<?php

namespace App\Enums;

enum UserRole: string
{
    case Client  = 'client';
    case Vendeur = 'vendeur';
    case Livreur = 'livreur';
    case Admin   = 'admin';

    /**
     * Rôles qu'une personne peut choisir elle-même à l'inscription.
     * L'admin n'en fait JAMAIS partie.
     */
    public static function registrable(): array
    {
        return [self::Client, self::Vendeur, self::Livreur];
    }

    /** Valeurs texte, utile pour la validation : ['client', 'vendeur', 'livreur'] */
    public static function registrableValues(): array
    {
        return array_map(fn (self $role) => $role->value, self::registrable());
    }
}
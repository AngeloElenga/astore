<?php

namespace App\Enums;

enum OrderStatus: string
{
    case EnAttente = 'en_attente';
    case Acceptee = 'acceptee';
    case EnPreparation = 'en_preparation';
    case Prete = 'prete';
    case EnLivraison = 'en_livraison';
    case Livree = 'livree';
    case Annulee = 'annulee';

    /** Statuts vers lesquels on peut passer depuis celui-ci. */
    public function allowedTransitions(): array
    {
        return match ($this) {
            self::EnAttente => [self::Acceptee, self::Annulee],
            self::Acceptee => [self::EnPreparation, self::Annulee],
            self::EnPreparation => [self::Prete, self::Annulee],
            // Retrait en boutique : remise directe au client, sans passer « en livraison »
            self::Prete => [self::EnLivraison, self::Livree, self::Annulee],
            self::EnLivraison => [self::Livree, self::Annulee],
            self::Livree, self::Annulee => [],
        };
    }

    public function canTransitionTo(self $to): bool
    {
        return in_array($to, $this->allowedTransitions(), true);
    }

    /** Statuts « en cours de traitement ». */
    public static function inProgress(): array
    {
        return [self::Acceptee, self::EnPreparation, self::Prete, self::EnLivraison];
    }
}

<?php

namespace App\Enums;

enum DeliveryStatus: string
{
    case Assignee  = 'assignee';   // réservé : affectation manuelle par l'admin (plus tard)
    case Acceptee  = 'acceptee';
    case EnCours   = 'en_cours';
    case Arrivee   = 'arrivee';
    case Confirmee = 'confirmee';
    case Annulee   = 'annulee';   // commande annulée pendant la livraison
    case Retour    = 'retour';    // livraison ratée (client absent, refus…) : le colis revient à la boutique
    case Retournee = 'retournee'; // la boutique a récupéré le colis

    /** Statuts d'une livraison encore en cours. */
    public static function active(): array
    {
        return [self::Acceptee, self::EnCours, self::Arrivee];
    }
}
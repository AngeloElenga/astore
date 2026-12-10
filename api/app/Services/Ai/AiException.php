<?php

namespace App\Services\Ai;

/** L'IA n'a pas pu répondre (pas de clé, quota atteint, service injoignable, réponse illisible). */
class AiException extends \RuntimeException {}

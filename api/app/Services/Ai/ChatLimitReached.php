<?php

namespace App\Services\Ai;

/** Limite de questions par personne et par jour atteinte (réponse 429). */
class ChatLimitReached extends \RuntimeException {}

<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUpTraits()
    {
        $connection = config('database.default');
        $database   = (string) config("database.connections.{$connection}.database");

        if ($connection !== 'sqlite' && ! str_ends_with($database, '_test')) {
            throw new \RuntimeException("Refus de lancer les tests sur la base « {$database} » : elle serait effacée.");
        }

        return parent::setUpTraits();
    }

    protected function setUp(): void
    {
        parent::setUp();

        config(['marketplace.payout.hold_hours' => 0]);
    }
}
<?php

return [
    'gateway'        => env('PAYMENT_GATEWAY', 'fake'),
    'webhook_secret' => env('PAYMENT_WEBHOOK_SECRET'),
];
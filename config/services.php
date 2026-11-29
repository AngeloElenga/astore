<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'google' => ['client_ids' => env('GOOGLE_CLIENT_IDS')],
    'apple' => ['client_ids' => env('APPLE_CLIENT_IDS')],

    'google_routes' => ['key' => env('GOOGLE_ROUTES_KEY')],

    // Fichier des autorités de certification (indispensable sous Windows / WampServer)
    'ca_bundle' => env('CA_BUNDLE', 'storage/cacert.pem'),
    'fcm' => [
        'driver' => env('PUSH_DRIVER', 'fake'),        // fake | fcm | off
        'credentials' => env('FIREBASE_CREDENTIALS'),        // chemin du fichier JSON du compte de service
    ],

    'sms' => [
        'driver' => env('SMS_DRIVER', 'fake'),
        'sender' => env('SMS_SENDER', 'AStore'),
        'twilio' => [
            'sid' => env('TWILIO_SID'),
            'token' => env('TWILIO_TOKEN'),
            'from' => env('TWILIO_FROM'),
            'messaging_service' => env('TWILIO_MESSAGING_SERVICE'),
        ],
    ],

    /*
    | IA : Gemini (Google AI Studio, gratuit au départ) en principal, un second fournisseur en secours.
    | Fournisseurs : gemini | groq | openai (tout service compatible OpenAI : OpenRouter, Mistral, OpenAI…)
    */
    'ai' => [
        'provider' => env('AI_PROVIDER', 'gemini'),
        'fallback' => env('AI_FALLBACK', 'groq'),
        // Pour les demandes sans photo (recherche, modération du texte) : le plus rapide d'abord
        'text_provider' => env('AI_TEXT_PROVIDER', 'groq'),
        'gemini' => [
            'key' => env('GEMINI_API_KEY'),
            'model' => env('GEMINI_MODEL', 'gemini-flash-lite-latest'),   // « lite » : plus rapide, moins souvent saturé
            'chat_model' => env('GEMINI_CHAT_MODEL', 'gemini-3.8-flash'),   // assistant (conversation)
        ],
        'groq' => [
            'key' => env('GROQ_API_KEY'),
            'model' => env('GROQ_MODEL', 'openai/gpt-oss-120b'),   // llama-3.3-70b a été retiré par Groq
            'vision_model' => env('GROQ_VISION_MODEL'),
        ],
        'openai' => [
            'key' => env('AI_API_KEY'),
            'base_url' => env('AI_BASE_URL', 'https://openrouter.ai/api/v1'),
            'model' => env('AI_MODEL'),
        ],
    ],
];

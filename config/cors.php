<?php

// [Modul 6] CORS: izinkan frontend (Vite, port 5173) memanggil API dari origin lain.
return [

    // Hanya route API yang perlu CORS
    'paths' => ['api/*'],

    'allowed_methods' => ['*'],

    // Daftar origin frontend dari .env, dipisahkan koma
    'allowed_origins' => array_filter(array_map('trim', explode(',', env(
        'FRONTEND_URLS',
        'http://localhost:5173,http://127.0.0.1:5173'
    )))),

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    // false: token dikirim lewat header Authorization, bukan cookie
    'supports_credentials' => false,

];

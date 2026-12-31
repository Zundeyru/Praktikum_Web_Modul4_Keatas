<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\CollectionController;
use App\Http\Controllers\CreatorStudioController;
use App\Http\Controllers\MediaController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

// [Modul 5] Autentikasi
Route::prefix('auth')->group(function () {
    Route::post('register', [AuthController::class, 'register']);
    Route::post('login', [AuthController::class, 'login']);

    Route::middleware('auth:api')->group(function () {
        Route::get('me', [AuthController::class, 'me']);
        Route::post('logout', [AuthController::class, 'logout']);
    });
});

// [Modul 5] Katalog publik (tanpa login)
Route::apiResource('media', MediaController::class)
    ->only(['index', 'show'])
    ->parameters(['media' => 'media']);

// [Modul 5] Wajib login. Urutan middleware: auth:api dulu, baru role.
Route::middleware('auth:api')->group(function () {
    // Pengguna
    Route::get('users', [UserController::class, 'index']);
    Route::get('users/{user}', [UserController::class, 'show']);

    // Koleksi milik user yang login (role user & creator)
    Route::middleware('role:user,creator')->group(function () {
        Route::get('collection', [CollectionController::class, 'index']);
        Route::post('collection', [CollectionController::class, 'store']);
        Route::patch('collection/{media}', [CollectionController::class, 'update']);
        Route::delete('collection/{media}', [CollectionController::class, 'destroy']);
    });

    // Creator Studio (hanya role creator). [Modul 5] ParseMultipartPatch: upload file via PATCH
    Route::middleware(['role:creator', \App\Http\Middleware\ParseMultipartPatch::class])->prefix('creator')->group(function () {
        Route::apiResource('media', CreatorStudioController::class)
            ->parameters(['media' => 'media'])
            ->names('creator.media');
    });
});

<?php

use App\Http\Middleware\CheckRole;
use App\Http\Middleware\EnsureMediaIsPublished;
use App\Http\Middleware\ForceJsonResponse;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // [Modul 5] Semua route API selalu merespons JSON
        $middleware->api(prepend: [ForceJsonResponse::class]);

        // [Modul 5] Alias middleware RBAC: role:user,creator
        // [Status Publikasi] published: {media} yang masih draft dibalas 404
        $middleware->alias([
            'role'      => CheckRole::class,
            'published' => EnsureMediaIsPublished::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request, Throwable $e) => $request->is('api/*') || $request->expectsJson()
        );

        // [Modul 5] Token tidak ada / tidak valid / kedaluwarsa -> 401
        $exceptions->render(function (AuthenticationException $e, Request $request) {
            if ($request->is('api/*')) {
                return response()->json([
                    'message' => 'Unauthenticated. Silakan login terlebih dahulu.',
                ], 401);
            }
        });

        // [Modul 5] Endpoint / model tidak ditemukan -> 404
        $exceptions->render(function (NotFoundHttpException $e, Request $request) {
            if ($request->is('api/*')) {
                return response()->json([
                    'message' => 'Data atau endpoint tidak ditemukan.',
                ], 404);
            }
        });
    })->create();

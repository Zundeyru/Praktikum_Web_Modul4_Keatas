<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

// [Modul 5] RBAC: pakai di route sebagai role:user,creator (setelah auth:api)
class CheckRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user('api');

        if (! $user) {
            return response()->json([
                'message' => 'Unauthenticated. Silakan login terlebih dahulu.',
            ], 401);
        }

        if (! in_array($user->role, $roles, true)) {
            return response()->json([
                'message' => "Forbidden. Role {$user->role} tidak memiliki akses ke endpoint ini.",
            ], 403);
        }

        return $next($request);
    }
}

<?php

namespace App\Http\Controllers;

use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\User;

// [Modul 5] Register, login, profil, logout (JWT)
class AuthController extends Controller
{
    public function register(RegisterRequest $request)
    {
        $user = User::create($request->validated());

        return (new UserResource($user->fresh()))
            ->additional(['message' => "Registrasi berhasil. Selamat datang, {$user->username}!"])
            ->response()
            ->setStatusCode(201);
    }

    public function login(LoginRequest $request)
    {
        $token = auth('api')->attempt($request->only('email', 'password'));

        if (! $token) {
            return response()->json(['message' => 'Email atau password salah'], 401);
        }

        return response()->json([
            'message'    => 'Login berhasil',
            'user'       => new UserResource(auth('api')->user()),
            'token'      => $token,
            'token_type' => 'bearer',
            'expires_in' => auth('api')->factory()->getTTL() * 60,
        ]);
    }

    public function me()
    {
        return new UserResource(auth('api')->user());
    }

    public function logout()
    {
        auth('api')->logout();

        return response()->json(['message' => 'Logout berhasil']);
    }
}

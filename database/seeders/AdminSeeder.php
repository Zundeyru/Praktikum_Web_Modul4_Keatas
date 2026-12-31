<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

// [Status Publikasi] Akun admin. role tidak ada di fillable, jadi diisi lewat forceFill.
class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::updateOrCreate(
            ['email' => 'admin@flipplay.id'],
            ['username' => 'admin', 'password' => 'password123']
        );

        $admin->forceFill(['role' => 'admin'])->save();
    }
}

<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

// [Modul 5] Akun creator. role tidak ada di fillable, jadi diisi lewat forceFill.
class CreatorSeeder extends Seeder
{
    public function run(): void
    {
        $creator = User::updateOrCreate(
            ['email' => 'creator@flipplay.id'],
            ['username' => 'creator', 'password' => 'password123']
        );

        $creator->forceFill(['role' => 'creator'])->save();
    }
}

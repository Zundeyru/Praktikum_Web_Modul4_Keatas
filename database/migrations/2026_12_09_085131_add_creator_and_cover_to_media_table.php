<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // [Modul 5] Pemilik media (creator) dan path file cover
    public function up(): void
    {
        Schema::table('media', function (Blueprint $table) {
            $table->foreignId('creator_id')->nullable()->after('id')
                ->constrained('users')->nullOnDelete();
            $table->string('cover_path')->nullable()->after('volumes');
        });
    }

    public function down(): void
    {
        Schema::table('media', function (Blueprint $table) {
            $table->dropConstrainedForeignId('creator_id');
            $table->dropColumn('cover_path');
        });
    }
};

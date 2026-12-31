<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // [Status Publikasi] Hanya draft / published. Default di database = draft.
    public function up(): void
    {
        Schema::table('media', function (Blueprint $table) {
            $table->enum('publication_status', ['draft', 'published'])->default('draft')->after('type')->index();
        });

        // Konten yang sudah ada sebelumnya memang sudah tampil di katalog, jadi tetap published
        DB::table('media')->update(['publication_status' => 'published']);
    }

    public function down(): void
    {
        Schema::table('media', function (Blueprint $table) {
            $table->dropIndex(['publication_status']);
            $table->dropColumn('publication_status');
        });
    }
};

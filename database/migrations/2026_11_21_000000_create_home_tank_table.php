<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // the house's own fuel tank, in the drive (public/drive.html): one row, shared by every car that refuels at home
        Schema::create('home_tank', function (Blueprint $table) {
            $table->id();
            $table->decimal('litres', 7, 2);
            $table->timestamps();
        });
        DB::table('home_tank')->insert(['litres' => 1500, 'created_at' => now(), 'updated_at' => now()]);
    }

    public function down(): void
    {
        Schema::dropIfExists('home_tank');
    }
};

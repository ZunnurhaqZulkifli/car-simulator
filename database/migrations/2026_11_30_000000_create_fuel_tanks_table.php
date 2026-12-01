<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // the fuel in public/drive.html's world, a row per place and fuel type (FuelTankController): the house's tank, each
    // fuel station's and pit's stock, the fuel tanker's load. home_tank's one row (the house's only fuel until now) becomes
    // the house's RON 95 - what most cars run stock - and its other fuels start full
    public function up(): void
    {
        Schema::create('fuel_tanks', function (Blueprint $table) {
            $table->id();
            $table->string('place', 40);
            $table->string('fuel', 8);
            $table->decimal('litres', 9, 2);
            $table->timestamps();
            $table->unique(['place', 'fuel']);
        });
        $was = DB::table('home_tank')->value('litres') ?? 1500;
        foreach (['95', '98', '102', 'e85', 'diesel'] as $fuel) {
            DB::table('fuel_tanks')->insert(['place' => 'home', 'fuel' => $fuel, 'litres' => $fuel === '95' ? $was : 1500, 'created_at' => now(), 'updated_at' => now()]);
        }
        Schema::drop('home_tank');
    }

    public function down(): void
    {
        Schema::create('home_tank', function (Blueprint $table) {
            $table->id();
            $table->decimal('litres', 7, 2);
            $table->timestamps();
        });
        $litres = DB::table('fuel_tanks')->where(['place' => 'home', 'fuel' => '95'])->value('litres') ?? 1500;
        DB::table('home_tank')->insert(['litres' => min(1500, $litres), 'created_at' => now(), 'updated_at' => now()]);
        Schema::drop('fuel_tanks');
    }
};

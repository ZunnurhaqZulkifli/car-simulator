<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

// the house's fuel tank (public/drive.html's home garage): one row in home_tank, shared by every car
class HomeTankController extends Controller
{
    public const CAPACITY = 1500;

    public function show()
    {
        return response()->json(['litres' => (float) DB::table('home_tank')->value('litres'), 'capacity' => self::CAPACITY]);
    }

    // a change in litres: - what a car drew at home, + what the fuel tanker brought. Clamped to the tank inside a
    // row lock, so two tabs or cars drawing at once can't take it below empty (or over full)
    public function change(Request $request)
    {
        $change = (float) $request->validate([
            'change' => ['required', 'numeric', 'between:-'.self::CAPACITY.','.self::CAPACITY],
        ])['change'];

        $litres = DB::transaction(function () use ($change) {
            $tank = DB::table('home_tank')->lockForUpdate()->first();
            $litres = max(0, min(self::CAPACITY, $tank->litres + $change));
            DB::table('home_tank')->where('id', $tank->id)->update(['litres' => $litres, 'updated_at' => now()]);

            return $litres;
        });

        return response()->json(['litres' => (float) $litres, 'capacity' => self::CAPACITY]);
    }
}

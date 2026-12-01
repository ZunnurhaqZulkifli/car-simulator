<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

// the fuel in public/drive.html's world: each place's stock of each fuel, a fuel_tanks row apiece, shared by every car in
// every tab. Places: home (the house's tank), station:<x>,<z> (a fuel station, by where it stands), pit:<at> (a pit
// lane's fuel rig) - another country's with its code first, de:station:<x>,<z> - and tanker (the fuel tanker's load:
// one fuel at a time). The refinery the tanker loads at has every fuel without end, so it has no rows
class FuelTankController extends Controller
{
    public const FUELS = ['95', '98', '102', 'e85', 'diesel']; // car-tune.js's petrol grades (its fuel slot), and diesel

    public const HOME = 1500; // litres of each fuel the house holds

    public const STATION = 44000; // litres of each fuel a fuel station (or a pit lane) holds

    public const TANKER = 44000; // litres the fuel tanker carries

    // a place's capacity per fuel, or null: no such place. Another country's stations and pit lanes have its code before
    // them (de:station:<x>,<z>, de:pit:<at>: public/js/drive/countries/index.js); Malaysia's have none, and home and the
    // tanker are shared by every country. (D: no newline after the end)
    public static function capacity(string $place): ?int
    {
        return match (true) {
            $place === 'home' => self::HOME,
            $place === 'tanker' => self::TANKER,
            (bool) preg_match('/^((de|jp):)?(station:-?\d{1,6},-?\d{1,6}|pit:[a-z]{1,12})$/D', $place) => self::STATION,
            default => null,
        };
    }

    public function show(string $place)
    {
        return response()->json($this->levels($place, self::capacity($place) ?? abort(404)));
    }

    // a change in litres of one fuel: - what a car drew, + what the tanker loaded at the refinery; or, from the tanker,
    // what it offloaded here (out of its load). Clamped inside row locks, so two tabs at once can't take a tank below
    // empty or over full, nor the tanker give more than it carries; and the tanker takes one fuel at a time
    public function change(Request $request, string $place)
    {
        $cap = self::capacity($place) ?? abort(404);
        $data = $request->validate([
            'fuel' => ['required', Rule::in(self::FUELS)],
            'change' => ['required', 'numeric', 'between:-'.$cap.','.$cap, ...($request->has('from') ? ['gt:0'] : [])],
            'from' => ['sometimes', 'required', Rule::in(['tanker']), Rule::notIn([$place])],
        ]);
        $fuel = $data['fuel'];
        $change = (float) $data['change'];
        $from = $data['from'] ?? null;

        DB::transaction(function () use ($place, $fuel, $change, $from, $cap) {
            $here = $this->row($place, $fuel);
            if ($from) {
                $there = $this->row($from, $fuel);
                $moved = max(0, min($change, (float) $there->litres, $cap - (float) $here->litres));
                $this->put($there, $there->litres - $moved);
                $this->put($here, $here->litres + $moved);

                return;
            }
            if ($place === 'tanker' && $change > 0 && DB::table('fuel_tanks')->where('place', 'tanker')->where('fuel', '!=', $fuel)->where('litres', '>', 0)->exists()) {
                abort(422, 'The tanker still carries another fuel: empty it first.');
            }
            $this->put($here, max(0, min($cap, $here->litres + $change)));
        });

        return response()->json($this->levels($place, $cap) + ($from ? ['from' => $this->levels($from, self::capacity($from))] : []));
    }

    // a drive page opened before fuel_tanks (GET / POST /home-tank, { change }): the house's RON 95, which home_tank became.
    // shortcut: kept so a tab left open across the update doesn't lose what it draws; drop it once none can be
    public function homeTank(Request $request)
    {
        if ($request->isMethod('post')) {
            $this->change($request->merge(['fuel' => '95']), 'home');
        }

        return response()->json(['litres' => $this->levels('home', self::HOME)['fuels']['95'], 'capacity' => self::HOME]);
    }

    // a place's tank of one fuel, locked: made at its starting level the first time it's touched
    private function row(string $place, string $fuel): object
    {
        DB::table('fuel_tanks')->insertOrIgnore(['place' => $place, 'fuel' => $fuel, 'litres' => $this->start($place), 'created_at' => now(), 'updated_at' => now()]);

        return DB::table('fuel_tanks')->where(['place' => $place, 'fuel' => $fuel])->lockForUpdate()->first();
    }

    private function put(object $row, float $litres): void
    {
        DB::table('fuel_tanks')->where('id', $row->id)->update(['litres' => $litres, 'updated_at' => now()]);
    }

    private function start(string $place): int
    {
        return $place === 'tanker' ? 0 : self::capacity($place); // (the tanker comes empty; every other tank starts full)
    }

    private function levels(string $place, int $cap): array
    {
        $have = DB::table('fuel_tanks')->where('place', $place)->pluck('litres', 'fuel');

        return ['place' => $place, 'capacity' => $cap, 'fuels' => collect(self::FUELS)->mapWithKeys(fn ($f) => [$f => (float) ($have[$f] ?? $this->start($place))])->all()];
    }
}

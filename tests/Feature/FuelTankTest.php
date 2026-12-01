<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class FuelTankTest extends TestCase
{
    use RefreshDatabase;

    private const STATION = '/tanks/station:2031,-2649';

    private const OTHER_STATION = '/tanks/station:-21003,-2369';

    private const DE_STATION = '/tanks/de:station:2031,-2649'; // (Germany's, where Malaysia's STATION stands: a tank of its own)

    private function fuels(string $url): array
    {
        return $this->getJson($url)->assertOk()->json('fuels');
    }

    private function every(float $litres, array $except = []): array
    {
        return array_replace(array_fill_keys(['95', '98', '102', 'e85', 'diesel'], $litres), $except); // (keys '95' etc. turn into ints: array_merge would renumber them)
    }

    public function test_each_place_starts_with_its_own_stock(): void
    {
        $this->getJson('/tanks/home')->assertOk()->assertExactJson(['place' => 'home', 'capacity' => 1500, 'fuels' => $this->every(1500)]);
        $this->getJson(self::STATION)->assertOk()->assertJson(['capacity' => 44000, 'fuels' => $this->every(44000)]);
        $this->getJson('/tanks/pit:ring')->assertOk()->assertJson(['capacity' => 44000, 'fuels' => $this->every(44000)]);
        $this->getJson('/tanks/tanker')->assertOk()->assertJson(['capacity' => 44000, 'fuels' => $this->every(0)]);

        foreach (['/tanks/nowhere', '/tanks/station:1', '/tanks/pit:', '/tanks/station:1,2;drop'] as $url) {
            $this->getJson($url)->assertNotFound();
        }
    }

    public function test_a_draw_comes_out_of_that_place_and_that_fuel_only(): void
    {
        $this->postJson(self::STATION, ['fuel' => 'diesel', 'change' => -60])->assertOk()->assertJson(['fuels' => $this->every(44000, ['diesel' => 43940])]);
        $this->postJson(self::STATION, ['fuel' => '98', 'change' => -42.5])->assertOk();

        $this->assertEquals($this->every(44000, ['diesel' => 43940, '98' => 43957.5]), $this->fuels(self::STATION));
        $this->assertEquals($this->every(44000), $this->fuels(self::OTHER_STATION));
        $this->assertEquals($this->every(1500), $this->fuels('/tanks/home'));
    }

    public function test_it_never_goes_below_empty_or_over_full(): void
    {
        $this->postJson('/tanks/home', ['fuel' => '95', 'change' => -1400])->assertJsonPath('fuels.95', 100);
        $this->postJson('/tanks/home', ['fuel' => '95', 'change' => -250])->assertJsonPath('fuels.95', 0);
        $this->postJson('/tanks/home', ['fuel' => '95', 'change' => -5])->assertJsonPath('fuels.95', 0);
        $this->postJson('/tanks/home', ['fuel' => '95', 'change' => 1000])->assertJsonPath('fuels.95', 1000);
        $this->postJson('/tanks/home', ['fuel' => '95', 'change' => 900])->assertJsonPath('fuels.95', 1500);

        $this->postJson('/tanks/tanker', ['fuel' => 'e85', 'change' => 44000])->assertJsonPath('fuels.e85', 44000);
        $this->postJson('/tanks/tanker', ['fuel' => 'e85', 'change' => 10])->assertJsonPath('fuels.e85', 44000);
    }

    public function test_a_bad_change_is_turned_away_and_leaves_the_stock_alone(): void
    {
        $bad = [
            '/tanks/home' => [[], ['fuel' => '95'], ['change' => -5], ['fuel' => 'e10', 'change' => -5], ['fuel' => '95', 'change' => 'lots'],
                ['fuel' => '95', 'change' => 1501], ['fuel' => '95', 'change' => -1501], ['fuel' => '95', 'change' => 10, 'from' => 'home'],
                ['fuel' => '95', 'change' => 10, 'from' => self::STATION], ['fuel' => '95', 'change' => -10, 'from' => 'tanker'], ['fuel' => '95', 'change' => 0, 'from' => 'tanker']],
            self::STATION => [['fuel' => 'diesel', 'change' => 44001], ['fuel' => 'diesel', 'change' => -44001]],
            '/tanks/tanker' => [['fuel' => '95', 'change' => 44001], ['fuel' => '95', 'change' => 10, 'from' => 'tanker']],
        ];
        foreach ($bad as $url => $bodies) {
            foreach ($bodies as $body) {
                $this->postJson($url, $body)->assertUnprocessable();
            }
        }

        // each tank's limit is its own capacity: a full load fits the tanker, a station takes 44,000 at once
        $this->postJson(self::STATION, ['fuel' => 'diesel', 'change' => -44000])->assertOk()->assertJsonPath('fuels.diesel', 0);
        $this->postJson('/tanks/tanker', ['fuel' => '95', 'change' => 44000])->assertOk()->assertJsonPath('fuels.95', 44000);
        $this->assertEquals($this->every(1500), $this->fuels('/tanks/home'));
    }

    public function test_the_tanker_carries_one_fuel_at_a_time(): void
    {
        $this->postJson('/tanks/tanker', ['fuel' => 'diesel', 'change' => 1000])->assertOk();
        $this->postJson('/tanks/tanker', ['fuel' => '95', 'change' => 10])->assertUnprocessable();
        $this->postJson('/tanks/tanker', ['fuel' => 'diesel', 'change' => 500])->assertOk()->assertJsonPath('fuels.diesel', 1500); // (topped up)

        $this->postJson('/tanks/tanker', ['fuel' => 'diesel', 'change' => -1500])->assertOk(); // emptied
        $this->postJson('/tanks/tanker', ['fuel' => '95', 'change' => 10])->assertOk()->assertJson(['fuels' => $this->every(0, ['95' => 10])]);
    }

    public function test_offloading_moves_the_load_into_that_fuel_until_full_or_empty(): void
    {
        $this->postJson('/tanks/tanker', ['fuel' => '95', 'change' => 2000]);
        $this->postJson('/tanks/home', ['fuel' => '95', 'change' => -300]); // 1200 left

        $this->postJson('/tanks/home', ['fuel' => '95', 'change' => 1500, 'from' => 'tanker'])->assertOk() // only 300 fits
            ->assertJson(['fuels' => $this->every(1500), 'from' => ['place' => 'tanker', 'fuels' => $this->every(0, ['95' => 1700])]]);

        $this->postJson(self::STATION, ['fuel' => '95', 'change' => -5000]);
        $this->postJson(self::STATION, ['fuel' => '95', 'change' => 5000, 'from' => 'tanker'])->assertOk() // only 1700 aboard
            ->assertJsonPath('fuels.95', 40700)->assertJsonPath('from.fuels.95', 0);
        $this->postJson(self::STATION, ['fuel' => '95', 'change' => 100, 'from' => 'tanker'])->assertJsonPath('fuels.95', 40700); // empty: nothing more

        $this->assertEquals($this->every(44000), $this->fuels(self::OTHER_STATION));
        $this->assertEquals($this->every(44000, ['95' => 40700]), $this->fuels(self::STATION));
    }

    public function test_another_countrys_stations_and_pit_lanes_are_tanks_of_their_own(): void
    {
        $this->getJson(self::DE_STATION)->assertOk()->assertExactJson(['place' => 'de:station:2031,-2649', 'capacity' => 44000, 'fuels' => $this->every(44000)]);
        $this->getJson('/tanks/jp:pit:ring')->assertOk()->assertExactJson(['place' => 'jp:pit:ring', 'capacity' => 44000, 'fuels' => $this->every(44000)]);

        $this->postJson(self::DE_STATION, ['fuel' => 'diesel', 'change' => -60])->assertOk()->assertJsonPath('place', 'de:station:2031,-2649')->assertJsonPath('fuels.diesel', 43940);
        $this->postJson('/tanks/de:pit:ring', ['fuel' => '98', 'change' => -10])->assertOk()->assertJsonPath('fuels.98', 43990);
        $this->postJson('/tanks/tanker', ['fuel' => '95', 'change' => 500]);
        $this->postJson(self::DE_STATION, ['fuel' => '95', 'change' => -1000]);
        $this->postJson(self::DE_STATION, ['fuel' => '95', 'change' => 800, 'from' => 'tanker'])->assertOk() // (the tanker's shared: only 500 aboard)
            ->assertJsonPath('fuels.95', 43500)->assertJsonPath('from.fuels.95', 0);

        // Malaysia's station and pit lane at the same spots untouched: no row made for them (home's: the migration's)
        $places = ['de:pit:ring', 'de:station:2031,-2649', 'home', 'tanker'];
        $this->assertEquals($this->every(44000), $this->fuels(self::STATION));
        $this->assertEquals($this->every(44000), $this->fuels('/tanks/pit:ring'));
        $this->assertSame($places, DB::table('fuel_tanks')->distinct()->orderBy('place')->pluck('place')->all());

        // only a listed country's code, and never Malaysia's (its places have none: one key per tank); home and the tanker never
        foreach (['my:station:2031,-2649', 'my:pit:ring', 'xx:station:1,2', 'DE:pit:ring', 'de:home', 'de:tanker', 'de:', 'de:de:pit:ring', ':pit:ring',
            'dee:pit:ring', 'de:station:1', 'de:pit:', 'de:station:1,2;drop', 'pit:ring%0A', 'de:pit:ring%0A'] as $place) {
            $this->getJson('/tanks/'.$place)->assertNotFound();
            $this->postJson('/tanks/'.$place, ['fuel' => '95', 'change' => -1])->assertNotFound();
        }
        $this->postJson(self::DE_STATION, ['fuel' => '95', 'change' => 10, 'from' => 'de:tanker'])->assertUnprocessable();
        $this->assertSame($places, DB::table('fuel_tanks')->distinct()->orderBy('place')->pluck('place')->all());
    }

    public function test_a_tab_from_before_still_draws_on_the_house_rons_95(): void
    {
        $this->getJson('/home-tank')->assertOk()->assertExactJson(['litres' => 1500, 'capacity' => 1500]);
        $this->postJson('/home-tank', ['change' => -42.5])->assertOk()->assertExactJson(['litres' => 1457.5, 'capacity' => 1500]);
        $this->postJson('/home-tank', ['change' => 1501])->assertUnprocessable();

        $this->assertEquals($this->every(1500, ['95' => 1457.5]), $this->fuels('/tanks/home'));
    }

    public function test_the_migration_keeps_the_house_tank(): void
    {
        // (rolls a migration back and forth: only ever on the throwaway in-memory database, never the real one)
        $this->assertSame(['sqlite', ':memory:'], [DB::connection()->getDriverName(), DB::connection()->getDatabaseName()]);
        $this->postJson('/tanks/home', ['fuel' => '95', 'change' => -1178.5]); // 321.5 left
        $this->artisan('migrate:rollback', ['--step' => 1])->assertSuccessful();
        $this->assertSame(321.5, (float) DB::table('home_tank')->value('litres'));

        $this->artisan('migrate')->assertSuccessful();
        $this->assertEquals($this->every(1500, ['95' => 321.5]), $this->fuels('/tanks/home'));
    }
}

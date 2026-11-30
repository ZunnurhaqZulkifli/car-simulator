<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class HomeTankTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_tank_starts_full(): void
    {
        $this->getJson('/home-tank')->assertOk()->assertExactJson(['litres' => 1500, 'capacity' => 1500]);
    }

    public function test_every_car_draws_on_the_same_tank(): void
    {
        $this->postJson('/home-tank', ['change' => -42.5])->assertOk()->assertJson(['litres' => 1457.5]); // one car
        $this->postJson('/home-tank', ['change' => -60])->assertOk()->assertJson(['litres' => 1397.5]);   // another

        $this->getJson('/home-tank')->assertJson(['litres' => 1397.5]);
    }

    public function test_it_never_goes_below_empty_or_over_full(): void
    {
        $this->postJson('/home-tank', ['change' => -1400])->assertJson(['litres' => 100]);
        $this->postJson('/home-tank', ['change' => -250])->assertJson(['litres' => 0]);
        $this->postJson('/home-tank', ['change' => -5])->assertJson(['litres' => 0]);

        $this->postJson('/home-tank', ['change' => 1000])->assertJson(['litres' => 1000]); // the fuel tanker
        $this->postJson('/home-tank', ['change' => 900])->assertJson(['litres' => 1500]);
    }

    public function test_a_bad_change_is_turned_away_and_leaves_the_tank_alone(): void
    {
        foreach ([[], ['change' => 'lots'], ['change' => -1501], ['change' => 1501], ['change' => null]] as $body) {
            $this->postJson('/home-tank', $body)->assertUnprocessable()->assertJsonValidationErrors('change');
        }

        $this->getJson('/home-tank')->assertJson(['litres' => 1500]);
    }
}

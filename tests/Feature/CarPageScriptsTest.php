<?php

namespace Tests\Feature;

use App\Models\Car;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CarPageScriptsTest extends TestCase
{
    use RefreshDatabase;

    // the car pages' shared engine code (docs/CAR-PAGES.md): a page built on it stops at load, naming the file, without it
    public function test_the_car_page_gets_the_shared_sound_and_gearbox_scripts_before_it_runs(): void
    {
        Storage::fake('public')->put('cars/bmw-320d.html', '<html><head></head><body><script>/* the page */</script></body></html>');
        Car::create(['name' => 'BMW 320D', 'slug' => 'bmw-320d', 'file_path' => 'cars/bmw-320d.html', 'position' => 0]);

        $html = $this->get('/car/bmw-320d/raw?test_drive=1')->assertOk()
            ->assertSeeInOrder(['js/car-service.js', 'js/car-dyno.js', 'js/car-sound.js?v=', 'js/car-gearbox.js?v=', '</head>', '/* the page */'], false)
            ->getContent();

        $this->assertSame(1, substr_count($html, 'js/car-sound.js'));
        $this->assertSame(1, substr_count($html, 'js/car-gearbox.js'));
    }
}

<?php

namespace Tests\Feature;

use Tests\TestCase;

class DriveModulesTest extends TestCase
{
    public function test_the_import_map_gives_every_drive_module_its_mtime_and_is_never_cached(): void
    {
        $res = $this->get('/drive/modules.js')->assertOk()->assertHeader('Cache-Control', 'no-store, private');
        $this->assertStringContainsString('application/javascript', $res->headers->get('Content-Type'));

        // the map, as the script adds it: every .js under public/js/drive, each with ?v=<its mtime>
        $this->assertMatchesRegularExpression('/s\.textContent = (".*?"); document/s', $res->getContent());
        preg_match('/s\.textContent = (".*?"); document/s', $res->getContent(), $m);
        $imports = json_decode(json_decode($m[1]), true)['imports'];
        $main = public_path('js/drive/main.js');
        $this->assertSame('/js/drive/main.js?v='.filemtime($main), $imports['/js/drive/main.js']);
        $this->assertSame('/js/drive/cars/bmw-x1-xdrive20d.js?v='.filemtime(public_path('js/drive/cars/bmw-x1-xdrive20d.js')), $imports['/js/drive/cars/bmw-x1-xdrive20d.js']);
        $this->assertCount(count(glob(public_path('js/drive/{,*/}*.js'), GLOB_BRACE)), $imports);
    }
}

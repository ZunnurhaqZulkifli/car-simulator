<?php

namespace App\Http\Controllers;

use FilesystemIterator;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;

// public/drive.html's modules (public/js/drive/, docs/DRIVE-MODULES.md): nginx serves them with Last-Modified and no
// Cache-Control, so a browser can reuse an old copy for hours after a file changes - and run an edited module with
// stale ones. The page loads this first: an import map giving every module its ?v=<mtime> (the way raw() busts the car
// pages' scripts), so an edited file is fetched fresh and the rest still come from the cache
class DriveController extends Controller
{
    public function modules()
    {
        $dir = public_path('js/drive');
        $imports = [];
        if (is_dir($dir)) {
            foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS)) as $f) {
                if ($f->getExtension() !== 'js') {
                    continue;
                }
                $url = '/js/drive/'.str_replace(DIRECTORY_SEPARATOR, '/', substr($f->getPathname(), strlen($dir) + 1));
                $imports[$url] = $url.'?v='.$f->getMTime();
            }
        }
        ksort($imports);
        $map = json_encode(['imports' => (object) $imports], JSON_UNESCAPED_SLASHES);

        // a classic script, run before the page's module: it adds the map (a second one, beside the page's own for three)
        return response("(() => { const s = document.createElement('script'); s.type = 'importmap'; s.textContent = ".json_encode($map, JSON_UNESCAPED_SLASHES)."; document.currentScript.after(s); })();\n", 200, [
            'Content-Type' => 'application/javascript; charset=utf-8',
            'Cache-Control' => 'no-store',
        ]);
    }
}

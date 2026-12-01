# tools/a45 - Mercedes-AMG A 45 S (W177) MBUX cluster (resources/cars/mercedes-amg-a45s.html)

The page is the RS 6 page's structure (the 320d-style loop with per-gear drivetrain inertia, all contracts: startButton,
creep, surfaceGrip, brakeMul, gradeA, CarTune, CarHandling) with an 8G-DCT gearbox (the F80's clutch slip / creep), the
MBUX AMG "Sport" display and an M139 inline-four synth. The display is one SVG in the reference photo's pixel space
(`~/Downloads/DSC5107.jpg` resized to 2000 px wide; viewBox `252 405 1490 565`), so a 1:1 render lies on the photo.
The second photo (`DSC5095.jpg`, the AMG engine-data view, park-brake lamp) maps onto the first by a similarity on the
belt lamp and the program box: `magick p2.png -distort SRT "1120.5,472.5 2.6059 1.14 1273,937.5"`.

## Measuring (`measure/`, photo px; PPM via `../f80/measure/lib.mjs`)

- `blobs.mjs ppm x0 y0 x1 y1 yellow|red|white|grey [cx cy]` - coloured blobs; with a centre also each blob's ray angle and
  its outer / inner end (the tick ends). `LUM=` sets the grey threshold
- `fitends.mjs blobs.txt rMin rMax` - ellipse + circle fit to the tick OUTER ends (speedo rms 0.26 px, 0.9605; tach 0.60 px,
  0.9643), then every tick's angle in the un-squashed frame
- `unsq.mjs in.ppm out.ppm cx cy r1 r2 th size` - the dial resampled round (measure numerals, panels, needles there); prints
  the matrix that puts the squash back (s_ov.mjs `SQ=1`)
- `rim.mjs`, `prof.mjs` - rim ring fit; mean colour along the radius (face / bowl / rim radii)
- `group.mjs blobs.txt cx cy` - blobs merged into label ink boxes (centre, width, height)
- `resid.mjs photo.txt render.txt dx dy rMin rMax` - photo tick ends vs a 1:1 render's: rms / max px

## Font (`font/`)

`ratio.html` (chrome --dump-dom) prints ink width / height of the dial strings per italic candidate; `compare.html`
renders the finalists at the photo's height. Saira 500 italic matches the widths unstretched but its 3 / 2 are squared;
Exo 2 italic has the photo's shapes (round-topped 3, curved 2, rounded-rect 0) at ~13% narrow, so the page stretches each
label to its measured ink width (as the BMW M pages do with Electrolize).

Drivable in drive.html (CARS `a45`) since 2026-11-17: model prep and its probes are in `drive/` (its README).

## Probes (on `../lamps/harness.mjs`: file:// copy, POSTs captured, pad relay stubbed, random port)

- `s_look.mjs` - off, key on, running, AMG view, bulbs
- `s_ov.mjs` (OUT, FACE=photo1|photo2|bulbs, SQ=1, SCALE, REGIONS) - the SVG alone at photo scale; `../x3/blend.sh <dir> <photo>`
- `s_drive.mjs` (OUT) - EPB + creep, D floored in Comfort / Sport+, 100-0, RACE START, flat out, shift points; writes the last
  `/state` body to `$OUT/state-body.json` (copy it to `<dir>/mercedes-amg-a45s-state.json`, then
  `TUNE_PROBE_DIR=<dir> php artisan test --filter=CarTunePayloadTest`)
- `s_launch.mjs` (MODE, STEP, WARM_S) - RACE START speed trace for fitting grip / inertia / drag (RACE START wants the oil warm:
  it waits WARM_S s first)
- `s_modes.mjs` - M on the limiter, paddles, refused downshift, DYNAMIC SELECT / ESP cycling, the AMG bars under load
- `s_bulbs.mjs` - the lamp layout held on, and the EPB / ESP lamp states
- `s_sound.mjs` (OUT, PROGS) - idle / blips / pull / lift per program; analyse with `../f80/sound/orders.mjs` (a four: order 2
  dominant), `bands.mjs`, `spec.mjs --orders 1,2,4`. Pops: `../pops/harness.mjs` + `../pops/steps.mjs` with
  MODES=`#mode-seg [data-val=...]` clicks, then `../pops/analyze.mjs`

zsh does not split `$T` into two arguments - pass orders.mjs its t0 and t1 literally.

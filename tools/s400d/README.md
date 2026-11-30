# tools/s400d - Mercedes-Benz S 400 d 4MATIC (W222 facelift) (resources/cars/mercedes-s400d.html)

The page is the A 45 S page's structure (the 320d-style loop with per-gear drivetrain inertia and every contract:
startButton, creep, surfaceGrip, brakeMul, gradeA, CarService.tipIn, CarTune, CarHandling, `.warning-lights`), with the
RS 6's torque-converter physics (9G-TRONIC), the 320d's diesel synth grown to six cylinders (OM656), and the W222's 12.3"
widescreen in its "Classic" style drawn from `~/Downloads/7-7.jpeg` (640 x 480, a dealer photo: idle, cold, P, Comfort).
Drivable in drive.html (CARS `s400d`): model prep and its probes are in `drive/` (its README).

## Measuring (`measure/`, on the photo upscaled x3 to 1920 px: `magick 7-7.jpeg -resize 300% -filter Lanczos p3.png`,
then `magick p3.png -strip -depth 8 p3.ppm` - without `-strip` the JPEG's comment breaks the PPM reader)

The photo is shot from right of the wheel, so the tach looks 16% bigger than the speedo and each dial's scale spacing runs
19.1 deg per 20 km/h on one side, 20.2 on the other: perspective, not an ellipse. So:

- tick blobs: `../a45/measure/blobs.mjs p3.ppm <box> white|grey <cx cy>` (grey with `LUM=100/140/180` as well - the
  left side is darker)
- `ticks.mjs cx cy rMin rMax "a0:a1,..." blobs...` - merges the blob sets, keeps the scale's ticks (angle ranges in raw
  degrees, so the gauge arcs at the bottom stay out), fits an ellipse to their outer ends, `OUT=` writes them as JSON
- `homog.mjs sp.json ta.json` - ONE homography for the screen plane: both dials' tick ends as points on true circles with
  linear scales (design frame: speedo centre (0,0), tick radius 250, tach level with it). rms 0.91 px at x3 (0.3 photo px),
  53 ticks; it comes out as two equal dials (tach radius 249.3), 0 at 232.68 / 232.62 deg, full scale 254.5 / 254.9 deg on
  -> the page uses 232.65 + 254.7 for both. `OUT=hom.json`
- `rectify.mjs p3.ppm hom.json rect.ppm -580 -340 1480 340` - the photo resampled flat (1 px = 1 design unit). Every other
  position (numerals' ink boxes, R N D, the boxes, top / bottom rows, the trip box, the gauge arcs at 207.35 -> 152.65 deg,
  the lamps, the tach's red band 5.25-6.0 at r 232-243.5, the rim at 257.5) was measured on it with `blobs.mjs` /
  `../a45/measure/group.mjs` and radial profiles. The rims still wander +-2 units round the dials: the fit's residual

## Font (`font/compare.html`)

Exo 2 italic 600 has the photo's shapes (round-topped 3, oval 0, flagged 1, curved 2); each label is stretched to its
measured ink width (x0.95 for the photo's blur). Saira's 0 is too square, Kanit's 1 / 4 differ, Titillium / Barlow /
Sarabun are off in width or shape. `?ref=<png>` shows a photo crop over the candidates.

## Probes (on `../lamps/harness.mjs`: file:// copy, POSTs captured, pad relay stubbed, random port)

- `s_look.mjs` - off, key on (bulb check), idle, D, bulbs held, the whole page
- `s_ov.mjs` (`W=2100`, `BULBS=1`) - the cluster at 1 unit = 1 px in the photo's state (cold idle in P, lights on); its
  `ov.png` (2x) resized to 1992 x 600 lies on `rect.png` cropped `1992x600+35+40`. Red / cyan check:
  `magick photo.png render.png render.png -combine` on greyscale copies
- `s_drive.mjs` (`OUT`, `MODES`) - EPB + creep, D floored 0-100 / 160 / 200 with the shift points, 80-120 from a steady 80
  (cruise control, then floored), 100-0, 40 s flat out; writes the last `/state` body to `$OUT/state-body.json` (copy it
  to `<dir>/mercedes-s400d-state.json`, then `TUNE_PROBE_DIR=<dir> php artisan test --filter=CarTunePayloadTest`)
- `s_launch.mjs` (`STEP_S`) - speed / rpm / gear / boost every 0.25 s from a floored start
- `s_sound.mjs` (`OUT`, `PROGS`) - idle / blips / pull / lift per program; `../f80/sound/orders.mjs` (order 3 is the
  six's note) and `bands.mjs` (A-weighted level and centroid)
- shifting: `../shift/tipin-check.mjs` has an `s400d` row (Comfort map, 9 ratios); `../shift/s_shift.mjs`, `s_wot.mjs`
  (`WOT_S=60`, and `VMAX_OFF=1 TQMUL=1.2`)

## Measured (2026-11-18)

- Overlay: ticks, numerals, needles, hubs, R N D / boxes, trip box, rows and lamps within ~1-2 units of the rectified
  photo; the rims +-2 (the homography's residual round the bottom, where there are no ticks)
- Idle: 730 rpm cold at 38.5 C outside (the photo: ~715 with the coolant under the gauge's 50), 600 warm
- 0-100: 5.41 s (`s_shift`, pedal pinned) / 5.44 Comfort, 5.36 Sport (`s_drive`, W's 1 s pedal ramp) - Mercedes: 5.4 s.
  0-160 12.7 s, 0-200 20.6 s. Floored upshifts at 4,620-4,700 (the 4,700 shift point; cut 5,200, red from 5,250)
- 80-120 floored from a steady 80: 4.21 s Comfort (7th -> 3rd in three steps as the pedal ramps), 4.09 s Sport. Mercedes
  publishes no figure; on paper 3rd at 3.4-4.7k gives ~3.4 s once the pedal is down
- 100-0: 35.6 m. Flat out: 6 -> 7 at 248, settles in 8th (3,400 rpm) on the 250 limiter, no hunting (it hunted 7 / 8
  before tip-in was held off on the limiter); limiter lifted and torque x1.2 (`VMAX_OFF=1 TQMUL=1.2`) it reaches 290 in
  8th, no hunting
- tipin-check: no-hunt sweeps pass (104k cases); s_shift: 40 -> 80 % at 45 km/h drops 4 -> 3 in 0.03 s, 20 s noisy
  cruises at 40 / 70 km/h: 0 shifts, floored from 59 km/h 6 -> 3
- Sound (Comfort, A-weighted, dBFS): idle -41.7 (A 45 S Comfort -38.6), 2,500 pull -20.1, 4,000 pull -17.8 (A 45 S at
  4,500 -16.5, 5,900 -11.8); centroid 548 Hz at 4,000 (A 45 S 1,162). Orders re 3 (angle domain): 6 at -10..-11 dB, 9 at
  -16..-21, every half order <= -24
- CarTune OM656: stock 341 PS / 700 Nm, Stage 1 397 PS / 816 Nm; tools/tune/check.mjs 3300/3300

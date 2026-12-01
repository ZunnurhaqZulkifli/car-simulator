# Actros MP1 cluster (Mercedes-Benz Actros 1848 LS, 1996-2002)

`cluster.html` is a fragment for the car page: a `<style>` (all under `.cluster.actros`), `<div class="cluster actros">` holding one
SVG in the reference photo's pixel space plus the empty `.warning-lights` overlay drive.html needs, and a `<script>` that
defines `window.ActrosCluster`. It is generated: edit `gen.mjs`, run `node gen.mjs` (it also writes `demo.html` and
`measure/labels.json`). The numerals are Arimo: the fragment's first comment has the `<link>` for the page's `<head>`.

- viewBox `26 40 510 225` (photo px) -> **485.3 px tall at 1100 px wide**.
- `demo.html` shows it in the photo's state; `?off`, `?lit`, `?bulbs`, `?photo=/measure/photo-rot.png&a=0.5` (the photo over it).

## API

```js
ActrosCluster.update({ on, lit, speed /* km/h */, rpm, coolant /* C */, fuel /* 0-1 */, air1, air2 /* bar */,
  gear /* 'N' 'R' '1'..'16' */, odo, trip /* km */, outside /* C */, axle /* t */, lamps: { id: true | 'blink' | false } });
ActrosCluster.LAMPS // [[id, title, colour], ...]
```

Called every frame; it only writes the DOM when a needle moves 0.05 deg or a text / class changes (~0.004 ms a call).
`on` false: displays dark, every needle on its stop (0 km/h, 0 rpm, coolant below 40, fuel below empty, air 0), lamps
out. `?bulbs` or `window.__bulbs`: every lamp and both turn arrows lit. The arrows are `[data-turn="1"]` (left) and
`[data-turn="-1"]` (right), lit by drive.html's `on-green` class; each has the tractor arrow and the trailer's box.

## Measuring (tools in `measure/`)

The photo (`~/Downloads/images (3).jpeg`, 547x365) leans 0.5 deg clockwise: the tach's 5 / 25 ticks sat at -89.37 / +90.42
deg and the speedo's 60 at +0.68. Everything is measured on it de-rotated (`magick photo4.png -distort SRT "1094,730 1 -0.5"`,
photo4 = x4 Lanczos; `measure/photo-rot.png` is the 1x copy) - then the tach is symmetric (-89.90 / +89.91) and both pivots
sit 0.8 px apart in y. No homography needed: it is shot square on.

- `blobs.mjs` - bright (or amber) connected components with their PCA axis; `pivot.mjs` - the point nearest every tick's
  axis (ticks are radial), then each tick's angle and inner / outer radius.
- Speedo pivot (160.61, 194.90), 14 ticks, line rms 0.86 px. **0-80 km/h linear, 20 deg per 10 km/h from -120 deg**; above
  80 the scale tightens: 80 40.15, 90 56.22, 100 72.43, 110 85.44, 120 98.51, 130 109.58, 140 120.70 deg (table `SP_T`).
  Ticks every 10 km/h from r 43.35, out to 56.85 (20s, 3.1 wide) / 51.8 (10s, 2.1). Needle 57.5 long (its tip lies on the 0 tick).
- Tach pivot (400.85, 195.68), 29 ticks (100 to 2,900 rpm; numerals 5-25 x100), rms 0.47 px: **9.0 deg per 100 rpm, 1,500 at
  12 o'clock**. Ticks from r 43.3 to 55.6 (500s) / 50.8. Bands (colour-sampled along radii): a translucent ring r 31-39 from
  800 to 2,280; the green line r 40.3, 800-1,500; the white band r 41.2 outside, its inner edge 38.2 at 1,500 narrowing to
  33.2 by 2,030, to 2,280; the red band r 32.8-42 from 2,280 to 2,830 with dark dividers at 2,300 / 2,400 / 2,500. Needle 46.4.
  The photo's needle reads 552 rpm (idle).
- Air gauges (1) (475.85, 154.76) and (2) (476.32, 221.65), rms 0.58 / 0.34 px. Ticks 0 / 2 / 4 / 6 at 135.5 / 120.5 / 105.4 /
  90.3 deg (7.53 deg per bar), short pink marks at 7 and 8 (84.0, 75.05), 10 at 44.1 - the top two bar are stretched.
  Ticks r 20-28; needle 27.9; the photo reads 8.8 bar on both.
- Coolant (80.2, 152.1) and fuel (79.2, 221) hubs: under the glare, placed from the overlay (+-1 px). Coolant ticks seen at
  -138.4 / -108.7 / -40 deg = 40 / 60 / 120 C; 80 and 100 put evenly between (guess); the needle reads ~92 C. Fuel: its top
  tick at -44.5 deg, empty at -138.4 by the pump icon, where the photo shows red by the needle (guess: reserve at the
  bottom); the needle reads ~26 %.
- Labels: ink boxes at the 50 % edge (threshold 150 on white, 125 for the small texts). Font: candidates' digit ink ratios
  vs the photo's (`measure/fonts.html` via `measure/cdp.mjs`): Barlow 500 0.086, Hind 0.104, Roboto 0.124, Arimo 0.14 rms - but the
  photo's three-digit labels are much tighter than any tabular font (100: 1.70 w/h vs 1.9-2.2), so every label is stretched
  onto its box anyway (house rule) and shape decided: Helvetica-like round digits with a flagged 1 -> **Arimo 400** (600
  read heavier than the print). Metrics from `metrics.html` (canvas actualBoundingBox) cached in `metrics.json`.
- Window: left edge 31.5, bottom 259, the top an arc measured at 13 x positions (apex 50.5 at x 283); the photo is cropped
  white beyond x 515, so the right edge is placed symmetric (530.5).
- Displays: top LCD 225-339.4 x 76-125 (divider x 285.8; the right half's box 309-339 x 80-102.7), the light bar framing it
  (dark 226.7-286.7, amber 286.7 round the corner to y 102 at x 349-356.5, dark on to 125); middle LCD 253.1-309.4 x
  155.5-209.25 (N 289-299.4 x 161-173, odometer 188-194.3, trip 197.4-206.8), SERVICES 270.8-291.8 x 222-226.
- Lamp windows: top 167-182.5 x 86-98.5 and 166-182.5 x 102-117.5 (the lit red one), 377-395 x 85.5-99.7 / 101-116.5; bottom
  row (column profiles) six of 18 x 13 from x 95.5 (pitch 22.2), the centre one 261-300.5, six from 338.5 (pitch 21.6).

## Residuals (`node measure/resid.mjs <4x render ppm> <4x photo ppm>`)

- Labels: 17 of 20 within 0.5 px on every edge (most 0.00 / 0.25); the other 3 are the photo's boxes catching something else
  (the speedo 0 under the pale needle, the air (1) 6 into a tick, the coolant 120 in the glare). All-label edge rms 0.72 px.
- Ticks: speedo 0.21 deg rms (0.18 px at r 50), ends 0.7 px; tach 0.25 deg (0.22 px), ends 0.4-0.85 px.
- Hubs, needles, LCDs, bars, lamps: checked on the 50 % overlay (`side-by-side.png` in the scratchpad), within ~1 px.

## Sources vs guesses

No MP1 (up to 12/1999) owner's-manual lamp page was reachable (Daimler's "Actros 1" manual exists on Scribd, not fetchable),
so the lamp map is a guess built on the photo: the lit red lamp at the top left of centre is the **parking brake** (the photo
was taken standing at idle in N); its neighbour above **low reservoir pressure**; top right **high beam** / **lights**; bottom left
ABS tractor, ABS trailer, ASR, engine brake, diff lock, pre-heat (flame start); the wide centre window **STOP**; bottom right
charging, oil pressure, coolant, engine diagnosis, fuel reserve, rear fog. Symbols are ECE-style. Also guessed: the coolant /
fuel scales between the ticks seen, the top display's "I/S" and axle diagram as drawn (read off 4 px glyphs), what the
amber light bar means (drawn lit as photographed whenever the displays are on), LCD fonts (Arimo, not segments), the
window's right edge, colours (the photo's daylight greys, its glare left out).

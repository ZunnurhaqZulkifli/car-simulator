# tools/a45/drive - the A 45 S in drive.html (CARS key `a45`, `public/models/mercedes-amg-a45s.glb`)

Model: Ddiaz Design's "2023 Mercedes-Benz A45 S AMG 4Matic" (Sketchfab, CC BY-NC-SA 4.0 - drive.html's default credit;
source URL in the GLB's `asset.extras`), a game rip from the same pipeline as their X3 (`A45:SK_*` / `A45MI_*`): already
nose-first, left-hand drive (kept), the 2023 facelift in grey with AMG side decals and red aero accents (all in its paint
texture, so the CARS entry has no `paint` and the model keeps its own), 19" wheels with red calipers, the whole cabin
(AMG Performance wheel, MBUX widescreen) and a whole M139 under the bonnet. Scaled to 4.445 m it has a 2.7312 m
wheelbase between the pivots (the car's 2.729), tyre axles exactly x.

Rebuild (needs Chrome: the visibility pass renders in `../../x3/drive/vis.html`, three.js from jsdelivr; ~25 s, the same
bytes every run). Keep the download in its own directory:

    node tools/a45/drive/prep-a45.mjs <copy of 2023_mercedes-benz_a45_s_amg_4matic.glb> public/models/mercedes-amg-a45s.glb <scratch dir>

What prep changes, and why, is at the top of `prep-a45.mjs`: role names; the lamp atlas's baked-lit glow map split by
role and colour (the eyebrow DRL lit white, projectors with the headlights, tail / brake red only, third brake light only
braking, reversing panes in R, amber signals dark); lenses cleared; the widescreen's driver half blacked; then every
triangle no drive.html camera can see is cut and every primitive compacted. It prints the steering rim's fit
(`steering.near` and `tilt`). Edit the GLB again -> bump `?v=N` on its CARS URL.

drive.html gained one opt-in for this car, `steering.tilt`: with it, `near` is taken as the rim's centre and `tilt` as
its lean, and the ring search is skipped. The search counts points 15-20 cm from a trial centre; on the AMG wheel the
button panels out-count the rim from 3 cm above its centre, so the wheel would have turned off-centre.

## Files

- `prep-a45.mjs` - the build
- `entry.js` - the CARS entry; `swaps.mjs <entry.js | -> <out.json> [probe] [cam]` - drive.html find/replace pairs: the
  entry after the X3's (or swapped for the one in the file), the `tilt` opt-in while drive.html lacks it, `probe` adds
  `window.__dbg`, `cam` lets `&dist=` / `&pitch=` move the chase camera; `../../x3/drive/apply.mjs <drive.html>
  <swaps.json> <out>` writes a copy (the real edit was made that way)
- probes run on `../../f80/drive/probe.mjs a45 <out prefix> <steps.mjs> <swaps.json> [query]`, with
  `OVR="mercedes-amg-a45s.glb=<staged glb>"` for a staged model (saves, sendBeacon and the pad relay stubbed):
  - `steps-seat.mjs` / `steps-fit.mjs` + `score-a45.js` - seat height, where the blacked screen sits from the eye
    (`lookAtScreen`, `widthPerDist`), and for `FIT='look,inset,size;...'` which of the MBUX display's sample points
    (edges, both dial scales, centre) the dash alone, and the dash and wheel, hide. `steps-score.mjs` scans every look /
    inset (slow: ~400k triangles without a BVH)
  - `steps-align.mjs` - the live cluster's corners and the blacked screen's, as angles from the eye
  - `steps-wheels.mjs` (`&dist=3.6&pitch=0.06`) - pivots' hubs, axles, meshes, tyres on the ground, calipers on the body,
    then D and full throttle: each pivot's spin axis
  - the F80's `steps-shots.mjs` (`&dist=5.5&pitch=0.12`, `&hour=22` for night) and `steps-look.mjs` (chase round, in-car,
    held A)
- frame cost: `../../x3/drive/perf.mjs a45` (run cars interleaved, more than once); `../../x3/drive/steps-load.mjs` load-tests
  any car

## Measured (2026-11-17)

- Model: 540,350 -> 413,508 triangles (the cut: 278k of 445k candidate triangles seen - the engine, suspension, most of the
  underbody and boot went; the cabin stays nearly whole, it shows through every window), 27.3 -> 13.9 MB, 33 images
  (2.2 MB, kept as they are)
- Steering wheel: rim circle fit (0.3551, 0.9037, 0.2688), lean 19.8 deg, r 0.163 (rms 0.013: the flat bottom), left where
  it is modelled -> `near: [0.355, 0.904, 0.269], tilt: 19.8`. Seat with `eye: [0, 0.285, -0.55]`: hood - wheel 0.101
  (the "hood" is the freestanding screen's top: the W177 has no binnacle), eye - hood 0.184, 18.5 cm from the eye to the
  headliner. Lowering the wheel 1.5 cm instead (0.116 / 0.184) put the rim across the screen's top
- Cluster `look 0.116, inset 0.02, size 0.3`: from the eye it spans the blacked screen's height (-13.6 to -20.2 deg vs
  -13.5 to -20.1) and its left edge (8.8 deg); it ends 1.3 deg short of the screen's right edge (its x is the wheel's,
  1.1 cm left of the screen's middle). The dash hides none of it; the rim's top hides its upper corners
- Lamps (emissive): tail 0.25 idle / 1.5 lights / 6 braking; head 1 (eyebrow DRLs) -> 2.25 lit; reverse 0 -> 2.5 in R

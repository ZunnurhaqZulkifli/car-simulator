# The car pages' shared engine code

Each car is one HTML page in `resources/cars/` (the app serves its copy in `storage/app/public/cars/`), one big script
in an IIFE: the cluster, the engine loop (`frame()`), the gearbox, the sound synth. `CarSimController@raw` serves it with
`window.__CAR_STATE__` and the shared scripts in `public/js/` injected before `</head>`, each with `?v=<mtime>`.

The pages were built by copying each other, so the same mechanisms sat in up to 20 copies. The ones that were still the
*same code* now live once in a shared script; everything a car does its own way stays on its page, as settings and
options the shared code reads. Nothing was rewritten: every page that was converted records bit-for-bit the same drive
and the same sound as before ([proving a change](#proving-a-change)).

- [What's shared, and who uses it](#whats-shared-and-who-uses-it)
- [Where to fix what](#where-to-fix-what)
- [What stays on each page](#what-stays-on-each-page)
- [Adding a car page](#adding-a-car-page)
- [Proving a change](#proving-a-change)
- [Going live](#going-live)

## What's shared, and who uses it

| file | global | owns |
| --- | --- | --- |
| `public/js/car-sound.js` | `CarSound` | the engine-sound synths' building blocks: `CarSound.kit(ctx, noise)` hands a page the distortion curve, a white-noise buffer, gain / biquad / wave-shaper / oscillator makers, the \|x\| envelope shaper, a looping noise source, a seeded PRNG and the noise burst the one-shots are made of (`burst`: a fresh noise buffer, peak ≤ 0.6; `burstLoop`: the car's looping noise at a random offset, peak ≤ 8) |
| `public/js/car-gearbox.js` | `CarGearbox` | the automatic's D / S shift schedule: `CarGearbox.auto(s)`, one frame of it - standstill gear, tip-in / kickdown (through `CarService.tipIn`), upshift line, vmax rule, lift-off upshift, coast downshift, brake downshift, and the cooldown each sets |

Both are classic scripts: an IIFE that defines one global and runs nothing at load (no timers, no `Math.random`), so a
page that doesn't use them behaves exactly as without them. The other shared scripts (`car-service.js` with
`startButton`, `tipIn`, `brakeMul`; `car-tune.js`; `car-dyno.js`; `car-handling.js` ...) are described in the README.

**`CarSound.kit`** - which helpers each page takes (the rest of its synth is its own):

| pages | helpers from the kit |
| --- | --- |
| 320d, X1 | `makeDistortionCurve, noiseBuffer, gainNode, biquad, shaper, osc, burst` |
| 335i E90, NSX-R | the same + `absShaper, loopNoise, seeded` |
| RS 6, A45 S, M3 F80, GT-R | the same with `burstLoop` as `burst` |
| S 400 d | as the RS 6 without `absShaper` |
| M5 E60, 911 GT3 RS | `makeDistortionCurve, noiseBuffer, absShaper, loopNoise, seeded` (their `biquad` and `burst` differ: their own) |
| 140i, X3 M40i, M3 Touring, M5 CS | `makeDistortionCurve, noiseBuffer` (their `burst` differs) |
| 550d, M550d, 530e, Iriz | `makeDistortionCurve` |
| Actros | `noiseBuffer, gainNode` (its `biquad`, shaper curve and `osc` differ) |

**`CarGearbox.auto`** - the 13 automatics on it, and the options each passes (every number not listed is the page's
own program, `cfg` / `shiftCfg` / `MODES`, read each frame). Each page has a `GEARBOX` settings block right above
`frame()` with its fixed rules and the cooldown each rule sets; the per-frame values go in the call:

| page | program | options |
| --- | --- | --- |
| 320d | drive mode, or S | lift-off upshifts except in Sport / S |
| X1 | drive mode, or S | the full-pedal line capped at the shift point (`full`); cooldowns 0.35 / 0.3 |
| 335i E90 | drive mode, or S | as the 320d |
| 140i, X3 M40i | drive mode; S uses base 2.6, coast 3.0, stab 0.12, full = limiter − 0.25 | lift-off upshifts except in Sport / S |
| 530e | as the 140i; the full line follows the engine (asleep: short-shifts), tip-in on the system torque | |
| 550d | drive mode | `lineCap` = shift point (the part-pedal line only) |
| M550d (550d Mk2) | drive mode, or S | `lineCap` = shift point |
| RS 6 | Audi drive select / S | `stopGear` 0, `idleK`, brake downshifts in S / dynamic (`brakeAt` 30, `brakeMax` 5.6) |
| A45 S | AMG DYNAMIC SELECT | `topK` caps, `stopGear` 1 or 0 (`start2`), `vmaxRpm` 5.3, brake downshifts in Sport+ / RACE |
| S 400 d | DYNAMIC SELECT | `topK` caps, `tipOff` within 6 km/h of vmax, `vmaxRpm` 3.2, brake downshifts in Sport (`brakeAt` 40) |
| M3 F80 | Drivelogic D1-D3 | `topK` caps, `upCap` = limiter − 0.2, brake downshifts in D3 |
| GT-R | the TRANS switch | start gear (pick, `stopGear`, `minGear`), brake downshifts in R |

Not on `CarGearbox`, and why:

- **M5 CS, M3 Touring** (M Steptronic / Drivelogic), **M5 E60** (SMG), **911 GT3 RS** (PDK): a different schedule
  (the M5 CS's): an early-return function with its own thresholds - lift-off upshift after 0.6 s at coast + 0.6k, coast
  downshift once the pedal is up 0.3 s *or* braking, under the shift point − 0.8k, a 3.2k coast line braking in D3. It
  would need its own shared function, not more options on this one.
- **NSX-R**: a manual. **Proton Iriz**: no automatic schedule of this kind (no tip-in). **Actros**: its 16-speed
  automated box has its own logic.

## Where to fix what

| to change | look in |
| --- | --- |
| when the automatic shifts up / down in D or S, kickdown on a stab, lift-off and coast shifts, brake downshifts | `public/js/car-gearbox.js` (every page on it), with the page's program (`MODES` / `modeCfg` / `cfg`) and `GEARBOX` block for its numbers |
| how far a tip-in drops (the torque-based map) | `CarService.tipIn` in `public/js/car-service.js` |
| what a shift does (torque dip, rev drop, crack, blip, clunk), manual / paddles, refusing a downshift | the page: the `if(newGearIdx !== gearIdx)` block in `frame()`, `paddle()` / the shift buttons |
| the M5 CS-style DCT / SMG / PDK schedule | each of those four pages' `autoGear()` |
| rev limiter, rev rates (how fast revs rise / fall), start-up flare | the page: `frame()`'s rpm section; the limiter rpm is the tune's (`CarTune` `T.rev`) |
| launch control, traction control | the page: `updateLaunch()`, `applyTraction()` |
| boost and turbo lag | the page: `frame()`'s boost section; the boost target is `CarTune.boostAt()` |
| sound pitch, loudness, layers | the page: `initAudio()` (the graph) and `updateSound()` / `updateTurboSound()` |
| pops, crackle, bangs, limiter hit, shutdown thud | the page's one-shots (`playUpshiftCrack`, `updateCrackle`, `playLimiterHit` ...); the noise burst they're made of is `CarSound.kit`'s `burst` / `burstLoop` |
| the noise, distortion curve, filters, oscillators the synths are made of | `public/js/car-sound.js` |
| starting, the brake, the warm-up, fuel, smoke, wear | `CarService.startButton` / `brakeMul` (car-service.js), `CarTune` (car-tune.js) |

A fix in a shared file lands on every page that uses it - [prove it](#proving-a-change) before it goes live. A fix that
should reach a page that isn't on the shared code yet is still a per-page fix (the tables above say which).

## What stays on each page

Measured with `node tools/carpages/cluster.mjs` (each page's main script parsed; its functions and `frame()`'s
`// ----` sections compared, page against page): the pages share their *shape* but not their code. The closest pairs are
the 140i / X3 M40i (98%), the 550d / M550d (91%), the M3 F80 / GT-R (86%) and the RS 6 / A45 (82%); the 320d-derived
family (320d, X1, 335i, NSX-R, RS 6, A45, S 400 d, F80, GT-R) is 50-80% alike section by section, with nearly every
`frame()` section a variant of its own. So what stays per page is most of `frame()`: the start sequence, boost and lag,
idle, torque and drivetrain, rpm, needles, fuel, coolant, lamps, the display - plus each car's sound voice (its
`initAudio` graph, `updateSound`, its one-shots), its programs and its specials: the NSX-R's VTEC, the RS 6's V8 bank
asymmetry and cylinder on demand, the M139's order-2 synth, the 6-cylinder diesel synths of the 320d and S 400 d, the
F80's S55 fitted to a recording, per-car pop gain and soft clip, the Actros's air brakes, engine brake and 16-speed box,
the V10's misfire codes, the 530e's hybrid.

## Adding a car page

Start from the closest page in the tables above (a modern automatic: the RS 6 or A45; a diesel: the 320d; an M car
with a DCT: the M5 CS) and keep its structure:

1. First in the IIFE, the guard - list every shared script the page calls, so a missing one stops the page with its name
   instead of a `ReferenceError` somewhere later:
   ```js
   for(const [g, f] of [['CarSound', 'car-sound.js'], ['CarGearbox', 'car-gearbox.js']]) if(!window[g]) throw new Error(`${f} didn't load: this car page needs public/js/${f} (window.${g})`);
   ```
2. In the sound section, the kit (after `let actx`, and the looping noise buffer if the synth has one):
   ```js
   const { makeDistortionCurve, noiseBuffer, gainNode, biquad, shaper, osc, absShaper, loopNoise, seeded, burstLoop: burst } = CarSound.kit(() => actx, () => noiseBuf);
   ```
   The car's voice - the loops it renders, its graph, `updateSound` - is its own.
3. Above `frame()`, the `GEARBOX` block: the rules this car has and the cooldown each sets, e.g.
   ```js
   const GEARBOX = { stopGear: 0, brakeAt: 30, brakeMax: 5.6, cd: { tip: 0.3, up: 0.25, lift: 0.25, coast: 0.25, brake: 0.35 } };
   ```
4. In `frame()`'s gear selection, the automatic's branch is the call (the page picks the gear coming out of P / N, and
   passes its own rpm / torque / ratio functions and this frame's program):
   ```js
   const shift = CarGearbox.auto({ ...GEARBOX, speed, pedal: throttlePct, floored: throttleRaw >= 0.97, lead: throttlePct - throttleTrendForKickdown, braking,
     cooldown: shiftCooldown, zeroT: zeroThrottleTime, coastReady: coastDownshiftReady, shiftK: SHIFT_K, tq: engineTorqueAt, ratio: c => GEAR_RATIOS[c],
     g: gearIdx === -1 ? pickGearForSpeed(speed) : gearIdx, gears: GEARS, rpm: c => computeGearRpm(c, speed), idleK,
     base: cfg.shiftBaseK, full: cfg.shiftFullK, coastK: cfg.coastDownshiftK, gap: cfg.kickdownGap, tipMax: AUTO_SHIFT_RPM_MAX, coastMax: AUTO_SHIFT_RPM_MAX,
     liftUp: !sProg(), brakeDown: sProg() });
   newGearIdx = shift.g; shiftCooldown = shift.cooldown;
   ```
   Every option is documented at the top of `car-gearbox.js`. A rule the car doesn't have is left out.
5. The rest as every page: `CarService.startButton`, `CarTune.init`, `CarDyno.tick` each frame with `gearLabel` (drive.html
   reads it), `#fuel-pct`, `#refuel-btn`, `.warning-lights`, `[data-turn]`. Never bind A or D (drive.html steers with them);
   K is Drive, M is D/M.

Then record it ([below](#proving-a-change)) - a new page has no baseline, but the recording shows it drives, shifts and
sounds without errors.

## Proving a change

Everything here is headless and offline: file:// copies of the pages built the way `@raw` serves them (the script list
read from the controller, `tools/carpages/scripts.mjs`), `fetch` / `sendBeacon` / the pad relays stubbed, Chrome muted,
nothing posted. Never point these at a real `/car/{slug}/raw`.

```sh
# the whole proof against the last commit before the change: baseline (old pages + old scripts), now, the old pages with the
# new scripts (the go-live moment), and each shared script taken out (the guard must name it). Exit 1 on any difference.
node tools/carpages/prove.mjs HEAD                  # or a commit / branch; add slugs to prove a few: ... HEAD bmw-320d audi-rs6-avant

# the pieces
node tools/carpages/record.mjs /tmp/a bmw-320d      # record (PAGES=, JS=, CONTROLLER= point it at another tree's files)
node tools/carpages/record.mjs compare /tmp/a /tmp/b   # first differing frame per stream, the first differing audio event
node tools/carpages/gearbox-check.mjs HEAD          # each page's CarGearbox.auto call against its schedule at HEAD, 200,000 random frames
node tools/carpages/cluster.mjs                     # how alike the pages' engine code is (--show fn:applyTraction prints one block per page)
```

What `record.mjs` records: one scripted drive per page (202 s at a fixed 60 fps: ignition, a cold start, free revs into
the limiter, a launch, full throttle up the gears, the overrun, cruise control, part throttle, a kickdown, manual
up / downshifts, braking to a stop, reverse, DSC off, each drive program with a pull and a hard stop, a minute flat out,
engine off). Per frame: every `CarDyno.tick`, `CarService.tick` and `CarTune.tick` (arguments and result), and every 6th
frame a hash of the page's DOM, the lamp classes and the readouts. The sound is recorded through a mock `AudioContext`:
every node made, every connect, every property set and every AudioParam value / `setValueAtTime` / `setTargetAtTime` /
ramp call, with the time - and the samples of every buffer a page renders, as a hash. Plus the saves (POST bodies) and
errors. `Math.random` is seeded and the clock is fake, so two runs of the same code are identical; the comparison is
exact. `EVAL=<expr>` prints a page expression after the drive (e.g. counters in a patched copy of a shared script, to
see which rules a drive reaches).

`prove.mjs` records into `storage/framework/testing/carpages` (gitignored) and keeps the recordings only when a check
fails (or with `KEEP=1`), to dig into with `compare`; `record.mjs` writes wherever you point it. About 5 s and 5 MB a page.

## Going live

The served copies are `storage/app/public/cars/*.html`; `public/js` and the controller are served from the checkout. The
order that never breaks a car:

1. The shared scripts and the controller first (`public/js/car-sound.js`, `public/js/car-gearbox.js`,
   `CarSimController.php`). Old pages ignore them: `prove.mjs` records the old pages with the new scripts and holds them
   to the baseline.
2. Then the pages (`resources/cars/*.html` into `storage/app/public/cars/`). A converted page without its scripts stops at
   load with `car-sound.js didn't load: this car page needs public/js/car-sound.js (window.CarSound)` (or
   `car-gearbox.js`) - the fix is step 1.

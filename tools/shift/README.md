# tools/shift - D-mode tip-in / kickdown downshifts

Every automatic and DCT page asks `CarService.tipIn` (public/js/car-service.js) each frame in D whether to drop gears.
The page passes its own mapped pedal, the pedal's lead over its 0.4 s trend, the mode's `kickdownGap`, its rpm per gear,
full-load torque curve, ratios, upshift line and over-rev ceiling.

- `tipin-check.mjs`: offline asserts on the 320d's numbers, plus a no-hunt sweep (a tip-in at p + 5 % must not upshift
  straight back at p - 5 %). `node tools/shift/tipin-check.mjs`
- `s_shift.mjs`: steps for `../lamps/harness.mjs` (file:// copy, POSTs captured, pad relay stubbed), run in the page's
  default mode. It covers 45 km/h cruise -> 40 % -> 80 %, slow vs fast ramps to 70 %, 20 s cruises at 40 / 70 km/h with
  +-5 % pedal noise, floored from 60 km/h, and 0-100 on W. It prints `RESULT {json}`.
  `node tools/lamps/harness.mjs <page.html> <out dir> tools/shift/s_shift.mjs > <dir>/<tag>-<slug>.log`
- `s_wot.mjs`: pedal pinned at 100 % from a standstill for `WOT_S` s (default 45); prints every gear change and `hunts`
  (a downshift into a gear it upshifted out of < 3 s before). `VMAX_OFF=1` lifts the speed limiter, `TQMUL=1.2` scales
  car-tune's torque (a mild map) so the top gears reach the shift point. The 140i hunted 6/7 at 264 km/h with both set.
- `table.mjs <dir>`: one row per car and tag from those logs (e.g. base vs stage copies of the pages).

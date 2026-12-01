// Offline check of CarService.tipIn (public/js/car-service.js) on three pages' own numbers: the 320d (Comfort map, ZF 8HP,
// B47 curve, converter rpm), the A45 (Comfort, 8G-DCT, M139 curve - the widest upshift map: 1.5k -> 6.2k) and the S 400 d
// (Comfort, 9G-TRONIC, OM656 - nine close ratios on a diesel's narrow band).
// node tools/shift/tipin-check.mjs - prints a few decisions, exits 1 on a failed assert. The no-hunt sweeps, with the pedal
// wobbling +-5 %: (a) a tip-in at p + 5 % never upshifts straight back at p - 5 %; (b) after a tip-in, the pedal that holds
// the same pull in the lower gear (a cruise control easing off), less 5 %, doesn't upshift it; (c) after an upshift, the
// pedal that holds the same pull in the taller gear, plus 5 %, doesn't tip it straight back down (unless that
// pedal is through the kickdown detent).
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const src = readFileSync(new URL('../../public/js/car-service.js', import.meta.url), 'utf8');
const tipIn = new Function(`${/  function tipIn[\s\S]*?\n  }\n/.exec(src)[0]}; return tipIn;`)();
const curve = T => r => { for (let i = 1; i < T.length; i++) if (r <= T[i][0]) return T[i-1][1] + (T[i][1]-T[i-1][1])*(r-T[i-1][0])/(T[i][0]-T[i-1][0]); return T[T.length-1][1]; };

const CARS = {
  '320d': { tq: curve([[0,0],[800,250],[1200,330],[1750,400],[2500,400],[3000,380],[4000,334],[4500,290],[5000,240],[5500,190],[6600,130],[8500,98]]),
    R: [5.000, 3.200, 2.143, 1.720, 1.314, 1.000, 0.822, 0.640], fd: 2.813, wr: 0.330, exp: 1.2, base: 1.6, full: 3.5, max: 5.2, gap: 0.3,
    rpm: (v, p, k) => Math.min(6.4, Math.max(0.6 + p*0.9, v/k + p*0.35)) },
  'a45': { tq: curve([[0,0],[700,190],[1000,230],[1500,290],[2000,350],[2500,400],[3000,435],[3500,455],[4000,475],[4500,488],[5000,500],[5250,500],[5500,494],[6000,476],[6500,455],[6750,438.6],[7000,420],[7200,402],[7500,370],[8000,330]]),
    R: [4.251, 2.981, 1.957, 1.373, 0.997, 0.781, 0.611, 0.483], fd: 3.75, wr: 0.323, exp: 1.3, base: 1.5, full: 6.2, max: 7.0, gap: 0.28,
    rpm: (v, p, k) => Math.min(7.2, v/k) },
  // S 400 d (Comfort, 9G-TRONIC, OM656 curve): nine close ratios on a diesel's narrow band - 1.25k -> 4.2k, the shift at 4.7k
  's400d': { tq: curve([[0,0],[600,300],[800,400],[1000,560],[1200,700],[3200,700],[3400,690],[3600,663],[4000,597],[4400,543],[4800,470],[5200,390],[5600,300]]),
    R: [5.35, 3.24, 2.25, 1.64, 1.21, 1.00, 0.87, 0.72, 0.60], fd: 2.47, wr: 0.345, exp: 1.25, base: 1.25, full: 4.2, max: 4.7, gap: 0.28,
    rpm: (v, p, k) => Math.min(5.2, v/k) },
};
const car = C => {
  const kmh = g => 2*Math.PI*C.wr*60/(C.R[g]*C.fd);
  return (v, raw, lead = 0) => {
    const p = Math.max(0, Math.min(1, raw))**C.exp, floored = raw >= 0.97;
    const rpm = c => C.rpm(v, p, kmh(c)), up = (c, q = p) => Math.min(C.max, floored ? C.max : C.base + q*(C.full - C.base));
    const cap = c => C.tq(rpm(c)*1000)*C.R[c];
    return { p, rpm, up, cap, go: g => tipIn({ g, pedal: p, lead, gap: C.gap, floored, rpm, tq: C.tq, ratio: c => C.R[c], up, max: C.max }) };
  };
};
const raw = (C, p) => p**(1/C.exp);

const d = car(CARS['320d']);
const show = (v, g, r, lead) => { const out = d(v, r, lead).go(g); console.log(`320d ${v} km/h, gear ${g+1}, pedal ${r*100}%${lead ? ` (lead over its trend ${lead})` : ''} -> gear ${out+1}`); return out; };
assert.equal(show(45, 4, 0.4), 4, '40 % holds the tall gear');
const squeeze = show(45, 4, 0.7, 0.13), stab = show(45, 4, 0.8, 0.43);
assert.ok(squeeze < 4, 'a squeeze to 70 % drops');
assert.ok(stab <= squeeze && stab < show(45, 4, 0.8, 0.13), 'a stab drops further than a squeeze');
const kd = show(60, 5, 1);
const hf = c => Math.sqrt(CARS['320d'].R[c + 1]/CARS['320d'].R[c]);
assert.ok(d(60, 1).rpm(kd) < 5.2*hf(kd) && (kd === 0 || d(60, 1).rpm(kd - 1) >= 5.2*hf(kd - 1)), 'floored: the lowest gear half a step under the ceiling');

for (const [name, C] of Object.entries(CARS)) {
  const at = car(C);
  let n = 0;
  for (let v = 10; v <= 160; v++) for (let r = 0.05; r <= 0.9; r += 0.01) for (let g = 1; g < 8; g++) {
    const s = at(v, r), c = s.go(g);
    if (c < g) { // (b) settled to the same pull in gear c, less 5 %: no upshift
      const q = at(v, raw(C, s.p*s.cap(g)/s.cap(c)) - 0.05);
      assert.ok(q.rpm(c) < q.up(c), `${name} hunt (b): ${v} km/h ${g+1} -> ${c+1} at ${Math.round(r*100)} %`); n++;
    }
    const hi = at(v, r + 0.05).go(g), lo = at(v, r - 0.05);
    if (hi < g) { assert.ok(lo.rpm(hi) < lo.up(hi), `${name} hunt (a): ${v} km/h ${g+1} -> ${hi+1}`); n++; }
    if (g < 7 && s.rpm(g) >= s.up(g)) { // (c) the page upshifts g -> g + 1 here; then the pedal rises to the same pull, plus 5 %
      const r2 = raw(C, Math.min(1, s.p*s.cap(g)/s.cap(g + 1))) + 0.05, q = at(v, r2);
      if (r2 < 0.97) assert.ok(q.go(g + 1) >= g + 1, `${name} hunt (c): ${v} km/h ${g+1} -> ${g+2} at ${Math.round(r*100)} %, straight back`); n++;
    }
    // (d) floored: the page upshifts g -> g + 1 at the shift point; the shift's torque cut / drag dips the speed 3 %
    if (g < 7 && at(v, 1).rpm(g) >= at(v, 1).up(g)) { assert.ok(at(v*0.97, 1).go(g + 1) >= g + 1, `${name} hunt (d): floored ${v} km/h ${g+1} -> ${g+2} straight back`); n++; }
  }
  console.log(`${name}: no-hunt sweeps passed (${n} shift cases)`);
}

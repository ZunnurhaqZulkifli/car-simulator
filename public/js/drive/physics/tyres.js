// physics/tyres.js - the car's tyres and steering: grip by weather and tune, the bicycle model (step) and drift mode's slide; steering self-checks. Uses: config, three.
import * as THREE from 'three';
import { CAR } from '../config.js';
// The car rolls on a kinematic bicycle model - no tyre slip, so it pivots like a real one when parking, and turns as
// hard as its grip allows. In drift mode, above 3 m/s going forward, slide() below takes over: tyres that slip
export const WHEELBASE = CAR.wheelbase, MAX_STEER = 0.8;
// drift mode (; or the HUD's switch, or the phone pad): on, the slipping tyres, DSC and the 320d's real friction on a
// wet road; off, the grip model. Off unless switched on - this browser remembers it
export let driftMode = false;
try { driftMode = localStorage.getItem('drive-drift') === '1'; } catch {}
// the car's tyre grip in g (CAR.grip): what full A/D asks of it, the same at any speed as a real road car's - it
// doesn't fade at 130 km/h, so a fast corner still turns in
export const GRIP = (CAR.grip ?? 0.92) * 9.81;
export let wet = 1; export const setWet = v => (wet = v); // the road's share of that in this weather: 1 dry, less wet or in snow (the weather sets it, below)
export let roadMu = 1; export const setRoadMu = v => (roadMu = v); // the road's real friction: 1 dry, 0.65 wet, 0.28 snow (set by the weather too)
// the tyres' friction on this road (g): their grip times the weather's share - or, in drift mode, the drift car's (the
// 320d's) on a wet or snowy road, the road's real friction
// the car's tuned chassis (car-handling.js: its page's Handling tab), relative to its stock one and read every frame -
// as delivered until its page has loaded (and for the self-checks below)
export const HD0 = { front: 1, rear: 1, aeroF: 0, aeroR: 0, cda: 0, response: 1, ratio: 1, kRoll: 1, kPitch: 1, zeta: 1, drop: 0, dh: 0, biasRot: 0, lsd: 0.25, coast: 0.1, wet: 1, stiffF: 1, stiffR: 1 };
export let HD = HD0; export const setHD = v => (HD = v);
// each axle's grip (x the tyres') at u m/s - downforce grows with u² - and what the car corners at: the weaker axle
// limits it (as car-handling.js's own axles)
export function axles(u) {
  const x = (u / 55.6) ** 2, f = HD.front * (1 + HD.aeroF * x), r = HD.rear * (1 + HD.aeroR * x);
  return [f, r, (f + r) / 2 - 0.4 * Math.abs(f - r)];
}
// the road's share of the grip on these tyres: slicks lose far more of it on a wet road than road tyres, winters less
export const tyreWet = () => Math.max(0.1, 1 - (1 - wet) * HD.wet);
export const tyreMu = () => (driftMode && CAR.drift && roadMu < 1 ? roadMu : GRIP / 9.81 * wet) * tyreWet() / wet;
export const roadGrip = (u = 0) => tyreMu() * axles(u)[2];
// the chassis (CAR.chassis: kg, the front's share of the weight, the rear's of the drive, CG height m; a and b the CG to
// each axle, Iz the yaw inertia kg m²) and tyres (a simplified Pacejka curve: B its stiffness, C its shape)
export const CH = { m: 1600, front: 0.5, rear: 1, h: 0.52, ...CAR.chassis };
export const CHASSIS = { ...CH, a: WHEELBASE * (1 - CH.front), b: WHEELBASE * CH.front, Iz: 0.85 * CH.m * WHEELBASE ** 2 * CH.front * (1 - CH.front), B: 23, C: 1.35, track: 1.55 };
// what the loop hands the model each frame - accel: the car page's pull (m/s²), spin: its wheelspin (0-1.5), hb: the
// handbrake, dsc: 1 on, 0.5 DTC / MDM / PSM Sport, 0 off, rear: the drive's rear share - and what it hands back
export const drift = { accel: 0, spin: 0, hb: false, dsc: 1, rear: CHASSIS.rear, cut: 0, held: 0, active: 0, on: false, beta: 0, ay: 0, slide: 0 };

// car.speed (m/s, negative in reverse) comes from the car page's own powertrain; this only steers and moves the car.
// steer: -1..1, already eased in from the keys (steerInput)
export function step(car, steer, dt) {
  if (driftMode && car.speed > 3) return slide(car, steer, dt);
  // speed-sensitive lock: full lock when parking, shrinking with v² so full A/D never pulls more than the road can take
  // (its tuned grip, downforce and all); a sharper setup winds it on quicker
  const u = Math.abs(car.speed), [fA, rA] = axles(u), mu = roadGrip(u);
  const lock = Math.min(MAX_STEER, Math.atan(mu * 9.81 * WHEELBASE / Math.max(car.speed ** 2, 1)));
  car.steer += (steer * lock - car.steer) * Math.min(1, dt * 12 * HD.response);
  // about the middle of the wheelbase (the car's origin): the rear wheels roll where they point instead of sliding
  // out, so the car pivots like a real one at parking speeds; the middle runs beta inside the heading
  const beta = Math.atan(Math.tan(car.steer) / 2), ay = car.speed ** 2 * Math.tan(car.steer) * Math.cos(beta) / WHEELBASE;
  // a tuned rear weaker than its front (or braking further back than stock, less coast lock on a lift) steps the tail
  // out near the limit: the body turns that far into the corner while the car carries on along its path, scrubbing a
  // little speed. Stock (and understeer) it stays in line
  const use = Math.min(1, Math.abs(ay) / (mu * 9.81)), lift = THREE.MathUtils.clamp(-drift.accel / 6, 0, 1);
  const os = fA - rA + lift * (0.25 * (0.1 - HD.coast) + 0.5 * HD.biasRot);
  const slipTo = u > 3 ? Math.sign(ay) * Math.min(0.35, Math.max(0, os) * use * use * 1.4) : 0, was = car.slip || 0;
  car.slip = was + (slipTo - was) * Math.min(1, dt * 3);
  car.heading += car.speed * Math.cos(beta) * Math.tan(car.steer) / WHEELBASE * dt + car.slip - was;
  car.speed -= car.speed * Math.abs(car.slip) * 0.15 * dt;
  car.x += Math.sin(car.heading + beta - car.slip) * car.speed * dt;
  car.z += Math.cos(car.heading + beta - car.slip) * car.speed * dt;
  Object.assign(car, { v: car.speed * Math.tan(beta - car.slip), r: car.speed * Math.cos(beta) * Math.tan(car.steer) / WHEELBASE }); // (for slide() to carry on from)
  Object.assign(drift, { on: false, beta: -car.slip, slide: THREE.MathUtils.clamp((Math.abs(car.slip) - 0.05) / 0.1, 0, 1), ay: 0, cut: 0, active: 0 }); // (no DSC cut left over)
}
// keys are on or off, so the wheel winds on over ~0.25 s (a tap is a small correction, holding is full lock) and
// unwinds twice as fast when let go
export function steerInput(cur, want, dt) {
  const rate = (want !== 0 && want * cur >= 0 ? 4 : 8) * HD.ratio; // (a quick rack winds on faster)
  return cur + Math.sign(want - cur) * Math.min(Math.abs(want - cur), rate * dt);
}

// Above 3 m/s, forwards, a dynamic bicycle model: v (sideways, + left) and r (yaw), with car.speed the forward speed
// the car page sets. Each axle's tyres slip sideways - their grip peaks at ~6° of slip, then slides at 85% of it - the
// load shifts back under power and forward under braking, and what a tyre has left for cornering is what its drive or
// braking hasn't used (the friction circle; ABS keeps the brakes short of locking). Spinning rears (the car page's
// wheelspin) lose side grip along their slip: much at a small angle, which kicks the tail out, little once it's well
// out, so the throttle holds a drift; lifting lets them bite and straighten it. The handbrake locks them.
// Gripping, A/D turn the wheels as far as the road can take at this speed. Sliding (the body more than ~6° off its
// path), the wheels steer from where the front's going: with DSC off (or in DTC / MDM / PSM Sport) hands off holds the
// angle, into the turn adds to it, against it eases it out without flicking past straight - a drifter's hands. With
// DSC on they ease it out, and DSC brakes a wheel against oversteer and trims the drive (then the throttle)
export const tyreCurve = (slip, B) => Math.sin(CHASSIS.C * Math.atan(B * slip)); // side force / its peak
export function slide(car, steer, dt) {
  // the tuned chassis: each axle's grip (downforce grows with speed), the CG height, the brake bias, the diff's lock
  const D = CHASSIS, L = WHEELBASE, g = 9.81, base = tyreMu(), n = Math.ceil(dt / 0.004), h = dt / n, hc = D.h + HD.dh, lsdK = 1 + 0.8 * (HD.lsd - 0.25);
  const lockTo = x => Math.max(-MAX_STEER, Math.min(MAX_STEER, x));
  car.v ??= 0; car.r ??= 0;
  for (let k = 0; k < n; k++) {
    const u = Math.max(car.speed, 0.5), beta = Math.atan2(car.v, u), trail = Math.atan2(car.v + D.a * car.r, u); // (trail: where the front's going)
    const [fA, rA, lat] = axles(u), mu = base * lat, muF = base * fA, muR = base * rA;
    const ar = -Math.atan2(car.v - D.b * car.r, u); // the rears' slip angle: ~0 while they grip, however tight the turn
    // gripping: A/D ask for their share of what the road can take at this speed - the turn's angle plus the tyres'
    // slip at that share - and, steering against the tail's slide, room to as far as it's sliding
    const lock = k => Math.atan(k * mu * g * L / u ** 2) + 0.25 * Math.tan(Math.asin(0.98 * k) / D.C) / D.B;
    const gripping = lockTo(steer * ar < 0 ? steer * (lock(1) + Math.abs(ar)) : Math.sign(steer) * lock(Math.abs(steer)));
    // sliding (the rears past their grip - not the body's angle, which a tight turn at walking pace has too): the
    // front's slip into the turn (into: the way it's turning), from how fast the angle A changes (Adot) against how
    // fast it's asked to - added at up to 1.2 rad/s; let go, held while the rears spin (or the handbrake's on),
    // otherwise eased out in proportion to A
    drift.held += ((drift.hb || drift.spin > 0.05) - drift.held) * Math.min(1, h * 4);
    const into = Math.sign(ar) || 1, A = -into * beta, Adot = -into * (drift.ay / u - car.r), ask = drift.dsc < 1 ? steer * into : -1;
    const want = ask > 0 ? ask * 1.2 : (ask - (drift.dsc < 1 ? 1 - drift.held : 1)) * Math.min(1.2, Math.max(0, A) * 3);
    const sliding = lockTo(trail + into * Math.max(-0.3, Math.min(0.2, 0.06 + 0.5 * (want - Adot))));
    const w = THREE.MathUtils.clamp((Math.abs(ar) - 0.1) / 0.1, 0, 1);
    car.steer += (gripping + (sliding - gripping) * w - car.steer) * Math.min(1, h * 12 * HD.response);
    const ax = drift.accel * (1 - 0.8 * drift.cut * drift.dsc), Fzf = D.m * (g * D.b - ax * hc) / L, Fzr = D.m * (g * D.a + ax * hc) / L;
    // drive split by the drivetrain, braking 65/35 (each axle kept short of locking); asked for more than the rears
    // can carry, the rest spins them
    const rear = drift.rear, bR = 0.35 + HD.biasRot, wantR = drift.hb ? -muR * Fzr : ax > 0 ? rear * D.m * ax : bR * D.m * ax, wantF = ax > 0 ? (1 - rear) * D.m * ax : (1 - bR) * D.m * ax;
    const cap = (F, Fz, m) => Math.max(-0.98 * m * Fz, Math.min(0.98 * m * Fz, F)), Fxr = cap(wantR, Fzr, muR), Fxf = ax < 0 ? Math.max(wantF, -0.85 * muF * Fzf) : cap(wantF, Fzf, muF);
    const spinR = Math.max(drift.spin * rear * lsdK, wantR > 0 ? (wantR - Fxr) / (muR * Fzr) * 2 : 0), spinF = drift.spin * (1 - rear); // (a locked diff keeps both rears spinning)
    const side = (Fx, Fz) => muF * Fz * Math.sqrt(Math.max(0, 1 - (Fx / (muF * Fz)) ** 2)); // the fronts' friction circle
    // the rears' slip, sideways and along: what their drive or braking takes (0.1 at the limit), their spin, or locked
    // by the handbrake - their force lies along it, so in a big slide the drive costs them little side grip
    const af = car.steer - trail, sa = Math.tan(ar);
    const slip = Math.hypot(sa, drift.hb ? 1 : Math.abs(Fxr) / (muR * Fzr) * 0.1 + spinR * 0.25);
    const Fyf = side(Fxf, Fzf) * (1 - Math.min(0.8, spinF * 0.55)) * tyreCurve(af, D.B * 0.8 * HD.stiffF); // (the fronts a little softer: it understeers at the limit)
    const Fyr = slip > 1e-6 ? muR * Fzr * tyreCurve(slip, D.B * HD.stiffR) * sa / slip : 0, cs = Math.cos(car.steer);
    let Mz = D.a * Fyf * cs - D.b * Fyr;
    drift.active = 0;
    if (drift.dsc) { // braking one wheel holds the yaw near what the steering asks for, as far as the road allows - against
      // oversteer (understeer's the driver's to fix); DTC / MDM let it run ~0.3 rad/s past that first
      const most = mu * g / u, rRef = Math.max(-most, Math.min(most, u * Math.tan(car.steer) / L)), err = car.r - rRef, band = 0.03 + (1 - drift.dsc) * 0.3;
      if (Math.abs(err) > band && err * car.r > 0) {
        const top = D.track / 2 * mu * D.m * g / 4, m = Math.max(-top, Math.min(top, (err - Math.sign(err) * (band - 0.03)) * D.Iz * 8 * drift.dsc));
        Mz -= m;
        drift.active = Math.abs(m) / top;
        car.speed -= Math.abs(m) / (D.track / 2) / D.m * h; // (that brake slows it)
      }
    }
    drift.cut += ((drift.active > 0) - drift.cut) * Math.min(1, h * 4); // DSC's power cut, at the engine's pace
    car.v += ((Fyf * cs + Fyr) / D.m - u * car.r) * h;
    car.r += Mz / D.Iz * h;
    car.speed = Math.max(0, car.speed + (car.v * car.r - Fyf * Math.sin(car.steer) / D.m) * h); // a slide scrubs speed
    car.heading += car.r * h;
    car.x += (Math.sin(car.heading) * car.speed + Math.cos(car.heading) * car.v) * h; // forward, and sideways (+ left)
    car.z += (Math.cos(car.heading) * car.speed - Math.sin(car.heading) * car.v) * h;
    Object.assign(drift, { on: true, beta, ay: (Fyf * cs + Fyr) / D.m, slide: THREE.MathUtils.clamp((Math.abs(ar) - 0.1) / 0.15, 0, 1) });
  }
}

// steering self-checks; failures show in the devtools console. Each runs from a fresh state on a dry road, DSC on, in
// drift mode - bar the first, the grip model's
{
  const off = { x: 0, z: 0, heading: 0, speed: 50, steer: 0 }, was = driftMode;
  driftMode = false;
  for (let i = 0; i < 60; i++) step(off, 1, 1 / 60);
  console.assert(off.heading > 0.8 * GRIP / 50 && off.heading < GRIP / 50 && !drift.on, 'drift mode off: full A at 180 km/h should pull GRIP, no slide', off);
  driftMode = true;
  const run = (o, steerOf, secs, set = {}, road = {}) => {
    Object.assign(drift, { accel: 0, spin: 0, hb: false, dsc: 1, rear: CHASSIS.rear, cut: 0, held: 0 }, set);
    [wet, roadMu] = [road.wet ?? 1, road.mu ?? 1];
    const c = { x: 0, z: 0, heading: 0, steer: 0, ...o };
    for (let i = 0; i < secs * 60; i++) step(c, steerOf(i / 60, c), 1 / 60);
    const out = { ...c, beta: Math.atan2(c.v ?? 0, Math.max(c.speed, 0.5)), ay: drift.ay };
    [wet, roadMu] = [1, 1];
    Object.assign(drift, { accel: 0, spin: 0, hb: false, dsc: 1, rear: CHASSIS.rear, cut: 0, held: 0, active: 0, on: false, beta: 0, ay: 0, slide: 0 });
    return out;
  };
  const t = run({ speed: 10 }, () => 1, 0.5);
  console.assert(t.heading > 0 && t.x > 0, 'A should turn left', t);
  // full A at 180 km/h pulls the tyres' grip, no more - half on a road half as grippy; part of A, about its share
  const f = run({ speed: 50 }, () => 1, 2), half = run({ speed: 50 }, () => 1, 2, {}, { wet: 0.5 }), part = run({ speed: 55 }, () => 0.3, 3);
  console.assert(f.ay > 0.8 * GRIP && f.ay < 1.02 * GRIP, 'full A at 180 km/h should pull GRIP, no more', f);
  console.assert(Math.abs(half.ay / f.ay - 0.5) < 0.08, 'on a road half as grippy, half the pull', half);
  const kin = 55 ** 2 * Math.tan(0.3 * Math.atan(GRIP * WHEELBASE / 55 ** 2)) / WHEELBASE;
  console.assert(part.ay > 0.75 * kin && part.ay < 1.25 * kin, 'a third of A at 200 km/h should pull about a third of GRIP', part, kin);
  // full lock at parking speed: the car turns about one fixed point level with its rear axle (as a real one does),
  // R = wheelbase / tan(lock) out to the left - the rear wheels roll round it instead of sliding
  const R = WHEELBASE / Math.tan(MAX_STEER), p = { x: 0, z: 0, heading: 0, speed: 2, steer: MAX_STEER };
  const centre = q => [q.x - Math.sin(q.heading) * WHEELBASE / 2 + Math.cos(q.heading) * R, q.z - Math.cos(q.heading) * WHEELBASE / 2 - Math.sin(q.heading) * R];
  const c0 = centre(p);
  for (let i = 0; i < 300; i++) step(p, 1, 1 / 60);
  console.assert(Math.hypot(centre(p)[0] - c0[0], centre(p)[1] - c0[1]) < 0.1, 'the car should turn about a point level with its rear axle', p);
  for (const kmh of [15, 30]) { // let go after a tight turn, the wheels come back straight
    const back = run({ speed: kmh / 3.6 }, t => t < 1 ? 1 : 0, 2);
    console.assert(Math.abs(back.steer) < 0.02 && Math.abs(back.r) < 0.05, `let go at ${kmh} km/h, it should stop turning`, back);
  }
  let s = 0;
  for (let i = 0; i < 6; i++) s = steerInput(s, 1, 1 / 60);
  console.assert(s > 0.35 && s < 0.45, 'a 0.1 s tap should give about 40% of the lock', s);
  // on snow: full lock with no power understeers; DSC keeps power in a corner in line. The drift car, DSC off: pulling
  // the handbrake into a corner, then hands off on the power, holds a drift; lifting off straightens it
  const snow = { wet: 0.38, mu: 0.28 }, entry = t => t < 0.6;
  const plough = run({ speed: 14 }, () => 1, 2, { dsc: 0 }, snow), held = run({ speed: 14 }, () => 0.6, 3, { accel: 1.2 }, snow); // (with DSC on, its page's traction control holds the spin)
  console.assert(Math.abs(plough.beta) < 0.1, 'full lock on snow should understeer, not spin', plough);
  console.assert(Math.abs(held.beta) < 0.1, 'DSC should keep power in a snowy corner in line', held);
  if (CAR.drift) {
    const go = (t, c) => (Object.assign(drift, { hb: t < 0.5, accel: entry(t) ? 0 : 1.2, spin: entry(t) ? 0 : 1.2 }), c.speed += drift.accel / 60, entry(t) ? 1 : 0); // (its page's pull)
    const drifting = run({ speed: 11 }, go, 4, { dsc: 0 }, snow);
    const lifted = run({ speed: 11 }, (t, c) => (go(t, c), t > 3 && Object.assign(drift, { accel: -0.3, spin: 0 }), entry(t) ? 1 : 0), 5, { dsc: 0 }, snow);
    console.assert(drifting.beta < -0.15 && drifting.beta > -0.8, 'on the power, hands off, the drift should hold', drifting);
    console.assert(Math.abs(lifted.beta) < 0.06, 'lifting off should straighten it', lifted);
  }
  driftMode = was;
}
export function setDriftMode(on) {
  driftMode = on;
  try { localStorage.setItem('drive-drift', on ? '1' : '0'); } catch {}
  driftOnEl.textContent = on ? 'on' : 'off';
}
export const driftOnEl = document.getElementById('drift-on');

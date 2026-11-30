// car/suspension.js - the body on its springs: pitch, roll and bounce (suspension), the steering wheel's and wheels' turn; the camera's yaw and pitch state. Uses: state, input/look, config, physics/tyres, carpage/frame, car/body, three.
import '../world/terrain.js'; // (after its top-level await, as when drive.html was one script)
import * as THREE from 'three';
import { CAR } from '../config.js';
import { WHEELBASE, HD, drift } from '../physics/tyres.js';
import { state } from '../state.js';
import { body } from './body.js';
import { PITCH } from '../input/look.js';
import { carPage } from '../carpage/frame.js';
export const pumpEl = document.getElementById('pump'), rollersEl = document.getElementById('rollers');
export let camYaw = state.heading, camPitch = PITCH, wheelSpin = 0, steerIn = 0; export const setCamYaw = v => (camYaw = v), setCamPitch = v => (camPitch = v), setWheelSpin = v => (wheelSpin = v), setSteerIn = v => (steerIn = v);
export const tilt = { pitch: 0, roll: 0 };
export const AXLE = CAR.track ? WHEELBASE / 2 : 1.38, TRACK2 = (CAR.track ?? 1.6) / 2; // where the ground's read: under the axles and the wheels (a car's ~2.76 x 1.6, a truck's own)
// the body on its springs: it squats pulling away, dives under braking, leans out of a corner, and rocks as it settles.
// Where it heads is the load transfer (g) times a gradient (°/g); a spring-damper takes it there. Firmer, so less lean and
// quicker: CAR.stiff, the chassis setting (soft 0 to firm 2: M Chassis, EDC, the Porsche's drive mode), and the Handling
// tab's springs (pitch, bounce), springs + bars (roll), dampers and ride height; worn dampers let it bounce
export const sprung = { pitch: 0, roll: 0, vPitch: 0, vRoll: 0, accel: 0, speed: 0, side: 0 }, BODY_PIVOT = new THREE.Vector3(0, CAR.tyreR ?? 0.35, 0), bodyOff = new THREE.Vector3();
export const X_AXIS = new THREE.Vector3(1, 0, 0), Y_AXIS = new THREE.Vector3(0, 1, 0), steerQ = new THREE.Quaternion(), eyeQ = new THREE.Quaternion();
export function suspension(dt) {
  const firm = carPage.chassis >= 0 ? carPage.chassis : 1, kBase = (CAR.stiff ?? 1) * (1 + 0.22 * firm);
  const k = kBase * HD.kPitch, kRoll = kBase * HD.kRoll;
  const zeta = (0.3 + 0.12 * firm) * HD.zeta * (1 - 0.5 * carPage.dampers / 100); // of critical damping
  const w = 2 * Math.PI * 1.3 * Math.sqrt(k); // the body's bounce, ~1.3 Hz on a saloon
  // the speed's change, eased: a hit or the handbrake lurches it too
  sprung.accel += ((state.speed - sprung.speed) / dt - sprung.accel) * (1 - Math.exp(-dt * 12));
  sprung.speed = state.speed;
  const side = sprung.side = drift.on ? drift.ay : state.speed ** 2 * Math.tan(state.steer) * Math.cos(Math.atan(Math.tan(state.steer) / 2)) / WHEELBASE; // m/s² towards the left
  const pitchTo = THREE.MathUtils.clamp(-2.2 / Math.sqrt(k) * sprung.accel / 9.81, -4, 4) * Math.PI / 180; // nose down + (the wheelbase is longer than the track)
  const rollTo = THREE.MathUtils.clamp(3.2 / kRoll * side / 9.81, -5, 5) * Math.PI / 180;     // left side up +
  for (let n = Math.ceil(dt / 0.005), h = dt / n; n--;) { // short steps: the stiff springs would overshoot a long frame
    sprung.vPitch += (w * w * (pitchTo - sprung.pitch) - 2 * zeta * w * sprung.vPitch) * h;
    sprung.pitch += sprung.vPitch * h;
    sprung.vRoll += (w * w * (rollTo - sprung.roll) - 2 * zeta * w * sprung.vRoll) * h;
    sprung.roll += sprung.vRoll * h;
  }
  body.rotation.set(sprung.pitch, 0, sprung.roll); // about BODY_PIVOT, the wheel centres' height
  body.position.copy(BODY_PIVOT).sub(bodyOff.copy(BODY_PIVOT).applyEuler(body.rotation));
  body.position.y -= HD.drop; // lowered over its wheels
  body.updateWorldMatrix(true, false); // for the exhaust and the driver's eye this frame
}

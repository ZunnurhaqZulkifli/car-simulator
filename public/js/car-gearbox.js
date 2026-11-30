// public/js/car-gearbox.js - window.CarGearbox: the automatic's shift schedule the car pages share (D / S / auto mode).
//
// Owns: CarGearbox.auto(s) - one frame of the schedule, the gear to be in. In order, the first rule that fires wins:
//   standstill   stopped with the pedal up, it waits in s.stopGear (only if the car sets one)
//   tip-in       CarService.tipIn: the pedal asks for more than this gear can give -> down one or several (a kickdown)
//   upshift      the revs reach the upshift line: the floored pedal's shift point (s.shiftK), else base -> full with
//                the pedal (capped at s.lineCap), the whole line capped at s.upCap
//   vmax         at the top-speed limiter it takes the next gear once that one still turns s.vmaxRpm (if the car has it)
//   lift-off up  economy: pedal up for 0.5 s, not braking, the next gear still above the coast-downshift line + 0.35k
//   coast down   pedal up for the program's delay and the revs below its coast-downshift line, if the lower gear allows
//   brake down   a sporty program brakes into a corner on the box: braking past s.brakeAt it takes a lower gear early
//   Each rule that fires sets the shift cooldown from s.cd. Past the standstill rule, nothing fires while a cooldown
//   runs; a dyno run (CarDyno.on) skips the tip-in, an armed one (CarDyno.hold) holds the gear.
// Reads: only what the page hands it this frame (s, below), and CarService.tipIn / CarDyno.on / CarDyno.hold.
// Calls: CarService.tipIn (only when the cooldown is over and no dyno run is on), the page's rpm / tq / ratio functions.
// Not here: which gear it picks coming out of P / N (the page passes s.g), manual / paddles, what a shift does to the
//   torque, revs and sound - those stay on the car page, as does every number (the car's GEARBOX settings and programs).
// Which pages use it and with which options: docs/CAR-PAGES.md. Prove a change here with tools/carpages/prove.mjs (the
//   drives) and gearbox-check.mjs (every page's schedule on random frames).
(function () {
  'use strict';

  // s: {
  //   g          the gear it's in (the page's pick coming out of P / N)
  //   speed      km/h        pedal  the mapped pedal 0..1      floored  through the kickdown detent (the raw pedal >= 0.97)
  //   lead       the pedal's lead over its slow trend (how sudden a stab is)      braking  0..100
  //   cooldown   s left of the last shift's settle window      zeroT  s the pedal has been shut      coastReady  zeroT past the program's delay
  //   gears      how many forward gears      shiftK  [g] the floored shift point (krpm)
  //   rpm(g), tq(rpm), ratio(g)   the page's own: krpm in gear g at this speed, the torque curve, gear ratio
  //   base, full, coastK, gap      the shift program: upshift krpm at a light / full pedal, coast-downshift krpm, tip-in stab gap
  //   tipMax     the highest krpm a tip-in may land on      coastMax  the highest krpm a coast downshift may land on
  //   upCap      cap on the upshift line (Infinity: none)   lineCap  cap on its part-pedal part only (Infinity: none)
  //   idleK      floor on the current revs (-Infinity: none)
  //   tipOff     no tip-in this frame                        stopGear  the gear it waits in at a standstill (null: no rule)
  //   minGear    the lowest gear a coast downshift goes to   liftUp  lift-off upshifts allowed (the program's economy)
  //   vmaxUp     at the limiter (the vmax rule)              vmaxRpm  the next gear must still turn more than this
  //   brakeDown  the program brakes on the box               brakeAt  braking past this   brakeMax  the lower gear's krpm at most
  //   cd         cooldowns (s) per rule: { tip, up, vmax, lift, coast, brake }
  // } -> { g, cooldown }
  function auto(s){
    const { speed, pedal, floored, braking, zeroT, coastReady, gears, shiftK, rpm, base, full, coastK, cd } = s;
    const upCap = s.upCap ?? Infinity, lineCap = s.lineCap ?? Infinity, idleK = s.idleK ?? -Infinity, minGear = s.minGear ?? 0;
    let g = s.g, cooldown = s.cooldown;
    const upK = (c, p = pedal) => Math.min(upCap, floored ? shiftK[c] : Math.min(lineCap, base + p*(full - base)));
    const tipG = cooldown <= 0 && !CarDyno.on && !s.tipOff ? CarService.tipIn({ g, pedal, lead: s.lead, gap: s.gap,
      floored, rpm, tq: s.tq, ratio: s.ratio, up: upK, max: s.tipMax }) : g;
    if(s.stopGear != null && speed <= 0.4 && pedal < 0.02) g = s.stopGear;
    else if(tipG !== g){ g = tipG; cooldown = cd.tip; }
    else if(cooldown <= 0 && !CarDyno.hold){ // a dyno run armed holds the gear for the pull
      const curRpm = Math.max(rpm(g), idleK);
      if(pedal > 0.02 && curRpm >= upK(g) && g < gears-1){ g++; cooldown = cd.up; }
      else if(s.vmaxUp && g < gears-1 && rpm(g+1) > s.vmaxRpm){ g++; cooldown = cd.vmax; }
      else if(s.liftUp && pedal <= 0.02 && zeroT >= 0.5 && !braking && g < gears-1 && rpm(g+1) >= coastK + 0.35){ g++; cooldown = cd.lift; }
      else if(g > minGear && coastReady && curRpm < coastK && rpm(g-1) <= s.coastMax){ g--; cooldown = cd.coast; }
      else if(s.brakeDown && braking > s.brakeAt && g > 0 && rpm(g-1) <= s.brakeMax){ g--; cooldown = cd.brake; }
    }
    return { g, cooldown };
  }

  window.CarGearbox = { auto };
})();

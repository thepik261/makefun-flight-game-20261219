// Flight model: throttle, pitch, bank, stall, fuel, hull, gear, landing and crash judgement.
import { PLANE, RUNWAY, clamp, wrapAngle } from './config.js';
import { terrainHeight, onRunway } from './world.js';

export function freshAircraft() {
  return {
    x: 0, y: RUNWAY.elevation + 3, z: -640, heading: 0, pitch: 0, bank: 0,
    speed: 0, throttle: 0, verticalSpeed: 0, fuel: 100, hull: 100,
    gearDown: true, flaps: false, onGround: true, airborneOnce: false,
    propAngle: 0, buffet: 0, gForce: 1,
  };
}
export function airborneStart() {
  const a = freshAircraft();
  Object.assign(a, { x: -350, y: 360, z: -2350, heading: 0.16, speed: 96, throttle: 0.66, gearDown: false, onGround: false, airborneOnce: true });
  return a;
}

export function stepAircraft(a, input, dt) {
  a.propAngle = (a.propAngle + dt * (6 + a.throttle * 55)) % (Math.PI * 2);
  if (input.throttleUp) a.throttle = clamp(a.throttle + dt * 0.55, 0, 1);
  if (input.throttleDown) a.throttle = clamp(a.throttle - dt * 0.55, 0, 1);
  if (a.fuel <= 0) a.throttle = 0;
  a.fuel = clamp(a.fuel - PLANE.fuelBurnPerSecond * a.throttle * dt * (a.onGround ? 0.35 : 1), 0, 100);

  const authority = clamp(a.speed / 70, 0.25, 1.15);
  if (!a.onGround) {
    const targetBank = clamp(input.roll, -1, 1) * 0.95;
    a.bank += clamp(targetBank - a.bank, -dt * 2.4, dt * 2.4);
    a.pitch = clamp(a.pitch + input.pitch * PLANE.pitchRate * authority * dt, -0.62, 0.55);
    if (!input.pitch) a.pitch += clamp(-a.pitch * 0.35 * dt, -dt, dt); // gentle self-levelling
    a.heading = wrapAngle(a.heading + Math.sin(a.bank) * PLANE.turnRate * authority * dt + input.rudder * 0.16 * dt);
    a.gForce = 1 / Math.max(0.42, Math.cos(a.bank));
  } else {
    a.bank *= Math.max(0, 1 - dt * 6);
    a.heading = wrapAngle(a.heading + input.rudder * clamp(a.speed / 40, 0, 1) * 0.35 * dt);
    a.gForce = 1;
  }

  const drag = 0.0016 * a.speed * a.speed + (a.gearDown ? 2.2 : 0) + (a.flaps ? 3.4 : 0) + (input.brake ? 14 : 0);
  const thrust = a.throttle * 34;
  const gravity = Math.sin(a.pitch) * PLANE.gravityDrag;
  a.speed = clamp(a.speed + (thrust - drag - gravity) * dt, 0, PLANE.maxSpeed + 30);

  const stallAt = PLANE.stallSpeed - (a.flaps ? 7 : 0);
  const stalled = !a.onGround && a.speed < stallAt;
  a.buffet = stalled ? Math.min(1, a.buffet + dt * 3) : Math.max(0, a.buffet - dt * 2.5);
  if (stalled) a.pitch = clamp(a.pitch - dt * 0.5, -0.62, 0.55); // nose drops, as it should

  const forward = Math.cos(a.pitch) * a.speed;
  a.x += Math.sin(a.heading) * forward * dt * 1.55;
  a.z += Math.cos(a.heading) * forward * dt * 1.55;
  a.verticalSpeed = Math.sin(a.pitch) * a.speed * 1.55 - (stalled ? (stallAt - a.speed) * 1.1 : 0);
  a.y += a.verticalSpeed * dt;

  const ground = Math.max(terrainHeight(a.x, a.z), 0);
  const events = [];
  if (a.y <= ground + 3) {
    const sink = -a.verticalSpeed;
    const aligned = Math.abs(wrapAngle(a.heading - RUNWAY.heading)) < 0.22 || Math.abs(wrapAngle(a.heading - RUNWAY.heading - Math.PI)) < 0.22;
    if (onRunway(a.x, a.z) && a.gearDown && aligned && sink < 26 && Math.abs(a.bank) < 0.3) {
      if (!a.onGround) events.push({ type: 'touchdown', sink, speed: a.speed, centre: Math.abs(a.x - RUNWAY.x) });
      a.y = RUNWAY.elevation + 3; a.onGround = true; a.pitch = Math.max(0, a.pitch - dt * 1.5);
      if (input.brake) a.speed = Math.max(0, a.speed - dt * 16);
      if (a.speed < 6) { a.fuel = clamp(a.fuel + dt * 9, 0, 100); a.hull = clamp(a.hull + dt * 4, 0, 100); } // refuel & patch up
    } else if (!a.onGround) {
      const water = ground <= 1;
      const gentle = sink < 12 && a.speed < 62 && Math.abs(a.bank) < 0.25;
      if (gentle && !water && a.gearDown) {
        events.push({ type: 'roughLanding', sink });
        a.hull = clamp(a.hull - 18, 0, 100);
        a.y = ground + 3; a.onGround = true; a.speed *= 0.55;
      } else {
        events.push({ type: 'crash', water, sink, gearDown: a.gearDown });
        a.y = ground + 3; a.onGround = true; a.speed = 0; a.hull = 0;
      }
    } else {
      a.y = ground + 3;
    }
  } else if (a.y > ground + 14) {
    if (a.onGround && a.speed > stallAt) { events.push({ type: 'takeoff' }); a.airborneOnce = true; }
    a.onGround = false;
  }
  if (a.onGround && a.speed > stallAt + 8 && input.pitch > 0.2) a.y += dt * 26; // rotate
  a.x = clamp(a.x, -15000, 15000); a.z = clamp(a.z, -15000, 15000);
  a.y = Math.min(a.y, 2400);
  return { events, stalled };
}

export function landingGrade(sink, centreOffset) {
  if (sink < 4 && centreOffset < 14) return { label: 'Feather landing', bonus: 900 };
  if (sink < 8 && centreOffset < 28) return { label: 'Smooth landing', bonus: 600 };
  if (sink < 15) return { label: 'Firm arrival', bonus: 320 };
  return { label: 'Heavy touchdown', bonus: 120 };
}

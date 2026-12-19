// Lantern Skimmer — game loop, states (title / flying / paused / ended) and demo shot setups.
import { VIEW, SKIES, pad3, headingDeg } from './config.js';
import { RINGS } from './world.js';
import { airborneStart, stepAircraft } from './aircraft.js';
import { freshSortie, checkRing, finishLanding, nextObjective, stepParticles, toast, burst } from './missions.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { makeCamera, drawSky, drawSea, drawIslands, drawGroundUnderCamera, drawTreesAndBoats, drawRunway, drawBuildings, drawRings, drawClouds, drawParticles } from './render.js';
import { drawChasePlane, drawCockpit } from './plane-art.js';
import { drawHud, drawStartScreen, drawEndScreen, drawPause, drawHelp } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width; canvas.height = VIEW.height;
const audio = createAudio();
const shot = new URLSearchParams(location.search).get('shot');

let plane, sortie, state, cockpit, skyName, endReason, warnCooldown;
function reset(toTitle) {
  plane = airborneStart();
  sortie = freshSortie();
  state = toTitle ? 'title' : 'flying';
  cockpit = false; skyName = 'morning'; endReason = ''; warnCooldown = 0;
}
reset(true);

function applyShot(n) {
  reset(false);
  sortie.elapsed = 96;
  if (n === '1') { // Cover: chase view, gold ring ahead, Lantern Field and harbour below.
    Object.assign(plane, { x: -650, y: 400, z: 150, heading: 0.30, pitch: 0.02, bank: -0.12, speed: 104, throttle: 0.68, fuel: 86 });
    sortie.score = 0; sortie.message = 'Thread the gold ring ahead';
  } else if (n === '2') { // Cockpit: lit instruments, ring framed in the windshield.
    cockpit = true; skyName = 'midday';
    Object.assign(plane, { x: 1250, y: 410, z: 3500, heading: 0.816, pitch: 0.05, bank: 0.22, speed: 112, throttle: 0.74, fuel: 71 });
    sortie.ringIndex = 1; RINGS[0].done = true; sortie.ringScores = [1420]; sortie.score = 1420; sortie.elapsed = 74;
  } else if (n === '3') { // Ring moment at sunset: hard bank, confetti, centre bonus toast.
    skyName = 'sunset';
    Object.assign(plane, { x: 4680, y: 545, z: 2920, heading: 2.15, pitch: -0.06, bank: 0.58, speed: 121, throttle: 0.8, fuel: 58 });
    sortie.ringIndex = 3; [0, 1, 2].forEach((i) => { RINGS[i].done = true; });
    sortie.ringScores = [1420, 1310, 1475]; sortie.score = 4205; sortie.elapsed = 188;
    burst(sortie, 4300, 560, 3300, '#ffc845');
    toast(sortie, '+1475 · dead centre!', 'gold');
    sortie.toasts[0].born = sortie.elapsed - 0.4;
  } else if (n === '4') { // Final approach at dusk: runway lights, gear down, all rings done.
    skyName = 'dusk';
    Object.assign(plane, { x: 540, y: 215, z: -1780, heading: -0.17, pitch: -0.045, bank: 0.05, speed: 74, throttle: 0.34, fuel: 34, gearDown: true, flaps: true });
    RINGS.forEach((ring) => { ring.done = true; });
    sortie.ringIndex = RINGS.length; sortie.phase = 'land';
    sortie.ringScores = [1420, 1310, 1475, 1280, 1390, 1245, 1410, 1360];
    sortie.score = 10890; sortie.elapsed = 352;
    toast(sortie, 'Final leg: land at Lantern Field', 'teal');
    sortie.toasts[0].born = sortie.elapsed - 0.6;
  }
}
if (shot) {
  applyShot(shot);
  document.body.style.padding = '0';
  document.getElementById('hint').style.display = 'none';
  canvas.style.border = 'none'; canvas.style.borderRadius = '0';
}

const input = createInput(canvas, (action) => {
  audio.unlock();
  if (action === 'confirm' && state === 'title') { reset(false); toast(sortie, 'Thread the gold ring ahead', 'teal'); }
  else if (action === 'gear' && state === 'flying') { plane.gearDown = !plane.gearDown; toast(sortie, plane.gearDown ? 'Gear down' : 'Gear up', 'teal'); }
  else if (action === 'flaps' && state === 'flying') { plane.flaps = !plane.flaps; toast(sortie, plane.flaps ? 'Flaps down' : 'Flaps up', 'teal'); }
  else if (action === 'camera') cockpit = !cockpit;
  else if (action === 'pause' && (state === 'flying' || state === 'paused')) state = state === 'flying' ? 'paused' : 'flying';
  else if (action === 'help') state = state === 'help' ? 'flying' : state === 'flying' || state === 'paused' ? 'help' : state;
  else if (action === 'mute') toast(sortie, audio.toggleMute() ? 'Sound off' : 'Sound on', 'teal');
  else if (action === 'restart') reset(false);
});

let last = performance.now(), time = 0, stalled = false;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (shot) { render(3.2); return; } // frozen, deterministic demo frame for screenshots
  time += dt;
  if (state === 'title') {
    // Attract mode: the Skimmer circles Lantern Isle behind the title.
    plane.heading += dt * 0.14; plane.bank = 0.34; plane.pitch = 0.02; plane.speed = 98; plane.throttle = 0.62;
    plane.x += Math.sin(plane.heading) * 150 * dt; plane.z += Math.cos(plane.heading) * 150 * dt;
    plane.y = 380 + Math.sin(time * 0.4) * 26; plane.propAngle += dt * 40;
  } else if (state === 'flying') {
    sortie.elapsed += dt;
    const previous = { x: plane.x, y: plane.y, z: plane.z };
    const result = stepAircraft(plane, input.read(), dt);
    stalled = result.stalled;
    const ringEvent = checkRing(sortie, plane, previous);
    if (ringEvent?.type === 'ring') audio.ring(ringEvent.accuracy);
    if (ringEvent?.type === 'miss') audio.miss();
    for (const event of result.events) {
      if (event.type === 'touchdown') {
        audio.touchdown();
        if (sortie.phase === 'land' && event.speed < 78) {
          const landing = finishLanding(sortie, event.sink, event.centre, plane.fuel);
          endReason = `${landing.label} on Lantern Field. The lanterns are lit for you.`;
          state = 'ended'; audio.fanfare();
        } else toast(sortie, 'Touchdown — roll out, refuel, take off again', 'teal');
      } else if (event.type === 'roughLanding') {
        toast(sortie, 'Rough landing — hull damaged', 'amber'); audio.crash();
      } else if (event.type === 'crash') {
        sortie.phase = 'crashed'; state = 'ended'; audio.crash();
        endReason = event.water ? 'You ditched in the swell. The harbour boat fishes you out.'
          : !event.gearDown ? 'Belly landing on rough ground. Gear down next time (G).'
          : 'Too fast, too steep. The Skimmer folds a wing.';
      } else if (event.type === 'takeoff') toast(sortie, 'Airborne', 'teal');
    }
    if (plane.hull <= 0 && state === 'flying') { sortie.phase = 'crashed'; state = 'ended'; endReason = 'The hull gives up. Sortie lost.'; }
    warnCooldown -= dt;
    if ((stalled || plane.fuel < 18) && warnCooldown <= 0) { audio.warn(); warnCooldown = 1.6; }
    stepParticles(sortie, dt);
  }
  audio.update(plane.throttle, plane.speed, state === 'flying');
  render(time);
}
function render(t) {
  const sky = SKIES[skyName];
  const cam = makeCamera(plane, cockpit);
  drawSky(ctx, sky, cam, t);
  drawSea(ctx, sky, cam, t);
  drawIslands(ctx, cam);
  drawGroundUnderCamera(ctx, cam);
  drawRunway(ctx, cam, t);
  drawBuildings(ctx, cam, t);
  drawTreesAndBoats(ctx, cam);
  drawRings(ctx, cam, sortie.phase === 'rings' ? sortie.ringIndex : -1, t);
  drawParticles(ctx, cam, sortie.particles);
  drawClouds(ctx, sky, cam, t);
  if (cockpit) drawCockpit(ctx, plane, `${pad3(headingDeg(plane.heading))}°`);
  else if (state !== 'title') drawChasePlane(ctx, plane, t);
  else drawChasePlane(ctx, plane, t);
  if (state === 'title') drawStartScreen(ctx, t);
  else {
    drawHud(ctx, plane, sortie, nextObjective(sortie), stalled, t, cockpit);
    if (state === 'paused') drawPause(ctx);
    if (state === 'help') drawHelp(ctx);
    if (state === 'ended') drawEndScreen(ctx, sortie, plane, sortie.phase === 'crashed', endReason);
  }
}
requestAnimationFrame(frame);

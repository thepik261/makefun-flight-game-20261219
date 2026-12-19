// Sortie logic: ring threading with centre accuracy, scoring, toasts, final grade.
import { MISSION, clamp } from './config.js';
import { RINGS } from './world.js';
import { landingGrade } from './aircraft.js';

export function freshSortie() {
  for (const ring of RINGS) ring.done = false;
  return {
    phase: 'rings', // rings -> land -> done | crashed
    ringIndex: 0, score: 0, ringScores: [], startedAt: 0, elapsed: 0,
    toasts: [], particles: [], message: 'Thread the gold ring ahead', messageUntil: 0,
    landing: null, grade: null, bestCentre: 0,
  };
}
export function toast(sortie, text, tone = 'gold') {
  sortie.toasts.push({ text, tone, born: sortie.elapsed });
  if (sortie.toasts.length > 4) sortie.toasts.shift();
}
export function burst(sortie, x, y, z, colour) {
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * Math.PI * 2, v = 18 + Math.random() * 55;
    sortie.particles.push({ x, y, z, vx: Math.cos(a) * v, vy: (Math.random() - 0.3) * 60, vz: Math.sin(a) * v, life: 1, colour });
  }
}
export function stepParticles(sortie, dt) {
  for (const p of sortie.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 55 * dt; p.life -= dt * 0.8; }
  sortie.particles = sortie.particles.filter((p) => p.life > 0);
  sortie.toasts = sortie.toasts.filter((t) => sortie.elapsed - t.born < 3.4);
}

// A ring counts when the aircraft crosses its plane inside the hoop; accuracy pays.
export function checkRing(sortie, plane, previous) {
  if (sortie.phase !== 'rings') return null;
  const ring = RINGS[sortie.ringIndex];
  if (!ring) return null;
  const axis = { x: Math.sin(ring.dir), z: Math.cos(ring.dir) };
  const before = (previous.x - ring.x) * axis.x + (previous.z - ring.z) * axis.z;
  const after = (plane.x - ring.x) * axis.x + (plane.z - ring.z) * axis.z;
  if (before === 0 || Math.sign(before) === Math.sign(after)) return null;
  const t = Math.abs(before) / (Math.abs(before) + Math.abs(after));
  const cx = previous.x + (plane.x - previous.x) * t;
  const cy = previous.y + (plane.y - previous.y) * t;
  const cz = previous.z + (plane.z - previous.z) * t;
  const offset = Math.hypot(cx - ring.x, cy - ring.y, cz - ring.z);
  if (offset > ring.radius) {
    toast(sortie, `Missed ${ring.label} — circle back`, 'amber');
    return { type: 'miss', ring };
  }
  const accuracy = clamp(1 - offset / ring.radius, 0, 1);
  const points = MISSION.ringScore + Math.round(MISSION.centerBonus * accuracy * accuracy);
  sortie.score += points;
  sortie.ringScores.push(points);
  sortie.bestCentre = Math.max(sortie.bestCentre, accuracy);
  ring.done = true;
  burst(sortie, ring.x, ring.y, ring.z, accuracy > 0.8 ? '#ffc845' : '#2ee6c8');
  toast(sortie, accuracy > 0.8 ? `+${points} · dead centre!` : `+${points} · ${ring.label}`, 'gold');
  sortie.ringIndex += 1;
  if (sortie.ringIndex >= RINGS.length) {
    sortie.phase = 'land';
    sortie.message = 'All rings threaded — land on Lantern Field (gear down: G)';
    toast(sortie, 'Final leg: land at Lantern Field', 'teal');
  } else {
    sortie.message = `Next: ${RINGS[sortie.ringIndex].label}`;
  }
  return { type: 'ring', ring, points, accuracy };
}

export function finishLanding(sortie, sink, centreOffset, fuelLeft) {
  const grade = landingGrade(sink, centreOffset);
  const timeBonus = Math.max(0, Math.round((MISSION.parSeconds - sortie.elapsed) * 4));
  const fuelBonus = Math.round(fuelLeft * 6);
  sortie.landing = { ...grade, timeBonus, fuelBonus };
  sortie.score += MISSION.landingScore + grade.bonus + timeBonus + fuelBonus;
  sortie.phase = 'done';
  sortie.grade = sortie.score >= 13500 ? 'S' : sortie.score >= 11500 ? 'A' : sortie.score >= 9500 ? 'B' : 'C';
  return sortie.landing;
}
export const nextObjective = (sortie) =>
  sortie.phase === 'rings' ? RINGS[sortie.ringIndex] : sortie.phase === 'land' ? { x: 0, y: 90, z: 0, label: 'Lantern Field' } : null;

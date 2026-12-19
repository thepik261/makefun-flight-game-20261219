// The archipelago: islands, Lantern Field runway, courier rings, clouds, trees, harbour buildings.
import { RUNWAY, seededRandom, clamp } from './config.js';

export const ISLANDS = [
  { name: 'Lantern Isle', x: 0, z: 0, r: 2700, h: 310, seed: 11 },
  { name: 'Turtleback', x: -4300, z: 2600, r: 1900, h: 470, seed: 23 },
  { name: 'Gullspire', x: 4600, z: 3200, r: 1650, h: 640, seed: 37 },
  { name: 'Palm Hook', x: 5200, z: -2400, r: 2100, h: 280, seed: 41 },
  { name: 'Ember Cone', x: -5200, z: -3100, r: 1750, h: 720, seed: 53 },
  { name: 'Sister Cay', x: 900, z: 6400, r: 1500, h: 220, seed: 67 },
  { name: 'Far Lantern', x: -1500, z: -6800, r: 1800, h: 380, seed: 71 },
  { name: 'Mistral Rock', x: 7600, z: 800, r: 1250, h: 540, seed: 83 },
  { name: 'Low Shoal', x: -7800, z: 900, r: 1400, h: 170, seed: 97 },
];

// Ring route: a courier loop that teaches climbing, banking and descending in turn.
export const RINGS = [
  { x: 350, y: 330, z: 2400, dir: 0.12, label: 'Harbour Gate' },
  { x: 2100, y: 430, z: 4300, dir: 0.85, label: 'Gullspire Climb' },
  { x: 4300, y: 560, z: 3300, dir: 1.75, label: 'Spire Thread' },
  { x: 5400, y: 360, z: 600, dir: 2.65, label: 'Palm Hook Dive' },
  { x: 3900, y: 300, z: -2600, dir: 3.45, label: 'South Swell' },
  { x: 600, y: 380, z: -4300, dir: 4.15, label: 'Far Lantern Turn' },
  { x: -2900, y: 470, z: -3300, dir: 4.95, label: 'Ember Shoulder' },
  { x: -2600, y: 340, z: -600, dir: 5.75, label: 'Homebound Gate' },
].map((ring, i) => ({ ...ring, index: i, radius: 86, done: false }));

export function islandHeight(island, x, z) {
  const dx = x - island.x, dz = z - island.z;
  const d = Math.hypot(dx, dz);
  if (d >= island.r) return 0;
  const t = d / island.r;
  // Lumpy cone: a couple of seeded harmonics keep silhouettes from looking stamped out.
  const lump = 1 + 0.16 * Math.sin(Math.atan2(dz, dx) * 3 + island.seed) + 0.09 * Math.sin(Math.atan2(dz, dx) * 7 + island.seed * 2);
  return island.h * Math.pow(Math.cos(t * Math.PI / 2), 1.35) * lump;
}

export function terrainHeight(x, z) {
  let h = 0;
  for (const island of ISLANDS) h = Math.max(h, islandHeight(island, x, z));
  // Flatten the Lantern Field plateau so the runway sits on honest ground.
  const dx = Math.abs(x - RUNWAY.x), dz = Math.abs(z);
  const margin = Math.max(dx - 320, dz - 1500); // flat airfield + approach corridor
  if (margin < 700) {
    const t = clamp(1 - Math.max(margin, 0) / 700, 0, 1);
    const blend = t * t * (3 - 2 * t);
    h = h * (1 - blend) + RUNWAY.elevation * blend;
  }
  return h;
}

export const onRunway = (x, z) =>
  Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth && z >= RUNWAY.zFrom && z <= RUNWAY.zTo;

const rand = seededRandom(20261219);
export const CLOUDS = Array.from({ length: 90 }, () => ({
  x: (rand() - 0.5) * 26000, y: 980 + rand() * 720, z: (rand() - 0.5) * 26000,
  scale: 260 + rand() * 560, puffs: 5 + Math.floor(rand() * 5), seed: rand() * 10,
}));
export const TREES = [];
for (const island of ISLANDS) {
  const r = seededRandom(island.seed * 977);
  for (let i = 0; i < 260; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * island.r * 0.86;
    const x = island.x + Math.cos(a) * d, z = island.z + Math.sin(a) * d;
    const y = terrainHeight(x, z);
    if (y > 26 && y < island.h * 0.72 && !onRunway(x, z) && Math.abs(x) > 130) {
      TREES.push({ x, y, z, size: 15 + r() * 22, tone: r() });
    }
  }
}
export const BUILDINGS = [
  { x: -210, z: -420, w: 90, d: 70, h: 52, roof: '#b8543f', wall: '#f2e3c2', label: 'Courier Hall' },
  { x: -250, z: -180, w: 70, d: 120, h: 40, roof: '#3f6d8e', wall: '#e8ddc8', label: 'Hangar 1' },
  { x: 215, z: 60, w: 64, d: 64, h: 118, roof: '#274b63', wall: '#f6ecd4', label: 'Tower' },
  { x: 240, z: 330, w: 110, d: 66, h: 44, roof: '#c46a3a', wall: '#efe0bd', label: 'Fuel Depot' },
  { x: -230, z: 520, w: 84, d: 60, h: 38, roof: '#4a7a5c', wall: '#f2e8d0', label: 'Lantern Works' },
  { x: 300, z: -560, w: 58, d: 58, h: 66, roof: '#8e4a5c', wall: '#f6ecd4', label: 'Beacon House' },
].map((b) => ({ ...b, y: RUNWAY.elevation }));

export const BOATS = Array.from({ length: 14 }, (_, i) => {
  const r = seededRandom(400 + i * 31);
  return { x: (r() - 0.5) * 15000, z: (r() - 0.5) * 15000, heading: r() * Math.PI * 2, sail: i % 3 !== 0 };
}).filter((b) => terrainHeight(b.x, b.z) < 4);

export const SPARKLES = Array.from({ length: 420 }, () => ({
  x: (rand() - 0.5) * 24000, z: (rand() - 0.5) * 24000, phase: rand() * Math.PI * 2,
}));

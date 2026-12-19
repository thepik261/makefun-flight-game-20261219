// Lantern Skimmer — Isle Ring Courier. Shared tuning, palettes and mission data.
export const VIEW = { width: 1280, height: 720, focal: 830 };
export const PLANE = {
  stallSpeed: 34,          // knots-ish units used across the HUD
  maxSpeed: 168,
  cruiseThrottle: 0.62,
  fuelBurnPerSecond: 0.55, // percent at full throttle
  turnRate: 0.62,          // radians per second at full bank
  pitchRate: 0.55,
  gravityDrag: 26,         // speed lost per second climbing vertically
};
export const RUNWAY = { x: 0, zFrom: -760, zTo: 760, halfWidth: 60, elevation: 44, heading: 0 };
export const MISSION = {
  name: 'Sortie 7 · Lantern Run',
  briefing: 'Thread the eight courier rings over the archipelago, then land back on Lantern Field.',
  parSeconds: 420,
  ringScore: 1000,
  centerBonus: 500,
  landingScore: 2000,
};
// Four light moods; the sortie starts in morning gold and the demo shots pick their own.
export const SKIES = {
  morning: { top: '#2e6fb8', mid: '#7ec3e8', horizon: '#ffe3b3', sun: '#fff3c4', sunGlow: 'rgba(255,214,130,0.55)',
    seaDeep: '#14608c', seaLight: '#2f93b8', fog: 'rgba(255,227,179,0.20)', cloud: 'rgba(255,252,246,0.92)', cloudShade: 'rgba(190,214,235,0.75)' },
  midday: { top: '#1f6fd0', mid: '#63b6ee', horizon: '#d9f2ff', sun: '#ffffff', sunGlow: 'rgba(255,255,230,0.5)',
    seaDeep: '#0f5f96', seaLight: '#27a3c4', fog: 'rgba(217,242,255,0.16)', cloud: 'rgba(255,255,255,0.95)', cloudShade: 'rgba(180,215,240,0.8)' },
  sunset: { top: '#3b3f7d', mid: '#c65d7b', horizon: '#ffb36b', sun: '#ffd9a0', sunGlow: 'rgba(255,150,80,0.6)',
    seaDeep: '#274b7a', seaLight: '#7a6a9e', fog: 'rgba(255,179,107,0.22)', cloud: 'rgba(255,214,190,0.92)', cloudShade: 'rgba(150,110,160,0.75)' },
  dusk: { top: '#1d2a52', mid: '#4a5f96', horizon: '#f2a56b', sun: '#ffc98a', sunGlow: 'rgba(255,160,90,0.45)',
    seaDeep: '#173a63', seaLight: '#38618c', fog: 'rgba(242,165,107,0.18)', cloud: 'rgba(220,205,225,0.85)', cloudShade: 'rgba(110,115,160,0.7)' },
};
export const COLORS = {
  ink: '#10222e', panel: 'rgba(10,28,40,0.72)', panelEdge: 'rgba(140,220,255,0.55)',
  text: '#eaf7ff', dim: '#a9c9d8', gold: '#ffc845', teal: '#2ee6c8', green: '#7be382',
  amber: '#ffb347', red: '#ff5a5a', cream: '#fff6e0',
};
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const headingDeg = (rad) => ((Math.round(rad * 180 / Math.PI) % 360) + 360) % 360;
export const pad3 = (n) => String(n).padStart(3, '0');
export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
// Deterministic seeded random so the archipelago is the same for every pilot.
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

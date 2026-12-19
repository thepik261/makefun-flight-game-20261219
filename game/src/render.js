// Hand-rolled 3D projection renderer: sky, sea, islands, runway, rings, clouds, harbour.
import { VIEW, SKIES, RUNWAY, clamp, lerp } from './config.js';
import { ISLANDS, RINGS, CLOUDS, TREES, BUILDINGS, BOATS, SPARKLES, terrainHeight } from './world.js';

export function makeCamera(plane, cockpit) {
  const cp = Math.cos(plane.pitch), sp = Math.sin(plane.pitch);
  const fwd = { x: Math.sin(plane.heading) * cp, y: sp, z: Math.cos(plane.heading) * cp };
  const right = { x: fwd.z, y: 0, z: -fwd.x };
  const rl = Math.hypot(right.x, right.z) || 1; right.x /= rl; right.z /= rl;
  const up = { x: fwd.y * right.z - fwd.z * right.y, y: fwd.z * right.x - fwd.x * right.z, z: fwd.x * right.y - fwd.y * right.x };
  const back = cockpit ? 2 : 30, lift = cockpit ? 4.5 : 10.5;
  return {
    pos: { x: plane.x - fwd.x * back, y: plane.y - fwd.y * back + lift, z: plane.z - fwd.z * back },
    fwd, right, up, bank: plane.bank, heading: plane.heading, pitch: plane.pitch,
  };
}
export function project(cam, x, y, z) {
  const dx = x - cam.pos.x, dy = y - cam.pos.y, dz = z - cam.pos.z;
  const cz = dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z;
  if (cz < 2) return null;
  let sx = (dx * cam.right.x + dy * cam.right.y + dz * cam.right.z) / cz * VIEW.focal;
  let sy = -(dx * cam.up.x + dy * cam.up.y + dz * cam.up.z) / cz * VIEW.focal;
  const roll = -cam.bank * 0.62, cos = Math.cos(roll), sin = Math.sin(roll);
  const rx = sx * cos - sy * sin, ry = sx * sin + sy * cos;
  return { x: VIEW.width / 2 + rx, y: VIEW.height / 2 + ry, depth: cz, scale: VIEW.focal / cz };
}
const dist2 = (cam, x, z) => (x - cam.pos.x) ** 2 + (z - cam.pos.z) ** 2;

function poly(ctx, points, fill) {
  if (points.length < 3 || points.some((p) => !p)) return;
  ctx.beginPath(); ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

export function drawSky(ctx, sky, cam, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, sky.top); g.addColorStop(0.42, sky.mid); g.addColorStop(0.62, sky.horizon); g.addColorStop(1, sky.seaDeep);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Sun placed by heading so turning sweeps it across the canopy.
  const sunAz = 2.35, rel = Math.atan2(Math.sin(sunAz - cam.heading), Math.cos(sunAz - cam.heading));
  if (Math.abs(rel) < 1.25) {
    const sx = VIEW.width / 2 + Math.tan(rel) * VIEW.focal;
    const sy = VIEW.height * 0.34 + cam.pitch * 420 + Math.sin(cam.bank) * (sx - VIEW.width / 2) * 0.35;
    const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 260);
    glow.addColorStop(0, sky.sunGlow); glow.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = glow; ctx.fillRect(sx - 260, sy - 260, 520, 520);
    ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.fillStyle = sky.sun; ctx.fill();
  }
  // Distant bird skeins.
  ctx.strokeStyle = 'rgba(20,40,60,0.55)'; ctx.lineWidth = 2;
  for (let flock = 0; flock < 3; flock++) {
    const bx = ((time * (14 + flock * 5) + flock * 430) % 1500) - 110;
    const by = 120 + flock * 64 + Math.sin(time + flock) * 8;
    for (let i = 0; i < 5; i++) {
      const x = bx + i * 26, y = by + Math.abs(i - 2) * 9, flap = Math.sin(time * 7 + i) * 4;
      ctx.beginPath(); ctx.moveTo(x - 9, y + flap); ctx.quadraticCurveTo(x, y - 4, x, y);
      ctx.quadraticCurveTo(x, y - 4, x + 9, y + flap); ctx.stroke();
    }
  }
}

export function drawSea(ctx, sky, cam, time) {
  const horizon = project(cam, cam.pos.x + cam.fwd.x * 20000, 0, cam.pos.z + cam.fwd.z * 20000);
  const hy = horizon ? horizon.y : VIEW.height * 0.55;
  const g = ctx.createLinearGradient(0, Math.min(hy, VIEW.height), 0, VIEW.height);
  g.addColorStop(0, sky.seaLight); g.addColorStop(0.25, sky.seaDeep); g.addColorStop(1, sky.seaDeep);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-80, hy + Math.tan(-cam.bank * 0.62) * -720);
  ctx.lineTo(VIEW.width + 80, hy + Math.tan(-cam.bank * 0.62) * 720);
  ctx.lineTo(VIEW.width + 80, VIEW.height + 40); ctx.lineTo(-80, VIEW.height + 40);
  ctx.closePath(); ctx.fill();
  // Projected swell grid gives speed and height a readable reference.
  ctx.lineWidth = 1;
  const step = 650, range = 9500;
  const cx = Math.round(cam.pos.x / step) * step, cz = Math.round(cam.pos.z / step) * step;
  for (let i = -8; i <= 8; i++) {
    for (const vertical of [true, false]) {
      ctx.beginPath(); let started = false;
      for (let j = -8; j <= 8; j++) {
        const x = vertical ? cx + i * step : cx + j * step;
        const z = vertical ? cz + j * step : cz + i * step;
        const p = project(cam, x, 0, z);
        if (!p || p.depth > range) { started = false; continue; }
        if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = 'rgba(190,235,255,0.13)'; ctx.stroke();
    }
  }
  for (const s of SPARKLES) {
    if (dist2(cam, s.x, s.z) > 7000 ** 2) continue;
    const p = project(cam, s.x, 1, s.z);
    if (!p) continue;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.7 + s.phase));
    ctx.fillStyle = `rgba(255,246,214,${0.5 * tw})`;
    ctx.fillRect(p.x - 3 * p.scale * 8, p.y, Math.max(2, 46 * p.scale), 1.6);
  }
}

const BANDS = [
  [0, '#e8d29a'], [0.10, '#cfe08e'], [0.26, '#7fb95e'], [0.48, '#4d8f52'], [0.70, '#5d7a5e'], [0.86, '#8a7f72'], [1.01, '#e9e4da'],
];
function bandColour(t) {
  for (let i = 1; i < BANDS.length; i++) if (t <= BANDS[i][0]) return BANDS[i][1];
  return BANDS.at(-1)[1];
}
export function drawIslands(ctx, cam) {
  const sorted = [...ISLANDS].sort((a, b) => dist2(cam, b.x, b.z) - dist2(cam, a.x, a.z));
  for (const island of sorted) {
    if (dist2(cam, island.x, island.z) > 21000 ** 2) continue;
    // Foam collar where island meets sea.
    const foam = [];
    for (let i = 0; i < 36; i++) {
      const a = i / 36 * Math.PI * 2;
      foam.push(project(cam, island.x + Math.cos(a) * island.r * 1.03, 1.5, island.z + Math.sin(a) * island.r * 1.03));
    }
    if (foam.every(Boolean)) { ctx.beginPath(); foam.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.stroke(); }
    const levels = 9;
    for (let level = 0; level < levels; level++) {
      const t0 = level / levels, t1 = (level + 1) / levels;
      const outer = [], inner = [];
      for (let i = 0; i < 40; i++) {
        const a = i / 40 * Math.PI * 2;
        for (const [t, list] of [[t0, outer], [t1, inner]]) {
          const d = island.r * (1 - t * 0.94);
          const x = island.x + Math.cos(a) * d, z = island.z + Math.sin(a) * d;
          list.push(project(cam, x, Math.max(terrainHeight(x, z), t * island.h * 0.92), z));
        }
      }
      if (outer.some((p) => !p) || inner.some((p) => !p)) continue;
      ctx.beginPath();
      outer.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      [...inner].reverse().forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.closePath();
      ctx.fillStyle = (t0 + t1) / 2 > 0.86 && island.h < 520 ? '#7d7468' : bandColour((t0 + t1) / 2); ctx.fill();
      ctx.strokeStyle = 'rgba(30,60,40,0.14)'; ctx.lineWidth = 1; ctx.stroke();
    }
  }
}

// When the camera is over land, the near island bands fall behind it; paint the
// ground beneath so foreground trees and the runway sit on grass, not sea.
export function drawGroundUnderCamera(ctx, cam) {
  if (terrainHeight(cam.pos.x, cam.pos.z) < 8) return;
  const far = project(cam, cam.pos.x + cam.fwd.x * 9000, 0, cam.pos.z + cam.fwd.z * 9000);
  const top = far ? far.y + 150 : VIEW.height * 0.62;
  const g = ctx.createLinearGradient(0, top, 0, VIEW.height);
  g.addColorStop(0, 'rgba(93,156,90,0)');
  g.addColorStop(0.35, 'rgba(93,156,90,0.92)');
  g.addColorStop(1, '#4d8f52');
  ctx.fillStyle = g;
  ctx.fillRect(0, top, VIEW.width, VIEW.height - top);
}

export function drawTreesAndBoats(ctx, cam) {
  const near = TREES.filter((t) => dist2(cam, t.x, t.z) < 5200 ** 2)
    .sort((a, b) => dist2(cam, a.x, a.z) - dist2(cam, b.x, b.z)).slice(0, 420)
    .sort((a, b) => dist2(cam, b.x, b.z) - dist2(cam, a.x, a.z));
  for (const tree of near) {
    const base = project(cam, tree.x, tree.y, tree.z);
    const top = project(cam, tree.x, tree.y + tree.size, tree.z);
    if (!base || !top || base.depth < 820) continue;
    const w = Math.max(1.5, tree.size * 0.9 * base.scale);
    ctx.fillStyle = tree.tone > 0.6 ? '#2f6b3e' : '#3d8548';
    ctx.beginPath(); ctx.moveTo(base.x - w, base.y); ctx.lineTo(top.x, top.y); ctx.lineTo(base.x + w, base.y); ctx.closePath(); ctx.fill();
  }
  for (const boat of BOATS) {
    const p = project(cam, boat.x, 0, boat.z);
    if (!p || p.depth > 6500) continue;
    const s = clamp(340 * p.scale, 3, 30);
    ctx.fillStyle = '#5a3d2b';
    ctx.beginPath(); ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x + s, p.y); ctx.lineTo(p.x + s * 0.6, p.y + s * 0.32); ctx.lineTo(p.x - s * 0.6, p.y + s * 0.32); ctx.closePath(); ctx.fill();
    if (boat.sail) {
      ctx.fillStyle = 'rgba(255,250,238,0.95)';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 1.7); ctx.lineTo(p.x, p.y); ctx.lineTo(p.x + s * 0.85, p.y); ctx.closePath(); ctx.fill();
    }
  }
}

export function drawRunway(ctx, cam, time) {
  const y = RUNWAY.elevation + 1;
  const corners = [
    project(cam, -RUNWAY.halfWidth, y, RUNWAY.zFrom), project(cam, RUNWAY.halfWidth, y, RUNWAY.zFrom),
    project(cam, RUNWAY.halfWidth, y, RUNWAY.zTo), project(cam, -RUNWAY.halfWidth, y, RUNWAY.zTo),
  ];
  const apron = [project(cam, -330, y - 0.4, -620), project(cam, 330, y - 0.4, -620), project(cam, 330, y - 0.4, 700), project(cam, -330, y - 0.4, 700)];
  if (apron.every(Boolean)) { ctx.save(); ctx.globalAlpha = 0.20; poly(ctx, apron, '#d8d2c2'); ctx.restore(); }
  poly(ctx, corners, '#2c333b');
  // Edge stripes, centreline dashes, threshold piano keys, big 36 numerals hinted by blocks.
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const a = project(cam, side * (RUNWAY.halfWidth - 4), y + 0.6, RUNWAY.zFrom);
    const b = project(cam, side * (RUNWAY.halfWidth - 4), y + 0.6, RUNWAY.zTo);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.strokeStyle = '#f4f1e4'; ctx.lineWidth = clamp(7 * a.scale * 8, 1, 5); ctx.stroke(); }
  }
  for (let z = RUNWAY.zFrom + 90; z < RUNWAY.zTo - 60; z += 130) {
    const a = project(cam, 0, y + 0.7, z), b = project(cam, 0, y + 0.7, z + 62);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = clamp(9 * a.scale * 8, 1, 7); ctx.stroke(); }
  }
  for (const endZ of [RUNWAY.zFrom + 26, RUNWAY.zTo - 26]) {
    for (let i = -3; i <= 3; i++) {
      if (!i) continue;
      const a = project(cam, i * 11, y + 0.7, endZ - 34), b = project(cam, i * 11, y + 0.7, endZ + 34);
      if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = clamp(7 * a.scale * 8, 1, 6); ctx.stroke(); }
    }
  }
  // Edge lights + PAPI boxes glow amber; beacon sweeps from the tower.
  for (let z = RUNWAY.zFrom; z <= RUNWAY.zTo; z += 150) {
    for (const side of [-1, 1]) {
      const p = project(cam, side * (RUNWAY.halfWidth + 12), y + 3, z);
      if (!p) continue;
      const r = clamp(90 * p.scale, 1.2, 6);
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,190,80,0.28)'; ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fillStyle = '#ffd98a'; ctx.fill();
    }
  }
  for (let i = 0; i < 4; i++) {
    const p = project(cam, -RUNWAY.halfWidth - 42 - i * 16, y + 5, RUNWAY.zFrom + 300);
    if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, clamp(110 * p.scale, 1.5, 7), 0, Math.PI * 2); ctx.fillStyle = i < 2 ? '#ffffff' : '#ff5040'; ctx.fill(); }
  }
  void time;
}

export function drawBuildings(ctx, cam, time) {
  const sorted = [...BUILDINGS].sort((a, b) => dist2(cam, b.x, b.z) - dist2(cam, a.x, a.z));
  for (const b of sorted) {
    const hw = b.w / 2, hd = b.d / 2;
    const base = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([dx, dz]) => project(cam, b.x + dx, b.y, b.z + dz));
    const top = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([dx, dz]) => project(cam, b.x + dx, b.y + b.h, b.z + dz));
    if (base.some((p) => !p) || top.some((p) => !p)) continue;
    const faceOrder = [0, 1, 2, 3].sort((p, q) =>
      (base[q].depth + base[(q + 1) % 4].depth) - (base[p].depth + base[(p + 1) % 4].depth));
    for (const i of faceOrder) {
      const j = (i + 1) % 4;
      poly(ctx, [base[i], base[j], top[j], top[i]], i % 2 ? shade(b.wall, -18) : b.wall);
    }
    poly(ctx, top, b.roof);
    // Lit windows on the two long faces.
    ctx.fillStyle = 'rgba(255,214,130,0.95)';
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      for (let k = 1; k <= 3; k++) {
        const wx = lerp(lerp(base[i].x, base[j].x, k / 4), lerp(top[i].x, top[j].x, k / 4), 0.55);
        const wy = lerp(lerp(base[i].y, base[j].y, k / 4), lerp(top[i].y, top[j].y, k / 4), 0.55);
        const s = clamp(160 * base[i].scale, 1, 7);
        ctx.fillRect(wx - s / 2, wy - s / 2, s, s * 1.3);
      }
    }
    if (b.label === 'Tower') {
      const cab = project(cam, b.x, b.y + b.h + 16, b.z);
      if (cab) {
        const s = clamp(900 * cab.scale, 4, 34);
        ctx.fillStyle = '#17394f'; ctx.fillRect(cab.x - s, cab.y - s * 0.5, s * 2, s * 0.62);
        ctx.fillStyle = 'rgba(150,225,255,0.9)'; ctx.fillRect(cab.x - s * 0.88, cab.y - s * 0.42, s * 1.76, s * 0.34);
        const blink = Math.sin(time * 3.2) > 0.55;
        ctx.beginPath(); ctx.arc(cab.x, cab.y - s * 0.72, clamp(s * 0.16, 2, 8), 0, Math.PI * 2);
        ctx.fillStyle = blink ? '#ff5040' : 'rgba(255,80,64,0.35)'; ctx.fill();
      }
    }
  }
}
function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amount, 0, 255), g = clamp((n >> 8 & 255) + amount, 0, 255), b = clamp((n & 255) + amount, 0, 255);
  return `rgb(${r},${g},${b})`;
}

export function drawRings(ctx, cam, activeIndex, time) {
  const order = RINGS.map((ring, i) => ({ ring, i })).sort((a, b) => dist2(cam, b.ring.x, b.ring.z) - dist2(cam, a.ring.x, a.ring.z));
  for (const { ring, i } of order) {
    const axis = { x: Math.sin(ring.dir), z: Math.cos(ring.dir) };
    const side = { x: axis.z, z: -axis.x };
    const points = [];
    for (let k = 0; k < 44; k++) {
      const a = k / 44 * Math.PI * 2;
      points.push(project(cam,
        ring.x + side.x * Math.cos(a) * ring.radius,
        ring.y + Math.sin(a) * ring.radius,
        ring.z + side.z * Math.cos(a) * ring.radius));
    }
    if (points.some((p) => !p)) continue;
    const centre = project(cam, ring.x, ring.y, ring.z);
    const active = i === activeIndex, done = ring.done;
    const pulse = active ? 1 + Math.sin(time * 4) * 0.05 : 1;
    const width = clamp(2600 * centre.scale * pulse, 2, 30);
    const path = () => { ctx.beginPath(); points.forEach((p, k) => k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); };
    ctx.save();
    ctx.globalAlpha = done ? 0.35 : 1;
    path(); ctx.strokeStyle = active ? 'rgba(255,200,69,0.30)' : 'rgba(46,230,200,0.20)'; ctx.lineWidth = width * 2.5; ctx.stroke();
    path(); ctx.strokeStyle = done ? '#7be382' : active ? '#ffc845' : '#2ee6c8'; ctx.lineWidth = width; ctx.stroke();
    path(); ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1, width * 0.22); ctx.stroke();
    ctx.restore();
    // Courier lanterns bobbing on the hoop + a numbered pennant at the top.
    for (let k = 0; k < 8; k++) {
      const p = points[Math.floor(k * 44 / 8)];
      const r = clamp(70 * centre.scale, 1.2, 6);
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = (k + Math.floor(time * 2)) % 2 ? '#fff3c4' : '#ff9d5c'; ctx.fill();
    }
    if (centre && centre.depth < 6500) {
      const top = points[11];
      const s = clamp(1900 * centre.scale, 8, 64);
      ctx.fillStyle = active ? '#ffc845' : '#17394f';
      ctx.beginPath(); ctx.moveTo(top.x, top.y - s * 0.4); ctx.lineTo(top.x + s * 0.95, top.y - s * 0.18); ctx.lineTo(top.x, top.y + s * 0.05); ctx.closePath(); ctx.fill();
      ctx.fillStyle = active ? '#5a3a00' : '#eaf7ff';
      ctx.font = `800 ${Math.max(9, s * 0.42)}px system-ui, sans-serif`;
      ctx.textAlign = 'left'; ctx.fillText(String(i + 1), top.x + s * 0.14, top.y - s * 0.08);
    }
    if (active && centre) { // light pillar so the next ring reads from anywhere
      const foot = project(cam, ring.x, Math.max(terrainHeight(ring.x, ring.z), 0), ring.z);
      if (foot) {
        const grad = ctx.createLinearGradient(centre.x, centre.y, foot.x, foot.y);
        grad.addColorStop(0, 'rgba(255,200,69,0.34)'); grad.addColorStop(1, 'rgba(255,200,69,0)');
        ctx.beginPath(); ctx.moveTo(centre.x - 5, centre.y); ctx.lineTo(centre.x + 5, centre.y); ctx.lineTo(foot.x + 16, foot.y); ctx.lineTo(foot.x - 16, foot.y); ctx.closePath();
        ctx.fillStyle = grad; ctx.fill();
      }
    }
  }
}

export function drawClouds(ctx, sky, cam, time) {
  const sorted = CLOUDS.filter((c) => dist2(cam, c.x, c.z) < 17000 ** 2)
    .sort((a, b) => dist2(cam, b.x, b.z) - dist2(cam, a.x, a.z));
  for (const cloud of sorted) {
    const drift = Math.sin(time * 0.01 + cloud.seed) * 60;
    const p = project(cam, cloud.x + drift, cloud.y, cloud.z);
    if (!p) continue;
    const w = Math.min(340, cloud.scale * p.scale * 1.15);
    if (w < 14 || p.depth < 1100 || p.x < -w * 2 || p.x > VIEW.width + w * 2) continue;
    for (let i = 0; i < cloud.puffs; i++) {
      const t = i / (cloud.puffs - 1) - 0.5;
      const px = p.x + t * w * 1.5, py = p.y + Math.sin(cloud.seed + i * 1.7) * w * 0.10;
      const r = w * (0.34 - Math.abs(t) * 0.22);
      ctx.beginPath(); ctx.ellipse(px, py + r * 0.22, r, r * 0.52, 0, 0, Math.PI * 2); ctx.fillStyle = sky.cloudShade; ctx.fill();
      ctx.beginPath(); ctx.ellipse(px, py, r, r * 0.58, 0, 0, Math.PI * 2); ctx.fillStyle = sky.cloud; ctx.fill();
    }
  }
}

export function drawParticles(ctx, cam, particles) {
  for (const p of particles) {
    const s = project(cam, p.x, p.y, p.z);
    if (!s) continue;
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.beginPath(); ctx.arc(s.x, s.y, clamp(240 * s.scale, 1.5, 8), 0, Math.PI * 2);
    ctx.fillStyle = p.colour; ctx.fill();
  }
  ctx.globalAlpha = 1;
}
export { SKIES };

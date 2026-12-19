// Heads-up display: compass tape, speed/altitude tapes, mission card, minimap, warnings, screens.
import { VIEW, COLORS, MISSION, clamp, headingDeg, pad3, formatClock, wrapAngle } from './config.js';
import { ISLANDS, RINGS } from './world.js';
import { CONTROL_LINES } from './input.js';

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y); ctx.arcTo(x + w, y, x + w, y + h, radius); ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius); ctx.arcTo(x, y, x + w, y, radius); ctx.closePath();
  ctx.fillStyle = COLORS.panel; ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
}
const font = (weight, size) => `${weight} ${size}px system-ui, -apple-system, sans-serif`;

export function drawCompass(ctx, plane) {
  const w = 470, x = VIEW.width / 2 - w / 2, y = 16;
  panel(ctx, x, y, w, 52, 12);
  const heading = headingDeg(plane.heading);
  ctx.save(); ctx.beginPath(); ctx.rect(x + 8, y + 4, w - 16, 44); ctx.clip();
  ctx.textAlign = 'center';
  for (let deg = Math.floor((heading - 70) / 5) * 5; deg <= heading + 70; deg += 5) {
    const d = deg - heading;
    const shown = ((deg % 360) + 360) % 360;
    const px = VIEW.width / 2 + d * 3.1;
    const major = shown % 30 === 0;
    ctx.strokeStyle = major ? '#ffffff' : 'rgba(200,230,245,0.55)'; ctx.lineWidth = major ? 2.5 : 1.2;
    ctx.beginPath(); ctx.moveTo(px, y + 34); ctx.lineTo(px, y + (major ? 22 : 28)); ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[shown] ?? String(shown / 10).padStart(2, '0');
      ctx.fillStyle = shown === 0 ? COLORS.gold : '#eaf7ff'; ctx.font = font(800, 17);
      ctx.fillText(label, px, y + 19);
    }
  }
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(VIEW.width / 2 - 9, y + 52); ctx.lineTo(VIEW.width / 2 + 9, y + 52); ctx.lineTo(VIEW.width / 2, y + 40); ctx.closePath();
  ctx.fillStyle = COLORS.gold; ctx.fill();
  panel(ctx, VIEW.width / 2 - 44, y + 56, 88, 34, 9);
  ctx.fillStyle = '#ffffff'; ctx.font = font(800, 21); ctx.textAlign = 'center';
  ctx.fillText(`${pad3(heading)}°`, VIEW.width / 2, y + 80);
}

function tape(ctx, x, value, label, unit, step, dangerBelow = null) {
  const h = 224, y = VIEW.height / 2 - h / 2;
  panel(ctx, x, y, 86, h, 12);
  ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + 6, 78, h - 12); ctx.clip();
  ctx.textAlign = 'center';
  const pxPer = 1.55;
  const first = Math.floor((value - h / 2 / pxPer) / step) * step;
  for (let v = first; v < value + h / 2 / pxPer + step; v += step) {
    if (v < 0) continue;
    const py = VIEW.height / 2 - (v - value) * pxPer;
    ctx.strokeStyle = 'rgba(220,240,250,0.7)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x + 12, py); ctx.lineTo(x + 30, py); ctx.stroke();
    ctx.fillStyle = dangerBelow !== null && v < dangerBelow ? COLORS.red : '#eaf7ff';
    ctx.font = font(700, 16); ctx.fillText(String(v), x + 56, py + 5);
  }
  ctx.restore();
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath(); ctx.moveTo(x + 86, VIEW.height / 2 - 10); ctx.lineTo(x + 86, VIEW.height / 2 + 10); ctx.lineTo(x + 74, VIEW.height / 2); ctx.closePath(); ctx.fill();
  panel(ctx, x - 4, y + h + 8, 94, 52, 10);
  ctx.fillStyle = '#ffffff'; ctx.font = font(800, 25); ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), x + 43, y + h + 34);
  ctx.fillStyle = COLORS.dim; ctx.font = font(700, 12);
  ctx.fillText(`${label} ${unit}`, x + 43, y + h + 51);
}

function bar(ctx, x, y, w, label, fraction, colour, text) {
  ctx.fillStyle = COLORS.dim; ctx.font = font(700, 13); ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(8, w * clamp(fraction, 0, 1)), 13, 6); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = font(800, 14); ctx.textAlign = 'right';
  ctx.fillText(text, x + w, y - 5);
}

export function drawHud(ctx, plane, sortie, objective, stalled, time, cockpit = false) {
  drawCompass(ctx, plane);
  if (!cockpit) {
    tape(ctx, 22, plane.speed, 'SPEED', 'kt', 10, 40);
    tape(ctx, VIEW.width - 108, plane.y, 'ALT', 'ft', 50);
  }
  // Mission card, top left.
  panel(ctx, 22, 16, 330, 118, 14);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.gold; ctx.font = font(800, 15);
  ctx.fillText(MISSION.name.toUpperCase(), 40, 42);
  ctx.fillStyle = '#ffffff'; ctx.font = font(800, 21);
  const goal = sortie.phase === 'rings' ? `Ring ${sortie.ringIndex + 1} of ${RINGS.length} · ${RINGS[sortie.ringIndex].label}`
    : sortie.phase === 'land' ? 'Land at Lantern Field' : 'Sortie complete';
  ctx.fillText(goal, 40, 70);
  for (let i = 0; i < RINGS.length; i++) {
    ctx.beginPath(); ctx.arc(52 + i * 34, 100, 11, 0, Math.PI * 2);
    ctx.fillStyle = RINGS[i].done ? COLORS.green : i === sortie.ringIndex && sortie.phase === 'rings' ? COLORS.gold : 'rgba(255,255,255,0.22)';
    ctx.fill();
    ctx.fillStyle = '#10222e'; ctx.font = font(800, 12); ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), 52 + i * 34, 104); ctx.textAlign = 'left';
  }
  if (objective) {
    const dist = Math.round(Math.hypot(objective.x - plane.x, objective.z - plane.z) / 10) * 10;
    ctx.fillStyle = COLORS.dim; ctx.font = font(700, 15);
    ctx.fillText(`${dist} m to ${objective.label}`, 40, 126);
  }
  // Score card, top right.
  panel(ctx, VIEW.width - 252, 16, 230, 92, 14);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.dim; ctx.font = font(700, 13); ctx.fillText('SCORE', VIEW.width - 42, 40);
  ctx.fillStyle = '#ffffff'; ctx.font = font(800, 34); ctx.fillText(sortie.score.toLocaleString('en-US'), VIEW.width - 42, 74);
  ctx.fillStyle = COLORS.dim; ctx.font = font(700, 15);
  ctx.fillText(`TIME ${formatClock(sortie.elapsed)} · PAR ${formatClock(MISSION.parSeconds)}`, VIEW.width - 42, 98);
  // Engine card, bottom left (the cockpit dashboard carries these instead).
  if (!cockpit) {
  panel(ctx, 22, VIEW.height - 168, 300, 146, 14);
  bar(ctx, 42, VIEW.height - 128, 260, 'THROTTLE', plane.throttle, COLORS.gold, `${Math.round(plane.throttle * 100)}%`);
  bar(ctx, 42, VIEW.height - 88, 260, 'FUEL', plane.fuel / 100, plane.fuel < 20 ? COLORS.red : COLORS.teal, `${Math.round(plane.fuel)}%`);
  bar(ctx, 42, VIEW.height - 48, 260, 'HULL', plane.hull / 100, plane.hull < 35 ? COLORS.red : COLORS.green, `${Math.round(plane.hull)}%`);
  ctx.textAlign = 'left'; ctx.font = font(800, 15);
  ctx.fillStyle = plane.gearDown ? COLORS.green : COLORS.dim;
  ctx.fillText(plane.gearDown ? '● GEAR DOWN' : '○ GEAR UP', 42, VIEW.height - 146 + 0);
  ctx.fillStyle = plane.flaps ? COLORS.gold : COLORS.dim;
  ctx.fillText(plane.flaps ? '● FLAPS' : '○ FLAPS', 178, VIEW.height - 146);
  }
  // Centre reticle + objective direction arrow.
  const cx = VIEW.width / 2, cy = VIEW.height / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 22, cy); ctx.moveTo(cx + 22, cy); ctx.lineTo(cx + 34, cy);
  ctx.moveTo(cx, cy - 34); ctx.lineTo(cx, cy - 22); ctx.moveTo(cx, cy + 22); ctx.lineTo(cx, cy + 34); ctx.stroke();
  if (objective) {
    const bearing = Math.atan2(objective.x - plane.x, objective.z - plane.z);
    const rel = wrapAngle(bearing - plane.heading);
    const ax = cx + Math.sin(rel) * 92, ay = cy - Math.cos(rel) * 92;
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(rel);
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(11, 10); ctx.lineTo(0, 4); ctx.lineTo(-11, 10); ctx.closePath();
    ctx.fillStyle = COLORS.gold; ctx.fill(); ctx.restore();
  }
  // Warnings, centre-top under the compass.
  const warnings = [];
  if (stalled) warnings.push(['STALL — nose down, add throttle', COLORS.red]);
  else if (plane.speed < 48 && !plane.onGround) warnings.push(['LOW SPEED', COLORS.amber]);
  if (plane.fuel <= 0) warnings.push(['ENGINE OUT — glide to Lantern Field', COLORS.red]);
  else if (plane.fuel < 18) warnings.push(['LOW FUEL', COLORS.amber]);
  if (sortie.phase === 'land' && !plane.gearDown && plane.y < 420) warnings.push(['GEAR UP — press G to land', COLORS.amber]);
  if (plane.y < 130 && !plane.onGround && plane.verticalSpeed < -18) warnings.push(['SINK RATE', COLORS.red]);
  warnings.slice(0, 2).forEach(([text, colour], i) => {
    if (Math.sin(time * 6) < -0.55 && colour === COLORS.red) return; // blink hard warnings
    const w = ctx.measureText(text).width + 90;
    panel(ctx, cx - 190, 132 + i * 46, 380, 38, 10);
    ctx.fillStyle = colour; ctx.font = font(800, 18); ctx.textAlign = 'center';
    ctx.fillText(`⚠ ${text}`, cx, 132 + i * 46 + 25);
    void w;
  });
  // Toasts rising from the lower centre.
  sortie.toasts.forEach((t, i) => {
    const age = sortie.elapsed - t.born;
    const alpha = clamp(1 - Math.max(0, age - 2.4), 0, 1);
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.font = font(800, 30); ctx.textAlign = 'center';
    const y = VIEW.height * 0.70 - i * 42 - age * 12;
    ctx.strokeStyle = 'rgba(10,25,35,0.85)'; ctx.lineWidth = 6; ctx.strokeText(t.text, cx, y);
    ctx.fillStyle = t.tone === 'amber' ? COLORS.amber : t.tone === 'teal' ? COLORS.teal : COLORS.gold;
    ctx.fillText(t.text, cx, y);
    ctx.restore();
  });
  if (!cockpit) drawMinimap(ctx, plane, sortie);
}

export function drawMinimap(ctx, plane, sortie) {
  const cx = VIEW.width - 118, cy = VIEW.height - 118, r = 92;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(13,52,80,0.82)'; ctx.fill();
  ctx.clip();
  const scale = r / 8200;
  for (const island of ISLANDS) {
    ctx.beginPath();
    ctx.arc(cx + (island.x - plane.x) * scale, cy - (island.z - plane.z) * scale, island.r * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#5d9c5a'; ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + (island.x - plane.x) * scale, cy - (island.z - plane.z) * scale, island.r * scale * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = '#86b96a'; ctx.fill();
  }
  // Runway tick and ring route.
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx + (0 - plane.x) * scale, cy - (-760 - plane.z) * scale);
  ctx.lineTo(cx + (0 - plane.x) * scale, cy - (760 - plane.z) * scale); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,200,69,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
  ctx.beginPath();
  RINGS.forEach((ring, i) => {
    const x = cx + (ring.x - plane.x) * scale, y = cy - (ring.z - plane.z) * scale;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  });
  ctx.stroke(); ctx.setLineDash([]);
  RINGS.forEach((ring, i) => {
    const x = cx + (ring.x - plane.x) * scale, y = cy - (ring.z - plane.z) * scale;
    ctx.beginPath(); ctx.arc(x, y, i === sortie.ringIndex ? 8 : 5.5, 0, Math.PI * 2);
    ctx.fillStyle = ring.done ? COLORS.green : i === sortie.ringIndex ? COLORS.gold : COLORS.teal; ctx.fill();
    ctx.fillStyle = '#10222e'; ctx.font = font(800, 10); ctx.textAlign = 'center'; ctx.fillText(String(i + 1), x, y + 3.5);
  });
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = font(800, 15); ctx.textAlign = 'center'; ctx.fillText('N', cx, cy - r + 19);
  // Own aircraft arrow, rotated to heading (map is north-up).
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(plane.heading);
  ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(10, 11); ctx.lineTo(0, 5); ctx.lineTo(-10, 11); ctx.closePath();
  ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = '#10222e'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
}

export function drawStartScreen(ctx, time) {
  ctx.fillStyle = 'rgba(8,24,38,0.42)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold; ctx.font = font(800, 22);
  ctx.fillText('✦  LANTERN FIELD COURIER SERVICE  ✦', VIEW.width / 2, 118);
  ctx.fillStyle = '#ffffff'; ctx.font = font(900, 92);
  ctx.strokeStyle = 'rgba(10,30,45,0.8)'; ctx.lineWidth = 10;
  ctx.strokeText('LANTERN SKIMMER', VIEW.width / 2, 208);
  ctx.fillText('LANTERN SKIMMER', VIEW.width / 2, 208);
  ctx.fillStyle = COLORS.cream; ctx.font = font(700, 27);
  ctx.fillText('Thread eight courier rings over the archipelago — then bring her home.', VIEW.width / 2, 252);
  panel(ctx, VIEW.width / 2 - 330, 292, 660, 252, 18);
  ctx.textAlign = 'left'; ctx.font = font(700, 20);
  CONTROL_LINES.forEach(([key, action], i) => {
    const y = 332 + i * 27;
    ctx.fillStyle = COLORS.gold; ctx.fillText(key, VIEW.width / 2 - 292, y);
    ctx.fillStyle = '#eaf7ff'; ctx.fillText(action, VIEW.width / 2 - 62, y);
  });
  const pulse = 0.75 + Math.sin(time * 3.4) * 0.25;
  ctx.save(); ctx.globalAlpha = pulse; ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold; ctx.font = font(900, 31);
  ctx.fillText('PRESS ENTER OR CLICK TO FLY', VIEW.width / 2, 606);
  ctx.restore();
  ctx.fillStyle = 'rgba(234,247,255,0.85)'; ctx.font = font(600, 17); ctx.textAlign = 'center';
  ctx.fillText('Centre accuracy, fuel left and a feather landing all pay. Watch the stall.', VIEW.width / 2, 642);
}

export function drawEndScreen(ctx, sortie, plane, crashed, reason) {
  ctx.fillStyle = 'rgba(8,24,38,0.55)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 320, 120, 640, 460, 20);
  ctx.textAlign = 'center';
  ctx.fillStyle = crashed ? COLORS.red : COLORS.gold; ctx.font = font(900, 54);
  ctx.fillText(crashed ? 'SORTIE LOST' : 'LANTERN RUN COMPLETE', VIEW.width / 2, 196);
  ctx.fillStyle = '#eaf7ff'; ctx.font = font(600, 21);
  ctx.fillText(reason, VIEW.width / 2, 234);
  if (!crashed && sortie.grade) {
    ctx.beginPath(); ctx.arc(VIEW.width / 2, 322, 52, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.gold; ctx.fill();
    ctx.fillStyle = '#5a3a00'; ctx.font = font(900, 64); ctx.fillText(sortie.grade, VIEW.width / 2, 344);
  }
  ctx.font = font(700, 22); ctx.fillStyle = '#eaf7ff';
  const rows = [
    [`Rings threaded`, `${sortie.ringScores.length} / ${RINGS.length}`],
    [`Ring points`, sortie.ringScores.reduce((a, b) => a + b, 0).toLocaleString('en-US')],
    sortie.landing ? [`Landing · ${sortie.landing.label}`, `+${(2000 + sortie.landing.bonus).toLocaleString('en-US')}`] : ['Landing', '—'],
    [`Time`, formatClock(sortie.elapsed)],
    [`Fuel left`, `${Math.round(plane.fuel)}%`],
    [`FINAL SCORE`, sortie.score.toLocaleString('en-US')],
  ];
  rows.forEach(([label, value], i) => {
    const y = 420 + i * 34;
    ctx.textAlign = 'left'; ctx.fillStyle = i === rows.length - 1 ? COLORS.gold : COLORS.dim;
    ctx.fillText(label, VIEW.width / 2 - 250, y);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff'; ctx.fillText(value, VIEW.width / 2 + 250, y);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = COLORS.gold; ctx.font = font(900, 26);
  ctx.fillText('PRESS R TO FLY AGAIN', VIEW.width / 2, 640);
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8,24,38,0.5)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = font(900, 58);
  ctx.fillText('PAUSED', VIEW.width / 2, 320);
  ctx.fillStyle = COLORS.cream; ctx.font = font(700, 22);
  ctx.fillText('P to resume · H for controls · R to restart', VIEW.width / 2, 366);
}
export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(8,24,38,0.55)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 330, 150, 660, 400, 18);
  ctx.textAlign = 'center'; ctx.fillStyle = COLORS.gold; ctx.font = font(900, 38);
  ctx.fillText('HOW TO FLY', VIEW.width / 2, 212);
  ctx.textAlign = 'left'; ctx.font = font(700, 22);
  CONTROL_LINES.forEach(([key, action], i) => {
    const y = 268 + i * 34;
    ctx.fillStyle = COLORS.gold; ctx.fillText(key, VIEW.width / 2 - 290, y);
    ctx.fillStyle = '#eaf7ff'; ctx.fillText(action, VIEW.width / 2 - 52, y);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = COLORS.dim; ctx.font = font(600, 18);
  ctx.fillText('Slow + steep = stall. Gear down and gentle sink to land. H to close.', VIEW.width / 2, 522);
}

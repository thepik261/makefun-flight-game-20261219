// The aircraft itself: a detailed chase-view courier plane and a lit cockpit dashboard.
import { VIEW, clamp } from './config.js';

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// Rear three-quarter view: nose up-screen, wings spread, tail toward the pilot's camera.
export function drawChasePlane(ctx, plane, time) {
  const cx = VIEW.width / 2, cy = VIEW.height * 0.615 - plane.pitch * 90;
  ctx.save();
  ctx.translate(cx, cy + Math.sin(time * 2.1) * 3 + plane.buffet * Math.sin(time * 47) * 5);
  ctx.rotate(plane.bank * 0.82);
  const S = 1.06;
  ctx.scale(S, S);
  // Propeller blur disc at the nose.
  ctx.save(); ctx.translate(0, -118);
  ctx.beginPath(); ctx.ellipse(0, 0, 96, 30, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(30,40,50,0.20)'; ctx.fill();
  ctx.strokeStyle = 'rgba(240,248,255,0.35)'; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const a = plane.propAngle + i * Math.PI * 2 / 3;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 92, Math.sin(a) * 28);
    ctx.strokeStyle = 'rgba(25,35,45,0.5)'; ctx.lineWidth = 7; ctx.stroke();
  }
  ctx.restore();
  // Main wing with dihedral, ailerons, stripes and nav lights.
  for (const side of [-1, 1]) {
    const wing = ctx.createLinearGradient(0, 0, side * 300, 0);
    wing.addColorStop(0, '#f7f2df'); wing.addColorStop(0.72, '#e8dfc4'); wing.addColorStop(1, '#d96f3f');
    ctx.beginPath();
    ctx.moveTo(side * 26, -34); ctx.lineTo(side * 298, 18); ctx.quadraticCurveTo(side * 316, 24, side * 306, 40);
    ctx.lineTo(side * 120, 44); ctx.lineTo(side * 30, 26); ctx.closePath();
    ctx.fillStyle = wing; ctx.fill(); ctx.strokeStyle = 'rgba(60,50,35,0.45)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 150, 6); ctx.lineTo(side * 292, 30); ctx.lineTo(side * 286, 42); ctx.lineTo(side * 148, 26); ctx.closePath();
    ctx.fillStyle = '#2e6f8e'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(side * 52, -22); ctx.lineTo(side * 128, -2); ctx.lineTo(side * 126, 12); ctx.lineTo(side * 54, -2); ctx.closePath();
    ctx.fillStyle = '#c94f38'; ctx.fill();
    // Strut and landing gear leg.
    ctx.beginPath(); ctx.moveTo(side * 34, 52); ctx.lineTo(side * 132, 30);
    ctx.strokeStyle = '#5a4a38'; ctx.lineWidth = 5; ctx.stroke();
    if (plane.gearDown) {
      ctx.beginPath(); ctx.moveTo(side * 58, 58); ctx.lineTo(side * 86, 118);
      ctx.strokeStyle = '#3c4650'; ctx.lineWidth = 8; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(side * 90, 132, 17, 24, side * 0.12, 0, Math.PI * 2);
      ctx.fillStyle = '#1d242c'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(side * 90, 132, 7, 10, 0, 0, Math.PI * 2); ctx.fillStyle = '#cfd8de'; ctx.fill();
    }
    const nav = side < 0 ? '#ff4545' : '#3dff7a';
    ctx.beginPath(); ctx.arc(side * 304, 32, 7, 0, Math.PI * 2); ctx.fillStyle = nav; ctx.fill();
    ctx.beginPath(); ctx.arc(side * 304, 32, 15, 0, Math.PI * 2); ctx.fillStyle = side < 0 ? 'rgba(255,69,69,0.22)' : 'rgba(61,255,122,0.22)'; ctx.fill();
  }
  // Tailplane and fin.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 16, 104); ctx.lineTo(side * 118, 128); ctx.lineTo(side * 112, 146); ctx.lineTo(side * 18, 132); ctx.closePath();
    ctx.fillStyle = '#e8dfc4'; ctx.fill(); ctx.strokeStyle = 'rgba(60,50,35,0.4)'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 70, 118); ctx.lineTo(side * 114, 130); ctx.lineTo(side * 110, 144); ctx.lineTo(side * 70, 134); ctx.closePath();
    ctx.fillStyle = '#c94f38'; ctx.fill();
  }
  // Fuselage: cream courier livery, teal cheatline, registration on the spine.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#cbbd97'); body.addColorStop(0.35, '#fbf6e3'); body.addColorStop(0.62, '#f3ead0'); body.addColorStop(1, '#b8a67f');
  ctx.beginPath();
  ctx.moveTo(0, -132);
  ctx.bezierCurveTo(34, -122, 46, -70, 44, -8);
  ctx.bezierCurveTo(42, 58, 30, 118, 13, 152);
  ctx.lineTo(-13, 152);
  ctx.bezierCurveTo(-30, 118, -42, 58, -44, -8);
  ctx.bezierCurveTo(-46, -70, -34, -122, 0, -132);
  ctx.closePath(); ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(70,58,38,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-43, 18); ctx.quadraticCurveTo(0, 34, 43, 18); ctx.lineTo(41, 40); ctx.quadraticCurveTo(0, 55, -41, 40); ctx.closePath();
  ctx.fillStyle = '#2e6f8e'; ctx.fill();
  // Engine cowling and exhausts.
  ctx.beginPath(); ctx.ellipse(0, -112, 34, 26, 0, 0, Math.PI * 2); ctx.fillStyle = '#c94f38'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -118, 15, 11, 0, 0, Math.PI * 2); ctx.fillStyle = '#7e2f20'; ctx.fill();
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(side * 40, -72, 7, 15, side * 0.3, 0, Math.PI * 2); ctx.fillStyle = '#4a4038'; ctx.fill();
  }
  // Canopy glass with sky reflection and the pilot's helmet inside.
  const glass = ctx.createLinearGradient(0, -84, 0, 6);
  glass.addColorStop(0, '#bfe9ff'); glass.addColorStop(0.45, '#4d94c4'); glass.addColorStop(1, '#1d4e6e');
  ctx.beginPath();
  ctx.moveTo(0, -88); ctx.bezierCurveTo(27, -82, 33, -38, 29, 2); ctx.quadraticCurveTo(0, 16, -29, 2);
  ctx.bezierCurveTo(-33, -38, -27, -82, 0, -88); ctx.closePath();
  ctx.fillStyle = glass; ctx.fill(); ctx.strokeStyle = '#17394f'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -34, 15, 0, Math.PI * 2); ctx.fillStyle = '#f2c14e'; ctx.fill(); // helmet
  ctx.beginPath(); ctx.arc(0, -38, 15, Math.PI * 1.05, Math.PI * 1.95); ctx.fillStyle = '#c94f38'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-20, -76); ctx.quadraticCurveTo(-6, -44, -12, -8); ctx.lineTo(-2, -8); ctx.quadraticCurveTo(-2, -44, -8, -74); ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
  // Fin with lantern emblem.
  ctx.beginPath(); ctx.moveTo(0, 74); ctx.quadraticCurveTo(30, 104, 26, 150); ctx.lineTo(-26, 150); ctx.quadraticCurveTo(-30, 104, 0, 74); ctx.closePath();
  ctx.fillStyle = '#2e6f8e'; ctx.fill(); ctx.strokeStyle = 'rgba(20,50,70,0.6)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 118, 13, 0, Math.PI * 2); ctx.fillStyle = '#ffc845'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 118, 7, 0, Math.PI * 2); ctx.fillStyle = '#fff3c4'; ctx.fill();
  ctx.fillStyle = '#17394f'; ctx.font = '800 17px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('LS-07', 0, 70);
  if (Math.sin(time * 6) > 0.86) { // tail strobe
    ctx.beginPath(); ctx.arc(0, 154, 10, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill();
  }
  ctx.restore();
}

function gauge(ctx, x, y, r, label, valueText, needleAngle, ticks = 10, dangerFrom = null) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#12222e'; ctx.fill();
  ctx.strokeStyle = '#8a97a3'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r - 4, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,196,90,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  for (let i = 0; i <= ticks; i++) {
    const a = Math.PI * 0.75 + i / ticks * Math.PI * 1.5;
    const inner = i % 5 === 0 ? r - 13 : r - 8;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
    ctx.lineTo(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4));
    ctx.strokeStyle = dangerFrom !== null && i / ticks >= dangerFrom ? '#ff5a5a' : '#d9ecf5'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(needleAngle) * (r - 12), y + Math.sin(needleAngle) * (r - 12));
  ctx.strokeStyle = '#ffc845'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fillStyle = '#e8eef2'; ctx.fill();
  ctx.fillStyle = '#a9c9d8'; ctx.font = `700 ${Math.max(10, r * 0.24)}px system-ui, sans-serif`; ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.52);
  ctx.fillStyle = '#ffffff'; ctx.font = `800 ${Math.max(12, r * 0.34)}px system-ui, sans-serif`;
  ctx.fillText(valueText, x, y - r * 0.34);
}
const needleFor = (fraction) => Math.PI * 0.75 + clamp(fraction, 0, 1) * Math.PI * 1.5;

export function drawCockpit(ctx, plane, headingText) {
  const W = VIEW.width, H = VIEW.height;
  // Nose and prop arc visible over the coaming.
  ctx.save(); ctx.translate(W / 2, H * 0.66);
  ctx.beginPath(); ctx.ellipse(0, 0, 150, 42, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(25,35,45,0.16)'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-72, 66); ctx.quadraticCurveTo(0, -34, 72, 66); ctx.lineTo(96, 120); ctx.lineTo(-96, 120); ctx.closePath();
  ctx.fillStyle = '#c94f38'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-72, 66); ctx.quadraticCurveTo(0, -34, 72, 66); ctx.lineTo(58, 84); ctx.quadraticCurveTo(0, 2, -58, 84); ctx.closePath();
  ctx.fillStyle = '#e0704f'; ctx.fill();
  ctx.restore();
  // Windshield pillars.
  ctx.fillStyle = '#20313d';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + side * 560, H); ctx.lineTo(W / 2 + side * 640, H);
    ctx.lineTo(W / 2 + side * 470, 0); ctx.lineTo(W / 2 + side * 400, 0); ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(0, 0, W, 26);
  // Dashboard.
  const dash = ctx.createLinearGradient(0, H * 0.68, 0, H);
  dash.addColorStop(0, '#2b3f4d'); dash.addColorStop(0.12, '#1b2c38'); dash.addColorStop(1, '#101e28');
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, H * 0.80); ctx.quadraticCurveTo(W / 2, H * 0.635, W, H * 0.80); ctx.lineTo(W, H); ctx.closePath();
  ctx.fillStyle = dash; ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,90,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, H * 0.80); ctx.quadraticCurveTo(W / 2, H * 0.635, W, H * 0.80); ctx.stroke();
  const gy = H * 0.845;
  gauge(ctx, W * 0.205, gy, 62, 'AIRSPEED', String(Math.round(plane.speed)), needleFor(plane.speed / 180), 18, 0.86);
  // Artificial horizon.
  const hx = W * 0.365, hy = gy, hr = 66;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(-plane.bank); ctx.translate(0, plane.pitch * 90);
  ctx.fillStyle = '#3d8fd1'; ctx.fillRect(-hr * 1.6, -hr * 1.8, hr * 3.2, hr * 1.8);
  ctx.fillStyle = '#8a6a42'; ctx.fillRect(-hr * 1.6, 0, hr * 3.2, hr * 1.8);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-hr * 1.6, -1.5, hr * 3.2, 3);
  ctx.restore();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.strokeStyle = '#8a97a3'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = '#ffc845'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hx - 42, hy); ctx.lineTo(hx - 14, hy); ctx.lineTo(hx, hy + 10); ctx.lineTo(hx + 14, hy); ctx.lineTo(hx + 42, hy); ctx.stroke();
  ctx.fillStyle = '#a9c9d8'; ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('HORIZON', hx, hy + hr * 0.62);
  gauge(ctx, W * 0.525, gy, 62, 'ALTITUDE', String(Math.round(plane.y)), needleFor((plane.y % 1000) / 1000), 10);
  gauge(ctx, W * 0.665, gy, 56, 'HEADING', headingText, needleFor(((plane.heading * 180 / Math.PI) % 360 + 360) % 360 / 360), 12);
  gauge(ctx, W * 0.79, gy, 52, 'FUEL %', String(Math.round(plane.fuel)), needleFor(plane.fuel / 100), 10, null);
  // Throttle quadrant with a red lever that tracks the real throttle.
  rounded(ctx, W * 0.865, H * 0.735, 118, 168, 14); ctx.fillStyle = '#0e1c26'; ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,255,0.4)'; ctx.stroke();
  ctx.fillStyle = '#a9c9d8'; ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('THROTTLE', W * 0.865 + 59, H * 0.735 + 24);
  const leverY = H * 0.735 + 140 - plane.throttle * 96;
  ctx.strokeStyle = '#5a6b76'; ctx.lineWidth = 8; ctx.beginPath();
  ctx.moveTo(W * 0.865 + 59, H * 0.735 + 140); ctx.lineTo(W * 0.865 + 59, leverY); ctx.stroke();
  ctx.beginPath(); ctx.arc(W * 0.865 + 59, leverY, 17, 0, Math.PI * 2); ctx.fillStyle = '#d63c2e'; ctx.fill();
  ctx.beginPath(); ctx.arc(W * 0.865 + 53, leverY - 6, 6, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.fill();
  // Gear and flap lamps.
  const lamp = (x, label, on, colour) => {
    ctx.beginPath(); ctx.arc(x, H * 0.955, 10, 0, Math.PI * 2); ctx.fillStyle = on ? colour : '#33424e'; ctx.fill();
    ctx.fillStyle = '#d9ecf5'; ctx.font = '700 13px system-ui, sans-serif'; ctx.fillText(label, x + 34, H * 0.955 + 5);
  };
  lamp(W * 0.16, 'GEAR', plane.gearDown, '#3dff7a');
  lamp(W * 0.30, 'FLAPS', plane.flaps, '#ffc845');
  lamp(W * 0.44, 'STALL', plane.buffet > 0.4, '#ff4545');
  // Yoke.
  ctx.save(); ctx.translate(W * 0.525, H * 1.005); ctx.rotate(plane.bank * 0.7);
  ctx.strokeStyle = '#0c161e'; ctx.lineWidth = 17; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, 92, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 30); ctx.lineTo(0, -52); ctx.stroke();
  ctx.restore();
}

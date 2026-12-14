// Flight deck screen graphics, drawn once per flight phase into one atlas (no per-frame canvas redraws).
// Everything is generic: no real manufacturer layout, fonts or logos. Colors are calm and steady.
import * as THREE from '../../three.js';
import { canvasTexture } from '../../kit/util.js';

export const ATLAS = 1024, TILE = 340, COLS = 3;
/** Tile index of each screen in the atlas. */
export const SLOT = { capPFD: 0, capND: 1, eicas: 2, foND: 3, foPFD: 4, lower: 5, cduL: 6, cduR: 7, spare: 8 };
/** UV rectangle [u0, v0, u1, v1] of a slot (texture v runs up). */
export function slotUV(i) {
  const cx = i % COLS, cy = Math.floor(i / COLS);
  const u0 = (cx * TILE + 2) / ATLAS, u1 = ((cx + 1) * TILE - 2) / ATLAS;
  const v1 = 1 - (cy * TILE + 2) / ATLAS, v0 = 1 - ((cy + 1) * TILE - 2) / ATLAS;
  return [u0, v0, u1, v1];
}

const F = (px, w = 600) => `${w} ${px}px "DejaVu Sans Mono", "Menlo", "Consolas", monospace`;
const SANS = (px, w = 600) => `${w} ${px}px "DejaVu Sans", "Helvetica", "Arial", sans-serif`;
const GREEN = '#5fd38a', CYAN = '#5cc8e6', MAG = '#d66ad0', WHITE = '#eef0f0', AMBER = '#e8b34a', GRAY = '#8b9096';
const SKY = '#3e74a8', EARTH = '#7a5a3c';

/** Phase parameters for the screens. */
export const PHASES = {
  gate: { pitch: 0, roll: 0, spd: 0, alt: 640, hdg: 180, n1: 0, gear: 'down', flaps: 0, ground: true, fma: ['', 'HDG', ''], lower: 'doors', fuel: '14.6', route: 'gate' },
  roll: { pitch: 0, roll: 0, spd: 0, alt: 640, hdg: 270, n1: 92, gear: 'down', flaps: 5, ground: true, fma: ['THR TO', 'RWY', 'TO'], lower: 'doors', fuel: '14.5', route: 'dep' },
  cruise: { pitch: 2.4, roll: 0, spd: 280, alt: 36000, hdg: 88, n1: 84, gear: 'up', flaps: 0, fma: ['SPEED', 'LNAV', 'VNAV PTH'], lower: 'fuel', fuel: '10.9', route: 'cruise' },
  storm: { pitch: 2.4, roll: 0, spd: 280, alt: 36000, hdg: 88, n1: 84, gear: 'up', flaps: 0, fma: ['SPEED', 'LNAV', 'VNAV PTH'], lower: 'fuel', fuel: '10.6', route: 'cruise', wx: true },
  approach: { pitch: 2.6, roll: 0, spd: 140, alt: 1200, hdg: 270, n1: 58, gear: 'down', flaps: 30, fma: ['SPEED', 'LOC', 'G/S'], lower: 'doors', fuel: '7.2', route: 'app', ils: [0, 0], ra: 560 },
  gust: { pitch: 2.4, roll: -3, spd: 148, alt: 1400, hdg: 270, n1: 62, gear: 'down', flaps: 30, fma: ['SPEED', 'LOC', 'G/S'], lower: 'doors', fuel: '6.8', route: 'app', ils: [0.35, -0.25], ra: 760, wind: '320/24G35' },
  goaround: { pitch: 14, roll: 0, spd: 150, alt: 900, hdg: 270, n1: 95, gear: 'up', flaps: 15, fma: ['THR GA', 'GA TRK', 'GA'], lower: 'doors', fuel: '6.6', route: 'app' },
};

// ------------------------------------------------------------------ drawing pieces
function frame(c, x, y, s) {
  c.fillStyle = '#07090b'; c.fillRect(x, y, s, s);
  const g = c.createLinearGradient(x, y, x, y + s); g.addColorStop(0, 'rgba(255,255,255,0.035)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(x, y, s, s);
}
function text(c, str, x, y, px, color, align = 'left', mono = true) { c.font = mono ? F(px) : SANS(px); c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(str, x, y); }

export function drawPFD(c, x, y, s, p, { blankSpeed = false, blankAlt = false } = {}) {
  frame(c, x, y, s);
  const cx = x + s * 0.5, cy = y + s * 0.47, R = s * 0.27;
  // attitude ball, clipped to a rounded box
  c.save(); c.beginPath(); c.rect(cx - R, cy - R, R * 2, R * 2); c.clip();
  c.translate(cx, cy); c.rotate((p.roll || 0) * Math.PI / 180);
  const off = (p.pitch || 0) * R / 22;
  c.fillStyle = SKY; c.fillRect(-R * 2, -R * 3 + off, R * 4, R * 3);
  c.fillStyle = EARTH; c.fillRect(-R * 2, off, R * 4, R * 3);
  c.strokeStyle = WHITE; c.lineWidth = 2; c.beginPath(); c.moveTo(-R * 2, off); c.lineTo(R * 2, off); c.stroke();
  c.lineWidth = 1.5;
  for (let d = -20; d <= 20; d += 5) { if (!d) continue; const yy = off - d * R / 22, w = d % 10 ? R * 0.18 : R * 0.36; c.beginPath(); c.moveTo(-w, yy); c.lineTo(w, yy); c.stroke(); if (!(d % 10)) { text(c, String(Math.abs(d)), -w - 14, yy, 12, WHITE, 'center'); text(c, String(Math.abs(d)), w + 14, yy, 12, WHITE, 'center'); } }
  c.restore();
  c.strokeStyle = '#2a2e33'; c.lineWidth = 3; c.strokeRect(cx - R, cy - R, R * 2, R * 2);
  // aircraft symbol
  c.fillStyle = '#111'; c.strokeStyle = '#f2cf4a'; c.lineWidth = 3;
  for (const sgn of [-1, 1]) { c.beginPath(); c.moveTo(cx + sgn * R * 0.72, cy); c.lineTo(cx + sgn * R * 0.32, cy); c.lineTo(cx + sgn * R * 0.32, cy + 8); c.stroke(); }
  c.fillStyle = '#f2cf4a'; c.fillRect(cx - 4, cy - 4, 8, 8);
  // roll scale
  c.strokeStyle = WHITE; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, cy, R * 0.96, Math.PI * 1.25, Math.PI * 1.75); c.stroke();
  for (const a of [-45, -30, -20, -10, 0, 10, 20, 30, 45]) { const t = (a - 90) * Math.PI / 180, r1 = R * 0.96, r2 = r1 - (a % 30 ? 5 : 9); c.beginPath(); c.moveTo(cx + Math.cos(t) * r1, cy + Math.sin(t) * r1); c.lineTo(cx + Math.cos(t) * r2, cy + Math.sin(t) * r2); c.stroke(); }
  // ILS diamonds
  if (p.ils) {
    c.strokeStyle = WHITE; c.lineWidth = 1.5;
    for (let i = -2; i <= 2; i++) { if (!i) continue; c.beginPath(); c.arc(cx + i * R * 0.3, cy + R * 1.08, 3, 0, 7); c.stroke(); c.beginPath(); c.arc(cx + R * 1.08, cy + i * R * 0.3, 3, 0, 7); c.stroke(); }
    c.fillStyle = MAG;
    const dx = cx + p.ils[0] * R * 0.6, dy = cy + p.ils[1] * R * 0.6;
    for (const [px2, py2, hz] of [[dx, cy + R * 1.08, 1], [cx + R * 1.08, dy, 0]]) { c.beginPath(); if (hz) { c.moveTo(px2 - 8, py2); c.lineTo(px2, py2 - 5); c.lineTo(px2 + 8, py2); c.lineTo(px2, py2 + 5); } else { c.moveTo(px2, py2 - 8); c.lineTo(px2 + 5, py2); c.lineTo(px2, py2 + 8); c.lineTo(px2 - 5, py2); } c.fill(); }
  }
  // FMA
  c.fillStyle = '#15191d'; c.fillRect(x + s * 0.17, y + 4, s * 0.66, 24);
  const fx = [0.28, 0.5, 0.72];
  (p.fma || []).forEach((f, i) => { if (f) text(c, f, x + s * fx[i], y + 16, 13, GREEN, 'center'); });
  // speed tape
  const tw = s * 0.13, tx = x + s * 0.025, th = s * 0.62, ty = cy - th / 2;
  c.fillStyle = '#3b4148'; c.fillRect(tx, ty, tw, th);
  if (!blankSpeed) {
    if (p.ground && !p.spd) { text(c, '- -', tx + tw / 2, cy, 14, WHITE, 'center'); }
    else {
      c.save(); c.beginPath(); c.rect(tx, ty, tw, th); c.clip();
      for (let v = Math.floor((p.spd - 40) / 10) * 10; v <= p.spd + 40; v += 10) { const yy = cy - (v - p.spd) * th / 80; c.strokeStyle = WHITE; c.lineWidth = 1.5; c.beginPath(); c.moveTo(tx + tw - 8, yy); c.lineTo(tx + tw, yy); c.stroke(); if (!(v % 20)) text(c, String(v), tx + tw - 12, yy, 13, WHITE, 'right'); }
      c.restore();
      c.fillStyle = '#000'; c.fillRect(tx - 2, cy - 12, tw + 4, 24); c.strokeStyle = WHITE; c.lineWidth = 1.5; c.strokeRect(tx - 2, cy - 12, tw + 4, 24);
      text(c, String(Math.round(p.spd)), tx + tw / 2, cy + 1, 16, WHITE, 'center');
    }
  }
  // altitude tape
  const ax = x + s * 0.80, aw = s * 0.15;
  c.fillStyle = '#3b4148'; c.fillRect(ax, ty, aw, th);
  if (!blankAlt) {
    c.save(); c.beginPath(); c.rect(ax, ty, aw, th); c.clip();
    const step = p.alt > 5000 ? 100 : 100, span = 800;
    for (let v = Math.floor((p.alt - span / 2) / step) * step; v <= p.alt + span / 2; v += step) { const yy = cy - (v - p.alt) * th / span; c.strokeStyle = WHITE; c.lineWidth = 1.5; c.beginPath(); c.moveTo(ax, yy); c.lineTo(ax + 7, yy); c.stroke(); if (!(v % 200)) text(c, String(v), ax + 10, yy, 11, WHITE, 'left'); }
    c.restore();
    c.fillStyle = '#000'; c.fillRect(ax - 2, cy - 12, aw + 4, 24); c.strokeStyle = WHITE; c.strokeRect(ax - 2, cy - 12, aw + 4, 24);
    text(c, String(Math.round(p.alt)), ax + aw / 2, cy + 1, 14, WHITE, 'center');
  }
  if (p.ra) text(c, String(p.ra), cx, cy + R * 0.72, 15, WHITE, 'center');
  // heading
  c.strokeStyle = WHITE; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, y + s * 1.18, s * 0.36, Math.PI * 1.32, Math.PI * 1.68); c.stroke();
  for (let d = -30; d <= 30; d += 5) { const t = (d - 90) * Math.PI / 180 * 0.9, r1 = s * 0.36; c.beginPath(); c.moveTo(cx + Math.cos(t) * r1, y + s * 1.18 + Math.sin(t) * r1); c.lineTo(cx + Math.cos(t) * (r1 - (d % 10 ? 4 : 8)), y + s * 1.18 + Math.sin(t) * (r1 - (d % 10 ? 4 : 8))); c.stroke(); }
  c.fillStyle = '#000'; c.fillRect(cx - 22, y + s * 0.8, 44, 20); c.strokeRect(cx - 22, y + s * 0.8, 44, 20);
  text(c, String(Math.round(p.hdg)).padStart(3, '0'), cx, y + s * 0.8 + 11, 13, WHITE, 'center');
  // selected values (cyan)
  text(c, p.ground ? '' : String(p.spd), tx + tw / 2, ty - 10, 12, CYAN, 'center');
  text(c, p.ground ? '5000' : p.alt > 20000 ? '36000' : '3000', ax + aw / 2, ty - 10, 12, CYAN, 'center');
}

export function drawND(c, x, y, s, p) {
  frame(c, x, y, s);
  const cx = x + s * 0.5, cy = y + s * 0.84, R = s * 0.66;
  // compass arc
  c.strokeStyle = WHITE; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, cy, R, Math.PI * 1.2, Math.PI * 1.8); c.stroke();
  for (let d = -40; d <= 40; d += 5) { const t = (d - 90) * Math.PI / 180; c.beginPath(); c.moveTo(cx + Math.cos(t) * R, cy + Math.sin(t) * R); c.lineTo(cx + Math.cos(t) * (R - (d % 10 ? 5 : 10)), cy + Math.sin(t) * (R - (d % 10 ? 5 : 10))); c.stroke(); if (!(d % 30)) { const h = ((Math.round(p.hdg / 10) * 10 + d) + 360) % 360; text(c, String(Math.round(h / 10)), cx + Math.cos(t) * (R - 22), cy + Math.sin(t) * (R - 22), 12, WHITE, 'center'); } }
  c.setLineDash([4, 6]); c.strokeStyle = 'rgba(220,225,230,0.55)'; c.beginPath(); c.arc(cx, cy, R * 0.5, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); c.setLineDash([]);
  text(c, String(Math.round(p.hdg)).padStart(3, '0'), cx, y + 18, 15, WHITE, 'center');
  // weather returns (storm phase): calm, soft-edged blobs, never flashing
  if (p.wx) {
    const wx = cx + s * 0.06, wy = cy - R * 0.62;
    const blob = (r, col) => { const g = c.createRadialGradient(wx, wy, r * 0.2, wx, wy, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(wx, wy, r * 1.15, r * 0.85, 0.3, 0, 7); c.fill(); };
    blob(s * 0.17, 'rgba(70,170,90,0.85)'); blob(s * 0.11, 'rgba(220,200,70,0.9)'); blob(s * 0.06, 'rgba(200,70,60,0.95)');
    text(c, 'WXR', x + s * 0.06, y + s * 0.93, 12, CYAN, 'left');
  }
  // route (magenta) and waypoints
  const names = { gate: ['RW18', 'DEPRT'], dep: ['DEPRT', 'KAPEL'], cruise: ['KAPEL', 'TORVO'], app: ['FAF', 'RW27'] }[p.route || 'cruise'];
  c.strokeStyle = MAG; c.lineWidth = 2.5; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx, cy - R * 1.05); c.stroke();
  const wpt = (yy, n) => { c.strokeStyle = WHITE; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx, yy - 6); c.lineTo(cx + 6, yy); c.lineTo(cx, yy + 6); c.lineTo(cx - 6, yy); c.closePath(); c.stroke(); text(c, n, cx + 12, yy, 12, WHITE, 'left'); };
  wpt(cy - R * 0.45, names[0]); wpt(cy - R * 0.92, names[1]);
  // own aircraft
  c.strokeStyle = '#f2cf4a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(cx, cy - 12); c.lineTo(cx + 8, cy + 8); c.lineTo(cx - 8, cy + 8); c.closePath(); c.stroke();
  text(c, p.ground ? 'GS 0' : `GS ${Math.round(p.spd * (p.alt > 20000 ? 1.65 : 1.0))}`, x + 8, y + 16, 12, WHITE, 'left');
  if (p.wind) { text(c, p.wind, x + 8, y + 34, 12, WHITE, 'left'); c.strokeStyle = WHITE; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 22, y + 48); c.lineTo(x + 36, y + 60); c.stroke(); }
  text(c, p.wx ? '40' : '10', cx - R * 0.5 - 4, cy - R * 0.25, 11, GRAY, 'right');
}

function dial(c, cx, cy, r, frac, label, val) {
  c.strokeStyle = '#4b5158'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.1); c.stroke();
  c.strokeStyle = WHITE; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, r, Math.PI * 0.75, Math.PI * (0.75 + 1.35 * frac)); c.stroke();
  const a = Math.PI * (0.75 + 1.35 * frac); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); c.stroke();
  c.fillStyle = '#000'; c.fillRect(cx + 2, cy - r * 0.62, r * 0.95, 20); c.strokeStyle = WHITE; c.lineWidth = 1; c.strokeRect(cx + 2, cy - r * 0.62, r * 0.95, 20);
  text(c, val, cx + 2 + r * 0.48, cy - r * 0.62 + 11, 13, WHITE, 'center');
  if (label) text(c, label, cx, cy + r * 0.55, 11, GRAY, 'center');
}

export function drawEICAS(c, x, y, s, p) {
  frame(c, x, y, s);
  const n1 = p.n1 || 0;
  for (const [i, k] of [[0, 1], [1, 1]]) {
    const cx = x + s * (0.28 + i * 0.44);
    dial(c, cx, y + s * 0.2, s * 0.12, n1 / 110, i ? '' : 'N1', n1 ? n1.toFixed(1) : '0.0');
    dial(c, cx, y + s * 0.48, s * 0.1, n1 ? 0.55 + n1 / 400 : 0.02, i ? '' : 'EGT', n1 ? String(Math.round(420 + n1 * 3)) : '25');
    void k;
  }
  text(c, 'N1', x + s * 0.5, y + s * 0.2, 12, CYAN, 'center'); text(c, 'EGT', x + s * 0.5, y + s * 0.48, 12, CYAN, 'center');
  c.strokeStyle = '#2d3238'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 10, y + s * 0.64); c.lineTo(x + s - 10, y + s * 0.64); c.stroke();
  text(c, 'TOTAL FUEL', x + s * 0.08, y + s * 0.72, 13, CYAN, 'left'); text(c, p.fuel, x + s * 0.62, y + s * 0.72, 18, WHITE, 'left'); text(c, 'x1000', x + s * 0.82, y + s * 0.725, 10, GRAY, 'left');
  // gear and flaps
  text(c, 'GEAR', x + s * 0.08, y + s * 0.84, 12, CYAN, 'left');
  if (p.gear === 'down') for (let i = 0; i < 3; i++) { c.strokeStyle = GREEN; c.lineWidth = 2; c.strokeRect(x + s * (0.27 + i * 0.12), y + s * 0.81, s * 0.1, 18); text(c, 'DN', x + s * (0.32 + i * 0.12), y + s * 0.81 + 10, 11, GREEN, 'center'); }
  else text(c, 'UP', x + s * 0.3, y + s * 0.84, 13, WHITE, 'left');
  text(c, 'FLAPS', x + s * 0.66, y + s * 0.84, 12, CYAN, 'left'); text(c, String(p.flaps), x + s * 0.88, y + s * 0.84, 15, GREEN, 'left');
  text(c, p.ground && !p.n1 ? 'PARK BRAKE SET' : '', x + s * 0.5, y + s * 0.94, 12, GREEN, 'center');
}

export function drawLower(c, x, y, s, p) {
  frame(c, x, y, s);
  if (p.lower === 'fuel') {
    text(c, 'FUEL', x + s * 0.5, y + 18, 14, WHITE, 'center');
    const tanks = [['L', 0.15], ['CTR', 0.42], ['R', 0.69]];
    for (const [n, fx] of tanks) { c.strokeStyle = WHITE; c.lineWidth = 1.5; c.strokeRect(x + s * fx, y + s * 0.3, s * 0.18, s * 0.3); c.fillStyle = 'rgba(95,211,138,0.35)'; const f = n === 'CTR' ? 0.15 : 0.75; c.fillRect(x + s * fx + 2, y + s * 0.3 + s * 0.3 * (1 - f), s * 0.18 - 4, s * 0.3 * f - 2); text(c, n, x + s * (fx + 0.09), y + s * 0.25, 12, CYAN, 'center'); }
    text(c, 'FUEL USED  3.9', x + s * 0.5, y + s * 0.75, 13, WHITE, 'center');
  } else {
    text(c, 'DOORS', x + s * 0.5, y + 18, 14, WHITE, 'center');
    // plan view outline with door boxes
    c.strokeStyle = WHITE; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + s * 0.5, y + s * 0.14); c.quadraticCurveTo(x + s * 0.62, y + s * 0.2, x + s * 0.62, y + s * 0.32); c.lineTo(x + s * 0.62, y + s * 0.9); c.lineTo(x + s * 0.38, y + s * 0.9); c.lineTo(x + s * 0.38, y + s * 0.32); c.quadraticCurveTo(x + s * 0.38, y + s * 0.2, x + s * 0.5, y + s * 0.14); c.stroke();
    for (const [fx, fy] of [[0.36, 0.3], [0.62, 0.3], [0.36, 0.84], [0.62, 0.84], [0.6, 0.45]]) { c.fillStyle = GREEN; c.fillRect(x + s * fx - 5, y + s * fy - 8, 10, 16); }
    text(c, 'ALL CLOSED', x + s * 0.5, y + s * 0.96, 12, GREEN, 'center');
  }
}

export function drawCDU(c, x, y, s, p, side) {
  frame(c, x, y, s);
  c.fillStyle = '#0a0d10'; c.fillRect(x + 8, y + 8, s - 16, s - 16);
  const L = p.route === 'cruise' ? ['PROGRESS', 'KAPEL   FL360', 'TORVO   1342z', 'DEST    1430z', 'FUEL    7.1'] : p.route === 'app' ? ['APPROACH', 'RW27  ILS', 'FLAPS 30', 'VREF  136', 'WIND CORR +5'] : ['TAKEOFF REF', 'FLAPS 5', 'V1  138', 'VR  142', 'V2  147'];
  text(c, side === 'R' ? 'LEGS' : L[0], x + s * 0.5, y + 26, 16, WHITE, 'center');
  L.slice(1).forEach((l, i) => text(c, side === 'R' ? ['KAPEL  270/FL360', 'TORVO  280/FL360', 'MIDLE  280/FL360', 'RW27   136/  640'][i] : l, x + 20, y + 62 + i * 30, 15, i % 2 ? CYAN : GREEN, 'left'));
  text(c, '<INDEX', x + 20, y + s - 30, 14, WHITE, 'left'); text(c, 'EXEC>', x + s - 20, y + s - 30, 14, WHITE, 'right');
}

/** Build (cached) the screen atlas for one phase. */
export function atlasFor(phase) {
  const p = PHASES[phase] || PHASES.gate;
  return canvasTexture('pl-screens-' + phase, (c, w, h) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    const at = i => [(i % COLS) * TILE, Math.floor(i / COLS) * TILE];
    const dyn = phase === 'roll' || phase === 'approach' || phase === 'gust';
    { const [x, y] = at(SLOT.capPFD); drawPFD(c, x, y, TILE, p, { blankSpeed: phase === 'roll' }); }
    { const [x, y] = at(SLOT.foPFD); drawPFD(c, x, y, TILE, p); }
    { const [x, y] = at(SLOT.capND); drawND(c, x, y, TILE, p); }
    { const [x, y] = at(SLOT.foND); drawND(c, x, y, TILE, p); }
    { const [x, y] = at(SLOT.eicas); drawEICAS(c, x, y, TILE, p); }
    { const [x, y] = at(SLOT.lower); drawLower(c, x, y, TILE, p); }
    { const [x, y] = at(SLOT.cduL); drawCDU(c, x, y, TILE, p, 'L'); }
    { const [x, y] = at(SLOT.cduR); drawCDU(c, x, y, TILE, p, 'R'); }
    void dyn;
  }, { size: ATLAS, wrap: false, aniso: 8 });
}

// ------------------------------------------------------------------ scrolling tapes (texture offset only; drawn once)
/**
 * Horizontal tape for the task dock: values min..max across the texture, ticks every `minor`, labels every `major`,
 * marks [{ v, text }] drawn as colored bugs. Returns { tex, min, max }.
 */
export function dockTape(key, { min, max, minor, major, marks = [], unit = '' }) {
  const W = 1024, H = 128;
  const tex = canvasTexture('pl-dock-' + key, (c) => {
    c.fillStyle = '#20262c'; c.fillRect(0, 0, W, H);
    const px = v => (v - min) / (max - min) * W;
    c.strokeStyle = '#d8dcde'; c.lineWidth = 2;
    for (let v = Math.ceil(min / minor) * minor; v <= max; v += minor) { const xx = px(v), big = !(v % major); c.beginPath(); c.moveTo(xx, H); c.lineTo(xx, H - (big ? 30 : 16)); c.stroke(); if (big) text(c, String(v), xx, H - 50, 26, '#eef0f0', 'center'); }
    for (const m of marks) {
      const xx = px(m.v);
      c.fillStyle = m.color || '#e3a34a'; c.beginPath(); c.moveTo(xx, H - 34); c.lineTo(xx - 11, H - 4); c.lineTo(xx + 11, H - 4); c.closePath(); c.fill();
      c.font = SANS(30, 700); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = m.color || '#e3a34a'; c.fillText(m.text, xx, 22);
    }
    if (unit) { /* unit is shown in the prompt */ }
  }, { w: W, h: H, wrap: false, aniso: 8 });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  return { tex, min, max };
}
/** Vertical tape that sits over the PFD speed or altitude scale (values increase upward). */
export function pfdTape(key, { min, max, minor, major, marks = [], right = false }) {
  const W = 128, H = 1024;
  const tex = canvasTexture('pl-pfd-' + key, (c) => {
    c.fillStyle = '#3b4148'; c.fillRect(0, 0, W, H);
    const py = v => H - (v - min) / (max - min) * H;
    c.strokeStyle = '#eef0f0'; c.lineWidth = 2;
    for (let v = Math.ceil(min / minor) * minor; v <= max; v += minor) { const yy = py(v), big = !(v % major); if (right) { c.beginPath(); c.moveTo(0, yy); c.lineTo(big ? 22 : 12, yy); c.stroke(); if (big) text(c, String(v), 30, yy, 26, '#eef0f0', 'left'); } else { c.beginPath(); c.moveTo(W, yy); c.lineTo(W - (big ? 22 : 12), yy); c.stroke(); if (big) text(c, String(v), W - 30, yy, 26, '#eef0f0', 'right'); } }
    for (const m of marks) { const yy = py(m.v); c.fillStyle = '#e3a34a'; c.font = SANS(22, 700); c.textAlign = right ? 'right' : 'left'; c.textBaseline = 'middle'; c.fillText(m.text, right ? W - 4 : 4, yy); }
  }, { w: W, h: H, wrap: false });
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return { tex, min, max };
}

// Fire engine (pumper). Generic markings, unit number 7.
import { THREE, Builder, atlas, skin, finishVehicle, V3, label, draw, rawQuad, rawBox } from './veh-core.js';
import { clamp } from './util.js';

const RED = 0x9c1c1e, WHITE = 0xe4e3de, STEEL = 0xb6babd, DARK = 0x18191b, GOLD = '#d6b250';
const cssRed = '#9c1c1e';

function gauge(c, x, y, r, o = {}) {
  const g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, '#f2f3f4'); g.addColorStop(0.5, '#8d9195'); g.addColorStop(1, '#d9dbdc');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.fillStyle = '#f3f2ec'; c.beginPath(); c.arc(x, y, r * 0.86, 0, 7); c.fill();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  if (o.zone) { c.strokeStyle = o.zone; c.lineWidth = r * 0.09; c.beginPath(); c.arc(x, y, r * 0.74, a0 + (a1 - a0) * 0.72, a1); c.stroke(); }
  c.strokeStyle = '#151515';
  const n = o.ticks || 30;
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, big = i % 5 === 0, r0 = r * (big ? 0.62 : 0.7), r1 = r * 0.8; c.lineWidth = big ? Math.max(1.5, r * 0.035) : 1; c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c.stroke(); }
  if (o.nums) o.nums.forEach((t, i) => { const a = a0 + (a1 - a0) * i / (o.nums.length - 1); label(c, t, x + Math.cos(a) * r * 0.46, y + Math.sin(a) * r * 0.46, r * 0.17, '#1a1a1a'); });
  if (o.text) label(c, o.text, x, y + r * 0.42, r * 0.15, '#333', { weight: 600 });
  const na = a0 + (a1 - a0) * (o.val ?? 0.35);
  c.strokeStyle = '#1a1a1a'; c.lineWidth = Math.max(2, r * 0.05); c.lineCap = 'round'; c.beginPath(); c.moveTo(x - Math.cos(na) * r * 0.15, y - Math.sin(na) * r * 0.15); c.lineTo(x + Math.cos(na) * r * 0.68, y + Math.sin(na) * r * 0.68); c.stroke(); c.lineCap = 'butt';
  c.fillStyle = '#2a2a2a'; c.beginPath(); c.arc(x, y, r * 0.09, 0, 7); c.fill();
  c.globalAlpha = 0.18; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x - r * 0.25, y - r * 0.38, r * 0.45, r * 0.2, -0.5, 0, 7); c.fill(); c.globalAlpha = 1;
}
function brushed(c, w, h, base = [182, 186, 189]) {
  c.fillStyle = `rgb(${base})`; c.fillRect(0, 0, w, h);
  let s = 5; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < h * 1.5; i++) { const v = r() * 40 - 20; c.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 260})`; c.fillRect(r() * w * 0.5 - 20, r() * h, w * (0.3 + r() * 0.7), 1); }
}
export const PUMP_PX = { w: 512, h: 576, d1: [100, 486], d2: [230, 486], intake: [390, 482], levers: [76, 196, 316, 436], leverY: 395 };

function fireRegions(a) {
  a.add('pumpPanel', 512, 576, (c, w, h) => {
    brushed(c, w, h);
    c.strokeStyle = '#6d7175'; c.lineWidth = 4; c.strokeRect(3, 3, w - 6, h - 6);
    for (const [x, y] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14], [w / 2, 12], [w / 2, h - 12]]) { c.fillStyle = '#7b7f83'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); c.fillStyle = '#d9dbdc'; c.beginPath(); c.arc(x - 1, y - 1, 2, 0, 7); c.fill(); }
    // instrument panel
    c.fillStyle = '#17181a'; draw.rrect(c, 24, 26, w - 48, 232, 10); c.fill(); c.strokeStyle = '#3a3c3f'; c.lineWidth = 2; c.stroke();
    gauge(c, 118, 122, 76, { nums: ['-30', '0', '100', '200', '300', '400'], text: 'PSI', val: 0.3, zone: '#b3262a' });
    gauge(c, 394, 122, 76, { nums: ['0', '100', '200', '300', '400'], text: 'PSI', val: 0.46, zone: '#b3262a' });
    label(c, 'INTAKE', 118, 228, 19, '#e9e9e4'); label(c, 'DISCHARGE', 394, 228, 19, '#e9e9e4');
    // pressure governor
    c.fillStyle = '#2b2d30'; draw.rrect(c, 206, 44, 100, 96, 6); c.fill(); c.fillStyle = '#0d1a12'; c.fillRect(216, 54, 80, 34);
    label(c, '150', 256, 72, 26, '#63d68a', { font: '"Courier New", monospace' }); label(c, 'PRESSURE', 256, 100, 11, '#c8c9ca', { weight: 600 });
    for (const x of [228, 256, 284]) { c.fillStyle = '#55585c'; c.beginPath(); c.arc(x, 124, 8, 0, 7); c.fill(); c.fillStyle = '#86898d'; c.beginPath(); c.arc(x - 1, 123, 5, 0, 7); c.fill(); }
    // tank level
    label(c, 'WATER', 256, 158, 12, '#c8c9ca', { weight: 600 });
    for (let i = 0; i < 8; i++) { c.fillStyle = i < 2 ? '#1d2a3a' : '#3f8fd8'; c.fillRect(214 + i * 11, 170, 8, 20); }
    label(c, 'FULL', 256, 206, 11, '#8fbbe6', { weight: 600 });
    // discharge gauges with color plates
    const cols = [['#b3262a', '#fff'], ['#2a5db0', '#fff'], ['#d2a61e', '#151515'], ['#cf6a1f', '#fff']];
    PUMP_PX.levers.forEach((x, i) => {
      gauge(c, x, 318, 40, { val: 0.2 + i * 0.09, ticks: 20 });
      c.fillStyle = cols[i][0]; draw.rrect(c, x - 46, 370, 92, 50, 5); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 1.5; c.stroke();
      label(c, 'DISCHARGE', x, 381, 10, cols[i][1], { weight: 600 }); label(c, String(i + 1), x - 30, 402, 22, cols[i][1]);
    });
    // outlet bezels
    const bez = (x, y, r, col, txt) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = '#5c6063'; c.beginPath(); c.arc(x, y, r * 0.78, 0, 7); c.fill(); label(c, txt, x, y - r - 12, 15, '#1c1c1c'); };
    bez(PUMP_PX.d1[0], PUMP_PX.d1[1], 42, '#b3262a', '1'); bez(PUMP_PX.d2[0], PUMP_PX.d2[1], 42, '#2a5db0', '2'); bez(PUMP_PX.intake[0], PUMP_PX.intake[1], 66, '#3b3d40', 'INTAKE');
    for (let i = 0; i < 6; i++) { c.fillStyle = '#1d1e20'; c.beginPath(); c.arc(40 + i * 44, 556, 8, 0, 7); c.fill(); c.fillStyle = '#44474a'; c.beginPath(); c.arc(39 + i * 44, 555, 4, 0, 7); c.fill(); }
    label(c, 'DRAINS', 300, 556, 12, '#2a2a2a', { align: 'left', weight: 600 });
  }, { spec: 0.6 });
  a.add('hoseTop', 128, 128, (c, w, h) => {
    c.fillStyle = '#2a2925'; c.fillRect(0, 0, w, h);
    let s = 3; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let x = 0; x < w; x += 8) { const yel = x < 40, v = r() * 14 - 7; c.fillStyle = yel ? `rgb(${203 + v},${172 + v},${62 + v})` : `rgb(${214 + v},${207 + v},${178 + v})`; c.fillRect(x + 1, 0, 6, h); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(x + 2, 0, 1.5, h); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x + 5.5, 0, 1.5, h); }
    c.fillStyle = 'rgba(160,40,40,0.5)'; for (let x = 44; x < w; x += 16) c.fillRect(x, 0, 1.2, h);
  }, { spec: 0.03 });
  a.add('hoseEnd', 128, 64, (c, w, h) => {
    c.fillStyle = '#1b1a18'; c.fillRect(0, 0, w, h);
    for (let y = 2; y < h; y += 9) for (let x = 2, k = 0; x < w; x += 42, k++) { c.fillStyle = k === 0 ? '#c9aa3c' : '#d3ccb0'; draw.rrect(c, x, y, 38, 7, 3.5); c.fill(); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x + 3, y + 5, 32, 1.5); }
  }, { spec: 0.03 });
  const onRed = (txt, px, col, o = {}) => (c, w, h) => { c.fillStyle = o.bg || cssRed; c.fillRect(0, 0, w, h); label(c, txt, w / 2, h / 2 + 1, px, col, { maxW: w - 10, stroke: o.stroke ?? '#2a1a08', strokeW: o.sw ?? 5, ...o }); };
  a.add('e7', 256, 64, onRed('ENGINE 7', 46, GOLD), { spec: 1, env: 0.22 });
  a.add('fr', 256, 48, onRed('FIRE RESCUE', 34, GOLD), { spec: 1, env: 0.22 });
  a.add('n7', 96, 96, onRed('7', 84, '#e9e7e0', { sw: 7 }), { spec: 1, env: 0.22 });
  a.add('n7w', 96, 96, onRed('7', 80, cssRed, { bg: '#e4e3de', stroke: '#e4e3de', sw: 1 }), { spec: 0.6 });
  a.add('chev', 256, 256, (c, w, h) => {
    c.fillStyle = '#c4ad25'; c.fillRect(0, 0, w, h); c.fillStyle = '#a02220';
    for (let i = -8; i < 12; i++) { const y = i * 32; c.beginPath(); c.moveTo(0, y + 128); c.lineTo(w / 2, y); c.lineTo(w, y + 128); c.lineTo(w, y + 144); c.lineTo(w / 2, y + 16); c.lineTo(0, y + 144); c.fill(); }
  }, { spec: 0.4 });
}
const fireAtlas = () => atlas('fire', fireRegions);

/**
 * Pumper fire engine, about 9.5 m long. o: { lights: bool }
 * userData: setLights(on), update(dt), setCabDoor(t 0..1), setCompartment(t 0..1), anchors, stands, parts { cabDoor, compartmentDoor, lightsA, lightsB }
 */
export function fireEngine(o = {}) {
  const grp = new THREE.Group(), A = fireAtlas(), b = new Builder(A, { dust: { c: 0x7d7566, h: 1.0, k: 0.16 } });
  const HW = 1.25, hinge = [HW, 0, 4.08];
  // ---------------- cab ----------------
  const BODY = { c: RED, r: 'paint' }, TOP = { c: WHITE, r: 'paint' };
  const sk = skin(b, {
    W: HW, flat: true, shoulder: 0.03, crown: 0,
    top: [[4.33, 1.7], [4.31, 1.76], [1.27, 1.76]], bot: [[4.33, 0.62], [1.27, 0.62]],
    roof: { zc: 4.31, zf: 4.02, zr: 1.31, zd: 1.27, line: [[4.02, 2.78], [3.0, 2.82], [1.31, 2.82]], wr: 1.2, crown: 0.035, edge: 0.07, drop: 0.06 },
    arches: [{ z: 2.75, y: 0.53, r: 0.66, depth: 0.45 }],
    plan: { cornerF: 0.18, roundF: 0.1, cornerR: 0.04, roundR: 0.012 },
    zones: [{ z0: 3.2, z1: 3.06, kind: 'body' }, { z0: 2.56, z1: 2.4, kind: 'body' }, { z0: 1.52, z1: 1.31, kind: 'body' }],
    extra: [4.08, 3.16, 2.3, 1.45], colors: { body: RED }, step: 0.6,
    style: (j, zm, side, def) => {
      let s = def(j, zm); if (!s) return s;
      if (s.r === 'paint' && j >= 6) s = TOP;
      if (side > 0 && zm < 4.08 && zm > 3.16 && j >= 1 && j <= 6) return { ...s, part: 'cabDoor', at: [-hinge[0], 0, -hinge[2]] };
      return s;
    },
  });
  const X = HW + 0.004;
  // door seams and trim
  for (const z of [4.08, 3.16, 2.3, 1.45]) sk.seam(z, 1, 7);
  // (stripe pieces: written explicitly so door pieces move with the door)
  const stripe = (s, z0, z1, part) => {
    const f = s > 0 ? '+x' : '-x', zc = (z0 + z1) / 2;
    if (part) b.put(rawQuad([0, 1.25, z0 - hinge[2]], [0, 1.25, z1 - hinge[2]], [0, 1.35, z1 - hinge[2]], [0, 1.35, z0 - hinge[2]]), { c: WHITE, r: 'paint', part, at: [0.004, 0, 0] });
    else b.decal(f, s * X, 1.3, zc, z0 - z1, 0.1, { c: WHITE, r: 'paint' });
  };
  stripe(1, 4.07, 3.17, 'cabDoor'); stripe(1, 3.15, 1.3); stripe(-1, 4.07, 1.3);
  b.put(rawQuad([0, 0.86, 3.98 - hinge[2]], [0, 0.86, 3.32 - hinge[2]], [0, 0.98, 3.32 - hinge[2]], [0, 0.98, 3.98 - hinge[2]]), { r: 'fr', part: 'cabDoor', at: [0.004, 0, 0] });
  b.decal('-x', -X, 0.92, 3.65, 0.66, 0.12, { r: 'fr' });
  for (const s of [1, -1]) b.decal(s > 0 ? '+x' : '-x', s * X, 1.5, 1.87, 0.72, 0.18, { r: 'e7' });
  // door handles + grab rails
  const handle = (s, z, part) => { const o2 = part ? { part, at: [-hinge[0], 0, -hinge[2]] } : {}; b.put(rawBox(0.035, 0.05, 0.16, 0.012), { c: 0xd0d2d4, r: 'chrome', ...o2, at: [s * (HW + 0.02) - (part ? hinge[0] : 0), 1.62, z - (part ? hinge[2] : 0)] }); };
  handle(1, 3.3, 'cabDoor'); handle(-1, 3.3); handle(1, 1.6); handle(-1, 1.6);
  for (const s of [1, -1]) for (const z of [4.16, 2.36]) b.rod([s * (HW + 0.045), 1.15, z], [s * (HW + 0.045), 1.95, z], 0.016, { c: 0xe0e2e4, r: 'chrome', seg: 6 });
  // door inner panel (moves with the door) and cab interior seen through the opening
  b.box(-0.045, 1.2, (4.06 + 3.42) / 2 - hinge[2], 0.05, 1.06, 4.06 - 3.42, { c: 0x2c2e31, r: 'matte', part: 'cabDoor', dust: 0 });
  b.box(-0.045, 1.5, (3.42 + 3.18) / 2 - hinge[2], 0.05, 0.5, 3.42 - 3.18, { c: 0x2c2e31, r: 'matte', part: 'cabDoor', dust: 0 });
  // door window seen from inside (the skin glass is one-sided)
  b.decal('-x', -0.052, 2.24, (4.04 + 3.2) / 2 - hinge[2], 0.84, 0.9, { r: 'glass', part: 'cabDoor', dust: 0, uv: [0.1, 0.1, 0.9, 0.9] });
  const IN = { c: 0x34373a, r: 'matte', dust: 0 };
  b.quad([-1.17, 0.72, 4.24], [1.17, 0.72, 4.24], [1.17, 0.72, 1.34], [-1.17, 0.72, 1.34], IN);             // floor
  b.quad([-1.17, 2.7, 1.34], [1.17, 2.7, 1.34], [1.17, 2.7, 3.98], [-1.17, 2.7, 3.98], { ...IN, c: 0x8d8f8c });   // headliner (stops behind the windshield)
  b.quad([-1.17, 0.72, 1.34], [1.17, 0.72, 1.34], [1.17, 2.74, 1.34], [-1.17, 2.74, 1.34], IN);             // back wall
  b.quad([-1.17, 0.72, 4.24], [-1.17, 0.72, 1.34], [-1.17, 2.74, 1.34], [-1.17, 2.74, 4.24], IN);           // far side
  b.quad([1.17, 0.72, 4.24], [-1.17, 0.72, 4.24], [-1.17, 1.9, 4.24], [1.17, 1.9, 4.24], IN);
  b.box(0, 1.05, 3.3, 0.8, 0.7, 1.8, { c: 0x2a2c2f, r: 'matte', bv: 0.05, dust: 0 });                         // engine cover
  b.box(0, 1.5, 4.1, 2.3, 0.4, 0.3, { c: 0x26282b, r: 'matte', bv: 0.06, dust: 0 });                         // dash
  for (const x of [0.8, -0.8]) { b.box(x, 1.12, 3.52, 0.5, 0.14, 0.5, { c: 0x3a3d41, r: 'matte', bv: 0.04, dust: 0 }); b.box(x, 1.5, 3.25, 0.5, 0.75, 0.13, { c: 0x3a3d41, r: 'matte', bv: 0.04, dust: 0, rot: [-0.12, 0, 0] }); b.box(x, 0.92, 3.52, 0.3, 0.3, 0.3, { c: 0x1c1d1f, r: 'matte', dust: 0 }); }
  { const pts = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; pts.push([0.8 + Math.cos(a) * 0.23, 1.62 + Math.sin(a) * 0.2, 3.95 + Math.sin(a) * 0.09]); } b.tube(pts, 0.017, { close: true, seg: 5, c: 0x151617, r: 'semi', dust: 0 }); b.rod([0.8, 1.62, 3.95], [0.8, 1.5, 4.12], 0.03, { c: 0x1b1c1e, r: 'semi', seg: 6 }); }
  // front fascia
  const zF = sk.zF + 0.005;
  b.box(0, 1.12, sk.zF + 0.012, 1.0, 0.7, 0.02, { c: 0xd2d4d6, r: 'chrome', bv: 0.008 });
  b.decal('+z', 0, 1.12, sk.zF + 0.024, 0.9, 0.6, { r: 'grille' });
  b.decal('+z', 0, 1.57, zF, 0.2, 0.2, { r: 'n7' });
  for (const s of [1, -1]) {
    b.box(s * 0.85, 1.0, sk.zF + 0.012, 0.46, 0.36, 0.03, { c: 0xd2d4d6, r: 'chrome', bv: 0.01 });
    b.decal('+z', s * 0.85, 0.93, sk.zF + 0.03, 0.4, 0.17, { r: 'headlamp', uv: s > 0 ? [0, 0, 1, 1] : [1, 0, 0, 1] });
    b.decal('+z', s * 1.0, 1.09, sk.zF + 0.03, 0.1, 0.1, { r: 'lensAmber' });
  }
  // windshield divider + wipers
  { const p0 = sk.pt(4.3, 10, 1, 0.006), p1 = sk.pt(4.03, 10, 1, 0.006); b.rod([p0[0], p0[1], p0[2]], [p1[0], p1[1], p1[2]], 0.018, { c: WHITE, r: 'paint', seg: 5 }); }
  // bumper: chrome C-section, diamond-plate top, tow eyes, air horns, front intake
  const bump = [[4.34, 0.56], [4.72, 0.56], [4.75, 0.6], [4.76, 0.72], [4.75, 0.86], [4.72, 0.9], [4.34, 0.9]];
  b.extrude(bump, -HW, HW, { c: 0xdcdee0, r: 'chrome', bv: 0.02, crease: 50 });
  b.tile('+y', 0, 0.902, 4.53, 2.3, 0.34, 0.28, 0.28, { r: 'diamond' });
  for (const s of [1, -1]) { b.cyl(s * 0.55, 1.0, 4.52, 0.05, 0.36, { axis: 'z', r2: 0.085, c: 0xdcdee0, r: 'chrome', seg: 10 }); b.box(s * 0.55, 0.93, 4.42, 0.05, 0.08, 0.05, { c: 0x8f9396, r: 'metal' }); b.decal('+z', s * 0.98, 0.73, 4.762, 0.2, 0.1, { r: 'lensWhite' }); }
  b.cyl(-0.2, 0.73, 4.79, 0.085, 0.08, { axis: 'z', c: 0xdcdee0, r: 'chrome', seg: 12 }); b.cyl(-0.2, 0.73, 4.84, 0.1, 0.03, { axis: 'z', c: 0xdcdee0, r: 'chrome', seg: 12 });
  // roof: light bar base, A/C, antenna
  b.box(0, 2.87, 3.72, 1.9, 0.05, 0.34, { c: 0x141516, r: 'semi', bv: 0.012 }); b.box(0, 3.005, 3.72, 1.86, 0.02, 0.3, { c: 0x1b1c1e, r: 'semi', bv: 0.006 });
  for (const s of [1, -1]) b.box(s * 0.7, 2.855, 3.72, 0.08, 0.05, 0.2, { c: 0x8f9396, r: 'metal' });
  b.box(0, 2.95, 2.3, 1.3, 0.2, 0.95, { c: WHITE, r: 'paint', bv: 0.05 }); b.tile('+z', 0, 2.95, 2.78, 1.1, 0.12, 0.3, 0.12, { r: 'louver' });
  b.rod([0.9, 2.84, 1.6], [0.9, 3.5, 1.56], 0.006, { c: 0x202123, r: 'semi', seg: 4 });
  // mirrors
  for (const s of [1, -1]) { b.tube([[s * 1.22, 2.25, 4.1], [s * 1.5, 2.3, 4.22], [s * 1.5, 1.72, 4.22], [s * 1.22, 1.78, 4.1]], 0.016, { c: 0xdcdee0, r: 'chrome', seg: 5 }); b.box(s * 1.52, 2.02, 4.22, 0.06, 0.44, 0.2, { c: 0x161718, r: 'semi', bv: 0.02 }); b.decal('-z', s * 1.52, 2.02, 4.118, 0.03, 0.4, { r: 'glass' }); b.decal(s > 0 ? '-x' : '+x', s * 1.488, 2.02, 4.22, 0.17, 0.4, { r: 'glass', uv: [0.2, 0.5, 0.8, 1] }); }
  // cab steps
  for (const s of [1, -1]) for (const [z0, z1] of [[4.2, 3.46], [2.04, 1.34]]) { b.box(s * 1.09, 0.48, (z0 + z1) / 2, 0.32, 0.3, z0 - z1, { c: 0x1c1d1f, r: 'semi', bv: 0.015 }); b.tile(s > 0 ? '+x' : '-x', s * 1.252, 0.5, (z0 + z1) / 2, z0 - z1 - 0.04, 0.22, 0.25, 0.22, { r: 'diamond' }); }
  // ---------------- chassis ----------------
  const CH = { c: 0x17181a, r: 'semi' };
  for (const s of [1, -1]) b.box(s * 0.43, 0.68, -0.1, 0.09, 0.24, 8.7, CH);
  b.box(0, 0.5, 1.0, 0.8, 0.42, 6.4, { ...CH, bv: 0.05 });
  b.cyl(0, 0.53, 2.75, 0.07, 2.0, { axis: 'x', ...CH, seg: 8 }); b.cyl(0, 0.53, -2.05, 0.09, 1.9, { axis: 'x', ...CH, seg: 8 }); b.lathe([[0.001, -0.3], [0.2, -0.2], [0.26, 0], [0.2, 0.2], [0.001, 0.3]], { axis: 'z', seg: 10, at: [0, 0.53, -2.05], ...CH });
  b.cyl(-0.86, 0.5, 0.9, 0.26, 1.1, { axis: 'z', c: 0xb9bcbf, r: 'metal', seg: 12 });
  for (const s of [1, -1]) { b.wheel(s * 1.07, 0.53, 2.75, 0.53, 0.3, s, { rim: 'rimTruck', rr: 0.55, dish: -0.05, hub: 0.1, seg: 22 }); b.wheel(s * 1.09, 0.53, -2.05, 0.53, 0.28, s, { rim: 'rimTruck', rr: 0.55, dish: 0.12, hub: 0.06, dual: true, seg: 22 }); b.box(s * 0.98, 0.42, -2.8, 0.56, 0.42, 0.02, { c: 0x111112, r: 'matte' }); }
  // ---------------- pump house ----------------
  b.box(0, 1.585, 0.61, 2.5, 1.93, 1.18, { c: RED, r: 'paint', bv: 0.03 });
  b.box(0, 2.57, 0.61, 2.44, 0.05, 1.12, { c: 0xb9bcbf, r: 'metal', bv: 0.01 }); b.tile('+y', 0, 2.597, 0.61, 2.3, 1.0, 0.28, 0.28, { r: 'diamond' });
  b.box(0, 0.94, 1.235, 2.3, 1.6, 0.07, { c: 0x0c0c0d, r: 'matte' });   // dark gap behind the cab
  for (const s of [1, -1]) {
    const f = s > 0 ? '+x' : '-x';
    b.decal(f, s * X, 1.335, 0.61, 1.02, 1.15, { r: 'pumpPanel' });
    b.box(s * (HW + 0.006), 2.26, 0.61, 0.02, 0.4, 0.98, { c: 0xc5c8ca, r: 'metal', bv: 0.006 }); b.decal(f, s * (HW + 0.018), 2.26, 0.61, 0.9, 0.32, { r: 'hoseEnd' });
    b.box(s * 1.07, 0.47, 0.61, 0.36, 0.06, 1.18, { c: 0xb9bcbf, r: 'metal', bv: 0.01 }); b.tile('+y', s * 1.07, 0.502, 0.61, 0.34, 1.14, 0.28, 0.28, { r: 'diamond' });
  }
  // panel hardware: px -> local position. Left panel: u=0 at the front (z = 1.12).
  const pz = (px, s) => (s > 0 ? 1.12 - px / 512 * 1.02 : 0.1 + px / 512 * 1.02), py = p => 1.91 - p / 576 * 1.15;
  const CHR = { c: 0xdfe1e3, r: 'chrome' };
  const outlet = (s, px, pyx, r, len, capped) => {
    const z = pz(px, s), y = py(pyx);
    b.cyl(s * (HW + len / 2), y, z, r, len, { axis: 'x', ...CHR, seg: 12 });
    b.cyl(s * (HW + 0.012), y, z, r * 1.35, 0.024, { axis: 'x', c: 0xc0c3c5, r: 'metal', seg: 12 });
    if (capped) { b.cyl(s * (HW + len + 0.02), y, z, r * 1.25, 0.045, { axis: 'x', ...CHR, seg: 12 }); for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; b.box(s * (HW + len + 0.02), y + Math.sin(a) * r * 1.35, z + Math.cos(a) * r * 1.35, 0.035, 0.03, 0.03, { ...CHR, rot: [a, 0, 0], bv: 0.006 }); } b.cyl(s * (HW + len + 0.05), y, z, r * 0.5, 0.02, { axis: 'x', ...CHR, seg: 8 }); }
    else { b.cyl(s * (HW + len + 0.012), y, z, r * 1.08, 0.03, { axis: 'x', c: 0xc9a54a, r: 'metal', seg: 12 }); b.cyl(s * (HW + len + 0.0275), y, z, r * 0.78, 0.004, { axis: 'x', c: 0x0a0a0a, r: 'matte', seg: 12 }); }
    return V3(s * (HW + len + (capped ? 0.06 : 0.03)), y, z);
  };
  const hoseConnect = outlet(1, PUMP_PX.d1[0], PUMP_PX.d1[1], 0.042, 0.09, false);
  outlet(1, PUMP_PX.d2[0], PUMP_PX.d2[1], 0.042, 0.09, true); outlet(1, PUMP_PX.intake[0], PUMP_PX.intake[1], 0.085, 0.12, true);
  outlet(-1, PUMP_PX.d1[0], PUMP_PX.d1[1], 0.042, 0.09, true); outlet(-1, PUMP_PX.d2[0], PUMP_PX.d2[1], 0.042, 0.09, true); outlet(-1, PUMP_PX.intake[0], PUMP_PX.intake[1], 0.085, 0.12, true);
  for (const s of [1, -1]) PUMP_PX.levers.forEach(px => { const z = pz(px + 18, s), y = py(PUMP_PX.leverY); b.rod([s * HW, y, z], [s * (HW + 0.085), y, z], 0.009, { ...CHR, seg: 5 }); b.box(s * (HW + 0.09), y, z, 0.022, 0.022, 0.09, { c: 0x141516, r: 'semi', bv: 0.006 }); });
  // ---------------- body ----------------
  const arch = (r, n = 10) => { const a = []; const t0 = Math.asin((0.62 - 0.53) / r); for (let k = 0; k <= n; k++) { const t = t0 + (Math.PI - 2 * t0) * k / n; a.push([-2.05 - r * Math.cos(t), 0.53 + r * Math.sin(t)]); } return a; };   // rear -> front
  // left: front frame of the openable compartment L1 (z 0.02 .. -1.37), then solid body with the wheel arch
  const L1 = { z0: -0.09, z1: -1.27, y0: 0.74, y1: 2.2 };
  b.box(1.05, 0.68, -0.675, 0.4, 0.12, 1.39, { c: RED, r: 'paint', bv: 0.015 }); b.box(1.05, 2.31, -0.675, 0.4, 0.22, 1.39, { c: RED, r: 'paint', bv: 0.015 });
  b.box(1.05, 1.47, -0.035, 0.4, 1.46, 0.11, { c: RED, r: 'paint', bv: 0.015 }); b.box(1.05, 1.47, -1.32, 0.4, 1.46, 0.1, { c: RED, r: 'paint', bv: 0.015 });
  const CI = { c: 0x9da1a4, r: 'metal', dust: 0 };
  b.quad([0.87, 0.74, -0.09], [0.87, 0.74, -1.27], [0.87, 2.2, -1.27], [0.87, 2.2, -0.09], { ...CI, c: 0x74787b });       // back wall
  b.quad([0.87, 0.743, -0.09], [1.235, 0.743, -0.09], [1.235, 0.743, -1.27], [0.87, 0.743, -1.27], CI);      // floor
  b.quad([0.87, 0.74, -0.093], [0.87, 2.2, -0.093], [1.235, 2.2, -0.093], [1.235, 0.74, -0.093], { ...CI, c: 0x868a8d });      // front jamb inside
  b.quad([0.87, 0.74, -1.267], [1.235, 0.74, -1.267], [1.235, 2.2, -1.267], [0.87, 2.2, -1.267], { ...CI, c: 0x868a8d });
  b.quad([0.87, 2.197, -0.09], [0.87, 2.197, -1.27], [1.235, 2.197, -1.27], [1.235, 2.197, -0.09], { ...CI, c: 0x6c7073 });
  b.box(1.04, 1.42, -0.68, 0.34, 0.025, 1.16, CI);                                                                    // shelf
  // gear: hose rolls, extinguisher, tool box, nozzle, wheel chocks
  for (const z of [-0.33, -0.62]) { b.cyl(1.02, 1.62, z, 0.19, 0.11, { axis: 'z', c: 0xd3ccb0, r: 'matte', seg: 14, dust: 0 }); b.cyl(1.02, 1.62, z, 0.07, 0.115, { axis: 'z', c: 0x3a3a38, r: 'matte', seg: 8, dust: 0 }); }
  b.box(1.04, 1.53, -1.0, 0.26, 0.2, 0.36, { c: 0xc0531c, r: 'semi', bv: 0.02, dust: 0 }); b.box(1.04, 1.64, -1.0, 0.1, 0.03, 0.16, { c: 0x1a1a1a, r: 'semi', dust: 0 });
  b.cyl(1.02, 1.0, -0.3, 0.085, 0.46, { c: 0xa3201f, r: 'paint', seg: 10, dust: 0 }); b.cyl(1.02, 1.27, -0.3, 0.03, 0.09, { c: 0x1a1a1a, r: 'semi', seg: 6, dust: 0 });
  b.box(1.03, 0.9, -0.82, 0.3, 0.3, 0.5, { c: 0xc9a528, r: 'semi', bv: 0.03, dust: 0 }); b.box(1.03, 0.82, -1.12, 0.24, 0.14, 0.16, { c: 0x1d1d1e, r: 'matte', bv: 0.02, dust: 0 });
  // solid left body from z=-1.37 back, with the arch
  const sideProf = top => [[-1.37, 0.62], [-1.37, top], [-4.35, top], [-4.35, 0.62], ...arch(0.66)];
  b.extrude(sideProf(2.42), 0.85, HW, { c: RED, r: 'paint', bv: 0.02, crease: 40 });
  b.extrude([[0.02, 0.62], [0.02, 1.7], [-4.35, 1.7], [-4.35, 0.62], ...arch(0.66)], -HW, -0.85, { c: RED, r: 'paint', bv: 0.02, crease: 40 });
  // polished fender crowns
  for (const s of [1, -1]) { const o1 = arch(0.72, 10), i1 = arch(0.655, 10).reverse(); b.extrude([...o1, ...i1], s > 0 ? HW - 0.02 : -HW - 0.012, s > 0 ? HW + 0.012 : -HW + 0.02, { c: 0xd0d3d5, r: 'metal', bv: 0.006, crease: 60 }); }
  // water tank / hose bed
  b.box(0, 1.2, -2.16, 1.7, 1.04, 4.34, { c: 0x8f1b1d, r: 'paint' });
  b.box(-0.86, 2.06, -2.16, 0.03, 0.72, 4.34, { c: RED, r: 'paint', bv: 0.008 });
  b.box(0, 1.92, -2.2, 1.64, 0.4, 4.2, { c: 0x4a4538, r: 'matte', dust: 0 }); b.tile('+y', 0, 2.122, -2.2, 1.64, 4.2, 1.64, 1.05, { r: 'hoseTop', dust: 0 });
  b.decal('-z', 0, 1.93, -4.302, 1.64, 0.38, { r: 'hoseEnd', uv: [0, 0, 1, 0.7], dust: 0 });
  for (const x of [-0.3, 0.38]) b.box(x, 2.03, -2.2, 0.012, 0.62, 4.26, { c: 0xc3c6c8, r: 'metal' });
  // roll-up doors
  b.decal('+x', X, 1.76, -2.05, 1.3, 0.88, { r: 'rollup', uv: [0, 0, 1, 0.62] }); b.decal('+x', X, 1.47, -3.54, 1.42, 1.46, { r: 'rollup' });
  b.decal('-x', -X, 1.15, -0.68, 1.2, 0.86, { r: 'rollup', uv: [0, 0, 1, 0.62] }); b.decal('-x', -X, 1.15, -3.54, 1.42, 0.86, { r: 'rollup', uv: [0, 0, 1, 0.62] });
  b.decal('-x', -X, 1.4, -2.05, 0.2, 0.2, { r: 'n7' });
  // side stripe on the body (above the fenders), ladders on the right
  b.decal('+x', X + 0.001, 0.685, -3.54, 1.42, 0.05, { c: WHITE, r: 'paint' });
  const ladder = (x, y0, w, z0, z1, n) => { for (const y of [y0, y0 + w]) b.box(x, y, (z0 + z1) / 2, 0.028, 0.075, z0 - z1, { c: 0xc9cccf, r: 'metal', bv: 0.006 }); for (let i = 0; i < n; i++) { const z = z0 - 0.2 - i * (z0 - z1 - 0.4) / (n - 1); b.rod([x, y0, z], [x, y0 + w, z], 0.014, { c: 0xb9bcbf, r: 'metal', seg: 5, caps: false }); } };
  ladder(-1.19, 1.8, 0.44, -0.15, -4.25, 13); ladder(-1.1, 1.82, 0.42, -0.4, -4.1, 12); ladder(-1.01, 1.8, 0.44, -0.15, -4.25, 13);
  for (const z of [-0.9, -3.5]) { b.box(-1.1, 1.745, z, 0.3, 0.05, 0.08, { c: 0x8f9396, r: 'metal' }); b.box(-1.255, 2.03, z, 0.02, 0.62, 0.07, { c: 0x8f9396, r: 'metal' }); b.box(-1.1, 2.33, z, 0.33, 0.03, 0.07, { c: 0x8f9396, r: 'metal' }); }
  // ---------------- rear ----------------
  const ZR = -4.354, chev = (x0, x1, y0, y1) => b.decal('-z', (x0 + x1) / 2, (y0 + y1) / 2, ZR, x1 - x0, y1 - y0, { r: 'chev', uv: [(1.25 - x1) / 2.5, (y0 - 0.6) / 2.5 + 0.02, (1.25 - x0) / 2.5, (y1 - 0.6) / 2.5 + 0.02] });
  chev(0.85, 1.25, 0.62, 2.42); chev(-1.25, -0.85, 0.62, 1.7); chev(-0.85, 0.85, 0.7, 1.72);
  b.box(0, 1.2, ZR - 0.002, 1.03, 0.94, 0.012, { c: 0x8f9396, r: 'metal' });
  b.decal('-z', 0, 1.2, ZR - 0.011, 0.95, 0.86, { r: 'rollup', uv: [0, 0, 1, 0.7] });
  b.decal('-z', 1.05, 2.14, ZR - 0.002, 0.24, 0.24, { r: 'n7w' });
  for (const s of [1, -1]) {
    b.box(s * 1.05, 1.0, ZR - 0.012, 0.2, 0.5, 0.03, { c: 0xd2d4d6, r: 'chrome', bv: 0.008 });
    b.decal('-z', s * 1.05, 1.16, ZR - 0.029, 0.15, 0.13, { r: 'lensRed' }); b.decal('-z', s * 1.05, 1.0, ZR - 0.029, 0.15, 0.13, { r: 'lensAmber' }); b.decal('-z', s * 1.05, 0.84, ZR - 0.029, 0.15, 0.13, { r: 'lensWhite' });
    b.rod([s * 1.2, 0.95, -4.43], [s * 1.2, 1.55, -4.43], 0.017, { ...CHR, seg: 6 }); for (const y of [0.97, 1.53]) b.rod([s * 1.2, y, -4.43], [s * 1.2, y, -4.35], 0.012, { ...CHR, seg: 5 });
  }
  b.box(0, 0.47, -4.55, 2.44, 0.07, 0.42, { c: 0xb9bcbf, r: 'metal', bv: 0.012 }); b.tile('+y', 0, 0.507, -4.55, 2.4, 0.38, 0.3, 0.38, { r: 'diamond' });
  b.attach(grp);
  // ---------------- moving parts ----------------
  const parts = {};
  parts.cabDoor = b.attach(grp, 'cabDoor', hinge);
  // roll-up door of L1: its own tiny geometry so it can shorten while the slat texture stays put
  const reg = A.get('rollup');
  const dg = new THREE.BufferGeometry();
  const dz0 = L1.z0, dz1 = L1.z1, dx = HW - 0.012;
  dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([dx, L1.y0, dz0, dx, L1.y0, dz1, dx, L1.y1, dz1, dx, L1.y1, dz0]), 3));
  dg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0]), 3));
  dg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([reg.u0, reg.v0, reg.u1, reg.v0, reg.u1, reg.v1, reg.u0, reg.v1]), 2));
  dg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(1), 3)); dg.setIndex([0, 1, 2, 0, 2, 3]);
  const door = new THREE.Mesh(dg, A.material()); door.name = 'compartmentDoor'; door.userData.dynamic = true; grp.add(door); parts.compartmentDoor = door;
  // warning lights: two unlit meshes that breathe in opposite phase
  const lb = new Builder(A), LR = 0xe1272b, LW = 0xf2f4f6, LO = { r: 'matte', dust: 0 };
  const lens = (ph, x, y, z, w, h, d, c) => lb.box(x, y, z, w, h, d, { ...LO, c, bv: Math.min(w, h, d) * 0.22, part: ph });
  [-0.81, -0.58, -0.35, -0.12, 0.12, 0.35, 0.58, 0.81].forEach((x, i) => lens(x < 0 ? 'A' : 'B', x, 2.945, 3.72, 0.21, 0.1, 0.28, (i === 2 || i === 5) ? LW : LR));
  for (const s of [1, -1]) {
    lens(s > 0 ? 'B' : 'A', s * 0.72, 1.105, sk.zF + 0.035, 0.14, 0.1, 0.03, LR);                 // above the headlamps
    lens(s > 0 ? 'A' : 'B', s * (HW + 0.012), 2.45, 1.5, 0.03, 0.12, 0.2, LR);                    // cab sides, rear upper
    lens(s > 0 ? 'B' : 'A', s * 1.05, s > 0 ? 1.84 : 1.5, ZR - 0.02, 0.18, 0.12, 0.03, LR);      // rear upper
    lens(s > 0 ? 'A' : 'B', s * (HW + 0.012), 1.0, -2.05, 0.03, 0.08, 0.16, LR);                  // over the rear wheels
  }
  const mk = ph => { const m = lb.mesh(ph); m.material = new THREE.MeshBasicMaterial({ vertexColors: true }); m.material.color.setScalar(0.42); m.name = 'lights' + ph; m.userData.dynamic = true; grp.add(m); return m; };
  parts.lightsA = mk('A'); parts.lightsB = mk('B');
  // ---------------- controls ----------------
  const ud = grp.userData; ud.parts = parts;
  let lightsOn = false, t = 0;
  const applyLights = () => {
    const a = lightsOn ? 0.8 + 0.2 * Math.sin(t * Math.PI * 2 * 0.8) : 0.42, c = lightsOn ? 0.8 - 0.2 * Math.sin(t * Math.PI * 2 * 0.8) : 0.42;
    parts.lightsA.material.color.setScalar(a); parts.lightsB.material.color.setScalar(c);
  };
  /** Warning lights: a slow breathing pulse (0.8 Hz, +-20% brightness), never a strobe. */
  ud.setLights = on => { lightsOn = !!on; applyLights(); };
  ud.update = dt => { if (!lightsOn) return; t += dt; applyLights(); };
  ud.setCabDoor = k => { parts.cabDoor.rotation.y = -clamp(k, 0, 1) * 1.25; };
  ud.setCompartment = k => {
    k = clamp(k, 0, 1) * 0.94; const p = dg.attributes.position, uv = dg.attributes.uv, yb = L1.y0 + (L1.y1 - L1.y0) * k;
    p.setY(0, yb); p.setY(1, yb); p.needsUpdate = true;
    const vt = reg.v0 + (reg.v1 - reg.v0) * (1 - k); uv.setY(2, vt); uv.setY(3, vt); uv.needsUpdate = true;
  };
  ud.anchors = {
    pumpPanel: V3(HW + 0.01, 1.34, 0.61), hoseConnect, hoseBed: V3(0, 2.14, -4.3), cabDoor: V3(HW + 0.01, 1.3, 3.62),
    sideCompartment: V3(HW, 1.41, -0.68), rear: V3(0, 1.2, ZR), frontBumper: V3(0, 0.9, 4.76), lightBar: V3(0, 2.95, 3.72), officerPanel: V3(-HW - 0.01, 1.34, 0.61),
  };
  // where a person stands (on the ground) to work at each anchor
  ud.stands = { pumpPanel: V3(2.45, 0, 0.61), hoseBed: V3(0, 0, -5.9), cabDoor: V3(2.6, 0, 3.3), sideCompartment: V3(2.45, 0, -0.68), rear: V3(0, 0, -5.9), frontBumper: V3(0, 0, 6.2) };
  if (o.lights) ud.setLights(true);
  return finishVehicle(grp, 'fireEngine', [2.5, 3.03, 9.5], { shadowW: 2.7, shadowL: 9.7, shadowOpacity: 0.5 });
}

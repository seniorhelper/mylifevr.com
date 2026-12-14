// Site equipment: wheelbarrow, portable generator, trailer light tower, frame scaffold.
import { THREE, Builder, atlas, finishVehicle, V3, label, draw } from './veh-core.js';
import { clamp, rng, mergeGeometries } from './util.js';

const { vgrad, speckle } = draw;
const HALF_PI = Math.PI / 2;

function siteRegions(a) {
  a.add('panel', 128, 64, (c, w, h) => {   // generator control panel: outlets, breaker, meter
    c.fillStyle = '#2a2c2e'; c.fillRect(0, 0, w, h);
    const outlet = (x, y) => { c.fillStyle = '#d7d4c8'; c.fillRect(x, y, 22, 26); c.fillStyle = '#222'; c.fillRect(x + 6, y + 6, 2.5, 7); c.fillRect(x + 13, y + 6, 2.5, 7); c.beginPath(); c.arc(x + 11, y + 19, 2.4, 0, Math.PI * 2); c.fill(); };
    outlet(8, 30); outlet(34, 30); outlet(60, 30);
    c.fillStyle = '#b11d1a'; c.fillRect(92, 32, 26, 20); c.fillStyle = '#eee'; c.fillRect(100, 38, 10, 8);
    c.fillStyle = '#ddd'; c.fillRect(8, 6, 40, 16); c.fillStyle = '#222'; c.fillRect(12, 10, 32, 8);
    c.fillStyle = '#e7e7e2'; label(c, '120V  20A', 88, 14, 11, '#e7e7e2', { maxW: 70 });
  }, { spec: 0.3 });
  a.add('lampFace', 64, 64, (c, w, h) => {   // light tower lamp: reflector with a grid lens
    const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#e8e9e6'); g.addColorStop(1, '#9ea2a4');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(90,95,100,0.5)'; c.lineWidth = 1; for (let k = 8; k < w; k += 8) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, h); c.stroke(); c.beginPath(); c.moveTo(0, k); c.lineTo(w, k); c.stroke(); }
  }, { spec: 0.9 });
  a.add('plank', 32, 128, (c, w, h) => {   // scaffold plank top: grain along the plank (v), metal end bands
    c.fillStyle = '#b29360'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(90,60,30,0.35)'; c.lineWidth = 1; for (let k = 0; k < 7; k++) { const x = 2.5 + k * 4.4; c.beginPath(); c.moveTo(x, 0); for (let y = 0; y <= h; y += 16) c.lineTo(x + Math.sin(y * 0.05 + k * 1.7) * 1.1, y); c.stroke(); }
    speckle(c, w, h, 50, ['#7c5b33', '#d1b27e'], 9, 1.5);
    c.fillStyle = '#8f9396'; c.fillRect(0, 0, w, 4); c.fillRect(0, h - 4, w, 4);
  }, { spec: 0.08 });
  a.add('siteSign', 256, 64, (c, w, h) => {   // light tower side decal
    c.fillStyle = '#f2f2ee'; c.fillRect(0, 0, w, h);
    label(c, 'KEEP CLEAR OF MAST', w / 2, 22, 22, '#1b1b1b', { maxW: w - 16 });
    label(c, 'LOWER MAST BEFORE TOWING', w / 2, 48, 15, '#b11d1a', { maxW: w - 16 });
  }, { spec: 0.15 });
  a.add('genSign', 128, 32, (c, w, h) => { c.fillStyle = '#1b1b1b'; c.fillRect(0, 0, w, h); label(c, '7500 W', w / 2, h / 2, 20, '#f0c43a', { maxW: w - 10 }); }, { spec: 0.2 });
}
const siteAtlas = () => atlas('site', siteRegions);

// ---------------------------------------------------------------------------------------------------------
// Wheelbarrow
// ---------------------------------------------------------------------------------------------------------
/**
 * wheelbarrow(o) -> contractor wheelbarrow about 0.7 x 0.66 x 1.52 m, wheel at the front (+Z), handles at the back.
 * o: { color (tray), load: 'concrete' | 'gravel' | 'dirt' | null, seed }
 * userData: setLift(t) (0 resting on its legs .. 1 handles lifted to 0.85 m for pushing; the barrow pivots on the axle), parts { body },
 *   anchors { gripLeft, gripRight, axle, load } (at rest; while lifted read the grips with body.localToWorld), handleHeight
 */
export function wheelbarrow(o = {}) {
  const grp = new THREE.Group(), b = new Builder(siteAtlas(), { dust: { c: 0x8f8a7e, h: 0.4, k: 0.5 } });
  const COL = o.color ?? 0x2f6a3b, WR = 0.2, AZ = 0.55;   // axle 0.55 m ahead of center
  b.part('body', WR);
  // body coordinates are relative to the axle: (x, y - WR, z - AZ)
  const P = (x, y, z) => [x, y - WR, z - AZ];
  // tray: lofted from the front lip (+Z, sloped) to the back; open top
  const ring = (z, hw, yb, yt, bw) => [P(hw, yt, z), P(bw, yb + 0.04, z), P(bw * 0.7, yb, z), P(-bw * 0.7, yb, z), P(-bw, yb + 0.04, z), P(-hw, yt, z)];
  const R = [ring(0.48, 0.24, 0.55, 0.66, 0.1), ring(0.36, 0.32, 0.38, 0.72, 0.18), ring(0.0, 0.34, 0.34, 0.74, 0.21), ring(-0.32, 0.33, 0.36, 0.73, 0.2), ring(-0.42, 0.3, 0.42, 0.72, 0.16)];
  b.loft(R, { c: COL, r: 'semi', out: [0, -1, 0], capA: true, capB: true });
  const RI = R.map((r, i) => r.map(p => [p[0] * 0.97, p[1] + 0.008, p[2] + (i === 0 ? -0.01 : i === R.length - 1 ? 0.01 : 0)]));
  b.loft(RI, { c: COL, r: 'semi', out: [0, 1, 0], dust: 0.4 });
  for (const [ring, dz] of [[RI[0], -1], [RI[RI.length - 1], 1]]) { const c = ring.reduce((a, p) => [a[0] + p[0] / ring.length, a[1] + p[1] / ring.length, a[2] + p[2] / ring.length], [0, 0, 0]); b.loft([ring, ring.map(() => c)], { c: COL, r: 'semi', out: [0, 0, dz], dust: 0.4 }); }
  // rolled rim
  const rim = R.map(r => r[0]).concat(R.slice().reverse().map(r => r[5]));
  b.tube(rim, 0.014, { c: COL, r: 'semi', seg: 5, close: true });
  // handles (steel tubes) from the axle to the grips, legs, braces
  for (const s of [1, -1]) {
    b.rod(P(s * 0.12, WR, 0.6), P(s * 0.27, 0.56, -0.95), 0.019, { c: 0x2a2b2c, r: 'semi', seg: 6 });
    b.cyl(...P(s * 0.275, 0.565, -0.88), 0.022, 0.16, { c: 0x161616, r: 'matte', seg: 8, rot: [-1.34, 0, 0] });   // grip
    b.rod(P(s * 0.22, 0.4, -0.36), P(s * 0.25, 0.0, -0.42), 0.014, { c: 0x2a2b2c, r: 'semi', seg: 6 });   // leg
    b.box(...P(s * 0.25, 0.015, -0.42), 0.04, 0.03, 0.12, { c: 0x2a2b2c, r: 'semi' });
    b.rod(P(s * 0.16, 0.36, 0.3), P(s * 0.12, WR, 0.55), 0.012, { c: 0x2a2b2c, r: 'semi', seg: 5 });
  }
  b.rod(P(-0.24, 0.42, -0.38), P(0.24, 0.42, -0.38), 0.012, { c: 0x2a2b2c, r: 'semi', seg: 5 });
  // wheel
  b.wheel(0, 0, 0, WR, 0.1, 1, { rim: 'rimSteel', rimC: 0xc9c9c4, rr: 0.5, tread: 'lug', seg: 16, dish: 0.03 });
  b.cyl(-0.035, 0, 0, WR * 0.55, 0.01, { axis: 'x', c: 0x1c1c1c, r: 'matte', seg: 12 });
  b.cyl(0, 0, 0, 0.012, 0.26, { axis: 'x', c: 0x777777, r: 'metal', seg: 6 });
  // load heap
  if (o.load) {
    const col = { concrete: 0x9a9a92, gravel: 0x8c867a, dirt: 0x5e4a36 }[o.load] ?? 0x8c867a, r2 = rng(o.seed ?? 3);
    const rings = []; for (let i = 0; i <= 4; i++) { const t = i / 4, z = 0.34 - t * 0.72, ring2 = []; for (let k = 0; k <= 8; k++) { const a = Math.PI * k / 8, hw = 0.3 * Math.sin(Math.PI * (0.15 + 0.7 * t)) + 0.02; ring2.push(P(Math.cos(a) * hw, 0.6 + Math.sin(a) * (o.load === 'concrete' ? 0.05 : 0.11) * Math.sin(Math.PI * t) + (r2() - 0.5) * 0.02, z)); } rings.push(ring2); }
    b.loft(rings, { c: col, r: 'matte', out: [0, 1, 0], dust: 0 });
  }
  const parts = {};
  parts.body = b.attach(grp, 'body', [0, WR, AZ]);
  const ud = grp.userData; ud.parts = parts;
  const rest = 0;   // legs on the ground
  ud.setLift = t => { parts.body.rotation.x = rest + clamp(t, 0, 1) * 0.24; };
  ud.setLift(o.lift ?? 0);
  ud.handleHeight = 0.85;
  ud.anchors = { gripLeft: V3(-0.275, 0.565, -0.9), gripRight: V3(0.275, 0.565, -0.9), axle: V3(0, WR, AZ), load: V3(0, 0.62, 0) };
  return finishVehicle(grp, 'wheelbarrow', [0.7, 0.76, 1.52], { shadowW: 0.7, shadowL: 1.4, shadowOpacity: 0.35 });
}

// ---------------------------------------------------------------------------------------------------------
// Portable generator
// ---------------------------------------------------------------------------------------------------------
/**
 * generator(o) -> portable job-site generator in a tube frame with a wheel kit, about 0.7 x 0.62 x 0.95 m. Handle at the back (-Z), wheels at the front.
 * o: { color (tank, default yellow), running = false }
 * userData: setRunning(on) (green run lamp; call update(dt) for a slight idle shake of the engine part), update(dt), anchors { panel, handle, fuelCap, pullStart }
 */
export function generator(o = {}) {
  const grp = new THREE.Group(), b = new Builder(siteAtlas(), { dust: { c: 0x8f8a7e, h: 0.3, k: 0.3 } });
  const COL = o.color ?? 0xe2b21c, F = { c: 0x232425, r: 'semi', seg: 6 };
  const X = 0.3, Z = 0.4, Y0 = 0.12, Y1 = 0.66;
  // tube frame: two side loops + cross bars
  for (const s of [1, -1]) {
    const x = s * X;
    b.tube([[x, Y0, Z], [x, Y1 - 0.05, Z], [x, Y1, Z - 0.05], [x, Y1, -Z + 0.05], [x, Y1 - 0.05, -Z], [x, Y0, -Z]], 0.016, { ...F, close: true });
  }
  for (const [y, z] of [[Y0, Z], [Y0, -Z], [Y1, 0.18], [Y1, -0.18]]) b.rod([-X, y, z], [X, y, z], 0.016, F);
  // folding handle at the back, wheel kit at the front, feet at the back
  for (const s of [1, -1]) { b.rod([s * X, Y1 - 0.1, -Z], [s * 0.22, 0.8, -0.58], 0.016, F); b.box(s * 0.22, Y0 - 0.06, -Z + 0.05, 0.06, 0.12, 0.06, { c: 0x111111, r: 'matte' }); }
  b.rod([-0.22, 0.8, -0.58], [0.22, 0.8, -0.58], 0.018, F); b.cyl(0, 0.8, -0.58, 0.022, 0.3, { axis: 'x', c: 0x111111, r: 'matte', seg: 8 });
  b.cyl(0, 0.13, Z - 0.03, 0.012, 0.76, { axis: 'x', c: 0x555555, r: 'metal', seg: 6 });
  for (const s of [1, -1]) b.wheel(s * 0.38, 0.13, Z - 0.03, 0.13, 0.08, s, { rim: 'rimSteel', rimC: 0x2a2a2a, rr: 0.5, seg: 14, dish: 0.02 });
  // fuel tank on top (rounded), gauge, cap
  const ring = (z, s) => { const r = []; for (let k = 0; k <= 10; k++) { const a = Math.PI * k / 10; r.push([Math.cos(a) * 0.27 * s, 0.5 + Math.sin(a) * 0.1 * s, z]); } r.unshift([0.27 * s, 0.4, z]); r.push([-0.27 * s, 0.4, z]); return r; };
  b.loft([ring(0.3, 0.92), ring(0.27, 1), ring(-0.27, 1), ring(-0.3, 0.92)], { c: COL, r: 'paint', capA: true, capB: true });
  b.cyl(0.1, 0.61, 0.05, 0.04, 0.04, { c: 0x161616, r: 'semi', seg: 10 }); b.decal('+y', -0.08, 0.603, 0.05, 0.06, 0.06, { r: 'lensWhite' });
  b.decal('+x', 0.273, 0.45, 0, 0.3, 0.075, { r: 'genSign' }); b.decal('-x', -0.273, 0.45, 0, 0.3, 0.075, { r: 'genSign' });
  // alternator (back half) + control panel facing back
  b.cyl(-0.0, 0.3, -0.16, 0.15, 0.34, { axis: 'z', c: COL, r: 'paint', seg: 14 });
  b.box(0, 0.32, -Z + 0.05, 0.42, 0.24, 0.03, { c: 0x2a2c2e, r: 'semi' });
  b.decal('-z', 0, 0.32, -Z + 0.034, 0.4, 0.2, { r: 'panel' });
  b.attach(grp, 'main');
  // engine (dynamic for an idle shake): block, recoil starter, muffler, air cleaner
  b.part('engine');
  b.box(0, 0.27, 0.16, 0.36, 0.26, 0.3, { c: 0x2b2c2e, r: 'semi', bv: 0.03 });
  b.cyl(0.21, 0.3, 0.16, 0.09, 0.06, { axis: 'x', c: 0x8a1c18, r: 'paint', seg: 14 });
  b.box(0.25, 0.32, 0.16, 0.02, 0.03, 0.06, { c: 0x111111, r: 'matte' });   // pull handle
  b.box(-0.2, 0.32, 0.2, 0.1, 0.12, 0.2, { c: 0x161616, r: 'semi', bv: 0.02 });   // air cleaner
  b.cyl(0.0, 0.3, 0.34, 0.06, 0.32, { axis: 'x', c: 0x4a4a48, r: 'metal', seg: 10 });   // muffler
  for (let k = 0; k < 5; k++) b.box(0, 0.24 + k * 0.03, 0.41, 0.3, 0.012, 0.01, { c: 0x444444, r: 'semi' });   // heat shield
  const parts = {};
  parts.engine = b.attach(grp, 'engine', [0, 0, 0]);
  // run lamp
  const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.012, 10), new THREE.MeshBasicMaterial({ color: 0x1a3a1a }));
  lamp.position.set(-0.15, 0.41, -Z + 0.033); lamp.rotation.y = Math.PI; grp.add(lamp); parts.lamp = lamp;
  const ud = grp.userData; ud.parts = parts;
  let on = false, t = 0;
  ud.setRunning = v => { on = !!v; lamp.material.color.setHex(on ? 0x46e05a : 0x1a3a1a); if (!on) parts.engine.position.set(0, 0, 0); };
  ud.update = dt => { if (!on) return; t += dt; parts.engine.position.y = Math.sin(t * 2 * Math.PI * 28) * 0.0015; parts.engine.position.x = Math.sin(t * 2 * Math.PI * 31 + 1) * 0.001; };
  ud.setRunning(o.running);
  ud.anchors = { panel: V3(0, 0.32, -Z), handle: V3(0, 0.8, -0.58), fuelCap: V3(0.1, 0.63, 0.05), pullStart: V3(0.27, 0.32, 0.16) };
  return finishVehicle(grp, 'generator', [0.86, 0.82, 1.0], { shadowW: 0.8, shadowL: 0.95, shadowOpacity: 0.4 });
}

// ---------------------------------------------------------------------------------------------------------
// Portable light tower (trailer)
// ---------------------------------------------------------------------------------------------------------
/**
 * portableLightTower(o) -> trailer light tower: enclosure on a single-axle trailer, four outriggers, telescoping mast with four lamps.
 * About 1.6 x 2.55 (mast down) .. 8.9 (mast up) x 4.1 m. Tongue toward +Z. Lamps face +Z by default.
 * o: { mast 0..1 (default 1), lights (default true), lampYaw (rad), outriggers (default true) }
 * userData: setMast(t), setLights(on) (steady, no flashing), setLampYaw(rad), anchors { lamps (world center of the lamp bank), panel, hitch, doorLeft }, parts { mast1, mast2, mast3, head }
 */
export function portableLightTower(o = {}) {
  const grp = new THREE.Group(), b = new Builder(siteAtlas(), { dust: { c: 0x8f8a7e, h: 0.6, k: 0.4 } });
  const COL = o.color ?? 0xe6e3da, DK = 0x252627, Y0 = 0.62, Y1 = 1.85, ZE0 = 0.75, ZE1 = -1.25, XE = 0.62;
  // trailer frame, axle, wheels, fenders, tongue + jack
  for (const s of [1, -1]) b.box(s * 0.5, Y0 - 0.08, -0.3, 0.08, 0.12, 2.2, { c: DK, r: 'semi' });
  b.box(0, Y0 - 0.08, 0.8, 1.08, 0.12, 0.08, { c: DK, r: 'semi' }); b.box(0, Y0 - 0.08, -1.4, 1.08, 0.12, 0.08, { c: DK, r: 'semi' });
  b.cyl(0, 0.3, -0.3, 0.04, 1.5, { axis: 'x', c: DK, r: 'semi', seg: 8 });
  for (const s of [1, -1]) {
    b.wheel(s * 0.78, 0.3, -0.3, 0.3, 0.17, s, { rim: 'rimSteel', rimC: 0xd9d6cc, rr: 0.55, seg: 16 });
    const pts = []; for (let k = 0; k <= 10; k++) { const a = Math.PI * k / 10; pts.push([-0.3 - Math.cos(a) * 0.38, 0.3 + Math.sin(a) * 0.38]); }
    b.extrude([...pts, ...pts.map(([z, y]) => [z, y - 0.015]).reverse()], s * 0.68, s * 0.9, { c: DK, r: 'semi', crease: 50 });
  }
  b.rod([0.45, Y0 - 0.1, 0.8], [0, 0.5, 2.25], 0.04, { c: DK, r: 'semi', seg: 6 }); b.rod([-0.45, Y0 - 0.1, 0.8], [0, 0.5, 2.25], 0.04, { c: DK, r: 'semi', seg: 6 });
  b.box(0, 0.5, 2.35, 0.1, 0.1, 0.25, { c: DK, r: 'semi' }); b.cyl(0, 0.5, 2.5, 0.04, 0.1, { axis: 'z', c: 0x2a2b2c, r: 'metal', seg: 10 });
  b.cyl(0.15, 0.32, 1.9, 0.035, 0.62, { c: DK, r: 'semi', seg: 8 }); b.cyl(0.15, 0.03, 1.9, 0.07, 0.05, { c: DK, r: 'semi', seg: 10 });
  // outriggers (fixed, deployed or stowed) with jack pads
  const out = o.outriggers !== false;
  for (const s of [1, -1]) for (const z of [0.6, -1.2]) {
    const L = out ? 0.95 : 0.25;
    b.box(s * (0.5 + L / 2), 0.45, z, L, 0.08, 0.08, { c: 0xe0b21e, r: 'paint' });
    b.cyl(s * (0.5 + L - 0.03), 0.24, z, 0.03, out ? 0.42 : 0.2, { c: DK, r: 'semi', seg: 8 });
    if (out) b.box(s * (0.5 + L - 0.03), 0.02, z, 0.16, 0.03, 0.16, { c: DK, r: 'semi' });
  }
  // enclosure: rounded-top box with louvers, doors, decals
  b.box(0, (Y0 + Y1) / 2, (ZE0 + ZE1) / 2, 2 * XE, Y1 - Y0, ZE0 - ZE1, { c: COL, r: 'paint', bv: 0.05 });
  for (const s of [1, -1]) {
    const f = s > 0 ? '+x' : '-x';
    b.decal(f, s * (XE + 0.003), 1.3, 0.05, 0.85, 0.75, { r: 'louver', c: 0x8a8a86 });
    b.decal(f, s * (XE + 0.003), 1.62, -0.85, 0.6, 0.15, { r: 'siteSign' });
    b.decal(f, s * (XE + 0.003), 1.0, -0.85, 0.5, 0.6, { r: 'semi', c: 0xd5d2c8 });   // door panel
    b.box(s * (XE + 0.02), 1.0, -0.65, 0.02, 0.12, 0.03, { c: DK, r: 'semi' });   // latch
    b.decal(f, s * (XE + 0.003), 0.75, ZE0 - 0.1, 0.1, 0.06, { r: 'lensAmber' });
  }
  b.decal('-z', 0, 1.3, ZE1 - 0.003, 1.0, 0.7, { r: 'grille', c: 0x9a9a96 });
  for (const s of [1, -1]) b.decal('-z', s * 0.45, Y0 - 0.08, -1.445, 0.14, 0.08, { r: 'lensRed' });
  b.cyl(0.35, Y1 + 0.1, -0.9, 0.04, 0.22, { c: 0x2a2a2a, r: 'metal', seg: 8 });   // exhaust stack
  // mast base and winch
  const MZ = 0.35;
  b.box(0, Y1 + 0.08, MZ, 0.3, 0.16, 0.3, { c: DK, r: 'semi' });
  b.cyl(0.24, Y1 + 0.3, MZ, 0.08, 0.1, { axis: 'x', c: 0x8a8d90, r: 'metal', seg: 10 }); b.rod([0.3, Y1 + 0.3, MZ], [0.36, Y1 + 0.18, MZ + 0.1], 0.012, { c: DK, r: 'semi', seg: 5 });
  const parts = {};
  // telescoping mast sections (each a dynamic part, nested)
  const SEC = [[0.11, 2.2], [0.09, 2.2], [0.07, 2.2]];
  b.cyl(0, Y1 + 1.1, MZ, 0.13, 2.2, { c: 0xb9bbbb, r: 'metal', seg: 10 });   // outer section (fixed)
  b.cyl(0, Y1 + 2.2, MZ, 0.15, 0.06, { c: DK, r: 'semi', seg: 10 });
  b.attach(grp, 'main');
  let parent = grp, py = Y1 + 0.05;
  const mast = [];
  SEC.forEach(([r, L], i) => {
    const nm = 'mast' + (i + 1); b.part(nm, py);
    b.cyl(0, L / 2, 0, r, L, { c: 0xc9cbcb, r: 'metal', seg: 10 });
    b.cyl(0, L - 0.03, 0, r + 0.02, 0.06, { c: DK, r: 'semi', seg: 10 });
    const g = b.attach(parent, nm, i === 0 ? [0, py, MZ] : [0, 0.1, 0]); mast.push(g); parts[nm] = g; parent = g;
  });
  // lamp head: cross bar with four lamps
  b.part('head');
  b.box(0, 0.12, 0, 1.3, 0.08, 0.08, { c: DK, r: 'semi' });
  b.cyl(0, 0.06, 0, 0.08, 0.12, { c: DK, r: 'semi', seg: 10 });
  const lampPos = [[-0.48, 0.34], [0.48, 0.34], [-0.48, -0.1], [0.48, -0.1]];
  for (const [x, y] of lampPos) {
    b.box(x, 0.12 + y, 0.02, 0.5, 0.4, 0.14, { c: 0x2b2c2e, r: 'semi', bv: 0.03 });
    for (let k = 0; k < 5; k++) b.box(x, 0.12 + y - 0.16 + k * 0.08, -0.07, 0.48, 0.03, 0.04, { c: 0x222324, r: 'semi' });   // fins
    b.rod([x, 0.12, 0], [x, 0.12 + y, 0.0], 0.02, { c: DK, r: 'semi', seg: 6 });
  }
  parts.head = b.attach(mast[2], 'head', [0, SEC[2][1], 0]);
  // lamp faces (steady emissive)
  const faceMat = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
  const fg = mergeGeometries(lampPos.map(([x, y]) => new THREE.PlaneGeometry(0.44, 0.34).translate(x, 0.12 + y, 0.093)));
  const faces = new THREE.Mesh(fg, faceMat); faces.name = 'lampFaces'; parts.head.add(faces); parts.lampFaces = faces;
  const off = new THREE.MeshPhongMaterial({ color: 0x9da2a6, specular: 0x777777, shininess: 60 });
  // ---- controls ----
  const ud = grp.userData; ud.parts = parts;
  const st = { mast: 1 };
  ud.setMast = t => { st.mast = clamp(t, 0, 1); const e = st.mast * 1.6; mast[0].position.y = py + e; mast[1].position.y = 0.1 + e; mast[2].position.y = 0.1 + e; };
  ud.getMast = () => st.mast;
  ud.setLights = v => { faces.material = v ? faceMat : off; };
  ud.setLampYaw = a => { parts.head.rotation.y = a; };
  ud.setMast(o.mast ?? 1); ud.setLights(o.lights ?? true); ud.setLampYaw(o.lampYaw ?? 0);
  ud.lampsWorld = (out = new THREE.Vector3()) => { parts.head.updateWorldMatrix(true, false); return parts.head.localToWorld(out.set(0, 0.24, 0.1)); };
  ud.anchors = { panel: V3(-XE, 1.0, -0.85), hitch: V3(0, 0.5, 2.5), doorLeft: V3(-XE, 1.0, -0.85), mastBase: V3(0, Y1 + 0.1, MZ) };
  ud.stands = { panel: V3(-XE - 0.7, 0, -0.85), hitch: V3(0.6, 0, 2.6) };
  return finishVehicle(grp, 'portableLightTower', [out ? 2.9 : 1.8, 9.75, 4.1], { shadowW: 1.7, shadowL: 3.6, shadowAt: [0, 0.3], shadowOpacity: 0.45 });
}

// ---------------------------------------------------------------------------------------------------------
// Frame scaffold
// ---------------------------------------------------------------------------------------------------------
/**
 * scaffoldSection(o) -> frame scaffold: walk-through end frames 1.52 m wide x 1.93 m tall, cross braces, plank decks, guardrails, toe boards.
 * o: { bays = 1 (2.13 m each along Z), levels = 2, planks = true (on the top level), guardrails = true, casters = false, color }
 * Origin on the ground at the center; X = frame width, Z = bay length. userData: deckY (top working deck height), levelY [..],
 *   anchors { deck (center of the top deck), ladder (bottom of the frame rungs on the -Z end, +X leg) }, stands { foot, deck }
 */
export function scaffoldSection(o = {}) {
  const grp = new THREE.Group(), b = new Builder(siteAtlas(), { dust: { c: 0x8f8a7e, h: 0.5, k: 0.3 } });
  const NB = Math.max(1, o.bays ?? 1), NL = Math.max(1, o.levels ?? 2), W = 1.52, H = 1.93, BL = 2.13, base = o.casters ? 0.22 : 0.06;
  const T = { c: o.color ?? 0xbfc2c3, r: 'metal', seg: 6, caps: false }, R = 0.024, hw = W / 2, Lz = NB * BL;
  const frame = (z, y0) => {
    for (const s of [1, -1]) b.rod([s * hw, y0, z], [s * hw, y0 + H, z], R, T);
    b.rod([-hw, y0 + H - 0.02, z], [hw, y0 + H - 0.02, z], R, T);
    b.rod([-hw, y0 + H - 0.4, z], [hw, y0 + H - 0.4, z], R * 0.8, T);
    for (const s of [1, -1]) b.rod([s * (hw - 0.3), y0 + H - 0.4, z], [s * (hw - 0.3), y0 + H - 0.02, z], R * 0.7, T);
    for (let k = 1; k <= 4; k++) b.rod([hw - 0.3, y0 + k * 0.38, z], [hw, y0 + k * 0.38, z], R * 0.7, T);   // ladder rungs
  };
  for (let l = 0; l < NL; l++) {
    const y0 = base + l * H;
    for (let i = 0; i <= NB; i++) frame(-Lz / 2 + i * BL, y0);
    for (let i = 0; i < NB; i++) { const za = -Lz / 2 + i * BL, zb = za + BL; for (const s of [1, -1]) { b.rod([s * hw, y0 + 0.25, za], [s * hw, y0 + H - 0.1, zb], R * 0.6, T); b.rod([s * hw, y0 + H - 0.1, za], [s * hw, y0 + 0.25, zb], R * 0.6, T); } }
  }
  // base plates / casters
  for (let i = 0; i <= NB; i++) for (const s of [1, -1]) {
    const z = -Lz / 2 + i * BL;
    if (o.casters) { b.cyl(s * hw, 0.11, z, 0.1, 0.05, { axis: 'x', c: 0x2a2a2a, r: 'semi', seg: 12 }); b.box(s * hw, 0.19, z, 0.08, 0.06, 0.1, { c: 0x777777, r: 'metal' }); }
    else { b.box(s * hw, 0.01, z, 0.15, 0.02, 0.15, { c: 0x777777, r: 'metal' }); b.rod([s * hw, 0.02, z], [s * hw, base + 0.05, z], R * 1.2, T); }
  }
  // planks on the top level, guardrails and toe boards
  const deckY = base + NL * H;
  if (o.planks !== false) for (let i = 0; i < NB; i++) for (let k = 0; k < 5; k++) {
    const x = -hw + 0.2 + k * 0.28, zc = -Lz / 2 + (i + 0.5) * BL;
    b.box(x, deckY + 0.025, zc, 0.26, 0.05, BL + 0.14, { c: 0xffffff, r: 'plank' });
    for (const s of [1, -1]) b.box(x, deckY + 0.0, zc + s * (BL / 2 + 0.02), 0.26, 0.02, 0.06, { c: 0x8f9396, r: 'metal' });
  }
  if (o.guardrails !== false) {
    for (let i = 0; i <= NB; i++) for (const s of [1, -1]) b.rod([s * hw, deckY, -Lz / 2 + i * BL], [s * hw, deckY + 1.05, -Lz / 2 + i * BL], R, T);
    for (const s of [1, -1]) { for (const y of [0.53, 1.03]) b.rod([s * hw, deckY + y, -Lz / 2], [s * hw, deckY + y, Lz / 2], R * 0.85, T); b.box(s * (hw - 0.01), deckY + 0.1, 0, 0.025, 0.15, Lz, { c: 0xc89a3c, r: 'plank' }); }
    for (const z of [-Lz / 2, Lz / 2]) for (const y of [0.53, 1.03]) b.rod([-hw, deckY + y, z], [hw, deckY + y, z], R * 0.85, T);
  }
  b.attach(grp, 'main');
  const ud = grp.userData;
  ud.deckY = deckY; ud.levelY = Array.from({ length: NL + 1 }, (_, l) => base + l * H);
  ud.anchors = { deck: V3(0, deckY + 0.05, 0), ladder: V3(hw - 0.15, base, -Lz / 2) };
  ud.stands = { foot: V3(hw - 0.15, 0, -Lz / 2 - 0.45), deck: V3(0, deckY + 0.05, 0) };
  return finishVehicle(grp, 'scaffoldSection', [W + 0.1, deckY + (o.guardrails !== false ? 1.06 : 0.05), Lz + 0.14], { shadowW: W + 0.4, shadowL: Lz + 0.4, shadowOpacity: 0.25 });
}

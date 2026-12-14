// Space hardware: uncrewed cargo spacecraft, robotic arm, and a section of station exterior with a replaceable unit.
// These have no ground: the origin is the object's own center (arm: the base mount). No blob shadows.
import { THREE, Builder, atlas, finishVehicle, V3, label, draw } from './veh-core.js';
import { clamp, rng } from './util.js';

const { vgrad, speckle } = draw;
const HALF_PI = Math.PI / 2;
const WHITE = 0xe8e5dc, RAIL = 0xd29a34, DARK = 0x2b2c2e;

function foil(c, w, h, base, lite, dark, seed) {
  c.fillStyle = base; c.fillRect(0, 0, w, h);
  let a = seed >>> 0; const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  for (let i = 0; i < 70; i++) {   // crinkle facets
    const x = r() * w, y = r() * h, s = 4 + r() * 12;
    c.fillStyle = r() < 0.5 ? lite : dark; c.globalAlpha = 0.25 + r() * 0.35;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + s, y + s * (r() - 0.5)); c.lineTo(x + s * (r() - 0.3), y + s); c.closePath(); c.fill();
  }
  c.globalAlpha = 1;
}
function spaceRegions(a) {
  a.add('quilt', 64, 64, (c, w, h) => {   // beta-cloth debris shield panel
    vgrad(c, w, h, [[0, '#f1eee6'], [1, '#dcd8cd']]);
    c.strokeStyle = '#a8a397'; c.lineWidth = 2.5; c.strokeRect(1.5, 1.5, w - 3, h - 3);
    c.fillStyle = '#b9b4a8'; for (let k = 8; k < w - 4; k += 6) { c.fillRect(k, 5, 1.5, 1.5); c.fillRect(k, h - 7, 1.5, 1.5); c.fillRect(5, k, 1.5, 1.5); c.fillRect(w - 7, k, 1.5, 1.5); }
    speckle(c, w, h, 60, ['#cfcabe', '#ffffff'], 3, 2);
  }, { spec: 0.12 });
  a.add('mli', 64, 64, (c, w, h) => foil(c, w, h, '#e7e7e4', '#ffffff', '#a9aaa6', 11), { spec: 0.55 });
  a.add('mliGold', 64, 64, (c, w, h) => foil(c, w, h, '#c99a3c', '#f3d27e', '#7a5418', 23), { spec: 0.8, env: 0.2 });
  a.add('cells', 128, 128, (c, w, h) => {   // solar blanket: 4 x 4 cells with silver bus lines
    vgrad(c, w, h, [[0, '#28407a'], [0.5, '#1a2a55'], [1, '#22386c']]);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = i * w / 4, y = j * h / 4; c.fillStyle = (i + j) % 2 ? 'rgba(90,120,200,0.18)' : 'rgba(0,0,30,0.15)'; c.fillRect(x + 2, y + 2, w / 4 - 4, h / 4 - 4);
      c.fillStyle = 'rgba(200,210,230,0.35)'; for (let k = 1; k < 4; k++) c.fillRect(x + 2, y + k * h / 16, w / 4 - 4, 0.8);
    }
    c.fillStyle = '#9aa3b3'; for (let k = 0; k <= 4; k++) { c.fillRect(k * w / 4 - 1, 0, 2, h); c.fillRect(0, k * h / 4 - 1, w, 2); }
  }, { spec: 0.9, env: 0.35 });
  a.add('fan', 128, 128, (c, w, h) => {   // circular fan array, ten gores
    c.fillStyle = '#d9d6cc'; c.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, R = w / 2 - 1;
    for (let g = 0; g < 10; g++) {
      const a0 = g / 10 * Math.PI * 2 + 0.03, a1 = (g + 1) / 10 * Math.PI * 2 - 0.03;
      c.fillStyle = g % 2 ? '#1d2f5e' : '#223769'; c.beginPath(); c.moveTo(cx + Math.cos(a0) * 8, cy + Math.sin(a0) * 8); c.lineTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R); c.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R); c.lineTo(cx + Math.cos(a1) * 8, cy + Math.sin(a1) * 8); c.closePath(); c.fill();
    }
    c.strokeStyle = 'rgba(170,180,200,0.6)'; c.lineWidth = 1; for (let rr = 16; rr < R; rr += 9) { c.beginPath(); c.arc(cx, cy, rr, 0, Math.PI * 2); c.stroke(); }
    c.strokeStyle = '#c8c4b8'; c.lineWidth = 2.5; for (let g = 0; g < 10; g++) { const a0 = g / 10 * Math.PI * 2; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R); c.stroke(); }
    c.fillStyle = '#8a8a88'; c.beginPath(); c.arc(cx, cy, 9, 0, Math.PI * 2); c.fill();
  }, { spec: 0.85, env: 0.3 });
  a.add('radiator', 64, 128, (c, w, h) => {
    vgrad(c, w, h, [[0, '#f4f4f1'], [1, '#dedfdb']]);
    c.fillStyle = 'rgba(120,125,130,0.35)'; for (let x = 4; x < w; x += 8) c.fillRect(x, 0, 1.5, h);
    c.fillStyle = 'rgba(80,85,90,0.6)'; c.fillRect(0, 0, w, 2); c.fillRect(0, h - 2, w, 2);
  }, { spec: 0.35 });
  a.add('hatch', 128, 128, (c, w, h) => {
    c.fillStyle = '#c9cac6'; c.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    c.fillStyle = '#9fa1a0'; c.beginPath(); c.arc(cx, cy, 60, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#d6d7d3'; c.beginPath(); c.arc(cx, cy, 50, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#4a4c4e'; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; c.beginPath(); c.arc(cx + Math.cos(a) * 55, cy + Math.sin(a) * 55, 2, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#20262c'; c.beginPath(); c.arc(cx, cy - 22, 10, 0, Math.PI * 2); c.fill();   // window
    c.fillStyle = '#5a5c5e'; c.fillRect(cx - 26, cy + 8, 52, 9); c.fillRect(cx - 4, cy - 6, 8, 30);   // handle
  }, { spec: 0.3 });
  a.add('target', 64, 64, (c, w, h) => {   // grapple / alignment target
    c.fillStyle = '#f2f2ee'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#111'; c.beginPath(); c.arc(w / 2, h / 2, 28, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#f2f2ee'; c.beginPath(); c.arc(w / 2, h / 2, 22, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#111'; c.fillRect(w / 2 - 2, 8, 4, h - 16); c.fillRect(8, h / 2 - 2, w - 16, 4);
  }, { spec: 0.2 });
  a.add('unitLabel', 256, 64, (c, w, h) => {
    c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#222'; c.lineWidth = 3; c.strokeRect(3, 3, w - 6, h - 6);
    label(c, 'PUMP UNIT 2', w / 2, 24, 26, '#1b1b1b', { maxW: w - 20 });
    label(c, 'HANDLE WITH TETHER  -  BOLT 12 N·m', w / 2, 48, 13, '#333', { maxW: w - 24, weight: 600 });
  }, { spec: 0.15 });
  a.add('craftLabel', 256, 64, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    label(c, 'SUPPLY 4', w / 2, h / 2, 40, '#20304f', { maxW: w - 20, weight: 800 });
  }, { spec: 0.12 });
  a.add('caution', 64, 32, (c, w, h) => {
    c.fillStyle = '#e3b21f'; c.fillRect(0, 0, w, h); c.fillStyle = '#151515';
    for (let x = -h; x < w; x += 14) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 7, h); c.lineTo(x + 7 + h, 0); c.lineTo(x + h, 0); c.closePath(); c.fill(); }
  }, { spec: 0.2 });
}
const spaceAtlas = () => atlas('space', spaceRegions);

// --- shared builders ----------------------------------------------------------------------------------------
/** Quilted cylinder along Z (from z0 to z1) made of panel rows. */
function quiltCyl(b, R, z0, z1, at, o = {}) {
  const rows = Math.max(1, Math.round((z1 - z0) / (o.row ?? 1.1))), dz = (z1 - z0) / rows;
  for (let i = 0; i < rows; i++) b.lathe([[R, z0 + i * dz], [R, z0 + (i + 1) * dz]], { axis: 'z', at, seg: o.seg || 24, uMirror: true, r: o.r || 'quilt', c: o.c ?? WHITE, rot: o.rot });
}
/** Handrail between p0 and p1 standing off along n. */
function rail(b, p0, p1, n, o = {}) {
  const s = o.off ?? 0.11, q0 = [p0[0] + n[0] * s, p0[1] + n[1] * s, p0[2] + n[2] * s], q1 = [p1[0] + n[0] * s, p1[1] + n[1] * s, p1[2] + n[2] * s];
  const C = { c: o.c ?? RAIL, r: 'semi', seg: 5, caps: false };
  b.rod(q0, q1, 0.017, C);
  const L = Math.hypot(q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]), k = Math.max(2, Math.round(L / 0.6) + 1);
  for (let i = 0; i < k; i++) { const t = i / (k - 1), p = [q0[0] + (q1[0] - q0[0]) * t, q0[1] + (q1[1] - q0[1]) * t, q0[2] + (q1[2] - q0[2]) * t]; b.rod(p, [p[0] - n[0] * s, p[1] - n[1] * s, p[2] - n[2] * s], 0.014, C); }
}
/** Rails around a module cylinder along Z (center y0/x0), at the given angles (radians from +Y toward +X). */
function moduleRails(b, x0, y0, R, z0, z1, angles) {
  for (const a of angles) { const n = [Math.sin(a), Math.cos(a), 0]; rail(b, [x0 + n[0] * R, y0 + n[1] * R, z0], [x0 + n[0] * R, y0 + n[1] * R, z1], n); }
}

// ---------------------------------------------------------------------------------------------------------
// Cargo spacecraft
// ---------------------------------------------------------------------------------------------------------
/**
 * cargoSpacecraft(o) -> uncrewed cargo craft, about 6.4 m long, 3.06 m diameter, 11.6 m across the fan arrays.
 * Origin at the center; +Z = berthing end (hatch), -Z = engine. Grapple fixture on +Y.
 * o: { arrays: true, arrayAngle (rad), seed }
 * userData: setArrays(angle) (rotate both fan arrays about their booms), anchors { grapple, grappleBase, hatch, berthRing, engine, leftArray, rightArray }, grappleAxis (+Y)
 */
export function cargoSpacecraft(o = {}) {
  const grp = new THREE.Group(), b = new Builder(spaceAtlas());
  const R = 1.53, ZF = 2.4, ZM = -0.7, ZA = -2.55;
  // pressurized module: quilted shell, forward bulkhead cone, berthing ring + hatch
  quiltCyl(b, R, ZM, ZF, [0, 0, 0]);
  b.lathe([[R, ZF], [R * 0.95, ZF + 0.22], [1.05, ZF + 0.48], [0.95, ZF + 0.52]], { axis: 'z', seg: 24, r: 'mli', c: 0xffffff });
  b.lathe([[0.95, ZF + 0.5], [0.95, ZF + 0.72], [0.82, ZF + 0.74], [0.82, ZF + 0.62]], { axis: 'z', seg: 24, r: 'metal', c: 0xa9abac });
  b.lathe([[0.001, ZF + 0.62], [0.82, ZF + 0.62]], { axis: 'z', seg: 24, r: 'hatch', disc: 0.82, out: [0, 1, 0] });
  for (let k = 0; k < 4; k++) { const a = k * HALF_PI + Math.PI / 4; b.box(Math.cos(a) * 0.9, Math.sin(a) * 0.9, ZF + 0.74, 0.18, 0.12, 0.12, { c: 0x8e9091, r: 'metal', rot: [0, 0, a] }); }   // latches
  { const t = Math.PI / 24, d = R * Math.cos(t) + 0.004; b.decal('+x', d * Math.cos(t), d * Math.sin(t), 0.6, 1.4, 0.34, { r: 'craftLabel', rot: [0, 0, t] }); b.decal('-x', -d * Math.cos(t), d * Math.sin(t), 0.6, 1.4, 0.34, { r: 'craftLabel', rot: [0, 0, -t] }); }
  // service module: gold MLI, darker band, thruster pods, main engine
  b.lathe([[R, ZM], [R, ZA]], { axis: 'z', seg: 24, uMirror: true, r: 'mliGold', c: 0xffffff });
  b.lathe([[R + 0.01, ZM - 0.05], [R + 0.01, ZM + 0.1]], { axis: 'z', seg: 24, r: 'semi', c: 0x606264 });
  b.lathe([[R, ZA], [1.2, ZA - 0.15], [0.45, ZA - 0.2]], { axis: 'z', seg: 24, r: 'mli', c: 0xd9d9d6 });
  b.lathe([[0.001, ZA - 0.2], [0.45, ZA - 0.2]], { axis: 'z', seg: 18, r: 'semi', c: 0x5a5c5e, out: [0, -1, 0] });
  b.lathe([[0.18, ZA - 0.2], [0.26, ZA - 0.45], [0.48, ZA - 0.95]], { axis: 'z', seg: 18, r: 'metal', c: 0x6e6a64 });
  b.lathe([[0.17, ZA - 0.21], [0.25, ZA - 0.45], [0.47, ZA - 0.95]], { axis: 'z', seg: 18, r: 'matte', c: 0x2a2826, flip: true });
  for (let k = 0; k < 4; k++) {
    const a = k * HALF_PI, x = Math.cos(a) * (R + 0.12), y = Math.sin(a) * (R + 0.12);
    b.box(x, y, ZA + 0.5, 0.22, 0.22, 0.42, { c: 0xd8d6cf, r: 'mli', rot: [0, 0, a], bv: 0.02 });
    for (const dz of [0.25, -0.25]) b.cyl(x * 1.04, y * 1.04, ZA + 0.5 + dz, 0.04, 0.12, { axis: 'z', r2: 0.06, c: 0x3d3e40, r: 'metal', seg: 8 });
  }
  // grapple fixture (+Y, near the module middle) and its alignment target
  const GY = R + 0.02, GZ = 0.75;
  b.box(0, GY + 0.02, GZ, 0.5, 0.04, 0.5, { c: 0xd5d5d2, r: 'semi' });
  b.decal('+y', 0, GY + 0.045, GZ, 0.4, 0.4, { r: 'target' });
  b.cyl(0, GY + 0.2, GZ, 0.035, 0.36, { c: 0xb9bbbc, r: 'metal', seg: 10 });
  b.cyl(0, GY + 0.39, GZ, 0.07, 0.04, { c: 0x222324, r: 'semi', seg: 12 });
  for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3; b.rod([Math.cos(a) * 0.2, GY + 0.04, GZ + Math.sin(a) * 0.2], [0, GY + 0.33, GZ], 0.018, { c: 0x9d9fa0, r: 'metal', seg: 5, caps: false }); }
  // small antennas, rails
  b.cyl(0.8, -R - 0.25, -1.2, 0.02, 0.5, { c: 0xdddddd, r: 'semi', seg: 6 }); b.lathe([[0.001, 0], [0.2, 0.08], [0.2, 0.1]], { at: [0.8, -R - 0.5, -1.2], rot: [Math.PI, 0, 0], seg: 14, c: 0xdedcd5, r: 'semi', out: [0, -1, 0] });
  moduleRails(b, 0, 0, R, ZM + 0.3, ZF - 0.3, [-0.45, 0.45, Math.PI - 0.5]);
  b.attach(grp, 'main');
  // fan arrays on booms (+X / -X), each a dynamic part rotating about X
  const parts = {}, arrays = [];
  if (o.arrays !== false) for (const s of [1, -1]) {
    const nm = s > 0 ? 'arrayR' : 'arrayL';
    b.part(nm);
    const RA = 1.85, CX = s * 0.6;
    b.rod([0, 0, 0], [CX + s * RA - s * 0.2, 0, 0], 0.05, { c: 0xcfcfcb, r: 'semi', seg: 8 });
    b.lathe([[0.001, 0.01], [RA, 0.01]], { at: [CX + s * RA, 0, 0], seg: 10, r: 'fan', disc: RA, out: [0, 1, 0] });
    b.lathe([[0.001, -0.01], [RA, -0.01]], { at: [CX + s * RA, 0, 0], seg: 10, r: 'semi', c: 0xcfccc2, out: [0, -1, 0] });
    b.cyl(CX + s * RA, 0, 0, 0.12, 0.08, { c: 0x8a8a88, r: 'metal', seg: 10 });
    parts[nm] = b.attach(grp, nm, [s * R, 0, -1.6]);
    arrays.push(parts[nm]);
  }
  const ud = grp.userData; ud.parts = parts;
  ud.setArrays = a => { for (const g of arrays) g.rotation.x = a; };
  ud.setArrays(o.arrayAngle ?? 0);
  ud.anchors = { grapple: V3(0, GY + 0.41, GZ), grappleBase: V3(0, GY + 0.04, GZ), hatch: V3(0, 0, ZF + 0.63), berthRing: V3(0, 0, ZF + 0.74), engine: V3(0, 0, ZA - 0.95), leftArray: V3(-(R + 2.45), 0, -1.6), rightArray: V3(R + 2.45, 0, -1.6) };
  ud.grappleAxis = V3(0, 1, 0);
  return finishVehicle(grp, 'cargoSpacecraft', [2 * (R + 4.3), 2 * R, 6.65], { shadow: false });
}

// ---------------------------------------------------------------------------------------------------------
// Robotic arm
// ---------------------------------------------------------------------------------------------------------
/**
 * robotArm(o) -> station robotic arm. Origin at the base mount, base normal +Y; with all joints at 0 the arm stands straight up (+Y).
 * o: { segments = 2 (number of long booms), boomLength = 7 (m), elbowOffset = 0.45 (m, sideways +X so the booms can fold past each other) }
 * Joints, in order: [baseYaw (about Y), shoulderPitch (about X), elbow1..elbow(segments-1) (about X), wristPitch (about X), wristYaw (about Z), wristRoll (about Y)].
 * userData: setJoints(array) / getJoints(), tipWorld(out) (end-effector tip in world space), tip (Object3D at the tip; add payloads to it),
 *   reach(targetWorld, approachWorld?) 2-boom inverse kinematics (puts the tip on the target, end effector pointing along approach,
 *   default: away from the shoulder); returns true when reachable. reachLength, anchors { base, tip, elbow, camera }
 */
export function robotArm(o = {}) {
  const grp = new THREE.Group(), b = new Builder(spaceAtlas());
  const NS = Math.max(1, o.segments ?? 2 | 0), L = o.boomLength ?? 7, D = o.elbowOffset ?? 0.45, BR = 0.19;
  const JC = { c: 0xdedcd5, r: 'mli' }, RING = { c: 0x3b3d40, r: 'semi', seg: 16 };
  const H0 = 0.55, H1 = 0.75, W1 = 0.5, W2 = 0.4, TIP = 0.95;   // base->yaw, yaw->shoulder, wrist spacing, end effector length
  const endEffector = (y0, len) => {   // latching end effector body pointing +Y from y0
    b.cyl(0, y0 + len / 2, 0, 0.3, len, { ...JC, seg: 16 });
    b.cyl(0, y0 + 0.06, 0, 0.32, 0.08, RING); b.cyl(0, y0 + len - 0.03, 0, 0.31, 0.06, RING);
    b.lathe([[0.001, y0 + len - 0.01], [0.22, y0 + len - 0.01]], { seg: 16, c: 0x151617, r: 'matte', out: [0, 1, 0] });
  };
  const joint = (axis, r = 0.28, len = 0.55) => { b.cyl(0, 0, 0, r, len, { axis, ...JC, seg: 16 }); for (const s of [1, -1]) { const p = s * (len / 2 - 0.04); b.cyl(axis === 'x' ? p : 0, 0, axis === 'z' ? p : 0, r + 0.015, 0.05, { ...RING, axis }); } };
  // base: grapple fixture plate + end effector standing on it
  b.box(0, 0.03, 0, 0.9, 0.06, 0.9, { c: 0xcfcfcc, r: 'semi', bv: 0.01 });
  b.cyl(0, 0.07, 0, 0.36, 0.06, RING);
  endEffector(0.08, H0 - 0.08);
  b.attach(grp, 'main');
  const parts = {}, J = [];
  // yaw joint
  b.part('yaw'); joint('y', 0.3, 0.4); b.box(0, H1 / 2 + 0.1, 0, 0.3, H1 - 0.2, 0.3, { ...JC, bv: 0.03 });
  const gYaw = b.attach(grp, 'yaw', [0, H0 + 0.2, 0]); J.push([gYaw, 'y']);
  // booms with pitch joints
  let parent = gYaw, py = H1;
  for (let i = 0; i < NS; i++) {
    const nm = i === 0 ? 'shoulder' : 'elbow' + i, x0 = i === 0 ? 0 : D;
    b.part(nm);
    joint('x', 0.3, 0.62);
    b.cyl(0, L / 2, 0, BR, L - 0.5, { c: 0xeeece6, r: 'semi', seg: 14 });
    for (const y of [0.32, L - 0.3]) b.cyl(0, y, 0, BR + 0.035, 0.14, RING);
    for (let k = 1; k < 4; k++) b.cyl(0, k * L / 4, 0, BR + 0.012, 0.05, { c: 0x9fa0a0, r: 'semi', seg: 14 });
    b.box(0.0, L, 0, 0.5, 0.36, 0.5, { ...JC, bv: 0.04 });
    if (i < NS - 1) { b.box(D / 2 + 0.12, L, 0, D + 0.2, 0.3, 0.42, { ...JC, bv: 0.04 }); b.box(0.22, L - 0.35, 0.26, 0.16, 0.16, 0.2, { c: 0x2d2e30, r: 'semi', bv: 0.02 }); b.cyl(0.22, L - 0.35, 0.37, 0.05, 0.03, { axis: 'z', c: 0x0f1012, r: 'chrome', seg: 10 }); }
    const g = b.attach(parent, nm, [x0, py, 0]); J.push([g, 'x']); parts[nm] = g;
    parent = g; py = L;
  }
  // wrist: pitch (X), yaw (Z), roll (Y) + end effector
  b.part('wristPitch'); joint('x', 0.26, 0.55); b.box(0, W1 / 2, 0, 0.36, W1 - 0.1, 0.36, { ...JC, bv: 0.03 });
  const gWP = b.attach(parent, 'wristPitch', [0, L + 0.32, 0]); J.push([gWP, 'x']);
  b.part('wristYaw'); joint('z', 0.26, 0.55); b.box(0, W2 / 2, 0, 0.36, W2 - 0.1, 0.36, { ...JC, bv: 0.03 });
  b.box(0.3, 0.2, 0, 0.16, 0.16, 0.2, { c: 0x2d2e30, r: 'semi', bv: 0.02 }); b.cyl(0.3, 0.2, 0.11, 0.045, 0.03, { axis: 'z', c: 0x0f1012, r: 'chrome', seg: 10 });
  const gWY = b.attach(gWP, 'wristYaw', [0, W1, 0]); J.push([gWY, 'z']);
  b.part('wristRoll'); joint('y', 0.27, 0.2); endEffector(0.1, TIP - 0.1);
  const gWR = b.attach(gWY, 'wristRoll', [0, W2, 0]); J.push([gWR, 'y']);
  Object.assign(parts, { yaw: gYaw, wristPitch: gWP, wristYaw: gWY, wristRoll: gWR });
  const tip = new THREE.Object3D(); tip.name = 'tip'; tip.position.set(0, TIP, 0); gWR.add(tip);
  // ---- controls ----
  const ud = grp.userData; ud.parts = parts; ud.tip = tip; ud.joints = J.length;
  const q = new Array(J.length).fill(0);
  ud.setJoints = arr => { for (let i = 0; i < J.length && i < arr.length; i++) { if (arr[i] == null) continue; q[i] = arr[i]; J[i][0].rotation[J[i][1]] = arr[i]; } };
  ud.getJoints = (out = []) => { for (let i = 0; i < q.length; i++) out[i] = q[i]; return out; };
  ud.tipWorld = (out = new THREE.Vector3()) => { tip.updateWorldMatrix(true, false); return out.setFromMatrixPosition(tip.matrixWorld); };
  const WL = W1 + W2 + TIP, L2 = L + 0.32, SH = H0 + 0.2 + H1;   // wrist pitch axis -> tip; base -> shoulder axis
  ud.reachLength = NS * L + 0.32 + WL;
  const _t = new THREE.Vector3(), _a = new THREE.Vector3(), _q = new THREE.Quaternion();
  ud.reach = (target, approach) => {
    if (NS !== 2) return false;
    grp.updateWorldMatrix(true, false); _t.copy(target); grp.worldToLocal(_t); _t.y -= SH;
    const rho = Math.hypot(_t.x, _t.z), beta = Math.atan2(_t.z, _t.x);
    if (rho < D + 1e-3) return false;
    const c = Math.acos(clamp(D / rho, -1, 1)), cand = [c - beta, -c - beta];
    const yaw0 = q[0], pick = cand.reduce((best, v) => { const d = Math.abs(Math.atan2(Math.sin(v - yaw0), Math.cos(v - yaw0))); return d < best[1] ? [v, d] : best; }, [cand[0], 1e9])[0];
    const yaw = Math.atan2(Math.sin(pick), Math.cos(pick)), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const ty = _t.y, tz = _t.x * sy + _t.z * cy;   // target in the arm plane (y up the shoulder, z forward)
    let ay, az;
    if (approach) { _a.copy(approach); _q.copy(grp.getWorldQuaternion(_q)).invert(); _a.applyQuaternion(_q); ay = _a.y; az = _a.x * sy + _a.z * cy; }
    else { ay = ty; az = tz; }
    const al = Math.hypot(ay, az) || 1; ay /= al; az /= al;
    const wy = ty - ay * WL, wz = tz - az * WL, d = Math.hypot(wy, wz);
    const ok = d <= L + L2 - 1e-3 && d >= L2 - L + 1e-3;
    const c2 = clamp((d * d - L * L - L2 * L2) / (2 * L * L2), -1, 1), t2 = Math.acos(c2);
    const t1 = Math.atan2(wz, wy) - Math.atan2(L2 * Math.sin(t2), L + L2 * c2);
    const t3 = Math.atan2(az, ay) - t1 - t2;
    ud.setJoints([yaw, t1, t2, t3, 0, q[5]]);
    return ok;
  };
  ud.anchors = { base: V3(0, 0, 0), tip: V3(D * (NS - 1), SH + NS * L + 0.32 + WL, 0), elbow: V3(D, SH + L, 0), camera: V3(0.22, SH + L - 0.35, 0.4) };
  return finishVehicle(grp, 'robotArm', [1.2, +(SH + NS * L + 0.32 + WL).toFixed(2), 1.2], { shadow: false });
}

// ---------------------------------------------------------------------------------------------------------
// Station exterior
// ---------------------------------------------------------------------------------------------------------
/**
 * stationExterior(o) -> a section of an orbital station: a 30 m square truss with solar array wings at both ends, two radiator
 * wings, a line of three pressurized modules under the truss, handrails, an arm base fixture and a worksite with a replaceable
 * pump unit. Origin = truss center. Truss along X, modules along Z (under the truss, y -4.2), sunward = +Y.
 * o: { arrays = true, arrayAngle (rad), unit = 0 (0 installed .. 1 lifted 0.8 m out of its slot), seed }
 * userData: setArrays(angle), setUnit(t), makeUnit() (a fresh unit group to carry in), parts { arrayL, arrayR, unit },
 *   anchors { worksite, unitHandle, unitBolt, footRestraint, armBase, airlock, hatch, truss, moduleTop }, stands (where to put a
 *   suited person's feet/body origin) { worksite, armBase, airlock }
 */
export function stationExterior(o = {}) {
  const grp = new THREE.Group(), b = new Builder(spaceAtlas()), r = rng(o.seed ?? 5);
  const TL = 30, TH = 1.6, h = TH / 2, MY = -4.2, MR = 2.1;
  // ---- truss: four longerons, battens and diagonals per bay ----
  const LON = { c: 0xc9c9c5, r: 'semi' }, STR = { c: 0xb8b9b6, r: 'semi', seg: 4, caps: false };
  for (const [y, z] of [[h, h], [h, -h], [-h, h], [-h, -h]]) b.box(0, y, z, TL, 0.12, 0.12, LON);
  const bays = Math.round(TL / TH);
  for (let i = 0; i <= bays; i++) {
    const x = -TL / 2 + i * TL / bays, x2 = x + TL / bays;
    const sq = [[h, h], [h, -h], [-h, -h], [-h, h]];
    for (let k = 0; k < 4; k++) { const a = sq[k], c = sq[(k + 1) % 4]; b.rod([x, a[0], a[1]], [x, c[0], c[1]], 0.035, STR); if (i < bays) b.rod([x, a[0], a[1]], [x2, c[0], c[1]], 0.03, STR); }
  }
  // equipment boxes on the truss faces (some MLI-wrapped), keeping the worksite (x 3) and arm base (x -4) clear on top
  for (let i = 0; i < 18; i++) {
    const x = -13 + r() * 26, face = (r() * 3) | 0; if (face === 0 && (Math.abs(x - 3) < 1.6 || Math.abs(x + 4) < 1.4)) continue;
    const w = 0.6 + r() * 0.8, hh = 0.3 + r() * 0.35, d = 0.5 + r() * 0.6, col = r() < 0.5 ? { c: 0xffffff, r: 'mli' } : { c: 0xe2e0d8, r: 'semi' };
    if (face === 0) b.box(x, h + 0.06 + hh / 2, (r() - 0.5) * 0.6, w, hh, d, { ...col, bv: 0.02 });
    else if (face === 1) b.box(x, (r() - 0.5) * 0.6, h + 0.06 + hh / 2, w, d, hh, { ...col, bv: 0.02 });
    else b.box(x, (r() - 0.5) * 0.6, -h - 0.06 - hh / 2, w, d, hh, { ...col, bv: 0.02 });
  }
  for (const s of [1, -1]) { b.cyl(s * (TL / 2 + 0.35), 0, 0, 1.0, 0.7, { axis: 'x', c: 0xd8d6cf, r: 'mli', seg: 18 }); b.cyl(s * (TL / 2 + 0.35), 0, 0, 1.03, 0.1, { axis: 'x', ...{ c: 0x55575a, r: 'semi', seg: 18 } }); }   // rotary joints
  // truss handrails along the top face (both edges) and the front face
  for (const x0 of [-12, -6, 0, 6]) { rail(b, [x0, h, h - 0.05], [x0 + 5, h, h - 0.05], [0, 1, 0]); rail(b, [x0, h, -h + 0.05], [x0 + 5, h, -h + 0.05], [0, 1, 0]); }
  // ---- modules under the truss: three in a line along Z joined by nodes ----
  const mods = [[-9.8, -3.3], [-2.6, 3.2], [3.6, 9.4]];
  for (const [z0, z1] of mods) {
    quiltCyl(b, MR, z0, z1, [0, MY, 0], { seg: 28, row: 1.2 });
    for (const z of [z0, z1]) b.lathe([[MR + 0.02, z - 0.06], [MR + 0.02, z + 0.06]], { axis: 'z', at: [0, MY, 0], seg: 28, r: 'semi', c: 0x8d8f90 });
    moduleRails(b, 0, MY, MR, z0 + 0.4, z1 - 0.4, [-0.42, 0.42, 1.25, -1.25]);
  }
  for (const [za, zb] of [[-3.3, -2.6], [3.2, 3.6]]) b.lathe([[1.45, za], [1.45, zb]], { axis: 'z', at: [0, MY, 0], seg: 20, r: 'mli', c: 0xdcdcd8 });   // berthing collars
  b.lathe([[MR, 9.4], [1.8, 10.0], [1.1, 10.3], [1.1, 10.4]], { axis: 'z', at: [0, MY, 0], seg: 28, r: 'quilt', c: WHITE, uMirror: true });   // aft end cone
  b.lathe([[MR, -9.8], [1.7, -10.4], [0.6, -10.6]], { axis: 'z', at: [0, MY, 0], seg: 28, r: 'quilt', c: WHITE, uMirror: true });   // fwd end cone
  b.lathe([[0.001, 10.4], [1.1, 10.4]], { axis: 'z', at: [0, MY, 0], seg: 28, r: 'hatch', disc: 1.1, out: [0, 1, 0] });
  b.lathe([[0.001, -10.6], [0.6, -10.6]], { axis: 'z', at: [0, MY, 0], seg: 20, r: 'semi', c: 0x9a9b98, out: [0, -1, 0] });
  // airlock with outward hatch on the +X side of the middle module
  b.cyl(MR + 0.55, MY, 0.3, 1.0, 1.2, { axis: 'x', c: WHITE, r: 'quilt', seg: 20 });
  b.lathe([[0.001, 0], [0.82, 0]], { at: [MR + 1.16, MY, 0.3], rot: [0, 0, -HALF_PI], seg: 20, r: 'hatch', disc: 0.82, out: [0, 1, 0] });
  b.lathe([[0.84, -0.04], [0.84, 0.06], [0.98, 0.06]], { at: [MR + 1.16, MY, 0.3], rot: [0, 0, -HALF_PI], seg: 20, r: 'semi', c: 0x8d8f90 });
  for (const s of [1, -1]) rail(b, [MR + 1.16, MY - 0.6, 0.3 + s * 1.05], [MR + 1.16, MY + 0.6, 0.3 + s * 1.05], [1, 0, 0]);
  // truss-to-module pylon
  b.box(0, (MY + MR - h) / 2 - 0.0, 0, 1.0, -MY - MR - h + 0.2, 1.0, { c: 0xe0ded6, r: 'mli', bv: 0.04 });
  // ---- radiators: two wings of six panels reaching aft (-Z) from the truss at x +-7.5 ----
  for (const s of [1, -1]) {
    const x = s * 7.5;
    b.box(x, 0, -h - 0.6, 0.4, 0.4, 1.2, { c: 0xd5d4cf, r: 'semi' });
    b.box(x, 0, -h - 1.2 - 4.5, 0.12, 0.12, 9.0, { c: 0xbfc0bd, r: 'semi' });
    for (let k = 0; k < 6; k++) { const z = -h - 1.6 - k * 1.5 - 0.7; b.box(x, 0, z, 3.0, 0.05, 1.35, { c: 0xffffff, r: 'radiator', rot: [0.12 * (k % 2 ? 1 : -1), 0, 0] }); }
  }
  // ---- worksite: slot for the pump unit on the truss top, foot-restraint socket, caution stripes ----
  const WX = 3, WY = h + 0.06, WZ = 0;
  b.box(WX, WY + 0.02, WZ, 1.15, 0.04, 0.95, { c: 0x6b6d70, r: 'semi' });
  b.decal('+y', WX, WY + 0.042, WZ - 0.52, 1.15, 0.08, { r: 'caution' });
  b.decal('+y', WX, WY + 0.042, WZ + 0.52, 1.15, 0.08, { r: 'caution' });
  for (const sx of [-0.5, 0.5]) b.box(WX + sx, WY + 0.12, WZ, 0.05, 0.16, 0.9, { c: 0x9fa1a3, r: 'metal' });   // guide rails
  b.box(WX + 1.6, WY + 0.06, WZ + 0.2, 0.3, 0.12, 0.3, { c: 0x55575a, r: 'semi', bv: 0.02 });   // foot restraint socket
  b.cyl(WX + 1.6, WY + 0.14, WZ + 0.2, 0.06, 0.06, { c: 0x2a2b2d, r: 'metal', seg: 10 });
  // arm base fixture (put robotArm at anchors.armBase)
  b.box(-4, WY + 0.04, 0, 1.0, 0.08, 1.0, { c: 0xd6d6d2, r: 'semi' });
  b.decal('+y', -4, WY + 0.081, 0, 0.6, 0.6, { r: 'target' });
  b.attach(grp, 'main');
  const parts = {};
  // ---- pump unit (replaceable) ----
  const unit = (bb) => {
    bb.box(0, 0.33, 0, 0.9, 0.62, 0.7, { c: 0xffffff, r: 'mliGold', bv: 0.02 });
    bb.box(0, 0.655, 0, 0.92, 0.04, 0.72, { c: 0xeeeeea, r: 'semi', bv: 0.01 });
    bb.decal('+z', 0, 0.36, 0.352, 0.62, 0.16, { r: 'unitLabel' });
    bb.decal('-z', 0, 0.36, -0.352, 0.62, 0.16, { r: 'unitLabel' });
    for (const sx of [-0.3, 0.3]) bb.tube([[sx, 0.675, -0.18], [sx, 0.8, -0.14], [sx, 0.8, 0.14], [sx, 0.675, 0.18]], 0.016, { c: RAIL, r: 'semi', seg: 5 });
    bb.cyl(0, 0.7, 0, 0.04, 0.06, { c: 0x2a2b2d, r: 'metal', seg: 6 });   // captive bolt head
    bb.cyl(0, 0.68, 0, 0.07, 0.02, { c: 0x9fa1a3, r: 'metal', seg: 10 });
    bb.box(0.46, 0.25, 0, 0.04, 0.14, 0.24, { c: 0x3a3c3e, r: 'semi' });   // fluid connector
  };
  b.part('unit'); unit(b);
  parts.unit = b.attach(grp, 'unit', [WX, WY + 0.04, WZ]);
  // ---- solar array wings at both truss ends: two blankets per wing, rotating about X ----
  if (o.arrays !== false) for (const s of [1, -1]) {
    const nm = s > 0 ? 'arrayR' : 'arrayL'; b.part(nm);
    const MX = s * 1.0, BL = 13.5, BW = 4.2;
    b.box(MX, 0, 0, 0.9, 0.5, 1.2, { c: 0xdedcd5, r: 'mli', bv: 0.03 });   // blanket box / mast canister
    for (const zs of [1, -1]) {
      b.rod([MX, 0, zs * 0.6], [MX, 0, zs * (BL + 1.2)], 0.09, { c: 0x9d9a90, r: 'semi', seg: 6 });   // mast
      for (const xs of [1, -1]) {
        const cx = MX + xs * (BW / 2 + 0.25), cz = zs * (0.9 + BL / 2);
        b.tile('+y', cx, 0.012, cz, BW, BL, BW / 2, BL / 6, { r: 'cells' });
        b.decal('-y', cx, -0.012, cz, BW, BL, { r: 'semi', c: 0xcfcbbd });
        b.box(cx, 0, zs * (BL + 1.0), BW + 0.1, 0.12, 0.2, { c: 0xd8d6cf, r: 'semi' });   // tip bar
      }
      b.box(MX, 0, zs * 0.85, 2 * BW + 0.6, 0.18, 0.25, { c: 0xdedcd5, r: 'mli' });
    }
    parts[nm] = b.attach(grp, nm, [s * (TL / 2 + 0.7), 0, 0]);
  }
  // ---- controls ----
  const ud = grp.userData; ud.parts = parts;
  ud.setArrays = a => { if (parts.arrayL) parts.arrayL.rotation.x = a; if (parts.arrayR) parts.arrayR.rotation.x = a; };
  ud.setUnit = t => { parts.unit.position.y = WY + 0.04 + clamp(t, 0, 1) * 0.8; };
  ud.makeUnit = () => { const g = parts.unit.clone(); g.position.set(0, 0, 0); g.name = 'pumpUnit'; return g; };
  ud.setArrays(o.arrayAngle ?? 0); ud.setUnit(o.unit ?? 0);
  ud.anchors = { worksite: V3(WX, WY + 0.04, WZ), unitHandle: V3(WX + 0.3, WY + 0.84, WZ), unitBolt: V3(WX, WY + 0.77, WZ), footRestraint: V3(WX + 1.6, WY + 0.17, WZ + 0.2),
    armBase: V3(-4, WY + 0.08, 0), airlock: V3(MR + 1.17, MY, 0.3), hatch: V3(MR + 1.17, MY, 0.3), truss: V3(0, 0, 0), moduleTop: V3(0, MY + MR, 0) };
  ud.stands = { worksite: V3(WX + 1.6, WY + 0.17, WZ + 0.2), armBase: V3(-4, WY + 0.08, 1.4), airlock: V3(MR + 1.6, MY - 0.9, 0.3) };
  const bb = new THREE.Box3().setFromObject(grp), sz = bb.getSize(new THREE.Vector3());
  return finishVehicle(grp, 'stationExterior', [+sz.x.toFixed(2), +sz.y.toFixed(2), +sz.z.toFixed(2)], { shadow: false });
}

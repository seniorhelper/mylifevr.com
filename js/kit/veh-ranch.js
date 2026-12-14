// Ranch vehicles: utility tractor with front loader, bumper-pull stock trailer, ATV. (ranchTruck lives in veh-road.js.)
import { THREE, Builder, atlas, finishVehicle, V3, draw } from './veh-core.js';
import { HydRig } from './veh-heavy.js';
import { clamp, lerp, rng } from './util.js';

const { vgrad, speckle } = draw;
const FARM_DUST = { c: 0x8a7a5e, h: 1.0, k: 0.5 };

function ranchRegions(a) {
  a.add('slats', 64, 128, (c, w, h) => {   // aluminum stock trailer side: slotted upper half, ribbed lower
    vgrad(c, w, h, [[0, '#e6e8e9'], [1, '#b9bdbf']]);
    for (let k = 0; k < 5; k++) { const y = 6 + k * 11; c.fillStyle = '#121314'; c.fillRect(2, y, w - 4, 6); c.fillStyle = '#f4f5f5'; c.fillRect(2, y + 6, w - 4, 1.5); }
    for (let y = 66; y < h; y += 8) { c.fillStyle = 'rgba(70,75,78,0.45)'; c.fillRect(0, y, w, 1.5); }
    c.fillStyle = 'rgba(70,75,78,0.6)'; c.fillRect(w - 2, 0, 2, h);
  }, { spec: 0.8, env: 0.3 });
  a.add('mat', 64, 64, (c, w, h) => { c.fillStyle = '#222'; c.fillRect(0, 0, w, h); c.fillStyle = '#2f2f2f'; for (let y = 0; y < h; y += 6) c.fillRect(0, y, w, 3); speckle(c, w, h, 160, ['#6a5a40', '#3a3a3a'], 5, 2); }, { spec: 0.05 });
  a.add('seatVinyl', 32, 32, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = 6; x < w; x += 8) c.fillRect(x, 0, 1.5, h); }, { spec: 0.3 });
}
const ranchAtlas = () => atlas('ranch', ranchRegions);

// ---------------------------------------------------------------------------------------------------------
// Utility tractor with front-end loader
// ---------------------------------------------------------------------------------------------------------
const TR = { pivot: [0.62, 1.78, 0.12], pin: [-1.18, 2.78], lift: [-0.25, 1.02], edge: [0.82, -0.34] };
/**
 * tractor(o) -> utility tractor (~75 hp class) with ROPS canopy and front loader, about 2.1 x 2.6 x 5.3 m.
 * o: { color (hex, default olive), loader (bool, default true), lift 0..1, bucket 0..1, seed }
 * userData: setLoader(lift, bucket) (lift 0 = bucket on the ground .. 1 = fully raised (~3.3 m pin height);
 *   bucket 0 = curled back .. 0.38 = level .. 1 = dumped; self-levels with lift), getLoader(), bucketTipWorld(out), anchors, stands, parts
 */
export function tractor(o = {}) {
  const grp = new THREE.Group(), r2 = rng(o.seed ?? 2), b = new Builder(ranchAtlas(), { dust: { ...FARM_DUST, k: 0.45 + r2() * 0.15 } });
  const COL = o.color ?? 0x5d6b2e, DK = 0x232425, P = { c: COL, r: 'paint' }, CH = { c: 0x3b3c3d, r: 'semi' };
  const RZ = -0.95, RR = 0.82, FZ = 1.5, FR = 0.5;
  // drivetrain: rear axle housing, transmission, engine block, front axle
  b.box(0, 0.95, -0.55, 0.7, 0.7, 1.5, { c: DK, r: 'semi', bv: 0.05 });
  b.cyl(0, RR, RZ, 0.16, 1.45, { axis: 'x', c: DK, r: 'semi', seg: 10 });
  b.box(0, 0.9, 0.85, 0.6, 0.55, 1.4, { c: DK, r: 'semi', bv: 0.04 });
  b.cyl(0, FR + 0.02, FZ, 0.09, 1.35, { axis: 'x', c: DK, r: 'semi', seg: 8 });
  b.box(0, 0.62, FZ + 0.05, 0.36, 0.3, 0.5, { c: DK, r: 'semi', bv: 0.03 });
  // hood: lofted with a rounded top, grille at the front
  {
    const ring = (z, hw, y0, y1) => { const r = []; for (let k = 0; k <= 10; k++) { const a = Math.PI * k / 10; r.push([Math.cos(a) * hw, y1 - (1 - Math.sin(a)) * 0.22, z]); } r.unshift([hw, y0, z]); r.push([-hw, y0, z]); return r; };
    const R = [ring(2.35, 0.36, 0.95, 1.5), ring(2.2, 0.4, 0.9, 1.6), ring(0.9, 0.42, 0.95, 1.66), ring(0.25, 0.44, 1.0, 1.7)];
    b.loft(R, { ...P, capA: true, capB: false });
    b.decal('+z', 0, 1.18, 2.356, 0.56, 0.46, { r: 'grille' });
    for (const s of [1, -1]) { b.decal(s > 0 ? '+x' : '-x', s * 0.428, 1.25, 1.6, 0.9, 0.14, { r: 'louver', c: 0x777777 }); b.decal('+z', s * 0.2, 1.33, 2.36, 0.12, 0.07, { r: 'headlamp' }); }
  }
  b.cyl(0.28, 2.1, 1.65, 0.05, 1.0, { c: 0x2a2a2a, r: 'metal', seg: 8 });   // exhaust
  b.cyl(-0.28, 1.95, 1.75, 0.07, 0.6, { c: 0x2a2a2a, r: 'semi', seg: 8 });   // air intake
  // operator platform, fenders, seat, steering
  b.slab(0, 1.0, -0.45, 1.2, 0.06, 1.1, { c: 0x2f3031, r: 'diamond' });
  for (const s of [1, -1]) {
    const pts = []; for (let k = 0; k <= 10; k++) { const a = Math.PI * 0.08 + Math.PI * 0.84 * k / 10; pts.push([RZ - Math.cos(a) * (RR + 0.1), RR + Math.sin(a) * (RR + 0.1)]); }
    const inner = pts.map(([z, y]) => [RZ + (z - RZ) * 0.97, RR + (y - RR) * 0.97]).reverse();
    b.extrude([...pts, ...inner], s * 0.6, s * 1.12, { c: COL, r: 'semi', bv: 0.01, crease: 50 });   // fender
    b.slab(s * 0.6, 1.0, -0.9, 0.06, 0.55, 1.0, P);   // inner fender wall
    b.decal(s > 0 ? '+x' : '-x', s * 0.45, 0.75, 1.6, 0.22, 0.12, { r: 'lensAmber' });
  }
  b.slab(0, 1.42, -0.95, 0.52, 0.12, 0.48, { c: 0x1c1c1c, r: 'seatVinyl', bv: 0.05 });
  b.box(0, 1.78, -1.2, 0.5, 0.6, 0.1, { c: 0x1c1c1c, r: 'seatVinyl', bv: 0.05, rot: [-0.18, 0, 0] });
  b.cyl(0, 1.2, -0.95, 0.05, 0.4, { c: 0x222222, r: 'semi', seg: 8 });
  b.rod([0, 1.25, 0.15], [0, 1.88, -0.12], 0.03, { c: 0x222222, r: 'semi', seg: 6 });
  b.cyl(0, 1.9, -0.14, 0.2, 0.03, { c: 0x161616, r: 'matte', seg: 16, rot: [0.95, 0, 0] });
  b.box(0, 1.45, 0.18, 0.7, 0.7, 0.12, { c: 0x2a2b2c, r: 'semi', bv: 0.03 });   // dash
  for (const [x, z, l] of [[0.32, -0.3, 0.6], [-0.32, -0.3, 0.6]]) b.rod([x, 1.08, z], [x, 1.5, z - 0.25], 0.012, { c: 0xb3261e, r: 'semi', seg: 5 });   // levers
  // ROPS (two-post roll bar) with sun canopy
  const ROPY = 2.62;
  for (const s of [1, -1]) b.box(s * 0.64, (1.0 + ROPY) / 2, -1.35, 0.1, ROPY - 1.0, 0.1, { c: DK, r: 'semi' });
  b.box(0, ROPY, -1.35, 1.46, 0.1, 0.1, { c: DK, r: 'semi' });
  b.box(0, ROPY + 0.07, -0.65, 1.5, 0.05, 1.6, { c: 0xd9d8d0, r: 'semi', bv: 0.02 });
  // rear: three-point hitch, PTO, drawbar, lights
  for (const s of [1, -1]) { b.rod([s * 0.35, 0.55, -1.2], [s * 0.42, 0.45, -1.95], 0.035, { ...CH, seg: 6 }); b.decal('-z', s * 0.9, 1.75, -1.3, 0.1, 0.12, { r: 'lensRed' }); }
  b.rod([0, 0.95, -1.25], [0, 0.95, -1.85], 0.03, { ...CH, seg: 6 });
  b.box(0, 0.5, -1.5, 0.12, 0.06, 0.6, CH);
  b.cyl(0, 0.72, -1.33, 0.05, 0.12, { axis: 'z', c: 0x8a8d90, r: 'metal', seg: 8 });
  // wheels: big lugged rears, smaller front
  for (const s of [1, -1]) {
    b.wheel(s * 0.86, RR, RZ, RR, 0.44, s, { rim: 'rimSteel', rimC: 0xe0c341, rr: 0.6, tread: 'lug', seg: 24, dish: 0.12, tc: 0x1a1a1a });
    b.wheel(s * 0.76, FR, FZ, FR, 0.28, s, { rim: 'rimSteel', rimC: 0xe0c341, rr: 0.6, tread: 'lug', seg: 18, dish: 0.06, tc: 0x1a1a1a });
    b.cyl(s * 0.65, FR, FZ, FR * 0.62, 0.02, { axis: 'x', c: 0x1a1a1a, r: 'matte', seg: 12 }); b.cyl(s * 0.66, RR, RZ, RR * 0.62, 0.02, { axis: 'x', c: 0x1a1a1a, r: 'matte', seg: 14 });
  }
  // loader towers
  const [px, py, pz] = TR.pivot;
  if (o.loader !== false) for (const s of [1, -1]) {
    b.extrude([[pz + 0.25, 0.75], [pz - 0.3, 0.75], [pz - 0.12, py + 0.12], [pz + 0.14, py + 0.12]], s * (px - 0.06), s * (px + 0.06), { ...P, bv: 0.015 });
    b.box(s * (px - 0.2), 0.9, pz, 0.3, 0.2, 0.5, CH);
  }
  b.attach(grp, 'main');
  const parts = {};
  // ---- loader arms + bucket ----
  let rig = null, LC = [], TC = [];
  if (o.loader !== false) {
    b.part('arms', py);
    const [ey, ez] = [-0.3, 1.7], [qy, qz] = TR.pin;
    for (const s of [1, -1]) {
      const beam = (a, c, w = 0.09, h = 0.18) => { const dy = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dy, dz); b.box(s * px, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, w, h, L + 0.08, { ...P, bv: 0.02, rot: [-Math.atan2(dy, dz), 0, 0] }); };
      beam([0, 0], [ey, ez]); beam([ey, ez], [qy, qz]);
      b.cyl(s * px, 0, 0, 0.06, 0.16, { axis: 'x', ...CH, seg: 8 });
    }
    b.cyl(0, ey - 0.05, ez - 0.05, 0.05, 2 * px, { axis: 'x', ...P, seg: 8 });   // cross tube
    b.part('bucket', 0.4);
    const W = 1.05, prof = [[0.86, -0.34], [0.2, -0.4], [-0.04, -0.3], [-0.14, -0.05], [-0.1, 0.3], [0.02, 0.44], [0.38, 0.47]];
    const inner = prof.map(([z, y]) => [z * 0.97 + 0.02, y * 0.94]).reverse();
    b.extrude([...prof, ...inner], -W, W, { c: COL, r: 'paint', bv: 0.004, crease: 50, axis: 'x' });
    for (const s of [1, -1]) b.extrude([...prof, [0.86, -0.34]].slice(0, -1), s * (W - 0.02), s * W, { c: COL, r: 'paint', axis: 'x' });
    b.box(0, -0.36, 0.86, 2 * W, 0.04, 0.1, { c: 0x9a9d9f, r: 'metal' });   // cutting edge
    for (const s of [1, -1]) b.box(s * px, 0.1, -0.05, 0.08, 0.45, 0.14, CH);   // attach brackets
    parts.arms = b.attach(grp, 'arms', TR.pivot.map((v, i) => (i === 0 ? 0 : v)));
    parts.bucket = b.attach(parts.arms, 'bucket', [0, qy, qz]);
    // hydraulics
    rig = new HydRig(b, 'hyd');
    for (let s = 0; s < 2; s++) { LC.push([rig.barrel(0.06, 0.85, { c: COL }), rig.rod(0.035, 0.85)]); TC.push([rig.barrel(0.05, 0.7, { c: COL }), rig.rod(0.03, 0.65)]); }
    parts.hydraulics = rig.finish(grp);
  }
  // ---- controls ----
  const ud = grp.userData; ud.parts = parts;
  const st = { lift: 0, bucket: 0.38 };
  const _a = new THREE.Vector3(), _b = new THREE.Vector3();
  ud.setLoader = (lift, bucket) => {
    if (!parts.arms) return;
    if (lift != null) st.lift = clamp(lift, 0, 1); if (bucket != null) st.bucket = clamp(bucket, 0, 1);
    const a = lerp(-0.06, 1.02, st.lift), ang = lerp(-0.7, 1.15, st.bucket);
    parts.arms.rotation.x = -a;
    parts.bucket.rotation.x = a + (ang - lerp(-0.7, 1.15, 0.38));
    parts.arms.updateMatrix(); parts.bucket.updateMatrix();
    const AM = parts.arms.matrix, BM = _m.multiplyMatrices(parts.arms.matrix, parts.bucket.matrix);
    [1, -1].forEach((s, i) => {
      _a.set(s * (px - 0.1), 0.95, pz + 0.18); _b.set(s * (px - 0.1), TR.lift[0], TR.lift[1]).applyMatrix4(AM); rig.cyl(LC[i][0], LC[i][1], _a, _b);
      _a.set(s * (px - 0.1), -0.15, 1.75).applyMatrix4(AM); _b.set(s * (px - 0.1), 0.38, -0.02).applyMatrix4(BM); rig.cyl(TC[i][0], TC[i][1], _a, _b);
    });
    rig.commit();
  };
  ud.getLoader = (out = {}) => { out.lift = st.lift; out.bucket = st.bucket; return out; };
  ud.bucketTipWorld = (out = new THREE.Vector3()) => { if (!parts.bucket) return out.set(0, 0, 3); parts.bucket.updateWorldMatrix(true, false); return parts.bucket.localToWorld(out.set(0, TR.edge[1], TR.edge[0])); };
  ud.anchors = { seat: V3(0, 1.55, -0.95), step: V3(0.75, 0.9, -0.2), steering: V3(0, 1.9, -0.14), hitch: V3(0, 0.5, -1.8), pto: V3(0, 0.72, -1.4), hood: V3(0, 1.66, 1.2) };
  ud.stands = { mount: V3(1.35, 0, -0.15), rear: V3(0, 0, -2.8), front: V3(0, 0, 4.4) };
  ud.setLoader(o.lift ?? 0.08, o.bucket ?? 0.38);
  return finishVehicle(grp, 'tractor', [2.14, 2.72, o.loader === false ? 4.0 : 5.3], { shadowW: 2.2, shadowL: 4.6, shadowAt: [0, 0.6], shadowOpacity: 0.48 });
}
const _m = new THREE.Matrix4();

// ---------------------------------------------------------------------------------------------------------
// Stock trailer (bumper pull, aluminum, about 6 m box)
// ---------------------------------------------------------------------------------------------------------
/**
 * stockTrailer(o) -> THREE.Group, about 2.15 x 2.35 x 7.6 m (box 6.0 m + tongue). Front (+Z) is the coupler.
 * o: { gate 0..1, seed }. userData: setGate(t) (rear swing gate, hinged on the +X side), anchors { coupler, gate, divider, floor }, stands { gate, side }, parts { gate }
 */
export function stockTrailer(o = {}) {
  const grp = new THREE.Group(), b = new Builder(ranchAtlas(), { dust: { ...FARM_DUST, k: 0.55 } });
  const W = 0.98, Y0 = 0.45, Y1 = 2.25, Z0 = 2.6, Z1 = -3.4, L = Z0 - Z1, ZC = (Z0 + Z1) / 2, AL = { c: 0xd8dbdc, r: 'metal' };
  // sides: slotted aluminum panels inside and out
  for (const s of [1, -1]) {
    b.box(s * W, (Y0 + Y1) / 2, ZC, 0.03, Y1 - Y0, L, { ...AL, bv: 0.01 });
    b.tile(s > 0 ? '+x' : '-x', s * (W + 0.016), (Y0 + Y1) / 2 + 0.05, ZC, L - 0.1, Y1 - Y0 - 0.12, 0.62, Y1 - Y0 - 0.12, { r: 'slats', c: 0xffffff });
    b.tile(s > 0 ? '-x' : '+x', s * (W - 0.016), (Y0 + Y1) / 2 + 0.05, ZC, L - 0.1, Y1 - Y0 - 0.12, 0.62, Y1 - Y0 - 0.12, { r: 'slats', c: 0xc8c8c8, dust: 0.3 });
    b.box(s * (W + 0.02), Y1 - 0.03, ZC, 0.06, 0.08, L + 0.04, AL);
    b.box(s * (W + 0.02), Y0 + 0.04, ZC, 0.06, 0.12, L + 0.04, AL);
    for (const z of [Z0 - 1.0, Z0 - 2.0, Z0 - 3.0, Z0 - 4.0, Z0 - 5.0]) b.box(s * (W + 0.025), (Y0 + Y1) / 2, z, 0.04, Y1 - Y0, 0.06, AL);
    b.decal(s > 0 ? '+x' : '-x', s * (W + 0.05), Y1 - 0.1, Z0 - 0.15, 0.08, 0.06, { r: 'lensAmber' });
    b.decal(s > 0 ? '+x' : '-x', s * (W + 0.05), Y1 - 0.1, Z1 + 0.15, 0.08, 0.06, { r: 'lensRed' });
  }
  // front wall with a rounded nose, roof
  {
    const ring = y => { const r = []; for (let k = 0; k <= 8; k++) { const a = Math.PI * k / 8; r.push([Math.cos(a) * W, y, Z0 + Math.sin(a) * 0.35]); } return r; };
    b.loft([ring(Y0), ring(Y1)], { ...AL, out: [0, 0, 1] });
    b.loft([ring(Y0).map(p => [p[0] * 0.98, p[1], p[2] - 0.02]), ring(Y1).map(p => [p[0] * 0.98, p[1], p[2] - 0.02])], { c: 0xb8bbbc, r: 'metal', out: [0, 0, -1] });
    const top = ring(Y1); for (let k = 0; k < top.length - 1; k++) { b.quad([top[k][0], Y1, Z0], [top[k + 1][0], Y1, Z0], top[k + 1], top[k], AL); const q = y => [[top[k][0], y, Z0], [top[k + 1][0], y, Z0], [top[k + 1][0], y, top[k + 1][2]], [top[k][0], y, top[k][2]]]; const f = q(Y0 + 0.04); b.quad(f[0], f[1], f[2], f[3], { c: 0x2b2c2d, r: 'mat' }); }
  }
  b.box(0, Y1 + 0.015, ZC, 2 * W + 0.04, 0.03, L, { ...AL, bv: 0.01 });
  // floor, rubber mats, center divider gate
  b.box(0, Y0, ZC, 2 * W, 0.08, L, { c: 0x2b2c2d, r: 'semi' });
  b.tile('+y', 0, Y0 + 0.041, ZC, 2 * W - 0.06, L - 0.06, 2 * W - 0.06, 1.2, { r: 'mat' });
  for (let k = 0; k < 6; k++) b.box(0, (Y0 + Y1) / 2 - 0.1 + (k - 2.5) * 0.25, ZC + 0.3, 2 * W - 0.08, 0.04, 0.04, AL);   // divider bars
  for (const s of [1, -1]) b.box(s * (W - 0.05), (Y0 + Y1) / 2, ZC + 0.3, 0.06, Y1 - Y0 - 0.1, 0.06, AL);
  // rear frame around the gate
  b.box(0, Y1 - 0.08, Z1 + 0.03, 2 * W + 0.04, 0.16, 0.08, AL);
  for (const s of [1, -1]) b.box(s * (W - 0.02), (Y0 + Y1) / 2, Z1 + 0.03, 0.1, Y1 - Y0, 0.08, AL);
  b.box(0, Y0 - 0.06, Z1 - 0.05, 2 * W, 0.1, 0.14, { c: 0x2b2c2d, r: 'semi' });
  for (const s of [1, -1]) { b.decal('-z', s * 0.85, Y0 - 0.06, Z1 - 0.121, 0.14, 0.08, { r: 'lensRed' }); }
  // chassis: tandem torsion axles, fenders, tongue, coupler, jack
  for (const s of [1, -1]) b.box(s * 0.62, Y0 - 0.14, ZC, 0.08, 0.16, L, { c: 0x1b1c1d, r: 'semi' });
  for (const z of [-0.35, -1.15]) { b.box(0, 0.36, z, 2 * W + 0.1, 0.1, 0.1, { c: 0x1b1c1d, r: 'semi' }); for (const s of [1, -1]) b.wheel(s * (W + 0.12), 0.36, z, 0.36, 0.22, s, { rim: 'rimSteel', rimC: 0xe8e8e4, rr: 0.6, seg: 16 }); }
  for (const s of [1, -1]) {
    const pts = []; for (let k = 0; k <= 12; k++) { const a = Math.PI * k / 12; pts.push([-0.75 - Math.cos(a) * 0.9, 0.36 + Math.sin(a) * 0.44]); }
    pts[0][1] = pts[12][1] = 0.5;
    b.extrude([...pts, ...pts.map(([z, y]) => [z, y - 0.02]).reverse()], s * (W + 0.0), s * (W + 0.26), { ...AL, bv: 0.003, crease: 50 });
  }
  const TZ = Z0 + 0.25, CZ = Z0 + 1.65, CY = 0.55;
  for (const s of [1, -1]) b.rod([s * 0.62, Y0 - 0.12, TZ], [0, CY, CZ - 0.15], 0.05, { c: 0x1b1c1d, r: 'semi', seg: 6 });
  b.box(0, CY, CZ, 0.14, 0.1, 0.32, { c: 0x1b1c1d, r: 'semi', bv: 0.02 });
  b.lathe([[0.001, -0.03], [0.07, -0.02], [0.075, 0.04], [0.04, 0.09], [0.001, 0.1]], { at: [0, CY + 0.02, CZ + 0.12], c: 0x2a2b2c, r: 'metal', seg: 10 });
  b.cyl(0.18, 0.4, CZ - 0.7, 0.04, 0.8, { c: 0x2a2b2c, r: 'semi', seg: 8 });   // tongue jack
  b.cyl(0.18, 0.05, CZ - 0.7, 0.08, 0.04, { c: 0x2a2b2c, r: 'semi', seg: 10 });
  b.tube([[-0.25, CY - 0.05, CZ - 0.1], [-0.3, 0.2, CZ + 0.1], [-0.15, CY - 0.02, CZ + 0.15]], 0.008, { c: 0x5a5a5a, r: 'metal', seg: 4 });   // safety chain
  b.attach(grp, 'main');
  // rear swing gate (hinged on +X), with a smaller slider door section
  b.part('gate');
  const GW = 2 * W - 0.1;
  b.box(-GW / 2, (Y0 + Y1) / 2 + 0.02, -0.02, GW, Y1 - Y0 - 0.2, 0.04, { ...AL, bv: 0.01 });
  b.tile('-z', -GW / 2, (Y0 + Y1) / 2 + 0.05, -0.045, GW - 0.06, Y1 - Y0 - 0.3, GW - 0.06, Y1 - Y0 - 0.3, { r: 'slats', c: 0xffffff });
  b.tile('+z', -GW / 2, (Y0 + Y1) / 2 + 0.05, 0.005, GW - 0.06, Y1 - Y0 - 0.3, GW - 0.06, Y1 - Y0 - 0.3, { r: 'slats', c: 0xc8c8c8 });
  b.box(-GW / 2, (Y0 + Y1) / 2 + 0.02, -0.06, 0.05, Y1 - Y0 - 0.25, 0.04, AL);
  b.rod([-GW + 0.1, 1.15, -0.08], [-GW + 0.4, 1.15, -0.08], 0.02, { c: 0x2a2b2c, r: 'metal', seg: 6 });   // latch
  const parts = {};
  parts.gate = b.attach(grp, 'gate', [W - 0.05, 0, Z1 - 0.01]);
  const ud = grp.userData; ud.parts = parts;
  ud.setGate = t => { parts.gate.rotation.y = -clamp(t, 0, 1) * 1.9; };
  ud.setGate(o.gate ?? 0);
  ud.anchors = { coupler: V3(0, CY + 0.06, CZ + 0.12), gate: V3(0, 1.3, Z1 - 0.06), divider: V3(0, 1.3, ZC + 0.3), floor: V3(0, Y0 + 0.05, ZC), latch: V3(-GW + 0.2 + W - 0.05, 1.15, Z1 - 0.1) };
  ud.stands = { gate: V3(0.4, 0, Z1 - 1.6), side: V3(W + 1.0, 0, ZC), coupler: V3(0.9, 0, CZ) };
  return finishVehicle(grp, 'stockTrailer', [2.48, 2.28, 7.75], { shadowW: 2.3, shadowL: 6.4, shadowAt: [0, -0.4], shadowOpacity: 0.45 });
}

// ---------------------------------------------------------------------------------------------------------
// ATV (utility quad)
// ---------------------------------------------------------------------------------------------------------
/**
 * atv(o) -> utility ATV about 1.2 x 1.2 x 2.1 m with front and rear racks. o: { color, seed, load: 'bucket' | null }
 * userData: anchors { seat, handlebar, rackRear, rackFront }, stands { mount }
 */
export function atv(o = {}) {
  const grp = new THREE.Group(), b = new Builder(ranchAtlas(), { dust: { ...FARM_DUST, h: 0.7, k: 0.5 } });
  const COL = o.color ?? 0x4f5d34, DK = 0x1d1e1f, P = { c: COL, r: 'paint' }, TUBE = { c: 0x222324, r: 'semi', seg: 6 };
  const FZ = 0.62, RZ = -0.62, WR = 0.3, TX = 0.46;
  for (const s of [1, -1]) for (const z of [FZ, RZ]) { b.wheel(s * TX, WR, z, WR, 0.24, s, { rim: 'rimSteel', rimC: 0x2b2c2d, rr: 0.55, tread: 'lug', seg: 16, dish: 0.05, tc: 0x151515 }); b.cyl(s * (TX - 0.09), WR, z, WR * 0.6, 0.02, { axis: 'x', c: 0x151515, r: 'matte', seg: 12 }); }
  b.box(0, 0.42, 0, 0.3, 0.18, 2.1, { c: DK, r: 'semi', bv: 0.03 });   // frame/engine
  for (const s of [1, -1]) b.slab(s * 0.42, 0.5, 0.0, 0.34, 0.03, 0.5, { c: 0x1a1a1a, r: 'diamond' });   // footrests
  b.box(0, 0.58, -0.05, 0.42, 0.32, 0.6, { c: 0x2a2b2c, r: 'semi', bv: 0.05 });
  // plastic fenders (lofted, front and rear)
  const fender = (zc, len, y) => {
    const ring = z => { const r = []; for (let k = 0; k <= 12; k++) { const a = Math.PI * k / 12; r.push([Math.cos(a) * 0.62, y - 0.12 + 0.2 * Math.pow(Math.sin(a), 0.35), z]); } return r; };
    const R = [ring(zc + len / 2).map(p => [p[0] * 0.9, p[1] - 0.1, p[2]]), ring(zc + len / 2 - 0.12), ring(zc - len / 2 + 0.12), ring(zc - len / 2).map(p => [p[0] * 0.95, p[1] - 0.12, p[2]])];
    b.loft(R, { c: COL, r: 'semi', out: [0, 1, 0] }); b.loft(R, { c: 0x1a1a1a, r: 'semi', out: [0, -1, 0] });
  };
  fender(0.66, 0.85, 0.7); fender(-0.62, 0.8, 0.74);
  // tank/body hump, seat, handlebar
  b.loft([[[0.18, 0.72, 0.35], [-0.18, 0.72, 0.35]], [[0.22, 0.92, 0.25], [-0.22, 0.92, 0.25]], [[0.22, 0.92, -0.05], [-0.22, 0.92, -0.05]]], { c: COL, r: 'semi', out: [0, 1, 0] });
  for (const s of [1, -1]) b.quad([s * 0.22, 0.6, 0.3], [s * 0.22, 0.6, -0.1], [s * 0.22, 0.92, -0.05], [s * 0.22, 0.92, 0.25], { c: 0x262728, r: 'semi', flip: s < 0 });
  b.slab(0, 0.86, -0.45, 0.34, 0.12, 0.7, { c: 0x161616, r: 'seatVinyl', bv: 0.05 });
  b.rod([0, 0.95, 0.38], [0, 1.08, 0.3], 0.03, TUBE);
  b.tube([[-0.38, 1.1, 0.28], [-0.2, 1.08, 0.32], [0.2, 1.08, 0.32], [0.38, 1.1, 0.28]], 0.016, TUBE);
  for (const s of [1, -1]) b.cyl(s * 0.36, 1.1, 0.285, 0.025, 0.12, { axis: 'x', c: 0x111111, r: 'semi', seg: 8 });
  b.box(0, 1.1, 0.36, 0.18, 0.08, 0.06, { c: DK, r: 'semi' });
  b.decal('+z', 0, 0.78, 1.04, 0.3, 0.1, { r: 'headlamp' });
  b.box(0, 0.72, 1.0, 0.36, 0.12, 0.08, { c: DK, r: 'semi', bv: 0.02 });
  // racks
  for (const [zc, len, y] of [[0.78, 0.48, 0.86], [-0.78, 0.56, 0.9]]) {
    const pts = [[0.42, y, zc + len / 2], [-0.42, y, zc + len / 2], [-0.42, y, zc - len / 2], [0.42, y, zc - len / 2]];
    b.tube(pts, 0.014, { ...TUBE, close: true });
    for (let k = 1; k < 5; k++) { const x = -0.42 + k * 0.168; b.rod([x, y, zc + len / 2], [x, y, zc - len / 2], 0.009, { ...TUBE, caps: false }); }
  }
  b.box(0, 0.4, 1.12, 0.5, 0.08, 0.06, { c: DK, r: 'semi' });   // front bumper
  b.box(0, 0.42, -1.05, 0.12, 0.06, 0.12, { c: DK, r: 'semi' });   // hitch
  b.decal('-z', 0.25, 0.72, -1.03, 0.1, 0.06, { r: 'lensRed' }); b.decal('-z', -0.25, 0.72, -1.03, 0.1, 0.06, { r: 'lensRed' });
  if (o.load === 'bucket') { b.lathe([[0.001, 0], [0.14, 0], [0.16, 0.34], [0.15, 0.34], [0.13, 0.02], [0.001, 0.02]], { at: [0.15, 0.92, -0.78], c: 0xc95c1e, r: 'semi', seg: 12 }); }
  b.attach(grp, 'main');
  finishVehicle(grp, 'atv', [1.24, 1.15, 2.2], { shadowOpacity: 0.42 });
  grp.userData.anchors = { seat: V3(0, 0.98, -0.45), handlebar: V3(0, 1.1, 0.3), rackRear: V3(0, 0.9, -0.78), rackFront: V3(0, 0.86, 0.78) };
  grp.userData.stands = { mount: V3(0.85, 0, -0.35) };
  return grp;
}

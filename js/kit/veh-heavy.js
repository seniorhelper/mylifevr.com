// Heavy machines: excavator, concrete mixer truck. Shared helpers: box-section beams and a hydraulic
// rig (all cylinders and links of a machine in ONE dynamic mesh whose vertices are re-posed on demand).
import { THREE, Builder, atlas, skin, finishVehicle, V3, rawLathe, rawBox, rawLoft, rawExtrude, draw, mix, shade } from './veh-core.js';
import { clamp, lerp, rng } from './util.js';

const HALF_PI = Math.PI / 2;
export const MACHINE_YELLOW = 0xcc9a22;
const DIRT = { c: 0x7a6a52, h: 1.1, k: 0.5 };
const IRON = 0x2a2a29, STEELC = 0x9a9ea1, CHROME = { c: 0xdfe2e4, r: 'chrome' };

export function heavyRegions(a) {
  a.add('vent', 64, 64, (c, w, h) => {
    c.fillStyle = '#121212'; c.fillRect(0, 0, w, h);
    for (let y = 4; y < h - 2; y += 6) { const g = c.createLinearGradient(0, y, 0, y + 4); g.addColorStop(0, '#f0f0f0'); g.addColorStop(1, '#6a6a6a'); c.fillStyle = g; c.fillRect(4, y, w - 8, 3); }
  }, { spec: 0.2 });
  a.add('reflect', 64, 16, (c, w, h) => {   // red/white rear reflective tape, wide calm blocks
    c.fillStyle = '#e8e6e0'; c.fillRect(0, 0, w, h); c.fillStyle = '#b3262a'; c.fillRect(0, 0, w / 2, h);
  }, { spec: 0.7 });
  a.add('drumBand', 128, 32, (c, w, h) => {
    c.fillStyle = '#e9e7e1'; c.fillRect(0, 0, w, h);
  }, { spec: 0.8, env: 0.25 });
  a.add('gauge', 64, 64, (c, w, h) => {
    c.fillStyle = '#1a1b1c'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e9e8e2'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.42, 0, 7); c.fill();
    c.strokeStyle = '#222'; c.lineWidth = 2; for (let i = 0; i <= 8; i++) { const a2 = Math.PI * (0.8 + 1.4 * i / 8); c.beginPath(); c.moveTo(w / 2 + Math.cos(a2) * w * 0.3, h / 2 + Math.sin(a2) * w * 0.3); c.lineTo(w / 2 + Math.cos(a2) * w * 0.38, h / 2 + Math.sin(a2) * w * 0.38); c.stroke(); }
    c.strokeStyle = '#b3262a'; c.lineWidth = 3; c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(w * 0.72, h * 0.3); c.stroke();
  }, { spec: 0.9 });
}
export const heavyAtlas = () => atlas('heavy', heavyRegions);

// ---------------------------------------------------------------------------------------------------------
// Box-section beam: pts [[y, z, w, h], ...] in the plane x = o.x; crisp chamfered edges.
// ---------------------------------------------------------------------------------------------------------
export function beam(b, pts, o = {}) {
  const x0 = o.x ?? 0, ch = o.ch ?? 0.035, rings = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)];
    let ty = c[0] - a[0], tz = c[1] - a[1]; const l = Math.hypot(ty, tz) || 1; ty /= l; tz /= l;
    const ny = tz, nz = -ty, [py, pz, w, h] = pts[i], hw = w / 2, hh = h / 2, cc = Math.min(ch, hw * 0.4, hh * 0.4);
    const oct = [[hw, hh - cc], [hw, -hh + cc], [hw - cc, -hh], [-hw + cc, -hh], [-hw, -hh + cc], [-hw, hh - cc], [-hw + cc, hh], [hw - cc, hh]];
    const ring = [];
    for (const [px, pn] of oct) { const q = [x0 + px, py + ny * pn, pz + nz * pn]; ring.push(q, q); }
    ring.push(ring.shift());   // pair duplicates across each corner -> flat faces, crisp edges
    rings.push(ring);
  }
  return b.put(rawLoft(rings, { close: true, capA: o.caps ?? true, capB: o.caps ?? true }), o);
}

// ---------------------------------------------------------------------------------------------------------
// Hydraulic rig: canonical pieces along +Y (length L from the origin), posed between two points each update.
// ---------------------------------------------------------------------------------------------------------
const _hq = new THREE.Quaternion(), _hd = new THREE.Vector3(), _hy = new THREE.Vector3(0, 1, 0), _hp = new THREE.Vector3(), _hn = new THREE.Vector3();
export class HydRig {
  constructor(b, part = 'hyd') { this.b = b; this.part = part; this.pieces = []; b.part(part); }
  _add(R, o) { const P = this.b.parts[this.part], v0 = P.n; this.b.put(R, { ...o, part: this.part }); const pc = { v0, n: P.n - v0 }; this.pieces.push(pc); return this.pieces.length - 1; }
  /** Barrel: radius r, length L, base eye at the origin. */
  barrel(r, L, o = {}) {
    return this._add(rawLathe([[0.001, -r * 0.2], [r * 0.75, -r * 0.2], [r * 0.95, 0.02], [r, 0.08], [r, L - 0.07], [r * 1.14, L - 0.06], [r * 1.14, L], [r * 0.55, L], [0.001, L]], { seg: o.seg || 8 }), { c: o.c ?? MACHINE_YELLOW, r: 'paint', dust: 0.6 });
  }
  /** Chrome rod: radius r, length L, rod-end eye at the origin (the piece points from the rod end into the barrel). */
  rod(r, L, o = {}) {
    return this._add(rawLathe([[0.001, -r * 0.6], [r * 1.5, -r * 0.6], [r * 1.6, 0], [r * 1.5, r * 1.2], [r, r * 1.6], [r, L], [0.001, L]], { seg: o.seg || 8 }), { ...CHROME, dust: 0.25 });
  }
  /** Flat link bar (two plates) of length L, plate gap g. */
  link(L, o = {}) {
    const t = o.t ?? 0.04, w = o.w ?? 0.11, g = o.g ?? 0.3;
    const R = { p: [], n: [], t: [], i: [] };
    for (const s of [1, -1]) {
      const B = rawBox(t, L + w * 0.6, w, 0.012), base = R.p.length / 3;
      for (let k = 0; k < B.p.length; k += 3) R.p.push(B.p[k] + s * g / 2, B.p[k + 1] + L / 2, B.p[k + 2]);
      R.n.push(...B.n); R.t.push(...B.t); for (const i of B.i) R.i.push(i + base);
    }
    return this._add(R, { c: o.c ?? MACHINE_YELLOW, r: 'paint', dust: 0.6 });
  }
  finish(parent) {
    const mesh = this.b.mesh(this.part); this.mesh = mesh; mesh.userData.dynamic = true; mesh.name = this.part;
    const g = mesh.geometry; this.pos = g.attributes.position; this.nor = g.attributes.normal;
    this.p0 = Float32Array.from(this.pos.array); this.n0 = Float32Array.from(this.nor.array);
    mesh.frustumCulled = false; parent.add(mesh); return mesh;
  }
  /** Place piece i at point a (x,y,z), its +Y axis toward point b. */
  pose(i, ax, ay, az, bx, by, bz) {
    const pc = this.pieces[i]; _hd.set(bx - ax, by - ay, bz - az); if (_hd.lengthSq() < 1e-10) _hd.set(0, 1, 0); _hd.normalize();
    _hq.setFromUnitVectors(_hy, _hd);
    const P = this.pos.array, N = this.nor.array, p0 = this.p0, n0 = this.n0;
    for (let k = pc.v0 * 3, e = (pc.v0 + pc.n) * 3; k < e; k += 3) {
      _hp.set(p0[k], p0[k + 1], p0[k + 2]).applyQuaternion(_hq); P[k] = _hp.x + ax; P[k + 1] = _hp.y + ay; P[k + 2] = _hp.z + az;
      _hn.set(n0[k], n0[k + 1], n0[k + 2]).applyQuaternion(_hq); N[k] = _hn.x; N[k + 1] = _hn.y; N[k + 2] = _hn.z;
    }
  }
  /** Cylinder pair (barrel index ib, rod index ir) between base point A and rod-end point B. */
  cyl(ib, ir, A, B) { this.pose(ib, A.x, A.y, A.z, B.x, B.y, B.z); this.pose(ir, B.x, B.y, B.z, A.x, A.y, A.z); }
  commit() { this.pos.needsUpdate = true; this.nor.needsUpdate = true; }
}

// 2D (y,z) helpers for planar linkages
const rotYZ = (y, z, a) => [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
function circleX(ay, az, ra, by, bz, rb, sy, sz) {   // intersection of two circles, choosing the one on the side of (sy,sz)
  const dy = by - ay, dz = bz - az, d = Math.max(1e-6, Math.hypot(dy, dz)), dd = clamp(d, Math.abs(ra - rb) + 1e-4, ra + rb - 1e-4);
  const a = (ra * ra - rb * rb + dd * dd) / (2 * dd), h = Math.sqrt(Math.max(0, ra * ra - a * a));
  const my = ay + a * dy / d, mz = az + a * dz / d, py = -dz / d, pz = dy / d;
  const c1 = [my + h * py, mz + h * pz], c2 = [my - h * py, mz - h * pz];
  return ((c1[0] - ay) * sy + (c1[1] - az) * sz) >= ((c2[0] - ay) * sy + (c2[1] - az) * sz) ? c1 : c2;
}

// ---------------------------------------------------------------------------------------------------------
// Track loop (crawler): stadium path with real shoes. Returns nothing; adds to b's current part.
// ---------------------------------------------------------------------------------------------------------
function crawler(b, xc, o) {
  const L = o.len, R = o.r, yc = o.y0 + R, W = o.shoeW, pitch = o.pitch ?? 0.2, half = L / 2;
  const per = 2 * L + 2 * Math.PI * R, n = Math.round(per / pitch), step = per / n;
  const at = s => {   // point + tangent on the stadium (bottom run first, going +z)
    s = ((s % per) + per) % per;
    if (s < L) return [o.y0, -half + s, 0, 1];
    s -= L; if (s < Math.PI * R) { const a = -HALF_PI + s / R; return [yc + Math.sin(a) * R, half + Math.cos(a) * R, Math.cos(a), -Math.sin(a)]; }
    s -= Math.PI * R; if (s < L) return [yc + R, half - s, 0, -1];
    s -= L; const a = HALF_PI + s / R; return [yc + Math.sin(a) * R, -half + Math.cos(a) * R, Math.cos(a), -Math.sin(a)];
  };
  // shoe profile in (along, out): plate + a grouser bar; extruded across x
  const sl = step * 0.96, t = 0.028, gh = 0.034;
  const prof = [[-sl / 2, 0], [sl / 2, 0], [sl / 2, -t], [sl * 0.1, -t], [0, -t - gh], [-sl * 0.1, -t], [-sl / 2, -t]];
  const shoe = rawExtrude(prof, -W / 2, W / 2, { crease: 30 });
  for (let i = 0; i < n; i++) {
    const [y, z, ty, tz] = at(i * step + step / 2);
    // local frame: along = tangent (ty,tz), out = normal pointing away from the loop
    b.put(shoe, { c: o.c, r: 'semi', m: shoeMatrix(xc, y, z, ty, tz) });
  }
  // inner link band (dark) so the loop reads solid between the shoes at the ends
  const ss = [0, L]; for (let k = 1; k < 10; k++) ss.push(L + Math.PI * R * k / 10); ss.push(L + Math.PI * R, 2 * L + Math.PI * R); for (let k = 1; k < 10; k++) ss.push(2 * L + Math.PI * R + Math.PI * R * k / 10);
  const rings = [];
  for (const s0 of ss) { const [y, z, ty, tz] = at(s0); const ny = tz, nz = -ty, hw = W * 0.32; rings.push([[xc - hw, y, z], [xc + hw, y, z], [xc + hw, y + ny * 0.06, z + nz * 0.06], [xc - hw, y + ny * 0.06, z + nz * 0.06]]); }
  rings.push(rings[0]);
  b.put(rawLoft(rings, { close: true }), { c: 0x1d1d1c, r: 'semi', dust: 1.2 });
}
const _sm = new THREE.Matrix4(), _sx = new THREE.Vector3(), _sy = new THREE.Vector3(), _sz = new THREE.Vector3();
function shoeMatrix(x, y, z, ty, tz) {
  // profile (a, b, depth) -> along tangent * a + inward normal * (-b) ... extrude canonical: profile XY, depth Z.
  // local X (profile a) = tangent; local Y (profile b) = inward normal (b<0 is outward); local Z (depth) = world X
  _sx.set(0, ty, tz); _sy.set(0, tz, -ty); _sz.set(1, 0, 0);   // tangent, inward normal, across (left-handed: put() flips)
  _sm.makeBasis(_sx, _sy, _sz).setPosition(x, y, z);
  return _sm;
}

// ---------------------------------------------------------------------------------------------------------
// Excavator (about 20 t class): crawler, swinging house, boom / stick / bucket on correct pivots with
// hydraulic cylinders and the bucket linkage that follow.
// ---------------------------------------------------------------------------------------------------------
const EX = {
  houseY: 1.0,
  foot: [-0.22, 0.92, 0.98],                                  // boom foot pin (house local x, y, z)
  boomTip: [1.55, 5.5],                                        // stick pin (boom local y, z)
  stickTip: [-2.75, 0.92],                                     // bucket pin (stick local y, z)
  boomRad: [0.3, -0.82], stickRad: [-1.12, 0.62], bucketRad: [-0.95, 1.72],
};

/**
 * Hydraulic excavator (~20 t class), about 2.99 x 3.0 x 9.6 m in the default pose.
 * o: { color (hex, default machine yellow), seed, cabView (transparent glass + interior), dust 0..1 }
 * userData: setSwing(rad), setArm(boom, stick, bucket) (each 0..1, clamped), getArm(), bucketTipWorld(out), anchorWorld(name, out)
 */
export function excavator(o = {}) {
  const seed = o.seed ?? 1, rnd = rng(seed), body = o.color ?? MACHINE_YELLOW, A = heavyAtlas();
  const dk = (o.dust ?? 1) * (0.85 + rnd() * 0.3);
  const b = new Builder(A, { dust: { c: DIRT.c, h: 1.0, k: 0.55 * dk } });
  const grp = new THREE.Group();
  const P = { c: body, r: 'paint' }, DARK = { c: 0x232425, r: 'semi' }, UND = { c: IRON, r: 'semi' };
  // ================= undercarriage =================
  const TG = 1.195, SW = 0.6, TL = 3.72, TR = 0.44;
  for (const s of [1, -1]) {
    const xc = s * TG;
    crawler(b, xc, { len: TL, r: TR, y0: 0.064, shoeW: SW, c: 0x262625 });
    // track frame
    b.box(xc - s * 0.02, 0.5, 0, 0.36, 0.42, 3.35, { ...UND, bv: 0.05 });
    b.extrude([[1.75, 0.3], [1.75, 0.72], [-1.75, 0.72], [-1.75, 0.3], [-1.2, 0.2], [1.2, 0.2]], xc - s * 0.22, xc + s * 0.2, { ...UND, bv: 0.02 });
    // bottom rollers, carrier rollers, idler, sprocket
    for (let k = 0; k < 7; k++) { const z = -1.4 + k * 2.8 / 6; b.cyl(xc, 0.19, z, 0.11, 0.36, { axis: 'x', ...UND, seg: 8 }); }
    for (const z of [-0.75, 0.75]) b.cyl(xc, 0.9, z, 0.085, 0.26, { axis: 'x', ...UND, seg: 10 });
    b.lathe([[0.001, -0.17], [0.25, -0.17], [0.36, -0.12], [0.37, -0.04], [0.3, -0.03], [0.3, 0.03], [0.37, 0.04], [0.36, 0.12], [0.25, 0.17], [0.001, 0.17]], { axis: 'x', seg: 14, at: [xc, 0.064 + TR, TL / 2], ...UND });
    // sprocket: hub + toothed rings
    b.lathe([[0.001, -0.2], [0.22, -0.2], [0.24, -0.08], [0.3, -0.06], [0.3, 0.06], [0.24, 0.08], [0.22, 0.2], [0.001, 0.2]], { axis: 'x', seg: 16, at: [xc, 0.064 + TR, -TL / 2], ...UND });
    for (let k = 0; k < 19; k++) { const a2 = k / 19 * Math.PI * 2; b.box(xc, 0.064 + TR + Math.sin(a2) * 0.335, -TL / 2 + Math.cos(a2) * 0.335, 0.1, 0.07, 0.09, { ...UND, rot: [-a2, 0, 0] }); }
    b.cyl(xc - s * 0.33, 0.064 + TR, -TL / 2 + 0.05, 0.26, 0.28, { axis: 'x', c: 0x1e1e1e, r: 'semi', seg: 14 });   // final drive
    for (let k = 0; k < 6; k++) { const a2 = k / 6 * Math.PI * 2; b.cyl(xc + s * 0.2, 0.064 + TR + Math.sin(a2) * 0.16, -TL / 2 + Math.cos(a2) * 0.16, 0.024, 0.04, { axis: 'x', c: 0x555452, r: 'metal', seg: 5 }); }
  }
  // center carbody and swing bearing
  b.box(0, 0.68, 0, 1.75, 0.36, 1.3, { ...UND, bv: 0.06 });
  b.box(0, 0.6, 0, 0.8, 0.28, 2.6, { ...UND, bv: 0.05 });
  b.cyl(0, 0.92, 0, 0.82, 0.16, { ...UND, seg: 24 });
  b.cyl(0, 0.99, 0, 0.78, 0.03, { c: 0x3a3a38, r: 'metal', seg: 24 });
  b.attach(grp);
  // ================= house (swings) =================
  b.setDust({ c: DIRT.c, h: 1.6, k: 0.18 * dk }); b.part('house', EX.houseY);
  const HW = 1.35;
  // main frame / deck plate
  b.slab(0, 0.0, -0.09, 2.7, 0.26, 3.62, { ...P, bv: 0.04 });
  b.slab(0, 0.0, 1.32, 1.1, 0.5, 0.42, { ...DARK, bv: 0.04 });             // boom foot base / cylinder lugs
  b.box(0, 0.03, -0.09, 2.62, 0.06, 3.56, { c: 0x2a2a29, r: 'matte' });      // underside shadow lip
  // counterweight: plan-view arc, rounded
  const cw = []; for (let k = 0; k <= 16; k++) { const a2 = -0.53 + 1.06 * k / 16; cw.push([Math.sin(a2) * 2.68, -Math.cos(a2) * 2.68]); }
  b.extrude([[HW, -1.82], ...cw.reverse(), [-HW, -1.82]], 0.06, 1.12, { ...P, axis: 'y', bv: 0.09, crease: 30 });
  for (const s of [1, -1]) b.decal('-z', s * 0.9, 0.5, -Math.sqrt(2.68 * 2.68 - 0.81) - 0.004, 0.4, 0.08, { r: 'reflect', rot: [0, -s * 0.343, 0], dust: 0.4 });
  // engine hood + right side tank/toolbox
  b.extrude([[-1.82, 0.26], [0.1, 0.26], [0.1, 1.05], [0.04, 1.12], [-1.78, 1.12], [-1.82, 1.08]], -HW, HW, { ...P, bv: 0.05 });
  for (const s of [1, -1]) b.tile(s > 0 ? '+x' : '-x', s * (HW + 0.003), 0.74, -1.05, 0.9, 0.34, 0.3, 0.34, { r: 'vent', dust: 0.4 });
  b.tile('+y', -0.55, 1.123, -1.0, 1.1, 0.7, 0.36, 0.35, { r: 'vent', dust: 0.4 });
  for (const z of [-0.2, -1.0, -1.6]) b.decal('+y', 0, 1.122, z, 2.66, 0.012, { c: 0x2a2a29, r: 'matte' });   // panel seams
  b.slab(-0.98, 0.26, 0.82, 0.74, 0.62, 1.14, { ...P, bv: 0.04 });          // right front toolbox
  b.decal('-x', -HW - 0.002, 0.58, 0.82, 1.04, 0.012, { c: 0x2a2a29, r: 'matte' });
  b.slab(0.86, 0.26, 0.0, 0.92, 0.66, 0.2, { ...P, bv: 0.03 });             // fill between cab and hood
  // exhaust, air cleaner, handrails
  b.cyl(-0.72, 1.32, -0.55, 0.055, 0.42, { c: 0x2d2c2a, r: 'semi', seg: 10 }); b.cyl(-0.72, 1.54, -0.55, 0.062, 0.04, { c: 0x1a1a1a, r: 'semi', seg: 10 });
  b.cyl(-0.25, 1.2, -0.95, 0.12, 0.18, { c: 0x2d2d2d, r: 'semi', seg: 12 });
  for (const s of [1, -1]) { const x = s * (HW - 0.06); b.tube([[x, 1.12, 0.1], [x, 1.5, 0.0], [x, 1.5, -1.5], [x, 1.12, -1.62]], 0.017, { c: body, r: 'paint', seg: 6 }); }
  b.tube([[-HW + 0.05, 0.88, 1.3], [-HW + 0.05, 1.32, 1.2], [-HW + 0.05, 1.32, 0.4], [-HW + 0.05, 0.88, 0.3]], 0.017, { c: body, r: 'paint', seg: 6 });
  // step on the left (cab side)
  b.box(HW + 0.12, -0.12, 0.25, 0.26, 0.03, 0.4, { c: 0x6e6f6e, r: 'metal' }); b.box(HW + 0.12, -0.08, 0.25, 0.02, 0.1, 0.4, DARK);
  // ---------------- cab ----------------
  const CX0 = 0.34, CX1 = 1.31, CZ0 = 0.14, CZF = 1.72, CY0 = 0.26, CY1 = 2.0, FR = { c: 0x26272a, r: 'semi' };
  const glass = o.cabView ? { part: 'glass' } : { r: 'glass' };
  b.slab((CX0 + CX1) / 2, CY0, (CZ0 + CZF) / 2, CX1 - CX0, 0.06, CZF - CZ0, FR);                    // floor
  b.box((CX0 + CX1) / 2, CY1 + 0.03, (CZ0 + CZF) / 2 - 0.02, CX1 - CX0 + 0.06, 0.07, CZF - CZ0 + 0.06, { ...FR, bv: 0.03 });   // roof
  b.box((CX0 + CX1) / 2, CY1 + 0.075, (CZ0 + CZF) / 2 - 0.1, CX1 - CX0 - 0.1, 0.03, CZF - CZ0 - 0.3, { ...P, bv: 0.012 });
  const post = (x, z0, z1) => b.rod([x, CY0, z0], [x, CY1, z1], 0.035, { ...FR, seg: 4 });
  for (const x of [CX0 + 0.03, CX1 - 0.03]) { post(x, CZF - 0.03, CZF - 0.1); post(x, CZ0 + 0.03, CZ0 + 0.03); }
  post(CX1 - 0.03, 0.64, 0.64); post(CX0 + 0.03, 0.66, 0.66);
  // lower panels
  b.box((CX0 + CX1) / 2, 0.68, CZ0 + 0.02, CX1 - CX0, 0.84, 0.05, P);                          // rear lower (body color)
  b.box(CX0 + 0.02, 0.58, (CZ0 + CZF) / 2, 0.04, 0.64, CZF - CZ0 - 0.06, FR);                  // boom side lower
  b.box(CX1 - 0.02, 0.4, (0.66 + CZF) / 2, 0.04, 0.28, CZF - 0.66 - 0.06, FR);                 // door lower
  b.box(CX1 - 0.02, 0.48, (CZ0 + 0.64) / 2, 0.04, 0.44, 0.48, P);
  b.box((CX0 + CX1) / 2, 0.98, CZF - 0.05, CX1 - CX0, 0.05, 0.05, FR);                          // front glass divider
  // glass panes (outward-facing quads)
  const pane = (p0, p1, p2, p3) => b.quad(p0, p1, p2, p3, { ...glass, c: 0xffffff, dust: 0.3 });
  const zt = CZF - 0.1, gx1 = CX1 + 0.003, gx0 = CX0 - 0.003;
  pane([CX0 + 0.06, 0.34, CZF + 0.003], [CX1 - 0.06, 0.34, CZF + 0.003], [CX1 - 0.06, 0.95, CZF - 0.01], [CX0 + 0.06, 0.95, CZF - 0.01]);
  pane([CX0 + 0.06, 1.01, CZF - 0.012], [CX1 - 0.06, 1.01, CZF - 0.012], [CX1 - 0.06, CY1 - 0.04, zt - 0.003], [CX0 + 0.06, CY1 - 0.04, zt - 0.003]);
  pane([gx1, 0.56, CZF - 0.06], [gx1, 0.56, 0.69], [gx1, CY1 - 0.04, 0.69], [gx1, CY1 - 0.04, zt - 0.06]);      // door
  pane([gx1, 0.72, 0.6], [gx1, 0.72, CZ0 + 0.07], [gx1, CY1 - 0.04, CZ0 + 0.07], [gx1, CY1 - 0.04, 0.6]);
  pane([gx0, 0.92, CZ0 + 0.07], [gx0, 0.92, 0.62], [gx0, CY1 - 0.04, 0.62], [gx0, CY1 - 0.04, CZ0 + 0.07]);
  pane([gx0, 0.92, 0.7], [gx0, 0.92, CZF - 0.06], [gx0, CY1 - 0.04, zt - 0.06], [gx0, CY1 - 0.04, 0.7]);
  pane([CX1 - 0.06, 1.12, CZ0 - 0.003], [CX0 + 0.06, 1.12, CZ0 - 0.003], [CX0 + 0.06, CY1 - 0.05, CZ0 - 0.003], [CX1 - 0.06, CY1 - 0.05, CZ0 - 0.003]);
  // door handle, wiper, mirror, work lights on the cab roof
  b.box(CX1 + 0.02, 1.1, 0.78, 0.03, 0.05, 0.14, { c: 0x111111, r: 'semi', bv: 0.01 });
  b.rod([CX0 + 0.3, 1.04, CZF + 0.01], [CX0 + 0.62, 1.7, CZF - 0.06], 0.008, { c: 0x111111, r: 'semi', seg: 4 });
  b.rod([CX1, 1.9, 1.55], [CX1 + 0.22, 2.1, 1.6], 0.012, { c: 0x111111, r: 'semi', seg: 4 }); b.box(CX1 + 0.24, 1.98, 1.6, 0.03, 0.28, 0.18, { c: 0x161616, r: 'semi', bv: 0.02 });
  b.box(-HW + 0.12, 1.42, 1.3, 0.04, 0.24, 0.16, { c: 0x161616, r: 'semi', bv: 0.015 }); b.rod([-HW + 0.12, 1.3, 1.3], [-HW + 0.12, 0.6, 1.3], 0.012, { c: 0x111111, r: 'semi', seg: 4 });
  for (const x of [CX0 + 0.15, CX1 - 0.15]) { b.box(x, CY1 + 0.12, CZF - 0.05, 0.14, 0.09, 0.07, { c: 0x1b1b1b, r: 'semi', bv: 0.015 }); b.decal('+z', x, CY1 + 0.12, CZF - 0.014, 0.11, 0.065, { r: 'lensWhite' }); }
  // interior (seen through the glass in cabView)
  if (o.cabView) {
    const IN = { c: 0x2b2c2e, r: 'matte', dust: 0 };
    const sx = (CX0 + CX1) / 2;
    b.box(sx, 0.62, 0.72, 0.5, 0.12, 0.5, { ...IN, bv: 0.04 }); b.box(sx, 1.0, 0.45, 0.5, 0.7, 0.12, { ...IN, bv: 0.04, rot: [-0.15, 0, 0] });
    for (const s of [1, -1]) { b.box(sx + s * 0.32, 0.7, 0.82, 0.14, 0.18, 0.46, { ...IN, bv: 0.03 }); b.rod([sx + s * 0.32, 0.79, 1.0], [sx + s * 0.32, 0.93, 1.02], 0.016, { c: 0x111111, r: 'semi', seg: 6 }); }
    b.box(sx, 0.5, 1.5, 0.6, 0.3, 0.2, { ...IN, bv: 0.03 }); for (const d of [-0.08, 0.08]) b.rod([sx + d, 0.5, 1.42], [sx + d, 0.8, 1.34], 0.012, { c: 0x111111, r: 'semi', seg: 5 });
    b.box(CX1 - 0.14, 1.0, 1.55, 0.18, 0.2, 0.05, { c: 0x111214, r: 'semi', rot: [0, -0.5, 0] }); b.decal('+z', CX1 - 0.14, 1.0, 1.58, 0.14, 0.12, { r: 'gauge', rot: [0, -0.5, 0] });
  }
  // boom foot tower plates
  const fx = EX.foot[0], fy = EX.foot[1], fz = EX.foot[2];
  for (const s of [1, -1]) b.extrude([[0.55, 0.24], [1.5, 0.24], [1.5, 0.5], [fz + 0.18, fy + 0.04], [fz - 0.18, fy + 0.04]], fx + s * 0.29, fx + s * 0.36, { ...P, bv: 0.012 });
  b.cyl(fx, fy, fz, 0.07, 0.8, { axis: 'x', c: 0x6d6e6c, r: 'metal', seg: 10 });
  // boom cylinder base lugs
  const BC = [[fx + 0.41, 0.42, 1.48], [fx - 0.41, 0.42, 1.48]];
  for (const q of BC) b.cyl(q[0], q[1], q[2], 0.07, 0.22, { axis: 'x', c: 0x585957, r: 'metal', seg: 10 });
  // ================= boom =================
  b.setDust({ c: DIRT.c, h: 2.0, k: 0.12 * dk }); b.part('boom', 2.0);
  const BP = [[0, -0.1, 0.42, 0.44], [0.45, 0.55, 0.54, 0.62], [1.2, 1.45, 0.56, 0.8], [1.85, 2.42, 0.56, 0.86], [2.1, 2.95, 0.56, 0.82], [2.02, 3.5, 0.54, 0.74], [1.55, 5.38, 0.46, 0.5]];
  beam(b, BP, { ...P, ch: 0.04 });
  b.cyl(0, 0, 0, 0.22, 0.44, { axis: 'x', ...P, seg: 14 }); b.cyl(0, 0, 0, 0.075, 0.6, { axis: 'x', c: 0x6d6e6c, r: 'metal', seg: 10 });
  for (const s of [1, -1]) b.extrude([[5.1, 1.3], [5.68, 1.42], [5.72, 1.62], [5.4, 1.88], [5.0, 1.85]], s * 0.16, s * 0.23, { ...P, bv: 0.01 });   // tip fork plates
  b.cyl(EX.boomTip[1] * 0 + 0, EX.boomTip[0], EX.boomTip[1], 0.075, 0.56, { axis: 'x', c: 0x6d6e6c, r: 'metal', seg: 10 });
  const BEND = [1.32, 2.45];   // boom cylinder rod-end pin (boom local y, z)
  for (const s of [1, -1]) { b.cyl(s * 0.33, BEND[0], BEND[1], 0.09, 0.14, { axis: 'x', ...P, seg: 12 }); }
  b.cyl(0, BEND[0], BEND[1], 0.05, 0.84, { axis: 'x', c: 0x6d6e6c, r: 'metal', seg: 8 });
  const SC0 = [2.66, 2.52];   // stick cylinder base (boom local)
  for (const s of [1, -1]) b.extrude([[2.1, 2.2], [2.9, 2.32], [SC0[1] + 0.14, SC0[0] + 0.1], [SC0[1] - 0.16, SC0[0] + 0.08]], s * 0.12, s * 0.2, { ...P, bv: 0.01 });
  b.cyl(0, SC0[0], SC0[1], 0.06, 0.44, { axis: 'x', c: 0x6d6e6c, r: 'metal', seg: 8 });
  // hoses along the boom top and a work light
  for (const s of [1, -1]) b.tube([[s * 0.15, 0.4, 0.15], [s * 0.15, 1.65, 1.6], [s * 0.15, 2.4, 2.75], [s * 0.15, 2.4, 3.4], [s * 0.15, 1.85, 5.25]], 0.022, { c: 0x141414, r: 'semi', seg: 6 });
  b.box(0.3, 2.0, 3.2, 0.12, 0.1, 0.08, { c: 0x1b1b1b, r: 'semi', bv: 0.015 }); b.decal('+z', 0.3, 2.0, 3.243, 0.09, 0.07, { r: 'lensWhite' });
  // ================= stick =================
  b.setDust({ c: DIRT.c, h: 2.5, k: 0.2 * dk }); b.part('stick', 2.5);
  const ST = EX.stickTip, HEEL = [0.58, -0.3];
  beam(b, [[HEEL[0] + 0.05, HEEL[1] - 0.04, 0.38, 0.4], [0.15, -0.05, 0.4, 0.66], [-0.8, 0.27, 0.4, 0.6], [-2.0, 0.66, 0.38, 0.44], [ST[0] + 0.2, ST[1] - 0.06, 0.36, 0.3]], { ...P, ch: 0.035 });
  b.cyl(0, 0, 0, 0.17, 0.32, { axis: 'x', ...P, seg: 12 }); b.cyl(0, HEEL[0], HEEL[1], 0.13, 0.4, { axis: 'x', ...P, seg: 12 });
  b.cyl(0, ST[0], ST[1], 0.12, 0.38, { axis: 'x', ...P, seg: 12 }); b.cyl(0, ST[0], ST[1], 0.055, 0.62, { axis: 'x', c: 0x6d6e6c, r: 'metal', seg: 8 });
  const C0 = [0.3, 0.38];      // bucket cylinder base (stick local)
  b.extrude([[0.05, 0.05], [0.55, 0.08], [C0[1] + 0.12, C0[0] + 0.08], [C0[1] - 0.12, C0[0] + 0.1]], -0.1, 0.1, { ...P, bv: 0.01, axis: 'x' });
  // idler-link pin on the stick, just above the bucket pin
  const dir = [-ST[0], -ST[1]], dl = Math.hypot(dir[0], dir[1]); dir[0] /= dl; dir[1] /= dl;
  const nrm = [-dir[1], dir[0]];   // forward-facing normal of the stick
  const SD = [ST[0] + 0.44 * dir[0] + 0.16 * nrm[0], ST[1] + 0.44 * dir[1] + 0.16 * nrm[1]];
  b.cyl(0, SD[0], SD[1], 0.07, 0.5, { axis: 'x', ...P, seg: 10 });
  // ================= bucket =================
  b.setDust({ c: 0x6d5d47, h: 3, k: 0.55 * dk }); b.part('bucket', 0.5);
  const BW = 1.06, wrap = [[-0.06, -0.44], [0.02, -0.1], [0.02, 0.32], [-0.12, 0.58], [-0.42, 0.72], [-0.78, 0.68], [-1.06, 0.5], [-1.22, 0.26], [-1.28, 0.1]];
  // thick wrapper plate: curve + inward offset
  const thick = 0.03, inner = wrap.map((q, i) => { const a = wrap[Math.max(0, i - 1)], c = wrap[Math.min(wrap.length - 1, i + 1)]; let ty = c[0] - a[0], tz = c[1] - a[1]; const l = Math.hypot(ty, tz); return [q[0] + (tz / l) * thick * -1, q[1] - (ty / l) * thick * -1]; });
  b.extrude([...wrap.map(q => [q[1], q[0]]), ...inner.reverse().map(q => [q[1], q[0]])], -BW / 2, BW / 2, { ...P, bv: 0.006, crease: 25 });
  for (const s of [1, -1]) b.extrude(wrap.map(q => [q[1], q[0]]), s * (BW / 2 - 0.035), s * BW / 2, { ...P, bv: 0.008 });
  b.extrude([[0.1, -1.29], [0.26, -1.25], [0.2, -1.2], [0.06, -1.23]].map(q => [q[0], q[1]]), -BW / 2, BW / 2, { c: 0x4f4c46, r: 'metal' });   // cutting edge
  const TIP = [-1.42, 0.13];
  for (let k = 0; k < 5; k++) { const x = -0.4 + k * 0.2; b.extrude([[0.06, -1.24], [0.2, -1.27], [TIP[1] + 0.02, TIP[0]], [0.05, -1.32]], x - 0.045, x + 0.045, { c: 0x58544c, r: 'metal', bv: 0.008 }); }
  for (const s of [1, -1]) { b.extrude([[-0.12, 0.0], [0.5, 0.0], [0.52, 0.12], [0.36, 0.2], [0.0, 0.16], [-0.16, 0.1]].map(q => [q[0], q[1]]), s * 0.15, s * 0.2, { ...P, bv: 0.008 }); }
  const BK = [0.1, 0.42];   // bucket link pin (bucket local)
  b.cyl(0, BK[0], BK[1], 0.05, 0.42, { axis: 'x', c: 0x6d6e6c, r: 'metal', seg: 8 }); b.cyl(0, 0, 0, 0.05, 0.42, { axis: 'x', c: 0x6d6e6c, r: 'metal', seg: 8 });
  // ================= hydraulics (one dynamic mesh) =================
  const H = new HydRig(b, 'hyd');
  const iBoom = [], LB = [1.78, 1.82];
  for (let k = 0; k < 2; k++) iBoom.push([H.barrel(0.085, LB[0]), H.rod(0.05, LB[1])]);
  const iStick = [H.barrel(0.095, 2.0), H.rod(0.055, 1.95)];
  const iBuck = [H.barrel(0.08, 1.65), H.rod(0.045, 1.6)];
  const LI = 0.5, LH = 0.5;
  const iIdler = H.link(LI, { g: 0.44, w: 0.1 }), iHlink = H.link(LH, { g: 0.26, w: 0.12, t: 0.05 });
  // ================= assemble =================
  const parts = {};
  parts.house = b.attach(grp, 'house', [0, EX.houseY, 0]);
  if (o.cabView) { const gm = b.mesh('glass'); gm.material = new THREE.MeshPhongMaterial({ color: 0x9fb4bf, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, shininess: 90, specular: 0x777777 }); gm.renderOrder = 2; parts.house.add(gm); parts.glass = gm; }
  parts.boom = b.attach(parts.house, 'boom', EX.foot);
  parts.stick = b.attach(parts.boom, 'stick', [0, EX.boomTip[0], EX.boomTip[1]]);
  parts.bucket = b.attach(parts.stick, 'bucket', [0, ST[0], ST[1]]);
  parts.hydraulics = H.finish(parts.house);
  // ================= controls =================
  const ud = grp.userData; ud.parts = parts;
  const arm = { boom: 0.5, stick: 0.5, bucket: 0.5 };
  const V = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const toHouse = (out, part, y, z, x = 0) => { out.set(x, y, z); if (part >= 3) out.applyMatrix4(parts.bucket.matrix); if (part >= 2) out.applyMatrix4(parts.stick.matrix); if (part >= 1) out.applyMatrix4(parts.boom.matrix); return out; };
  const pose = () => {
    const rb = lerp(EX.boomRad[0], EX.boomRad[1], arm.boom), rs = lerp(EX.stickRad[0], EX.stickRad[1], arm.stick), rk = lerp(EX.bucketRad[0], EX.bucketRad[1], arm.bucket);
    parts.boom.rotation.x = rb; parts.stick.rotation.x = rs; parts.bucket.rotation.x = rk;
    parts.boom.updateMatrix(); parts.stick.updateMatrix(); parts.bucket.updateMatrix();
    // boom cylinders (house frame)
    for (let k = 0; k < 2; k++) { const s = k ? -1 : 1; V[0].set(BC[k][0], BC[k][1], BC[k][2]); toHouse(V[1], 1, BEND[0], BEND[1], s * 0.41); H.cyl(iBoom[k][0], iBoom[k][1], V[0], V[1]); }
    toHouse(V[0], 1, SC0[0], SC0[1]); toHouse(V[1], 2, HEEL[0], HEEL[1]); H.cyl(iStick[0], iStick[1], V[0], V[1]);
    // bucket linkage in the stick plane
    const bk = rotYZ(BK[0], BK[1], rk); const bky = ST[0] + bk[0], bkz = ST[1] + bk[1];
    const J = circleX(SD[0], SD[1], LI, bky, bkz, LH, nrm[0], nrm[1]);
    toHouse(V[0], 2, C0[0], C0[1]); toHouse(V[1], 2, J[0], J[1]); H.cyl(iBuck[0], iBuck[1], V[0], V[1]);
    toHouse(V[2], 2, SD[0], SD[1]); H.pose(iIdler, V[2].x, V[2].y, V[2].z, V[1].x, V[1].y, V[1].z);
    toHouse(V[3], 2, bky, bkz); H.pose(iHlink, V[3].x, V[3].y, V[3].z, V[1].x, V[1].y, V[1].z);
    H.commit();
  };
  /** Swing the house (and everything on it) about the vertical axis; radians, + = counterclockwise seen from above. */
  ud.setSwing = rad => { parts.house.rotation.y = rad; };
  ud.getSwing = () => parts.house.rotation.y;
  /** boom 0 = lowered .. 1 = raised; stick 0 = reached out .. 1 = tucked in; bucket 0 = open/dumped .. 1 = curled. Values clamp to 0..1; pass null to keep. */
  ud.setArm = (bm, st, bu) => { if (bm != null) arm.boom = clamp(bm, 0, 1); if (st != null) arm.stick = clamp(st, 0, 1); if (bu != null) arm.bucket = clamp(bu, 0, 1); pose(); };
  ud.getArm = (out = {}) => { out.boom = arm.boom; out.stick = arm.stick; out.bucket = arm.bucket; return out; };
  ud.armLimits = { boom: EX.boomRad, stick: EX.stickRad, bucket: EX.bucketRad };
  /** World position of the bucket's middle tooth tip. */
  ud.bucketTipWorld = (out = new THREE.Vector3()) => { parts.bucket.updateWorldMatrix(true, false); return parts.bucket.localToWorld(out.set(0, TIP[0], TIP[1])); };
  // anchors: on the undercarriage (group local) or on the house (house local, they swing): use anchorWorld()
  ud.anchors = { trackFrontLeft: V3(TG, 0.5, TL / 2 + 0.5), trackRearLeft: V3(TG, 0.5, -TL / 2 - 0.5), trackFrontRight: V3(-TG, 0.5, TL / 2 + 0.5) };
  ud.houseAnchors = { cabDoor: V3(CX1 + 0.05, 1.0, 1.1), operatorEye: V3((CX0 + CX1) / 2, 1.55, 0.8), cabStep: V3(HW + 0.12, -0.1, 0.25), counterweight: V3(0, 0.6, -2.7), boomFoot: V3(fx, fy, fz) };
  ud.stands = { cabDoor: V3(2.6, 0, 1.2), front: V3(0, 0, 7.5), side: V3(4.5, 0, 0) };
  ud.anchorWorld = (name, out = new THREE.Vector3()) => {
    if (ud.houseAnchors[name]) { parts.house.updateWorldMatrix(true, false); return parts.house.localToWorld(out.copy(ud.houseAnchors[name])); }
    const a = ud.anchors[name]; if (!a) return null; grp.updateWorldMatrix(true, false); return grp.localToWorld(out.copy(a));
  };
  ud.setArm(o.boom ?? 0.42, o.stick ?? 0.82, o.bucket ?? 0.9);
  if (o.swing) ud.setSwing(o.swing);
  ud.orbitCenterZ = 2.2;
  return finishVehicle(grp, 'excavator', [2.99, 3.08, 9.6], { shadowW: 3.3, shadowL: 5.6, shadowOpacity: 0.5, shadowAt: [0, 0.4] });
}

// ---------------------------------------------------------------------------------------------------------
// Concrete mixer truck (rear discharge, tri-axle): cab-forward, tilted drum with spiral bands, hopper,
// fold-over chute on a swivel, ladder and platform.
// ---------------------------------------------------------------------------------------------------------
const MX = { drumF: [0, 1.95, 2.3], tilt: 0.215, drumLen: 5.9, chutePivot: [0, 2.12, -4.2], mainLen: 1.55, extLen: 1.35 };
const drumR = t => {   // drum radius at distance t (>= 0) along the axis from the front head
  const P = [[0, 0.95], [0.25, 1.08], [0.7, 1.16], [1.6, 1.17], [2.3, 1.12], [3.3, 0.95], [4.3, 0.75], [5.1, 0.55], [5.6, 0.42], [5.9, 0.4]];
  for (let i = 1; i < P.length; i++) if (t <= P[i][0]) return lerp(P[i - 1][1], P[i][1], (t - P[i - 1][0]) / (P[i][0] - P[i - 1][0]));
  return 0.4;
};

/**
 * Concrete mixer truck, about 2.5 x 3.95 x 9.9 m.
 * o: { color (cab), drumColor, stripeColor, seed }
 * userData: setDrumSpin(rpm), update(dt), setChute(yaw, pitch, fold), chuteTipWorld(out), anchors, stands
 */
export function concreteMixer(o = {}) {
  const A = heavyAtlas(), grp = new THREE.Group(), rnd = rng(o.seed ?? 3);
  const CAB = o.color ?? 0xe4e3dc, DRUM = o.drumColor ?? 0xdcdad3, STRIPE = o.stripeColor ?? 0x2b4a78;
  const b = new Builder(A, { dust: { c: 0x9b9384, h: 1.3, k: 0.32 + rnd() * 0.08 } });
  const P = { c: CAB, r: 'paint' }, CH = { c: 0x1b1c1d, r: 'semi' }, STL = { c: 0x8e9295, r: 'metal' }, GALV = { c: 0xa7abad, r: 'metal' };
  // ---------------- cab (cab-forward, 2 doors) ----------------
  const HW = 1.22;
  const sk = (() => {
    return skinCab(b, HW, CAB);
  })();
  // ---------------- chassis ----------------
  for (const s of [1, -1]) b.box(s * 0.44, 0.92, -0.2, 0.1, 0.28, 8.9, CH);
  b.box(0, 0.86, 0.3, 0.78, 0.12, 0.1, CH); b.box(0, 0.86, -2.5, 0.78, 0.12, 0.1, CH);
  const WR = 0.52;
  for (const s of [1, -1]) {
    b.wheel(s * 1.04, WR, 3.85, WR, 0.3, s, { rim: 'rimTruck', rr: 0.56, dish: -0.04, hub: 0.1, seg: 16 });
    for (const z of [-1.85, -3.18]) b.wheel(s * 1.07, WR, z, WR, 0.28, s, { rim: 'rimTruck', rr: 0.56, dish: 0.1, hub: 0.05, dual: true, seg: 16, cheap: true });
    // tandem fenders (steel half-round) and mud flaps
    const fpts = []; for (let k = 0; k <= 10; k++) { const a2 = Math.PI * k / 10; fpts.push([-2.515 + Math.cos(a2) * 1.42, 0.52 + Math.sin(a2) * 0.68]); }
    const inner = fpts.map(([z, y]) => [z, y - 0.012]).reverse();
    b.extrude([...fpts.map(([z, y]) => [z, y]), ...inner], s * 0.72, s * 1.3, { ...GALV, bv: 0.004, crease: 50 });
    b.box(s * 1.05, 0.42, -4.05, 0.5, 0.5, 0.02, { c: 0x121213, r: 'matte' });
    b.box(s * 1.05, 0.48, 3.05, 0.45, 0.42, 0.02, { c: 0x121213, r: 'matte' });
  }
  for (const z of [3.85, -1.85, -3.18]) b.cyl(0, WR, z, 0.07, 1.9, { axis: 'x', ...CH, seg: 8 });
  for (const z of [-1.85, -3.18]) b.lathe([[0.001, -0.25], [0.18, -0.18], [0.22, 0], [0.18, 0.18], [0.001, 0.25]], { axis: 'z', seg: 8, at: [0, WR, z], ...CH });
  // fuel tank, battery box, air tanks, water tank
  b.cyl(0.88, 0.78, 1.95, 0.27, 1.1, { axis: 'z', c: 0xc2c5c7, r: 'chrome', seg: 14 });
  for (const z of [1.38, 2.52]) b.cyl(0.88, 0.78, z, 0.285, 0.05, { axis: 'z', c: 0x2a2a2a, r: 'semi', seg: 14 });
  b.slab(-0.86, 0.56, 1.95, 0.46, 0.46, 0.8, { c: 0x202122, r: 'semi', bv: 0.02 }); b.tile('+y', -0.86, 1.025, 1.95, 0.44, 0.78, 0.22, 0.26, { r: 'diamond' });
  b.cyl(-0.7, 1.75, 2.62, 0.36, 1.3, { c: 0xe8e7e2, r: 'paint', seg: 16 }); b.lathe([[0.36, 0], [0.3, 0.1], [0.001, 0.14]], { at: [-0.7, 2.4, 2.62], seg: 16, c: 0xe8e7e2, r: 'paint' });
  b.cyl(-0.7, 2.56, 2.62, 0.05, 0.06, { c: 0x2a2a2a, r: 'semi', seg: 8 });
  b.tube([[-0.7, 1.1, 2.62], [-0.7, 0.98, 2.3], [-0.2, 0.98, 2.2]], 0.025, { c: 0x161616, r: 'semi', seg: 6 });
  // ---------------- drum supports ----------------
  const [fx, fy, fz] = MX.drumF, ca = Math.cos(MX.tilt), sa = Math.sin(MX.tilt);
  const axis = t => [fy + t * sa, fz - t * ca];   // (y, z) of the drum axis at distance t
  b.extrude([[2.55, 1.06], [1.95, 1.06], [2.05, 1.62], [2.45, 1.62]], -0.46, 0.46, { c: STRIPE, r: 'paint', bv: 0.02 });   // front pedestal
  b.lathe([[0.001, 0], [0.34, 0], [0.36, 0.08], [0.32, 0.36], [0.2, 0.42], [0.001, 0.42]], { axis: 'z', seg: 14, at: [0, fy - 0.08, fz + 0.02], c: 0x2b2c2d, r: 'semi', rot: [HALF_PI + MX.tilt, 0, 0] });
  const tRing = 4.35, [ry, rz] = axis(tRing), ringR = drumR(tRing) + 0.05;
  for (const s of [1, -1]) {   // rear pedestal legs, rollers
    b.rod([s * 0.48, 1.06, rz + 0.35], [s * 0.4, ry - ringR * 0.92, rz], 0.07, { c: STRIPE, r: 'paint', seg: 6 });
    b.rod([s * 0.48, 1.06, rz - 0.55], [s * 0.4, ry - ringR * 0.92, rz], 0.07, { c: STRIPE, r: 'paint', seg: 6 });
    b.cyl(s * 0.32, ry - ringR - 0.08, rz, 0.11, 0.16, { axis: 'x', c: 0x2b2c2d, r: 'semi', seg: 12, rot: [MX.tilt, 0, 0] });
  }
  b.box(0, ry - ringR - 0.22, rz, 0.95, 0.12, 0.3, { c: STRIPE, r: 'paint', bv: 0.02 });
  // ---------------- hopper, collector, platform, ladder ----------------
  const [oy, oz] = axis(MX.drumLen);   // drum opening center
  const hop = (y, z, w, d) => [[-w, y, z + d], [w, y, z + d], [w, y, z - d], [-w, y, z - d]];
  const H0 = hop(oy + 0.02, oz - 0.36, 0.24, 0.18), H1 = hop(oy + 0.45, oz - 0.52, 0.4, 0.32), H2 = hop(oy + 0.8, oz - 0.58, 0.6, 0.5);
  b.put(rawLoft([H0, H1, H2], { close: true }), { c: 0x8a8e90, r: 'metal', dust: 0.5 });
  b.put(rawLoft([H0.map(q => [q[0] * 0.9, q[1] + 0.02, q[2]]), H1.map(q => [q[0] * 0.92, q[1], q[2]]), H2.map(q => [q[0] * 0.95, q[1] - 0.005, q[2]])], { close: true, flip: true }), { c: 0x6b6a66, r: 'matte', dust: 0 });
  b.tube([...H2.map(q => [q[0], q[1] + 0.02, q[2]])], 0.025, { close: true, c: 0x5c6063, r: 'metal', seg: 5 });
    // collector chute under the opening
  const cy0 = oy - 0.42, cz0 = oz - 0.1;
  b.extrude([[cz0 + 0.25, cy0 + 0.32], [cz0 - 0.15, cy0 + 0.32], [MX.chutePivot[2] + 0.05, MX.chutePivot[1] + 0.16], [MX.chutePivot[2] + 0.3, MX.chutePivot[1] + 0.06]], -0.3, 0.3, { c: 0x6f7376, r: 'metal', bv: 0.01 });
  b.cyl(MX.chutePivot[0], MX.chutePivot[1] + 0.04, MX.chutePivot[2], 0.28, 0.08, { c: 0x3c3e40, r: 'metal', seg: 16 });   // swivel ring
  // rear frame / platform supports up to the hopper
  for (const s of [1, -1]) { b.rod([s * 0.46, 1.06, -4.15], [s * 0.55, oy - 0.1, oz - 0.2], 0.05, { c: STRIPE, r: 'paint', seg: 6 }); }
  b.box(0, oy - 0.12, oz - 0.2, 1.2, 0.1, 0.12, { c: STRIPE, r: 'paint', bv: 0.02 });
  // platform on the left with handrail, ladder down the rear left
  const PY = oy - 0.06, PX = 0.92;
  b.slab(PX, PY, oz + 0.15, 0.5, 0.05, 1.2, { c: 0x9da1a3, r: 'metal' }); b.tile('+y', PX, PY + 0.052, oz + 0.15, 0.48, 1.18, 0.24, 0.3, { r: 'diamond' });
  b.tube([[PX + 0.24, PY, oz + 0.74], [PX + 0.24, PY + 0.95, oz + 0.7], [PX + 0.24, PY + 0.95, oz - 0.4], [PX + 0.24, PY, oz - 0.45]], 0.02, { ...GALV, seg: 6 });
  b.rod([PX + 0.24, PY + 0.5, oz + 0.72], [PX + 0.24, PY + 0.5, oz - 0.42], 0.015, { ...GALV, seg: 5 });
  const LZ = -4.52, LX = 0.95, ladTop = PY + 0.9;
  for (const d of [-0.2, 0.2]) b.rod([LX + d, 0.45, LZ], [LX + d, ladTop, LZ + 0.12], 0.022, { ...GALV, seg: 6 });
  for (let k = 0; k < 11; k++) { const y = 0.6 + k * (PY - 0.6) / 10, z = LZ + 0.12 * (y - 0.45) / (ladTop - 0.45); b.rod([LX - 0.2, y, z], [LX + 0.2, y, z], 0.014, { ...GALV, seg: 5, caps: false }); }
  b.rod([LX, 1.1, LZ + 0.02], [LX, 1.1, -4.2], 0.02, { ...GALV, seg: 5 });
  // rear bumper / lights
  b.box(0, 0.6, -4.48, 2.3, 0.16, 0.12, { c: 0x2b2c2d, r: 'semi', bv: 0.02 });
  for (const s of [1, -1]) { b.decal('-z', s * 0.95, 0.6, -4.545, 0.14, 0.1, { r: 'lensRed' }); b.decal('-z', s * 0.75, 0.6, -4.545, 0.14, 0.1, { r: 'lensAmber' }); b.decal('-z', s * 0.45, 0.6, -4.545, 0.3, 0.06, { r: 'reflect' }); }
  b.attach(grp);
  // ---------------- drum (spins) ----------------
  b.setDust({ c: 0x9b9384, h: 0.5, k: 0.08 }); b.part('drum', 2.4);
  const prof = []; for (let k = 0; k <= 13; k++) { const t = MX.drumLen * k / 13; prof.push([drumR(t), -t]); }
  b.lathe([[0.001, 0.22], [0.42, 0.21], [0.78, 0.15], [0.95, 0.0], ...prof.slice(1), [0.46, -MX.drumLen - 0.02], [0.46, -MX.drumLen - 0.09], [0.36, -MX.drumLen - 0.1]], { axis: 'z', seg: 24, c: DRUM, r: 'paint' });
  b.lathe([[0.355, -MX.drumLen - 0.1], [0.3, -MX.drumLen + 0.3], [0.2, -MX.drumLen + 1.0]], { axis: 'z', seg: 16, c: 0x4a4944, r: 'matte', flip: true, dust: 0 });   // inside of the mouth
  // spiral bands (two, 180 deg apart) painted on the outside
  for (const ph of [0, Math.PI]) {
    const rings = [], n = 44;
    for (let k = 0; k <= n; k++) {
      const t = 0.55 + (MX.drumLen - 1.0) * k / n, r = drumR(t) + 0.016, a0 = ph + t * 1.2, da = 0.36 / r, ring = [];
      for (let j = -2; j <= 2; j++) { const a2 = a0 + da * j / 2; ring.push([Math.cos(a2) * r, Math.sin(a2) * r, -t]); }
      rings.push(ring);
    }
    b.put(rawLoft(rings, {}), { c: STRIPE, r: 'paint' });
  }
  // inner blades visible at the opening
  for (const ph of [0.6, 0.6 + Math.PI]) {
    const rings = [];
    for (let k = 0; k <= 12; k++) { const t = MX.drumLen - 1.2 + 1.15 * k / 12, r = drumR(t) - 0.03, a0 = ph + t * 2.2; rings.push([[Math.cos(a0) * r, Math.sin(a0) * r, -t], [Math.cos(a0) * r * 0.45, Math.sin(a0) * r * 0.45, -t - 0.05]]); }
    b.put(rawLoft(rings, {}), { c: 0x5a5953, r: 'matte', dust: 0 });
    b.put(rawLoft(rings.map(rg => [rg[1], rg[0]]), {}), { c: 0x5a5953, r: 'matte', dust: 0 });
  }
  b.cyl(0, 0, -tRing, ringR, 0.12, { axis: 'z', c: 0x3a3b3c, r: 'metal', seg: 24, caps: false });   // roller track ring
  b.cyl(0, 0, 0.24, 0.3, 0.06, { axis: 'z', c: 0x2b2c2d, r: 'semi', seg: 14 });
  // ---------------- chute (swivel + pitch; extension folds over) ----------------
  b.setDust(null); b.part('chute');
  const trough = (L, w, d, col) => {   // U trough along -Z from z=0
    const sec = []; for (let k = 0; k <= 8; k++) { const a2 = Math.PI * k / 8; sec.push([Math.cos(a2) * w, -Math.sin(a2) * d]); }
    const outer = [...sec], inner = sec.map(([x, y]) => [x * 0.9, y * 0.88 + 0.004]).reverse();
    const ring = z => [...outer.map(([x, y]) => [x, y, z]), ...inner.map(([x, y]) => [x, y, z])];
    b.put(rawLoft([ring(0), ring(-L)], { close: true, capA: false, capB: false }), { c: col, r: 'metal' });
    for (const z of [0, -L]) { const R = rawLoft([outer.map(([x, y]) => [x, y, z]), inner.slice().reverse().map(([x, y]) => [x, y, z])], {}); b.put(R, { c: col, r: 'metal' }); }
  };
  trough(MX.mainLen, 0.24, 0.2, 0x8f9396);
  b.box(0, 0.02, -0.05, 0.5, 0.06, 0.16, { c: 0x3c3e40, r: 'metal' });
  b.part('chuteExt'); trough(MX.extLen, 0.235, 0.19, 0x7f8386);
  b.rod([-0.25, 0, 0], [0.25, 0, 0], 0.02, { c: 0x3c3e40, r: 'metal', seg: 6 });
  const parts = {};
  const tiltG = new THREE.Group(); tiltG.position.set(fx, fy, fz); tiltG.rotation.x = MX.tilt; grp.add(tiltG);
  parts.drum = b.attach(tiltG, 'drum', [0, 0, 0]);
  parts.chute = b.attach(grp, 'chute', MX.chutePivot);
  parts.chuteExt = b.attach(parts.chute, 'chuteExt', [0, 0, -MX.mainLen]);
  // ---------------- controls ----------------
  const ud = grp.userData; ud.parts = parts;
  let rpm = 0;
  /** Drum speed in revolutions per minute: + = mixing/charging, - = discharging (real drums run about 2-14 rpm). */
  ud.setDrumSpin = v => { rpm = clamp(+v || 0, -18, 18); };
  ud.update = dt => { if (rpm) parts.drum.rotation.z = (parts.drum.rotation.z + dt * rpm / 60 * Math.PI * 2) % (Math.PI * 2); };
  const ch = { yaw: 0, pitch: 0.3, fold: 0 };
  /** yaw: radians about the swivel (0 = straight back, + toward +X), clamped +-1.65. pitch: 0 = level .. 0.75 = steep down (negative to -0.15 lifts). fold 0 = extension folded over, 1 = unfolded. */
  ud.setChute = (yaw, pitch, fold) => {
    if (yaw != null) ch.yaw = clamp(yaw, -1.65, 1.65); if (pitch != null) ch.pitch = clamp(pitch, -0.15, 0.75); if (fold != null) ch.fold = clamp(fold, 0, 1);
    parts.chute.rotation.set(-ch.pitch, -ch.yaw, 0, 'YXZ');
    parts.chuteExt.rotation.x = -Math.PI * (1 - ch.fold) * 0.985; parts.chuteExt.position.y = (1 - ch.fold) * 0.02;
  };
  ud.getChute = (out = {}) => { out.yaw = ch.yaw; out.pitch = ch.pitch; out.fold = ch.fold; return out; };
  /** World position where concrete leaves the chute (end of the extension when unfolded past halfway). */
  ud.chuteTipWorld = (out = new THREE.Vector3()) => {
    if (ch.fold > 0.5) { parts.chuteExt.updateWorldMatrix(true, false); return parts.chuteExt.localToWorld(out.set(0, -0.1, -MX.extLen)); }
    parts.chute.updateWorldMatrix(true, false); return parts.chute.localToWorld(out.set(0, -0.1, -MX.mainLen));
  };
  ud.anchors = { cabDoor: V3(HW + 0.01, 1.3, 3.95), hopper: V3(0, oy + 0.8, oz - 0.58), chutePivot: V3(...MX.chutePivot), ladder: V3(LX, 1.4, LZ), platform: V3(PX, PY + 0.06, oz + 0.15), controls: V3(0.95, 1.25, -4.4), waterTank: V3(-0.7, 1.75, 2.62), drumOpening: V3(0, oy, oz) };
  ud.stands = { cabDoor: V3(2.3, 0, 3.9), rear: V3(0, 0, -6.6), chute: V3(1.6, 0, -6.2), ladder: V3(1.0, 0, -5.4) };
  ud.setChute(0, 0.3, 0);
  ud.orbitCenterZ = -0.2;
  return finishVehicle(grp, 'concreteMixer', [2.5, 3.95, 9.95], { shadowW: 2.6, shadowL: 9.8, shadowOpacity: 0.48 });
}

/** Two-door cab-forward truck cab used by the mixer (front at z = 4.75). */
export function skinCab(b, HW, CAB) {
  const sk = skin(b, {
    W: HW, flat: true, shoulder: 0.03, crown: 0,
    top: [[4.75, 1.62], [4.73, 1.7], [3.05, 1.7]], bot: [[4.75, 0.7], [3.05, 0.7]],
    roof: { zc: 4.73, zf: 4.5, zr: 3.1, zd: 3.05, line: [[4.5, 2.72], [3.8, 2.8], [3.1, 2.8]], wr: 1.14, crown: 0.035, edge: 0.07, drop: 0.06 },
    arches: [{ z: 3.85, y: 0.52, r: 0.63, depth: 0.42 }],
    plan: { cornerF: 0.2, roundF: 0.1, cornerR: 0.04, roundR: 0.012 },
    zones: [{ z0: 3.45, z1: 3.05, kind: 'body' }],
    extra: [4.42, 3.5], colors: { body: CAB }, step: 0.6,
  });
  const X = HW + 0.004;
  for (const z of [4.42, 3.5]) sk.seam(z, 1, 7);
  for (const s of [1, -1]) {
    b.decal(s > 0 ? '+x' : '-x', s * X, 1.15, 3.96, 0.88, 0.06, { c: 0x2b4a78, r: 'paint' });
    b.box(s * (HW + 0.02), 1.55, 3.62, 0.035, 0.05, 0.16, { c: 0xd0d2d4, r: 'chrome', bv: 0.012 });
    b.rod([s * (HW + 0.04), 1.0, 4.48], [s * (HW + 0.04), 1.9, 4.48], 0.016, { c: 0xe0e2e4, r: 'chrome', seg: 6 });
    b.box(s * 1.08, 0.46, 3.95, 0.3, 0.26, 0.56, { c: 0x1c1d1f, r: 'semi', bv: 0.015 }); b.tile(s > 0 ? '+x' : '-x', s * 1.232, 0.47, 3.95, 0.52, 0.2, 0.26, 0.2, { r: 'diamond' });
    b.tube([[s * 1.2, 2.2, 4.5], [s * 1.45, 2.24, 4.62], [s * 1.45, 1.7, 4.62], [s * 1.2, 1.74, 4.5]], 0.015, { c: 0x1a1a1a, r: 'semi', seg: 5 });
    b.box(s * 1.47, 1.97, 4.62, 0.06, 0.4, 0.19, { c: 0x161718, r: 'semi', bv: 0.02 }); b.decal(s > 0 ? '-x' : '+x', s * 1.438, 1.97, 4.62, 0.16, 0.36, { r: 'glass', uv: [0.2, 0.5, 0.8, 1] });
    b.box(s * 0.8, 1.0, sk.zF + 0.012, 0.44, 0.3, 0.03, { c: 0x2a2b2c, r: 'semi', bv: 0.01 });
    b.decal('+z', s * 0.8, 1.0, sk.zF + 0.03, 0.38, 0.17, { r: 'headlamp', uv: s > 0 ? [0, 0, 1, 1] : [1, 0, 0, 1] });
    b.decal('+z', s * 1.06, 1.0, sk.zF + 0.03, 0.08, 0.1, { r: 'lensAmber' });
  }
  b.box(0, 1.15, sk.zF + 0.012, 0.95, 0.6, 0.02, { c: 0x2a2b2c, r: 'semi', bv: 0.008 });
  b.decal('+z', 0, 1.15, sk.zF + 0.024, 0.88, 0.52, { r: 'grille' });
  b.extrude([[4.74, 0.5], [5.0, 0.5], [5.03, 0.56], [5.03, 0.76], [5.0, 0.82], [4.74, 0.82]], -1.24, 1.24, { c: 0x8f9396, r: 'metal', bv: 0.015, crease: 50 });
  b.box(0, 2.84, 3.95, 1.1, 0.07, 0.24, { c: 0x161718, r: 'semi', bv: 0.02 });
  for (const s of [1, -1]) b.decal('+z', s * 0.45, 2.84, 4.072, 0.14, 0.05, { r: 'lensAmber' });
  // cab back wall seen between the cab and the drum
  b.box(0, 1.7, 3.03, 2.3, 1.95, 0.04, { c: 0x2a2b2c, r: 'semi' });
  return sk;
}

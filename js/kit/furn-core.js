// Shared builder for the furniture and props kit: collects geometry per material, bakes tint and
// soft occlusion into vertex colors, and emits one mesh per material per item.
import * as THREE from '../three.js';
import { mergeGeometries, rng, hash, clamp } from './util.js';
import { shadow, decalAtlas, artAtlas, M } from './fmats.js';
import './furn-decals.js';

export { THREE };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const colCache = new Map();
function lin(hex) { let v = colCache.get(hex); if (!v) { _c.setHex(hex); v = [_c.r, _c.g, _c.b]; colCache.set(hex, v); } return v; }
/** mix two sRGB hex colors */
export function mix(a, b, t) { const ca = new THREE.Color(a), cb = new THREE.Color(b); return ca.lerp(cb, t).getHex(); }
export function shade(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return c.getHex(); }

// fake sky/horizon/floor reflection baked by normal direction (gives metal its streaks without env maps)
const ENV = [[-1, 0.55], [-0.25, 0.66], [-0.04, 0.3], [0.1, 0.36], [0.32, 0.82], [0.6, 1.0], [1, 0.94]];
function envShade(nx, ny, nz) {
  let v = ENV[ENV.length - 1][1];
  for (let i = 1; i < ENV.length; i++) if (ny <= ENV[i][0]) { const a = ENV[i - 1], b = ENV[i]; v = a[1] + (b[1] - a[1]) * (ny - a[0]) / (b[0] - a[0]); break; }
  const side = Math.max(0, nx * 0.55 + nz * 0.8);
  return v + (1 - Math.abs(ny)) * side * side * 0.5;
}

/** Box-projected UVs in meters; texture U follows the grain axis (default: longest side). */
function projUV(geo, uvs, grainAxis, off) {
  const p = geo.attributes.position, n = geo.attributes.normal, count = p.count;
  let uv = geo.attributes.uv;
  if (!uv) { uv = new THREE.BufferAttribute(new Float32Array(count * 2), 2); geo.setAttribute('uv', uv); }
  if (grainAxis == null) {
    geo.computeBoundingBox(); const b = geo.boundingBox;
    const sx = b.max.x - b.min.x, sy = b.max.y - b.min.y, sz = b.max.z - b.min.z;
    grainAxis = sx >= sy && sx >= sz ? 0 : (sy >= sz ? 1 : 2);
  }
  const mu = 1 / uvs[0], mv = 1 / uvs[1], P = [0, 0, 0];
  for (let i = 0; i < count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const dom = ax >= ay && ax >= az ? 0 : (ay >= az ? 1 : 2);
    let ua = (dom + 1) % 3, va = (dom + 2) % 3;
    if (va === grainAxis) { const t = ua; ua = va; va = t; }
    P[0] = p.getX(i); P[1] = p.getY(i); P[2] = p.getZ(i);
    uv.setXY(i, P[ua] * mu + off[0], P[va] * mv + off[1]);
  }
}

function coords(half, r, seg, mid) {
  const a = [];
  for (let i = 0; i < seg; i++) a.push(-(half - r + r * Math.tan((1 - i / seg) * Math.PI / 4)));
  for (let i = 0; i <= mid; i++) a.push(-(half - r) + 2 * (half - r) * i / mid);
  for (let i = seg - 1; i >= 0; i--) a.push(half - r + r * Math.tan((1 - i / seg) * Math.PI / 4));
  return a;
}
/**
 * Rounded box with its base at y=0. o: { seg=1, mx,my,mz (middle subdivisions), bulge: {py,ny,px,nx,pz,nz} (meters of pillow bulge per face) }
 */
export function rboxGeo(w, h, d, r, o = {}) {
  const seg = o.seg ?? 1;
  r = Math.max(0.0005, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
  const bl = o.bulge || null;
  const need = k => (bl && (bl['p' + k] || bl['n' + k]) ? 1 : 0);
  const mx = o.mx ?? ((need('y') || need('z')) ? 4 : 1), my = o.my ?? ((need('x') || need('z')) ? 3 : 1), mz = o.mz ?? ((need('y') || need('x')) ? 4 : 1);
  const C = [coords(w / 2, r, seg, mx), coords(h / 2, r, seg, my), coords(d / 2, r, seg, mz)];
  const size = [w, h, d], half = [w / 2, h / 2, d / 2];
  const g = new THREE.BoxGeometry(w, h, d, C[0].length - 1, C[1].length - 1, C[2].length - 1);
  const p = g.attributes.position, n = g.attributes.normal, P = [0, 0, 0], N = [0, 0, 0], D = [0, 0, 0], F = [0, 0, 0], I = [0, 0, 0];
  const ao = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    P[0] = p.getX(i); P[1] = p.getY(i); P[2] = p.getZ(i);
    F[0] = n.getX(i); F[1] = n.getY(i); F[2] = n.getZ(i);
    let len = 0;
    for (let k = 0; k < 3; k++) {
      const idx = Math.round((P[k] + half[k]) / size[k] * (C[k].length - 1));
      const c = C[k][idx], inner = clamp(c, -(half[k] - r), half[k] - r);
      D[k] = c - inner; P[k] = inner; len += D[k] * D[k];
      I[k] = half[k] - r > 1e-5 ? inner / (half[k] - r) : 0;
    }
    ao[i] = ((D[0] !== 0) + (D[1] !== 0) + (D[2] !== 0)) >= 2 ? 1 : 0;
    len = Math.sqrt(len) || 1;
    for (let k = 0; k < 3; k++) { N[k] = D[k] / len; P[k] += N[k] * r; }
    if (bl) {
      for (let k = 0; k < 3; k++) {
        if (F[k] === 0) continue;
        const amt = bl[(F[k] > 0 ? 'p' : 'n') + 'xyz'[k]]; if (!amt) continue;
        const t1 = (k + 1) % 3, t2 = (k + 2) % 3;
        const u = I[t1], v = I[t2];
        const fu = 1 - u * u, fv = 1 - v * v;
        const pu = Math.pow(Math.max(fu, 0), 0.6), pv = Math.pow(Math.max(fv, 0), 0.6);
        P[k] += F[k] * amt * pu * pv;
        ao[i] = Math.max(ao[i], Math.pow(1 - pu * pv, 2.2));
        // tilt normal
        N[t1] += amt * 1.2 * u / half[t1] * pv * (fu > 0.02 ? 1 : 0.3);
        N[t2] += amt * 1.2 * v / half[t2] * pu * (fv > 0.02 ? 1 : 0.3);
        const l = Math.hypot(N[0], N[1], N[2]) || 1; N[0] /= l; N[1] /= l; N[2] /= l;
      }
    }
    p.setXYZ(i, P[0], P[1] + h / 2, P[2]); n.setXYZ(i, N[0], N[1], N[2]);
  }
  g.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
  return g;
}

export class Kit {
  /** name, size [w,h,d], opts { seed, ao (meters of floor darkening, 0 = none), aoLo } */
  constructor(name, size, opts = {}) {
    this.g = new THREE.Group(); this.g.name = name;
    this.size = size; this.buckets = new Map(); this.subs = []; this.parts = {};
    this.R = rng(opts.seed != null ? (opts.seed + hash(name)) >>> 0 : hash(name));
    this.ao = opts.ao ?? 0.28; this.aoLo = opts.aoLo ?? 0.7; this.yOff = 0;
  }
  /** Add geometry (already built around its own origin). o: { rx, ry, rz, sx, sy, sz, c (tint override), grain (0|1|2), keepUV } */
  add(s, geo, x = 0, y = 0, z = 0, o) {
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!(o && o.keepUV)) projUV(geo, s.uv || [1, 1], o ? o.grain : undefined, [this.R(), this.R()]);
    let pre = null;
    if (o && (o.edge || o.grad)) {
      const pp = geo.attributes.position, aoA = geo.attributes.ao; pre = new Float32Array(pp.count).fill(1);
      if (o.edge && aoA) for (let i = 0; i < pp.count; i++) pre[i] *= 1 - o.edge * aoA.getX(i);
      if (o.grad) { geo.computeBoundingBox(); const y0 = geo.boundingBox.min.y, dy = (geo.boundingBox.max.y - y0) || 1; for (let i = 0; i < pp.count; i++) { const t = (pp.getY(i) - y0) / dy; pre[i] *= o.grad[0] + (o.grad[1] - o.grad[0]) * t; } }
    }
    if (o && (o.rx || o.ry || o.rz || o.sx || o.sy || o.sz)) {
      _e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); _q.setFromEuler(_e); _s.set(o.sx || 1, o.sy || 1, o.sz || 1);
      _m.compose(_p.set(x, y, z), _q, _s); geo.applyMatrix4(_m);
    } else if (x || y || z) geo.translate(x, y, z);
    const count = geo.attributes.position.count, col = new Float32Array(count * 3);
    const [r, g, b] = lin(o && o.c != null ? o.c : s.c);
    const env = s.env || 0, nr = geo.attributes.normal;
    for (let i = 0; i < count; i++) {
      let k = 1;
      if (env) k = 1 + env * (envShade(nr.getX(i), nr.getY(i), nr.getZ(i)) - 1);
      if (pre) k *= pre[i];
      col[i * 3] = r * k; col[i * 3 + 1] = g * k; col[i * 3 + 2] = b * k;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    for (const nme of Object.keys(geo.attributes)) if (nme !== 'position' && nme !== 'normal' && nme !== 'uv' && nme !== 'color') geo.deleteAttribute(nme);
    geo.clearGroups();
    const key = s.m.uuid;
    let bk = this.buckets.get(key); if (!bk) { bk = { m: s.m, geos: [] }; this.buckets.set(key, bk); }
    bk.geos.push(geo);
    return this;
  }
  box(s, w, h, d, x, y, z, o) { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return this.add(s, g, x, y, z, o); }
  /** tapered box: w0 x d0 at the bottom, w1 x d1 at the top */
  tbox(s, w0, d0, w1, d1, h, x, y, z, o) {
    const g = new THREE.BoxGeometry(1, h, 1); g.translate(0, h / 2, 0); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h; p.setX(i, p.getX(i) * (w0 + (w1 - w0) * t)); p.setZ(i, p.getZ(i) * (d0 + (d1 - d0) * t)); }
    return this.add(s, g, x, y, z, { grain: 1, ...(o || {}) });
  }
  rbox(s, w, h, d, r, x, y, z, o) { return this.add(s, rboxGeo(w, h, d, r, o), x, y, z, o); }
  /** vertical cylinder, base at y. o: { r2 (top radius), seg, open } */
  cyl(s, r, h, x, y, z, o) { const g = new THREE.CylinderGeometry(o && o.r2 != null ? o.r2 : r, r, h, (o && o.seg) || 12, 1, !!(o && o.open)); g.translate(0, h / 2, 0); return this.add(s, g, x, y, z, o); }
  /** cylinder between two points. o: { seg, r2 } */
  bar(s, r, a, b, o) {
    _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]);
    const len = _a.distanceTo(_b) || 1e-4;
    const g = new THREE.CylinderGeometry(o && o.r2 != null ? o.r2 : r, r, len, (o && o.seg) || 8, 1, !!(o && o.open));
    g.translate(0, len / 2, 0);
    if (!g.attributes.normal) g.computeVertexNormals();
    projUV(g, s.uv || [1, 1], 1, [this.R(), this.R()]);
    _b.sub(_a).normalize(); _q.setFromUnitVectors(_up, _b);
    _m.compose(_a, _q, _s.set(1, 1, 1)); g.applyMatrix4(_m);
    return this.add(s, g, 0, 0, 0, { keepUV: true, c: o && o.c });
  }
  /** box beam between two points (square section w x t) */
  beam(s, w, t, a, b, o) {
    _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]);
    const len = _a.distanceTo(_b) || 1e-4;
    const g = new THREE.BoxGeometry(w, len, t); g.translate(0, len / 2, 0);
    projUV(g, s.uv || [1, 1], 1, [this.R(), this.R()]);
    _b.sub(_a).normalize(); _q.setFromUnitVectors(_up, _b);
    if (o && o.twist) { _e.set(0, o.twist, 0); g.applyQuaternion(new THREE.Quaternion().setFromEuler(_e)); }
    _m.compose(_a, _q, _s.set(1, 1, 1)); g.applyMatrix4(_m);
    return this.add(s, g, 0, 0, 0, { keepUV: true, c: o && o.c });
  }
  /** sphere centered at x,y,z. o: { seg, sx, sy, sz, half (hemisphere) } */
  sphere(s, r, x, y, z, o) {
    const seg = (o && o.seg) || 12;
    const g = new THREE.SphereGeometry(r, seg, Math.max(4, Math.round(seg * 0.66)), 0, Math.PI * 2, 0, o && o.half ? Math.PI / 2 : Math.PI);
    return this.add(s, g, x, y, z, o);
  }
  /** lathe profile [[radius, y], ...] bottom to top */
  lathe(s, pts, x, y, z, o) {
    const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(p[0], 1e-4), p[1])), (o && o.seg) || 14);
    return this.add(s, g, x, y, z, o);
  }
  /** round tube along a smooth path [[x,y,z], ...]. o: { seg (radial), steps, closed, tension } */
  tube(s, pts, r, o) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), !!(o && o.closed), 'catmullrom', (o && o.tension) ?? 0.35);
    const g = new THREE.TubeGeometry(curve, (o && o.steps) || pts.length * 4, r, (o && o.seg) || 6, !!(o && o.closed));
    return this.add(s, g, 0, 0, 0, o);
  }
  /** extrude a 2D outline [[x,y],...] (in the XY plane) along Z, centered on z. o: { bevel, holes } */
  extrude(s, pts, depth, x, y, z, o) {
    const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
    if (o && o.holes) for (const h of o.holes) sh.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
    const bv = (o && o.bevel) || 0;
    const g = new THREE.ExtrudeGeometry(sh, { depth: depth - bv * 2, bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv, bevelSegments: (o && o.bevelSeg) || 1, curveSegments: (o && o.curve) || 8 });
    g.translate(0, 0, -(depth - bv * 2) / 2);
    return this.add(s, g, x, y, z, o);
  }
  torus(s, R, r, x, y, z, o) { return this.add(s, new THREE.TorusGeometry(R, r, (o && o.seg) || 6, (o && o.rseg) || 16, (o && o.arc) || Math.PI * 2), x, y, z, o); }
  /** flat panel centered at x,y,z facing +Z (rotate with o). */
  plane(s, w, h, x, y, z, o) { return this.add(s, new THREE.PlaneGeometry(w, h), x, y, z, o); }
  /** textured quad with explicit uv rect [u0,v0,u1,v1], centered at x,y,z, facing +Z */
  quad(s, uvr, w, h, x, y, z, o) {
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uvr[0] + (uvr[2] - uvr[0]) * uv.getX(i), uvr[1] + (uvr[3] - uvr[1]) * uv.getY(i));
    return this.add(s, g, x, y, z, { ...(o || {}), keepUV: true });
  }
  decal(name, w, h, x, y, z, o) { return this.quad({ m: o && o.glow ? M.decalGlow : M.decal, c: 0xffffff }, decalAtlas.region(name), w, h, x, y, z, o); }
  art(name, w, h, x, y, z, o) { return this.quad({ m: M.art, c: 0xffffff }, artAtlas.region(name), w, h, x, y, z, o); }
  /** Child kit pivoting at x,y,z. dyn=true: a dynamic part (door, drawer, ball...) exposed on userData.parts; dyn=false: merged into the parent. */
  part(name, x = 0, y = 0, z = 0, dyn = true) {
    const k = new Kit(name || 'part', null); k.R = this.R; k.ao = this.ao; k.aoLo = this.aoLo; k.dyn = dyn; k.parent = this;
    k.g.position.set(x, y, z); k.yOff = this.yOff + y;
    if (dyn) { k.g.userData.dynamic = true; this.g.add(k.g); let r = this; while (r.parent) r = r.parent; r.parts[name] = k.g; }
    this.subs.push(k);
    return k;
  }
  _absorb() {
    const list = this.subs.slice(); this.subs = [];
    for (const sub of list) {
      if (sub.dyn) { this.subs.push(sub); continue; }
      sub._absorb();
      sub.g.updateMatrix(); const mx = sub.g.matrix.clone();
      for (const { m, geos } of sub.buckets.values()) {
        let bk = this.buckets.get(m.uuid); if (!bk) { bk = { m, geos: [] }; this.buckets.set(m.uuid, bk); }
        for (const geo of geos) { geo.applyMatrix4(mx); bk.geos.push(geo); }
      }
      for (const c of sub.subs) { c.g.applyMatrix4(mx); this.g.add(c.g); c.parent = this; c.yOff = this.yOff + c.g.position.y; this.subs.push(c); }
    }
  }
  _flush() {
    this._absorb();
    for (const { m, geos } of this.buckets.values()) {
      const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos);
      if (this.ao > 0) {
        const p = geo.attributes.position, c = geo.attributes.color, lo = this.aoLo;
        for (let i = 0; i < p.count; i++) {
          const t = clamp((p.getY(i) + this.yOff) / this.ao, 0, 1), k = lo + (1 - lo) * t * (2 - t);
          if (k < 0.999) c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
        }
      }
      if (geos.length > 1) for (const g of geos) g.dispose();
      geo.computeBoundingSphere(); geo.computeBoundingBox();
      const mesh = new THREE.Mesh(geo, m);
      if (m.transparent) mesh.renderOrder = 2;
      this.g.add(mesh);
    }
    this.buckets.clear();
    for (const sub of this.subs) sub._flush();
  }
  /** Finish: o.shadow = false | [rx, rz] | 'round' ; o.shadowY */
  done(o = {}) {
    this._flush();
    const sz = this.size || [0.5, 0.5, 0.5];
    if (o.shadow !== false) {
      const round = o.shadow === 'round' || o.round;
      const rr = Array.isArray(o.shadow) ? o.shadow : [sz[0] * (round ? 0.72 : 0.6), sz[2] * (round ? 0.72 : 0.6)];
      const sh = shadow(rr[0], rr[1], round ? 'round' : 'rect', o.shadowY ?? 0.012);
      if (o.shadowAt) { sh.position.x = o.shadowAt[0]; sh.position.z = o.shadowAt[1]; }
      this.g.add(sh);
    }
    this.g.userData.size = sz.slice();
    this.g.userData.parts = this.parts;
    return this.g;
  }
}

/** four legs at the corners of a w x d rectangle. kind: 'sq' | 'round' | 'taper' */
export function legs4(k, s, w, d, h, t = 0.04, kind = 'sq', y = 0) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * w / 2, z = sz * d / 2;
    if (kind === 'round') k.cyl(s, t / 2, h, x, y, z, { seg: 8 });
    else if (kind === 'taper') k.cyl(s, t * 0.32, h, x, y, z, { r2: t * 0.55, seg: 8 });
    else k.box(s, t, h, t, x, y, z, { grain: 1 });
  }
}
export const TAU = Math.PI * 2, PI = Math.PI;

/** make a thin open surface visible from both sides (appends reversed triangles with flipped normals) */
export function twoSided(g) {
  if (!g.index) { const n = g.attributes.position.count, id = []; for (let i = 0; i < n; i++) id.push(i); g.setIndex(id); }
  if (!g.attributes.normal) g.computeVertexNormals();
  const names = Object.keys(g.attributes), n = g.attributes.position.count, out = new THREE.BufferGeometry();
  for (const nm of names) {
    const a = g.attributes[nm], arr = new Float32Array(a.array.length * 2); arr.set(a.array); arr.set(a.array, a.array.length);
    if (nm === 'normal') for (let i = a.array.length; i < arr.length; i++) arr[i] = -arr[i];
    out.setAttribute(nm, new THREE.BufferAttribute(arr, a.itemSize));
  }
  const src = g.index.array, idx = [];
  for (let i = 0; i < src.length; i++) idx.push(src[i]);
  for (let i = 0; i < src.length; i += 3) idx.push(src[i] + n, src[i + 2] + n, src[i + 1] + n);
  out.setIndex(idx);
  return out;
}
/** smooth vertical sheet through plan points [[x,z],...] from y0 to y1 (two-sided), e.g. curtains, towels */
export function sheetGeo(pts, y0, y1, rows = 1) {
  const pos = [], nor = [], idx = [], n = pts.length;
  for (let j = 0; j <= rows; j++) for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let nx = -(b[1] - a[1]), nz = b[0] - a[0]; const l = Math.hypot(nx, nz) || 1;
    pos.push(pts[i][0], y0 + (y1 - y0) * j / rows, pts[i][1]); nor.push(nx / l, 0, nz / l);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return twoSided(g);
}

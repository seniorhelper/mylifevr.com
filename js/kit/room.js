// MyLifeVR kit: parametric room / floor-plan builder ("shell" only: floor, walls, ceiling, trim, doors, windows, fixtures).
// Lighting is baked into vertex colors (ambient occlusion + window and fixture light) plus a few fake-light decals,
// so a room looks lit with only the engine's one DirectionalLight + one HemisphereLight and no shadow maps.
// Conventions: 1 unit = 1 m, Y up, floor at y = 0, room centered on the origin, north = -Z, east = +X.
import * as THREE from '../three.js';
import { rng, mergeByMaterial, clamp } from './util.js';
import { POOL_UV, VIEW_HORIZON, texSize } from './tex.js';
import { mat, surface, glass, vcMat, emissive, decalMat, viewMat } from './mats.js';

const UP = [0, 1, 0], DOWN = [0, -1, 0], ZERO2 = [0, 0];
const lin = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const mulc = (c, m) => (typeof m === 'number' ? [c[0] * m, c[1] * m, c[2] * m] : [c[0] * m[0], c[1] * m[1], c[2] * m[2]]);
const TRIM = { white: '#e9e8e2', cream: '#e3dccb', wood: '#7b5a3c', dark: '#3b3733', gray: '#989a9c', black: '#2b2c2e', steel: '#8d9296' };
const NICKEL = lin('#a9a8a2'), DARK = lin('#2a2b2d');

// ------------------------------------------------------------------ geometry accumulation
class Geo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; }
  /** Quad a-b-c-d (any winding; it is fixed to face normal n). n: [x,y,z] or 4 normals. uv: 4 pairs or null. col: [r,g,b] or 4 colors. */
  quad(a, b, c, d, n, uv, col) {
    const per = Array.isArray(n[0]), N = per ? n[0] : n;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const flip = (uy * vz - uz * vy) * N[0] + (uz * vx - ux * vz) * N[1] + (ux * vy - uy * vx) * N[2] < 0;
    const k = this.p.length / 3, P = [a, b, c, d], perC = Array.isArray(col[0]);
    for (let j = 0; j < 4; j++) {
      const q = P[j], nn = per ? n[j] : n, t = uv ? uv[j] : ZERO2, cc = perC ? col[j] : col;
      this.p.push(q[0], q[1], q[2]); this.n.push(nn[0], nn[1], nn[2]); this.uv.push(t[0], t[1]); this.c.push(cc[0], cc[1], cc[2]);
    }
    if (flip) this.i.push(k, k + 2, k + 1, k, k + 3, k + 2); else this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  tri(a, b, c, n, uv, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const flip = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0;
    const k = this.p.length / 3, P = [a, b, c], perC = Array.isArray(col[0]);
    for (let j = 0; j < 3; j++) { const q = P[j], t = uv ? uv[j] : ZERO2, cc = perC ? col[j] : col; this.p.push(q[0], q[1], q[2]); this.n.push(n[0], n[1], n[2]); this.uv.push(t[0], t[1]); this.c.push(cc[0], cc[1], cc[2]); }
    if (flip) this.i.push(k, k + 2, k + 1); else this.i.push(k, k + 1, k + 2);
  }
  get empty() { return this.i.length === 0; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.setIndex(new THREE.BufferAttribute(this.p.length / 3 > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
class Buckets {
  constructor() { this.map = new Map(); }
  get(material, renderOrder = 0) { let b = this.map.get(material); if (!b) { b = { geo: new Geo(), material, renderOrder }; this.map.set(material, b); } return b.geo; }
  addTo(group) {
    for (const b of this.map.values()) { if (b.geo.empty) continue; const m = new THREE.Mesh(b.geo.geometry(), b.material); m.renderOrder = b.renderOrder; m.name = b.material.name || 'shell'; group.add(m); }
    return group;
  }
}

/** Local frame: point(u, y, off) = o + u*U + y*up + off*N. For walls U runs left-to-right as seen from inside, N points into the room. */
function makeFrame(o, u, n, len = 0, sign = 1, span = 4) {
  return { o, u, n, len, sign, span, nu: [-u[0], -u[1], -u[2]], nn: [-n[0], -n[1], -n[2]],
    pt: (U, y, off = 0) => [o[0] + u[0] * U + n[0] * off, o[1] + y, o[2] + u[2] * U + n[2] * off] };
}
const WORLD = makeFrame([0, 0, 0], [1, 0, 0], [0, 0, 1]);

/** Box in a frame. col: [r,g,b]. opt: { skip: 'bfltd' letters (back=o0, front=o1, left=u0, right=u1, top, down), top / bot: vertical shade multipliers, uv: [mw, mh] } */
function box(geo, F, u0, u1, y0, y1, o0, o1, col, opt = {}) {
  const skip = opt.skip || '', ct = mulc(col, opt.top ?? 1), cb = mulc(col, opt.bot ?? 1), s = opt.uv;
  const P = (u, y, o) => F.pt(u, y, o);
  const face = (a, b, c, d, n, cols, uv) => geo.quad(a, b, c, d, n, uv, cols);
  const uvq = (a0, a1, b0, b1) => (s ? [[a0 / s[0], b0 / s[1]], [a1 / s[0], b0 / s[1]], [a1 / s[0], b1 / s[1]], [a0 / s[0], b1 / s[1]]] : null);
  const side = [cb, cb, ct, ct];
  if (!skip.includes('f')) face(P(u0, y0, o1), P(u1, y0, o1), P(u1, y1, o1), P(u0, y1, o1), F.n, side, uvq(u0, u1, y0, y1));
  if (!skip.includes('b')) face(P(u1, y0, o0), P(u0, y0, o0), P(u0, y1, o0), P(u1, y1, o0), F.nn, side, uvq(u0, u1, y0, y1));
  if (!skip.includes('l')) face(P(u0, y0, o0), P(u0, y0, o1), P(u0, y1, o1), P(u0, y1, o0), F.nu, side, uvq(o0, o1, y0, y1));
  if (!skip.includes('r')) face(P(u1, y0, o1), P(u1, y0, o0), P(u1, y1, o0), P(u1, y1, o1), F.u, side, uvq(o0, o1, y0, y1));
  if (!skip.includes('t')) face(P(u0, y1, o1), P(u1, y1, o1), P(u1, y1, o0), P(u0, y1, o0), UP, ct, uvq(u0, u1, o0, o1));
  if (!skip.includes('d')) face(P(u0, y0, o0), P(u1, y0, o0), P(u1, y0, o1), P(u0, y0, o1), DOWN, cb, uvq(u0, u1, o0, o1));
}
/**
 * Tube / frustum between world points a and b (r0 at a, r1 at b), smooth normals.
 * opt: { capA, capB: color or true, colB, inside: true (faces inward), flat: true (faceted normals), rot45: true (with seg 4: an axis-aligned
 *        box beam whose half sizes are r*s1 across and r*s2 in the other direction), s1, s2 }
 */
function prism(geo, a, b, r0, r1, seg, col, opt = {}) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1; d[0] /= L; d[1] /= L; d[2] /= L;
  const t = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const e1 = [d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]], l1 = Math.hypot(e1[0], e1[1], e1[2]); e1[0] /= l1; e1[1] /= l1; e1[2] /= l1;
  const e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]];
  const colB = opt.colB || col, sgn = opt.inside ? -1 : 1, s1 = opt.s1 ?? 1, s2 = opt.s2 ?? 1, a0 = opt.rot45 ? Math.PI / 4 : 0, rk = opt.rot45 ? Math.SQRT2 : 1;
  const dirAt = an => { const c = Math.cos(an), s = Math.sin(an); return [e1[0] * c + e2[0] * s, e1[1] * c + e2[1] * s, e1[2] * c + e2[2] * s]; };
  const ptAt = (o, an, r) => { const c = Math.cos(an) * r * rk * s1, s = Math.sin(an) * r * rk * s2; return [o[0] + e1[0] * c + e2[0] * s, o[1] + e1[1] * c + e2[1] * s, o[2] + e1[2] * c + e2[2] * s]; };
  for (let i = 0; i < seg; i++) {
    const an0 = a0 + i / seg * Math.PI * 2, an1 = a0 + (i + 1) / seg * Math.PI * 2;
    const A0 = ptAt(a, an0, r0), A1 = ptAt(a, an1, r0), B0 = ptAt(b, an0, r1), B1 = ptAt(b, an1, r1);
    let nq;
    if (opt.flat) { const m = dirAt((an0 + an1) / 2); nq = [m[0] * sgn, m[1] * sgn, m[2] * sgn]; }
    else { const n0 = dirAt(an0), n1 = dirAt(an1), m0 = [n0[0] * sgn, n0[1] * sgn, n0[2] * sgn], m1 = [n1[0] * sgn, n1[1] * sgn, n1[2] * sgn]; nq = [m0, m1, m1, m0]; }
    geo.quad(A0, A1, B1, B0, nq, null, [col, col, colB, colB]);
    if (opt.capA) geo.tri(a, A1, A0, [-d[0], -d[1], -d[2]], null, opt.capA === true ? col : opt.capA);
    if (opt.capB) geo.tri(b, B0, B1, d, null, opt.capB === true ? colB : opt.capB);
  }
}
/** Flat disc / annulus in the XZ plane at height y facing dirY (+1 up, -1 down). */
function disc(geo, cx, y, cz, r0, r1, seg, dirY, colIn, colOut = colIn) {
  const n = [0, dirY, 0];
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const O0 = [cx + c0 * r1, y, cz + s0 * r1], O1 = [cx + c1 * r1, y, cz + s1 * r1];
    if (r0 <= 0) geo.tri([cx, y, cz], O0, O1, n, null, [colIn, colOut, colOut]);
    else geo.quad([cx + c0 * r0, y, cz + s0 * r0], O0, O1, [cx + c1 * r0, y, cz + s1 * r0], n, null, [colIn, colOut, colOut, colIn]);
  }
}
/** Sorted cut positions between a and b: required cuts are always kept, optional ones (edge insets, regular grid) only where nothing is closer than 4 cm. */
function cuts(a, b, required, step, insets = [0.08, 0.24, 0.55]) {
  const req = [a, b, ...required.filter(v => v != null && v > a + 1e-4 && v < b - 1e-4)].sort((x, y) => x - y).filter((v, i, arr) => i === 0 || v - arr[i - 1] > 1e-4);
  const out = req.slice(), n = Math.max(1, Math.ceil((b - a) / step));
  const opt = []; for (const s of insets) if (s < (b - a) / 2) opt.push(a + s, b - s);
  for (let i = 1; i < n; i++) opt.push(a + (b - a) * i / n);
  for (const v of opt) if (!out.some(q => Math.abs(q - v) < 0.04)) out.push(v);
  return out.sort((x, y) => x - y);
}
const inRect = (x, y, r) => x > r.u0 && x < r.u1 && y > r.y0 && y < r.y1;

// ------------------------------------------------------------------ baked light
const TIME = {
  day: { amb: [0.74, 0.74, 0.74], win: 1.5, winC: [1.0, 0.98, 0.95], fix: 0.3, pool: 0.07, scallop: 0.08, sun: 0.2, sunC: [1, 0.9, 0.74], el: 46,
    light: { sun: [3, 7, -6], sunColor: 0xfff1dc, sunIntensity: 0.9, sky: 0xffffff, ground: 0xdad3c7, hemiIntensity: 2.8 }, background: 0xbcd3e6, glassC: '#a9c2d4' },
  overcast: { amb: [0.76, 0.77, 0.78], win: 1.0, winC: [0.95, 0.97, 1.0], fix: 0.35, pool: 0.08, scallop: 0.12, sun: 0, sunC: [1, 1, 1], el: 40,
    light: { sun: [3, 10, -4], sunColor: 0xf4f6fa, sunIntensity: 0.6, sky: 0xffffff, ground: 0xd4d1cb, hemiIntensity: 2.8 }, background: 0xc4cad0, glassC: '#b3bec6' },
  dusk: { amb: [0.62, 0.59, 0.56], win: 0.6, winC: [1.0, 0.74, 0.52], fix: 0.8, pool: 0.16, scallop: 0.2, sun: 0.3, sunC: [1, 0.62, 0.36], el: 14,
    light: { sun: [5, 3, -9], sunColor: 0xffd9a8, sunIntensity: 0.7, sky: 0xfff0e0, ground: 0xcdbda6, hemiIntensity: 2.4 }, background: 0xd9a27c, glassC: '#b98f7a' },
  night: { amb: [0.5, 0.47, 0.43], win: 0.04, winC: [0.6, 0.7, 1.0], fix: 1.2, pool: 0.24, scallop: 0.32, sun: 0, sunC: [1, 1, 1], el: 40,
    light: { sun: [2, 9, 3], sunColor: 0xffe2b8, sunIntensity: 0.55, sky: 0xffe9cf, ground: 0xc4ae90, hemiIntensity: 2.1 }, background: 0x10141f, glassC: '#272d3d' },
};
const WARM = [1.0, 0.9, 0.74], COOL = [0.96, 0.98, 1.0];
const FIXTURE = {
  recessed: { k: 1, c: WARM }, flush: { k: 1.1, c: WARM }, pendant: { k: 0.9, c: WARM }, bulb: { k: 0.8, c: WARM },
  troffer: { k: 1.7, c: COOL }, tube: { k: 1.3, c: COOL }, highbay: { k: 2.6, c: COOL }, strip: { k: 1.2, c: COOL },
};
function makeBake(T, winLights, fixLights) {
  return (p, n) => {
    let r = T.amb[0], g = T.amb[1], b = T.amb[2];
    for (const s of winLights) {
      const dx = s.p[0] - p[0], dy = s.p[1] - p[1], dz = s.p[2] - p[2], d2 = dx * dx + dy * dy + dz * dz, inv = 1 / Math.sqrt(d2 || 1e-6);
      const lx = dx * inv, ly = dy * inv, lz = dz * inv;
      const ndl = Math.max(0, (n[0] * lx + n[1] * ly + n[2] * lz + 0.3) / 1.3), em = Math.max(0, -(s.n[0] * lx + s.n[1] * ly + s.n[2] * lz));
      const k = s.I * s.area * ndl * em / (d2 + 1.2); r += k * s.c[0]; g += k * s.c[1]; b += k * s.c[2];
    }
    for (const s of fixLights) {
      const dx = s.p[0] - p[0], dy = s.p[1] - p[1], dz = s.p[2] - p[2], d2 = dx * dx + dy * dy + dz * dz, inv = 1 / Math.sqrt(d2 || 1e-6);
      const lx = dx * inv, ly = dy * inv, lz = dz * inv;
      const ndl = Math.max(0, (n[0] * lx + n[1] * ly + n[2] * lz + 0.3) / 1.3), em = Math.max(0.3, ly);
      const k = s.I * ndl * em / (d2 + 0.5); r += k * s.c[0]; g += k * s.c[1]; b += k * s.c[2];
    }
    return [Math.min(r, 1.3), Math.min(g, 1.3), Math.min(b, 1.3)];
  };
}

const OPEN_DEFAULTS = {
  door: { w: 0.86, h: 2.03, sill: 0, exterior: false },
  opening: { w: 1.2, h: 2.1, sill: 0, exterior: false },
  window: { w: 0.9, h: 1.35, sill: 0.85, exterior: true },
  'picture-window': { w: 2.2, h: 1.5, sill: 0.6, exterior: true },
  'garage-door': { w: 4.9, h: 2.13, sill: 0, exterior: true },
};
const WALL_IDS = ['n', 'e', 's', 'w'];

// ------------------------------------------------------------------ doors
const DOOR_STYLES = {
  panel: { panels: 'two', hw: 'lever' },
  'six-panel': { panels: 'six', hw: 'lever' },
  flush: { wood: 'veneer', hw: 'lever' },
  'flush-lite': { wood: 'veneer', lite: 'narrow', hw: 'lever' },
  steel: { color: '#8f969b', lite: 'narrow', kick: true, hw: 'lever' },
  exterior: { panels: 'ext', color: '#3f5467', hw: 'lever' },
  glass: { through: true, color: '#3b3d40', hw: 'pull' },
  swing: { color: '#a7acaf', lite: 'square', kick: true, hw: 'push' },
  barn: { wood: 'barn-wood', brace: true, hw: 'pull', t: 0.045 },
  plain: { hw: 'lever' },
};
/** Door styles accepted by openings[].door.style. */
export const DOOR_STYLE_NAMES = Object.keys(DOOR_STYLES);

function gridHoles(xsReq, ysReq, w, h, holes, emit) {
  const xs = [0, w, ...xsReq].sort((a, b) => a - b).filter((v, i, a) => i === 0 || v - a[i - 1] > 1e-5);
  const ys = [0, h, ...ysReq].sort((a, b) => a - b).filter((v, i, a) => i === 0 || v - a[i - 1] > 1e-5);
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
    if (holes.some(q => cx > q.x0 && cx < q.x1 && cy > q.y0 && cy < q.y1)) continue;
    emit(xs[i], xs[i + 1], ys[j], ys[j + 1]);
  }
}
/** One door leaf in leaf space: hinge axis = Y through the origin, leaf spans x 0..w, y 0..h; the face on the swing side is the plane z = 0. */
function buildLeaf(spec) {
  const { w, h, zs, st, col, glassCol } = spec, t = st.t || 0.04, B = new Buckets();
  const woodS = st.wood ? surface(st.wood) : null;
  const body = B.get(woodS ? woodS.material : vcMat()), hw = B.get(vcMat());
  const bcol = woodS ? mulc([woodS.tint.r, woodS.tint.g, woodS.tint.b], spec.shade) : mulc(col, spec.shade);
  const uvOf = (x, y) => (woodS ? [y / woodS.size[0], x / woodS.size[1]] : ZERO2);
  const holes = [], add = (x0, x1, y0, y1, kind, c) => holes.push({ x0, x1, y0, y1, kind, c });
  const stile = Math.min(0.115, w * 0.16), top = h - 0.115;
  if (st.panels === 'two') { add(stile, w - stile, 0.22, 0.9, 'panel'); add(stile, w - stile, 1.015, top, 'panel'); }
  if (st.panels === 'six') {
    const m0 = w / 2 - 0.045, m1 = w / 2 + 0.045;
    for (const [a, b] of [[0.22, 0.8], [0.9, 1.56], [1.66, top]]) { add(stile, m0, a, b, 'panel'); add(m1, w - stile, a, b, 'panel'); }
  }
  if (st.panels === 'ext') {
    const m0 = w / 2 - 0.045, m1 = w / 2 + 0.045, lw = (w - 2 * stile - 0.06) / 3;
    add(stile, m0, 0.22, 1.02, 'panel'); add(m1, w - stile, 0.22, 1.02, 'panel');
    for (let i = 0; i < 3; i++) add(stile + i * (lw + 0.03), stile + i * (lw + 0.03) + lw, 1.5, top - 0.02, 'lite');
    add(stile, w - stile, 1.14, 1.4, 'panel');
  }
  if (st.lite === 'narrow') add(w - 0.3, w - 0.15, 1.02, 1.72, 'lite');
  if (st.lite === 'square') add(w / 2 - 0.16, w / 2 + 0.16, 1.28, 1.62, 'lite');
  if (st.through) add(0.07, w - 0.07, 0.24, h - 0.07, 'through');
  const plates = [];
  if (st.kick) plates.push({ x0: 0.03, x1: w - 0.03, y0: 0.02, y1: 0.27, c: NICKEL });
  if (st.hw === 'push') plates.push({ x0: w - 0.2, x1: w - 0.08, y0: 1.02, y1: 1.4, c: NICKEL });
  const P = (x, y, z) => [x, y, z];
  for (const f of [{ z: 0, nz: zs }, { z: -zs * t, nz: -zs }]) {
    const n = [0, 0, f.nz];
    gridHoles(holes.flatMap(q => [q.x0, q.x1]), holes.flatMap(q => [q.y0, q.y1]), w, h, holes, (x0, x1, y0, y1) =>
      body.quad(P(x0, y0, f.z), P(x1, y0, f.z), P(x1, y1, f.z), P(x0, y1, f.z), n, [uvOf(x0, y0), uvOf(x1, y0), uvOf(x1, y1), uvOf(x0, y1)], bcol));
    for (const q of holes) {
      const through = q.kind === 'through', lite = q.kind === 'lite';
      const bw = through ? 0 : lite ? 0.012 : 0.018, zi = f.z - f.nz * (through ? t / 2 : lite ? 0.012 : 0.007);
      const O = [P(q.x0, q.y0, f.z), P(q.x1, q.y0, f.z), P(q.x1, q.y1, f.z), P(q.x0, q.y1, f.z)];
      const I = [P(q.x0 + bw, q.y0 + bw, zi), P(q.x1 - bw, q.y0 + bw, zi), P(q.x1 - bw, q.y1 - bw, zi), P(q.x0 + bw, q.y1 - bw, zi)];
      const k = lite || through ? [0.62, 0.42, 0.52] : [1.05, 0.7, 0.86];                       // bottom, top, sides
      const sideN = through ? [[0, 1, 0], [-1, 0, 0], [0, -1, 0], [1, 0, 0]] : [n, n, n, n];
      const ks = [k[0], k[2], k[1], k[2]];
      for (let e = 0; e < 4; e++) { const e2 = (e + 1) % 4; body.quad(O[e], O[e2], I[e2], I[e], sideN[e], [uvOf(O[e][0], O[e][1]), uvOf(O[e2][0], O[e2][1]), uvOf(I[e2][0], I[e2][1]), uvOf(I[e][0], I[e][1])], mulc(bcol, ks[e])); }
      if (through) { if (f.z === 0) B.get(glass({ tint: '#d5e2e8' }), 2).quad(I[0], I[1], I[2], I[3], n, [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1]); }
      else if (lite) hw.quad(I[0], I[1], I[2], I[3], n, null, [mulc(glassCol, 0.85), mulc(glassCol, 0.85), mulc(glassCol, 1.1), mulc(glassCol, 1.1)]);
      else body.quad(I[0], I[1], I[2], I[3], n, [uvOf(I[0][0], I[0][1]), uvOf(I[1][0], I[1][1]), uvOf(I[2][0], I[2][1]), uvOf(I[3][0], I[3][1])], mulc(bcol, 0.95));
    }
    for (const q of plates) { const z = f.z + f.nz * 0.002; hw.quad(P(q.x0, q.y0, z), P(q.x1, q.y0, z), P(q.x1, q.y1, z), P(q.x0, q.y1, z), n, null, [mulc(q.c, 0.9), mulc(q.c, 0.9), mulc(q.c, 1.05), mulc(q.c, 1.05)]); }
    // hardware on this face
    const out = v => f.z + f.nz * v, hx = w - 0.065, hy = 0.96;
    const zbox = (x0, x1, y0, y1, a, b, c) => box(hw, WORLD, x0, x1, y0, y1, Math.min(out(a), out(b)), Math.max(out(a), out(b)), c, { skip: f.nz > 0 ? 'b' : 'f' });
    if (st.hw === 'lever') {
      prism(hw, P(hx, hy, out(0)), P(hx, hy, out(0.012)), 0.028, 0.026, 10, mulc(NICKEL, 0.9), { capB: NICKEL });
      prism(hw, P(hx, hy, out(0.012)), P(hx, hy, out(0.05)), 0.011, 0.011, 6, NICKEL);
      zbox(hx - 0.115, hx + 0.012, hy - 0.009, hy + 0.009, 0.04, 0.056, NICKEL);
    } else if (st.hw === 'pull') {
      const px = st.brace ? w - 0.1 : hx;
      prism(hw, P(px, 0.82, out(0.055)), P(px, 1.26, out(0.055)), 0.012, 0.012, 6, st.brace ? DARK : NICKEL, { capA: true, capB: true });
      for (const y of [0.87, 1.21]) prism(hw, P(px, y, out(0)), P(px, y, out(0.055)), 0.008, 0.008, 5, st.brace ? DARK : NICKEL);
    }
    if (st.brace) {                                                                                   // Z brace on a plank door
      const bc = mulc(bcol, 0.82), uvs = woodS.size;
      for (const y of [0.18, h - 0.3]) box(body, WORLD, 0.02, w - 0.02, y, y + 0.12, Math.min(out(0), out(0.02)), Math.max(out(0), out(0.02)), bc, { skip: f.nz > 0 ? 'b' : 'f', uv: uvs });
      const a = P(0.06, 0.3, out(0.012)), b2 = P(w - 0.06, h - 0.3, out(0.012));
      prism(body, a, b2, 0.06, 0.06, 4, bc, { flat: true, rot45: true, s1: 0.17 });
    }
  }
  // slab edges
  const z0 = Math.min(0, -zs * t), z1 = Math.max(0, -zs * t), ec = mulc(bcol, 0.9);
  body.quad(P(0, 0, z0), P(0, 0, z1), P(0, h, z1), P(0, h, z0), [-1, 0, 0], null, ec);
  body.quad(P(w, 0, z0), P(w, 0, z1), P(w, h, z1), P(w, h, z0), [1, 0, 0], null, ec);
  body.quad(P(0, h, z0), P(w, h, z0), P(w, h, z1), P(0, h, z1), UP, null, ec);
  body.quad(P(0, 0, z0), P(w, 0, z0), P(w, 0, z1), P(0, 0, z1), DOWN, null, mulc(ec, 0.6));
  if (!spec.slide) for (const y of [0.2, h / 2, h - 0.2]) prism(hw, P(-0.004, y - 0.05, zs * 0.005), P(-0.004, y + 0.05, zs * 0.005), 0.008, 0.008, 6, NICKEL, { capA: true, capB: true });
  return B.addTo(new THREE.Group());
}

/** Hinged or sliding door (one or two leaves) for opening `op` on wall frame F. Returns the controller { groups, setOpen, ... }. */
function makeDoor(ctx, F, op) {
  const dq = op.door || {}, st = { ...(DOOR_STYLES[dq.style] || DOOR_STYLES.panel) };
  if (dq.lite != null) st.lite = dq.lite === true ? 'narrow' : dq.lite || null;
  if (dq.hardware) st.hw = dq.hardware;
  const swing = String(dq.swing || 'in-left'), inward = !swing.includes('out'), right = swing.includes('right');
  const leaves = dq.leaves === 2 || dq.style === 'swing' && op.w > 1.3 ? 2 : 1, W = op.u1 - op.u0, H = op.y1 - op.y0;
  const col = lin(dq.color || st.color || ctx.trimHex), maxA = (dq.maxAngle ?? 95) * Math.PI / 180;
  const center = F.pt((op.u0 + op.u1) / 2, 1, 0), shade = Math.min(1.05, (ctx.bake(center, F.n)[1] + 0.12));
  const ctl = { wall: op.wall, id: op.id, type: 'door', style: dq.style || 'panel', groups: [], open: 0, leaves: [] };
  const slide = !!dq.slide;
  for (let li = 0; li < leaves; li++) {
    const hingeRight = leaves === 2 ? li === 1 : right, lw = (leaves === 2 ? W / 2 : W) - (slide ? -0.08 : 0.006) - (leaves === 2 ? 0.001 : 0);
    const zs = (inward ? 1 : -1) * (hingeRight ? -1 : 1);
    const leaf = buildLeaf({ w: lw, h: H - 0.008 + (slide ? 0.05 : 0), zs, st, col, shade, glassCol: lin(ctx.T.glassC), slide });
    const pivot = new THREE.Group(); pivot.userData.dynamic = true; pivot.name = 'door-' + op.id + (leaves === 2 ? '-' + li : '');
    const X = hingeRight ? F.nu : F.u, Z = hingeRight ? F.nn : F.n;
    pivot.matrix.makeBasis(new THREE.Vector3(...X), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...Z));
    pivot.quaternion.setFromRotationMatrix(pivot.matrix);
    const off = slide ? 0.03 + (st.t || 0.04) : inward ? -0.004 : -op.depth + 0.004;
    const hu = hingeRight ? op.u1 - (slide ? -0.04 : 0.003) : op.u0 + (slide ? -0.04 : 0.003);
    pivot.position.set(...F.pt(hu, op.y0 + (slide ? 0.012 : 0.006), slide ? (zs > 0 ? off : off - (st.t || 0.04)) : off));
    pivot.add(leaf); ctx.group.add(pivot); ctl.groups.push(pivot);
    ctl.leaves.push({ leaf, k: -zs, slide, lw });
  }
  ctl.group = ctl.groups[0];
  ctl.setOpen = t => {
    ctl.open = t = clamp(t, 0, 1);
    for (const L of ctl.leaves) { if (L.slide) L.leaf.position.x = -t * (L.lw + 0.02); else L.leaf.rotation.y = L.k * t * maxA; }
    return ctl;
  };
  if (slide) {                                                                                         // barn-door rail
    const g = ctx.B.get(vcMat()), y = op.y1 + 0.1;
    box(g, F, op.u0 - W - 0.1, op.u1 + (leaves === 2 ? W + 0.1 : 0.1), y, y + 0.04, 0.03, 0.045, mulc(DARK, 1.2), { skip: 'b' });
  }
  ctl.setOpen(dq.open || 0);
  return ctl;
}

/** Sectional overhead door (garage / apparatus bay). One mesh; setOpen(t) rolls the sections up the track and back under the ceiling. */
function makeOverheadDoor(ctx, F, op) {
  const dq = op.door || {}, W = op.u1 - op.u0 + 0.06, H = op.y1 + 0.03, zd = 0.055, th = 0.045;
  const N = Math.max(3, Math.round(H / (dq.sectionH || 0.53))), ph = H / N;
  const col = lin(dq.color || '#dcdbd4'), inner = mulc(col, 0.93), dark = lin('#232425');
  const hT = Math.min(H + 0.12, ctx.h - 0.07), r = Math.min(0.3, Math.max(0.12, hT - H + 0.2)), Lv = hT - r, La = Math.PI * r / 2;
  const geo = new Geo(), sec = [];
  const winRow = dq.windows === false ? -1 : dq.windows === true || dq.windows == null && H > 3 ? N - 2 : (typeof dq.windows === 'number' ? dq.windows : -1);
  const glassCol = lin(ctx.T.glassC);
  for (let k = 0; k < N; k++) {
    const v0 = geo.p.length / 3;
    box(geo, WORLD, 0, W, 0.002, ph - 0.002, -th, 0, col, { top: 1.0, bot: 0.92 });
    box(geo, WORLD, 0, W, ph - 0.05, ph - 0.012, 0, 0.022, inner, { skip: 'b' });                       // strut
    const stiles = Math.max(2, Math.round(W / 1.25)) + 1;
    for (let i = 0; i < stiles; i++) {
      const x = 0.02 + (W - 0.09) * i / (stiles - 1);
      box(geo, WORLD, x, x + 0.05, 0.004, ph - 0.05, 0, 0.016, inner, { skip: 'bt' });
      if (k < N - 1) box(geo, WORLD, x + 0.005, x + 0.045, ph - 0.035, ph + 0.03, 0.022, 0.03, NICKEL, { skip: 'b' });   // hinge leaf
    }
    if (k === winRow) for (let i = 0; i < stiles - 1; i++) {
      const xa = 0.02 + (W - 0.09) * i / (stiles - 1) + 0.12, xb = 0.02 + (W - 0.09) * (i + 1) / (stiles - 1) - 0.07;
      for (const [z, n] of [[0.004, [0, 0, 1]], [-th - 0.004, [0, 0, -1]]]) {
        geo.quad([xa - 0.02, 0.07, z], [xb + 0.02, 0.07, z], [xb + 0.02, ph - 0.09, z], [xa - 0.02, ph - 0.09, z], n, null, dark);
        const z2 = z + n[2] * 0.002;
        geo.quad([xa, 0.09, z2], [xb, 0.09, z2], [xb, ph - 0.11, z2], [xa, ph - 0.11, z2], n, null, [mulc(glassCol, 0.9), mulc(glassCol, 0.9), mulc(glassCol, 1.15), mulc(glassCol, 1.15)]);
      }
    }
    if (k === 0) box(geo, WORLD, 0, W, -0.012, 0.002, -th, 0, dark);
    for (let v = v0; v < geo.p.length / 3; v++) sec.push(k);
  }
  const g = geo.geometry(), base = g.attributes.position.array.slice(), bn = g.attributes.normal.array.slice();
  const mesh = new THREE.Mesh(g, vcMat()); mesh.frustumCulled = false;
  const grp = new THREE.Group(); grp.userData.dynamic = true; grp.name = 'overhead-door-' + op.id;
  grp.matrix.makeBasis(new THREE.Vector3(...F.u), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...F.n));
  grp.quaternion.setFromRotationMatrix(grp.matrix); grp.position.set(...F.pt(op.u0 - 0.03, 0, 0)); grp.add(mesh); ctx.group.add(grp);
  const path = (q, out) => {
    if (q <= Lv) { out[0] = q; out[1] = zd; } else if (q <= Lv + La) { const a = (q - Lv) / r; out[0] = Lv + r * Math.sin(a); out[1] = zd + r * (1 - Math.cos(a)); } else { out[0] = hT; out[1] = zd + r + (q - Lv - La); }
  };
  const A = [0, 0], Bp = [0, 0], travel = Math.max(0.1, Math.min(H - 0.12, Lv + La + (F.span - 0.4) - H));
  const ctl = { wall: op.wall, id: op.id, type: 'garage-door', style: 'sectional', group: grp, groups: [grp], open: 0 };
  ctl.setOpen = t => {
    ctl.open = t = clamp(t, 0, 1);
    const pos = g.attributes.position.array, nor = g.attributes.normal.array;
    let last = -1, dy = 1, dz = 0, ny = 0, nz = 1;
    for (let v = 0; v < sec.length; v++) {
      const k = sec[v];
      if (k !== last) { last = k; path(k * ph + t * travel, A); path((k + 1) * ph + t * travel, Bp); const l = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]) || 1; dy = (Bp[0] - A[0]) / l; dz = (Bp[1] - A[1]) / l; ny = -dz; nz = dy; }
      const i = v * 3, s = base[i + 1], z = base[i + 2];
      pos[i] = base[i]; pos[i + 1] = A[0] + dy * s + ny * z; pos[i + 2] = A[1] + dz * s + nz * z;
      nor[i] = bn[i]; nor[i + 1] = dy * bn[i + 1] + ny * bn[i + 2]; nor[i + 2] = dz * bn[i + 1] + nz * bn[i + 2];
    }
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
    return ctl;
  };
  // static tracks
  const tg = ctx.B.get(vcMat()), tc = lin('#9a9d9f'), run = Math.min(H - 0.1, F.span - 0.6);
  for (const u of [op.u0 - 0.075, op.u1 + 0.03]) {
    box(tg, F, u, u + 0.045, 0, Lv, zd - 0.005, zd + 0.05, tc, { skip: 'd' });
    const fr = makeFrame(F.pt(u, 0, 0), F.u, F.n);
    prism(tg, fr.pt(0.022, Lv, zd + 0.022), fr.pt(0.022, hT, zd + r + 0.022), 0.03, 0.03, 4, tc, { flat: true, rot45: true });
    box(tg, F, u, u + 0.045, hT - 0.025, hT + 0.025, zd + r, zd + r + run, tc);
    if (ctx.h - hT > 0.1) for (const f of [0.45, 0.98]) box(tg, F, u + 0.015, u + 0.03, hT, ctx.h, zd + r + run * f - 0.02, zd + r + run * f, tc, { skip: 'td' });
  }
  ctl.setOpen(dq.open || 0);
  return ctl;
}

// ------------------------------------------------------------------ light fixtures
const GLOW = lin('#fff4dc'), GLOW_COOL = lin('#f4f8fb');
function addFixture(ctx, f) {
  const vc = ctx.B.get(vcMat()), glow = ctx.B.get(emissive('#ffffff', 1, { vc: true }));
  const x = f.x || 0, z = f.z || 0, H = f.y ?? ctx.ceilAt(x, z), type = f.type || 'recessed', white = mulc(ctx.trimWhite, 0.96);
  const on = ctx.lightsOn ? 1 : 0.32, gc = mulc(FIXTURE[type] && FIXTURE[type].c === COOL ? GLOW_COOL : GLOW, on);
  let lightY = H - 0.05;
  if (type === 'recessed') {
    disc(vc, x, H - 0.006, z, 0.062, 0.095, 14, -1, mulc(white, 0.86), white);
    disc(glow, x, H - 0.004, z, 0, 0.063, 14, -1, gc, mulc(gc, 0.82));
  } else if (type === 'flush') {
    prism(vc, [x, H, z], [x, H - 0.022, z], 0.17, 0.165, 16, white);
    prism(glow, [x, H - 0.022, z], [x, H - 0.065, z], 0.155, 0.105, 16, mulc(gc, 0.86), { colB: mulc(gc, 0.97) });
    disc(glow, x, H - 0.065, z, 0, 0.105, 16, -1, gc, mulc(gc, 0.97));
    lightY = H - 0.08;
  } else if (type === 'troffer') {
    const two = f.size === '2x2', lx = (f.rot ? (two ? 0.6 : 1.21) : 0.6) / 2, lz = (f.rot ? 0.6 : (two ? 0.6 : 1.21)) / 2, y = H - 0.007;
    box(vc, WORLD, x - lx, x + lx, y, H, z - lz, z + lz, mulc(white, 0.97), { skip: 't' });
    const ix = lx - 0.035, iz = lz - 0.035, edge = mulc(gc, 0.86);
    const long = lz > lx, n = long ? 2 : (lx > lz ? 2 : 1);                                         // two lens cells with a slim divider
    for (let i = 0; i < n; i++) {
      const a0 = -1 + 2 * i / n + (i ? 0.012 : 0), a1 = -1 + 2 * (i + 1) / n - (i < n - 1 ? 0.012 : 0);
      const X0 = long ? x - ix : x + ix * a0, X1 = long ? x + ix : x + ix * a1, Z0 = long ? z + iz * a0 : z - iz, Z1 = long ? z + iz * a1 : z + iz;
      const cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, yy = y - 0.001;
      const C = [[X0, yy, Z0], [X1, yy, Z0], [X1, yy, Z1], [X0, yy, Z1]], M = [cx, yy, cz];
      for (let e = 0; e < 4; e++) glow.tri(M, C[e], C[(e + 1) % 4], DOWN, null, [gc, edge, edge]);
    }
  } else if (type === 'pendant' || type === 'bulb' || type === 'highbay') {
    const drop = f.drop ?? (type === 'highbay' ? Math.max(0.5, H - 4.6) : type === 'bulb' ? 0.5 : 0.8), y = H - drop;
    const sc = lin(f.color || (type === 'highbay' ? '#b9bcbe' : '#2f3032'));
    prism(vc, [x, H, z], [x, y + 0.02, z], 0.006, 0.006, 4, DARK);
    prism(vc, [x, H, z], [x, H - 0.02, z], 0.05, 0.045, 10, white);
    if (type === 'bulb') {
      prism(vc, [x, y + 0.05, z], [x, y, z], 0.018, 0.02, 8, DARK);
      prism(glow, [x, y, z], [x, y - 0.045, z], 0.016, 0.034, 8, gc); prism(glow, [x, y - 0.045, z], [x, y - 0.09, z], 0.034, 0.004, 8, gc);
      lightY = y - 0.05;
    } else {
      const r0 = type === 'highbay' ? 0.09 : 0.05, r1 = type === 'highbay' ? 0.24 : (f.r || 0.17), hh = type === 'highbay' ? 0.24 : 0.17;
      prism(vc, [x, y, z], [x, y - hh, z], r0, r1, 16, mulc(sc, 0.9), { colB: sc, capA: mulc(sc, 0.9) });
      prism(glow, [x, y - 0.03, z], [x, y - hh, z], r0 * 0.8, r1 - 0.004, 16, mulc(gc, 0.55), { colB: mulc(gc, 0.8), inside: true });
      disc(glow, x, y - hh * 0.55, z, 0, r1 * 0.5, 12, -1, gc, mulc(gc, 0.92));
      lightY = y - hh;
    }
  } else if (type === 'tube' || type === 'strip') {
    const L = (f.len || 1.22) / 2, drop = f.drop ?? 0, y = H - drop, ax = f.rot ? 1 : 0;
    const bx = ax ? L : 0.045, bz = ax ? 0.045 : L, tx = ax ? L - 0.02 : 0.03, tz = ax ? 0.03 : L - 0.02;
    box(vc, WORLD, x - bx, x + bx, y - 0.045, y, z - bz, z + bz, white, { skip: drop ? '' : 't' });
    box(glow, WORLD, x - tx, x + tx, y - 0.068, y - 0.045, z - tz, z + tz, gc, { skip: 't', top: 0.85 });
    if (drop > 0.02) for (const s of [-0.8, 0.8]) prism(vc, [x + (ax ? L * s : 0), H, z + (ax ? 0 : L * s)], [x + (ax ? L * s : 0), y, z + (ax ? 0 : L * s)], 0.004, 0.004, 4, mulc(NICKEL, 0.8));
    lightY = y - 0.07;
  }
  return { type, pos: [x, lightY, z], ceil: H };
}

// ------------------------------------------------------------------ the room
const TRIMS = TRIM;
function resolveWalls(walls, wainscot) {
  const out = {};
  const base = typeof walls === 'string' || walls == null ? (walls || 'paint:#e9e4da') : (walls.all || walls.default || 'paint:#e9e4da');
  for (const id of WALL_IDS) {
    let q = walls && typeof walls === 'object' && walls[id] != null ? walls[id] : base, wn = wainscot || null;
    if (q && typeof q === 'object') { if (q.wainscot !== undefined) wn = q.wainscot; q = q.surface || base; }
    if (wn && wn.walls && !wn.walls.includes(id)) wn = null;
    out[id] = { spec: q, surf: surface(q), wains: wn ? { h: wn.h ?? 0.95, surf: surface(wn.surface || 'beadboard'), cap: wn.cap !== false, capColor: wn.capColor } : null };
  }
  return out;
}

/**
 * Build one room shell. See docs/API-room.md for the full option list.
 * Returns { group, bounds, size, floorY, walls, addOn, station, stations, doors, openings, lightInfo, stats }.
 */
export function buildRoom(opts = {}) {
  const w = opts.w ?? 4, d = opts.d ?? 4, h = opts.h ?? 2.6, time = TIME[opts.time] ? opts.time : 'day', T = TIME[time];
  const wallT = opts.wallT ?? 0.12, extT = opts.extT ?? 0.18, R = rng((opts.seed ?? 1) * 977 + 13);
  const trimHex = TRIMS[opts.trim] || opts.trim || TRIMS.white, trimC = lin(trimHex), trimWhite = lin(TRIMS.white);
  const group = new THREE.Group(); group.name = opts.name || 'room';
  const B = new Buckets(), vc = B.get(vcMat());
  const FR = {
    n: makeFrame([0, 0, -d / 2], [1, 0, 0], [0, 0, 1], w, 1, d), e: makeFrame([w / 2, 0, 0], [0, 0, 1], [-1, 0, 0], d, 1, w),
    s: makeFrame([0, 0, d / 2], [-1, 0, 0], [0, 0, -1], w, -1, d), w: makeFrame([-w / 2, 0, 0], [0, 0, -1], [1, 0, 0], d, -1, w),
  };
  const ceilKind = opts.ceiling === undefined ? 'flat-white' : opts.ceiling || 'none', co = opts.ceilingOpts || {};
  const open = ceilKind === 'open-truss', ridgeZ = (co.ridge || (d >= w ? 'z' : 'x')) === 'z', pitch = co.pitch ?? 0.42;
  const halfSpan = (ridgeZ ? w : d) / 2, rise = open ? pitch * halfSpan : 0;
  const roofAt = (x, z) => h + rise * (1 - Math.abs(ridgeZ ? x : z) / halfSpan);
  const ceilAt = (x, z) => (open ? (co.fixtureY ?? h) : h);

  // ---- openings
  const ops = (opts.openings || []).map((q, i) => {
    const type = OPEN_DEFAULTS[q.type] ? q.type : 'door', D = OPEN_DEFAULTS[type], F = FR[q.wall] || FR.n, wall = FR[q.wall] ? q.wall : 'n';
    const sill = q.sill ?? D.sill, ow = Math.min(q.w ?? D.w, F.len - 0.16);
    const oh = Math.min(q.h ?? D.h, (type === 'garage-door' ? h - 0.24 : h - 0.05) - sill);
    let uc = (q.x || 0) * F.sign; uc = clamp(uc, -F.len / 2 + ow / 2 + 0.08, F.len / 2 - ow / 2 - 0.08);
    const exterior = q.exterior ?? D.exterior, view = q.view ?? (exterior ? time : 'none');
    const style = q.style || (type === 'picture-window' ? 'picture' : 'double-hung');
    return { ...q, i, id: q.id ?? i, type, wall, F, u0: uc - ow / 2, u1: uc + ow / 2, y0: sill, y1: sill + oh, w: ow, h: oh, sill, exterior, view,
      depth: q.depth ?? (exterior ? extT : wallT), cased: q.cased !== false, style,
      beyond: q.beyond ?? (!exterior && view === 'none' && (type === 'door' || type === 'opening') ? 'hall' : 'none') };
  });
  const byWall = { n: [], e: [], s: [], w: [] }; for (const o of ops) byWall[o.wall].push(o);

  // ---- light sources for the bake
  const winLights = [];
  for (const o of ops) {
    if (o.view === 'none' || !TIME[o.view]) continue;
    const VT = TIME[o.view], glassy = o.type === 'window' || o.type === 'picture-window' ? 1 : o.type === 'garage-door' ? ((o.door && o.door.open) || 0) * 0.8 + 0.12 : o.type === 'opening' ? 0.8 : 0.3;
    winLights.push({ p: o.F.pt((o.u0 + o.u1) / 2, (o.y0 + o.y1) / 2, 0), n: o.F.n, area: Math.min(6, o.w * o.h) * glassy, I: VT.win, c: VT.winC });
  }
  const lightsOn = opts.lightsOn !== false;
  const fixSpecs = (opts.ceilingLights || []).map(f => {
    const g = { ...f };
    if (ceilKind === 'drop' && g.type === 'troffer' && g.snap !== false) {                           // snap to the 2 ft grid
      const m = 0.6096, two = g.size === '2x2', sx = (two || !g.rot) ? 0.5 : 0, sz = (two || g.rot) ? 0.5 : 0;
      g.x = (Math.round((g.x || 0) / m - sx) + sx) * m; g.z = (Math.round((g.z || 0) / m - sz) + sz) * m;
    }
    return g;
  });
  const fixLights = fixSpecs.map(f => { const F0 = FIXTURE[f.type] || FIXTURE.recessed; return { p: [f.x || 0, (f.y ?? h) - (f.drop ?? 0) - 0.05, f.z || 0], I: T.fix * F0.k * (lightsOn ? 1 : 0), c: F0.c }; });
  const amb = winLights.length || time !== 'day' ? T.amb : mulc(T.amb, 1.06);
  const bake = makeBake({ amb }, winLights, fixLights);
  const ctx = { opts, w, d, h, T, time, B, group, bake, trimHex, trimC, trimWhite, R, lightsOn, ceilAt, roofAt };

  // ---- floor
  const floorS = surface(opts.floor || 'oak'), floorDirX = (opts.floorDir || (w >= d ? 'x' : 'z')) === 'x';
  const fuv = (x, z) => (floorDirX ? [x / floorS.size[0], -z / floorS.size[1]] : [z / floorS.size[0], x / floorS.size[1]]);
  const ft = [floorS.tint.r, floorS.tint.g, floorS.tint.b];
  const aoFloor = (x, z) => { let a = 1; for (const q of [w / 2 - x, w / 2 + x, d / 2 - z, d / 2 + z]) a *= 1 - 0.2 * Math.exp(-q / 0.16); return a; };
  {
    const g = B.get(floorS.material), xs = cuts(-w / 2, w / 2, [], 0.7), zs = cuts(-d / 2, d / 2, [], 0.7);
    const P = xs.map(x => zs.map(z => { const p = [x, 0, z]; return { p, c: mulc(mulc(ft, bake(p, UP)), aoFloor(x, z)), uv: fuv(x, z) }; }));
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
      const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], e = P[i][j + 1];
      g.quad(a.p, b.p, c.p, e.p, UP, [a.uv, b.uv, c.uv, e.uv], [a.c, b.c, c.c, e.c]);
    }
    for (const o of ops) if (o.sill <= 0.001) {                                                       // thresholds
      const F = o.F, q = [F.pt(o.u0, 0, 0), F.pt(o.u1, 0, 0), F.pt(o.u1, 0, -o.depth), F.pt(o.u0, 0, -o.depth)];
      const c0 = mulc(mulc(ft, bake(F.pt((o.u0 + o.u1) / 2, 0, 0.1), UP)), 0.86), c1 = mulc(c0, o.view !== 'none' ? 1.05 : 0.8);
      g.quad(q[0], q[1], q[2], q[3], UP, q.map(p => fuv(p[0], p[2])), [c0, c0, c1, c1]);
    }
  }

  // ---- walls
  const WS = resolveWalls(opts.walls, opts.wainscot), walls = {};
  const baseOn = opts.baseboard !== false && opts.baseboard !== 0, bb = typeof opts.baseboard === 'object' ? opts.baseboard : {};
  const bbH = bb.h ?? (bb.style === 'cove' ? 0.1 : 0.11), bbC = lin(bb.color ? (TRIMS[bb.color] || bb.color) : bb.style === 'cove' ? '#4a4d50' : trimHex);
  const casingW = opts.casing ?? 0.075;
  for (const id of WALL_IDS) {
    const F = FR[id], L = F.len, W = WS[id], list = byWall[id], S = W.surf, tint = [S.tint.r, S.tint.g, S.tint.b];
    const topAO = open || ceilKind === 'none' ? 0.06 : 0.24;
    const ao = (u, y) => (1 - 0.18 * Math.exp(-y / 0.16)) * (1 - topAO * Math.exp(-(h - y) / 0.3)) * (1 - 0.26 * Math.exp(-(L / 2 - Math.abs(u)) / 0.4));
    const xs = cuts(-L / 2, L / 2, list.flatMap(o => [o.u0, o.u1]), 0.6);
    const ys = cuts(0, h, [...list.flatMap(o => [o.y0, o.y1]), W.wains ? W.wains.h : null], 0.65);
    const V = xs.map(u => ys.map(y => { const p = F.pt(u, y, 0); return { p, l: mulc(bake(p, F.n), ao(u, y)) }; }));
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
      const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
      if (list.some(o => inRect(cx, cy, o))) continue;
      const SS = W.wains && cy < W.wains.h ? W.wains.surf : S, tt = SS === S ? tint : [SS.tint.r, SS.tint.g, SS.tint.b];
      const a = V[i][j], b = V[i + 1][j], c = V[i + 1][j + 1], e = V[i][j + 1], uvw = (u, y) => [(u + L / 2) / SS.size[0], y / SS.size[1]];
      B.get(SS.material).quad(a.p, b.p, c.p, e.p, F.n, [uvw(xs[i], ys[j]), uvw(xs[i + 1], ys[j]), uvw(xs[i + 1], ys[j + 1]), uvw(xs[i], ys[j + 1])], [mulc(tt, a.l), mulc(tt, b.l), mulc(tt, c.l), mulc(tt, e.l)]);
    }
    if (open && !((id === 'n' || id === 's') !== ridgeZ)) {                                           // gable triangle above the plate
      const g = B.get(S.material), n = 8, uvw = (u, y) => [(u + L / 2) / S.size[0], y / S.size[1]];
      for (let i = 0; i < n; i++) {
        const u0 = -L / 2 + L * i / n, u1 = -L / 2 + L * (i + 1) / n, t0 = h + rise * (1 - Math.abs(u0) / (L / 2)), t1 = h + rise * (1 - Math.abs(u1) / (L / 2));
        const cl = y => mulc(tint, mulc(bake(F.pt((u0 + u1) / 2, y, 0), F.n), 0.9 - 0.25 * (y - h) / Math.max(0.1, rise)));
        g.quad(F.pt(u0, h, 0), F.pt(u1, h, 0), F.pt(u1, t1, 0), F.pt(u0, t0, 0), F.n, [uvw(u0, h), uvw(u1, h), uvw(u1, t1), uvw(u0, t0)], [cl(h), cl(h), cl(t1), cl(t0)]);
      }
    }
    const lit = (u, y, k = 1) => { const l = bake(F.pt(u, y, 0.02), F.n); return k * Math.min(1.12, (l[0] + l[1] + l[2]) / 3 + 0.1); };
    // baseboard between floor-level openings
    if (baseOn) {
      const gaps = list.filter(o => o.sill <= 0.001).map(o => [o.u0 - (o.cased && o.type !== 'garage-door' ? casingW : 0), o.u1 + (o.cased && o.type !== 'garage-door' ? casingW : 0)]).sort((a, b) => a[0] - b[0]);
      let u = -L / 2; const segs = [];
      for (const [a, b] of gaps) { if (a > u + 0.02) segs.push([u, a]); u = Math.max(u, b); }
      if (u < L / 2 - 0.02) segs.push([u, L / 2]);
      for (const [a, b] of segs) {
        const k = lit((a + b) / 2, 0.1);
        if (bb.style === 'cove') { box(vc, F, a, b, 0, bbH, 0, 0.004, mulc(bbC, k), { skip: 'bd' }); vc.quad(F.pt(a, 0, 0.018), F.pt(b, 0, 0.018), F.pt(b, 0.022, 0.004), F.pt(a, 0.022, 0.004), [F.n[0] * 0.6, 0.8, F.n[2] * 0.6], null, mulc(bbC, k * 0.9)); }
        else { box(vc, F, a, b, 0, bbH - 0.012, 0, 0.014, mulc(bbC, k), { skip: 'bd', bot: 0.82 }); box(vc, F, a, b, bbH - 0.012, bbH, 0, 0.009, mulc(bbC, k), { skip: 'bd' }); }
      }
    }
    // wainscot cap (chair rail)
    if (W.wains && W.wains.cap) {
      const wh = W.wains.h, cc = lin(W.wains.capColor ? (TRIMS[W.wains.capColor] || W.wains.capColor) : trimHex);
      const gaps = list.filter(o => o.y0 < wh && o.y1 > wh).map(o => [o.u0 - casingW, o.u1 + casingW]).sort((a, b) => a[0] - b[0]);
      let u = -L / 2; const segs = [];
      for (const [a, b] of gaps) { if (a > u + 0.02) segs.push([u, a]); u = Math.max(u, b); }
      if (u < L / 2 - 0.02) segs.push([u, L / 2]);
      for (const [a, b] of segs) box(vc, F, a, b, wh - 0.02, wh + 0.03, 0, 0.022, mulc(cc, lit((a + b) / 2, wh)), { skip: 'b', bot: 0.85 });
    }
    // crown molding
    if (opts.crown && !open && ceilKind !== 'none') {
      const s = typeof opts.crown === 'number' ? opts.crown : 0.085, a = -L / 2, b = L / 2, n = [F.n[0] * 0.7, -0.7, F.n[2] * 0.7], k = lit(0, h - 0.2);
      vc.quad(F.pt(a, h - s, 0), F.pt(b, h - s, 0), F.pt(b, h, s), F.pt(a, h, s), n, null, [mulc(trimC, k), mulc(trimC, k), mulc(trimC, k * 0.8), mulc(trimC, k * 0.8)]);
      box(vc, F, a, b, h - s - 0.014, h - s, 0, 0.012, mulc(trimC, k * 0.95), { skip: 'bt' });
    }
    // outlets
    if (opts.outlets !== false) {
      const n = Math.max(1, Math.round(L / 3.4)), plate = mulc(lin('#e2e0d8'), 1);
      for (let i = 0; i < n; i++) {
        let u = -L / 2 + L * (i + 0.5) / n + R.range(-0.3, 0.3);
        if (list.some(o => u > o.u0 - 0.3 && u < o.u1 + 0.3 && o.y0 < 0.6)) continue;
        const y = W.wains && W.wains.h < 0.5 ? W.wains.h + 0.2 : 0.3, k = lit(u, y);
        box(vc, F, u - 0.035, u + 0.035, y - 0.057, y + 0.057, 0, 0.005, mulc(plate, k), { skip: 'b' });
        for (const dy of [-0.024, 0.024]) {
          vc.quad(F.pt(u - 0.017, y + dy - 0.015, 0.0062), F.pt(u + 0.017, y + dy - 0.015, 0.0062), F.pt(u + 0.017, y + dy + 0.015, 0.0062), F.pt(u - 0.017, y + dy + 0.015, 0.0062), F.n, null, mulc(plate, k * 0.82));
          for (const dx of [-0.007, 0.007]) vc.quad(F.pt(u + dx - 0.0015, y + dy - 0.004, 0.0068), F.pt(u + dx + 0.0015, y + dy - 0.004, 0.0068), F.pt(u + dx + 0.0015, y + dy + 0.008, 0.0068), F.pt(u + dx - 0.0015, y + dy + 0.008, 0.0068), F.n, null, DARK);
        }
      }
      for (const o of list) if (o.type === 'door' && o.sill <= 0.001) {                               // light switch on the latch side
        const sw = String((o.door && o.door.swing) || 'in-left'), latchRight = !sw.includes('right');
        const u = latchRight ? o.u1 + casingW + 0.1 : o.u0 - casingW - 0.1, y = 1.2;
        if (Math.abs(u) > L / 2 - 0.08 || list.some(q => q !== o && u > q.u0 - 0.12 && u < q.u1 + 0.12)) continue;
        const k = lit(u, y);
        box(vc, F, u - 0.035, u + 0.035, y - 0.057, y + 0.057, 0, 0.005, mulc(plate, k), { skip: 'b' });
        box(vc, F, u - 0.005, u + 0.005, y - 0.004, y + 0.016, 0.005, 0.013, mulc(plate, k * 0.92), { skip: 'b' });
      }
    }
    walls[id] = { id, len: L, h, frame: F, spec: W.spec, openings: list, point: (x, y, off = 0) => new THREE.Vector3(...F.pt(x * F.sign, y, off)), normal: new THREE.Vector3(...F.n) };
  }
  ctx.walls = walls;

  // ---- openings: reveals, casings, windows, doors
  const doors = [], glassG = () => B.get(glass(), 2);
  const litAt = (F, u, y, k = 1) => { const l = bake(F.pt(u, y, 0.02), F.n); return k * Math.min(1.12, (l[0] + l[1] + l[2]) / 3 + 0.1); };
  for (const o of ops) {
    const F = o.F, dep = o.depth, um = (o.u0 + o.u1) / 2, isWin = o.type === 'window' || o.type === 'picture-window';
    const W = WS[o.wall], cased = o.cased && o.type !== 'garage-door', k = litAt(F, um, (o.y0 + o.y1) / 2);
    const dstyle = o.door && o.door.style, metalFrame = o.frame === 'steel' || dstyle === 'steel' || dstyle === 'swing' || dstyle === 'glass';
    const fc = lin(o.frameColor ? (TRIMS[o.frameColor] || o.frameColor) : metalFrame ? '#7d8286' : trimHex), cw = metalFrame ? 0.05 : casingW;
    const bright = o.view !== 'none' && TIME[o.view] ? (o.view === 'night' ? 0.55 : 1.02) : 0.72;
    // reveals (through the wall thickness)
    const rv = (a, b, c, e, n, ua, ub) => {
      if (cased) vc.quad(a, b, c, e, n, null, [mulc(fc, k * 0.95), mulc(fc, k * bright), mulc(fc, k * bright), mulc(fc, k * 0.95)]);
      else { const S = W.surf, t = [S.tint.r, S.tint.g, S.tint.b]; B.get(S.material).quad(a, b, c, e, n, [[0, ua / S.size[1]], [dep / S.size[0], ua / S.size[1]], [dep / S.size[0], ub / S.size[1]], [0, ub / S.size[1]]], [mulc(t, k * 0.9), mulc(t, k * bright * 0.9), mulc(t, k * bright * 0.9), mulc(t, k * 0.9)]); }
    };
    rv(F.pt(o.u0, o.y0, 0), F.pt(o.u0, o.y0, -dep), F.pt(o.u0, o.y1, -dep), F.pt(o.u0, o.y1, 0), F.u, o.y0, o.y1);
    rv(F.pt(o.u1, o.y0, 0), F.pt(o.u1, o.y0, -dep), F.pt(o.u1, o.y1, -dep), F.pt(o.u1, o.y1, 0), F.nu, o.y0, o.y1);
    rv(F.pt(o.u0, o.y1, 0), F.pt(o.u0, o.y1, -dep), F.pt(o.u1, o.y1, -dep), F.pt(o.u1, o.y1, 0), DOWN, o.u0, o.u1);
    if (o.y0 > 0.001) rv(F.pt(o.u0, o.y0, 0), F.pt(o.u0, o.y0, -dep), F.pt(o.u1, o.y0, -dep), F.pt(o.u1, o.y0, 0), UP, o.u0, o.u1);
    // casing
    if (cased) {
      const c = mulc(fc, k), pr = metalFrame ? 0.012 : 0.018;
      box(vc, F, o.u0 - cw, o.u0, o.y0, o.y1, 0, pr, c, { skip: 'bd' }); box(vc, F, o.u1, o.u1 + cw, o.y0, o.y1, 0, pr, c, { skip: 'bd' });
      box(vc, F, o.u0 - cw, o.u1 + cw, o.y1, o.y1 + cw, 0, pr + (metalFrame ? 0 : 0.003), c, { skip: 'b' });
      if (o.y0 > 0.001 && isWin) {
        box(vc, F, o.u0 - cw - 0.02, o.u1 + cw + 0.02, o.y0 - 0.028, o.y0, 0, 0.05, mulc(c, 1.03), { skip: 'b', bot: 0.8 });
        box(vc, F, o.u0 - cw, o.u1 + cw, o.y0 - 0.1, o.y0 - 0.028, 0, 0.014, mulc(c, 0.97), { skip: 'bt' });
      } else if (o.y0 > 0.001) box(vc, F, o.u0 - cw, o.u1 + cw, o.y0 - cw, o.y0, 0, pr, c, { skip: 'b' });
    }
    if (isWin || o.glazed) {
      const ft = o.type === 'picture-window' ? 0.05 : 0.045, oc = -dep * 0.55, a = oc - 0.03, b = oc + 0.03, wc = mulc(fc, k * (bright > 1 ? 0.97 : 0.85));
      box(vc, F, o.u0, o.u0 + ft, o.y0, o.y1, a, b, wc, { skip: 'ltd' }); box(vc, F, o.u1 - ft, o.u1, o.y0, o.y1, a, b, wc, { skip: 'rtd' });
      box(vc, F, o.u0 + ft, o.u1 - ft, o.y1 - ft, o.y1, a, b, wc, { skip: 'tlr' }); box(vc, F, o.u0 + ft, o.u1 - ft, o.y0, o.y0 + ft, a, b, wc, { skip: 'dlr' });
      const ia = o.u0 + ft, ib = o.u1 - ft, ja = o.y0 + ft, jb = o.y1 - ft, bar = (x0, x1, y0, y1, t = 0.022) => box(vc, F, x0, x1, y0, y1, oc - t, oc + t, wc, {});
      const st = o.style;
      if (st === 'double-hung') bar(ia, ib, (ja + jb) / 2 - 0.02, (ja + jb) / 2 + 0.02, 0.028);
      if (st === 'casement' || st === 'slider') bar((ia + ib) / 2 - 0.022, (ia + ib) / 2 + 0.022, ja, jb, 0.028);
      if (st === 'picture') { const n = o.panes ?? Math.max(1, Math.round(o.w / 0.95)); for (let i = 1; i < n; i++) { const x = ia + (ib - ia) * i / n; bar(x - 0.022, x + 0.022, ja, jb, 0.028); } }
      const grid = o.grid || (st === 'grid' ? [2, 3] : null);
      if (grid) { for (let i = 1; i < grid[0]; i++) { const x = ia + (ib - ia) * i / grid[0]; bar(x - 0.009, x + 0.009, ja, jb, 0.01); } for (let j = 1; j < grid[1]; j++) { const y = ja + (jb - ja) * j / grid[1]; bar(ia, ib, y - 0.009, y + 0.009, 0.01); } }
      const gm = o.frosted ? B.get(glass({ frosted: true }), 2) : glassG();
      gm.quad(F.pt(ia, ja, oc), F.pt(ib, ja, oc), F.pt(ib, jb, oc), F.pt(ia, jb, oc), F.n, [[0, 0], [1, 0], [1, 1], [0, 1]], o.frosted ? mulc([1, 1, 1], o.view === 'night' ? 0.25 : 1) : [1, 1, 1]);
    }
    if (o.type === 'door') doors.push(makeDoor(ctx, F, o));
    if (o.type === 'garage-door') doors.push(makeOverheadDoor(ctx, F, o));
    // dim stub of the next space, so an interior door or pass-through never opens onto nothing
    if (o.beyond === 'hall') {
      const S = W.surf, t = mulc([S.tint.r, S.tint.g, S.tint.b], 0.92), g = B.get(S.material), D = o.beyondDepth ?? 1.5, a = o.u0 - 0.35, b = o.u1 + 0.35, top = Math.min(h, o.y1 + 0.35), bot = o.y0 > 0.001 ? 0 : 0;
      const near = 0.5 * k, far = 0.36 * k, uvw = (u, y) => [u / S.size[0], y / S.size[1]];
      const P = (u, y, off) => F.pt(u, y, -dep - off);
      g.quad(P(a, bot, D), P(b, bot, D), P(b, top, D), P(a, top, D), F.n, [uvw(a, bot), uvw(b, bot), uvw(b, top), uvw(a, top)], [mulc(t, far * 0.9), mulc(t, far * 0.9), mulc(t, far), mulc(t, far)]);
      g.quad(P(a, bot, 0), P(a, bot, D), P(a, top, D), P(a, top, 0), F.u, [uvw(0, bot), uvw(D, bot), uvw(D, top), uvw(0, top)], [mulc(t, near), mulc(t, far), mulc(t, far), mulc(t, near)]);
      g.quad(P(b, bot, 0), P(b, bot, D), P(b, top, D), P(b, top, 0), F.nu, [uvw(0, bot), uvw(D, bot), uvw(D, top), uvw(0, top)], [mulc(t, near), mulc(t, far), mulc(t, far), mulc(t, near)]);
      g.quad(P(a, top, 0), P(a, top, D), P(b, top, D), P(b, top, 0), DOWN, null, mulc(t, far * 0.9));
      const q = [P(a, bot, 0), P(b, bot, 0), P(b, bot, D), P(a, bot, D)];
      B.get(floorS.material).quad(q[0], q[1], q[2], q[3], UP, q.map(p => fuv(p[0], p[2])), [mulc(ft, near), mulc(ft, near), mulc(ft, far), mulc(ft, far)]);
    }
  }

  // ---- ceiling
  const ceilGrid = (S, y, shade) => {
    const g = B.get(S.material), t = [S.tint.r, S.tint.g, S.tint.b], xs = cuts(-w / 2, w / 2, [], 0.7, [0.1, 0.3, 0.65]), zs = cuts(-d / 2, d / 2, [], 0.7, [0.1, 0.3, 0.65]);
    const aoC = (x, z) => { let a = 1; for (const q of [w / 2 - x, w / 2 + x, d / 2 - z, d / 2 + z]) a *= 1 - 0.2 * Math.exp(-q / 0.26); return a; };
    const P = xs.map(x => zs.map(z => { const p = [x, y, z]; return { p, c: mulc(mulc(t, bake(p, DOWN)), aoC(x, z) * shade), uv: [x / S.size[0], z / S.size[1]] }; }));
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) { const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], e = P[i][j + 1]; g.quad(a.p, b.p, c.p, e.p, DOWN, [a.uv, b.uv, c.uv, e.uv], [a.c, b.c, c.c, e.c]); }
  };
  const CEIL = { 'flat-white': 'flat-white', flat: 'flat-white', popcorn: 'ceiling-popcorn', drop: 'ceiling-drop', plank: 'paneling' };
  if (ceilKind === 'open-truss') {
    const S = surface(co.deck || 'plywood'), g = B.get(S.material), t = [S.tint.r, S.tint.g, S.tint.b], len = ridgeZ ? d : w, n = Math.max(2, Math.round(len / 1.5));
    const slope = Math.hypot(halfSpan, rise), heavy = !!co.heavy, wood = lin(co.color || '#8b7156');
    const P3 = (a, yy, l) => (ridgeZ ? [a, yy, l] : [l, yy, a]);
    for (const sgn of [-1, 1]) for (let i = 0; i < n; i++) {
      const l0 = -len / 2 + len * i / n, l1 = -len / 2 + len * (i + 1) / n, nn = ridgeZ ? [-sgn * pitch, -1, 0] : [0, -1, -sgn * pitch], nl = Math.hypot(pitch, 1);
      const nrm = [nn[0] / nl, nn[1] / nl, nn[2] / nl], c = l => mulc(t, mulc(bake(P3(sgn * halfSpan * 0.5, h + rise * 0.5, l), DOWN), 1));
      g.quad(P3(sgn * halfSpan, h, l0), P3(sgn * halfSpan, h, l1), P3(0, h + rise, l1), P3(0, h + rise, l0), nrm,
        [[l0 / S.size[0], 0], [l1 / S.size[0], 0], [l1 / S.size[0], slope / S.size[1]], [l0 / S.size[0], slope / S.size[1]]], [mulc(c(l0), 0.8), mulc(c(l1), 0.8), mulc(c(l1), 0.58), mulc(c(l0), 0.58)]);
    }
    const sp = co.spacing ?? (heavy ? 2.4 : 1.22), nt = Math.max(1, Math.round(len / sp)), r = heavy ? 0.09 : 0.07, s1 = heavy ? 0.75 : 0.32, o1 = { flat: true, rot45: true, s1 };
    for (let i = 0; i <= nt; i++) {
      const l = clamp(-len / 2 + len * i / nt, -len / 2 + r * s1 + 0.01, len / 2 - r * s1 - 0.01), kk = (bake(P3(0, h, l), DOWN)[1]) * 0.92, c = mulc(wood, kk), c2 = mulc(wood, kk * 0.7);
      prism(vc, P3(-halfSpan, h + r, l), P3(halfSpan, h + r, l), r, r, 4, c, o1);
      for (const sgn of [-1, 1]) {
        prism(vc, P3(sgn * halfSpan, h + r * 0.4, l), P3(0, h + rise - r * 1.1, l), r, r, 4, c, { ...o1, colB: c2 });
        prism(vc, P3(0, h + r * 2, l), P3(sgn * halfSpan * 0.5, h + rise * 0.5 - r, l), r * 0.8, r * 0.8, 4, c, { ...o1, colB: c2 });
      }
      prism(vc, P3(0, h + r * 2, l), P3(0, h + rise - r, l), r * 0.8, r * 0.8, 4, c, { flat: true, rot45: true, s2: s1, colB: c2 });
    }
  } else if (ceilKind === 'open-joist') {
    ceilGrid(surface(co.deck || 'corrugated:#dfe2e1'), h, 0.84);
    const longX = w >= d, len = longX ? w : d, span = (longX ? d : w) / 2, sp = co.spacing ?? 1.8, n = Math.max(1, Math.round(len / sp)), dp = co.depth ?? 0.42, col = lin(co.color || '#c3c6c5');
    const P3 = (a, yy, l) => (longX ? [l, yy, a] : [a, yy, l]);
    const beam = (l, depth, half, fw) => {
      const kk = bake(P3(0, h - depth, l), DOWN)[1] * 0.86, c = mulc(col, kk), c2 = mulc(col, kk * 0.7), Fb = longX ? makeFrame([l, 0, 0], [0, 0, 1], [1, 0, 0]) : makeFrame([0, 0, l], [1, 0, 0], [0, 0, 1]);
      box(vc, Fb, -half, half, h - depth, h - depth + 0.016, -fw, fw, c, {}); box(vc, Fb, -half, half, h - depth + 0.016, h, -0.007, 0.007, c, { skip: 'td', top: 0.7 });
      void c2;
    };
    for (let i = 0; i < n; i++) beam(-len / 2 + len * (i + 0.5) / n, dp, span, 0.06);
    if (co.girder !== false) { const Fg = longX ? makeFrame([0, 0, 0], [1, 0, 0], [0, 0, 1]) : makeFrame([0, 0, 0], [0, 0, 1], [1, 0, 0]), c = mulc(col, 0.72); box(vc, Fg, -len / 2, len / 2, h - dp - 0.16, h - dp - 0.14, -0.09, 0.09, c, {}); box(vc, Fg, -len / 2, len / 2, h - dp - 0.14, h - dp, -0.008, 0.008, mulc(c, 0.9), { skip: 'td' }); }
  } else if (ceilKind !== 'none') {
    ceilGrid(surface(CEIL[ceilKind] || ceilKind), h, 1.1);
  }

  // ---- fixtures + fake light decals
  const fixtures = fixSpecs.map(f => addFixture(ctx, f));
  const dg = B.get(decalMat(), 1);
  const decal = (kind, P, n, col) => { const r = POOL_UV[kind]; dg.quad(P[0], P[1], P[2], P[3], n, [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]], col); };
  if (opts.pools !== false && lightsOn) for (const f of fixtures) {
    const K = FIXTURE[f.type] || FIXTURE.recessed, [x, y, z] = f.pos, c = mulc(K.c, T.pool * Math.min(1.6, K.k));
    if (f.type !== 'troffer' && f.type !== 'tube' && f.type !== 'strip') {
      const r = clamp(y * 0.55, 0.7, 2.4), e = 0.006, x0 = Math.max(-w / 2, x - r), x1 = Math.min(w / 2, x + r), z0 = Math.max(-d / 2, z - r), z1 = Math.min(d / 2, z + r);
      const R4 = POOL_UV.round, uu = v => R4[0] + (R4[2] - R4[0]) * ((v - (x - r)) / (2 * r)), vv = v => R4[1] + (R4[3] - R4[1]) * ((v - (z - r)) / (2 * r));
      dg.quad([x0, e, z0], [x1, e, z0], [x1, e, z1], [x0, e, z1], UP, [[uu(x0), vv(z0)], [uu(x1), vv(z0)], [uu(x1), vv(z1)], [uu(x0), vv(z1)]], c);
    }
    if (f.type === 'flush' || f.type === 'pendant' || f.type === 'bulb') {
      const r = f.type === 'flush' ? 0.8 : 0.6, yy = f.ceil - 0.004, cc = mulc(c, f.type === 'flush' ? 1.6 : 0.8);
      if (!open && Math.abs(x) + r < w / 2 && Math.abs(z) + r < d / 2) decal('round', [[x - r, yy, z - r], [x + r, yy, z - r], [x + r, yy, z + r], [x - r, yy, z + r]], DOWN, cc);
    }
    if (f.type === 'recessed' || f.type === 'pendant') for (const id of WALL_IDS) {
      const F = FR[id], dist = id === 'n' ? z + d / 2 : id === 's' ? d / 2 - z : id === 'e' ? w / 2 - x : x + w / 2;
      if (dist > 1.15 || dist < 0.15) continue;
      const u = (id === 'n' || id === 's' ? x : z) * F.sign, hw = 0.35 + dist * 0.75, top = Math.min(h - 0.03, y - dist * 0.35), bot = Math.max(0.15, top - 1.2 - dist * 0.8);
      if (Math.abs(u) + hw > F.len / 2 || byWall[id].some(o => u + hw > o.u0 - 0.1 && u - hw < o.u1 + 0.1 && top > o.y0 && bot < o.y1 + 0.1)) continue;
      decal('scallop', [F.pt(u - hw, bot, 0.004), F.pt(u + hw, bot, 0.004), F.pt(u + hw, top, 0.004), F.pt(u - hw, top, 0.004)], F.n, mulc(K.c, T.scallop / Math.max(0.2, T.pool) * T.pool * (1.25 - dist * 0.7)));
    }
  }
  // sun patches on the floor under day / dusk windows
  const mainWin = ops.find(o => (o.type === 'window' || o.type === 'picture-window') && o.view !== 'none') || ops.find(o => o.view !== 'none' && TIME[o.view]);
  const sunWall = opts.sunWall || (mainWin ? mainWin.wall : 'n'), SF = FR[sunWall], az = (opts.sunAz ?? 24) * Math.PI / 180;
  if (opts.sun !== false) for (const o of byWall[sunWall]) {
    const VT = TIME[o.view]; if (!VT || !VT.sun || !(o.type === 'window' || o.type === 'picture-window' || o.type === 'opening' || (o.type === 'garage-door' && o.door && o.door.open > 0.6))) continue;
    const el = (opts.sunEl ?? VT.el) * Math.PI / 180, dn = Math.cos(az) / Math.tan(el), du = Math.sin(az) / Math.tan(el);
    const top = o.type === 'garage-door' ? o.y1 : o.y1 - 0.03, botY = o.y0 + 0.03;
    let lim = 1; for (const [u, y] of [[o.u0, top], [o.u1, top]]) { const tn = y * dn, tu = u + y * du; lim = Math.min(lim, (SF.span - 0.06) / Math.max(1e-3, tn)); if (Math.abs(tu) > SF.len / 2 - 0.05) lim = Math.min(lim, (SF.len / 2 - 0.05 - Math.abs(u)) / Math.max(1e-3, Math.abs(y * du))); }
    lim = Math.max(0.05, lim);
    const fp = (u, y) => SF.pt(u + y * du * lim, 0.007, y * dn * lim), c = mulc(VT.sunC, VT.sun);
    decal('window', [fp(o.u0, botY), fp(o.u1, botY), fp(o.u1, top), fp(o.u0, top)], UP, c);
  }

  // ---- outside view boxes (one per wall that has exterior glazing)
  const viewDist = opts.viewDist ?? 8, viewKind = opts.viewKind || 'suburb', vm = opts.viewMargin ?? 2;
  for (const id of WALL_IDS) {
    const list = byWall[id].filter(o => o.view !== 'none' && TIME[o.view]); if (!list.length) continue;
    const F = FR[id], g = B.get(viewMat(list[0].view, list[0].viewKind || viewKind)), a = -F.len / 2 - vm, b = F.len / 2 + vm, o0 = -Math.max(...list.map(o => o.depth)) - 0.03, o1 = -viewDist;
    const yb = opts.viewGround ?? -0.3, eye = 1.6, yt = eye + (1 - VIEW_HORIZON) * 12 - 0.2, vAt = y => clamp(VIEW_HORIZON + (y - eye) / 12, 0.012, 0.988), off = R(), W1 = [1, 1, 1];
    const U = s => off + s / 24, D = o0 - o1, L = b - a;
    g.quad(F.pt(a, yb, o0), F.pt(a, yb, o1), F.pt(a, yt, o1), F.pt(a, yt, o0), F.u, [[U(0), vAt(yb)], [U(D), vAt(yb)], [U(D), vAt(yt)], [U(0), vAt(yt)]], W1);
    g.quad(F.pt(a, yb, o1), F.pt(b, yb, o1), F.pt(b, yt, o1), F.pt(a, yt, o1), F.n, [[U(D), vAt(yb)], [U(D + L), vAt(yb)], [U(D + L), vAt(yt)], [U(D), vAt(yt)]], W1);
    g.quad(F.pt(b, yb, o1), F.pt(b, yb, o0), F.pt(b, yt, o0), F.pt(b, yt, o1), F.nu, [[U(D + L), vAt(yb)], [U(2 * D + L), vAt(yb)], [U(2 * D + L), vAt(yt)], [U(D + L), vAt(yt)]], W1);
    g.quad(F.pt(a, yt, o0), F.pt(b, yt, o0), F.pt(b, yt, o1), F.pt(a, yt, o1), DOWN, [[U(D), 0.988], [U(D + L), 0.988], [U(D + L), 0.988], [U(D), 0.988]], W1);
    g.quad(F.pt(a, yb, o0), F.pt(b, yb, o0), F.pt(b, yb, o1), F.pt(a, yb, o1), UP, [[U(D), 0.02], [U(D + L), 0.02], [U(D + L), vAt(yb)], [U(D), vAt(yb)]], W1);
  }

  B.addTo(group);

  // ---- result
  const sp = [-SF.n[0] * 6 + SF.u[0] * -3 * Math.sign(Math.sin(az) || 1), 7, -SF.n[2] * 6 + SF.u[2] * -3 * Math.sign(Math.sin(az) || 1)];
  const sun = time === 'night' ? T.light.sun : [sp[0], time === 'dusk' ? 3 : 7, sp[2]];
  const station = (x, z, lookX, lookZ) => {
    const p = new THREE.Vector3(x, 0, z).applyMatrix4(group.matrixWorld), l = new THREE.Vector3(lookX ?? 0, 0, lookZ ?? 0).applyMatrix4(group.matrixWorld);
    return { pos: [p.x, p.y, p.z], yaw: Math.atan2(-(l.x - p.x), -(l.z - p.z)) };
  };
  let tris = 0, calls = 0; group.traverse(m => { if (m.isMesh) { calls++; tris += m.geometry.index.count / 3; } });
  const room = {
    group, name: group.name, size: { w, d, h }, floorY: 0, bounds: new THREE.Box3(new THREE.Vector3(-w / 2, 0, -d / 2), new THREE.Vector3(w / 2, h, d / 2)),
    walls, doors, openings: ops.map(o => ({ id: o.id, wall: o.wall, type: o.type, x: (o.u0 + o.u1) / 2 * o.F.sign, w: o.w, h: o.h, sill: o.sill, view: o.view })),
    /** Put `object` on a wall: its local +Z will face into the room, origin at (x along the wall in room coords, y up, off from the wall). */
    addOn(wall, object, x = 0, y = 1.5, off = 0.002) {
      const F = FR[wall] || FR.n; object.position.set(...F.pt(x * F.sign, y, off)); object.rotation.set(0, Math.atan2(F.n[0], F.n[2]), 0); group.add(object); return object;
    },
    /** Station { pos, yaw } standing at room point (x, z) looking toward room point (lookX, lookZ), in world space (call after placing the group). */
    station,
    get stations() {
      group.updateMatrixWorld(true);
      const s = { center: station(0, 0, 0, -1) }, dr = ops.find(o => o.type === 'door'), wn = ops.find(o => o.type === 'window' || o.type === 'picture-window');
      if (dr) { const p = dr.F.pt((dr.u0 + dr.u1) / 2, 0, 0.9); s.door = station(p[0], p[2], 0, 0); }
      if (wn) { const p = wn.F.pt((wn.u0 + wn.u1) / 2, 0, 1.2), q = wn.F.pt((wn.u0 + wn.u1) / 2, 0, 0); s.window = station(p[0], p[2], q[0], q[2]); }
      return s;
    },
    lightInfo: {
      time, light: { ...T.light, sun }, background: T.background,
      fixtures: fixtures.map(f => ({ type: f.type, pos: f.pos.slice() })),
      windows: winLights.map(s => ({ pos: s.p.slice(), normal: s.n.slice(), area: s.area })),
    },
    stats: { calls, tris },
  };
  return room;
}

// ------------------------------------------------------------------ presets
const D = (o = {}) => ({ type: 'door', ...o });
const grid = (w, d, nx, nz, type, extra = {}) => { const out = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) out.push({ type, x: -w / 2 + w * (i + 0.5) / nx, z: -d / 2 + d * (j + 0.5) / nz, ...extra }); return out; };
/**
 * Preset room recipes: PRESETS[name](overrides) -> buildRoom options. Sizes are typical real interiors (w x d x h, meters).
 * Every preset accepts { w, d, h, time, seed, openings, ... } overrides (openings replaces the default list).
 */
export const PRESETS = {
  bedroom: o => ({ w: 3.6, d: 3.9, h: 2.5, floor: 'carpet-beige', walls: 'paint:#dcd6ca', ceiling: 'flat-white',
    openings: [{ wall: 'n', type: 'window', x: 0, w: 1.2, h: 1.3, sill: 0.8 }, { wall: 's', type: 'door', x: 1.1, door: { style: 'panel', swing: 'in-right' } }],
    ceilingLights: [{ type: 'flush', x: 0, z: 0 }] }),
  'living-room': o => ({ w: 5.4, d: 4.6, h: 2.6, floor: 'oak', walls: 'paint:#e3ddd0', crown: true, ceiling: 'flat-white',
    openings: [{ wall: 'n', type: 'picture-window', x: -0.4, w: 2.4, h: 1.5, sill: 0.55 }, { wall: 'e', type: 'window', x: 0.3 }, { wall: 'w', type: 'opening', x: 1.2, w: 1.2 }, { wall: 's', type: 'door', x: -1.6, door: { style: 'exterior', swing: 'in-left' }, exterior: true, view: 'none' }],
    ceilingLights: [{ type: 'recessed', x: -1.6, z: -1.1 }, { type: 'recessed', x: 1.6, z: -1.1 }, { type: 'recessed', x: -1.6, z: 1.1 }, { type: 'recessed', x: 1.6, z: 1.1 }] }),
  kitchen: o => ({ w: 4.2, d: 3.6, h: 2.6, floor: 'tile-floor', walls: 'paint:#e8e2d2', crown: false, ceiling: 'flat-white',
    openings: [{ wall: 'n', type: 'window', x: 0.4, w: 1.1, h: 1.0, sill: 1.07, style: 'slider' }, { wall: 'w', type: 'opening', x: 0.6, w: 1.0 }, { wall: 's', type: 'door', x: 1.3, door: { style: 'six-panel', swing: 'in-right' } }],
    ceilingLights: [{ type: 'recessed', x: -1.1, z: -0.9 }, { type: 'recessed', x: 1.1, z: -0.9 }, { type: 'recessed', x: -1.1, z: 0.9 }, { type: 'recessed', x: 1.1, z: 0.9 }, { type: 'pendant', x: 0, z: 0.25, drop: 0.75 }] }),
  bathroom: o => ({ w: 2.4, d: 2.8, h: 2.5, floor: 'tile-bath', walls: 'paint:#e2e3dd', wainscot: { surface: 'tile-subway', h: 1.2, capColor: '#e6e6e0' }, ceiling: 'flat-white',
    baseboard: { color: '#e6e6e0', h: 0.08 }, outlets: false,
    openings: [{ wall: 'n', type: 'window', x: 0.5, w: 0.7, h: 0.6, sill: 1.5, frosted: true, style: 'casement' }, { wall: 's', type: 'door', x: -0.6, w: 0.76, door: { style: 'panel', swing: 'in-left' } }],
    ceilingLights: [{ type: 'flush', x: 0, z: 0 }] }),
  hallway: o => ({ w: 1.2, d: 5.0, h: 2.5, floor: 'oak', walls: 'paint:#e3ddd0', ceiling: 'flat-white', outlets: false,
    openings: [{ wall: 'e', type: 'door', x: -1.2, door: { style: 'panel', swing: 'out-right' } }, { wall: 'w', type: 'door', x: 0.8, door: { style: 'panel', swing: 'out-left' } }, { wall: 'n', type: 'opening', x: 0, w: 0.9 }, { wall: 's', type: 'opening', x: 0, w: 0.9 }],
    ceilingLights: [{ type: 'flush', x: 0, z: -1.2 }, { type: 'flush', x: 0, z: 1.2 }] }),
  garage: o => ({ w: 6.4, d: 6.8, h: 2.75, floor: 'concrete-raw', walls: 'paint:#d9d6cd', ceiling: 'flat-white', crown: false, trim: 'gray',
    baseboard: false, wallT: 0.14,
    openings: [{ wall: 's', type: 'garage-door', x: 0, w: 4.9, h: 2.13, door: { open: 0 } }, { wall: 'n', type: 'door', x: 2.2, door: { style: 'flush', swing: 'in-right' }, view: 'none' }, { wall: 'e', type: 'window', x: -1.2, w: 0.9, h: 0.9, sill: 1.2, style: 'slider' }],
    ceilingLights: [{ type: 'tube', x: -1.5, z: -0.6, len: 1.22 }, { type: 'tube', x: 1.5, z: -0.6, len: 1.22 }, { type: 'bulb', x: 0, z: 2.4, drop: 0.12 }] }),
  'apparatus-bay': o => ({ w: 14, d: 11, h: 5.6, floor: 'concrete-polished', walls: { all: 'cinder-block-cream', n: 'cinder-block-cream', s: 'cinder-block-cream' }, ceiling: 'open-joist',
    ceilingOpts: { deck: 'corrugated:#d9dcdb', spacing: 1.85, depth: 0.5, color: '#c9ccca' }, baseboard: false, outlets: true, trim: 'steel', wallT: 0.2, extT: 0.25,
    openings: [{ wall: 's', type: 'garage-door', x: -3.4, w: 4.3, h: 4.3, door: { windows: true, color: '#e2e1da' } }, { wall: 's', type: 'garage-door', x: 3.4, w: 4.3, h: 4.3, door: { windows: true, color: '#e2e1da' } },
      { wall: 'n', type: 'garage-door', x: -3.4, w: 4.3, h: 4.3, door: { windows: true, color: '#e2e1da' } }, { wall: 'n', type: 'garage-door', x: 3.4, w: 4.3, h: 4.3, door: { windows: true, color: '#e2e1da' } },
      { wall: 'w', type: 'door', x: -2.5, door: { style: 'steel', swing: 'in-left' } }, { wall: 'w', type: 'door', x: 2.5, door: { style: 'steel', swing: 'in-right' } }, { wall: 'e', type: 'window', x: 0, w: 2.4, h: 1.2, sill: 1.5, style: 'picture', frame: 'steel' }],
    ceilingLights: grid(14, 11, 3, 3, 'highbay'), viewKind: 'suburb' }),
  dayroom: o => ({ w: 7.2, d: 6.0, h: 2.75, floor: 'vinyl-school', walls: { all: 'cinder-block-cream', s: 'paint:#d8d2c0' }, wainscot: null, ceiling: 'drop',
    baseboard: { style: 'cove', color: '#4d4a46' },
    openings: [{ wall: 'n', type: 'window', x: -1.8, w: 1.2, h: 1.4, sill: 0.9, style: 'slider', frame: 'steel' }, { wall: 'n', type: 'window', x: 1.8, w: 1.2, h: 1.4, sill: 0.9, style: 'slider', frame: 'steel' },
      { wall: 's', type: 'door', x: -2.4, door: { style: 'flush-lite', swing: 'in-left' } }, { wall: 'e', type: 'opening', x: 1.6, w: 1.5 }],
    ceilingLights: grid(7.2, 6, 3, 2, 'troffer') }),
  'operating-room': o => ({ w: 6.6, d: 6.6, h: 3.05, floor: 'vinyl-hospital', walls: 'paint:#c9d9d1', ceiling: 'drop', trim: 'steel',
    baseboard: { style: 'cove', color: '#8c979a', h: 0.15 }, outlets: true,
    openings: [{ wall: 's', type: 'door', x: 0, w: 1.8, door: { style: 'swing', leaves: 2, swing: 'in' } }, { wall: 'w', type: 'door', x: -2, w: 0.92, door: { style: 'flush-lite', swing: 'in-left' } }],
    ceilingLights: [...grid(6.6, 6.6, 2, 2, 'troffer', { size: '2x2' }).map(f => ({ ...f, x: f.x * 1.15, z: f.z * 1.15 })), { type: 'troffer', x: 0, z: -2.7, rot: true }, { type: 'troffer', x: 0, z: 2.7, rot: true }] }),
  'scrub-corridor': o => ({ w: 2.4, d: 9.0, h: 2.75, floor: 'vinyl-hospital', walls: { all: 'paint:#dfe3df', e: { surface: 'paint:#dfe3df', wainscot: { surface: 'paint:#b8c9c4', h: 1.0, capColor: '#9aa3a6' } } }, ceiling: 'drop', trim: 'steel',
    baseboard: { style: 'cove', color: '#8c979a', h: 0.12 }, outlets: false,
    openings: [{ wall: 'n', type: 'door', x: 0, w: 1.8, door: { style: 'swing', leaves: 2 } }, { wall: 's', type: 'door', x: 0, w: 1.8, door: { style: 'swing', leaves: 2 } }, { wall: 'w', type: 'door', x: -2.2, door: { style: 'flush-lite', swing: 'out-left' } }, { wall: 'w', type: 'door', x: 2.2, door: { style: 'flush-lite', swing: 'out-right' } }],
    ceilingLights: [-3.05, -1.22, 0.61, 2.44].map(z => ({ type: 'troffer', x: 0, z, rot: true })) }),
  classroom: o => ({ w: 9.0, d: 7.6, h: 3.0, floor: 'vinyl-school', walls: { all: 'cinder-block-cream', s: 'paint:#e4dfcf' }, ceiling: 'drop', trim: 'wood',
    baseboard: { style: 'cove', color: '#5a564f' },
    openings: [{ wall: 'w', type: 'picture-window', x: -1.2, w: 5.2, h: 1.6, sill: 0.9, panes: 4, frame: 'steel' }, { wall: 'e', type: 'door', x: 2.6, door: { style: 'flush-lite', swing: 'in-right' } }],
    ceilingLights: grid(9, 7.6, 3, 3, 'troffer') }),
  'exam-room': o => ({ w: 3.3, d: 3.1, h: 2.75, floor: 'vinyl-hospital', walls: 'paint:#e2e0d6', ceiling: 'drop', trim: 'wood',
    baseboard: { style: 'cove', color: '#6a6c6a' },
    openings: [{ wall: 's', type: 'door', x: 0.9, door: { style: 'flush', swing: 'in-right' } }, { wall: 'n', type: 'window', x: -0.6, w: 0.9, h: 1.1, sill: 1.1, style: 'slider', frosted: false }],
    ceilingLights: [{ type: 'troffer', x: 0, z: 0, rot: true }] }),
  'restaurant-kitchen': o => ({ w: 7.5, d: 5.8, h: 3.0, floor: 'tile-quarry', walls: 'frp', ceiling: 'drop', trim: 'steel',
    baseboard: { style: 'cove', color: '#6b5048', h: 0.15 }, outlets: false,
    openings: [{ wall: 's', type: 'door', x: -2.4, w: 0.9, door: { style: 'swing', swing: 'in-left' } }, { wall: 's', type: 'opening', x: 1.2, w: 1.8, h: 0.75, sill: 1.15, beyond: 'hall' }, { wall: 'n', type: 'door', x: 2.8, door: { style: 'steel', swing: 'in-right' } }],
    ceilingLights: grid(7.5, 5.8, 3, 2, 'troffer') }),
  'dining-room': o => ({ w: 9.5, d: 7.5, h: 3.1, floor: 'walnut', walls: 'wallpaper-linen', wainscot: { surface: 'paneling', h: 1.0, capColor: 'wood' }, trim: 'wood', crown: 0.1, ceiling: 'flat-white', time: 'dusk',
    openings: [{ wall: 'n', type: 'picture-window', x: -2.4, w: 2.4, h: 1.8, sill: 0.6, view: 'dusk', viewKind: 'city' }, { wall: 'n', type: 'picture-window', x: 2.0, w: 2.4, h: 1.8, sill: 0.6, view: 'dusk', viewKind: 'city' },
      { wall: 's', type: 'door', x: 3.0, w: 0.9, door: { style: 'swing', swing: 'in-right', color: '#5b4330' } }, { wall: 'e', type: 'door', x: -1.5, w: 1.0, door: { style: 'glass', swing: 'in-left' }, exterior: true, view: 'dusk', viewKind: 'city' }],
    ceilingLights: [...grid(9.5, 7.5, 3, 2, 'pendant', { drop: 1.05, r: 0.2 }), { type: 'recessed', x: 0, z: 3.1 }, { type: 'recessed', x: -3, z: 3.1 }], viewKind: 'city' }),
  'hotel-room': o => ({ w: 4.2, d: 7.4, h: 2.6, floor: 'carpet-hotel', walls: 'wallpaper-linen', ceiling: 'flat-white', crown: 0.06, trim: 'cream',
    openings: [{ wall: 'n', type: 'picture-window', x: 0, w: 3.2, h: 1.8, sill: 0.45, panes: 2, viewKind: 'city' }, { wall: 's', type: 'door', x: 1.3, door: { style: 'flush', swing: 'in-right', color: '#6b5440' } }, { wall: 'w', type: 'door', x: 2.6, w: 0.76, door: { style: 'flush', swing: 'out-right', color: '#6b5440' } }],
    ceilingLights: [{ type: 'recessed', x: 0, z: 2.6 }, { type: 'recessed', x: 1.2, z: 3.1 }, { type: 'flush', x: 0, z: -0.6 }], viewKind: 'city' }),
  office: o => ({ w: 4.6, d: 4.0, h: 2.75, floor: 'carpet-office', walls: 'paint:#e0ddd5', ceiling: 'drop', trim: 'wood',
    baseboard: { style: 'cove', color: '#3c3e40' },
    openings: [{ wall: 'n', type: 'picture-window', x: 0, w: 3.0, h: 1.6, sill: 0.8, panes: 2, frame: 'steel', viewKind: 'city' }, { wall: 's', type: 'door', x: 1.4, door: { style: 'flush-lite', swing: 'in-right' } }],
    ceilingLights: [{ type: 'troffer', x: -0.9, z: 0 }, { type: 'troffer', x: 0.9, z: 0 }], viewKind: 'city' }),
  barn: o => ({ w: 10, d: 13, h: 3.3, floor: 'dirt', walls: 'barn-wood', ceiling: 'open-truss', ceilingOpts: { deck: 'barn-wood:#a99582', heavy: true, pitch: 0.55, color: '#7e6650', fixtureY: 3.3 }, trim: '#6d5845', baseboard: false, outlets: false, crown: false,
    extT: 0.08, wallT: 0.08,
    openings: [{ wall: 's', type: 'opening', x: 0, w: 3.4, h: 3.0, cased: false, exterior: true, view: 'day', viewKind: 'rural' }, { wall: 'n', type: 'door', x: 0, w: 3.4, h: 3.0, door: { style: 'barn', leaves: 2, slide: true, open: 0 }, cased: false, exterior: true, view: 'day', viewKind: 'rural' },
      { wall: 'e', type: 'window', x: -3, w: 0.9, h: 0.8, sill: 1.6, style: 'grid', grid: [2, 2], frame: '#6d5845', viewKind: 'rural' }, { wall: 'e', type: 'window', x: 3, w: 0.9, h: 0.8, sill: 1.6, style: 'grid', grid: [2, 2], frame: '#6d5845', viewKind: 'rural' },
      { wall: 'w', type: 'window', x: 0, w: 0.9, h: 0.8, sill: 1.6, style: 'grid', grid: [2, 2], frame: '#6d5845', viewKind: 'rural' }],
    ceilingLights: [-4, 0, 4].map(z => ({ type: 'bulb', x: 0, z, y: 3.3, drop: 0.35 })), viewKind: 'rural' }),
};
/** Names of PRESETS. */
export const PRESET_NAMES = Object.keys(PRESETS);

/** Build a preset room: preset('bedroom', { time: 'night', seed: 3, openings: [...] }). Overrides are shallow-merged over the recipe. */
export function preset(name, overrides = {}) {
  const make = PRESETS[name]; if (!make) throw new Error('room.preset: unknown preset "' + name + '"');
  const base = make(overrides);
  return buildRoom({ name, seed: 1, ...base, ...overrides });
}

// ------------------------------------------------------------------ floor plans
/**
 * Join several rooms into one home / building. Rooms stay axis-aligned; place them so facing walls are `wallT` apart.
 * spec: { rooms: [{ id, preset?, at: [x, z], ...buildRoom options (override the preset) }],
 *         links: [{ a: id, b: id, type: 'door' | 'opening', x (world coordinate along the shared wall; default: middle of the overlap), w, h, door: {...} }],
 *         wallT = 0.12, time, seed, merge = true, viewMargin = 0.4 }
 * A link adds a doorway to both rooms at the same spot (the door leaf belongs to room a and swings into a unless door.swing has 'out').
 * Returns { group (merged), rooms: { id: { room, at } }, doors, bounds, station(x, z, lookX, lookZ), addOn(id, wall, object, x, y), lightInfo, stats }.
 */
export function floorplan(spec) {
  const list = spec.rooms || [], gap = spec.wallT ?? 0.12, byId = {};
  const entries = list.map((e, i) => {
    const id = e.id ?? String(i), base = e.preset ? PRESETS[e.preset]({}) : {};
    const o = { ...base, ...e, name: id, seed: e.seed ?? (spec.seed ?? 1) + i * 17, time: e.time ?? spec.time ?? base.time, viewMargin: e.viewMargin ?? spec.viewMargin ?? 0.4 };
    o.openings = (e.openings || base.openings || []).slice();
    const w = o.w ?? 4, d = o.d ?? 4, at = e.at || [0, 0];
    const r = { id, o, at, w, d, min: [at[0] - w / 2, at[1] - d / 2], max: [at[0] + w / 2, at[1] + d / 2] };
    byId[id] = r; return r;
  });
  for (const L of spec.links || []) {
    const A = byId[L.a], Bq = byId[L.b]; if (!A || !Bq) throw new Error('floorplan: unknown room in link ' + L.a + '-' + L.b);
    let wa, wb, lo, hi, axisX, sep;
    const tol = 0.06;
    if (Math.abs(Bq.min[0] - A.max[0] - gap) < tol || Math.abs(A.min[0] - Bq.max[0] - gap) < tol) {
      const east = Math.abs(Bq.min[0] - A.max[0] - gap) < tol; wa = east ? 'e' : 'w'; wb = east ? 'w' : 'e'; axisX = false;
      lo = Math.max(A.min[1], Bq.min[1]); hi = Math.min(A.max[1], Bq.max[1]); sep = east ? Bq.min[0] - A.max[0] : A.min[0] - Bq.max[0];
    } else if (Math.abs(Bq.min[1] - A.max[1] - gap) < tol || Math.abs(A.min[1] - Bq.max[1] - gap) < tol) {
      const south = Math.abs(Bq.min[1] - A.max[1] - gap) < tol; wa = south ? 's' : 'n'; wb = south ? 'n' : 's'; axisX = true;
      lo = Math.max(A.min[0], Bq.min[0]); hi = Math.min(A.max[0], Bq.max[0]); sep = south ? Bq.min[1] - A.max[1] : A.min[1] - Bq.max[1];
    } else throw new Error(`floorplan: rooms ${L.a} and ${L.b} do not share a wall (place them wallT = ${gap} m apart)`);
    const ow = L.w ?? (L.type === 'opening' ? 1.2 : 0.86), oh = L.h ?? (L.type === 'opening' ? 2.1 : 2.03);
    if (hi - lo < ow + 0.2) throw new Error(`floorplan: shared wall between ${L.a} and ${L.b} is too short for a ${ow} m opening`);
    const c = clamp(L.x ?? (lo + hi) / 2, lo + ow / 2 + 0.08, hi - ow / 2 - 0.08), dep = sep / 2;
    const common = { w: ow, h: oh, depth: dep, view: 'none', exterior: false, beyond: 'none', id: `${L.a}-${L.b}` };
    A.o.openings.push({ ...common, wall: wa, x: c - (axisX ? A.at[0] : A.at[1]), type: L.type === 'opening' ? 'opening' : 'door', door: L.door || {} });
    Bq.o.openings.push({ ...common, wall: wb, x: c - (axisX ? Bq.at[0] : Bq.at[1]), type: 'opening' });
  }
  const root = new THREE.Group(), rooms = {}, doors = [];
  for (const r of entries) {
    const room = buildRoom(r.o); room.group.position.set(r.at[0], 0, r.at[1]); root.add(room.group);
    rooms[r.id] = { room, at: r.at.slice() }; doors.push(...room.doors);
  }
  root.updateMatrixWorld(true);
  const group = spec.merge === false ? root : mergeByMaterial(root);
  group.name = spec.name || 'floorplan';
  const first = entries[0] ? rooms[entries[0].id].room : null;
  const bounds = new THREE.Box3(); for (const r of entries) bounds.union(rooms[r.id].room.bounds.clone().translate(new THREE.Vector3(r.at[0], 0, r.at[1])));
  let tris = 0, calls = 0; group.traverse(m => { if (m.isMesh) { calls++; tris += m.geometry.index ? m.geometry.index.count / 3 : 0; } });
  return {
    group, rooms, doors, bounds,
    station(x, z, lookX, lookZ) {
      group.updateMatrixWorld(true);
      const p = new THREE.Vector3(x, 0, z).applyMatrix4(group.matrixWorld), l = new THREE.Vector3(lookX ?? x, 0, lookZ ?? z - 1).applyMatrix4(group.matrixWorld);
      return { pos: [p.x, p.y, p.z], yaw: Math.atan2(-(l.x - p.x), -(l.z - p.z)) };
    },
    addOn(id, wall, object, x = 0, y = 1.5, off = 0.002) {
      const R0 = rooms[id]; if (!R0) throw new Error('floorplan.addOn: unknown room ' + id);
      const F = R0.room.walls[wall].frame; object.position.set(...F.pt(x * F.sign, y, off)); object.position.x += R0.at[0]; object.position.z += R0.at[1];
      object.rotation.set(0, Math.atan2(F.n[0], F.n[2]), 0); group.add(object); return object;
    },
    lightInfo: first ? first.lightInfo : null,
    stats: { calls, tris },
  };
}

// ------------------------------------------------------------------ space station
const RAIL = lin('#56708f'), STRUCT = lin('#d3d2cc');
/**
 * Boxy space-station module: chamfered square cross-section lined with padded panels, blue handrails, LED light strips,
 * a hatch at both ends (dynamic, setOpen). Axis along Z, deck at y = 0, centered on the origin.
 * opts: { len = 7, size = 2.2, chamfer = 0.42, hatches: [open0, open1] (0..1), seed }
 */
export function buildModule(opts = {}) {
  const len = opts.len ?? 7, S = opts.size ?? 2.2, c = opts.chamfer ?? 0.42, hs = S / 2, z0 = -len / 2, z1 = len / 2;
  const group = new THREE.Group(); group.name = opts.name || 'module';
  const B = new Buckets(), vc = B.get(vcMat()), glow = B.get(emissive('#ffffff', 1, { vc: true }));
  const P = surface('station-panel'), pg = B.get(P.material), pt = [P.tint.r, P.tint.g, P.tint.b];
  // octagon (x, y) around the axis, CCW seen from +Z; y measured from the deck
  const oct = [[-hs + c, 0], [hs - c, 0], [hs, c], [hs, S - c], [hs - c, S], [-hs + c, S], [-hs, S - c], [-hs, c]];
  const lightAt = (x, y, z, n) => {                                                                   // baked: LED strips at the two upper chamfers + end falloff
    let k = 0.66 + 0.18 * (y / S);
    for (const sx of [-1, 1]) { const dx = sx * (hs - c / 2) - x, dy = S - c / 2 - y, d2 = dx * dx + dy * dy, ndl = Math.max(0, (n[0] * dx + n[1] * dy) / Math.sqrt(d2 + 1e-6)); k += 0.22 * ndl / (d2 + 0.4); }
    k *= 1 - 0.16 * Math.exp(-(Math.min(z - z0, z1 - z)) / 0.4);
    return k;
  };
  for (let i = 0; i < 8; i++) {
    const a = oct[i], b = oct[(i + 1) % 8], ex = b[0] - a[0], ey = b[1] - a[1], el = Math.hypot(ex, ey), n = [-ey / el, ex / el, 0];
    const zs = cuts(z0, z1, [], 0.5, [0.1, 0.3]), along = Math.hypot(ex, ey);
    const strip = i === 3 || i === 5;                                                                    // upper chamfers hold the light strips
    for (let j = 0; j < zs.length - 1; j++) {
      const za = zs[j], zb = zs[j + 1], q = [[a[0], a[1], za], [b[0], b[1], za], [b[0], b[1], zb], [a[0], a[1], zb]];
      const uv = q.map((p, k) => [(k === 1 || k === 2 ? along : 0) / P.size[0] + i * 0.37, p[2] / P.size[1]]);
      const col = q.map(p => mulc(pt, lightAt(p[0], p[1], p[2], n)));
      if (strip) { vc.quad(q[0], q[1], q[2], q[3], n, null, col.map(cc => mulc(cc, 0.9))); continue; }
      pg.quad(q[0], q[1], q[2], q[3], n, uv, col);
    }
    if (strip) {                                                                                        // LED strip and a cable tray
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, off = 0.012, w0 = 0.07, ux = ex / el, uy = ey / el;
      const p0 = [mx - ux * w0 + n[0] * off, my - uy * w0 + n[1] * off], p1 = [mx + ux * w0 + n[0] * off, my + uy * w0 + n[1] * off];
      const segs = Math.floor((len - 0.6) / 1.3);
      for (let k = 0; k < segs; k++) {
        const za = z0 + 0.3 + k * 1.3 + 0.1, zb = za + 1.1;
        glow.quad([p0[0], p0[1], za], [p1[0], p1[1], za], [p1[0], p1[1], zb], [p0[0], p0[1], zb], n, null, mulc(GLOW_COOL, 0.96));
        box(vc, makeFrame([mx, my, 0], [0, 0, 1], n), za - 0.03, zb + 0.03, -w0 - 0.025, w0 + 0.025, 0, 0.008, mulc(STRUCT, 0.85), { skip: 'b' });
      }
    }
  }
  // handrails: along both walls at 1.25 m and 0.45 m, along the ceiling, plus stand-offs
  const rails = [[-hs + 0.07, 1.3], [hs - 0.07, 1.3], [-hs + 0.07, 0.5], [hs - 0.07, 0.5], [-0.35, S - 0.07], [0.35, S - 0.07]];
  for (const [x, y] of rails) {
    const segs = Math.max(1, Math.round((len - 1.2) / 1.6)), sl = (len - 1.2) / segs;
    for (let k = 0; k < segs; k++) {
      const za = z0 + 0.6 + k * sl + 0.1, zb = za + sl - 0.2, wx = x < 0 ? -hs : x > 0 && Math.abs(x) > 0.5 ? hs : x, onCeil = y > S - 0.2;
      prism(vc, [x, y, za], [x, y, zb], 0.016, 0.016, 6, RAIL, { capA: true, capB: true });
      for (const zz of [za + 0.06, zb - 0.06]) {
        if (onCeil) prism(vc, [x, y, zz], [x, S, zz], 0.012, 0.012, 5, mulc(RAIL, 0.85));
        else prism(vc, [x, y, zz], [wx, y, zz], 0.012, 0.012, 5, mulc(RAIL, 0.85));
      }
    }
  }
  // foot restraint bars on the deck
  for (let k = 0; k < Math.floor(len / 2.2); k++) { const z = z0 + 1.1 + k * 2.2; prism(vc, [-0.35, 0.05, z], [0.35, 0.05, z], 0.014, 0.014, 6, mulc(STRUCT, 0.8), { capA: true, capB: true }); for (const x of [-0.33, 0.33]) prism(vc, [x, 0, z], [x, 0.05, z], 0.012, 0.012, 5, mulc(STRUCT, 0.7)); }
  // end bulkheads with hatches
  const hatchW = 1.27, hr = 0.2, hy = S / 2, doors = [];
  const hole = []; for (let k = 0; k < 4; k++) { const cx = (k === 0 || k === 3 ? 1 : -1) * (hatchW / 2 - hr), cy = hy + (k < 2 ? 1 : -1) * (hatchW / 2 - hr); for (let s = 0; s <= 6; s++) { const an = (k * 90 + s * 15) * Math.PI / 180; hole.push([cx + Math.cos(an) * hr, cy + Math.sin(an) * hr]); } }
  const octAt = an => { const dx = Math.cos(an), dy = Math.sin(an); let best = 1e9; for (let i = 0; i < 8; i++) { const a = oct[i], b = oct[(i + 1) % 8], ex = b[0] - a[0], ey = b[1] - a[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue; const t = ((a[0]) * ey - (a[1] - hy) * ex) / den, s = ((a[0]) * dy - (a[1] - hy) * dx) / den; if (t > 0 && s >= -1e-6 && s <= 1 + 1e-6) best = Math.min(best, t); } return [dx * best, hy + dy * best]; };
  for (const [zEnd, nz, idx] of [[z0, 1, 0], [z1, -1, 1]]) {
    const n = [0, 0, nz], hcol = mulc(STRUCT, 0.82);
    for (let k = 0; k < hole.length; k++) {
      const a = hole[k], b = hole[(k + 1) % hole.length], A = octAt(Math.atan2(a[1] - hy, a[0])), Bb = octAt(Math.atan2(b[1] - hy, b[0]));
      vc.quad([a[0], a[1], zEnd], [b[0], b[1], zEnd], [Bb[0], Bb[1], zEnd], [A[0], A[1], zEnd], n, null, [mulc(hcol, 0.95), mulc(hcol, 0.95), mulc(hcol, 0.8), mulc(hcol, 0.8)]);
      // hatch frame ring and tunnel
      const fa = [a[0] * 1.09, hy + (a[1] - hy) * 1.09], fb = [b[0] * 1.09, hy + (b[1] - hy) * 1.09], zf = zEnd + nz * 0.05;
      vc.quad([a[0], a[1], zf], [b[0], b[1], zf], [fb[0], fb[1], zf], [fa[0], fa[1], zf], n, null, mulc(STRUCT, 0.92));
      vc.quad([fa[0], fa[1], zEnd], [fb[0], fb[1], zEnd], [fb[0], fb[1], zf], [fa[0], fa[1], zf], [(fa[0] + fb[0]) / 2, (fa[1] + fb[1]) / 2 - hy, 0], null, mulc(STRUCT, 0.8));
      const zt = zEnd - nz * 0.9, rn = [-(a[0] + b[0]) / 2, -((a[1] + b[1]) / 2 - hy), 0];
      vc.quad([a[0], a[1], zf], [b[0], b[1], zf], [b[0], b[1], zt], [a[0], a[1], zt], rn, null, [mulc(hcol, 0.8), mulc(hcol, 0.8), mulc(hcol, 0.35), mulc(hcol, 0.35)]);
    }
    const zt = zEnd - nz * 0.9, cen = [0, hy, zt];
    for (let k = 0; k < hole.length; k++) { const a = hole[k], b = hole[(k + 1) % hole.length]; vc.tri(cen, [a[0], a[1], zt], [b[0], b[1], zt], n, null, [mulc(STRUCT, 0.42), mulc(STRUCT, 0.3), mulc(STRUCT, 0.3)]); }
    // hatch cover (dynamic): hinged on the left edge, swings into the module
    const leafG = new Geo(), lc = mulc(STRUCT, 0.95), pts = hole.map(p => [p[0] * 0.98, hy + (p[1] - hy) * 0.98]);
    for (const [zz, s] of [[0, 1], [-0.05, -1]]) for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length]; leafG.tri([0, hy, zz], [a[0], a[1], zz], [b[0], b[1], zz], [0, 0, s], null, [mulc(lc, 1.02), lc, lc]); }
    for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length]; leafG.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -0.05], [a[0], a[1], -0.05], [a[0], a[1] - hy, 0], null, mulc(lc, 0.8)); }
    box(leafG, WORLD, -0.1, 0.1, hy - 0.03, hy + 0.03, 0, 0.06, RAIL, { skip: 'b' });
    prism(leafG, [-0.4, hy + 0.35, 0], [-0.4, hy + 0.35, 0.03], 0.05, 0.05, 12, mulc(STRUCT, 0.6), { capB: true });
    for (const s of [-1, 1]) prism(leafG, [0.42, hy + s * 0.3, 0], [0.42, hy + s * 0.3, 0.045], 0.03, 0.03, 8, DARK, { capB: true });
    const leafMesh = new THREE.Mesh(leafG.geometry(), vcMat()), pivot = new THREE.Group(), hinge = new THREE.Group(); pivot.userData.dynamic = true; pivot.name = 'hatch-' + idx;
    leafMesh.position.set(hatchW / 2 * 0.98, 0, 0); hinge.add(leafMesh); pivot.add(hinge);
    pivot.position.set(-nz * hatchW / 2 * 0.98, 0, zEnd + nz * 0.051); if (nz < 0) pivot.rotation.y = Math.PI;
    group.add(pivot);
    const ctl = { id: idx, type: 'hatch', group: pivot, groups: [pivot], open: 0, setOpen(t) { ctl.open = t = clamp(t, 0, 1); hinge.rotation.y = -t * 1.75; return ctl; } };
    ctl.setOpen((opts.hatches || [1, 1])[idx] ?? 1); doors.push(ctl);
  }
  B.addTo(group);
  let tris = 0, calls = 0; group.traverse(m => { if (m.isMesh) { calls++; tris += m.geometry.index.count / 3; } });
  const station = (x, z, lx, lz) => { group.updateMatrixWorld(true); const p = new THREE.Vector3(x, 0, z).applyMatrix4(group.matrixWorld), l = new THREE.Vector3(lx ?? x, 0, lz ?? z - 1).applyMatrix4(group.matrixWorld); return { pos: [p.x, p.y, p.z], yaw: Math.atan2(-(l.x - p.x), -(l.z - p.z)) }; };
  return { group, size: { w: S, d: len, h: S }, floorY: 0, bounds: new THREE.Box3(new THREE.Vector3(-hs, 0, z0), new THREE.Vector3(hs, S, z1)), doors, station,
    addOn(side, object, z = 0, y = 1.4, off = 0.002) { const x = side === 'left' ? -hs + off : hs - off; object.position.set(x, y, z); object.rotation.set(0, side === 'left' ? Math.PI / 2 : -Math.PI / 2, 0); group.add(object); return object; },
    lightInfo: { time: 'station', light: { sun: [1, 6, 2], sunColor: 0xf4f7ff, sunIntensity: 0.6, sky: 0xffffff, ground: 0xd9dde2, hemiIntensity: 2.6 }, background: 0x101318 },
    stats: { calls, tris } };
}

/**
 * Cupola observation dome: six trapezoid windows around a round top window, looking out at Earth.
 * The dome axis points from the viewer toward the top window: default forward and 35 degrees down (comfortable to look at).
 * opts: { dir: [x, y, z] (axis), base: [x, y, z] (center of the base ring, default [0, 1.05, -0.5]), radius = 1.05, depth = 0.95, shutters: 0..1 (closed amount) }
 */
export function buildCupola(opts = {}) {
  const rb = opts.radius ?? 1.05, rt = rb * 0.62, dep = opts.depth ?? 0.95, rw = 0.4, group = new THREE.Group(); group.name = 'cupola';
  const B = new Buckets(), vc = B.get(vcMat()), P = surface('station-panel'), pg = B.get(P.material), pt = [P.tint.r, P.tint.g, P.tint.b];
  const fr = mulc(STRUCT, 0.86), gl = B.get(glass({ tint: '#c8d8e4', opacity: 0.12 }), 2), earth = B.get(viewMat('earth'));
  const hex = (r, y, k) => { const an = (k / 6) * Math.PI * 2 + Math.PI / 6; return [Math.cos(an) * r, y, Math.sin(an) * r]; };
  const L = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  for (let k = 0; k < 6; k++) {
    const b0 = hex(rb, 0, k), b1 = hex(rb, 0, k + 1), t0 = hex(rt, dep, k), t1 = hex(rt, dep, k + 1);
    const e1 = [b1[0] - b0[0], 0, b1[2] - b0[2]], e2 = [t0[0] - b0[0], t0[1] - b0[1], t0[2] - b0[2]];
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const nl = Math.hypot(...n); n = n.map(v => v / nl);
    const mid = [(b0[0] + b1[0] + t0[0] + t1[0]) / 4, 0, (b0[2] + b1[2] + t0[2] + t1[2]) / 4]; if (n[0] * mid[0] + n[2] * mid[2] > 0) n = n.map(v => -v);   // face inward
    const inset = (p, u, v) => L(L(b0, b1, u), L(t0, t1, u), v), out = n.map(v => -v);
    const wu0 = 0.13, wu1 = 0.87, wv0 = 0.16, wv1 = 0.84, grid2 = [0, wu0, wu1, 1], gv = [0, wv0, wv1, 1];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { if (i === 1 && j === 1) continue; vc.quad(inset(0, grid2[i], gv[j]), inset(0, grid2[i + 1], gv[j]), inset(0, grid2[i + 1], gv[j + 1]), inset(0, grid2[i], gv[j + 1]), n, null, mulc(fr, 0.8 + 0.2 * gv[j])); }
    const W = [inset(0, wu0, wv0), inset(0, wu1, wv0), inset(0, wu1, wv1), inset(0, wu0, wv1)], Wd = W.map(p => [p[0] + out[0] * 0.09, p[1] + out[1] * 0.09, p[2] + out[2] * 0.09]);
    for (let e = 0; e < 4; e++) { const e2i = (e + 1) % 4; vc.quad(W[e], W[e2i], Wd[e2i], Wd[e], n, null, [mulc(fr, 0.7), mulc(fr, 0.7), mulc(fr, 0.45), mulc(fr, 0.45)]); }
    gl.quad(Wd[0], Wd[1], Wd[2], Wd[3], n, [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1]);
  }
  // top plate with round window
  const ty = dep, seg = 24, tn = [0, -1, 0];
  for (let s = 0; s < seg; s++) {
    const a0 = s / seg * Math.PI * 2, a1 = (s + 1) / seg * Math.PI * 2;
    const hp = an => { const k = Math.floor(((an - Math.PI / 6) / (Math.PI * 2) * 6 + 6) % 6), f0 = hex(rt, ty, k), f1 = hex(rt, ty, k + 1), dx = Math.cos(an), dz = Math.sin(an), ex = f1[0] - f0[0], ez = f1[2] - f0[2], den = dx * ez - dz * ex, t = (f0[0] * ez - f0[2] * ex) / den; return [dx * t, ty, dz * t]; };
    const i0 = [Math.cos(a0) * rw, ty, Math.sin(a0) * rw], i1 = [Math.cos(a1) * rw, ty, Math.sin(a1) * rw];
    vc.quad(i0, i1, hp(a1), hp(a0), tn, null, [mulc(fr, 1.0), mulc(fr, 1.0), mulc(fr, 0.85), mulc(fr, 0.85)]);
    const d0 = [i0[0], ty + 0.08, i0[2]], d1 = [i1[0], ty + 0.08, i1[2]];
    vc.quad(i0, i1, d1, d0, [-(i0[0] + i1[0]) / 2, 0, -(i0[2] + i1[2]) / 2], null, [mulc(fr, 0.75), mulc(fr, 0.75), mulc(fr, 0.5), mulc(fr, 0.5)]);
    gl.tri([0, ty + 0.08, 0], d0, d1, tn, [[0.5, 0.5], [0.5 + Math.cos(a0) / 2, 0.5 + Math.sin(a0) / 2], [0.5 + Math.cos(a1) / 2, 0.5 + Math.sin(a1) / 2]], [1, 1, 1]);
  }
  // base ring: the module wall around the cupola opening
  for (let k = 0; k < 6; k++) {
    for (const [r0, r1, k0, k1] of [[rb, rb + 0.9, 0.55, 0.8], [rb + 0.9, rb + 4.5, 0.8, 0.86]]) {
      const a = hex(r0, 0, k), b = hex(r0, 0, k + 1), A = hex(r1, 0, k), Bb = hex(r1, 0, k + 1);
      pg.quad(a, b, Bb, A, [0, -1, 0], [a, b, Bb, A].map(p => [p[0] / P.size[0], p[2] / P.size[1]]), [mulc(pt, k0), mulc(pt, k0), mulc(pt, k1), mulc(pt, k1)]);
    }
    prism(vc, L(hex(rb + 0.15, -0.06, k), hex(rb + 0.15, -0.06, k + 1), 0.15), L(hex(rb + 0.15, -0.06, k), hex(rb + 0.15, -0.06, k + 1), 0.85), 0.018, 0.018, 6, RAIL, { capA: true, capB: true });
  }
  // Earth below: a big disc with an atmosphere rim fading into black space
  const ey = dep + 7, er = 22, eseg = 48, en = [0, -1, 0];
  for (let s = 0; s < eseg; s++) {
    const a0 = s / eseg * Math.PI * 2, a1 = (s + 1) / eseg * Math.PI * 2, uv = (an, r) => [Math.cos(an) * r / 9, Math.sin(an) * r / 9];
    earth.tri([0, ey, 0], [Math.cos(a0) * er, ey, Math.sin(a0) * er], [Math.cos(a1) * er, ey, Math.sin(a1) * er], en, [[0, 0], uv(a0, er), uv(a1, er)], [1, 1, 1]);
    const r2 = er * 1.08, y2 = ey - 0.6, haze = [0.42, 0.62, 0.95];
    B.get(emissive('#ffffff', 1, { vc: true })).quad([Math.cos(a0) * er, ey, Math.sin(a0) * er], [Math.cos(a1) * er, ey, Math.sin(a1) * er], [Math.cos(a1) * r2, y2, Math.sin(a1) * r2], [Math.cos(a0) * r2, y2, Math.sin(a0) * r2], en, null, [haze, haze, [0, 0, 0.02], [0, 0, 0.02]]);
  }
  const inner = new THREE.Group(); B.addTo(inner);
  const dir = new THREE.Vector3(...(opts.dir || [0, -Math.sin(35 * Math.PI / 180), -Math.cos(35 * Math.PI / 180)])).normalize();
  inner.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  inner.position.set(...(opts.base || [0, 1.05, -0.5]));
  group.add(inner);
  const out = mergeByMaterial(group); out.name = 'cupola';
  let tris = 0, calls = 0; out.traverse(m => { if (m.isMesh) { calls++; tris += m.geometry.index.count / 3; } });
  return { group: out, floorY: 0, lightInfo: { time: 'orbit', light: { sun: [-3, 4, -2], sunColor: 0xffffff, sunIntensity: 1.0, sky: 0xf0f4ff, ground: 0x5a7aa8, hemiIntensity: 2.2 }, background: 0x000000 }, stats: { calls, tris } };
}

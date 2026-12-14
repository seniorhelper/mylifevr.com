// MyLifeVR quadruped kit core: lofted body geometry, bone rig, CPU skinning and procedural animation.
// No SkinnedMesh: vertices carry up to 3 bone weights and are re-posed in JS at ~30 Hz (skipped while the pose is unchanged).
import * as THREE from '../three.js';
import { blobShadow, clamp, lerp } from './util.js';

const PI = Math.PI, TAU = PI * 2;
export const sgnpow = (c, e) => (c < 0 ? -Math.pow(-c, e) : Math.pow(c, e));
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const frac = x => x - Math.floor(x);
const h1 = i => { let x = Math.imul((i | 0) ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
/** Smooth 1D noise in [-1,1] (no allocations). */
export const n1 = x => { const i = Math.floor(x), f = x - i; return lerp(h1(i), h1(i + 1), f * f * (3 - 2 * f)) * 2 - 1; };
const bump = (x, a, b) => (x <= a || x >= b ? 0 : Math.sin(PI * (x - a) / (b - a)));

// ------------------------------------------------------------------ geometry builder
export const ATLAS = 1024;
/** Atlas rectangles (px in a 1024 square): [x, y, w, h, alongIsX]. */
export const RECT = {
  trunk: [0, 0, 1024, 512, 1], fl: [0, 512, 128, 512, 0], fr: [128, 512, 128, 512, 0], hl: [256, 512, 128, 512, 0], hr: [384, 512, 128, 512, 0],
  tail: [512, 512, 384, 128, 1], mane: [512, 640, 384, 128, 0], earl: [896, 512, 128, 128, 0], earr: [896, 640, 128, 128, 0],
  lid: [512, 768, 64, 64, 0], tongue: [576, 768, 64, 64, 0], mouth: [640, 768, 64, 64, 0], jaw: [704, 768, 64, 64, 0],
  white: [768, 768, 64, 64, 0], tag: [832, 768, 64, 64, 0], horn: [896, 768, 64, 64, 0], udder: [960, 768, 64, 64, 0],
  extra: [512, 832, 512, 192, 1],
};
export const GRECT = { // gloss atlas (512 square)
  eye: [0, 0, 128, 128, 0], nose: [128, 0, 128, 128, 0], collar: [256, 0, 64, 64, 0], metal: [320, 0, 64, 64, 0], hoof: [384, 0, 64, 64, 0], dark: [448, 0, 64, 64, 0],
  leather: [0, 128, 256, 256, 0], pad: [256, 128, 256, 256, 0], strap: [0, 384, 256, 64, 1], rope: [0, 448, 256, 64, 1], tagc: [256, 384, 64, 64, 0],
};
function uvIn(rect, size, a, b, V) { // a = along 0..1, b = around 0..1
  const m = 2.5, x = rect[4] ? a : b, y = rect[4] ? b : a;
  V.u = (rect[0] + m + x * (rect[2] - 2 * m)) / size; V.v = 1 - (rect[1] + m + y * (rect[3] - 2 * m)) / size;
}
export const uvA = (name, a, b, V) => uvIn(RECT[name], ATLAS, a, b, V);
export const uvG = (name, a, b, V) => uvIn(GRECT[name], 512, a, b, V);

export class Builder {
  constructor() { this.P = []; this.UV = []; this.AO = []; this.BI = []; this.BW = []; this.I = []; this.seams = []; this.FL = []; this.V = {}; }
  get count() { return this.P.length / 3; }
  /** Add an nj x ni grid; f(j, i, V) fills V {x,y,z,u,v,ao,b0,w0,b1,w1,b2,w2,flag}. closed adds a seam column (i = ni). */
  grid(nj, ni, closed, f, o = {}) {
    const V = this.V, cols = closed ? ni + 1 : ni, base = this.count, P = this.P;
    for (let j = 0; j < nj; j++) for (let i = 0; i < cols; i++) {
      V.ao = 1; V.b0 = 0; V.w0 = 1; V.b1 = 0; V.w1 = 0; V.b2 = 0; V.w2 = 0; V.flag = 0; V.u = 0; V.v = 0;
      f(j, i, V);
      P.push(V.x, V.y, V.z); this.UV.push(V.u, V.v); this.AO.push(V.ao); this.BI.push(V.b0, V.b1, V.b2); this.BW.push(V.w0, V.w1, V.w2); this.FL.push(V.flag);
    }
    if (closed) for (let j = 0; j < nj; j++) this.seams.push(base + j * cols, base + j * cols + ni);
    let flip = !!o.flip;
    if (o.inside) {
      const j0 = Math.max(0, Math.floor((nj - 1) / 2) - (nj > 2 ? 0 : 0)), i0 = Math.floor(cols / 3);
      const a = (base + j0 * cols + i0) * 3, b = a + 3, c = a + cols * 3;
      const ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2], vx = P[b] - P[a], vy = P[b + 1] - P[a + 1], vz = P[b + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, q = o.inside;
      if (nx * (P[a] - q[0]) + ny * (P[a + 1] - q[1]) + nz * (P[a + 2] - q[2]) < 0) flip = !flip;
    }
    for (let j = 0; j < nj - 1; j++) for (let i = 0; i < cols - 1; i++) {
      const a = base + j * cols + i, b = a + 1, c = a + cols, d = c + 1;
      if (flip) this.I.push(a, b, c, b, d, c); else this.I.push(a, c, b, b, c, d);
    }
    const cap = (j, rev) => {
      const r0 = base + j * cols, ci = this.count; let x = 0, y = 0, z = 0;
      for (let i = 0; i < ni; i++) { x += P[(r0 + i) * 3]; y += P[(r0 + i) * 3 + 1]; z += P[(r0 + i) * 3 + 2]; }
      P.push(x / ni, y / ni, z / ni); this.UV.push(this.UV[r0 * 2], this.UV[r0 * 2 + 1]); this.AO.push(this.AO[r0]); this.FL.push(this.FL[r0]);
      this.BI.push(this.BI[r0 * 3], this.BI[r0 * 3 + 1], this.BI[r0 * 3 + 2]); this.BW.push(this.BW[r0 * 3], this.BW[r0 * 3 + 1], this.BW[r0 * 3 + 2]);
      for (let i = 0; i < cols - 1; i++) { if (rev !== flip) this.I.push(ci, r0 + i, r0 + i + 1); else this.I.push(ci, r0 + i + 1, r0 + i); }
    };
    if (o.capA) cap(0, false);
    if (o.capB) cap(nj - 1, true);
    return base;
  }
  /** Freeze into typed arrays with smooth normals. */
  freeze() {
    const n = this.count, pos = new Float32Array(this.P), nrm = new Float32Array(n * 3), I = this.I;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      nrm[a] += nx; nrm[a + 1] += ny; nrm[a + 2] += nz; nrm[b] += nx; nrm[b + 1] += ny; nrm[b + 2] += nz; nrm[c] += nx; nrm[c + 1] += ny; nrm[c + 2] += nz;
    }
    for (let s = 0; s < this.seams.length; s += 2) {
      const a = this.seams[s] * 3, b = this.seams[s + 1] * 3;
      for (let k = 0; k < 3; k++) { const v = nrm[a + k] + nrm[b + k]; nrm[a + k] = v; nrm[b + k] = v; }
    }
    for (let i = 0; i < n * 3; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1; nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l; }
    return { n, pos, nrm, uv: new Float32Array(this.UV), ao: new Float32Array(this.AO), bi: new Uint8Array(this.BI), bw: new Float32Array(this.BW), fl: new Uint8Array(this.FL),
      index: n > 65535 ? new Uint32Array(I) : new Uint16Array(I) };
  }
}

// ------------------------------------------------------------------ lofting
const FIELDS = ['x', 'y', 'z', 'up', 'dn', 'w', 'n', 'pear'];
/** Station array [z, y, up, dn, w, n, pear, tag] (x optional as 9th) -> object. */
export const st = a => ({ z: a[0], y: a[1], up: a[2], dn: a[3], w: a[4], n: a[5] || 2, pear: a[6] || 0, tag: a[7], x: a[8] || 0 });
/** Upsample control stations with an overshoot-free cubic. Returns rings with frames (tz,ty,pz,py) and arc fraction a. */
export function densify(ctrl, k = 0.4, minSp = 0.01, fixedSub = 0) {
  const N = ctrl.length, out = [], tags = {};
  const tan = (f, i) => {
    const a = ctrl[Math.max(i - 1, 0)][f] || 0, b = ctrl[i][f] || 0, c = ctrl[Math.min(i + 1, N - 1)][f] || 0;
    return ((b - a) * (c - b) <= 0 && i > 0 && i < N - 1) ? 0 : 0.5 * (c - a);
  };
  for (let i = 0; i < N - 1; i++) {
    const p = ctrl[i], q = ctrl[i + 1];
    const len = Math.hypot((q.x || 0) - (p.x || 0), q.y - p.y, q.z - p.z), r = (p.up + p.dn + 2 * p.w + q.up + q.dn + 2 * q.w) / 8;
    const sub = fixedSub || p.sub || clamp(Math.ceil(len / Math.max(minSp, k * r)), 1, 10);
    if (p.tag) tags[p.tag] = out.length;
    for (let s = 0; s < sub + (i === N - 2 ? 1 : 0); s++) {
      const t = s / sub, t2 = t * t, t3 = t2 * t, o = { ci: i + t };
      for (const f of FIELDS) {
        const a = p[f] || 0, b = q[f] || 0;
        o[f] = (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * tan(f, i) + (-2 * t3 + 3 * t2) * b + (t3 - t2) * tan(f, i + 1);
      }
      o.up = Math.max(o.up, 1e-4); o.dn = Math.max(o.dn, 1e-4); o.w = Math.max(o.w, 1e-4); o.n = o.n || 2;
      out.push(o);
    }
  }
  if (ctrl[N - 1].tag) tags[ctrl[N - 1].tag] = out.length - 1;
  let s = 0, ltz = 0, lty = 1;
  for (let j = 0; j < out.length; j++) {
    const a = out[Math.max(j - 1, 0)], b = out[Math.min(j + 1, out.length - 1)];
    let tz = b.z - a.z, ty = b.y - a.y; const l = Math.hypot(tz, ty);
    if (l > 1e-6) { tz /= l; ty /= l; ltz = tz; lty = ty; } else { tz = ltz; ty = lty; }
    out[j].tz = tz; out[j].ty = ty; out[j].pz = -ty; out[j].py = tz;
    if (j) s += Math.hypot(out[j].z - out[j - 1].z, out[j].y - out[j - 1].y, out[j].x - out[j - 1].x);
    out[j].s = s;
  }
  for (const r of out) r.a = s > 0 ? r.s / s : 0;
  out.tags = tags; out.len = s;
  return out;
}
/** Point (and approx normal) on a ring at angle th (0 = dorsal, +PI/2 = animal left) pushed out by off. o = [x,y,z,nx,ny,nz]. */
export function ringPt(r, th, off, o) {
  const c = Math.cos(th), s = Math.sin(th), e = 2 / r.n, cc = sgnpow(c, e), ss = sgnpow(s, e), h = c >= 0 ? r.up : r.dn;
  const lat = r.w * ss * (1 - r.pear * cc), ver = h * cc;
  let nl = ss / r.w, nv = cc / h; const k = 1 / (Math.hypot(nl, nv) || 1); nl *= k; nv *= k;
  o[0] = r.x + lat + nl * off; o[1] = r.y + r.py * (ver + nv * off); o[2] = r.z + r.pz * (ver + nv * off);
  o[3] = nl; o[4] = r.py * nv; o[5] = r.pz * nv;
  return o;
}
/** Sum of gaussian sculpt bumps [x,y,z,r,amp] (mirrored in x) at a point. */
export function sculptAt(list, x, y, z) {
  if (!list) return 0; let d = 0; const ax = Math.abs(x);
  for (let i = 0; i < list.length; i++) { const b = list[i], dx = ax - b[0], dy = y - b[1], dz = z - b[2]; const q = (dx * dx + dy * dy + dz * dz) / (b[3] * b[3]); if (q < 6) d += b[4] * Math.exp(-q); }
  return d;
}
const _a = [0, 0, 0, 0, 0, 0], _b = [0, 0, 0, 0, 0, 0];
/** Surface point at fractional ring index jf, angle th, pushed out by off (includes sculpt). */
export function surfAt(rings, jf, th, off, sculpt, o) {
  const j = clamp(Math.floor(jf), 0, rings.length - 2), t = clamp(jf - j, 0, 1);
  ringPt(rings[j], th, off, _a); ringPt(rings[j + 1], th, off, _b);
  for (let k = 0; k < 6; k++) o[k] = lerp(_a[k], _b[k], t);
  const l = Math.hypot(o[3], o[4], o[5]) || 1; o[3] /= l; o[4] /= l; o[5] /= l;
  const d = sculptAt(sculpt, o[0], o[1], o[2]); o[0] += o[3] * d; o[1] += o[4] * d; o[2] += o[5] * d;
  return o;
}
/** Bone weights for every ring from a joint chain [{b, p:[z,y]|null, r}] with end point `end`. */
export function chainWeights(rings, chain, end) {
  const n = chain.length, dir = [];
  for (let k = 1; k < n; k++) {
    const p = chain[k].p, nx = k + 1 < n ? chain[k + 1].p : end, pv = k > 1 ? chain[k - 1].p : null;
    let dz = nx[0] - p[0], dy = nx[1] - p[1]; let l = Math.hypot(dz, dy) || 1; dz /= l; dy /= l;
    if (pv) { let ez = p[0] - pv[0], ey = p[1] - pv[1]; l = Math.hypot(ez, ey) || 1; dz += ez / l; dy += ey / l; l = Math.hypot(dz, dy) || 1; dz /= l; dy /= l; }
    dir[k] = [dz, dy];
  }
  for (const r of rings) {
    let wt = [chain[0].b, 1, 0, 0, 0, 0], cur = chain[0].b;
    for (let k = 1; k < n; k++) {
      const c = chain[k], s = (r.z - c.p[0]) * dir[k][0] + (r.y - c.p[1]) * dir[k][1], w = sstep(-c.r, c.r, s);
      if (w >= 1) wt = [c.b, 1, 0, 0, 0, 0]; else if (w > 0) wt = [cur, 1 - w, c.b, w, 0, 0]; else break;
      cur = c.b;
    }
    r.wt = wt;
  }
}
const setW = (V, wt) => { V.b0 = wt[0]; V.w0 = wt[1]; V.b1 = wt[2]; V.w1 = wt[3]; V.b2 = wt[4]; V.w2 = wt[5]; };
const _p = [0, 0, 0, 0, 0, 0];
/**
 * Add a lofted tube (or an open strap when o.sweep = [th0, th1]) along rings.
 * o: { M, rect|uv(a,b,V), mirror, sculpt, off, lip, flag, capA, capB, a0, a1, bone }
 */
export function addTube(B, rings, o) {
  const M = o.M, sw = o.sweep, closed = !sw, ni = closed ? M : M, nj = rings.length, mx = o.mirror ? -1 : 1, off = o.off || 0;
  const mid = rings[Math.floor((nj - 1) / 2)];
  return B.grid(nj, ni, closed, (j, i, V) => {
    const r = rings[j], b = closed ? i / M : i / (ni - 1), th = closed ? -PI + TAU * b : lerp(sw[0], sw[1], b);
    let of = off; if (o.lip && (j === 0 || j === nj - 1 || (!closed && (i === 0 || i === ni - 1)))) of = o.lip0 || 0;
    ringPt(r, th, of, _p);
    const d = sculptAt(o.sculpt, _p[0], _p[1], _p[2]);
    V.x = (_p[0] + _p[3] * d) * mx; V.y = _p[1] + _p[4] * d; V.z = _p[2] + _p[5] * d;
    const a = o.a0 !== undefined ? lerp(o.a0, o.a1, r.a) : r.a;
    if (o.uv) o.uv(a, b, V, r, th); else uvA(o.rect, a, b, V);
    if (o.bone !== undefined) { V.b0 = o.bone; V.w0 = 1; } else setW(V, r.wt);
    V.flag = o.flag || 0;
  }, { inside: [mid.x * mx, mid.y, mid.z], capA: o.capA, capB: o.capB });
}
/** Sphere cap (pole along N) on frame N,U,R. f gets (polar 0..1, azimuth 0..1, V). */
export function addCap(B, c, N, U, R, rad, polarMax, nj, ni, f, o = {}) {
  const sc = o.scale || [1, 1, 1];
  return B.grid(nj, ni, true, (j, i, V) => {
    const ph = polarMax * j / (nj - 1), az = TAU * i / ni, sp = Math.sin(ph), cp = Math.cos(ph), ca = Math.cos(az) * sp * sc[1], sa = Math.sin(az) * sp * sc[2];
    V.x = c[0] + rad * (N[0] * cp * sc[0] + U[0] * ca + R[0] * sa); V.y = c[1] + rad * (N[1] * cp * sc[0] + U[1] * ca + R[1] * sa); V.z = c[2] + rad * (N[2] * cp * sc[0] + U[2] * ca + R[2] * sa);
    f(j / (nj - 1), i / ni, V);
  }, { inside: c });
}

// ------------------------------------------------------------------ rig
export const PARAMS = ['bx', 'by', 'bz', 'bp', 'br', 'byaw', 's1p', 's1y', 'chp', 'chy', 'chr', 'n1p', 'n1y', 'n2p', 'n2y', 'hp', 'hy', 'hr',
  'jaw', 'tongue', 'lid', 'elp', 'elr', 'erp', 'err', 'tp', 'ty', 'tc', 'breath'];
const LEGP = ['gx', 'gy', 'gz', 'can', 'paw', 'poley', 'splay', 'scap', 'cf'];
export const LEGS = ['fl', 'fr', 'hl', 'hr'];
for (const l of LEGS) for (const p of LEGP) PARAMS.push(l + '_' + p);
export const PX = {}; PARAMS.forEach((n, i) => { PX[n] = i; });
const NP = PARAMS.length, LB = PX.fl_gx, LN = LEGP.length;
/** Pose object -> Float32Array. Keys f_*, h_* apply to both sides; gx/splay are "outward". */
export function poseVec(o) {
  const v = new Float32Array(NP);
  for (const k in o) {
    if (k.startsWith('f_')) { v[PX['fl_' + k.slice(2)]] = o[k]; v[PX['fr_' + k.slice(2)]] = o[k]; }
    else if (k.startsWith('h_')) { v[PX['hl_' + k.slice(2)]] = o[k]; v[PX['hr_' + k.slice(2)]] = o[k]; }
  }
  for (const k in o) if (PX[k] !== undefined) v[PX[k]] = o[k];
  return v;
}

function rotYXZ(m, o, yaw, px, roll) { // R = Ry(yaw) Rx(px) Rz(roll), written to the 3x3 part of a 3x4 at offset o
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(px), sx = Math.sin(px), cz = Math.cos(roll), sz = Math.sin(roll);
  m[o] = cy * cz + sy * sx * sz; m[o + 1] = -cy * sz + sy * sx * cz; m[o + 2] = sy * cx;
  m[o + 4] = cx * sz; m[o + 5] = cx * cz; m[o + 6] = -sx;
  m[o + 8] = -sy * cz + cy * sx * sz; m[o + 9] = sy * sz + cy * sx * cz; m[o + 10] = cy * cx;
}
function mul34(out, oo, a, ao, b, bo) {
  for (let r = 0; r < 3; r++) {
    const a0 = a[ao + r * 4], a1 = a[ao + r * 4 + 1], a2 = a[ao + r * 4 + 2], a3 = a[ao + r * 4 + 3];
    out[oo + r * 4] = a0 * b[bo] + a1 * b[bo + 4] + a2 * b[bo + 8];
    out[oo + r * 4 + 1] = a0 * b[bo + 1] + a1 * b[bo + 5] + a2 * b[bo + 9];
    out[oo + r * 4 + 2] = a0 * b[bo + 2] + a1 * b[bo + 6] + a2 * b[bo + 10];
    out[oo + r * 4 + 3] = a0 * b[bo + 3] + a1 * b[bo + 7] + a2 * b[bo + 11] + a3;
  }
}
const tp3 = (m, o, x, y, z, out, oo) => {
  out[oo] = m[o] * x + m[o + 1] * y + m[o + 2] * z + m[o + 3]; out[oo + 1] = m[o + 4] * x + m[o + 5] * y + m[o + 6] * z + m[o + 7]; out[oo + 2] = m[o + 8] * x + m[o + 9] * y + m[o + 10] * z + m[o + 11];
};

const GAITS = {
  walk: { ph: [0.25, 0.75, 0, 0.5], duty: 0.63 },   // fl, fr, hl, hr: lateral sequence LH, LF, RH, RF
  trot: { ph: [0.5, 0, 0, 0.5], duty: 0.44 },        // diagonal pairs
};

/** Clips: fn(R, t, w, T, A). T = spring targets (posture), A = direct additive (oscillation). */
const CLIPS = {
  idle(R, t, w, T, A) {
    const u = R.u, so = R.so, k = u.calm || 1;
    A[PX.breath] += w * Math.sin(TAU * u.breathHz * t);
    T[PX.n1y] += w * 0.26 * k * n1(t * 0.11 + so); T[PX.hy] += w * 0.2 * k * n1(t * 0.16 + so + 7.3);
    T[PX.n1p] += w * 0.07 * n1(t * 0.09 + so + 3.1); T[PX.hr] += w * 0.05 * n1(t * 0.13 + so + 5.7);
    T[PX.bx] += w * u.L * 0.012 * n1(t * 0.07 + so + 11);
    earFlick(R, t, w, T, 1);
    T[PX.ty] += w * (u.tailSway || 0.12) * n1(t * 0.23 + so + 20);
    const sl = t / 6.5 + so, f = frac(sl);
    if (u.swish && h1(Math.floor(sl) * 5 + 2) < 0.5) A[PX.ty] += w * u.swish * bump(f, 0.2, 0.42) * (h1(Math.floor(sl)) < 0.5 ? 1 : -1);
  },
  pant(R, t, w, T, A) {
    CLIPS.idle(R, t, w * 0.6, T, A);
    T[PX.jaw] += w * 0.36; T[PX.tongue] += w; A[PX.jaw] += w * 0.035 * Math.sin(TAU * 3.1 * t); A[PX.breath] += w * 0.35 * Math.sin(TAU * 3.1 * t);
    T[PX.elp] -= w * 0.1; T[PX.erp] -= w * 0.1;
  },
  wag(R, t, w, T, A) {
    CLIPS.idle(R, t, w, T, A);
    T[PX.tp] += w * 0.25; A[PX.ty] += w * 0.62 * Math.sin(TAU * 2.4 * t); A[PX.s1y] += w * 0.025 * Math.sin(TAU * 2.4 * t + 2.6);
  },
  happy(R, t, w, T, A) {
    CLIPS.idle(R, t, w * 0.7, T, A);
    const s = Math.sin(TAU * 2.2 * t);
    T[PX.tp] += w * 0.3; A[PX.ty] += w * 0.8 * s; A[PX.s1y] += w * 0.07 * Math.sin(TAU * 2.2 * t + 2.4); A[PX.chy] -= w * 0.04 * Math.sin(TAU * 2.2 * t + 2.4);
    A[PX.bx] += w * R.u.L * 0.012 * s; A[PX.br] += w * 0.02 * s;
    T[PX.jaw] += w * 0.22; T[PX.tongue] += w * 0.6; T[PX.elp] -= w * 0.25; T[PX.erp] -= w * 0.25; T[PX.n1p] += w * 0.08; T[PX.lid] += w * 0.12;
    A[PX.hr] += w * 0.05 * Math.sin(TAU * 1.1 * t);
  },
  sniff(R, t, w, T, A) {
    const u = R.u;
    A[PX.breath] += w * Math.sin(TAU * u.breathHz * t);
    T[PX.n1p] += w * u.sniff[0]; T[PX.n2p] += w * u.sniff[1]; T[PX.hp] += w * u.sniff[2]; T[PX.chp] += w * (u.sniff[3] || 0);
    T[PX.n1y] += w * 0.3 * n1(t * 0.35 + R.so); A[PX.hp] += w * 0.035 * Math.sin(TAU * 3.3 * t) * (0.5 + 0.5 * n1(t * 0.7 + 9));
    T[PX.ty] += w * 0.2 * n1(t * 0.5 + 4); T[PX.elp] += w * 0.1;
  },
  eat(R, t, w, T, A) {
    const u = R.u, e = u.eat || u.sniff;
    A[PX.breath] += w * Math.sin(TAU * u.breathHz * t);
    T[PX.n1p] += w * e[0]; T[PX.n2p] += w * e[1]; T[PX.hp] += w * e[2]; T[PX.chp] += w * (e[3] || 0);
    const ch = Math.sin(TAU * (u.chewHz || 1.5) * t);
    A[PX.jaw] += w * (u.chew || 0.1) * (0.5 + 0.5 * ch); A[PX.hp] += w * 0.02 * ch; T[PX.n1y] += w * 0.12 * n1(t * 0.2 + R.so);
    earFlick(R, t, w, T, 0.6); T[PX.ty] += w * 0.1 * n1(t * 0.3 + 2);
    const sl = t / 5 + R.so, f = frac(sl);
    if (u.swish && h1(Math.floor(sl) * 3 + 1) < 0.6) A[PX.ty] += w * u.swish * bump(f, 0.3, 0.5);
  },
  nervous(R, t, w, T, A) {
    const u = R.u;
    A[PX.breath] += w * 0.7 * Math.sin(TAU * u.breathHz * 1.6 * t);
    T[PX.elp] -= w * u.earBack; T[PX.erp] -= w * u.earBack; T[PX.elr] += w * 0.15; T[PX.err] += w * 0.15;
    T[PX.tp] -= w * (u.tuck || 0.5); T[PX.n1p] -= w * 0.16; T[PX.hp] -= w * 0.06; T[PX.by] -= w * u.L * 0.035; T[PX.s1p] -= w * 0.05;
    T[PX.lid] -= w * 0.12;
    const tr = Math.sin(TAU * 3.2 * t) * (0.6 + 0.4 * n1(t * 0.4 + R.so));
    A[PX.bx] += w * u.L * 0.0022 * tr; A[PX.chr] += w * 0.004 * tr; A[PX.hr] += w * 0.005 * tr;
    T[PX.n1y] += w * 0.3 * n1(t * 0.27 + R.so + 2); T[PX.hy] += w * 0.22 * n1(t * 0.31 + R.so + 8);
  },
  sleep(R, t, w, T, A) {
    A[PX.breath] += w * 1.5 * Math.sin(TAU * R.u.breathHz * 0.6 * t);
    T[PX.lid] += w * 1.0; T[PX.elr] += w * 0.1; T[PX.err] += w * 0.1;
    const sl = t / 7 + R.so, f = frac(sl);
    if (h1(Math.floor(sl)) < 0.4) A[PX.elp] += w * 0.2 * bump(f, 0.3, 0.36);
  },
  'head-toss'(R, t, w, T, A) {
    CLIPS.idle(R, t, w * 0.5, T, A);
    const e = bump(t, 0, 1.5), e2 = bump(t, 0.25, 1.1);
    A[PX.n1p] += w * 0.3 * e * e; A[PX.hp] += w * (0.35 * e2 * e2 - 0.12 * bump(t, 0, 0.4)); A[PX.hr] += w * 0.1 * Math.sin(TAU * t / 1.5) * e; A[PX.n1y] += w * 0.1 * e;
  },
};
function earFlick(R, t, w, T, k) {
  const so = R.so, a = t / 2.7 + so, b = t / 3.4 + so + 0.5, u = R.u, amp = (u.earFlick || 0.3) * k;
  if (h1(Math.floor(a) * 7 + 1) < 0.45) T[PX.elp] -= w * amp * bump(frac(a), 0.1, 0.3);
  if (h1(Math.floor(b) * 7 + 3) < 0.45) T[PX.erp] -= w * amp * bump(frac(b), 0.1, 0.3);
  T[PX.elp] += w * 0.08 * n1(t * 0.19 + so + 31); T[PX.erp] += w * 0.08 * n1(t * 0.17 + so + 37);
}
const CLIPDEF = {
  idle: { fn: CLIPS.idle }, 'sit-idle': { fn: CLIPS.idle, pose: 'sit' }, 'lie-idle': { fn: CLIPS.idle, pose: 'sphinx' },
  pant: { fn: CLIPS.pant }, wag: { fn: CLIPS.wag }, happy: { fn: CLIPS.happy }, sniff: { fn: CLIPS.sniff }, eat: { fn: CLIPS.eat },
  graze: { fn: CLIPS.eat, pose: 'graze' }, nervous: { fn: CLIPS.nervous }, sleep: { fn: CLIPS.sleep, pose: 'lie' },
  'head-toss': { fn: CLIPS['head-toss'], dur: 1.5 }, walk: { fn: CLIPS.idle, gait: 'walk', pose: 'stand', k: 0.35 }, trot: { fn: CLIPS.idle, gait: 'trot', pose: 'stand', k: 0.25 },
};

const _v = new THREE.Vector3(), _m4 = new THREE.Matrix4();

export class Animal {
  /**
   * def: { kind, bones:[{name,parent,p:[x,y,z]}], legs:[4], meshes:[{data, material}], u (units), poses:{name:vec}, anchors:{name:{bone,p}},
   *        eyes:[{c,axis}], size, textures:[], shadow }
   */
  constructor(def) {
    this.def = def; this.kind = def.kind; this.u = def.u; this.size = def.size;
    const g = this.group = new THREE.Group(); g.name = def.kind; g.userData.dynamic = true; g.userData.animal = this;
    const nb = def.bones.length; this.nb = nb;
    this.bi = {}; def.bones.forEach((b, i) => { this.bi[b.name] = i; });
    this.W = new Float64Array(nb * 12); this.S = new Float32Array(nb * 12); this.S0 = new Float32Array(nb * 12).fill(9);
    this.L = new Float64Array(12); this.tmp = new Float64Array(24); this.jp = new Float64Array(4 * 6 * 3);
    this.T = new Float32Array(NP); this.A = new Float32Array(NP); this.X = new Float32Array(NP); this.Vv = new Float32Array(NP); this.Fp = new Float32Array(NP);
    this.om = new Float32Array(NP).fill(def.u.omega || 6); this.ze = new Float32Array(NP).fill(1);
    for (const n of ['elp', 'elr', 'erp', 'err']) { this.om[PX[n]] = 16; this.ze[PX[n]] = 0.5; }
    for (const n of ['tp', 'ty', 'tc']) { this.om[PX[n]] = 9; this.ze[PX[n]] = 0.55; }
    for (const n of ['n1p', 'n1y', 'n2p', 'n2y', 'hp', 'hy', 'hr']) this.om[PX[n]] = (def.u.omega || 6) * 1.25;
    this.om[PX.jaw] = 18; this.om[PX.lid] = 30; this.om[PX.tongue] = 10;
    this.tailY = new Float32Array(5); this.tailP = new Float32Array(5);
    this.poses = def.poses; this.poseName = 'stand'; this.P = def.poses.stand;
    this.X.set(this.P);
    this.so = (def.seed % 977) * 0.731; this.time = 0; this.acc = 1; this.gaitW = 0; this.gaitTo = 0; this.gait = GAITS.walk; this.gaitName = 'walk'; this.gaitCyc = h1(def.seed) * 1; this.gaitSpeed = 0; this.strideK = 1; this.rate = 1;
    this.cur = { def: CLIPDEF.idle, t: 0, w: 1, speed: 1, loop: true, fade: 0.3, name: 'idle' }; this.prev = { def: null, t: 0, w: 0, speed: 1, fade: 0.3, name: '' }; this.base = 'idle';
    this.look = null; this.lookV = new THREE.Vector3(); this.lookW = 0; this.nav = null;
    this.anchors = {}; for (const k in def.anchors) this.anchors[k] = new THREE.Vector3().fromArray(def.anchors[k].p);
    this.meshes = [];
    const R = Math.max(def.size.length, def.size.height) * 1.6;
    for (const m of def.meshes) {
      const d = m.data, geo = new THREE.BufferGeometry();
      const pa = new THREE.BufferAttribute(new Float32Array(d.pos), 3), na = new THREE.BufferAttribute(new Float32Array(d.nrm), 3);
      pa.setUsage(THREE.DynamicDrawUsage); na.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', pa); geo.setAttribute('normal', na); geo.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2));
      const col = new Float32Array(d.n * 3); for (let i = 0; i < d.n; i++) col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = d.ao[i];
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(new THREE.BufferAttribute(d.index, 1));
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, def.size.height * 0.5, def.size.center), R);
      geo.boundingBox = new THREE.Box3(new THREE.Vector3(-R, -R, -R), new THREE.Vector3(R, R, R));
      const mesh = new THREE.Mesh(geo, m.material); mesh.name = def.kind + '-' + m.name; mesh.userData.dynamic = true;
      g.add(mesh); this.meshes.push({ mesh, d, pa, na });
    }
    if (def.shadow) { this.shadowMesh = blobShadow(def.size.width * 0.9, def.size.length * 0.52, 0.32); this.shadowMesh.position.z = def.size.center; this.shadowMesh.userData.dynamic = true; g.add(this.shadowMesh); }
    this.refresh();
  }

  // ---- public API
  /** Set the base pose. opts.snap = true jumps there without easing. */
  pose(name, opts = {}) {
    if (!this.poses[name]) name = 'stand';
    this.poseName = name; this.P = this.poses[name];
    if (opts.snap) { this.X.set(this.P); this.Vv.fill(0); this.refresh(); }
    return this;
  }
  /** Start a clip. opts: { loop = true, speed = 1, fade = 0.3 } */
  play(name, opts = {}) {
    const def = CLIPDEF[name] || CLIPDEF.idle, c = this.cur, p = this.prev;
    if (!CLIPDEF[name]) name = 'idle';
    const loop = def.dur ? opts.loop === true : opts.loop !== false;
    p.def = c.def; p.t = c.t; p.w = c.w; p.speed = c.speed; p.fade = Math.max(opts.fade ?? 0.3, 0.01); p.name = c.name;
    c.def = def; c.t = 0; c.w = 0; c.speed = opts.speed ?? 1; c.loop = loop; c.fade = Math.max(opts.fade ?? 0.3, 0.01); c.name = name;
    if (loop) this.base = name;
    if (def.pose && this.poses[def.pose]) this.pose(def.pose);
    if (def.gait && this.u[def.gait]) { this.gait = GAITS[def.gait]; this.gaitName = def.gait; this.gaitTo = 1; this.rate = c.speed; this.strideK = 1; } else this.gaitTo = 0;
    this.clip = name;
    return this;
  }
  /** Turn the head toward a world-space point (within natural limits). null releases. */
  lookAt(v) { if (v) { this.lookV.copy(v); this.look = this.lookV; } else this.look = null; return this; }
  /** Walk (or trot when speed is high) to world x,z on the ground plane; resolves on arrival. */
  walkTo(x, z, opts = {}) {
    if (this.nav && this.nav.res) this.nav.res(false);
    const u = this.u, speed = opts.speed || u.walk.v, trot = u.trot && speed > u.walk.v * 1.7;
    return new Promise(res => {
      this.nav = { x, z, speed, res, back: this.base === 'walk' || this.base === 'trot' ? 'idle' : this.base, gait: trot ? 'trot' : 'walk', stop: false };
      const c = this.cur; if (c.name !== this.nav.gait) { const b = this.base; this.play(this.nav.gait, { fade: 0.4 }); this.base = b; }
      const gd = u[this.nav.gait]; this.strideK = Math.sqrt(speed / gd.v); this.rate = speed / (gd.S * this.strideK) / gd.f;
    });
  }
  /** World position of the head (between the eyes). */
  headWorldPos(out) { return this.anchorWorld('head', out); }
  /** World position of a named anchor, following the animated bones. */
  anchorWorld(name, out) {
    const a = this.def.anchors[name] || this.def.anchors.head, o = a.bone * 12, S = this.S, p = a.p;
    out.set(S[o] * p[0] + S[o + 1] * p[1] + S[o + 2] * p[2] + S[o + 3], S[o + 4] * p[0] + S[o + 5] * p[1] + S[o + 6] * p[2] + S[o + 7], S[o + 8] * p[0] + S[o + 9] * p[1] + S[o + 10] * p[2] + S[o + 11]);
    return out.applyMatrix4(this.group.matrixWorld);
  }
  update(dt, t) {
    dt = Math.min(Math.max(dt, 0), 0.1); if (dt === 0) return;
    this.time += dt;
    const T = this.T, A = this.A, X = this.X, Vv = this.Vv, c = this.cur, p = this.prev, u = this.u;
    T.set(this.P); A.fill(0);
    c.w = Math.min(1, c.w + dt / c.fade); p.w = Math.max(0, p.w - dt / p.fade);
    c.t += dt * c.speed; p.t += dt * p.speed;
    const cw = c.w * c.w * (3 - 2 * c.w), pw = p.w * p.w * (3 - 2 * p.w), ck = c.def.k ?? 1;
    c.def.fn(this, c.t, cw * ck, T, A);
    if (p.def && p.w > 0) p.def.fn(this, p.t, pw * (1 - cw) * (p.def.k ?? 1), T, A);
    if (c.def.dur && !c.loop && c.t >= c.def.dur) this.play(this.base, { fade: 0.4 });
    // blink
    if (c.name !== 'sleep') { const bs = this.time / 3.9 + this.so, f = frac(bs); A[PX.lid] += bump(f, 0, 0.05) * (h1(Math.floor(bs) + 3) < 0.85 ? 1 : 0); }
    // head look
    this.lookW += ((this.look ? 1 : 0) - this.lookW) * Math.min(1, dt * 4);
    if (this.lookW > 0.002) {
      const hb = this.bi.head * 12, W = this.W;
      _m4.copy(this.group.matrixWorld).invert(); _v.copy(this.lookV).applyMatrix4(_m4);
      const dx = _v.x - W[hb + 3], dy = _v.y - W[hb + 7], dz = _v.z - W[hb + 11];
      const yaw = clamp(Math.atan2(dx, dz), -u.lookYaw, u.lookYaw) * this.lookW, pit = clamp(Math.atan2(dy, Math.hypot(dx, dz)) * 0.8, -0.6, 0.5) * this.lookW;
      T[PX.n1y] += yaw * 0.4; T[PX.n2y] += yaw * 0.22; T[PX.hy] += yaw * 0.38; T[PX.n1p] += pit * 0.5; T[PX.hp] += pit * 0.45; T[PX.s1y] += yaw * 0.04;
    }
    // locomotion
    this.gaitW += (this.gaitTo - this.gaitW) * Math.min(1, dt * 3.5);
    const gd = u[this.gaitName] || u.walk; let adv = gd.f * this.rate * dt;
    this.gaitSpeed = gd.S * this.strideK * gd.f * this.rate * this.gaitW;
    const nav = this.nav;
    if (nav) {
      const g = this.group, dx = nav.x - g.position.x, dz = nav.z - g.position.z, dist = Math.hypot(dx, dz);
      if (nav.stop) { if (this.gaitW < 0.06) { this.nav = null; nav.res(true); } adv *= this.gaitW; }
      else if (dist < Math.max(0.02, u.L * 0.04)) { nav.stop = true; this.play(nav.back, { fade: 0.5 }); adv = 0; }
      else {
        let d = Math.atan2(dx, dz) - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
        g.rotation.y += clamp(d * 2.5, -u.turn, u.turn) * dt * Math.min(1, this.gaitW * 2 + 0.2);
        const S = gd.S * this.strideK, v = nav.speed * this.gaitW * clamp(Math.cos(d), 0.12, 1) * Math.min(1, dist / (u.L * 0.8) + 0.25), step = Math.min(v * dt, dist);
        g.position.x += Math.sin(g.rotation.y) * step; g.position.z += Math.cos(g.rotation.y) * step;
        adv = step / S; this.gaitSpeed = v;
      }
    }
    this.gaitCyc += adv;
    // springs
    const ns = Math.ceil(dt / 0.017), h = dt / ns;
    for (let i = 0; i < NP; i++) {
      const om = this.om[i], z2 = 2 * this.ze[i] * om, o2 = om * om, tg = T[i]; let x = X[i], v = Vv[i];
      for (let s = 0; s < ns; s++) { v += (o2 * (tg - x) - z2 * v) * h; x += v * h; }
      X[i] = x; Vv[i] = v;
    }
    this.acc += dt;
    if (this.acc >= 1 / 31) { this.tailDt = this.acc; this.acc = 0; this._solveAndSkin(); }
  }
  /** Force an immediate re-pose (after pose(name, {snap:true}) or manual param edits). */
  refresh() { this.tailDt = 1; this._solveAndSkin(true); }
  dispose() {
    for (const m of this.meshes) { m.mesh.geometry.dispose(); }
    for (const m of this.def.meshes) if (m.own) m.material.dispose();
    if (this.shadowMesh) this.shadowMesh.geometry.dispose();
    if (this.group.parent) this.group.parent.remove(this.group);
    if (this.nav && this.nav.res) { this.nav.res(false); this.nav = null; }
  }

  // ---- internals
  _solveAndSkin(force) {
    const F = this.Fp, X = this.X, A = this.A;
    for (let i = 0; i < NP; i++) F[i] = X[i] + A[i];
    this._gait(F); this._solve(F);
    const S = this.S, S0 = this.S0; let ch = 0;
    for (let i = 0; i < S.length; i++) { const d = S[i] - S0[i]; if (d > 2e-5 || d < -2e-5) { ch = 1; break; } }
    if (!ch && !force) return;
    S0.set(S);
    for (const m of this.meshes) {
      const d = m.d, n = d.n, rp = d.pos, rn = d.nrm, bi = d.bi, bw = d.bw, op = m.pa.array, on = m.na.array;
      for (let v = 0; v < n; v++) {
        const v3 = v * 3, x = rp[v3], y = rp[v3 + 1], z = rp[v3 + 2], a = rn[v3], b = rn[v3 + 1], c = rn[v3 + 2];
        let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0;
        for (let k = 0; k < 3; k++) {
          const w = bw[v3 + k]; if (w === 0) continue; const o = bi[v3 + k] * 12;
          px += w * (S[o] * x + S[o + 1] * y + S[o + 2] * z + S[o + 3]); py += w * (S[o + 4] * x + S[o + 5] * y + S[o + 6] * z + S[o + 7]); pz += w * (S[o + 8] * x + S[o + 9] * y + S[o + 10] * z + S[o + 11]);
          nx += w * (S[o] * a + S[o + 1] * b + S[o + 2] * c); ny += w * (S[o + 4] * a + S[o + 5] * b + S[o + 6] * c); nz += w * (S[o + 8] * a + S[o + 9] * b + S[o + 10] * c);
        }
        const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        op[v3] = px; op[v3 + 1] = py; op[v3 + 2] = pz; on[v3] = nx * l; on[v3 + 1] = ny * l; on[v3 + 2] = nz * l;
      }
      m.pa.needsUpdate = true; m.na.needsUpdate = true;
    }
  }
  _gait(F) {
    const w = this.gaitW; if (w < 0.002) return;
    const g = this.gait, gd = this.u[this.gaitName], S = gd.S * this.strideK, cyc = this.gaitCyc, L = this.u.L, A = S * g.duty;
    for (let li = 0; li < 4; li++) {
      const p = frac(cyc + g.ph[li]), b = LB + li * LN, front = li < 2;
      let dz, dy = 0, paw = 0, can = 0;
      if (p < g.duty) { dz = A * (0.5 - p / g.duty); }
      else {
        const q = (p - g.duty) / (1 - g.duty), e = q * q * (3 - 2 * q), s = Math.sin(PI * q), s2 = Math.sin(PI * Math.pow(q, 0.8));
        dz = A * (e - 0.5); dy = gd.lift * (front ? 1 : 0.85) * s2;
        paw = (front ? gd.pawF : gd.pawH) * s * (1 - 0.7 * q); can = front ? gd.carp * s2 : -gd.hock * Math.sin(PI * q) * (1 - q);
      }
      F[b + 2] = lerp(F[b + 2], dz, w); F[b + 1] += dy * w; F[b + 4] += paw * w; F[b + 3] += can * w;
    }
    const c2 = Math.cos(2 * TAU * cyc), s1 = Math.sin(TAU * cyc), trot = g === GAITS.trot;
    F[PX.by] -= w * gd.bob * L * (0.5 + 0.5 * c2) * 1; F[PX.br] += w * gd.roll * s1; F[PX.s1y] += w * gd.sway * Math.cos(TAU * cyc); F[PX.chy] -= w * gd.sway * 0.8 * Math.cos(TAU * cyc);
    F[PX.bx] += w * gd.shift * L * s1 * (trot ? 0 : 1);
    F[PX.n1p] += w * (gd.nod * Math.cos(2 * TAU * (cyc + 0.08)) - (gd.low || 0)); F[PX.hp] -= w * gd.nod * 0.5 * Math.cos(2 * TAU * (cyc + 0.08));
    F[PX.ty] += w * gd.tail * Math.sin(TAU * cyc + 1);
  }
  _solve(F) {
    const def = this.def, B = def.bones, W = this.W, S = this.S, L = this.L, bi = this.bi, u = this.u;
    const fk = (i, yaw, px, roll, ox, oy, oz) => {
      const b = B[i], pr = b.parent, pp = pr < 0 ? null : B[pr].p;
      rotYXZ(L, 0, yaw, px, roll);
      L[3] = (pp ? b.p[0] - pp[0] : b.p[0]) + ox; L[7] = (pp ? b.p[1] - pp[1] : b.p[1]) + oy; L[11] = (pp ? b.p[2] - pp[2] : b.p[2]) + oz;
      if (pr < 0) for (let k = 0; k < 12; k++) W[i * 12 + k] = L[k]; else mul34(W, i * 12, W, pr * 12, L, 0);
    };
    fk(bi.hips, F[PX.byaw], -F[PX.bp], F[PX.br], F[PX.bx], F[PX.by], F[PX.bz]);
    fk(bi.spine1, F[PX.s1y], -F[PX.s1p], 0, 0, 0, 0);
    fk(bi.chest, F[PX.chy], -F[PX.chp], F[PX.chr], 0, 0, 0);
    fk(bi.neck1, F[PX.n1y], -F[PX.n1p], 0, 0, 0, 0);
    fk(bi.neck2, F[PX.n2y], -F[PX.n2p], 0, 0, 0, 0);
    fk(bi.head, F[PX.hy], -F[PX.hp], F[PX.hr], 0, 0, 0);
    fk(bi.jaw, 0, F[PX.jaw], 0, 0, 0, 0);
    if (bi.tongue !== undefined) fk(bi.tongue, 0, F[PX.tongue] * (u.tongueDroop || 0.5), 0, 0, -F[PX.tongue] * (u.tongueOut || 0) * 0.25, F[PX.tongue] * (u.tongueOut || 0));
    const em = u.earAxis || 0;
    fk(bi.earl, -F[PX.elp] * em, F[PX.elp] * (1 - 0.5 * em), -F[PX.elr], 0, 0, 0); fk(bi.earr, F[PX.erp] * em, F[PX.erp] * (1 - 0.5 * em), F[PX.err], 0, 0, 0);
    // tail: lagged chain for follow-through
    const tk = Math.min(1, (this.tailDt || 0.033) * (u.tailK || 14)), nt = def.tailBones.length;
    for (let i = 0; i < nt; i++) {
      const ty = F[PX.ty] * (1 + 0.3 * i), tpv = F[PX.tp] + F[PX.tc] * i;
      const srcY = i ? lerp(ty, this.tailY[i - 1] * (1 + 0.3 / (1 + 0.3 * (i - 1))), 0.75) : ty;
      this.tailY[i] += (srcY - this.tailY[i]) * tk; this.tailP[i] += (tpv - this.tailP[i]) * Math.min(1, tk * 1.2);
      fk(def.tailBones[i], (this.tailY[i] - (i ? this.tailY[i - 1] : 0)), (this.tailP[i] - (i ? this.tailP[i - 1] : 0)), 0, 0, 0, 0);
    }
    // skin matrices for FK bones: S = W * T(-rest), chest gets breathing scale
    for (let i = 0; i < this.nb; i++) {
      const b = B[i]; if (b.leg) continue;
      const o = i * 12, p = b.p; let sx = 1, sy = 1;
      if (i === bi.chest) { sx = 1 + F[PX.breath] * u.breath; sy = 1 + F[PX.breath] * u.breath * 0.5; }
      else if (i === bi.spine1) { sx = 1 + F[PX.breath] * u.breath * 0.6; }
      for (let r = 0; r < 3; r++) {
        const a = W[o + r * 4] * sx, bb = W[o + r * 4 + 1] * sy, c = W[o + r * 4 + 2];
        S[o + r * 4] = a; S[o + r * 4 + 1] = bb; S[o + r * 4 + 2] = c; S[o + r * 4 + 3] = W[o + r * 4 + 3] - (a * p[0] + bb * p[1] + c * p[2]);
      }
    }
    // eyelids: rotate about each eye's corner axis, parented to the head
    const hs = bi.head * 12, tm = this.tmp, lid = clamp(F[PX.lid], -0.25, 1);
    for (let e = 0; e < def.eyes.length; e++) {
      const ey = def.eyes[e], ax = ey.axis, c = ey.c;
      for (let part = 0; part < 2; part++) {
        const bidx = part ? ey.lower : ey.upper; if (bidx === undefined) continue;
        const ang = (part ? -ey.closeL : ey.closeU) * lid * ey.sign, cs = Math.cos(ang), sn = Math.sin(ang), t1 = 1 - cs, x = ax[0], y = ax[1], z = ax[2];
        tm[0] = t1 * x * x + cs; tm[1] = t1 * x * y - sn * z; tm[2] = t1 * x * z + sn * y;
        tm[4] = t1 * x * y + sn * z; tm[5] = t1 * y * y + cs; tm[6] = t1 * y * z - sn * x;
        tm[8] = t1 * x * z - sn * y; tm[9] = t1 * y * z + sn * x; tm[10] = t1 * z * z + cs;
        tm[3] = c[0] - (tm[0] * c[0] + tm[1] * c[1] + tm[2] * c[2]); tm[7] = c[1] - (tm[4] * c[0] + tm[5] * c[1] + tm[6] * c[2]); tm[11] = c[2] - (tm[8] * c[0] + tm[9] * c[1] + tm[10] * c[2]);
        for (let k = 0; k < 12; k++) tm[12 + k] = S[hs + k];
        mul34(S, bidx * 12, tm, 12, tm, 0);
      }
    }
    for (let li = 0; li < 4; li++) this._leg(li, F);
  }
  _leg(li, F) {
    const lg = this.def.legs[li], W = this.W, S = this.S, jp = this.jp, jo = li * 18, b = LB + li * LN, side = lg.side, front = lg.front, u = this.u;
    const R0 = lg.rest; // rest joints: [root(S0 or H), P (front only), mid, C, F, G] each [x,y,z]
    // root
    const pb = (front ? this.bi.chest : this.bi.hips) * 12;
    let rx, ry, rz, o = jo;
    tp3(W, pb, R0[0][0] - lg.pp[0], R0[0][1] - lg.pp[1], R0[0][2] - lg.pp[2], jp, o);
    if (front) { // scapula swing in the chest frame
      const a = F[b + 7], vy = R0[1][1] - R0[0][1], vz = R0[1][2] - R0[0][2], cs = Math.cos(a), sn = Math.sin(a);
      const ly = vy * cs - vz * sn, lz = vy * sn + vz * cs, lx = R0[1][0] - R0[0][0];
      jp[o + 3] = jp[o] + W[pb] * lx + W[pb + 1] * ly + W[pb + 2] * lz; jp[o + 4] = jp[o + 1] + W[pb + 4] * lx + W[pb + 5] * ly + W[pb + 6] * lz; jp[o + 5] = jp[o + 2] + W[pb + 8] * lx + W[pb + 9] * ly + W[pb + 10] * lz;
      rx = jp[o + 3]; ry = jp[o + 4]; rz = jp[o + 5];
    } else { rx = jp[o]; ry = jp[o + 1]; rz = jp[o + 2]; jp[o + 3] = rx; jp[o + 4] = ry; jp[o + 5] = rz; }
    const Rr = front ? R0[1] : R0[0], G0 = R0[5], F0 = R0[4], C0 = R0[3];
    // foot, fetlock
    let gx = G0[0] + side * F[b], gy = Math.max(G0[1] + F[b + 1], 0), gz = G0[2] + F[b + 2];
    let a = F[b + 4], cs = Math.cos(a), sn = Math.sin(a), vy = F0[1] - G0[1], vz = F0[2] - G0[2];
    let fx = gx, fy = gy + vy * cs - vz * sn, fz = gz + vy * sn + vz * cs;
    // cannon: follows the limb line (auto) plus the explicit angle
    const hz = (fz - rz) - (F0[2] - Rr[2]), hy = Math.max(ry - fy, 1e-3);
    a = -lg.auto * Math.atan2(hz, hy + Math.abs(hz) * 0.5) * (1 - clamp(F[b + 8], 0, 1)) + F[b + 3];
    cs = Math.cos(a); sn = Math.sin(a); vy = C0[1] - F0[1]; vz = C0[2] - F0[2];
    let cx = fx, cy = fy + vy * cs - vz * sn, cz = fz + vy * sn + vz * cs;
    // two-bone IK root -> C
    let dx = cx - rx, dy = cy - ry, dz = cz - rz, d = Math.hypot(dx, dy, dz) || 1e-6;
    const l1 = lg.l1, l2 = lg.l2, dc = clamp(d, Math.abs(l1 - l2) + 1e-4, (l1 + l2) * 0.9995);
    dx /= d; dy /= d; dz /= d;
    if (dc !== d) { const sh = dc - d; cx += dx * sh; cy += dy * sh; cz += dz * sh; fx += dx * sh; fy += dy * sh; fz += dz * sh; gx += dx * sh; gy += dy * sh; gz += dz * sh; }
    let px = side * F[b + 6], py = F[b + 5], pz = front ? -1 : 1;
    const pd = px * dx + py * dy + pz * dz; px -= dx * pd; py -= dy * pd; pz -= dz * pd;
    const pl = Math.hypot(px, py, pz) || 1; px /= pl; py /= pl; pz /= pl;
    const ka = (l1 * l1 - l2 * l2 + dc * dc) / (2 * dc), kh = Math.sqrt(Math.max(l1 * l1 - ka * ka, 0));
    const mx = rx + dx * ka + px * kh, my = ry + dy * ka + py * kh, mz = rz + dz * ka + pz * kh;
    // plane normal (kept on the +x side)
    let nx = dy * pz - dz * py, ny = dz * px - dx * pz, nz = dx * py - dy * px; if (nx < 0) { nx = -nx; ny = -ny; nz = -nz; }
    o = jo + 6; jp[o] = mx; jp[o + 1] = my; jp[o + 2] = mz; jp[o + 3] = cx; jp[o + 4] = cy; jp[o + 5] = cz; jp[o + 6] = fx; jp[o + 7] = fy; jp[o + 8] = fz; jp[o + 9] = gx; jp[o + 10] = gy; jp[o + 11] = gz;
    // bone skin matrices from joint pairs
    const bn = lg.bones, n0 = front ? 0 : 1;
    for (let k = 0; k < bn.length; k++) {
      const j0 = jo + (k + n0) * 3, j1 = j0 + 3, ik = (k + n0 === 1 || k + n0 === 2);
      let ex = jp[j1] - jp[j0], ey = jp[j1 + 1] - jp[j0 + 1], ez = jp[j1 + 2] - jp[j0 + 2]; const el = Math.hypot(ex, ey, ez) || 1; ex /= el; ey /= el; ez /= el;
      const ax = ik ? nx : 1, ay = ik ? ny : 0, az = ik ? nz : 0;
      let zx = ay * ez - az * ey, zy = az * ex - ax * ez, zz = ax * ey - ay * ex; const zl = Math.hypot(zx, zy, zz) || 1; zx /= zl; zy /= zl; zz /= zl;
      const xx = ey * zz - ez * zy, xy = ez * zx - ex * zz, xz = ex * zy - ey * zx;
      const Ri = lg.restRot[k], so = bn[k] * 12, p0 = R0[k + n0]; // Ri rows = rest axes (X, d, Z)
      for (let c = 0; c < 3; c++) {
        S[so + c] = xx * Ri[c] + ex * Ri[3 + c] + zx * Ri[6 + c]; S[so + 4 + c] = xy * Ri[c] + ey * Ri[3 + c] + zy * Ri[6 + c]; S[so + 8 + c] = xz * Ri[c] + ez * Ri[3 + c] + zz * Ri[6 + c];
      }
      S[so + 3] = jp[j0] - (S[so] * p0[0] + S[so + 1] * p0[1] + S[so + 2] * p0[2]); S[so + 7] = jp[j0 + 1] - (S[so + 4] * p0[0] + S[so + 5] * p0[1] + S[so + 6] * p0[2]); S[so + 11] = jp[j0 + 2] - (S[so + 8] * p0[0] + S[so + 9] * p0[1] + S[so + 10] * p0[2]);
    }
  }
}

/** Build per-leg rig data from rest joints. joints: array of [x,y,z] root..ground (front: 6, hind: 5 -> padded). */
export function legDef(front, side, joints, boneIdx, parentRest, auto) {
  const rest = front ? joints : [joints[0], joints[0], joints[1], joints[2], joints[3], joints[4]];
  const n0 = front ? 0 : 1, restRot = [];
  for (let k = 0; k < boneIdx.length; k++) {
    const a = rest[k + n0], b = rest[k + n0 + 1];
    let ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2]; const el = Math.hypot(ex, ey, ez) || 1; ex /= el; ey /= el; ez /= el;
    let zx = 0, zy = -ez, zz = ey; const zl = Math.hypot(zx, zy, zz) || 1; zy /= zl; zz /= zl; // X(1,0,0) x d
    const xx = ey * zz - ez * zy, xy = ez * zx - ex * zz, xz = ex * zy - ey * zx;
    restRot.push([xx, xy, xz, ex, ey, ez, zx, zy, zz]);
  }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  return { front, side, rest, bones: boneIdx, restRot, pp: parentRest, l1: dist(rest[1], rest[2]), l2: dist(rest[2], rest[3]), auto };
}

// MyLifeVR outdoor kit: shared core (colors, noise, cached materials, geometry builder).
// Every geometry made here carries position/normal/uv/color so results merge with mergeByMaterial().
import * as THREE from '../three.js';
import { rng, canvasTexture, clamp, lerp, smooth } from './util.js';

export { THREE, rng, clamp, lerp, smooth };

const _c = new THREE.Color();
const linCache = new Map();
/** sRGB hex (or css string) -> linear [r,g,b]. Arrays pass through untouched (already linear). */
export function lin(c) {
  if (Array.isArray(c)) return c;
  let v = linCache.get(c);
  if (!v) { _c.set(c); v = [_c.r, _c.g, _c.b]; linCache.set(c, v); }
  return v;
}
export const mixc = (a, b, t) => { a = lin(a); b = lin(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export const mulc = (a, k) => { a = lin(a); return [a[0] * k, a[1] * k, a[2] * k]; };
/** linear [r,g,b] -> sRGB hex number */
export function hexOf(a) { a = lin(a); return _c.setRGB(a[0], a[1], a[2]).getHex(); }
/** sRGB hex -> 'rgb(r,g,b)' for canvas painting, with optional brightness multiplier. */
export function css(hex, k = 1, a = 1) {
  const r = clamp(((hex >> 16) & 255) * k, 0, 255) | 0, g = clamp(((hex >> 8) & 255) * k, 0, 255) | 0, b = clamp((hex & 255) * k, 0, 255) | 0;
  return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
}

// ---------------------------------------------------------------- noise
const fieldCache = new Map();
/** Tileable value-noise field n x n (Float32Array, 0..1) with `cells` lattice cells per side (cellsY optional for stretched noise). */
export function field(n, cells, seed, cellsY = cells) {
  const key = n + ':' + cells + ':' + cellsY + ':' + seed;
  let out = fieldCache.get(key);
  if (out) return out;
  const r = rng(seed * 7919 + cells), g = new Float32Array(cells * cellsY);
  for (let i = 0; i < g.length; i++) g[i] = r();
  out = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    const fy = y / n * cellsY, y0 = Math.floor(fy), ty = smooth(fy - y0), y1 = (y0 + 1) % cellsY;
    for (let x = 0; x < n; x++) {
      const fx = x / n * cells, x0 = Math.floor(fx), tx = smooth(fx - x0), x1 = (x0 + 1) % cells;
      const a = g[y0 * cells + x0], b = g[y0 * cells + x1], c = g[y1 * cells + x0], d = g[y1 * cells + x1];
      out[y * n + x] = a + (b - a) * tx + (c - a + (a - b + d - c) * tx) * ty;
    }
  }
  if (fieldCache.size > 40) fieldCache.clear();
  fieldCache.set(key, out);
  return out;
}
/** Tileable fractal noise (0..1). */
export function fbm(n, cells, oct, seed, gain = 0.5) {
  const out = new Float32Array(n * n);
  let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const c = Math.min(cells << o, n >> 1), f = field(n, c, seed + o * 31);
    for (let i = 0; i < out.length; i++) out[i] += f[i] * amp;
    tot += amp; amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
/** Non-periodic 2D value noise function (for terrain and tone maps). Returns f(x, y) in 0..1. */
export function noise2(seed = 1) {
  const s = (seed * 2654435761) >>> 0;
  const h = (x, y) => { let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + s) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  return (x, y) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), tx = smooth(x - x0), ty = smooth(y - y0);
    const a = h(x0, y0), b = h(x0 + 1, y0), c = h(x0, y0 + 1), d = h(x0 + 1, y0 + 1);
    return a + (b - a) * tx + (c - a + (a - b + d - c) * tx) * ty;
  };
}
export function fbm2(seed = 1, oct = 4) {
  const n = noise2(seed);
  return (x, y) => { let v = 0, a = 0.5, t = 0; for (let o = 0; o < oct; o++) { v += n(x, y) * a; t += a; a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; } return v / t; };
}

// ---------------------------------------------------------------- textures
/** Per-pixel painted canvas texture. paint(data, w, h, ctx) fills RGBA bytes; after(ctx, w, h) may draw on top. */
export function pixTex(key, size, paint, opts = {}) {
  return canvasTexture(key, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    paint(img.data, w, h);
    ctx.putImageData(img, 0, 0);
    if (opts.after) opts.after(ctx, w, h);
  }, { size, ...opts });
}
/** Call cb(x, y) for point (x,y) and for its wrapped copies so strokes tile seamlessly. m = stroke reach in px. */
export function wrapAt(w, h, x, y, m, cb) {
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    const px = x + dx * w, py = y + dy * h;
    if (px > -m && px < w + m && py > -m && py < h + m) cb(px, py);
  }
}
const alphaCache = new Map();
/**
 * Alpha-tested texture built from a canvas: transparent pixels get the average opaque color so
 * mip levels do not grow dark fringes. Returns a mipmapped DataTexture.
 */
export function alphaTex(key, size, draw, opts = {}) {
  if (alphaCache.has(key)) return alphaCache.get(key);
  const w = opts.w || size, h = opts.h || size;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const src = ctx.getImageData(0, 0, w, h).data, d = new Uint8Array(w * h * 4);
  const cells = opts.cells || 1, cw = w / cells, ch = h / cells;
  for (let cy = 0; cy < cells; cy++) for (let cx = 0; cx < cells; cx++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = cy * ch; y < (cy + 1) * ch; y++) for (let x = cx * cw; x < (cx + 1) * cw; x++) {
      const i = (y * w + x) * 4; if (src[i + 3] > 200) { r += src[i]; g += src[i + 1]; b += src[i + 2]; n++; }
    }
    if (n) { r /= n; g /= n; b /= n; } else { r = g = b = 128; }
    for (let y = cy * ch; y < (cy + 1) * ch; y++) for (let x = cx * cw; x < (cx + 1) * cw; x++) {
      const i = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4, a = src[i + 3];
      if (a > 8) { d[o] = src[i]; d[o + 1] = src[i + 1]; d[o + 2] = src[i + 2]; }
      else { d[o] = r; d[o + 1] = g; d[o + 2] = b; }
      d[o + 3] = a;
    }
  }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  if (opts.wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
  t.needsUpdate = true;
  alphaCache.set(key, t);
  return t;
}

const S2L = new Uint8Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; S2L[i] = Math.round(255 * (c < 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))); }
/** sRGB byte -> linear byte (for textures stored linear so soft alpha stays exact on every renderer). */
export const s2l = v => S2L[clamp(v | 0, 0, 255)];
const dataCache = new Map();
/** Cached RGBA DataTexture stored in linear space (no canvas, exact alpha). fill(d, w, h) writes bytes. */
export function dataTex(key, w, h, fill, opts = {}) {
  if (dataCache.has(key)) return dataCache.get(key);
  const d = new Uint8Array(w * h * 4);
  fill(d, w, h);
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
  t.colorSpace = opts.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.anisotropy = opts.aniso ?? 2;
  if (opts.wrap !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
  t.needsUpdate = true;
  dataCache.set(key, t);
  return t;
}

// ---------------------------------------------------------------- materials
const M = new Map();
/** Cached material by key. */
export function cmat(key, make) {
  let m = M.get(key);
  if (!m) { m = make(); m.name = key; M.set(key, m); }
  return m;
}
/** Universal untextured, vertex-colored matte material (trim, posts, plastic, painted metal). */
export const paint = () => cmat('o-paint', () => new THREE.MeshLambertMaterial({ vertexColors: true }));
/** Vertex-colored glossy material (bare metal, wet things). */
export const gloss = () => cmat('o-gloss', () => new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0x555555 }));
/** Unlit vertex-colored material (emissive cards, lamps). */
export const glow = () => cmat('o-glow', () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
/** Textured Lambert with vertex tint. */
export const tmat = (key, tex, extra) => cmat(key, () => new THREE.MeshLambertMaterial({ map: tex(), vertexColors: true, ...extra }));

function shadowMat() {
  return cmat('o-shadow', () => {
    const tex = canvasTexture('o-shadow', (c, w, h) => {
      const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.62)'); g.addColorStop(0.8, 'rgba(255,255,255,0.16)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    }, { size: 64, wrap: false, srgb: false });
    const m = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, color: 0x000000, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.userData.ro = 1;
    return m;
  });
}

// ---------------------------------------------------------------- builder
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
const WHITE = [1, 1, 1];
const geoCache = new Map();
function cached(key, make) { let g = geoCache.get(key); if (!g) { g = make(); geoCache.set(key, g); } return g; }

/**
 * Accumulates geometry per material and emits one Mesh per material.
 * Primitive options `o`: { c: tint (hex|linear array), ao: [bottomFactor, topFactor], r: [rx,ry,rz], ry, s: scale,
 *                          uv: meters-per-uv scale or false to keep own uvs, rect: [u0,v0,u1,v1] atlas rect }
 */
export class Builder {
  constructor(name = 'outdoor') { this.name = name; this.b = new Map(); this.extra = []; this.stack = [new THREE.Matrix4()]; }
  get top() { return this.stack[this.stack.length - 1]; }
  /** Push a local frame: translate, rotate about Y, uniform scale. */
  push(x = 0, y = 0, z = 0, ry = 0, s = 1) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(s, s, s));
    this.stack.push(this.top.clone().multiply(_m));
    return this;
  }
  pushM(m) { this.stack.push(this.top.clone().multiply(m)); return this; }
  pop() { this.stack.pop(); return this; }
  bucket(mat) {
    let k = this.b.get(mat);
    if (!k) { k = { mat, pos: [], nor: [], uv: [], col: [], idx: [], n: 0 }; this.b.set(mat, k); }
    return k;
  }
  /** Append a BufferGeometry (not modified). */
  geo(mat, g, x = 0, y = 0, z = 0, o = {}) {
    const k = this.bucket(mat), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color;
    const r = o.r, sc = o.s;
    _e.set(r ? r[0] : 0, r ? r[1] : (o.ry || 0), r ? r[2] : 0);
    if (Array.isArray(sc)) _s.set(sc[0], sc[1], sc[2]); else _s.setScalar(sc || 1);
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s);
    _m2.multiplyMatrices(this.top, _m);
    _nm.getNormalMatrix(_m2);
    const c = o.c !== undefined ? lin(o.c) : WHITE, ao = o.ao, uvs = o.uv, rect = o.rect;
    let y0 = 0, yh = 1;
    if (ao) { if (!g.boundingBox) g.computeBoundingBox(); y0 = g.boundingBox.min.y; yh = Math.max(1e-6, g.boundingBox.max.y - y0); }
    const base = k.n, e = _m2.elements, ne = _nm.elements;
    for (let i = 0; i < P.count; i++) {
      const px = P.getX(i), py = P.getY(i), pz = P.getZ(i);
      k.pos.push(e[0] * px + e[4] * py + e[8] * pz + e[12], e[1] * px + e[5] * py + e[9] * pz + e[13], e[2] * px + e[6] * py + e[10] * pz + e[14]);
      let nx = 0, ny = 1, nz = 0;
      if (N) { nx = N.getX(i); ny = N.getY(i); nz = N.getZ(i); }
      if (o.nUp) { nx = lerp(nx, 0, o.nUp); ny = lerp(ny, 1, o.nUp); nz = lerp(nz, 0, o.nUp); }
      _n.set(ne[0] * nx + ne[3] * ny + ne[6] * nz, ne[1] * nx + ne[4] * ny + ne[7] * nz, ne[2] * nx + ne[5] * ny + ne[8] * nz).normalize();
      k.nor.push(_n.x, _n.y, _n.z);
      let u = U ? U.getX(i) : 0, v = U ? U.getY(i) : 0;
      if (rect) { u = rect[0] + (rect[2] - rect[0]) * u; v = rect[1] + (rect[3] - rect[1]) * v; }
      else if (uvs !== false && uvs !== undefined) {
        // box projection in local (scaled) meters
        const sx = px * _s.x, sy = py * _s.y, sz = pz * _s.z, ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), k2 = uvs === true ? 1 : uvs;
        if (ay >= ax && ay >= az) { u = sx * k2; v = -sz * k2; } else if (ax >= az) { u = -sz * Math.sign(nx || 1) * k2; v = sy * k2; } else { u = sx * Math.sign(nz || 1) * k2; v = sy * k2; }
        if (o.uo) { u += o.uo[0]; v += o.uo[1]; }
      }
      k.uv.push(u, v);
      let f = 1;
      if (ao) f = lerp(ao[0], ao[1], (py - y0) / yh);
      if (C) k.col.push(C.getX(i) * c[0] * f, C.getY(i) * c[1] * f, C.getZ(i) * c[2] * f); else k.col.push(c[0] * f, c[1] * f, c[2] * f);
    }
    const flip = _m2.determinant() < 0;
    if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { if (flip) k.idx.push(base + a[i], base + a[i + 2], base + a[i + 1]); else k.idx.push(base + a[i], base + a[i + 1], base + a[i + 2]); } }
    else for (let i = 0; i < P.count; i += 3) k.idx.push(base + i, base + i + 1, base + i + 2);
    k.n += P.count;
    return this;
  }
  /** Box sitting on y (bottom-centered at x,y,z). UVs in meters. */
  box(mat, w, h, d, x = 0, y = 0, z = 0, o = {}) {
    const g = cached('box', () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
    const s = o.s || 1;
    return this.geo(mat, g, x, y, z, { uv: 1, ...o, s: [w * s, h * s, d * s] });
  }
  /** Upright cylinder / cone frustum, bottom-centered. */
  cyl(mat, rTop, rBot, h, x = 0, y = 0, z = 0, o = {}) {
    const seg = o.seg || 8, key = 'cyl' + seg + ':' + (rTop / (rBot || 1e-6)).toFixed(3) + (o.open ? 'o' : '');
    const g = cached(key, () => new THREE.CylinderGeometry(rTop / (rBot || 1e-6), 1, 1, seg, 1, !!o.open).translate(0, 0.5, 0));
    const rb = rBot || 1e-6;
    return this.geo(mat, g, x, y, z, { ...o, uv: false, s: [rb, h, rb], rect: o.rect || [0, 0, Math.max(1, Math.round(6.283 * Math.max(rTop, rBot) * (o.uvk || 1))), h * (o.uvk || 1)] });
  }
  sphere(mat, r, x = 0, y = 0, z = 0, o = {}) {
    const ws = o.ws || 10, hs = o.hs || 6, g = cached('sph' + ws + ':' + hs, () => new THREE.SphereGeometry(1, ws, hs));
    return this.geo(mat, g, x, y, z, { uv: false, ...o, s: Array.isArray(o.s) ? [o.s[0] * r, o.s[1] * r, o.s[2] * r] : r });
  }
  /** Vertical quad facing +Z (before rotation), bottom-centered. */
  quad(mat, w, h, x = 0, y = 0, z = 0, o = {}) {
    const g = cached('quad', () => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0));
    return this.geo(mat, g, x, y, z, { uv: o.rect ? false : 1, ...o, s: [w, h, 1] });
  }
  /** Horizontal quad facing up, centered on (x, z) at height y. */
  flat(mat, w, d, x = 0, y = 0, z = 0, o = {}) {
    const g = cached('flat', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
    return this.geo(mat, g, x, y, z, { uv: o.rect ? false : 1, ...o, s: [w, 1, d] });
  }
  /**
   * Planar polygon from 3D points (counter-clockwise seen from the front). Flat normal; UVs in meters along the plane
   * (u = horizontal direction in the plane, v = up-slope).
   */
  poly(mat, pts, o = {}) {
    const k = this.bucket(mat), e = this.top.elements, c = o.c !== undefined ? lin(o.c) : WHITE;
    const a = pts[0], b = pts[1], d = pts[2];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    // in-plane axes: U horizontal (n x up), V = n x U
    let tx = -nz, ty = 0, tz = nx; let tl = Math.hypot(tx, tz);
    if (tl < 1e-4) { tx = 1; tz = 0; tl = 1; }
    tx /= tl; tz /= tl;
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    _nm.getNormalMatrix(this.top);
    const ne = _nm.elements;
    _n.set(ne[0] * nx + ne[3] * ny + ne[6] * nz, ne[1] * nx + ne[4] * ny + ne[7] * nz, ne[2] * nx + ne[5] * ny + ne[8] * nz).normalize();
    const base = k.n, sc = o.uv === undefined ? 1 : o.uv, cols = o.cols;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      k.pos.push(e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]);
      k.nor.push(_n.x, _n.y, _n.z);
      if (o.uvs) k.uv.push(o.uvs[i][0], o.uvs[i][1]);
      else k.uv.push((p[0] * tx + p[1] * ty + p[2] * tz) * sc, -(p[0] * bx + p[1] * by + p[2] * bz) * sc);
      const f = cols ? cols[i] : 1;
      k.col.push(c[0] * f, c[1] * f, c[2] * f);
    }
    for (let i = 1; i < pts.length - 1; i++) k.idx.push(base, base + i, base + i + 1);
    if (o.double) for (let i = 1; i < pts.length - 1; i++) k.idx.push(base, base + i + 1, base + i);
    k.n += pts.length;
    return this;
  }
  /** Round tube through points with per-point radius (branches, wires, rails). */
  tube(mat, pts, radii, o = {}) {
    const seg = o.seg || 5, k = this.bucket(mat), e = this.top.elements, c = o.c !== undefined ? lin(o.c) : WHITE, base = k.n;
    let ux = 0, uy = 1, uz = 0, len = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
      if (i > 0) len += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
      // perpendicular frame
      if (Math.abs(dy) > 0.95) { ux = 1; uy = 0; uz = 0; } else { ux = 0; uy = 1; uz = 0; }
      let sx = dy * uz - dz * uy, sy = dz * ux - dx * uz, sz = dx * uy - dy * ux; const sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl;
      const tx = sy * dz - sz * dy, ty = sz * dx - sx * dz, tz = sx * dy - sy * dx;
      const r = Array.isArray(radii) ? radii[i] : radii, f = o.cols ? o.cols[i] : 1;
      for (let j = 0; j <= seg; j++) {
        const a2 = j / seg * 6.2832, cs = Math.cos(a2), sn = Math.sin(a2);
        const nx = sx * cs + tx * sn, ny = sy * cs + ty * sn, nz = sz * cs + tz * sn;
        const x = p[0] + nx * r, y = p[1] + ny * r, z = p[2] + nz * r;
        k.pos.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
        _n.set(e[0] * nx + e[4] * ny + e[8] * nz, e[1] * nx + e[5] * ny + e[9] * nz, e[2] * nx + e[6] * ny + e[10] * nz).normalize();
        k.nor.push(_n.x, _n.y, _n.z);
        k.uv.push(j / seg * (o.uvu || 1), len * (o.uvk || 1));
        k.col.push(c[0] * f, c[1] * f, c[2] * f);
      }
    }
    const w = seg + 1;
    for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < seg; j++) {
      const a = base + i * w + j, b = a + 1, c2 = a + w, d = c2 + 1;
      k.idx.push(a, c2, b, b, c2, d);
    }
    k.n += pts.length * w;
    return this;
  }
  /**
   * Free quad from 4 points (p0 bottom-left, p1 bottom-right, p2 top-right, p3 top-left) with one shared normal `n`
   * (foliage cards shade as part of a volume). rect = atlas rect. col = tint or [bottomTint, topTint]. Double-wound by default.
   */
  quad4(mat, pts, rect, n, col, double = true) {
    const k = this.bucket(mat), e = this.top.elements, base = k.n, two = Array.isArray(col) && Array.isArray(col[0]);
    const cb = two ? col[0] : (col !== undefined ? lin(col) : WHITE), ct = two ? col[1] : cb;
    _n.set(e[0] * n[0] + e[4] * n[1] + e[8] * n[2], e[1] * n[0] + e[5] * n[1] + e[9] * n[2], e[2] * n[0] + e[6] * n[1] + e[10] * n[2]).normalize();
    for (let i = 0; i < 4; i++) {
      const p = pts[i];
      k.pos.push(e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]);
      k.nor.push(_n.x, _n.y, _n.z);
      k.uv.push(i === 0 || i === 3 ? rect[0] : rect[2], i < 2 ? rect[1] : rect[3]);
      const c = i < 2 ? cb : ct; k.col.push(c[0], c[1], c[2]);
    }
    k.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    if (double) k.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    k.n += 4;
    return this;
  }
  /** Card centered at c spanning +-u and +-v (half-extent vectors). */
  card(mat, c, u, v, rect, n, col, double = true) {
    return this.quad4(mat, [[c[0] - u[0] - v[0], c[1] - u[1] - v[1], c[2] - u[2] - v[2]], [c[0] + u[0] - v[0], c[1] + u[1] - v[1], c[2] + u[2] - v[2]], [c[0] + u[0] + v[0], c[1] + u[1] + v[1], c[2] + u[2] + v[2]], [c[0] - u[0] + v[0], c[1] - u[1] + v[1], c[2] - u[2] + v[2]]], rect, n, col, double);
  }
  /** Soft contact shadow decal on the ground (shared material, merges into one draw call). */
  shadow(rx, rz, x = 0, z = 0, opacity = 0.4, y = 0.015, ry = 0) {
    const g = cached('flat', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
    // opacity is carried by vertex color: the material multiplies map alpha, so shade via extra darkness layers
    const n = opacity > 0.55 ? 2 : 1;
    for (let i = 0; i < n; i++) this.geo(shadowMat(), g, x, y + i * 0.002, z, { uv: false, s: [rx * 2, 1, rz * 2], ry });
    return this;
  }
  /** Attach a ready object (dynamic parts, instanced meshes) at the current frame. */
  add(obj, dynamic = false) {
    if (dynamic) obj.userData.dynamic = true;
    obj.applyMatrix4(this.top);
    this.extra.push(obj);
    return obj;
  }
  /** Emit a Group: one Mesh per material + attached extras. */
  build(name) {
    const g = new THREE.Group(); g.name = name || this.name;
    for (const k of this.b.values()) {
      if (!k.n) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(k.pos), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(k.nor), 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(k.uv), 2));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(k.col), 3));
      geo.setIndex(new THREE.BufferAttribute(k.n > 65535 ? new Uint32Array(k.idx) : new Uint16Array(k.idx), 1));
      geo.computeBoundingSphere(); geo.computeBoundingBox();
      const m = new THREE.Mesh(geo, k.mat);
      m.renderOrder = k.mat.userData.ro || 0;
      m.name = k.mat.name || 'mesh';
      g.add(m);
    }
    for (const o of this.extra) g.add(o);
    return g;
  }
}

/** Station helper: { pos:[x,y,z], yaw } with yaw 0 looking down -Z. */
export const station = (x, z, yaw = 0, y = 0) => ({ pos: [x, y, z], yaw });
/** yaw that looks from (x,z) toward (tx,tz). */
export const yawTo = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));

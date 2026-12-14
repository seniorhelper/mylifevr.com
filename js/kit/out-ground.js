// MyLifeVR outdoor kit: ground planes, rolling terrain, roads and paths, excavation pit, mounds, puddles.
import * as THREE from '../three.js';
import { rng, clamp, lerp, smooth, lin, mixc, fbm2, noise2, Builder, paint } from './out-core.js';
import { groundMat, groundDecalMat, softStripMat, markMat, puddleMat, GROUND_TILE, GROUND_AVG, surf } from './out-tex.js';

const ORGANIC = { lawn: 1, 'dry-grass': 1, pasture: 1, dirt: 1, gravel: 1, sand: 1, snow: 1 };
const TONE = { lawn: 0.2, 'dry-grass': 0.2, pasture: 0.26, dirt: 0.2, gravel: 0.12, asphalt: 0.14, concrete: 0.1, sand: 0.12, snow: 0.08 };
function meshOf(pos, nor, uv, col, idx, mat, name) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, col.length / (pos.length / 3)));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : idx);
  g.computeBoundingSphere(); g.computeBoundingBox();
  const m = new THREE.Mesh(g, mat); m.name = name; m.renderOrder = mat.userData.ro || 0; return m;
}
/** Large-scale tone function for a ground type: returns [r,g,b] multipliers at (x,z). */
function toner(type, seed, amount) {
  const a = fbm2(seed + 11, 3), b = noise2(seed + 23), k = amount ?? TONE[type] ?? 0.15, out = [1, 1, 1];
  return (x, z) => {
    const f = 1 + k * ((a(x / 19, z / 19) - 0.5) * 2.4 + (b(x / 4.7, z / 4.7) - 0.5) * 0.7), h = (b(x / 31 + 40, z / 31) - 0.5) * k;
    out[0] = f * (1 + h * 0.9); out[1] = f; out[2] = f * (1 - h * 1.1); return out;
  };
}

/**
 * Flat ground. opts: { size: n | [w, d], type, seed, cell = auto, tone, holes: [{x,z,w,d}], horizon: radius (0 = none), y = 0 }
 * Returns a Group (one mesh). UVs are in meters; the texture never reads as a flat color thanks to the vertex tone map.
 */
export function ground(opts = {}) {
  const { type = 'lawn', seed = 1, holes = [], horizon = 0, y = 0 } = opts;
  const w = Array.isArray(opts.size) ? opts.size[0] : (opts.size || 60), d = Array.isArray(opts.size) ? opts.size[1] : (opts.size || 60);
  const cell = opts.cell || clamp(Math.max(w, d) / 44, 1, 8), tn = toner(type, seed, opts.tone);
  const hs = holes.map(h => ({ x0: h.x - h.w / 2, x1: h.x + h.w / 2, z0: h.z - h.d / 2, z1: h.z + h.d / 2 }));
  const axis = (len, extra) => { const n = Math.max(1, Math.round(len / cell)), a = []; for (let i = 0; i <= n; i++) a.push(-len / 2 + len * i / n); for (const v of extra) a.push(v); return [...new Set(a.filter(v => v >= -len / 2 && v <= len / 2).map(v => +v.toFixed(3)))].sort((p, q) => p - q); };
  const xs = axis(w, hs.flatMap(h => [h.x0, h.x1])), zs = axis(d, hs.flatMap(h => [h.z0, h.z1]));
  const pos = [], nor = [], uv = [], col = [], idx = [], rot = ORGANIC[type] ? 0.31 : 0, cr = Math.cos(rot), sr = Math.sin(rot);
  const push = (x, z, k = 1) => { const t = tn(x, z); pos.push(x, y, z); nor.push(0, 1, 0); uv.push(x * cr - z * sr, -(x * sr + z * cr)); col.push(t[0] * k, t[1] * k, t[2] * k); };
  for (const z of zs) for (const x of xs) push(x, z);
  const nx = xs.length;
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2;
    if (hs.some(h => cx > h.x0 && cx < h.x1 && cz > h.z0 && cz < h.z1)) continue;
    const a = j * nx + i, b = a + 1, c = a + nx, e = c + 1; idx.push(a, c, b, b, c, e);
  }
  if (horizon > Math.max(w, d) / 2) {
    // skirt out to the horizon so the scene never ends in a void (fog blends it into the sky)
    const ring = []; const N = 12;
    for (let i = 0; i < N; i++) ring.push([-w / 2 + w * i / N, -d / 2]);
    for (let i = 0; i < N; i++) ring.push([w / 2, -d / 2 + d * i / N]);
    for (let i = 0; i < N; i++) ring.push([w / 2 - w * i / N, d / 2]);
    for (let i = 0; i < N; i++) ring.push([-w / 2, d / 2 - d * i / N]);
    const base = pos.length / 3, n = ring.length;
    for (const [x, z] of ring) { const l = Math.hypot(x, z) || 1, m = (Math.max(w, d) / 2 + horizon) / 2; push(x, z); push(x / l * m, z / l * m, 0.98); push(x / l * horizon, z / l * horizon, 0.96); }
    for (let i = 0; i < n; i++) { const a = base + i * 3, b = base + ((i + 1) % n) * 3; idx.push(a, a + 1, b, b, a + 1, b + 1, a + 1, a + 2, b + 1, b + 1, a + 2, b + 2); }
  }
  const g = new THREE.Group(); g.name = 'ground-' + type;
  g.add(meshOf(pos, nor, uv, col, idx, groundMat(type), 'ground-' + type));
  return g;
}
/**
 * Gentle rolling terrain. opts: { size = 400, seed, relief = 6 (meters peak-to-valley), type = 'pasture', segments = 72, flat = 0 (level radius around origin), scale = 110 }
 * Returns { group, heightAt(x, z) }.
 */
export function terrain(opts = {}) {
  const { size = 400, seed = 1, relief = 6, type = 'pasture', segments = 72, flat = 0, scale = 110 } = opts;
  const f = fbm2(seed + 5, 4), tn = toner(type, seed, opts.tone);
  const heightAt = (x, z) => {
    const h = (f(x / scale + 31.7, z / scale - 12.3) - 0.5) * 2 * relief, r = Math.hypot(x, z);
    return flat > 0 ? h * smooth(clamp((r - flat) / (flat * 1.5 + 8), 0, 1)) : h;
  };
  const pos = [], nor = [], uv = [], col = [], idx = [], n = segments + 1, rot = 0.31, cr = Math.cos(rot), sr = Math.sin(rot), e = size / segments;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -size / 2 + i * e, z = -size / 2 + j * e, h = heightAt(x, z);
    const hx = heightAt(x + 1, z) - heightAt(x - 1, z), hz = heightAt(x, z + 1) - heightAt(x, z - 1), nl = Math.hypot(hx, 2, hz);
    pos.push(x, h, z); nor.push(-hx / nl, 2 / nl, -hz / nl); uv.push(x * cr - z * sr, -(x * sr + z * cr));
    const t = tn(x, z), k = 1 - clamp(Math.hypot(hx, hz) * 0.35, 0, 0.25) + clamp(h / Math.max(relief, 0.01), -1, 1) * 0.07;
    col.push(t[0] * k, t[1] * k, t[2] * k);
  }
  for (let j = 0; j < segments; j++) for (let i = 0; i < segments; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
  const group = new THREE.Group(); group.name = 'terrain';
  group.add(meshOf(pos, nor, uv, col, idx, groundMat(type), 'terrain-' + type));
  return { group, heightAt };
}

// ------------------------------------------------------------ strips
const Y_ROAD = 0.02;
/**
 * Straight road along local X, centered on the origin, lying on flat ground.
 * opts: { length = 60, lanes = 2, laneWidth = 3.4, markings = true, shoulders = 0 (gravel shoulder width), parking = 0 (extra width per side), surface = 'asphalt', seed }
 * Returns a Group; userData.width = paved width.
 */
export function road(opts = {}) {
  const { length = 60, lanes = 2, laneWidth = 3.4, markings = true, shoulders = 0, parking = 0, surface = 'asphalt', seed = 1 } = opts;
  const W = lanes * laneWidth + parking * 2, b = new Builder('road'), mat = groundDecalMat(surface, 1), tn = toner(surface, seed + 3, 0.16);
  // surface in 4 m slices with tone variation; slightly darker wheel tracks come from the tone map
  const n = Math.max(2, Math.round(length / 4)), rows = [-W / 2, -W / 4, 0, W / 4, W / 2];
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
    const x0 = -length / 2 + length * i / n, x1 = -length / 2 + length * (i + 1) / n, z0 = rows[j], z1 = rows[j + 1];
    const c = (x, z) => { const t = tn(x, z); return t[1] * (1 - 0.05 * Math.abs(Math.cos(z / laneWidth * Math.PI))); };
    b.poly(mat, [[x0, Y_ROAD, z1], [x1, Y_ROAD, z1], [x1, Y_ROAD, z0], [x0, Y_ROAD, z0]], { cols: [c(x0, z1), c(x1, z1), c(x1, z0), c(x0, z0)], uvs: [[x0, -z1], [x1, -z1], [x1, -z0], [x0, -z0]] });
  }
  if (markings) {
    const mm = markMat(), yl = 0xd9b53a, wh = 0xe8e8e2, ym = Y_ROAD + 0.004;
    const line = (z, x0, x1, c, wd = 0.11) => b.poly(mm, [[x0, ym, z + wd / 2], [x1, ym, z + wd / 2], [x1, ym, z - wd / 2], [x0, ym, z - wd / 2]], { c, uvs: [[x0, z], [x1, z], [x1, z + 0.3], [x0, z + 0.3]] });
    if (lanes === 2) { if (markings !== 'none-center') { line(-0.09, -length / 2, length / 2, yl); line(0.09, -length / 2, length / 2, yl); } }
    else for (let l = 1; l < lanes; l++) { const z = -lanes * laneWidth / 2 + l * laneWidth; if (l === lanes / 2) { line(z - 0.09, -length / 2, length / 2, yl); line(z + 0.09, -length / 2, length / 2, yl); } else for (let x = -length / 2 + 1; x < length / 2 - 3; x += 12) line(z, x, x + 3, wh); }
    if (markings === 'edges' || shoulders > 0) { line(-W / 2 + 0.2, -length / 2, length / 2, wh); line(W / 2 - 0.2, -length / 2, length / 2, wh); }
  }
  if (shoulders > 0) {
    const sm = softStripMat('gravel');
    for (const s of [-1, 1]) { const zc = s * (W / 2 + shoulders * 0.3), hw = shoulders * 0.9; b.poly(sm, [[-length / 2, Y_ROAD - 0.008, zc + hw], [length / 2, Y_ROAD - 0.008, zc + hw], [length / 2, Y_ROAD - 0.008, zc - hw], [-length / 2, Y_ROAD - 0.008, zc - hw]], { uvs: [[0, 0], [0, length], [1, length], [1, 0]] }); }
  }
  const g = b.build('road'); g.userData.width = W; g.userData.length = length; return g;
}
/** Sidewalk slab along local X. opts: { length = 30, width = 1.5, height = 0.14, seed } */
export function sidewalk(opts = {}) {
  const { length = 30, width = 1.5, height = 0.14, seed = 1 } = opts, b = new Builder('sidewalk'), mat = groundMat('concrete'), r = rng(seed + 9);
  const n = Math.max(1, Math.round(length / width));
  for (let i = 0; i < n; i++) { const l = length / n, k = 0.9 + r() * 0.14; b.box(mat, l - 0.012, height, width, -length / 2 + l * (i + 0.5), 0, 0, { c: [k, k, k * 0.99], uo: [r() * 3, r() * 3] }); }
  b.box(paint(), length, height - 0.01, width - 0.02, 0, 0, 0, { c: 0x55534e });   // dark joint filler seen through the gaps
  return b.build('sidewalk');
}
/** Curb along local X. opts: { length = 30, height = 0.15, width = 0.16 } */
export function curb(opts = {}) {
  const { length = 30, height = 0.15, width = 0.16 } = opts, b = new Builder('curb');
  const n = Math.max(1, Math.round(length / 3));
  for (let i = 0; i < n; i++) b.box(groundMat('concrete'), length / n - 0.008, height, width, -length / 2 + length / n * (i + 0.5), 0, 0, { c: [0.93, 0.93, 0.92], ao: [0.72, 1], uo: [i * 0.37, 0] });
  return b.build('curb');
}
/** Driveway slab: runs from the street edge (z = 0) back toward the house (-Z). opts: { width = 5, length = 9, type = 'concrete', flare = 0.8, seed } */
export function driveway(opts = {}) {
  const { width = 5, length = 9, type = 'concrete', flare = 0.8, seed = 1 } = opts, b = new Builder('driveway'), mat = groundDecalMat(type, 2), r = rng(seed + 4), y = 0.03;
  const rows = Math.max(1, Math.round(length / 2.6)), colsN = width > 4 ? 2 : 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < colsN; i++) {
    const z0 = -length * j / rows, z1 = -length * (j + 1) / rows, fl = j === 0 ? flare : 0, x0 = -width / 2 + width * i / colsN, x1 = -width / 2 + width * (i + 1) / colsN, k = 0.9 + r() * 0.12, g = 0.012;
    const xa = x0 + g - (i === 0 ? fl : 0), xb = x1 - g + (i === colsN - 1 ? fl : 0);
    b.poly(mat, [[xa, y, z0 - g], [xb, y, z0 - g], [x1 - g, y, z1 + g], [x0 + g, y, z1 + g]], { c: [k, k, k * 0.99], uvs: [[xa, z0], [xb, z0], [x1, z1], [x0, z1]].map(p => [p[0] + j * 1.3, -p[1] + i * 0.7]) });
  }
  const l1 = length / rows, yd = y - 0.006;
  b.poly(cmatDark(), [[-width / 2 - flare, yd, 0], [width / 2 + flare, yd, 0], [width / 2, yd, -l1], [width / 2, yd, -length], [-width / 2, yd, -length], [-width / 2, yd, -l1]], { c: 0x6a6760 });
  // faint tire-darkened tracks
  b.shadow(0.5, length * 0.42, -width * 0.2, -length * 0.5, 0.2, y + 0.004); b.shadow(0.5, length * 0.42, width * 0.2, -length * 0.5, 0.2, y + 0.004);
  return b.build('driveway');
}
function cmatDark() { return groundDecalMat('asphalt', 1); }
/**
 * Soft-edged path following points on the ground. opts: { points: [[x,z],...], width = 1.4, type = 'dirt', heightAt, y = 0.02 }
 */
export function dirtPath(opts = {}) {
  const { points = [[0, 0], [0, -10]], width = 1.4, type = 'dirt', heightAt = null, y = 0.025 } = opts;
  // resample a Catmull-Rom curve through the points
  const P = [], cr = (a, b, c, d, t) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)], n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 1.2));
    for (let k = 0; k < n; k++) P.push([cr(p0[0], p1[0], p2[0], p3[0], k / n), cr(p0[1], p1[1], p2[1], p3[1], k / n)]);
  }
  P.push(points[points.length - 1]);
  const pos = [], nor = [], uv = [], col = [], idx = []; let len = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)]; let dx = c[0] - a[0], dz = c[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    if (i > 0) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    for (let k = 0; k < 3; k++) {
      const s = (k - 1) * width * 0.75, x = P[i][0] - dz * s, z = P[i][1] + dx * s;
      pos.push(x, (heightAt ? heightAt(x, z) : 0) + y, z); nor.push(0, 1, 0); uv.push(k / 2, len); col.push(1, 1, 1);
    }
  }
  for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k, b = a + 1, c = a + 3, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.Group(); g.name = 'path-' + type;
  const m = meshOf(pos, nor, uv, col, idx, softStripMat(type), 'path'); g.add(m);
  g.userData.points = P;
  return g;
}
/** Shallow puddle decal. opts: { size = 1.6, seed } */
export function puddle(opts = {}) {
  const { size = 1.6, seed = 1 } = opts, b = new Builder('puddle'), r = rng(seed);
  b.flat(puddleMat(), size * (0.8 + r() * 0.4), size * (0.6 + r() * 0.3), 0, 0.012, 0, { rect: [0, 0, 1, 1], ry: r() * 3 });
  return b.build('puddle');
}
/** Lumpy pile (dirt spoil, gravel, sand, mulch). opts: { r = 2, h = 1.2, type = 'dirt', seed, stretch = 1 (x elongation) } */
export function mound(opts = {}) {
  const { r: R = 2, h = 1.2, type = 'dirt', seed = 1, stretch = 1 } = opts, b = new Builder('mound');
  moundInto(b, 0, 0, R, h, type, seed, stretch);
  return b.build('mound');
}
export function moundInto(b, cx, cz, R, h, type, seed, stretch = 1, ry = 0) {
  const nz = noise2(seed + 3), seg = 14, rings = 5, mat = groundMat(type), P = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, row = [];
    for (let j = 0; j < seg; j++) {
      const a = j / seg * 6.2832, lump = 0.8 + 0.4 * nz(Math.cos(a) * 1.7 + 5, Math.sin(a) * 1.7 + t * 2.2), rr = R * t * lump;
      const yy = h * Math.pow(Math.cos(t * Math.PI / 2), 1.3) * (0.82 + 0.3 * nz(Math.cos(a) * 2.3 + 9, Math.sin(a) * 2.3)) - (i === rings ? 0.03 : 0);
      row.push([Math.cos(a) * rr * stretch, Math.max(-0.03, yy), Math.sin(a) * rr]);
    }
    P.push(row);
  }
  b.push(cx, 0, cz, ry);
  b.shadow(R * stretch * 1.15, R * 1.15, 0, 0, 0.42);
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    const a = P[i][j], c = P[i][(j + 1) % seg], d = P[i + 1][j], e = P[i + 1][(j + 1) % seg];
    const sh = p => 0.62 + 0.42 * clamp(p[1] / h, 0, 1) + (nz(p[0] * 2.2, p[2] * 2.2) - 0.5) * 0.24;
    if (i === 0) b.poly(mat, [a, e, d].map(p => p.slice()), { cols: [sh(a), sh(e), sh(d)], uvs: [[a[0], a[2]], [e[0], e[2]], [d[0], d[2]]] });
    else b.poly(mat, [a, c, e, d], { cols: [sh(a), sh(c), sh(e), sh(d)], uvs: [[a[0], a[2] + a[1]], [c[0], c[2] + c[1]], [e[0], e[2] + e[1]], [d[0], d[2] + d[1]]] });
  }
  b.pop();
}
/**
 * Excavated foundation hole with sloped dirt walls, a disturbed dirt apron and a spoil pile.
 * opts: { w = 12, d = 9 (floor size), depth = 1.6, slope = 0.55 (wall run per meter of depth), seed, spoil = true, apron = 1.6 }
 * Returns { group, hole: {x, z, w, d} } - pass `hole` (translated to the pit position) to ground({ holes }) so the lawn is cut out.
 */
export function pit(opts = {}) {
  const { w = 12, d = 9, depth = 1.6, slope = 0.55, seed = 1, spoil = true, apron = 1.6 } = opts;
  const b = new Builder('pit'), dirt = groundMat('dirt'), nz = noise2(seed + 13), run = depth * slope, W = w + run * 2, D = d + run * 2;
  // floor
  const fl = 0.55;
  b.poly(dirt, [[-w / 2, -depth, d / 2], [w / 2, -depth, d / 2], [w / 2, -depth, -d / 2], [-w / 2, -depth, -d / 2]], { c: [fl * 1.02, fl, fl * 0.96], uvs: [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]] });
  // walls: 4 sides, each a grid with noise so the cut looks dug, darker and damper toward the bottom
  const ring = (t, s) => {   // point on the wall at height fraction t (0 floor, 1 rim), perimeter param s 0..1
    const hw = lerp(w / 2, W / 2, t), hd = lerp(d / 2, D / 2, t), per = 2 * (hw + hd) * 2; let q = s * per, x, z;
    if (q < hw * 2) { x = -hw + q; z = hd; } else if ((q -= hw * 2) < hd * 2) { x = hw; z = hd - q; } else if ((q -= hd * 2) < hw * 2) { x = hw - q; z = -hd; } else { q -= hw * 2; x = -hw; z = -hd + q; }
    const n = (nz(x * 0.9 + 3, z * 0.9 + t * 4) - 0.5) * 0.3 * Math.sin(t * Math.PI);
    return [x + Math.sign(x) * n * (Math.abs(x) > hw - 0.01 ? 1 : 0), -depth * (1 - t) + (t === 1 ? 0.07 : 0), z + Math.sign(z) * n * (Math.abs(z) > hd - 0.01 ? 1 : 0)];
  };
  const N = 44, rows = [0, 0.3, 0.68, 1];
  for (let i = 0; i < N; i++) for (let k = 0; k < rows.length - 1; k++) {
    const p = [ring(rows[k], i / N), ring(rows[k], (i + 1) / N), ring(rows[k + 1], (i + 1) / N), ring(rows[k + 1], i / N)];
    const sh = (pt, t) => (0.5 + 0.42 * t) * (0.9 + 0.2 * nz(pt[0] * 1.5, pt[1] * 6 + pt[2] * 1.5));
    b.poly(dirt, [p[0], p[3], p[2], p[1]], { cols: [sh(p[0], rows[k]), sh(p[3], rows[k + 1]), sh(p[2], rows[k + 1]), sh(p[1], rows[k])], uvs: [p[0], p[3], p[2], p[1]].map(q => [q[0] + q[2], q[1] * 1.4 + (q[0] - q[2]) * 0.2]) });
  }
  // disturbed apron around the rim (opaque dirt, slightly raised lip) + soft outer edge
  const soft = softStripMat('dirt');
  for (let i = 0; i < N; i++) {
    const a = ring(1, i / N), c = ring(1, (i + 1) / N), out = (p, k) => { const l = Math.hypot(p[0] / (W / 2), p[2] / (D / 2)) || 1; const ox = p[0] / l / (W / 2), oz = p[2] / l / (D / 2), ll = Math.hypot(ox, oz) || 1; return [p[0] + ox / ll * k, 0.02, p[2] + oz / ll * k]; };
    const a1 = out(a, apron * 0.7), c1 = out(c, apron * 0.7), a2 = out(a, apron * 0.35), c2 = out(c, apron * 0.35), a3 = out(a, apron * 1.25), c3 = out(c, apron * 1.25);
    b.poly(dirt, [a1, c1, c, a], { cols: [0.98, 0.98, 0.9, 0.9], uvs: [a1, c1, c, a].map(q => [q[0], q[2]]) });
    a2[1] = c2[1] = 0.03; a3[1] = c3[1] = 0.03;
    b.poly(soft, [a3, c3, c2, a2], { uvs: [[1, i * 0.9], [1, (i + 1) * 0.9], [0.5, (i + 1) * 0.9], [0.5, i * 0.9]] });
  }
  if (spoil) { moundInto(b, W / 2 + apron + 2.6, -D * 0.15, 2.8, 1.5, 'dirt', seed + 1, 1.5, 0.2); moundInto(b, W / 2 + apron + 2.2, D * 0.35, 1.9, 1.0, 'dirt', seed + 2, 1.2, -0.4); }
  const pad = apron * 0.55;
  return { group: b.build('pit'), hole: { x: 0, z: 0, w: W + pad * 2, d: D + pad * 2 }, floorY: -depth, rim: { w: W, d: D } };
}
void lin; void mixc; void GROUND_TILE; void GROUND_AVG; void surf;

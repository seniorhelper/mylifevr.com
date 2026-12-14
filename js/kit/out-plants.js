// MyLifeVR outdoor kit: trees, shrubs, hedges, flowers, grass tufts, planters, potted herbs.
import * as THREE from '../three.js';
import { rng, clamp, lerp, lin, mixc, mulc, noise2, Builder, paint } from './out-core.js';
import { surf, leafMat, leafCell, LEAF, groundMat } from './out-tex.js';

const bark = () => surf('bark'), barkBirch = () => surf('barkBirch');
const dir = (az, el) => { const c = Math.cos(el); return [c * Math.cos(az), Math.sin(el), c * Math.sin(az)]; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const randDir = r => { const y = r() * 2 - 1, a = r() * 6.2832, c = Math.sqrt(1 - y * y); return [c * Math.cos(a), y, c * Math.sin(a)]; };

// h: default height, tr: trunk radius at 10 m, tf: clear trunk fraction, cw/ch: crown half-width/half-height as fractions of height
const SPECIES = {
  oak:        { kind: 'broad', h: 9.5, tr: 0.4, tf: 0.26, cw: 0.42, ch: 0.34, cell: LEAF.oak, bark: [0.4, 0.35, 0.3], leaf: 0x5e8438, autumn: [0xa8742c, 0x8a5a24, 0xb98a34, 0x6f7a30], lobes: 5, cards: 72 },
  maple:      { kind: 'broad', h: 8.5, tr: 0.34, tf: 0.24, cw: 0.36, ch: 0.38, cell: LEAF.maple, bark: [0.42, 0.38, 0.35], leaf: 0x55863a, autumn: [0xc8562a, 0xd9812e, 0xb43a26, 0xd8a63a], lobes: 5, cards: 72 },
  birch:      { kind: 'broad', h: 8.5, tr: 0.17, tf: 0.3, cw: 0.26, ch: 0.36, cell: LEAF.small, bark: [1, 1, 1], birch: true, leaf: 0x77a044, autumn: [0xd8b23a, 0xe0c24a, 0xc49a30], lobes: 4, cards: 60, droop: 0.5 },
  cottonwood: { kind: 'broad', h: 13, tr: 0.44, tf: 0.3, cw: 0.34, ch: 0.37, cell: LEAF.small, bark: [0.5, 0.47, 0.42], leaf: 0x66903c, autumn: [0xd6b23c, 0xc9a032, 0xa8a03c], lobes: 6, cards: 80 },
  ornamental: { kind: 'broad', h: 4.6, tr: 0.2, tf: 0.26, cw: 0.44, ch: 0.34, cell: LEAF.small, bark: [0.42, 0.36, 0.34], leaf: 0x5a8a3c, autumn: [0xb8482e, 0xc96a30, 0x9a3a2a], lobes: 4, cards: 52, blossom: 0xf6dfe6 },
  pine:       { kind: 'pine', h: 13, tr: 0.32, cw: 0.26, cell: LEAF.pine, bark: [0.5, 0.33, 0.24], leaf: 0x4a6a3c },
  spruce:     { kind: 'spruce', h: 11, tr: 0.26, cw: 0.26, cell: LEAF.spruce, bark: [0.34, 0.3, 0.27], leaf: 0x3c5c42 },
  palm:       { kind: 'palm', h: 8.5, tr: 0.26, cw: 0.52, cell: LEAF.palm, bark: [0.6, 0.55, 0.47], leaf: 0x6a8a3c },
};
export const TREE_SPECIES = Object.keys(SPECIES);

const GAIN = 1.9;   // the foliage atlas is mid-gray on average; tints are boosted so foliage lands at natural leaf brightness
function leafColor(S, season, r) {
  if (season === 'autumn' && S.autumn) return mulc(lin(S.autumn[(r() * S.autumn.length) | 0]), GAIN);
  if (season === 'spring') return S.blossom ? mulc(lin(S.blossom), 1.25) : mulc(mixc(S.leaf, 0xa8c850, 0.4), GAIN);
  return mulc(lin(S.leaf), GAIN);
}
function blob(b, c, rx, ry, rz, tint, r, ws = 6, hs = 4) {
  b.sphere(leafMat(), 1, c[0], c[1], c[2], { ws, hs, s: [rx, ry, rz], rect: leafCell(LEAF.hedge, 0.02), c: tint, r: [r() * 0.5, r() * 6, r() * 0.5], ao: [0.55, 1.05] });
}
function broadleaf(b, S, r, H, season, lod) {
  const R = S.tr * H / 10, tH = H * S.tf * (0.9 + r() * 0.25), cw = H * S.cw, ch = H * S.ch, cy = H - ch, bm = S.birch ? barkBirch() : bark(), bc = S.bark;
  const lean = [(r() - 0.5) * 0.06 * H, 0, (r() - 0.5) * 0.06 * H], top = [lean[0] * 1.4, H - ch * 0.5, lean[2] * 1.4];
  // trunk + leader
  const tp = [[0, -0.05, 0], [lean[0] * 0.1, tH * 0.18, lean[2] * 0.1], [lean[0] * 0.5, tH * 0.6, lean[2] * 0.5], [lean[0], tH, lean[2]], [lean[0] * 1.2 + (r() - 0.5) * 0.3, lerp(tH, top[1], 0.5), lean[2] * 1.2 + (r() - 0.5) * 0.3], top];
  b.tube(bm, tp, [R * 1.45, R * 1.02, R * 0.9, R * 0.8, R * 0.48, R * 0.16], { seg: lod ? 5 : 7, uvu: 2, c: bc, cols: [0.8, 1, 1, 1, 0.9, 0.8] });
  const winter = season === 'winter', lm = leafMat(), cell = leafCell(season === 'spring' && S.blossom ? LEAF.blossom : S.cell), twig = leafCell(LEAF.twigs);
  // scaffold branches -> lobes
  const lobes = [], nL = lod ? 3 : S.lobes, a0 = r() * 6.28;
  for (let i = 0; i < nL; i++) {
    const az = a0 + i / nL * 6.2832 + (r() - 0.5) * 0.7, t = nL === 1 ? 0.5 : i / (nL - 1), from = add(tp[3], [top[0] - tp[3][0], (top[1] - tp[3][1]) * t * 0.55, top[2] - tp[3][2]], 1);
    from[0] = lerp(tp[3][0], top[0], t * 0.55); from[2] = lerp(tp[3][2], top[2], t * 0.55);
    const len = cw * (0.62 + r() * 0.3) * (1 - t * 0.25), el = 0.3 + r() * 0.45 + t * 0.35, d = dir(az, el), tip = add(from, d, len), mid = add(add(from, d, len * 0.55), [0, -len * 0.07, 0]);
    const br = R * (0.42 - t * 0.12);
    b.tube(bm, [from, mid, tip], [br, br * 0.6, br * 0.2], { seg: lod ? 3 : 5, uvu: 1, c: bc, cols: [0.95, 0.85, 0.75] });
    lobes.push({ c: add(tip, [0, cw * 0.1, 0]), r: cw * (0.4 + r() * 0.16), tip, d });
    if (!lod) for (let s = 0; s < 2; s++) {   // secondary branches
      const d2 = norm(add(d, randDir(r), 0.9)); d2[1] = Math.abs(d2[1]) * 0.6 + 0.15;
      const st = add(from, d, len * (0.45 + r() * 0.3)), tip2 = add(st, d2, len * (0.4 + r() * 0.25));
      b.tube(bm, [st, tip2], [br * 0.45, br * 0.12], { seg: 4, uvu: 1, c: bc, cols: [0.85, 0.7] });
      if (winter) lobes.push({ c: tip2, r: cw * 0.3, tip: tip2, d: d2, minor: true });
    }
  }
  lobes.push({ c: add(top, [0, ch * 0.18, 0]), r: cw * (0.42 + r() * 0.12), tip: top, d: [0, 1, 0] });
  const C = [top[0] * 0.8, cy, top[2] * 0.8];
  if (winter) {   // bare: twig fans at the branch ends
    for (const L of lobes) for (let k = 0; k < (L.minor ? 2 : 3); k++) {
      const v = norm(add(L.d, randDir(r), 0.5)), u = norm(cross(v, randDir(r))), s = L.r * (0.8 + r() * 0.5), c = add(L.tip, v, s * 0.8);
      b.card(lm, c, [u[0] * s, u[1] * s, u[2] * s], [v[0] * s, v[1] * s, v[2] * s], twig, [0, 1, 0], mulc([0.3, 0.26, 0.23], 0.8 + r() * 0.4));
    }
    return;
  }
  // foliage: one dark inner volume hidden behind many overlapping leaf cards (main crown + bumps at the branch ends)
  const nzL = noise2((H * 1000) | 0), dark = mulc(leafColor(S, season === 'spring' && S.blossom ? 'summer' : season, r), 0.86), bs = lod ? 0.46 : (S.droop ? 0.4 : 0.52);
  blob(b, C, cw * bs, ch * (bs + 0.04), cw * bs, dark, r, lod ? 7 : 9, lod ? 4 : 6);
  const N = lod ? 28 : S.cards;
  for (let k = 0; k < N; k++) {
    let c;
    if (k < N * 0.3) { const L = lobes[k % lobes.length], o = randDir(r); c = add(L.c, o, L.r * (0.25 + r() * 0.55)); }
    else {
      const o = randDir(r); o[1] = o[1] * 0.85 + 0.12; const q = norm(o), lump = 0.8 + 0.32 * nzL(q[0] * 2.1 + q[1], q[2] * 2.1 - q[1]), rad = (0.6 + 0.36 * r()) * lump;
      c = [C[0] + q[0] * cw * rad, C[1] + q[1] * ch * rad, C[2] + q[2] * cw * rad];
    }
    if (S.droop && r() < 0.5) c[1] -= ch * S.droop * r() * 0.5;
    const s = cw * (lod ? 0.52 : 0.36) * (0.8 + r() * 0.45), flat = r() < 0.28, az = r() * 6.2832;
    const u = [Math.cos(az), (r() - 0.5) * 0.3, Math.sin(az)], v = flat ? [-Math.sin(az) * 0.9, 0.35, Math.cos(az) * 0.9] : norm([(r() - 0.5) * 0.6, 1, (r() - 0.5) * 0.6]);
    const n = norm(add(norm([(c[0] - C[0]) / cw, (c[1] - C[1]) / ch + 0.25, (c[2] - C[2]) / cw]), [0, 1, 0], 0.3));
    const ht = clamp((c[1] - (cy - ch)) / (ch * 2), 0, 1), k2 = (0.66 + 0.44 * ht) * (0.86 + r() * 0.28), col = leafColor(S, season, r);
    b.card(lm, c, [u[0] * s, u[1] * s, u[2] * s], [v[0] * s, v[1] * s, v[2] * s], cell, n, [mulc(col, k2 * 0.84), mulc(col, k2 * 1.04)]);
  }
}
function pine(b, S, r, H, lod) {
  const R = S.tr * H / 12, bm = bark(), lm = leafMat(), cell = leafCell(S.cell), lean = [(r() - 0.5) * 0.04 * H, 0, (r() - 0.5) * 0.04 * H], cr = H * S.cw;
  b.tube(bm, [[0, -0.05, 0], [lean[0] * 0.2, H * 0.2, lean[2] * 0.2], [lean[0] * 0.6, H * 0.6, lean[2] * 0.6], [lean[0], H * 0.97, lean[2]]], [R * 1.3, R, R * 0.62, R * 0.1], { seg: lod ? 5 : 7, uvu: 2, c: S.bark, cols: [0.8, 1, 1, 0.8] });
  const nW = lod ? 4 : 8, h0 = H * (0.4 + r() * 0.08);
  for (let w = 0; w < nW; w++) {
    const t = w / (nW - 1), y = lerp(h0, H * 0.93, t), nB = lod ? 3 : (t > 0.8 ? 3 : 5), L = cr * (0.38 + 0.62 * Math.sin(Math.PI * (0.18 + 0.7 * (1 - t)))), a0 = r() * 6.28;
    for (let i = 0; i < nB; i++) {
      const az = a0 + i / nB * 6.2832 + (r() - 0.5) * 0.5, len = L * (0.75 + r() * 0.4), el = 0.05 + t * 0.5 + (r() - 0.5) * 0.2, d = dir(az, el);
      const from = [lean[0] * (y / H), y, lean[2] * (y / H)], tip = add(from, d, len), side = norm(cross(d, [0, 1, 0])), upv = norm(cross(side, d));
      if (!lod) b.tube(bm, [from, add(tip, [0, len * 0.08, 0])], [R * 0.24 * (1 - t * 0.5), R * 0.06], { seg: 3, uvu: 1, c: S.bark, cols: [0.8, 0.65] });
      const col = mulc(lin(S.leaf), GAIN * (0.72 + 0.4 * t) * (0.85 + r() * 0.3)), s = Math.max(0.7, len * (lod ? 0.62 : 0.42)) * (0.9 + r() * 0.3);
      const n = norm(add([d[0], 0.9, d[2]], [0, 0, 0]));
      const c1 = add(from, d, len * (lod ? 0.6 : 0.95));
      b.card(lm, c1, [side[0] * s, side[1] * s + 0.12 * s, side[2] * s], [d[0] * s, d[1] * s, d[2] * s], cell, n, [mulc(col, 0.85), col]);
      b.card(lm, add(c1, [0, s * 0.12, 0]), [d[0] * s, d[1] * s, d[2] * s], [upv[0] * s * 0.8, upv[1] * s * 0.8, upv[2] * s * 0.8], cell, n, [mulc(col, 0.8), col]);
      if (!lod && len > cr * 0.6) { const c2 = add(from, d, len * 0.5), s2 = s * 0.85; b.card(lm, c2, [side[0] * s2, 0.1 * s2, side[2] * s2], [d[0] * s2, d[1] * s2 + 0.1, d[2] * s2], cell, n, mulc(col, 0.78)); }
    }
  }
  const tc = [lean[0], H * 0.97, lean[2]], st = cr * 0.42, tcol = mulc(lin(S.leaf), GAIN * 1.1);
  for (let k = 0; k < 2; k++) { const az = r() * 3.14; b.card(lm, tc, [Math.cos(az) * st, 0, Math.sin(az) * st], [0, st, 0], cell, [0, 1, 0], tcol); }
}
function spruce(b, S, r, H, lod) {
  const R = S.tr * H / 12, bm = bark(), lm = leafMat(), cell = leafCell(S.cell), Rb = H * S.cw, base = mulc(lin(S.leaf), GAIN);
  b.tube(bm, [[0, -0.05, 0], [0, H * 0.5, 0], [0, H * 0.98, 0]], [R * 1.25, R * 0.7, R * 0.08], { seg: 5, uvu: 2, c: S.bark });
  // dark inner cone gives the tree its dense core
  b.cyl(lm, 0.02, Rb * 0.42, H * 0.84, 0, H * 0.14, 0, { seg: 8, open: true, rect: leafCell(LEAF.hedge, 0.02), c: mulc(base, 0.6), ao: [0.7, 1.1] });
  const nW = lod ? 6 : 14, y0 = H * 0.09;
  for (let w = 0; w < nW; w++) {
    const t = w / (nW - 1), y = lerp(y0, H * 0.93, Math.pow(t, 0.9)), L = Rb * Math.pow(1 - t, 0.85) + H * 0.035, nB = lod ? 4 : Math.max(3, Math.round(8 - t * 5)), a0 = r() * 6.28;
    for (let i = 0; i < nB; i++) {
      const az = a0 + i / nB * 6.2832 + (r() - 0.5) * 0.45, len = L * (0.85 + r() * 0.3), droop = 0.34 + r() * 0.24 - t * 0.15;
      const d = norm([Math.cos(az), -droop, Math.sin(az)]), side = [-Math.sin(az), 0, Math.cos(az)], hw = Math.max(0.3, len * (lod ? 0.7 : 0.58));
      const p0 = [Math.cos(az) * 0.05, y, Math.sin(az) * 0.05], p1 = add(p0, d, len * 1.08), k = (0.62 + 0.5 * t) * (0.86 + r() * 0.28);
      const n = norm([Math.cos(az) * 0.9, 0.6, Math.sin(az) * 0.9]);
      b.quad4(lm, [add(p0, side, -hw), add(p0, side, hw), add(p1, side, hw), add(p1, side, -hw)], cell, n, [mulc(base, k * 0.72), mulc(base, k * 1.08)]);
    }
  }
  const s = H * 0.07;
  for (let k = 0; k < 2; k++) { const az = r() * 3.14; b.quad4(lm, [[-Math.cos(az) * s, H * 0.86, -Math.sin(az) * s], [Math.cos(az) * s, H * 0.86, Math.sin(az) * s], [Math.cos(az) * s, H * 1.01, Math.sin(az) * s], [-Math.cos(az) * s, H * 1.01, -Math.sin(az) * s]], cell, [0, 1, 0], mulc(base, 1.15)); }
}
function palm(b, S, r, H, lod) {
  const R = S.tr * H / 8.5, bm = bark(), lm = leafMat(), cell = leafCell(S.cell), az0 = r() * 6.28, lean = H * (0.06 + r() * 0.1), tH = H * 0.86;
  const tp = []; for (let i = 0; i <= 5; i++) { const t = i / 5; tp.push([Math.cos(az0) * lean * t * t, tH * t - (i === 0 ? 0.05 : 0), Math.sin(az0) * lean * t * t]); }
  b.tube(bm, tp, [R * 1.3, R * 0.95, R * 0.85, R * 0.8, R * 0.78, R * 0.9], { seg: lod ? 5 : 7, uvu: 2, uvk: 1.6, c: S.bark, cols: [0.75, 0.95, 1, 1, 0.95, 0.8] });
  const top = tp[5], nF = lod ? 8 : 15, L = H * S.cw, base = mulc(lin(S.leaf), GAIN);
  b.sphere(bm, R * 1.5, top[0], top[1] + R * 0.6, top[2], { ws: 6, hs: 4, c: mulc(S.bark, 0.7) });
  for (let i = 0; i < nF; i++) {
    const az = i / nF * 6.2832 + (r() - 0.5) * 0.4, el = lerp(0.95, -0.5, (i * 7 % nF) / nF) + (r() - 0.5) * 0.2, len = L * (0.8 + r() * 0.35), d = dir(az, el), side = [-Math.sin(az), 0, Math.cos(az)], hw = len * 0.24;
    const p0 = add(top, [0, R, 0]), p1 = add(p0, d, len * 0.36), d2 = norm([d[0], d[1] - 0.45, d[2]]), p2 = add(p1, d2, len * 0.36), d3 = norm([d[0], d[1] - 1.1, d[2]]), p3 = add(p2, d3, len * 0.36), k = (0.75 + 0.25 * clamp(el, 0, 1)) * (0.88 + r() * 0.24);
    const n = norm([d[0] * 0.4, 1, d[2] * 0.4]), c0 = mulc(base, k * 0.8), c1 = mulc(base, k), cu = f => cell[0] + (cell[2] - cell[0]) * f;
    // texture rib runs along u: three quads follow the arching frond
    b.quad4(lm, [add(p0, side, -hw * 0.5), add(p1, side, -hw), add(p1, side, hw), add(p0, side, hw * 0.5)], [cu(0), cell[1], cu(0.33), cell[3]], n, [c0, c1]);
    b.quad4(lm, [add(p1, side, -hw), add(p2, side, -hw), add(p2, side, hw), add(p1, side, hw)], [cu(0.33), cell[1], cu(0.66), cell[3]], n, [c1, c1]);
    b.quad4(lm, [add(p2, side, -hw), add(p3, side, -hw * 0.5), add(p3, side, hw * 0.5), add(p2, side, hw)], [cu(0.66), cell[1], cu(1), cell[3]], n, [c1, c1]);
  }
}
/**
 * One tree. opts: { species, seed, height, season: 'summer'|'spring'|'autumn'|'winter', lod: 0|1, shadow = true }
 * Returns a Group (bark mesh + foliage mesh [+ shadow decal]); userData = { height, radius, species }.
 */
export function tree(opts = {}) {
  const b = new Builder('tree-' + (opts.species || 'oak')), info = treeInto(b, 0, 0, opts), g = b.build('tree-' + info.species);
  g.userData = info;
  return g;
}
/** Same as tree() but adds the geometry into a Builder at (x, z) (y = opts.y). Returns { height, radius, species }. */
export function treeInto(b, x, z, opts = {}) {
  const { species = 'oak', seed = 1, season = 'summer', lod = 0, shadow = true, y = 0 } = opts;
  const S = SPECIES[species] || SPECIES.oak, r = rng(seed * 97 + 13), H = opts.height || S.h * (0.85 + r() * 0.3);
  b.push(x, y, z, opts.ry || 0, opts.scale || 1);
  if (S.kind === 'broad') broadleaf(b, S, r, H, season, lod); else if (S.kind === 'pine') pine(b, S, r, H, lod); else if (S.kind === 'spruce') spruce(b, S, r, H, lod); else palm(b, S, r, H, lod);
  const rad = H * S.cw;
  if (shadow) { const k = season === 'winter' && S.kind === 'broad' ? 0.25 : 0.5; b.shadow(rad * 1.15, rad * 1.05, rad * 0.12, rad * 0.1, k); b.shadow(rad * 0.5, rad * 0.5, 0, 0, k); }
  b.pop();
  return { height: H * (opts.scale || 1), radius: rad * (opts.scale || 1), species };
}

const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
/**
 * Many trees with InstancedMesh. list: [{ species, x, z, y = 0, scale = 1, rot, variant }]; opts: { season, lod = 1, variants = 2, seed, shadows = true }
 * Draw calls = (materials per species) x variants actually used + 1 for shadows.
 */
export function treeInstances(list, opts = {}) {
  const { season = 'summer', lod = 1, variants = 2, seed = 1, shadows = true } = opts, g = new THREE.Group(), r = rng(seed * 7 + 3), groups = new Map(), sb = new Builder('tree-shadows');
  g.name = 'tree-instances';
  list.forEach((t, i) => { const v = t.variant ?? (i % variants), key = (t.species || 'oak') + ':' + v; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(t); });
  for (const [key, items] of groups) {
    const [species, v] = key.split(':'), proto = tree({ species, seed: seed * 10 + (+v) + 1, season, lod, shadow: false }), rad = proto.userData.radius;
    for (const mesh of proto.children) {
      const im = new THREE.InstancedMesh(mesh.geometry, mesh.material, items.length); im.name = 'trees-' + key;
      items.forEach((t, i) => {
        const sc = t.scale || 1;
        _m4.compose(_p.set(t.x, t.y || 0, t.z), _q.setFromEuler(_e.set(0, t.rot ?? r() * 6.283, 0)), _s.set(sc, sc * (t.tall || 1), sc)); im.setMatrixAt(i, _m4);
      });
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.frustumCulled = false; g.add(im);
    }
    if (shadows) for (const t of items) { sb.shadow(rad * 1.1 * (t.scale || 1), rad * (t.scale || 1), t.x + rad * 0.1, t.z + rad * 0.1, 0.45, (t.y || 0) + 0.02); }
  }
  if (shadows) for (const c of sb.build().children) g.add(c);
  return g;
}
/**
 * Scatter a forest. opts: { area: [w, d] (centered) or { x, z, w, d }, count = 60, species = ['pine','spruce'], seed, heightAt, keepOut: [{ x, z, r }], lod = 1, season, variants = 2 }
 * Returns a Group; userData.trees = placed list.
 */
export function forest(opts = {}) {
  const { count = 60, species = ['pine', 'spruce'], seed = 1, heightAt = null, keepOut = [], lod = 1, season = 'summer', variants = 2 } = opts;
  const A = Array.isArray(opts.area) ? { x: 0, z: 0, w: opts.area[0], d: opts.area[1] } : (opts.area || { x: 0, z: 0, w: 120, d: 120 }), r = rng(seed * 53 + 1), list = [];
  let tries = 0;
  while (list.length < count && tries++ < count * 20) {
    const x = A.x + (r() - 0.5) * A.w, z = A.z + (r() - 0.5) * A.d;
    if (keepOut.some(k => Math.hypot(x - k.x, z - k.z) < k.r)) continue;
    if (list.some(t => Math.hypot(x - t.x, z - t.z) < 2.6)) continue;
    list.push({ species: species[(r() * species.length) | 0], x, z, y: heightAt ? heightAt(x, z) - 0.05 : 0, scale: 0.75 + r() * 0.55, rot: r() * 6.283 });
  }
  const g = treeInstances(list, { season, lod, variants, seed, shadows: !heightAt || opts.shadows });
  g.name = 'forest'; g.userData.trees = list; return g;
}

// ------------------------------------------------------------ small plants
/** Shrub. opts: { seed, size = 1 (height m), kind: 'round'|'flowering'|'tall', tint } */
export function shrub(opts = {}) {
  const b = new Builder('shrub'); shrubInto(b, 0, 0, opts); return b.build('shrub');
}
export function shrubInto(b, x, z, opts = {}) {
  const { seed = 1, size = 1, kind = 'round' } = opts, r = rng(seed * 31 + 7), lm = leafMat(), base = mulc(lin(opts.tint || (kind === 'flowering' ? 0x5a8440 : 0x4a733a)), GAIN);
  const w = size * (kind === 'tall' ? 0.42 : 0.62), h = size * 0.5, cell = leafCell(LEAF.shrub), bl = leafCell(LEAF.blossom);
  b.push(x, 0, z, r() * 6.28);
  b.shadow(w * 1.25, w * 1.25, 0, 0, 0.5);
  b.sphere(lm, 1, 0, h * 0.92, 0, { ws: 7, hs: 5, s: [w * 0.9, h * 0.95, w * 0.9], rect: leafCell(LEAF.hedge, 0.02), c: mulc(base, 0.8), ao: [0.5, 1.1] });
  const n = 18;
  for (let i = 0; i < n; i++) {
    const o = randDir(r); o[1] = Math.abs(o[1]) * 0.9 + 0.05;
    const c = [o[0] * w * 0.78, h * 0.75 + o[1] * h * 0.85, o[2] * w * 0.78], s = size * (0.28 + r() * 0.12), az = r() * 6.28, k = (0.7 + 0.4 * o[1]) * (0.88 + r() * 0.24);
    const flower = kind === 'flowering' && r() < 0.45, col = flower ? mulc(lin(opts.bloom || 0xf2d7e2), k) : mulc(base, k);
    b.card(lm, c, [Math.cos(az) * s, 0, Math.sin(az) * s], [o[0] * s * 0.35, s, o[2] * s * 0.35], flower ? bl : cell, norm([o[0], o[1] + 0.6, o[2]]), [mulc(col, 0.8), col]);
  }
  b.pop();
}
/** Clipped hedge along local X. opts: { length = 6, height = 1.2, width = 0.7, seed, tint } */
export function hedge(opts = {}) {
  const { length = 6, height = 1.2, width = 0.7, seed = 1 } = opts, b = new Builder('hedge'), r = rng(seed * 17 + 5), lm = leafMat(), base = mulc(lin(opts.tint || 0x416a36), GAIN), rect = leafCell(LEAF.hedge, 0.03), cell = leafCell(LEAF.shrub);
  const n = Math.max(1, Math.round(length / 0.9)), l = length / n;
  b.shadow(length * 0.56, width * 1.2, 0, 0, 0.55);
  for (let i = 0; i < n; i++) {
    const k = 0.88 + r() * 0.2, x = -length / 2 + l * (i + 0.5);
    b.box(lm, l + 0.02, height * (0.97 + r() * 0.05), width * (0.94 + r() * 0.1), x, 0, 0, { rect, c: mulc(base, k), ao: [0.5, 1.08] });
    for (let j = 0; j < 4; j++) {   // loose sprigs soften the clipped outline
      const s = 0.2 + r() * 0.1, az = r() * 6.28, top = r() < 0.6, c = top ? [x + (r() - 0.5) * l, height + s * 0.4, (r() - 0.5) * width * 0.8] : [x + (r() - 0.5) * l, height * (0.3 + r() * 0.6), (r() < 0.5 ? -1 : 1) * width * 0.5];
      b.card(lm, c, [Math.cos(az) * s, 0, Math.sin(az) * s], [0, s, 0], cell, [0, 1, 0], mulc(base, k * 1.05));
    }
  }
  return b.build('hedge');
}
/** Planted bed with mulch and flowers. opts: { w = 3, d = 1.2, seed, count, mulch = true } */
export function flowerBed(opts = {}) {
  const b = new Builder('flower-bed'); flowerBedInto(b, 0, 0, opts); return b.build('flower-bed');
}
export function flowerBedInto(b, x, z, opts = {}) {
  const { w = 3, d = 1.2, seed = 1, mulch = true, ry = 0 } = opts, r = rng(seed * 23 + 3), lm = leafMat(), fl = leafCell(LEAF.flowers), hb = leafCell(LEAF.herb), n = opts.count || Math.round(w * d * 5);
  b.push(x, 0, z, ry);
  if (mulch) b.box(groundMat('dirt'), w, 0.05, d, 0, 0, 0, { c: [0.5, 0.4, 0.34], uo: [r() * 2, r() * 2] });
  for (let i = 0; i < n; i++) {
    const px = (r() - 0.5) * (w - 0.3), pz = (r() - 0.5) * (d - 0.3), s = 0.2 + r() * 0.14, az = r() * 3.14, leafy = r() < 0.3, k = 0.85 + r() * 0.3;
    for (let q = 0; q < 2; q++) { const a = az + q * 1.57; b.quad4(lm, [[px - Math.cos(a) * s, 0.04, pz - Math.sin(a) * s], [px + Math.cos(a) * s, 0.04, pz + Math.sin(a) * s], [px + Math.cos(a) * s, 0.04 + s * 2, pz + Math.sin(a) * s], [px - Math.cos(a) * s, 0.04 + s * 2, pz - Math.sin(a) * s]], leafy ? hb : fl, [0, 1, 0], leafy ? mulc(lin(0x5c8a40), k * GAIN) : [k, k, k]); }
  }
  b.pop();
}
/**
 * Sparse instanced grass tufts. opts: { area: [w, d] | { x, z, w, d }, count = 200, seed, kind: 'tuft'|'wheat'|'weed', height = 0.35, tint, heightAt, keepOut: [{x,z,r}] }
 * Returns an InstancedMesh (1 draw call).
 */
export function grassTufts(opts = {}) {
  const { count = 200, seed = 1, kind = 'tuft', height = 0.35, heightAt = null, keepOut = [] } = opts, r = rng(seed * 41 + 9);
  const A = Array.isArray(opts.area) ? { x: 0, z: 0, w: opts.area[0], d: opts.area[1] } : (opts.area || { x: 0, z: 0, w: 20, d: 20 });
  const b = new Builder('tuft'), cell = leafCell(LEAF[kind] ?? LEAF.tuft), lm = leafMat();
  for (let q = 0; q < 2; q++) { const a = q * 1.571 + 0.4; b.quad4(lm, [[-Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5], [Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], [-Math.cos(a) * 0.5, 1, -Math.sin(a) * 0.5]], cell, [0, 1, 0], [[0.7, 0.7, 0.7], [1, 1, 1]]); }
  const geo = b.build().children[0].geometry, im = new THREE.InstancedMesh(geo, lm, count), base = mulc(lin(opts.tint || (kind === 'wheat' ? 0xb7a565 : 0x6c9044)), GAIN * 0.85), col = new THREE.Color();
  let i = 0, tries = 0;
  while (i < count && tries++ < count * 10) {
    const x = A.x + (r() - 0.5) * A.w, z = A.z + (r() - 0.5) * A.d;
    if (keepOut.some(k => Math.hypot(x - k.x, z - k.z) < k.r)) continue;
    const s = height * (0.6 + r() * 0.8), k = 0.8 + r() * 0.4;
    _m4.compose(_p.set(x, (heightAt ? heightAt(x, z) : 0) - 0.01, z), _q.setFromEuler(_e.set(0, r() * 6.28, 0)), _s.set(s * 1.5, s, s * 1.5)); im.setMatrixAt(i, _m4);
    col.setRGB(base[0] * k, base[1] * k, base[2] * (0.9 + r() * 0.2) * k); im.setColorAt(i, col); i++;
  }
  im.count = i; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.frustumCulled = false; im.name = 'grass-tufts';
  return im;
}
/** Raised planter. opts: { w = 1.2, d = 0.5, h = 0.45, material: 'wood'|'concrete', plants: 'herbs'|'flowers'|'shrubs'|'none', seed } */
export function planterBox(opts = {}) {
  const b = new Builder('planter'); planterInto(b, 0, 0, opts); return b.build('planter');
}
export function planterInto(b, x, z, opts = {}) {
  const { w = 1.2, d = 0.5, h = 0.45, material = 'wood', plants = 'herbs', seed = 1, ry = 0 } = opts, r = rng(seed * 19 + 1), wall = 0.035;
  const mat = material === 'wood' ? surf('deck') : groundMat('concrete'), c = material === 'wood' ? [0.62, 0.48, 0.36] : [0.86, 0.85, 0.83], lm = leafMat();
  b.push(x, 0, z, ry);
  b.shadow(w * 0.62, d * 0.9, 0, 0, 0.5);
  b.box(mat, w, h, wall, 0, 0, d / 2 - wall / 2, { c, ao: [0.75, 1] }); b.box(mat, w, h, wall, 0, 0, -d / 2 + wall / 2, { c, ao: [0.75, 1] });
  b.box(mat, wall, h, d - wall * 2, w / 2 - wall / 2, 0, 0, { c, ao: [0.75, 1] }); b.box(mat, wall, h, d - wall * 2, -w / 2 + wall / 2, 0, 0, { c, ao: [0.75, 1] });
  b.flat(groundMat('dirt'), w - wall * 2, d - wall * 2, 0, h - 0.04, 0, { c: [0.42, 0.34, 0.28] });
  if (plants !== 'none') {
    const n = Math.max(2, Math.round(w / 0.26));
    for (let i = 0; i < n; i++) {
      const px = -w / 2 + (i + 0.5) * w / n, pz = (r() - 0.5) * d * 0.3, s = Math.min(d, 0.5) * (0.42 + r() * 0.22), cell = leafCell(plants === 'flowers' ? LEAF.flowers : plants === 'shrubs' ? LEAF.shrub : (r() < 0.5 ? LEAF.herb : LEAF.weed)), k = 0.85 + r() * 0.3;
      const col = plants === 'flowers' ? [k, k, k] : mulc(lin([0x5d8a3e, 0x6f9a48, 0x4f7a44, 0x7f9a5a][(r() * 4) | 0]), k * GAIN);
      for (let q = 0; q < 2; q++) { const a = r() * 3.14 + q * 1.57; b.quad4(lm, [[px - Math.cos(a) * s, h - 0.05, pz - Math.sin(a) * s], [px + Math.cos(a) * s, h - 0.05, pz + Math.sin(a) * s], [px + Math.cos(a) * s, h - 0.05 + s * 2, pz + Math.sin(a) * s], [px - Math.cos(a) * s, h - 0.05 + s * 2, pz - Math.sin(a) * s]], cell, [0, 1, 0], [mulc(col, 0.75), col]); }
    }
  }
  b.pop();
}
/** Terracotta pot with a herb. opts: { herb: 'basil'|'rosemary'|'thyme'|'mint'|'parsley', seed, size = 0.22 (pot height) } */
export function herbPot(opts = {}) {
  const b = new Builder('herb-pot'); herbPotInto(b, 0, 0, opts); return b.build('herb-pot');
}
const HERBS = { basil: [0x5f9a3c, LEAF.herb, 1.5], rosemary: [0x55735a, LEAF.wheat, 1.7], thyme: [0x6a8a58, LEAF.shrub, 0.9], mint: [0x4f9048, LEAF.herb, 1.2], parsley: [0x4c8a34, LEAF.weed, 1.2] };
export function herbPotInto(b, x, z, opts = {}) {
  const { herb = 'basil', seed = 1, size = 0.22, y = 0 } = opts, r = rng(seed * 29 + 11), H = HERBS[herb] || HERBS.basil, lm = leafMat(), rr = size * 0.55, col = mulc(lin(H[0]), GAIN);
  b.push(x, y, z, r() * 6.28);
  if (y === 0) b.shadow(rr * 1.7, rr * 1.7, 0, 0, 0.5);
  b.cyl(paint(), rr, rr * 0.72, size, 0, 0, 0, { seg: 10, c: [0.56, 0.27, 0.16], ao: [0.75, 1.05] });
  b.cyl(paint(), rr * 1.08, rr * 1.08, size * 0.14, 0, size * 0.9, 0, { seg: 10, c: [0.6, 0.3, 0.18] });
  b.cyl(paint(), rr * 0.92, rr * 0.92, 0.01, 0, size * 0.97, 0, { seg: 10, c: [0.12, 0.09, 0.07] });
  const s = size * H[2] * 0.62;
  for (let q = 0; q < 3; q++) { const a = q * 1.05 + r(), k = 0.85 + r() * 0.3; b.quad4(lm, [[-Math.cos(a) * s, size * 0.9, -Math.sin(a) * s], [Math.cos(a) * s, size * 0.9, Math.sin(a) * s], [Math.cos(a) * s, size * 0.9 + s * 2, Math.sin(a) * s], [-Math.cos(a) * s, size * 0.9 + s * 2, -Math.sin(a) * s]], leafCell(H[1]), [0, 1, 0], [mulc(col, k * 0.75), mulc(col, k)]); }
  b.pop();
}
void noise2; void clamp;

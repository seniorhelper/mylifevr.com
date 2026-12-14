// MyLifeVR outdoor kit: airport and golf pieces, and the composite scenes.
// Every composite returns { group, stations, light, background, fog, update(dt, t), sky, ... }.
// Static geometry is merged with mergeByMaterial; moving parts (sky clouds, gates, rotors, effects) stay dynamic.
import { THREE, rng, lin, mulc, cmat, Builder, paint, gloss, glow, clamp, station, yawTo } from './out-core.js';
import { mergeByMaterial, canvasTexture } from './util.js';
import { sky, backdrop } from './out-sky.js';
import { ground, terrain, road, sidewalk, curb, driveway, dirtPath, pit, moundInto, puddle } from './out-ground.js';
import { surf, groundMat, groundDecalMat, softStripMat, markMat, signMat, winMat, winLitMat, winCell, leafMat, leafCell, LEAF } from './out-tex.js';
import { treeInto, forest, treeInstances, shrubInto, hedge, flowerBedInto, grassTufts, planterInto, herbPotInto } from './out-plants.js';
import { house, houseInto, neighborhood, storefrontRow, schoolExterior, barnInto, houseInto as _hi } from './out-house.js';
import * as P from './out-props.js';
import { smoke, dust, fireGlow } from './out-fx.js';

const PI = Math.PI;
const NIGHTISH = t => t === 'night' || t === 'dusk';
function face(b, mat, w, h, x, y, z, o = {}) { b.quad(mat, w, h, x, y, z, { uv: false, ...o }); }

/** Finish a composite: merge static content, add sky + backdrop, collect updaters. */
function finish(name, opts) {
  const { time = 'afternoon', seed = 1, statics = [], dynamics = [], updaters = [], stations = [], bd = 'hills', bdOpts = {}, skyOpts = {} } = opts;
  const s = sky({ time, seed, ...skyOpts }), root = new THREE.Group(); root.name = name;
  const st = new THREE.Group(); for (const o of statics) st.add(o);
  st.add(backdrop({ type: bd, time, seed: seed + 7, ...bdOpts }));
  const merged = mergeByMaterial(st); merged.name = name + '-static';
  root.add(s.dome); root.add(merged);
  for (const d of dynamics) { d.userData.dynamic = true; root.add(d); }
  const ups = [s.update, ...updaters];
  return {
    group: root, stations, light: s.light, background: s.background, fog: s.fog, sky: s,
    update(dt, t = 0) { for (const u of ups) u(dt, t); },
  };
}
const fxDyn = (list, fx) => { list.dynamics.push(fx.group); list.updaters.push(fx.update); return fx; };

// ------------------------------------------------------------ airport pieces
const apronPaintMat = () => cmat('o-apronpaint', () => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); m.userData.ro = 2; return m; });
function standNumberMat(n) {
  return cmat('o-standno-' + n, () => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, map: canvasTexture('o-standno-' + n, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(232,190,48,0.92)'; c.font = `bold ${h * 0.8}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), w / 2, h / 2); }, { w: 256, h: 128, wrap: false }) }); m.userData.ro = 2; return m; });
}
function paintLine(b, pts, w, c) {
  const mm = markMat();
  for (let i = 0; i < pts.length - 1; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / L * w / 2, nz = (x1 - x0) / L * w / 2, y = 0.035; b.poly(mm, [[x0 + nx, y, z0 + nz], [x1 + nx, y, z1 + nz], [x1 - nx, y, z1 - nz], [x0 - nx, y, z0 - nz]], { c, uvs: [[0, 0.3], [L, 0.3], [L, 0], [0, 0]] }); }
}
/**
 * Concrete apron with a painted stand: yellow lead-in line curving to a stop bar, red safety-zone box, stand number.
 * opts: { size: [w, d] = [70, 60], stand = '12', seed }. Aircraft nose stops at (0, -8) facing -Z.
 */
export function apronInto(b, x, z, o = {}) {
  const [w, d] = o.size || [70, 60], yl = 0xe2b83a, rd = 0xb8322a, wh = 0xe8e8e2;
  b.push(x, 0, z, o.ry || 0);
  const lead = []; for (let i = 0; i <= 12; i++) { const t = i / 12; lead.push([Math.sin(t * PI / 2) * 0 + (1 - t) * (1 - t) * 18, -8 + (1 - t) * 34]); }
  paintLine(b, [[30, 26], ...lead], 0.2, yl);
  paintLine(b, [[-2.5, -8.5], [2.5, -8.5]], 0.4, yl);
  for (const s of [-1, 1]) paintLine(b, [[s * 22, -12], [s * 22, 18]], 0.25, rd);
  paintLine(b, [[-22, -12], [22, -12]], 0.25, rd); paintLine(b, [[-22, 18], [22, 18]], 0.25, rd);
  paintLine(b, [[-w / 2, 22], [w / 2, 22]], 0.18, wh);
  for (let u = -w / 2 + 2; u < w / 2; u += 4) paintLine(b, [[u, 24], [u + 2, 24]], 0.15, wh);
  for (let u = -w / 2; u <= w / 2; u += 7.5) paintLine(b, [[u, -d / 2], [u, d / 2]], 0.04, [0.32, 0.31, 0.3]);
  for (let v = -d / 2; v <= d / 2; v += 7.5) paintLine(b, [[-w / 2, v], [w / 2, v]], 0.04, [0.32, 0.31, 0.3]);
  b.flat(standNumberMat(o.stand || '12'), 4, 2, 0, 0.036, -5.5, { uv: false, r: [0, PI, 0] });
  b.pop();
}
/** Terminal facade: glass curtain wall with mullions, roof fascia, gate sign; faces +Z. opts: { length = 60, height = 9, lit, gate = '12' } */
export function terminalFacadeInto(b, x, z, o = {}) {
  const L = o.length || 60, H = o.height || 9, lit = !!o.lit;
  b.push(x, 0, z, o.ry || 0);
  b.box(paint(), L, H, 14, 0, 0, -7, { c: [0.72, 0.73, 0.74], ao: [0.85, 1] });
  b.quad(lit ? winLitMat() : surf('glass'), L - 1, H - 2.2, 0, 0.4, 0.03, lit ? { rect: winCell(13) } : { c: [0.9, 0.95, 1.0] });
  for (let u = -L / 2 + 3; u < L / 2; u += 3) b.box(gloss(), 0.12, H - 2, 0.12, u, 0.3, 0.05, { c: [0.35, 0.37, 0.4] });
  b.box(gloss(), L + 0.6, 1.6, 1.8, 0, H - 1.6, 0.6, { c: [0.82, 0.83, 0.84] });
  b.box(gloss(), L + 1.2, 0.25, 4, 0, H, 1, { c: [0.6, 0.62, 0.64] });
  face(b, signMat('gate-' + (o.gate || '12'), { w: 256, h: 128, bg: '#1d3550', fg: '#f2d64a', text: 'GATE ' + (o.gate || '12') }), 3, 1.2, 8, H - 1.4, 1.52);
  b.pop();
}
/** Apron-drive jet bridge from a rotunda at the terminal toward +Z, cab end at `reach`. opts: { reach = 18, height = 4.6 } */
export function jetBridgeInto(b, x, z, o = {}) {
  const R = o.reach || 18, H = o.height || 4.6, c = [0.82, 0.83, 0.84], gr = [0.36, 0.38, 0.4];
  b.push(x, 0, z, o.ry || 0);
  b.cyl(paint(), 1.6, 1.6, 3.2, 0, H - 0.6, 1.6, { seg: 14, c });
  b.cyl(gloss(), 0.6, 0.7, H - 0.6, 0, 0, 1.6, { seg: 10, c: gr });
  const y0 = H, y1 = H - 0.6;
  for (const [a, cB, wd, hh] of [[3.2, R * 0.55, 2.6, 2.7], [R * 0.55, R - 2.5, 2.4, 2.5]]) {
    const yy = t => y0 + (y1 - y0) * t, ta = a / R, tb = cB / R;
    const P0 = [[-wd / 2, yy(ta) - 0.4, a], [wd / 2, yy(ta) - 0.4, a], [wd / 2, yy(tb) - 0.4, cB], [-wd / 2, yy(tb) - 0.4, cB]];
    b.poly(paint(), P0.map(p => [p[0], p[1] + hh, p[2]]), { c, double: true });
    for (const s of [-1, 1]) { b.poly(surf('corrugated'), s > 0 ? [[wd / 2, yy(ta) - 0.4, a], [wd / 2, yy(tb) - 0.4, cB], [wd / 2, yy(tb) - 0.4 + hh, cB], [wd / 2, yy(ta) - 0.4 + hh, a]] : [[-wd / 2, yy(tb) - 0.4, cB], [-wd / 2, yy(ta) - 0.4, a], [-wd / 2, yy(ta) - 0.4 + hh, a], [-wd / 2, yy(tb) - 0.4 + hh, cB]], { c, double: true }); }
    b.poly(paint(), [P0[3], P0[2], P0[1], P0[0]], { c: mulc(c, 0.7), double: true });
    for (const s of [-1, 1]) b.quad(winMat(), (cB - a) * 0.8, 0.5, s * (wd / 2 + 0.01), yy((ta + tb) / 2) + 1.2, (a + cB) / 2, { rect: winCell(12), ry: s * PI / 2 });
  }
  const cz = R - 1.2;
  b.box(paint(), 3.4, 3.0, 2.6, 0, y1 - 0.5, cz, { c });
  b.box(paint(), 3.0, 2.6, 0.8, 0, y1 - 0.3, cz + 1.6, { c: [0.25, 0.25, 0.27] });
  b.quad(winMat(), 3.0, 0.8, 0, y1 + 1.4, cz + 1.31, { rect: winCell(12) });
  for (const s of [-1, 1]) b.box(gloss(), 0.3, y1 - 0.9, 0.3, s * 1.4, 0.4, R * 0.7, { c: gr });
  b.box(gloss(), 3.6, 0.5, 0.8, 0, 0.0, R * 0.7, { c: gr });
  for (const s of [-1, 1]) b.cyl(paint(), 0.45, 0.45, 0.35, s * 1.5, 0.45, R * 0.7, { seg: 10, c: [0.1, 0.1, 0.1], r: [0, 0, PI / 2] });
  b.pop();
}
/** Blast fence of angled corrugated panels along X, facing +Z. opts: { length = 30, height = 4 } */
export function blastFenceInto(b, x, z, o = {}) {
  const L = o.length || 30, H = o.height || 4;
  b.push(x, 0, z, o.ry || 0);
  b.poly(surf('corrugated'), [[-L / 2, 0, 0.8], [L / 2, 0, 0.8], [L / 2, H, -0.6], [-L / 2, H, -0.6]], { c: [0.75, 0.77, 0.78], double: true });
  for (let u = -L / 2; u <= L / 2; u += 3) { b.tube(gloss(), [[u, 0, -1.8], [u, H, -0.7]], 0.06, { seg: 4, c: [0.4, 0.42, 0.44] }); b.box(groundMat('concrete'), 0.6, 0.3, 3, u, 0, -0.6, { c: [0.75, 0.75, 0.74] }); }
  b.pop();
}
/** Steady taxiway edge lights (blue) or centerline (green) along points. opts: { points: [[x,z],...], color: 'blue'|'green', spacing = 15 } */
export function taxiLightsInto(b, x, z, o = {}) {
  const pts = o.points || [[-40, 0], [40, 0]], sp = o.spacing || 15, col = o.color === 'green' ? [0.3, 1.8, 0.6] : [0.35, 0.6, 2.0];
  b.push(x, 0, z, 0);
  for (let i = 0; i < pts.length - 1; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / sp)); for (let k = 0; k <= n; k++) { const t = k / n, px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t; b.cyl(gloss(), 0.03, 0.03, 0.3, px, 0, pz, { seg: 5, c: [0.85, 0.65, 0.1] }); b.sphere(glow(), 0.06, px, 0.34, pz, { ws: 6, hs: 4, c: col }); } }
  b.pop();
}

// ------------------------------------------------------------ golf pieces
/** Flagstick with flag; returns nothing. */
function flagInto(b, x, z, o = {}) {
  b.cyl(gloss(), 0.012, 0.012, 2.2, x, 0, z, { seg: 5, c: [0.95, 0.95, 0.92] });
  b.poly(paint(), [[x, 2.2, z], [x + 0.5, 2.05, z + 0.02], [x + 0.5, 1.85, z + 0.02], [x, 1.85, z]], { c: o.flag ?? [0.85, 0.1, 0.08], double: true });
}
/**
 * Putting green: smooth mown surface with subtle stripes, darker fringe ring, cup and flagstick.
 * opts: { size: [w, d] = [22, 16], seed, cup: [x, z] (local) } -> Group; userData.cup = [x, z], userData.contains(x, z)
 */
export function puttingGreen(opts = {}) {
  const b = new Builder('green'), info = puttingGreenInto(b, 0, 0, opts), g = b.build('putting-green'); Object.assign(g.userData, info); return g;
}
export function puttingGreenInto(b, x, z, o = {}) {
  const [w, d] = o.size || [22, 16], r = rng(o.seed || 3), N = 40, lm = groundDecalMat('lawn', 1), rad = a => 1 + 0.08 * Math.sin(a * 3 + r() * 0) + 0.05 * Math.sin(a * 5 + 1.3);
  const cup = o.cup || [w * 0.12, -d * 0.1];
  const ring = (k, a) => [Math.cos(a) * w / 2 * rad(a) * k, Math.sin(a) * d / 2 * rad(a) * k];
  b.push(x, 0, z, o.ry || 0);
  for (let i = 0; i < N; i++) {
    const a0 = i / N * PI * 2, a1 = (i + 1) / N * PI * 2;
    for (const [k0, k1, y, c] of [[0, 1, 0.025, null], [1, 1.18, 0.02, [0.62, 0.82, 0.5]]]) {
      const p0 = ring(k0, a0), p1 = ring(k0, a1), q0 = ring(k1, a0), q1 = ring(k1, a1);
      if (!c) { const cs = (p) => { const s = Math.floor((p[0] + w) / 1.6) % 2 ? 1.02 : 0.95; return s; }; b.poly(lm, [[p0[0], y, p0[1]], [q0[0], y, q0[1]], [q1[0], y, q1[1]], [p1[0], y, p1[1]]].reverse(), { c: [0.62, 1.0, 0.55], cols: [cs(p1), cs(q1), cs(q0), cs(p0)], uvs: [[p1[0] * 3, p1[1] * 3], [q1[0] * 3, q1[1] * 3], [q0[0] * 3, q0[1] * 3], [p0[0] * 3, p0[1] * 3]] }); }
      else b.poly(lm, [[p1[0], y, p1[1]], [q1[0], y, q1[1]], [q0[0], y, q0[1]], [p0[0], y, p0[1]]], { c, uvs: [[p1[0], p1[1]], [q1[0], q1[1]], [q0[0], q0[1]], [p0[0], p0[1]]] });
    }
  }
  b.geo(paint(), new THREE.CircleGeometry(0.054, 12).rotateX(-PI / 2), cup[0], 0.03, cup[1], { c: [0.02, 0.02, 0.02], uv: false });
  b.geo(paint(), new THREE.RingGeometry(0.054, 0.065, 12).rotateX(-PI / 2), cup[0], 0.031, cup[1], { c: [0.9, 0.9, 0.88], uv: false });
  flagInto(b, cup[0], cup[1], o);
  b.pop();
  return { cup: [x + cup[0], z + cup[1]], size: [w, d], contains: (px, pz) => ((px - x) / (w / 2)) ** 2 + ((pz - z) / (d / 2)) ** 2 < 0.95 };
}
/** Pair of tee markers. */
export function teeMarkersInto(b, x, z, o = {}) { const c = lin(o.color ?? 0x2a5fa8); b.push(x, 0, z, o.ry || 0); for (const s of [-1, 1]) { b.sphere(gloss(), 0.09, s * 2.2, 0.06, 0, { ws: 8, hs: 5, c }); b.shadow(0.14, 0.14, s * 2.2, 0, 0.4); } b.pop(); }
/** Sand bunker: soft-edged sand bowl with a turf lip. opts: { size: [w, d] = [6, 3.5], seed } */
export function bunkerInto(b, x, z, o = {}) {
  const [w, d] = o.size || [6, 3.5], N = 28, sm = groundDecalMat('sand', 2);
  b.push(x, 0, z, o.ry || 0);
  for (let i = 0; i < N; i++) {
    const a0 = i / N * PI * 2, a1 = (i + 1) / N * PI * 2, R = a => 1 + 0.12 * Math.sin(a * 2 + 0.7);
    const p = (a, k) => [Math.cos(a) * w / 2 * R(a) * k, Math.sin(a) * d / 2 * R(a) * k];
    const c0 = p(a0, 0), c1 = p(a1, 0), m0 = p(a0, 0.7), m1 = p(a1, 0.7), e0 = p(a0, 1), e1 = p(a1, 1), l0 = p(a0, 1.12), l1 = p(a1, 1.12);
    b.poly(sm, [[c0[0], -0.25, c0[1]], [m1[0], -0.2, m1[1]], [m0[0], -0.2, m0[1]]].reverse(), { c: [1, 0.98, 0.94], uvs: [[m0[0], m0[1]], [m1[0], m1[1]], [c0[0], c0[1]]] });
    b.poly(sm, [[m0[0], -0.2, m0[1]], [m1[0], -0.2, m1[1]], [e1[0], 0.01, e1[1]], [e0[0], 0.01, e0[1]]].reverse(), { cols: [0.92, 0.92, 1, 1], uvs: [[e0[0], e0[1]], [e1[0], e1[1]], [m1[0], m1[1]], [m0[0], m0[1]]] });
    b.poly(groundDecalMat('lawn', 2), [[e0[0], 0.01, e0[1]], [e1[0], 0.01, e1[1]], [l1[0], 0.05, l1[1]], [l0[0], 0.05, l0[1]]].reverse(), { c: [0.72, 0.84, 0.6], uvs: [[l0[0], l0[1]], [l1[0], l1[1]], [e1[0], e1[1]], [e0[0], e0[1]]] });
  }
  b.pop();
}

// ------------------------------------------------------------ composites
/**
 * Suburban street: two-lane road with curbs, sidewalks, five varied houses each side, yard trees, streetlights (lit at dusk/night),
 * hydrant, stop and street-name signs, trash carts, a power line, a treeline behind the lots.
 * opts: { time = 'afternoon', seed = 1, season } Stations: sidewalk, front walk, street middle, porch.
 */
export function suburbStreet(opts = {}) {
  const { time = 'afternoon', seed = 1, season = 'summer' } = opts, night = NIGHTISH(time), L = 120, RW = 8.8;
  const statics = [], dynamics = [], updaters = [];
  const hood = neighborhood({ seed, houses: 5, side: 'both', time, road: false, ground: false, length: L, season });
  statics.push(hood);
  statics.push(road({ length: L + 60, lanes: 2, laneWidth: RW / 2, seed }));
  statics.push(ground({ size: [L + 60, 120], type: 'lawn', seed: seed + 3, horizon: 420, y: -0.01 }));
  const b = new Builder('street-kit');
  for (let i = 0; i < 4; i++) { const xx = -L / 2 + 15 + i * 30, s = i % 2 ? 1 : -1; P.streetlightInto(b, xx, s * (RW / 2 + 0.7), { lit: night, ry: s > 0 ? -PI / 2 : PI / 2, arm: 2.0 }); }
  P.hydrantInto(b, -8, -(RW / 2 + 0.6)); P.hydrantInto(b, 30, RW / 2 + 0.6);
  P.stopSignInto(b, L / 2 - 2, -(RW / 2 + 0.9), { ry: -PI / 2 }); P.streetNameSignInto(b, L / 2 - 2.6, -(RW / 2 + 1.0), { names: ['MAPLE ST', 'BIRCH AVE'] });
  hood.userData.lots.forEach((lot, i) => { if (lot.empty || i % 2) return; const s = lot.side, x = lot.walk[0] + (i % 4 ? 3.8 : -3.6); P.trashCanInto(b, x, -s * (RW / 2 + 1.0), { ry: s > 0 ? 0 : PI }); });
  P.powerLineInto(b, 0, 0, { points: [[-90, -34], [-50, -34], [-10, -34], [30, -34], [70, -34], [110, -34]], transformerAt: 2 });
  // treeline behind the lots both sides
  const trees = [];
  const r = rng(seed * 5 + 1);
  for (const s of [-1, 1]) for (let i = 0; i < 26; i++) trees.push({ species: ['oak', 'maple', 'spruce'][(r() * 3) | 0], x: -L / 2 - 20 + i * (L + 40) / 26 + r() * 3, z: s * (RW / 2 + 40 + r() * 14), scale: 0.9 + r() * 0.5, rot: r() * 6 });
  statics.push(treeInstances(trees, { season, lod: 1, variants: 1, seed }));
  statics.push(b.build('street-kit'));
  const lot = hood.userData.lots[2], door = lot.door;
  const stations = [
    station(lot.walk[0] + 1.2, -(RW / 2 + 2.0), 0, 0.14),
    station(lot.walk[0], lot.walk[1] + 1.2, 0),
    station(0, 0, -PI / 2),
    station(door[0] + 0.4, door[2] + 1.9, 0, door[1]),
  ];
  return Object.assign(finish('suburb-street', { time, seed, statics, dynamics, updaters, stations, bd: 'suburb-treeline' }), { lots: hood.userData.lots });
}

/**
 * Backyard behind a house: privacy fence with a gate, lawn, concrete patio with grill, picnic table and string lights,
 * vegetable planter boxes and herb pots, flower bed, shade tree, neighbors' roofs over the fence.
 * opts: { time = 'afternoon', seed = 2, style = 'two-story' } Stations: patio, garden, lawn.
 */
export function backyard(opts = {}) {
  const { time = 'afternoon', seed = 2, style = 'two-story' } = opts, night = NIGHTISH(time);
  const statics = [], dynamics = [], updaters = [];
  const b = new Builder('backyard');
  const hz = -8;
  const info = houseInto(b, { style, seed, ry: PI, x: 0, z: hz - 4.2, litWindows: night ? 0.7 : false, garage: false });
  // patio slab and furniture
  b.box(groundMat('concrete'), 7, 0.1, 4, 0, 0, hz + 2, { c: [0.88, 0.88, 0.86] });
  P.grillInto(b, 2.6, hz + 1.2, { ry: PI }); P.picnicTableInto(b, -1.2, hz + 2.4);
  P.stringLightsInto(b, 0, 0, { points: [[-3.4, 2.6, hz + 0.2], [-3.4, 2.4, hz + 4.6], [3.4, 2.4, hz + 4.6], [3.4, 2.6, hz + 0.2]], lit: night || time === 'golden' });
  for (const [x, z] of [[-3.4, hz + 4.6], [3.4, hz + 4.6]]) b.box(paint(), 0.1, 2.45, 0.1, x, 0, z, { c: [0.4, 0.32, 0.25] });
  // garden: three raised planter boxes + herbs
  planterInto(b, 6.5, -2.5, { w: 2.4, d: 1.0, h: 0.45, plants: 'herbs', seed: 3 }); planterInto(b, 6.5, 0, { w: 2.4, d: 1.0, h: 0.45, plants: 'flowers', seed: 4 }); planterInto(b, 6.5, 2.5, { w: 2.4, d: 1.0, h: 0.45, plants: 'herbs', seed: 5 });
  herbPotInto(b, 2.3, hz + 3.6, { herb: 'basil' }); herbPotInto(b, 2.7, hz + 3.7, { herb: 'rosemary' }); herbPotInto(b, 3.0, hz + 3.4, { herb: 'mint' });
  flowerBedInto(b, -6.5, -1, { w: 1.2, d: 5, seed: 7 });
  for (let i = 0; i < 6; i++) shrubInto(b, -9.4 + (i % 2) * 0.6, -6 + i * 2.2, { seed: 30 + i, size: 1.0 + (i % 3) * 0.2 });
  treeInto(b, -6, 6, { species: 'maple', seed: seed + 4 });
  P.trashCanInto(b, -4.6, hz + 0.3, { color: 0x2f5a3a });
  // neighbors' houses beyond the fence
  houseInto(b, { style: 'ranch', seed: seed + 11, x: -24, z: -4, ry: PI / 2, litWindows: night ? 0.4 : false });
  houseInto(b, { style: 'craftsman', seed: seed + 12, x: 24, z: -2, ry: -PI / 2, litWindows: night ? 0.4 : false });
  houseInto(b, { style: 'bungalow', seed: seed + 13, x: 2, z: 26, ry: PI, litWindows: night ? 0.4 : false });
  statics.push(b.build('backyard'));
  const f = P.fence({ type: 'privacy', points: [[-10.5, hz + 0.5], [-10.5, 11], [10.5, 11], [10.5, hz + 0.5]], gates: [{ seg: 0, at: 0.15, width: 1.1 }], seed });
  statics.push(f); for (const g of f.userData.gates) dynamics.push(g.pivot);
  statics.push(ground({ size: 140, type: 'lawn', seed: seed + 1, horizon: 420 }));
  const tr = rng(seed + 9), list = []; for (let i = 0; i < 30; i++) { const a = tr() * PI * 2, d = 45 + tr() * 40; list.push({ species: ['oak', 'maple', 'spruce', 'cottonwood'][(tr() * 4) | 0], x: Math.cos(a) * d, z: Math.sin(a) * d, scale: 0.9 + tr() * 0.4 }); }
  statics.push(treeInstances(list, { lod: 1, seed }));
  const stations = [station(0, hz + 3.2, PI), station(4.6, 0, -PI / 2), station(-2, 4, yawTo(-2, 4, 0, hz))];
  return Object.assign(finish('backyard', { time, seed, statics, dynamics, updaters, stations, bd: 'suburb-treeline' }), { gates: f.userData.gates, house: info });
}

/**
 * New-house construction lot on a suburban street. opts: { stage: 'staked'|'excavated'|'foundation', time = 'morning', seed = 3 }
 * Batter boards and mason lines, orange safety fence with gate, porta-potty, lumber stacks, temporary power pole, dumpster,
 * neighbor houses either side, street in front (+Z). Stations: lot entrance, corner batter board, footprint edge.
 */
export function constructionLot(opts = {}) {
  const { stage = 'staked', time = 'morning', seed = 3 } = opts;
  const statics = [], dynamics = [], updaters = [], b = new Builder('lot');
  const FW = 12, FD = 9, fz = -6, RW = 8.8, curbZ = 14;
  let hole = null;
  if (stage !== 'staked') {
    const p = pit({ w: FW + 1.2, d: FD + 1.2, depth: 1.7, seed });
    p.group.position.set(0, 0, fz); statics.push(p.group); hole = { x: 0, z: fz, w: p.hole.w, d: p.hole.d };
    if (stage === 'foundation') {
      const conc = groundMat('concrete'), cc = [0.86, 0.85, 0.82], y0 = -1.7;
      for (const [cx, cz, w, d] of [[0, fz + FD / 2, FW, 0.25], [0, fz - FD / 2, FW, 0.25], [FW / 2, fz, 0.25, FD], [-FW / 2, fz, 0.25, FD]]) { b.box(conc, w + 0.25, 1.85, d + 0.25, cx, y0, cz, { c: cc, ao: [0.75, 1] }); b.box(conc, w + 0.9, 0.3, d + 0.9, cx, y0, cz, { c: mulc(cc, 0.95) }); }
      b.box(conc, FW - 0.3, 0.1, FD - 0.3, 0, y0 + 0.02, fz, { c: [0.7, 0.7, 0.68] });
      for (let i = 0; i < 9; i++) b.box(gloss(), 0.02, 0.4, 0.02, -FW / 2 + 0.5 + i * 1.4, 0.15, fz + FD / 2, { c: [0.5, 0.3, 0.2] });
    }
  }
  if (stage !== 'foundation') P.batterBoardsInto(b, 0, fz, { w: FW, d: FD, off: stage === 'staked' ? 1.5 : 3.6 });
  else P.batterBoardsInto(b, 0, fz, { w: FW, d: FD, off: 3.6, lineY: 0.35 });
  P.portaPottyInto(b, -13, 8, { ry: PI / 2 });
  P.lumberStackInto(b, 11, 7, { ry: 0.15, seed: seed + 2 }); P.lumberStackInto(b, 11.5, 3, { ry: -0.05, bundles: 2, seed: seed + 3 });
  P.tempPowerInto(b, -11, 12, {});
  // dumpster
  b.box(gloss(), 6, 1.6, 2.4, -12, 0.1, -2, { c: [0.24, 0.36, 0.3], ao: [0.75, 1], r: [0, PI / 2, 0] }); b.box(paint(), 2.2, 0.15, 5.8, -12, 0.0, -2, { c: [0.2, 0.2, 0.2] });
  for (let i = 0; i < 6; i++) b.box(surf('deck'), 2.0, 0.1, 0.4, -12 + (i % 3 - 1) * 0.4, 1.6 + i * 0.03, -2 + (i - 3) * 0.8, { c: [0.8, 0.7, 0.55], r: [0, i * 0.4, 0.1] });
  b.shadow(1.6, 3.4, -12, -2, 0.6);
  moundInto(b, 8, -14, 2.2, 0.9, 'gravel', seed + 4, 1.2, 0.3);
  // lot sign
  b.push(6, 0, curbZ - 3.2, 0); for (const s of [-1, 1]) b.box(paint(), 0.1, 2.3, 0.1, s * 0.9, 0, 0, { c: [0.8, 0.72, 0.58] });
  face(b, signMat('lot-sign', { w: 512, h: 256, bg: '#f4f2ea', fg: '#2c3f2e', border: '#2c3f2e', lines: ['FUTURE HOME', 'LOT 14', 'BUILDING PERMIT POSTED'] }), 2.0, 1.0, 0, 1.25, 0.06);
  b.pop();
  // street, curb, sidewalk, neighbors
  const rd = road({ length: 140, lanes: 2, laneWidth: RW / 2, seed }); rd.position.z = curbZ + RW / 2 + 0.1; statics.push(rd);
  const cb = curb({ length: 140 }); cb.position.z = curbZ; statics.push(cb);
  const sw = sidewalk({ length: 140, seed }); sw.position.z = curbZ - 1.6; statics.push(sw);
  houseInto(b, { style: 'two-story', seed: seed + 21, x: -26, z: -4, garage: true });
  houseInto(b, { style: 'ranch', seed: seed + 22, x: 26, z: -3, garage: true });
  for (const x of [-26, 26]) { const dv = driveway({ width: 5.2, length: 12.5, seed: x > 0 ? 2 : 3 }); dv.position.set(x + (x > 0 ? -5.15 : -10.1), 0, curbZ - 0.1); statics.push(dv); }
  treeInto(b, -18, 8, { species: 'maple', seed: 4 }); treeInto(b, 19, 9, { species: 'oak', seed: 5 });
  houseInto(b, { style: 'craftsman', seed: seed + 23, x: -12, z: curbZ + RW + 14, ry: PI }); houseInto(b, { style: 'bungalow', seed: seed + 24, x: 14, z: curbZ + RW + 13, ry: PI });
  statics.push(b.build('lot'));
  const fen = P.fence({ type: 'construction-orange', points: [[-15, curbZ - 2.6], [15, curbZ - 2.6]], gates: [{ seg: 0, at: 0.62, width: 4 }], seed }); statics.push(fen); for (const g of fen.userData.gates) dynamics.push(g.pivot);
  // ground: disturbed dirt lot inside lawn
  // disturbed dirt lot inside the lawn; ground() holes are in its own local frame (the lot ground sits at z = -2)
  const lotG = ground({ size: [30, 28], type: 'dirt', seed: seed + 5, holes: hole ? [{ x: hole.x, z: hole.z + 2, w: hole.w, d: hole.d }] : [] }); lotG.position.set(0, 0.004, -2); statics.push(lotG);
  statics.push(ground({ size: 160, type: 'lawn', seed: seed + 6, horizon: 420, y: -0.01, holes: hole ? [hole] : [] }));
  const tr = rng(seed + 9), list = []; for (let i = 0; i < 24; i++) list.push({ species: ['oak', 'maple', 'cottonwood', 'pine'][(tr() * 4) | 0], x: -70 + i * 6 + tr() * 3, z: -40 - tr() * 12, scale: 0.9 + tr() * 0.4 });
  statics.push(treeInstances(list, { lod: 1, seed }));
  const ff = fz + FD / 2;
  const stations = [
    station(2, curbZ - 4.5, 0),
    station(FW / 2 + 2.2, ff + 2.4, yawTo(FW / 2 + 2.2, ff + 2.4, 0, fz)),
    station(-2, ff + (stage === 'staked' ? 1.2 : 2.2), 0),
  ];
  return Object.assign(finish('construction-lot', { time, seed, statics, dynamics, updaters, stations, bd: 'suburb-treeline' }), { stage, footprint: { x: 0, z: fz, w: FW, d: FD }, gates: fen.userData.gates });
}

/**
 * Ranch yard: red barn, corral with gate and loading chute, windmill and tank, trough, hay, dirt yard and lane,
 * pasture beyond with ranch-rail fence, farmhouse in the distance. opts: { time = 'morning', seed = 4 } Stations: corral gate, barn door, windmill.
 */
export function ranchYard(opts = {}) {
  const { time = 'morning', seed = 4 } = opts, night = NIGHTISH(time);
  const statics = [], dynamics = [], updaters = [], b = new Builder('ranch');
  barnInto(b, { x: -14, z: -10, ry: 0.0, doors: 'open' });
  const cor = P.corral({ size: [18, 14], seed }); cor.position.set(8, 0, -8); statics.push(cor); for (const g of cor.userData.gates) dynamics.push(g.pivot);
  const wm = P.windmill({ height: 9 }); wm.position.set(-3, 0, -24); dynamics.push(wm); updaters.push(dt => wm.userData.update(dt));
  P.waterTankInto(b, 1, -25, { r: 2.2, h: 1.8 }); P.troughInto(b, -1.5, -20, {});
  P.hayInto(b, -24, -2, { kind: 'round', count: 5, seed }); P.hayInto(b, -6, -20, { kind: 'square', seed: seed + 1 });
  houseInto(b, { style: 'farmhouse', seed: seed + 3, x: -34, z: 26, ry: PI / 2 + 0.3, litWindows: night ? 0.6 : false });
  treeInto(b, -26, 16, { species: 'cottonwood', seed: 3 }); treeInto(b, -40, 8, { species: 'cottonwood', seed: 5 }); treeInto(b, 22, -30, { species: 'cottonwood', seed: 6 });
  b.flat(groundDecalMat('dirt', 1), 40, 30, -4, 0.012, -6, { uv: 1, c: [1, 0.96, 0.9] });
  statics.push(b.build('ranch'));
  statics.push(dirtPath({ points: [[-60, 30], [-30, 14], [-10, 6], [6, 4], [40, 8]], width: 3.6, type: 'gravel' }));
  const pf = P.fence({ type: 'ranch-rail', points: [[30, 30], [30, -40], [-50, -40]], seed: seed + 2 }); statics.push(pf);
  statics.push(ground({ size: 200, type: 'pasture', seed, horizon: 420 }));
  statics.push(grassTufts({ area: { x: 30, z: -20, w: 120, d: 120 }, count: 900, kind: 'weed', seed, keepOut: [{ x: -4, z: -6, r: 24 }] }));
  const lamp = new Builder('yard-light'); P.streetlightInto(lamp, -6, 2, { lit: night, height: 7, ry: PI }); statics.push(lamp.build());
  const fx = { dynamics, updaters }; fxDyn(fx, dust({ area: { x: 8, z: -8, w: 16, d: 12 }, count: 14, alpha: 0.18, seed }));
  const gate = cor.userData.gates[0], gx = gate.hinge[0] + 8 + 1.8, gz = gate.hinge[1] - 8 + 2.6;
  const stations = [station(gx, gz, 0), station(-12.5, 1.2, yawTo(-12.5, 1.2, -14, -3)), station(-2.5, -17, yawTo(-2.5, -17, -3, -24))];
  return Object.assign(finish('ranch-yard', { time, seed, statics, dynamics, updaters, stations, bd: 'plains' }), { corral: cor });
}

/** Open range: rolling pasture, barbed-wire fence line, cottonwoods, weeds and wheat grass, windmill far off, mountains. opts: { time = 'golden', seed = 5 } */
export function openRange(opts = {}) {
  const { time = 'golden', seed = 5 } = opts, statics = [], dynamics = [], updaters = [];
  const T = terrain({ size: 420, seed, relief: 7, type: 'dry-grass', flat: 10, segments: 80 }); statics.push(T.group);
  const h = T.heightAt, b = new Builder('range');
  const fpts = []; for (let i = 0; i <= 12; i++) fpts.push([-60 + i * 10, -6 + Math.sin(i * 0.7) * 2]);
  // barbed-wire fence following the ground: build per segment at terrain height
  const f = P.fence({ type: 'barbed-wire', points: fpts, gates: [{ seg: 6, at: 0.5 }], seed }); f.traverse(o => { if (o.isMesh && o.geometry) { const pa = o.geometry.attributes.position; for (let i = 0; i < pa.count; i++) pa.setY(i, pa.getY(i) + h(pa.getX(i), pa.getZ(i))); pa.needsUpdate = true; o.geometry.computeBoundingSphere(); } });
  for (const g of f.userData.gates) { g.pivot.position.y += h(g.hinge[0], g.hinge[1]); dynamics.push(g.pivot); }
  statics.push(f);
  const r = rng(seed + 3); for (let i = 0; i < 9; i++) { const x = (r() - 0.5) * 220, z = -30 - r() * 120; treeInto(b, x, z, { species: 'cottonwood', seed: i + 2, y: h(x, z) - 0.1, lod: 1 }); }
  statics.push(b.build('range'));
  statics.push(grassTufts({ area: [70, 70], count: 2600, kind: 'wheat', seed, heightAt: h }));
  statics.push(grassTufts({ area: [90, 90], count: 500, kind: 'weed', seed: seed + 1, heightAt: h }));
  const wm = P.windmill({ height: 9 }); wm.position.set(40, h(40, -70) - 0.1, -70); dynamics.push(wm); updaters.push(dt => wm.userData.update(dt));
  const stations = [station(0, 0, 0, h(0, 0)), station(4, -3.2, -0.4, h(4, -3.2))];
  return Object.assign(finish('open-range', { time, seed, statics, dynamics, updaters, stations, bd: 'mountains' }), { heightAt: h });
}

/**
 * Airport ramp: concrete apron with a painted stand, terminal facade with gate sign, jet bridge, blast fence, steady taxiway lights,
 * cones, service road. The aircraft itself comes from the vehicles kit (nose at standStop). opts: { time = 'afternoon', seed = 6, stand = '12' }
 */
export function airportRamp(opts = {}) {
  const { time = 'afternoon', seed = 6, stand = '12' } = opts, night = NIGHTISH(time), statics = [], dynamics = [], updaters = [], b = new Builder('ramp');
  statics.push(ground({ size: [140, 110], type: 'concrete', seed, horizon: 0 }));
  statics.push(ground({ size: 420, type: 'dry-grass', seed: seed + 1, horizon: 420, y: -0.02 }));
  apronInto(b, 0, 0, { stand });
  terminalFacadeInto(b, 0, -24, { length: 80, lit: night, gate: stand });
  jetBridgeInto(b, -10, -24, { reach: 16 });
  blastFenceInto(b, 30, 40, { length: 40, ry: PI });
  taxiLightsInto(b, 0, 0, { points: [[-70, 46], [70, 46]], color: 'blue', spacing: 12 }); taxiLightsInto(b, 0, 0, { points: [[-70, 52], [70, 52]], color: 'green', spacing: 15 });
  for (const [x, z] of [[-4, -4], [4, -4], [-6, 6], [6, 6], [0, 14]]) P.coneInto(b, x, z, {});
  for (let i = 0; i < 4; i++) P.streetlightInto(b, -40 + i * 26, -16, { lit: night, height: 14, arm: 1.2 });
  statics.push(b.build('ramp'));
  const stations = [station(6, -6, yawTo(6, -6, 0, -8) + 0.4), station(-6, 2, yawTo(-6, 2, -10, -14)), station(12, 10, yawTo(12, 10, 0, -6))];
  return Object.assign(finish('airport-ramp', { time, seed, statics, dynamics, updaters, stations, bd: 'airport' }), { standStop: [0, -8], standYaw: 0 });
}

/** School playground: school front, swings, slide, climbing frame, blacktop with four-square and hopscotch, hoop, chain-link fence, benches. opts: { time = 'morning', seed = 7 } */
export function playground(opts = {}) {
  const { time = 'morning', seed = 7 } = opts, statics = [], dynamics = [], updaters = [], b = new Builder('pg');
  const sch = schoolExterior({}); sch.position.set(0, 0, -30); statics.push(sch);
  P.swingsInto(b, -8, -4, { seats: 4 }); P.slideInto(b, -1, -6); P.climbingFrameInto(b, 6, -6);
  b.flat(groundDecalMat('dirt', 1), 22, 8, -1, 0.011, -5, { uv: 1, c: [0.95, 0.75, 0.6] });
  b.flat(groundDecalMat('asphalt', 1), 22, 14, 2, 0.013, 8, { uv: 1 });
  P.courtPaintInto(b, -2, 6); P.hoopInto(b, 9, 8, { ry: -PI / 2 });
  P.benchInto(b, -12, 2, { ry: PI / 2 }); P.benchInto(b, -12, 6, { ry: PI / 2 });
  P.trashCanInto(b, -12, 9, { color: 0x2c3e5c });
  treeInto(b, -16, -10, { species: 'oak', seed: 3 }); treeInto(b, 15, -12, { species: 'maple', seed: 4 }); treeInto(b, 16, 14, { species: 'maple', seed: 6 });
  statics.push(b.build('pg'));
  const f = P.fence({ type: 'chain-link', points: [[-18, -16], [-18, 18], [18, 18], [18, -16]], gates: [{ seg: 1, at: 0.5, width: 1.2 }], seed }); statics.push(f); for (const g of f.userData.gates) dynamics.push(g.pivot);
  statics.push(ground({ size: 160, type: 'lawn', seed, horizon: 420 }));
  const stations = [station(-4, 0, yawTo(-4, 0, -8, -4)), station(1, 3, yawTo(1, 3, -2, 6)), station(4, -2, yawTo(4, -2, 6, -6))];
  return finish('playground', { time, seed, statics, dynamics, updaters, stations, bd: 'suburb-treeline' });
}

/** Market street: brick storefront rows on both sides of a closed street, farmers-market stalls, string lights, benches, planters, streetlights. opts: { time = 'morning', seed = 8 } */
export function marketStreet(opts = {}) {
  const { time = 'morning', seed = 8 } = opts, night = NIGHTISH(time), statics = [], dynamics = [], updaters = [];
  const W = 12;
  const n1 = storefrontRow({ seed, lit: night, shops: [{ type: 'bakery' }, { type: 'cafe', signText: 'MAIN ST CAFE' }, { type: 'hardware' }, { type: 'bookstore' }, { type: 'generic', signText: 'FLOWERS' }] }); n1.position.set(0, 0, -W / 2 - 5 - 2.5); statics.push(n1);
  const n2 = storefrontRow({ seed: seed + 5, lit: night, shops: [{ type: 'grocery' }, { type: 'generic', signText: 'TOYS' }, { type: 'cafe', signText: 'DINER' }, { type: 'bakery', signText: 'PIES' }, { type: 'bookstore', signText: 'RECORDS' }] }); n2.position.set(0, 0, W / 2 + 5 + 2.5); n2.rotation.y = PI; statics.push(n2);
  statics.push(ground({ size: [70, W], type: 'asphalt', seed }));
  for (const s of [-1, 1]) { const sw = sidewalk({ length: 70, width: 2.5, seed: seed + s }); sw.position.z = s * (W / 2 + 1.25); statics.push(sw); const cb = curb({ length: 70 }); cb.position.z = s * (W / 2 + 0.05); statics.push(cb); }
  statics.push(ground({ size: 300, type: 'concrete', seed: seed + 2, horizon: 420, y: -0.02 }));
  const b = new Builder('market');
  const produce = [['apples', 'tomatoes', 'greens', 'squash', 'peppers', 'corn'], ['oranges', 'lemons', 'berries', 'potatoes', 'greens', 'apples'], ['squash', 'corn', 'potatoes', 'tomatoes', 'peppers', 'greens']];
  for (let i = 0; i < 5; i++) { const x = -14 + i * 7; P.marketStallInto(b, x, -2.2, { seed: i, produce: produce[i % 3], signText: ['GREEN ACRES FARM', 'HILLSIDE ORCHARD', 'RIVER BEND', 'SUNNY PATCH', 'OAK HOLLOW'][i] }); P.marketStallInto(b, x + 3, 2.6, { seed: i + 7, produce: produce[(i + 1) % 3], ry: PI }); }
  for (let i = 0; i < 4; i++) P.stringLightsInto(b, 0, 0, { points: [[-24 + i * 14, 4.2, -W / 2 - 1], [-17 + i * 14, 3.8, W / 2 + 1]], lit: night || time === 'dusk' || time === 'golden', sag: 0.5 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = -20 + i * 20; P.benchInto(b, x + 4, s * (W / 2 + 1.6), { ry: s > 0 ? PI : 0 }); planterInto(b, x - 2, s * (W / 2 + 1.5), { w: 1.2, d: 1.2, h: 0.6, material: 'concrete', plants: 'shrubs', seed: i }); P.streetlightInto(b, x + 8, s * (W / 2 + 0.6), { lit: night, height: 5.5, arm: 0.6, ry: s > 0 ? -PI / 2 : PI / 2 }); }
  for (const s of [-1, 1]) P.barricadeInto(b, s * 26, 0, { ry: PI / 2, width: 3 });
  statics.push(b.build('market'));
  const stations = [station(-11, 0.2, yawTo(-11, 0.2, -14, -2.2)), station(0, 0.2, -PI / 2), station(10, -4.5, yawTo(10, -4.5, 8, -9))];
  return finish('market-street', { time, seed, statics, dynamics, updaters, stations, bd: 'city-skyline' });
}

/** Trailhead: gravel lot, trail sign, picnic tables, grill, switchback trail climbing a wooded slope, footbridge over a creek. opts: { time = 'morning', seed = 9 } */
export function trailhead(opts = {}) {
  const { time = 'morning', seed = 9 } = opts, statics = [], dynamics = [], updaters = [];
  const base = terrain({ size: 360, seed, relief: 3, type: 'lawn', flat: 14, segments: 72 });
  const slope = (x, z) => { const d = Math.max(0, -18 - z); return base.heightAt(x, z) + 34 * (1 - Math.exp(-d * d / (d * 34 + 140))); };
  const T = terrain({ size: 360, seed, relief: 3, type: 'pasture', flat: 14, segments: 84 });
  // reshape the mesh to the slope function
  T.group.traverse(o => { if (o.isMesh) { const pa = o.geometry.attributes.position; for (let i = 0; i < pa.count; i++) pa.setY(i, slope(pa.getX(i), pa.getZ(i))); o.geometry.computeVertexNormals(); } });
  statics.push(T.group);
  const lot = ground({ size: [18, 12], type: 'gravel', seed }); lot.position.set(-6, 0.02, 8); statics.push(lot);
  const b = new Builder('trailhead');
  P.trailSignInto(b, 1.5, -1, { ry: 0.3 }); P.picnicTableInto(b, -4, -3); P.picnicTableInto(b, 6, 2, { ry: 0.6 }); P.grillInto(b, -1.8, -4.5);
  P.trashCanInto(b, 3.5, 3, { color: 0x3a4a3a });
  P.woodBridgeInto(b, 0, -12, { length: 6, ry: PI / 2 });
  const cy = slope(0, -12);
  b.flat(groundDecalMat('gravel', 2), 22, 3.6, 0, cy + 0.03, -12, { uv: 1, c: [0.62, 0.6, 0.56] });
  b.flat(gloss(), 22, 2.0, 0, cy + 0.05, -12, { uv: false, c: [0.09, 0.15, 0.17] });
  for (let i = 0; i < 14; i++) b.sphere(paint(), 0.2 + (i % 3) * 0.1, -10 + i * 1.5, cy, -12 + (i % 2 ? 1.1 : -1.1), { ws: 6, hs: 4, s: [1.3, 0.6, 1], c: [0.5, 0.49, 0.46] });
  statics.push(b.build('trailhead'));
  const pts = [[1, 2], [0.5, -6], [0, -15], [0, -19], [8, -26], [-6, -32], [8, -38], [-4, -46], [2, -56]];
  statics.push(dirtPath({ points: pts, width: 1.3, type: 'dirt', heightAt: slope }));
  statics.push(forest({ area: { x: 0, z: -70, w: 160, d: 90 }, count: 150, species: ['pine', 'spruce', 'birch', 'pine'], seed, heightAt: slope, keepOut: pts.map(([x, z]) => ({ x, z, r: 3 })).concat([{ x: 0, z: -12, r: 6 }]) }));
  statics.push(forest({ area: { x: 0, z: 40, w: 200, d: 40 }, count: 50, species: ['oak', 'maple', 'birch'], seed: seed + 1, heightAt: slope }));
  statics.push(grassTufts({ area: [50, 40], count: 600, kind: 'tuft', seed, heightAt: slope, keepOut: [{ x: -6, z: 8, r: 10 }] }));
  const stations = [station(2.5, 1.2, yawTo(2.5, 1.2, 1.5, -1)), station(0, -8, 0, slope(0, -8)), station(-4, -0.8, PI)];
  return Object.assign(finish('trailhead', { time, seed, statics, dynamics, updaters, stations, bd: 'forest' }), { heightAt: slope });
}

/** Golf green: putting green with fringe, flagstick and cup, bunker, fairway approach, tee markers, trees. opts: { time = 'afternoon', seed = 10 } */
export function golfGreen(opts = {}) {
  const { time = 'afternoon', seed = 10 } = opts, statics = [], dynamics = [], updaters = [], b = new Builder('golf');
  const gi = puttingGreenInto(b, 0, 0, { size: [24, 18], seed });
  bunkerInto(b, -11, 8, { size: [7, 3.6] }); bunkerInto(b, 13, -4, { size: [5, 3], ry: 1.1 });
  b.flat(groundDecalMat('lawn', 1), 30, 70, 4, 0.012, 42, { uv: 1, c: [0.82, 1.08, 0.76] });
  teeMarkersInto(b, 6, 120, {});
  for (const [x, z, sp] of [[-26, -6, 'oak'], [-28, 14, 'maple'], [24, -18, 'pine'], [30, 10, 'oak'], [-18, -24, 'spruce']]) treeInto(b, x, z, { species: sp, seed: x + 40 });
  statics.push(b.build('golf'));
  statics.push(ground({ size: 200, type: 'lawn', seed, horizon: 420, tone: 0.12 }));
  const tr = rng(seed), list = []; for (let i = 0; i < 40; i++) { const s = i % 2 ? 1 : -1; list.push({ species: ['oak', 'pine', 'maple'][i % 3], x: s * (36 + tr() * 20), z: -40 + i * 5, scale: 0.9 + tr() * 0.4 }); }
  statics.push(treeInstances(list, { lod: 1, seed }));
  const [cx, cz] = gi.cup;
  const stations = [station(cx + 3.2, cz + 2.4, yawTo(cx + 3.2, cz + 2.4, cx, cz)), station(cx - 1.2, cz + 6, yawTo(cx - 1.2, cz + 6, cx, cz)), station(0, 14, 0)];
  return Object.assign(finish('golf-green', { time, seed, statics, dynamics, updaters, stations, bd: 'hills' }), { cup: gi.cup, greenContains: gi.contains });
}
export const SCENES = ['suburbStreet', 'backyard', 'constructionLot', 'ranchYard', 'openRange', 'airportRamp', 'playground', 'marketStreet', 'trailhead', 'golfGreen'];
void glow; void lin; void clamp; void puddle; void softStripMat; void leafMat; void leafCell; void LEAF; void hedge; void house; void _hi; void smoke; void fireGlow;

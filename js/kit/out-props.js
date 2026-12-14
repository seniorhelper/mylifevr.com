// MyLifeVR outdoor kit: fences and gates, street furniture, playground, ranch, market, construction and rooftop pieces.
// Every piece exists as xxxInto(builder, x, z, opts) (merges into a scene's Builder) and xxx(opts) returning a Group.
import { THREE, rng, lin, mulc, mixc, cmat, Builder, paint, gloss, glow, clamp } from './out-core.js';
import { canvasTexture } from './util.js';
import { surf, groundMat, groundDecalMat, signMat, chainMat, meshFenceMat, winMat, winCell, markMat, leafMat, leafCell, LEAF } from './out-tex.js';

const PI = Math.PI;
/** Wrap an xxxInto(b, x, z, opts) builder function as a Group factory. */
const mk = (name, into) => (opts = {}) => { const b = new Builder(name), info = into(b, 0, 0, { ...opts, ry: opts.ry || 0 }) || {}, g = b.build(name); Object.assign(g.userData, info); return g; };
const vary = (c, r, k = 0.08) => { const f = 1 - k + r() * 2 * k; return mulc(c, f); };
/** Flat sign face with full 0..1 texture mapping. */
function face(b, mat, w, h, x, y, z, o = {}) { b.quad(mat, w, h, x, y, z, { uv: false, ...o }); }

// ------------------------------------------------------------ shared special materials
/** Additive warm pool of light on the ground under lamps (steady). */
export const lightPoolMat = () => cmat('o-lightpool', () => {
  const t = canvasTexture('o-lightpool', (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.55)'); g.addColorStop(0.7, 'rgba(255,255,255,0.15)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }, { size: 128, wrap: false, srgb: false });
  const m = new THREE.MeshBasicMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  m.userData.ro = 3; return m;
});
/** Soft additive halo card around lamps (steady). */
export const haloMat = () => cmat('o-halo', () => {
  const t = canvasTexture('o-halo', (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.18, 'rgba(255,255,255,0.35)'); g.addColorStop(0.5, 'rgba(255,255,255,0.07)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }, { size: 128, wrap: false, srgb: false });
  const m = new THREE.MeshBasicMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true });
  m.userData.ro = 4; return m;
});
/** Clear glazing panel (bus shelter, jet bridge). */
export const glassPanelMat = () => cmat('o-glasspanel', () => { const m = new THREE.MeshPhongMaterial({ color: 0xb8c8d0, transparent: true, opacity: 0.22, shininess: 90, specular: 0x777777, side: THREE.DoubleSide, depthWrite: false, vertexColors: true }); m.userData.ro = 3; return m; });
const stripeMat = () => cmat('o-stripes', () => new THREE.MeshLambertMaterial({ vertexColors: true, map: canvasTexture('o-stripes', (c, w, h) => {
  c.fillStyle = '#f2f0ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8642a';
  for (let i = -2; i < 4; i++) { c.beginPath(); c.moveTo(i * w / 2, h); c.lineTo(i * w / 2 + w / 4, h); c.lineTo(i * w / 2 + w / 4 + h, 0); c.lineTo(i * w / 2 + h, 0); c.fill(); }
  c.fillStyle = 'rgba(0,0,0,0.06)'; for (let i = 0; i < 300; i++) c.fillRect((i * 37) % w, (i * 53) % h, 2, 2);
}, { w: 256, h: 64, wrap: true }) }));
/** Small helper: halo quad cross at a lamp. */
function halo(b, x, y, z, s, c) { const col = lin(c); b.quad(haloMat(), s, s, x, y - s / 2, z, { uv: false, c: col }); b.quad(haloMat(), s, s, x, y - s / 2, z, { uv: false, c: col, ry: PI / 2 }); }
function pool(b, x, z, r, c, k = 0.6) { b.flat(lightPoolMat(), r * 2, r * 2, x, 0.04, z, { uv: false, c: mulc(c, k) }); }
const wood = (r, k = 0.1) => vary([0.42, 0.33, 0.24], r, k);
const weathered = (r) => vary([0.38, 0.35, 0.31], r, 0.12);
const STEEL = [0.55, 0.57, 0.6];

// ------------------------------------------------------------ fences
export const FENCE_TYPES = ['picket', 'privacy', 'chain-link', 'ranch-rail', 'barbed-wire', 'construction-orange'];
const FT = {
  picket: { h: 1.0, sp: 2.4 }, privacy: { h: 1.8, sp: 2.4 }, 'chain-link': { h: 1.5, sp: 3.0 }, 'ranch-rail': { h: 1.4, sp: 2.5 }, 'barbed-wire': { h: 1.25, sp: 3.6 }, 'construction-orange': { h: 1.2, sp: 2.4 },
};
function fencePost(b, type, u, H, r, end, color) {
  if (type === 'picket') { b.box(paint(), 0.1, H + 0.1, 0.1, u, 0, 0, { c: color }); b.box(paint(), 0.14, 0.04, 0.14, u, H + 0.1, 0, { c: color }); }
  else if (type === 'privacy') { b.box(surf('planks'), 0.11, H + 0.05, 0.11, u, 0, -0.05, { c: vary(color, r, 0.04) }); b.box(paint(), 0.15, 0.04, 0.15, u, H + 0.05, -0.05, { c: color }); }
  else if (type === 'chain-link') { b.cyl(gloss(), end ? 0.045 : 0.035, end ? 0.045 : 0.035, H + 0.05, u, 0, 0, { seg: 6, c: STEEL }); b.sphere(gloss(), end ? 0.05 : 0.04, u, H + 0.05, 0, { ws: 6, hs: 3, s: [1, 0.6, 1], c: STEEL }); }
  else if (type === 'ranch-rail') b.box(paint(), 0.14, H + 0.08, 0.14, u, 0, -0.03, { c: weathered(r), ao: [0.7, 1] });
  else if (type === 'barbed-wire') { if (end) b.cyl(paint(), 0.07, 0.08, H + 0.15, u, 0, 0, { seg: 6, c: weathered(r) }); else b.box(gloss(), 0.035, H, 0.05, u, 0, 0, { c: [0.16, 0.26, 0.18] }); }
  else b.box(gloss(), 0.035, H + 0.1, 0.05, u, 0, 0, { c: [0.16, 0.26, 0.18] });
}
function fenceRun(b, type, u0, u1, H, r, color) {
  const L = u1 - u0, cx = (u0 + u1) / 2;
  if (L < 0.05) return;
  if (type === 'picket') {
    for (const y of [0.22, H - 0.25]) b.box(paint(), L, 0.09, 0.04, cx, y, -0.06, { c: mulc(color, 0.95) });
    const n = Math.max(1, Math.floor(L / 0.15)), pw = 0.085, step = L / n;
    for (let i = 0; i < n; i++) {
      const u = u0 + step * (i + 0.5), ph = H - 0.08 + (r() - 0.5) * 0.02, c = vary(color, r, 0.04);
      b.box(paint(), pw, ph, 0.02, u, 0.04, -0.02, { c, ao: [0.75, 1] });
      b.poly(paint(), [[u - pw / 2, ph + 0.04, -0.01], [u + pw / 2, ph + 0.04, -0.01], [u, ph + 0.12, -0.01]], { c, double: true });
    }
  } else if (type === 'privacy') {
    b.box(surf('planks'), L, H - 0.05, 0.02, cx, 0.05, 0.0, { c: vary(color, r, 0.05), ao: [0.8, 1], uo: [r() * 3, 0] });
    b.box(paint(), L, 0.06, 0.1, cx, H, -0.03, { c: mulc(color, 0.9) });
    for (const y of [0.3, H - 0.4]) b.box(paint(), L, 0.09, 0.04, cx, y, -0.05, { c: mulc(color, 0.8) });
  } else if (type === 'chain-link') {
    b.quad(chainMat(), L, H - 0.05, cx, 0.03, 0, { c: [0.78, 0.8, 0.82] });
    b.tube(gloss(), [[u0, H, 0], [u1, H, 0]], 0.021, { seg: 5, c: STEEL });
    b.tube(gloss(), [[u0, 0.08, 0], [u1, 0.08, 0]], 0.006, { seg: 3, c: STEEL });
  } else if (type === 'ranch-rail') {
    for (const y of [0.35, 0.72, 1.1]) b.box(paint(), L + 0.06, 0.15, 0.045, cx, y, 0.06, { c: weathered(r), ao: [0.85, 1] });
  } else if (type === 'barbed-wire') {
    for (const y of [0.32, 0.62, 0.92, 1.18]) { const sag = Math.min(0.06, L * 0.008); b.tube(gloss(), [[u0, y, 0.03], [cx, y - sag, 0.03], [u1, y, 0.03]], 0.004, { seg: 3, c: [0.42, 0.4, 0.38] }); }
  } else {
    b.quad(meshFenceMat(), L, H, cx, 0.02, 0, { c: [1.0, 0.42, 0.12] });
  }
}
function gateLeaf(type, W, H, color, seed) {
  const b = new Builder('gate'), r = rng(seed);
  if (type === 'picket') { for (const y of [0.22, H - 0.25]) b.box(paint(), W, 0.09, 0.04, W / 2, y, -0.06, { c: color }); b.poly(paint(), [[0.05, 0.25, -0.045], [0.12, 0.25, -0.045], [W - 0.05, H - 0.22, -0.045], [W - 0.12, H - 0.22, -0.045]], { c: color, double: true }); const n = Math.max(2, Math.floor(W / 0.15)); for (let i = 0; i < n; i++) { const u = W * (i + 0.5) / n; b.box(paint(), 0.085, H - 0.12, 0.02, u, 0.06, -0.02, { c: vary(color, r, 0.03) }); b.poly(paint(), [[u - 0.0425, H - 0.06, -0.01], [u + 0.0425, H - 0.06, -0.01], [u, H + 0.02, -0.01]], { c: color, double: true }); } }
  else if (type === 'privacy') { b.box(surf('planks'), W - 0.04, H - 0.1, 0.03, W / 2, 0.08, 0, { c: vary(color, r, 0.04) }); for (const y of [0.3, H - 0.4]) b.box(paint(), W - 0.06, 0.09, 0.04, W / 2, y, -0.04, { c: mulc(color, 0.8) }); b.box(gloss(), 0.03, 0.12, 0.05, W - 0.12, 1.0, 0.04, { c: 0x222222 }); }
  else if (type === 'chain-link' || type === 'construction-orange') { const orange = type === 'construction-orange'; b.quad(orange ? meshFenceMat() : chainMat(), W - 0.06, H - 0.12, W / 2, 0.08, 0, { c: orange ? [1, 0.42, 0.12] : [0.78, 0.8, 0.82] }); for (const p of [[[0.02, 0.05, 0], [0.02, H - 0.02, 0]], [[W - 0.03, 0.05, 0], [W - 0.03, H - 0.02, 0]], [[0.02, 0.05, 0], [W - 0.03, 0.05, 0]], [[0.02, H - 0.02, 0], [W - 0.03, H - 0.02, 0]]]) b.tube(gloss(), p, 0.02, { seg: 5, c: STEEL }); }
  else { // tube-steel ranch gate
    for (let i = 0; i < 5; i++) { const y = 0.25 + i * (H - 0.4) / 4; b.tube(gloss(), [[0, y, 0], [W - 0.02, y, 0]], 0.022, { seg: 5, c: [0.62, 0.64, 0.66] }); }
    b.tube(gloss(), [[0.02, 0.18, 0], [0.02, H - 0.1, 0]], 0.028, { seg: 5, c: [0.62, 0.64, 0.66] }); b.tube(gloss(), [[W - 0.03, 0.18, 0], [W - 0.03, H - 0.1, 0]], 0.025, { seg: 5, c: [0.62, 0.64, 0.66] });
    b.tube(gloss(), [[0.05, 0.3, 0], [W * 0.5, H - 0.18, 0]], 0.016, { seg: 4, c: [0.62, 0.64, 0.66] });
  }
  return b.build('gate-leaf');
}
/**
 * Fence along a polyline. opts: { type, points: [[x,z],...], closed = false, height, seed, color,
 *   gates: [{ seg = 0, at = 0.5 (0..1 along that segment), width = 1.0 (picket) | 3.6 (ranch-rail) ..., open = 0 (radians) }] }
 * Returns a Group; userData.gates = [{ pivot (Object3D, dynamic), width, hinge: [x,z], setOpen(angle) }].
 * Gate leaves stay separate dynamic objects (mergeByMaterial leaves them alone); rotate pivot.rotation.y to swing.
 */
export function fence(opts = {}) {
  const { type = 'picket', seed = 1, closed = false } = opts, T = FT[type] || FT.picket, H = opts.height || T.h, r = rng(seed * 17 + 5), b = new Builder('fence-' + type), gates = [];
  const pts = (opts.points || [[-5, 0], [5, 0]]).slice(); if (closed) pts.push(pts[0]);
  const color = lin(opts.color ?? ({ picket: 0xf0eee8, privacy: 0xb79a7c, 'chain-link': 0xc0c4c8 }[type] || 0x8a7a66));
  const g = new THREE.Group(); g.name = 'fence-' + type;
  for (let s = 0; s < pts.length - 1; s++) {
    const [x0, z0] = pts[s], [x1, z1] = pts[s + 1], L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
    if (L < 0.01) continue;
    b.push(x0, 0, z0, ry);
    const gs = (opts.gates || []).filter(q => (q.seg || 0) === s).map(q => { const w = Math.min(L - 0.3, q.width || (type === 'ranch-rail' || type === 'barbed-wire' ? 3.6 : type === 'privacy' ? 1.1 : 1.0)); const c = clamp((q.at ?? 0.5) * L, w / 2 + 0.1, L - w / 2 - 0.1); return { a: c - w / 2, b: c + w / 2, w, open: q.open || 0 }; }).sort((a, c) => a.a - c.a);
    let u = 0;
    const runs = [];
    for (const q of gs) { runs.push([u, q.a]); u = q.b; }
    runs.push([u, L]);
    for (const [a, c] of runs) {
      const n = Math.max(1, Math.round((c - a) / T.sp));
      for (let i = 0; i <= n; i++) { const pu = a + (c - a) * i / n; if (s > 0 && i === 0 && a === 0) continue; fencePost(b, type, pu, H, r, i === 0 || i === n, color); }
      for (let i = 0; i < n; i++) fenceRun(b, type, a + (c - a) * i / n + 0.05, a + (c - a) * (i + 1) / n - 0.05, H, r, color);
    }
    b.pop();
    for (const q of gs) {
      const leaf = gateLeaf(type, q.w - 0.04, type === 'barbed-wire' ? 1.3 : H, color, seed + gates.length), pivot = new THREE.Group();
      const hx = x0 + Math.cos(ry) * (q.a + 0.02), hz = z0 - Math.sin(ry) * (q.a + 0.02);
      pivot.position.set(hx, 0.02, hz); pivot.rotation.y = ry + q.open; pivot.userData.dynamic = true; pivot.userData.baseYaw = ry; pivot.add(leaf); pivot.name = 'gate';
      g.add(pivot);
      gates.push({ pivot, width: q.w, hinge: [hx, hz], setOpen(a) { pivot.rotation.y = ry + a; } });
    }
  }
  for (const c of b.build().children) g.add(c);
  g.userData.gates = gates; g.userData.height = H;
  return g;
}

// ------------------------------------------------------------ street kit
/** Cobra-head streetlight; arm points +X. opts: { lit = false, height = 8, arm = 2.2, ry } */
export function streetlightInto(b, x, z, o = {}) {
  const { lit = false, height: h = 8, arm = 2.2 } = o, warm = [1.0, 0.78, 0.5];
  b.push(x, 0, z, o.ry || 0);
  b.box(groundMat('concrete'), 0.5, 0.3, 0.5, 0, -0.05, 0, { c: [0.8, 0.8, 0.79] });
  b.cyl(gloss(), 0.07, 0.12, h, 0, 0.25, 0, { seg: 8, c: [0.6, 0.62, 0.62] });
  b.tube(gloss(), [[0, h - 0.4, 0], [0.4, h + 0.05, 0], [1.0, h + 0.18, 0], [arm, h + 0.22, 0]], [0.06, 0.055, 0.05, 0.045], { seg: 6, c: [0.6, 0.62, 0.62] });
  b.box(gloss(), 0.72, 0.16, 0.34, arm + 0.25, h + 0.1, 0, { c: [0.56, 0.58, 0.6] });
  b.flat(lit ? glow() : gloss(), 0.5, 0.24, arm + 0.28, h + 0.095, 0, { c: lit ? [2.2, 1.8, 1.25] : [0.75, 0.74, 0.7], r: [PI, 0, 0], uv: false });
  if (lit) { halo(b, arm + 0.28, h + 0.6, 0, 1.6, mulc(warm, 0.55)); pool(b, arm + 0.3, 0, 7, warm, 0.45); }
  b.pop();
}
export const streetlight = mk('streetlight', streetlightInto);
/** Wooden utility pole with crossarm and insulators (top at `height`). */
function poleInto(b, x, z, h = 10.5, ry = 0, transformer = false) {
  b.push(x, 0, z, ry);
  b.cyl(surf('planks'), 0.12, 0.16, h, 0, 0, 0, { seg: 7, c: [0.62, 0.5, 0.38] });
  b.box(surf('planks'), 2.4, 0.12, 0.12, 0, h - 0.7, 0, { c: [0.6, 0.5, 0.4] });
  for (const u of [-1.05, 0, 1.05]) { const y = u === 0 ? h - 0.05 : h - 0.58; b.cyl(gloss(), 0.04, 0.05, 0.16, u, y, 0, { seg: 6, c: [0.5, 0.56, 0.5] }); }
  if (transformer) { b.cyl(gloss(), 0.28, 0.28, 0.9, 0.36, h - 2.6, 0, { seg: 10, c: [0.56, 0.6, 0.6] }); b.box(paint(), 0.12, 0.5, 0.12, 0.16, h - 2.4, 0, { c: 0x333333 }); }
  b.pop();
}
const catenary = (a, c, sag, n = 8) => { const out = []; for (let i = 0; i <= n; i++) { const t = i / n; out.push([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (c[2] - a[2]) * t]); } return out; };
/** Power line: poles at points [[x,z],...] with 3 sagging wires between them. opts: { height = 10.5, sag = 0.9, transformerAt = -1 } */
export function powerLineInto(b, x0, z0, o = {}) {
  const pts = o.points || [[-30, 0], [0, 0], [30, 0]], h = o.height || 10.5, sag = o.sag ?? 0.9, wc = [0.08, 0.08, 0.09];
  const yaw = i => { const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)]; return Math.atan2(-(c[1] - a[1]), c[0] - a[0]); };
  pts.forEach((p, i) => poleInto(b, x0 + p[0], z0 + p[1], h, yaw(i) + PI / 2, i === o.transformerAt));
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], c = pts[i + 1], ya = yaw(i) + PI / 2, yc = yaw(i + 1) + PI / 2;
    for (const [u, dy] of [[-1.05, -0.5], [0, 0.03], [1.05, -0.5]]) {
      const pa = [x0 + a[0] + Math.cos(ya) * u, h + dy + 0.1, z0 + a[1] - Math.sin(ya) * u], pc = [x0 + c[0] + Math.cos(yc) * u, h + dy + 0.1, z0 + c[1] - Math.sin(yc) * u];
      b.tube(paint(), catenary(pa, pc, sag), 0.012, { seg: 3, c: wc });
    }
  }
}
export const powerLine = mk('power-line', powerLineInto);
export const powerPole = mk('power-pole', (b, x, z, o) => poleInto(b, x, z, o.height || 10.5, o.ry || 0, o.transformer));
function postSign(b, mat, w, h, y, o = {}) {
  face(b, mat, w, h, 0, y, 0.03, { c: o.c });
  b.box(gloss(), w + 0.01, h + 0.01, 0.02, 0, y - 0.005, 0.01, { c: [0.62, 0.63, 0.64] });
}
/** Stop sign on a post, facing +Z. */
export function stopSignInto(b, x, z, o = {}) {
  b.push(x, 0, z, o.ry || 0);
  b.box(gloss(), 0.06, 2.6, 0.06, 0, 0, -0.03, { c: [0.6, 0.62, 0.62] });
  face(b, signMat('stop', { w: 256, h: 256, bg: '#b3201c', fg: '#ffffff', border: '#ffffff', text: 'STOP', shape: 'octagon' }), 0.76, 0.76, 0, 1.95, 0.02);
  const oct = []; for (let i = 7; i >= 0; i--) { const t = PI / 8 + i * PI / 4; oct.push([Math.cos(t) * 0.385, 2.33 + Math.sin(t) * 0.385, 0.012]); }
  b.poly(gloss(), oct, { c: [0.62, 0.62, 0.62] });
  b.pop();
}
export const stopSign = mk('stop-sign', stopSignInto);
/** Street-name blades crossing on a post. opts: { names: ['MAPLE ST', 'OAK AVE'], ry } */
export function streetNameSignInto(b, x, z, o = {}) {
  const names = o.names || ['MAPLE ST', 'ELM AVE'];
  b.push(x, 0, z, o.ry || 0);
  b.box(gloss(), 0.06, 3.1, 0.06, 0, 0, 0, { c: [0.6, 0.62, 0.62] });
  names.slice(0, 2).forEach((n, i) => {
    b.push(0, 2.75 + i * 0.22, 0, i * PI / 2);
    const m = signMat('street-' + n, { w: 512, h: 64, bg: '#1f6a3c', fg: '#ffffff', border: '#ffffff', text: n });
    face(b, m, 1.05, 0.15, 0, 0, 0.012); face(b, m, 1.05, 0.15, 0, 0, -0.012, { ry: PI });
    b.pop();
  });
  b.pop();
}
export const streetNameSign = mk('street-name-sign', streetNameSignInto);
/** Generic post sign. opts: { lines: ['SPEED', 'LIMIT', '25'], bg = '#ffffff', fg = '#111111', w = 0.6, h = 0.75, y = 1.6, key } */
export function signInto(b, x, z, o = {}) {
  const lines = o.lines || ['SPEED', 'LIMIT', '25'], w = o.w || 0.6, h = o.h || 0.75, y = o.y ?? 1.6, key = o.key || lines.join('|') + (o.bg || '') + (o.fg || '');
  b.push(x, 0, z, o.ry || 0);
  if (!o.noPost) b.box(gloss(), 0.06, y + h, 0.06, 0, 0, -0.035, { c: [0.6, 0.62, 0.62] });
  postSign(b, signMat('gen-' + key, { w: 256, h: h / w > 1.5 ? 512 : h / w < 0.7 ? 128 : 256, bg: o.bg || '#f6f6f2', fg: o.fg || '#111111', border: o.border ?? (o.fg || '#111111'), lines }), w, h, y);
  b.pop();
}
export const sign = mk('sign', signInto);
export function hydrantInto(b, x, z, o = {}) {
  const c = lin(o.color ?? 0xb8261e), cap = lin(o.cap ?? 0xe8e4da);
  b.push(x, 0, z, o.ry || 0);
  b.cyl(gloss(), 0.13, 0.15, 0.08, 0, 0, 0, { seg: 10, c });
  b.cyl(gloss(), 0.11, 0.11, 0.55, 0, 0.08, 0, { seg: 10, c });
  b.cyl(gloss(), 0.13, 0.13, 0.05, 0, 0.6, 0, { seg: 10, c });
  b.sphere(gloss(), 0.12, 0, 0.65, 0, { ws: 10, hs: 4, s: [1, 0.7, 1], c: cap });
  b.cyl(gloss(), 0.025, 0.035, 0.05, 0, 0.72, 0, { seg: 5, c: cap });
  for (const [ax, az, rr] of [[0.13, 0, 0.045], [-0.13, 0, 0.045], [0, 0.13, 0.06]]) b.cyl(gloss(), rr, rr, 0.09, ax, 0.42, az, { seg: 8, c: ax ? c : cap, r: az ? [PI / 2, 0, 0] : [0, 0, PI / 2] });
  b.shadow(0.25, 0.25, 0, 0, 0.5);
  b.pop();
}
export const hydrant = mk('hydrant', hydrantInto);
/** Curbside mailbox on a post (door faces +Z, the street). opts: { color, ry } */
export function mailboxInto(b, x, z, o = {}) {
  b.push(x, 0, z, o.ry || 0);
  b.box(paint(), 0.09, 1.0, 0.09, 0, 0, -0.1, { c: 0x5a4a3c }); b.box(paint(), 0.3, 0.04, 0.5, 0, 1.0, 0, { c: 0x5a4a3c });
  const c = lin(o.color ?? 0x2c2c2e);
  b.box(gloss(), 0.2, 0.13, 0.48, 0, 1.04, 0, { c });
  b.geo(gloss(), new THREE.CylinderGeometry(0.1, 0.1, 0.48, 10, 1, false, 0, PI).rotateZ(PI / 2).rotateY(PI / 2), 0, 1.17, 0, { c, uv: false });
  b.box(gloss(), 0.02, 0.12, 0.04, 0.11, 1.15, -0.1, { c: 0xb03020 });
  b.pop();
}
export const mailbox = mk('mailbox', mailboxInto);
/** Rolling trash cart (lid hinge at back, handle toward -Z). opts: { color } */
export function trashCanInto(b, x, z, o = {}) {
  const c = lin(o.color ?? [0x2f5a3a, 0x2c3e5c, 0x2a2a2c, 0x6b6e70][((x * 7 + z * 3) & 3 + 4) % 4]);
  b.push(x, 0, z, o.ry || 0);
  b.box(gloss(), 0.6, 0.95, 0.7, 0, 0.06, 0, { c, ao: [0.75, 1] }); b.box(gloss(), 0.64, 0.06, 0.76, 0, 1.01, 0.02, { c: mulc(c, 0.9) });
  b.tube(gloss(), [[-0.25, 0.98, -0.38], [0.25, 0.98, -0.38]], 0.02, { seg: 4, c: mulc(c, 0.7) });
  for (const s of [-1, 1]) b.cyl(gloss(), 0.1, 0.1, 0.06, s * 0.32, 0.1, -0.3, { seg: 8, c: 0x1c1c1c, r: [0, 0, PI / 2] });
  b.shadow(0.4, 0.45, 0, 0, 0.5);
  b.pop();
}
export const trashCan = mk('trash-can', trashCanInto);
/** Park bench, seat facing +Z. opts: { length = 1.8 } */
export function benchInto(b, x, z, o = {}) {
  const L = o.length || 1.8, r = rng(Math.abs(x * 31 + z * 17) | 0), wc = [0.5, 0.36, 0.24], iron = [0.12, 0.12, 0.13];
  b.push(x, 0, z, o.ry || 0);
  for (const s of [-1, 1]) { const u = s * (L / 2 - 0.15); b.box(gloss(), 0.05, 0.43, 0.06, u, 0, 0.18, { c: iron }); b.box(gloss(), 0.05, 0.85, 0.06, u, 0, -0.2, { c: iron, r: [-0.12, 0, 0] }); b.box(gloss(), 0.05, 0.05, 0.5, u, 0.4, 0, { c: iron }); b.box(gloss(), 0.06, 0.05, 0.46, u, 0.62, 0.0, { c: iron }); }
  for (let i = 0; i < 4; i++) b.box(surf('deck'), L, 0.035, 0.09, 0, 0.43, 0.2 - i * 0.105, { c: vary(wc, r, 0.06) });
  for (let i = 0; i < 3; i++) b.box(surf('deck'), L, 0.09, 0.03, 0, 0.55 + i * 0.13, -0.25 - i * 0.016, { c: vary(wc, r, 0.06), r: [-0.12, 0, 0] });
  b.shadow(L * 0.55, 0.35, 0, 0, 0.45);
  b.pop();
}
export const bench = mk('bench', benchInto);
/** Bus shelter with glass panels, bench, and a stop sign; open side faces +Z. opts: { route = '14', name = 'MAIN ST' } */
export function busStopInto(b, x, z, o = {}) {
  const w = 3.6, d = 1.5, h = 2.5, al = [0.5, 0.52, 0.55];
  b.push(x, 0, z, o.ry || 0);
  b.box(groundMat('concrete'), w + 1, 0.06, d + 1.2, 0, 0, 0.1, { c: [0.86, 0.86, 0.85] });
  for (const [u, v] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) b.box(gloss(), 0.07, h, 0.07, u, 0.06, v, { c: al });
  b.box(gloss(), w + 0.3, 0.1, d + 0.3, 0, h + 0.06, 0, { c: al }); b.box(paint(), w + 0.2, 0.04, d + 0.2, 0, h + 0.16, 0, { c: [0.3, 0.32, 0.34] });
  b.quad(glassPanelMat(), w - 0.07, h - 0.4, 0, 0.3, -d / 2, { uv: false });
  for (const s of [-1, 1]) b.quad(glassPanelMat(), d - 0.4, h - 0.4, s * w / 2, 0.3, -0.2, { uv: false, ry: PI / 2 });
  face(b, signMat('busmap-' + (o.name || 'MAIN ST'), { w: 256, h: 512, bg: '#e8ecef', fg: '#20384f', border: '#20384f', lines: ['ROUTE ' + (o.route || '14'), '', o.name || 'MAIN ST', 'NORTH', 'SOUTH', '', 'EVERY 20 MIN'] }), 0.7, 1.3, -w / 2 + 0.05, 0.7, -0.2, { ry: PI / 2 });
  benchInto(b, 0.3, -0.25, { length: 2.0 });
  b.pop();
  b.push(x + w / 2 + 0.9, 0, z + d / 2 + 0.3, o.ry || 0);
  b.box(gloss(), 0.06, 2.9, 0.06, 0, 0.06, 0, { c: [0.6, 0.62, 0.62] });
  postSign(b, signMat('busstop-' + (o.route || '14'), { w: 256, h: 256, bg: '#1d4e89', fg: '#ffffff', border: '#ffffff', lines: ['BUS', 'STOP', o.route || '14'] }), 0.45, 0.45, 2.4);
  b.pop();
}
export const busStop = mk('bus-stop', busStopInto);
export function coneInto(b, x, z, o = {}) {
  const s = o.size || 0.7, or = [1.0, 0.33, 0.07];
  b.push(x, 0, z, o.ry || 0, s / 0.7);
  b.box(gloss(), 0.36, 0.03, 0.36, 0, 0, 0, { c: [0.08, 0.08, 0.08] });
  b.cyl(gloss(), 0.12, 0.155, 0.22, 0, 0.03, 0, { seg: 10, c: or }); b.cyl(gloss(), 0.085, 0.12, 0.2, 0, 0.25, 0, { seg: 10, c: [0.95, 0.95, 0.92] }); b.cyl(gloss(), 0.03, 0.085, 0.22, 0, 0.45, 0, { seg: 10, c: or });
  b.shadow(0.22, 0.22, 0, 0, 0.45);
  b.pop();
}
export const cone = mk('cone', coneInto);
/** Type III barricade (striped boards on A-frame legs) facing +Z. opts: { width = 2.4, boards = 3 } */
export function barricadeInto(b, x, z, o = {}) {
  const W = o.width || 2.4, n = o.boards || 3;
  b.push(x, 0, z, o.ry || 0);
  for (const s of [-1, 1]) { b.box(paint(), 0.08, 1.55, 0.06, s * (W / 2 - 0.25), 0, 0, { c: [0.92, 0.92, 0.9] }); b.box(paint(), 0.08, 0.06, 0.8, s * (W / 2 - 0.25), 0, 0, { c: [0.3, 0.3, 0.3] }); }
  for (let i = 0; i < n; i++) b.quad(stripeMat(), W, 0.2, 0, 0.55 + i * 0.36, 0.04, { uv: false, rect: [0, 0, W / 0.8, 1] });
  for (let i = 0; i < n; i++) b.box(paint(), W, 0.2, 0.025, 0, 0.55 + i * 0.36, 0.015, { c: [0.85, 0.85, 0.83] });
  b.pop();
}
export const barricade = mk('barricade', barricadeInto);

// ------------------------------------------------------------ playground
const PG = [[0.85, 0.24, 0.16], [0.16, 0.38, 0.7], [0.95, 0.72, 0.12], [0.2, 0.55, 0.3]];
/** Swing set: A-frames and a top bar along X. opts: { seats = 3 } */
export function swingsInto(b, x, z, o = {}) {
  const n = o.seats || 3, L = n * 1.1 + 0.6, H = 2.45, st = [0.25, 0.4, 0.62];
  b.push(x, 0, z, o.ry || 0);
  b.tube(gloss(), [[-L / 2, H, 0], [L / 2, H, 0]], 0.05, { seg: 8, c: st });
  for (const s of [-1, 1]) for (const v of [-1, 1]) b.tube(gloss(), [[s * L / 2, H, 0], [s * (L / 2 + 0.12), 0, v * 0.95]], 0.04, { seg: 6, c: st });
  for (let i = 0; i < n; i++) {
    const u = -L / 2 + 0.6 + i * 1.1 + 0.25;
    for (const s of [-0.22, 0.22]) b.tube(gloss(), [[u + s, H - 0.03, 0], [u + s, 0.52, 0]], 0.012, { seg: 4, c: [0.55, 0.55, 0.58] });
    b.tube(paint(), [[u - 0.24, 0.56, 0], [u - 0.12, 0.47, 0], [u + 0.12, 0.47, 0], [u + 0.24, 0.56, 0]], 0.012, { seg: 3, c: [0.1, 0.1, 0.11] });
    b.poly(paint(), [[u - 0.24, 0.55, 0.09], [u - 0.12, 0.46, 0.09], [u - 0.12, 0.46, -0.09], [u - 0.24, 0.55, -0.09]], { c: [0.12, 0.12, 0.13], double: true }); b.poly(paint(), [[u - 0.12, 0.46, 0.09], [u + 0.12, 0.46, 0.09], [u + 0.12, 0.46, -0.09], [u - 0.12, 0.46, -0.09]], { c: [0.12, 0.12, 0.13], double: true }); b.poly(paint(), [[u + 0.12, 0.46, 0.09], [u + 0.24, 0.55, 0.09], [u + 0.24, 0.55, -0.09], [u + 0.12, 0.46, -0.09]], { c: [0.12, 0.12, 0.13], double: true });
  }
  b.flat(groundDecalMat('dirt', 1), L + 1.2, 3.2, 0, 0.012, 0, { c: [0.85, 0.6, 0.45], uv: 1 });
  b.pop();
}
export const swings = mk('swings', swingsInto);
/** Slide with ladder and platform, chute runs toward +X. opts: { height = 1.5, color } */
export function slideInto(b, x, z, o = {}) {
  const h = o.height || 1.5, c = lin(o.color ?? PG[0]), st = [0.62, 0.64, 0.66], L = h * 2.2;
  b.push(x, 0, z, o.ry || 0);
  for (const s of [-1, 1]) { b.tube(gloss(), [[-0.55, 0, s * 0.3], [-0.05, h, s * 0.3]], 0.03, { seg: 5, c: st }); b.tube(gloss(), [[0, 0, s * 0.3], [0, h + 0.85, s * 0.3]], 0.035, { seg: 5, c: st }); b.tube(gloss(), [[0, h + 0.85, s * 0.3], [0.35, h + 0.6, s * 0.3]], 0.025, { seg: 5, c: st }); }
  for (let i = 1; i < 6; i++) { const t = i / 6; b.tube(gloss(), [[-0.55 + 0.5 * t, h * t, -0.3], [-0.55 + 0.5 * t, h * t, 0.3]], 0.018, { seg: 4, c: st }); }
  b.box(paint(), 0.7, 0.05, 0.68, -0.05, h, 0, { c: lin(PG[1]) });
  const P = [[0.25, h + 0.02], [0.6, h - 0.05], [L * 0.85, 0.42], [L, 0.32]];
  for (let i = 0; i < P.length - 1; i++) {
    const [a, ya] = P[i], [c2, yc] = P[i + 1];
    b.poly(gloss(), [[a, ya, 0.28], [c2, yc, 0.28], [c2, yc, -0.28], [a, ya, -0.28]], { c });
    b.poly(gloss(), [[a, ya - 0.04, -0.28], [c2, yc - 0.04, -0.28], [c2, yc - 0.04, 0.28], [a, ya - 0.04, 0.28]], { c: mulc(c, 0.7) });
    for (const s of [-1, 1]) b.poly(gloss(), s > 0 ? [[a, ya - 0.04, 0.3], [c2, yc - 0.04, 0.3], [c2, yc + 0.16, 0.3], [a, ya + 0.16, 0.3]] : [[c2, yc - 0.04, -0.3], [a, ya - 0.04, -0.3], [a, ya + 0.16, -0.3], [c2, yc + 0.16, -0.3]], { c, double: true });
  }
  b.tube(gloss(), [[L * 0.95, 0, 0], [L * 0.95, 0.3, 0]], 0.035, { seg: 5, c: st });
  b.shadow(L * 0.6, 0.6, L * 0.4, 0, 0.4);
  b.pop();
}
export const slide = mk('slide', slideInto);
/** Climbing frame (jungle gym) of steel pipes. opts: { nx = 3, nz = 2, cell = 0.9, levels = 2 } */
export function climbingFrameInto(b, x, z, o = {}) {
  const nx = o.nx || 3, nz = o.nz || 2, s = o.cell || 0.9, lv = o.levels || 2, c = lin(o.color ?? PG[2]);
  b.push(x - nx * s / 2, 0, z - nz * s / 2, o.ry || 0);
  for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) b.tube(gloss(), [[i * s, 0, k * s], [i * s, lv * s, k * s]], 0.03, { seg: 5, c });
  for (let l = 1; l <= lv; l++) { for (let k = 0; k <= nz; k++) b.tube(gloss(), [[0, l * s, k * s], [nx * s, l * s, k * s]], 0.024, { seg: 5, c: l === lv ? c : mulc(c, 0.95) }); for (let i = 0; i <= nx; i++) b.tube(gloss(), [[i * s, l * s, 0], [i * s, l * s, nz * s]], 0.024, { seg: 5, c }); }
  b.shadow(nx * s * 0.6, nz * s * 0.6, nx * s / 2, nz * s / 2, 0.3);
  b.pop();
}
export const climbingFrame = mk('climbing-frame', climbingFrameInto);
const courtPaintMat = () => cmat('o-courtpaint', () => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, map: canvasTexture('o-courtpaint', (c, w, h) => {
  c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(240,238,230,0.95)'; c.lineWidth = 7;
  // left half: four-square
  const s = h * 0.9, x0 = w * 0.03, y0 = h * 0.05; c.strokeRect(x0, y0, s, s); c.beginPath(); c.moveTo(x0 + s / 2, y0); c.lineTo(x0 + s / 2, y0 + s); c.moveTo(x0, y0 + s / 2); c.lineTo(x0 + s, y0 + s / 2); c.stroke();
  c.fillStyle = 'rgba(240,238,230,0.95)'; c.font = 'bold 60px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  [['1', 0.25, 0.25], ['2', 0.75, 0.25], ['3', 0.75, 0.75], ['4', 0.25, 0.75]].forEach(([t, u, v]) => c.fillText(t, x0 + s * u, y0 + s * v));
  // right half: hopscotch
  const bx = w * 0.56, q = h * 0.18, cells = [[0, 0], [0, 1], [-0.5, 2], [0.5, 2], [0, 3], [-0.5, 4], [0.5, 4]];
  c.font = 'bold 44px Arial, sans-serif';
  cells.forEach(([u, v], i) => { const cx = bx + (v * q) + q / 2 + 0, cy = h / 2 + u * q * 2; c.strokeRect(cx - q / 2, cy - q / 2 - (u ? 0 : 0), q, q); c.fillText(String(i + 1), cx, cy); });
}, { w: 1024, h: 512, wrap: false }) }); return m; });
/** Four-square court and hopscotch painted on blacktop (8 x 4 m). */
export function courtPaintInto(b, x, z, o = {}) {
  b.push(x, 0, z, o.ry || 0);
  b.flat(groundDecalMat('asphalt', 1), 9, 4.6, 0, 0.012, 0, { uv: 1, c: [1.05, 1.05, 1.05] });
  b.flat(courtPaintMat(), 8, 4, 0, 0.02, 0, { uv: false });
  b.pop();
}
export const courtPaint = mk('court-paint', courtPaintInto);
/** Basketball hoop on a pole; backboard faces +Z. */
export function hoopInto(b, x, z, o = {}) {
  b.push(x, 0, z, o.ry || 0);
  b.cyl(gloss(), 0.07, 0.08, 3.3, 0, 0, -0.9, { seg: 8, c: [0.25, 0.27, 0.3] });
  b.tube(gloss(), [[0, 3.1, -0.9], [0, 3.2, -0.3], [0, 3.15, -0.05]], 0.05, { seg: 6, c: [0.25, 0.27, 0.3] });
  face(b, signMat('backboard', { w: 256, h: 128, bg: '#f4f4f0', fg: '#d0461c', border: '#d0461c', text: ' ' }), 1.8, 1.05, 0, 2.75, 0.0);
  b.box(paint(), 1.8, 1.05, 0.03, 0, 2.75, -0.025, { c: [0.85, 0.85, 0.85] });
  b.box(paint(), 0.59, 0.05, 0.01, 0, 3.05, 0.012, { c: [0.85, 0.3, 0.12] }); b.box(paint(), 0.59, 0.05, 0.01, 0, 3.47, 0.012, { c: [0.85, 0.3, 0.12] }); b.box(paint(), 0.05, 0.45, 0.01, -0.27, 3.05, 0.012, { c: [0.85, 0.3, 0.12] }); b.box(paint(), 0.05, 0.45, 0.01, 0.27, 3.05, 0.012, { c: [0.85, 0.3, 0.12] });
  b.geo(gloss(), new THREE.TorusGeometry(0.23, 0.012, 4, 16).rotateX(PI / 2), 0, 3.05, 0.3, { c: [0.85, 0.32, 0.1], uv: false });
  b.cyl(chainMat(), 0.23, 0.16, 0.38, 0, 2.67, 0.3, { seg: 12, open: true, c: [1.2, 1.2, 1.2] });
  b.shadow(0.5, 0.5, 0, -0.9, 0.4);
  b.pop();
}
export const hoop = mk('hoop', hoopInto);

// ------------------------------------------------------------ ranch
/** Galvanized round-end stock tank with water. opts: { length = 2.4, width = 0.9 } */
export function troughInto(b, x, z, o = {}) {
  const L = o.length || 2.4, W = o.width || 0.9, h = 0.6, gal = [0.62, 0.64, 0.66];
  b.push(x, 0, z, o.ry || 0);
  // rounded-end outline (stadium), walls double-sided, rolled rim, dark water surface
  const out = [], R = W / 2, cx = (L - W) / 2;
  for (let k = 0; k <= 10; k++) { const a = -PI / 2 + k / 10 * PI; out.push([cx + Math.cos(a) * R, Math.sin(a) * R]); }
  for (let k = 0; k <= 10; k++) { const a = PI / 2 + k / 10 * PI; out.push([-cx + Math.cos(a) * R, Math.sin(a) * R]); }
  for (let k = 0; k < out.length; k++) { const [x0, z0] = out[k], [x1, z1] = out[(k + 1) % out.length]; b.poly(gloss(), [[x0, 0, z0], [x1, 0, z1], [x1, h, z1], [x0, h, z0]], { c: mulc(gal, 0.9 + 0.1 * Math.cos(k)), double: true }); }
  b.tube(gloss(), [...out, out[0]].map(([x, z]) => [x, h, z]), 0.025, { seg: 4, c: gal });
  b.poly(gloss(), out.map(([x, z]) => [x, h - 0.1, z]).reverse(), { c: [0.1, 0.14, 0.17] });
  b.shadow(L * 0.6, W * 0.7, 0, 0, 0.5);
  b.flat(groundDecalMat('dirt', 2), L + 1.4, W + 1.6, 0, 0.012, 0.2, { uv: 1, c: [0.75, 0.7, 0.62] });
  b.pop();
}
export const trough = mk('trough', troughInto);
/** Galvanized corrugated water tank. opts: { r = 2, h = 2 } */
export function waterTankInto(b, x, z, o = {}) {
  const r = o.r || 2, h = o.h || 2;
  b.push(x, 0, z, o.ry || 0);
  b.cyl(surf('corrugated'), r, r, h, 0, 0, 0, { seg: 18, c: [0.8, 0.82, 0.84], uvk: 1 });
  b.cyl(gloss(), 0.05, r + 0.05, 0.45, 0, h, 0, { seg: 18, c: [0.66, 0.68, 0.7] });
  b.shadow(r * 1.15, r * 1.15, 0, 0, 0.6);
  b.pop();
}
export const waterTank = mk('water-tank', waterTankInto);
/**
 * Farm windmill on a lattice tower with a slowly turning wheel. opts: { height = 9, speed = 0.35 (rad/s) }
 * Returns from windmill(): Group with userData.update(dt) and userData.rotor (dynamic).
 */
export function windmill(opts = {}) {
  const H = opts.height || 9, b = new Builder('windmill'), st = [0.62, 0.64, 0.66], g = new THREE.Group();
  const leg = (s, t) => [s * (1.3 - 1.1 * t), t * H, t === 1 ? 0 : 0];
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.tube(gloss(), [[sx * 1.3, 0, sz * 1.3], [sx * 0.2, H, sz * 0.2]], 0.04, { seg: 4, c: st });
  for (let i = 1; i < 6; i++) { const t = i / 6, w = 1.3 - 1.1 * t; for (const [a, c] of [[[w, t * H, w], [-w, t * H, w]], [[-w, t * H, w], [-w, t * H, -w]], [[-w, t * H, -w], [w, t * H, -w]], [[w, t * H, -w], [w, t * H, w]]]) b.tube(gloss(), [a, c], 0.02, { seg: 3, c: st }); }
  void leg;
  b.box(surf('deck'), 0.9, 0.05, 0.9, 0, H - 0.4, 0, { c: [0.5, 0.45, 0.38] });
  b.box(gloss(), 0.3, 0.3, 0.6, 0, H, 0, { c: [0.5, 0.52, 0.54] });
  b.poly(gloss(), [[0, H + 0.15, -0.3], [0, H + 0.15, -2.2], [0, H + 0.75, -2.3], [0, H + 0.45, -0.3]], { c: [0.7, 0.72, 0.72], double: true });
  b.tube(gloss(), [[0, 0.3, 0], [0, H, 0]], 0.02, { seg: 3, c: st });
  b.shadow(1.6, 1.6, 0, 0, 0.35);
  for (const c of b.build().children) g.add(c);
  const rb = new Builder('rotor');
  for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2, ca = Math.cos(a), sa = Math.sin(a), ta = a + 0.08; rb.quad4(gloss(), [[ca * 0.45, sa * 0.45, 0], [ca * 1.5, sa * 1.5, 0], [Math.cos(ta) * 1.5, Math.sin(ta) * 1.5, 0.12], [Math.cos(ta) * 0.45, Math.sin(ta) * 0.45, 0.08]], [0, 0, 1, 1], [0, 0, 1], [0.78, 0.8, 0.8]); }
  rb.geo(gloss(), new THREE.TorusGeometry(1.5, 0.02, 3, 24), 0, 0, 0.05, { c: st, uv: false }); rb.geo(gloss(), new THREE.TorusGeometry(0.9, 0.015, 3, 20), 0, 0, 0.05, { c: st, uv: false });
  rb.cyl(gloss(), 0.12, 0.12, 0.3, 0, 0, 0, { seg: 8, c: st, r: [PI / 2, 0, 0] });
  const rotor = rb.build('rotor'); rotor.position.set(0, H + 0.15, 0.45); rotor.userData.dynamic = true; g.add(rotor);
  const sp = opts.speed ?? 0.35;
  g.userData = { rotor, height: H, update(dt) { rotor.rotation.z -= sp * dt; } };
  g.name = 'windmill';
  return g;
}
/** Hay: round bales or a stacked square-bale pile. opts: { kind: 'round'|'square', count = 5, seed } */
export function hayInto(b, x, z, o = {}) {
  const r = rng(o.seed || 3), hay = groundMat('dry-grass'), n = o.count || 5;
  b.push(x, 0, z, o.ry || 0);
  if ((o.kind || 'round') === 'round') {
    for (let i = 0; i < n; i++) { const u = (i % 3) * 1.75 - 1.75, v = Math.floor(i / 3) * 1.8, c = vary([1.08, 1.0, 0.82], r, 0.06); b.cyl(hay, 0.78, 0.78, 1.25, u, 0.78, v - 0.62, { seg: 14, r: [PI / 2, 0, 0], c, uvk: 1.6 }); b.shadow(0.85, 0.75, u, v, 0.55); }
  } else {
    const rows = [[5, 0], [4, 0.5], [3, 1]];
    let k = 0;
    rows.forEach(([cnt, off], lvl) => { for (let i = 0; i < cnt && k < n * 4; i++, k++) for (let j = 0; j < 2; j++) b.box(hay, 1.0, 0.4, 0.48, -2 + off + i * 1.02, lvl * 0.41, j * 0.5 - 0.25, { c: vary([1.05, 0.98, 0.78], r, 0.07), ao: [0.78, 1], uo: [r() * 3, r() * 3] }); });
    b.shadow(3, 0.9, 0, 0, 0.55);
  }
  b.pop();
}
export const hay = mk('hay', hayInto);
/** Cattle loading chute: narrow pipe alley with a ramp rising toward +X. opts: { length = 6 } */
export function loadingChuteInto(b, x, z, o = {}) {
  const L = o.length || 6, W = 0.8, gal = [0.6, 0.62, 0.64];
  b.push(x, 0, z, o.ry || 0);
  b.poly(surf('deck'), [[0, 0.05, W / 2], [L, 1.0, W / 2], [L, 1.0, -W / 2], [0, 0.05, -W / 2]], { c: [0.5, 0.45, 0.38] });
  b.poly(paint(), [[L, 1.0, -W / 2], [L, 0, -W / 2], [L, 0, W / 2], [L, 1.0, W / 2]], { c: [0.35, 0.32, 0.28], double: true });
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 4; i++) { const u = L * i / 4, y0 = 0.05 + 0.95 * i / 4; b.tube(gloss(), [[u, 0, s * (W / 2 + 0.05)], [u, y0 + 1.7, s * (W / 2 + 0.05)]], 0.04, { seg: 5, c: gal }); }
    for (let k = 0; k < 4; k++) { const dy = 0.45 + k * 0.38; b.tube(gloss(), [[0, 0.05 + dy, s * (W / 2 + 0.05)], [L, 1.0 + dy, s * (W / 2 + 0.05)]], 0.025, { seg: 4, c: gal }); }
  }
  b.pop();
}
export const loadingChute = mk('loading-chute', loadingChuteInto);
/**
 * Corral: ranch-rail pen with a tube gate and a loading chute off one side. opts: { size: [w, d] = [18, 14], seed, gateOpen = 0 }
 * userData.gates from fence().
 */
export function corral(opts = {}) {
  const [w, d] = opts.size || [18, 14], g = new THREE.Group();
  const f = fence({ type: 'ranch-rail', closed: true, points: [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]], gates: [{ seg: 0, at: 0.3, width: 3.6, open: opts.gateOpen || 0 }], seed: opts.seed || 4 });
  g.add(f);
  const b = new Builder('corral');
  loadingChuteInto(b, w / 2 + 0.2, -d / 4, {});
  troughInto(b, -w / 2 + 2, -d / 2 + 1.5, {});
  b.flat(groundDecalMat('dirt', 1), w + 1, d + 1, 0, 0.01, 0, { uv: 1, c: [0.95, 0.9, 0.85] });
  for (const c of b.build().children) g.add(c);
  g.userData = { gates: f.userData.gates, size: [w, d] }; g.name = 'corral';
  return g;
}

// ------------------------------------------------------------ market
const PRODUCE = { apples: [[0.62, 0.08, 0.06], [0.75, 0.2, 0.08]], oranges: [[0.95, 0.42, 0.05]], tomatoes: [[0.7, 0.07, 0.04]], lemons: [[0.95, 0.8, 0.2]], squash: [[0.95, 0.55, 0.12], [0.4, 0.45, 0.18]], greens: [[0.18, 0.42, 0.14]], corn: [[0.4, 0.5, 0.22]], peppers: [[0.08, 0.38, 0.1], [0.75, 0.12, 0.05], [0.95, 0.7, 0.1]], potatoes: [[0.55, 0.42, 0.28]], berries: [[0.18, 0.12, 0.35]] };
function crateInto(b, x, y, z, kind, r) {
  const wc = vary([0.62, 0.5, 0.36], r, 0.08);
  b.box(surf('deck'), 0.55, 0.22, 0.4, x, y, z, { c: wc, ao: [0.7, 1] });
  const cols = PRODUCE[kind] || PRODUCE.apples;
  if (kind === 'greens' || kind === 'corn') { for (let i = 0; i < 7; i++) b.card(leafMat(), [x + (r() - 0.5) * 0.4, y + 0.3, z + (r() - 0.5) * 0.28], [0.16, 0, (r() - 0.5) * 0.1], [0, 0.13, 0.04], leafCell(kind === 'corn' ? LEAF.wheat : LEAF.herb), [0, 1, 0], mulc(cols[0], 2.2)); return; }
  const sz = kind === 'squash' || kind === 'potatoes' ? 0.075 : kind === 'berries' ? 0.03 : 0.045;
  const nx = Math.floor(0.5 / (sz * 2.1)), nz = Math.floor(0.34 / (sz * 2.1));
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const c = vary(cols[(r() * cols.length) | 0], r, 0.1), h = 0.19 + sz + Math.sin(i / nx * PI) * Math.sin(k / nz * PI) * sz * 1.5; b.sphere(gloss(), sz, x - 0.25 + (i + 0.5) * 0.5 / nx, y + h, z - 0.17 + (k + 0.5) * 0.34 / nz, { ws: 6, hs: 4, c, s: kind === 'squash' ? [1, 0.8, 1.4] : 1 }); }
}
/** Farmers market stall: pop-up canopy, table, produce crates and a price board; customer side +Z. opts: { produce: ['apples','greens',...], color, seed, signText } */
export function marketStallInto(b, x, z, o = {}) {
  const r = rng(o.seed || 5), produce = o.produce || ['apples', 'tomatoes', 'greens', 'squash', 'peppers', 'corn'], cc = lin(o.color ?? [0xe8e4da, 0x2f5f86, 0x7a2f2a, 0x3f6a48][(o.seed || 0) % 4]), W = 3, D = 3, H = 2.3;
  b.push(x, 0, z, o.ry || 0);
  for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(gloss(), 0.04, H, 0.04, u * W / 2, 0, v * D / 2, { c: [0.85, 0.85, 0.86] });
  const T = [0, H + 0.55, 0], P = [[-W / 2 - 0.05, H, D / 2 + 0.05], [W / 2 + 0.05, H, D / 2 + 0.05], [W / 2 + 0.05, H, -D / 2 - 0.05], [-W / 2 - 0.05, H, -D / 2 - 0.05]];
  for (let i = 0; i < 4; i++) { const a = P[i], c = P[(i + 1) % 4]; b.poly(paint(), [a, c, T], { c: mulc(cc, i % 2 ? 0.92 : 1), double: true }); b.poly(paint(), [[a[0], H - 0.22, a[2]], [c[0], H - 0.22, c[2]], c, a], { c: mulc(cc, 0.9), double: true }); }
  b.box(paint(), 2.4, 0.04, 0.9, 0, 0.74, 0.6, { c: [0.92, 0.92, 0.9] }); b.box(paint(), 2.42, 0.68, 0.02, 0, 0.06, 1.05, { c: mulc(cc, 0.85) });
  for (const s of [-1, 1]) b.box(gloss(), 0.04, 0.74, 0.8, s * 1.1, 0, 0.6, { c: [0.3, 0.3, 0.32] });
  produce.slice(0, 6).forEach((k, i) => { const col = i % 3, row = Math.floor(i / 3); crateInto(b, -0.75 + col * 0.75, 0.78 + (row ? 0 : 0.0), 0.82 - row * 0.45, k, r); });
  for (let i = 0; i < 3; i++) b.box(surf('deck'), 0.55, 0.3, 0.4, -0.8 + i * 0.8, 0, -0.9, { c: vary([0.6, 0.48, 0.34], r, 0.08) });
  const lines = o.priceLines || ['TODAY', 'APPLES $2/LB', 'GREENS $3', 'SQUASH $1 EA'];
  b.push(1.35, 0, 1.4, -0.3);
  for (const s of [-1, 1]) b.box(paint(), 0.04, 1.0, 0.04, s * 0.25, 0, 0, { c: [0.45, 0.35, 0.25] });
  face(b, signMat('price-' + lines.join('|'), { w: 256, h: 256, bg: '#2b2f2c', fg: '#f2efe6', border: '#7a5a3a', lines }), 0.55, 0.55, 0, 0.75, 0.03);
  b.pop();
  if (o.signText) face(b, signMat('stall-' + o.signText, { w: 512, h: 128, bg: '#f4efe2', fg: '#3a4a2e', border: '#3a4a2e', text: o.signText }), 2.0, 0.42, 0, H - 0.2, D / 2 + 0.07);
  b.shadow(1.8, 1.8, 0, 0, 0.5);
  b.pop();
}
export const marketStall = mk('market-stall', marketStallInto);

// ------------------------------------------------------------ construction
/** Portable toilet, door faces +Z. */
export function portaPottyInto(b, x, z, o = {}) {
  const c = lin(o.color ?? 0x2d5e9a);
  b.push(x, 0, z, o.ry || 0);
  b.box(gloss(), 1.1, 2.2, 1.15, 0, 0.05, 0, { c, ao: [0.8, 1] }); b.box(gloss(), 1.18, 0.08, 1.22, 0, 2.25, 0, { c: [0.85, 0.85, 0.83] });
  b.box(paint(), 1.2, 0.07, 1.25, 0, 0, 0, { c: [0.2, 0.2, 0.2] });
  b.box(gloss(), 0.85, 1.95, 0.04, 0, 0.12, 0.58, { c: mulc(c, 1.08) });
  b.box(gloss(), 0.08, 0.2, 0.04, 0.32, 1.05, 0.61, { c: [0.85, 0.85, 0.83] });
  b.quad(winMat(), 0.5, 0.25, 0, 1.75, 0.61, { rect: winCell(15), c: mulc(c, 1.1) });
  b.shadow(0.8, 0.8, 0, 0, 0.6);
  b.pop();
}
export const portaPotty = mk('porta-potty', portaPottyInto);
/** Stacked bundles of framing lumber on stickers. opts: { bundles = 3, length = 4.9 } */
export function lumberStackInto(b, x, z, o = {}) {
  const r = rng(o.seed || 8), n = o.bundles || 3, L = o.length || 4.9, pine = [0.92, 0.8, 0.6];
  b.push(x, 0, z, o.ry || 0);
  for (let i = 0; i < n; i++) {
    const y = i * 0.62, c = vary(pine, r, 0.05);
    for (const u of [-L / 3, 0, L / 3]) b.box(paint(), 0.09, 0.09, 1.25, u, y, 0, { c: [0.45, 0.4, 0.34] });
    b.box(surf('deck'), L, 0.52, 1.15, 0, y + 0.09, 0, { c, ao: [0.85, 1], uo: [r() * 5, r() * 5] });
    b.box(paint(), 0.02, 0.53, 1.16, L / 2, y + 0.09, 0, { c: mulc(c, 1.12) }); b.box(paint(), 0.02, 0.53, 1.16, -L / 2, y + 0.09, 0, { c: mulc(c, 1.12) });
    if (r() < 0.6) b.box(paint(), 0.05, 0.54, 1.18, (r() - 0.5) * L * 0.6, y + 0.09, 0, { c: [0.85, 0.85, 0.82] });
  }
  b.shadow(L * 0.58, 0.8, 0, 0, 0.6);
  b.pop();
}
export const lumberStack = mk('lumber-stack', lumberStackInto);
/** Temporary power pole: 6x6 post with a meter and outlet panel, facing +Z. */
export function tempPowerInto(b, x, z, o = {}) {
  b.push(x, 0, z, o.ry || 0);
  b.box(surf('planks'), 0.16, 5.2, 0.16, 0, 0, 0, { c: [0.7, 0.6, 0.48] });
  for (const s of [-1, 1]) b.box(paint(), 0.05, 1.5, 0.1, s * 0.5, 0, -0.45, { c: [0.7, 0.6, 0.48], r: [0.5, 0, s * 0.3] });
  b.box(gloss(), 0.36, 0.55, 0.16, 0, 1.15, 0.15, { c: [0.6, 0.62, 0.64] }); b.cyl(gloss(), 0.1, 0.1, 0.06, 0, 1.75, 0.18, { seg: 10, c: [0.75, 0.78, 0.78], r: [PI / 2, 0, 0] });
  b.box(gloss(), 0.3, 0.35, 0.12, 0, 0.7, 0.14, { c: [0.35, 0.38, 0.42] });
  b.tube(paint(), [[0, 5.1, 0.06], [0, 0.2, 0.07]], 0.015, { seg: 3, c: 0x111111 });
  b.pop();
}
export const tempPower = mk('temp-power', tempPowerInto);
/** Survey stake with pink flagging tape. */
export function stakeInto(b, x, z, o = {}) {
  b.push(x, 0, z, o.ry || 0);
  b.box(paint(), 0.04, o.h || 0.6, 0.02, 0, 0, 0, { c: [0.85, 0.75, 0.55] });
  b.poly(paint(), [[0.01, (o.h || 0.6) - 0.04, 0], [0.22, (o.h || 0.6) - 0.16, 0.05], [0.18, (o.h || 0.6) - 0.22, 0.04], [0.01, (o.h || 0.6) - 0.1, 0]], { c: [1.0, 0.28, 0.5], double: true });
  b.pop();
}
/**
 * Batter boards and taut mason lines outlining a footprint (w x d, centered). opts: { w = 12, d = 9, off = 1.5, lineY = 0.55, color }
 */
export function batterBoardsInto(b, x, z, o = {}) {
  const w = o.w || 12, d = o.d || 9, off = o.off ?? 1.5, ly = o.lineY ?? 0.55, lc = lin(o.color ?? 0xf2d630), wc = [0.85, 0.74, 0.55];
  b.push(x, 0, z, o.ry || 0);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const cx = sx * (w / 2 + off), cz = sz * (d / 2 + off);
    b.box(paint(), 0.06, ly + 0.15, 0.06, cx, 0, cz, { c: wc });
    b.box(paint(), 0.06, ly + 0.15, 0.06, cx - sx * 1.6, 0, cz, { c: wc }); b.box(paint(), 0.06, ly + 0.15, 0.06, cx, 0, cz - sz * 1.6, { c: wc });
    b.box(paint(), 1.7, 0.14, 0.025, cx - sx * 0.8, ly - 0.08, cz + sz * 0.04, { c: wc }); b.box(paint(), 0.025, 0.14, 1.7, cx + sx * 0.04, ly - 0.08, cz - sz * 0.8, { c: wc });
  }
  const e = w / 2 + off + 0.05, f = d / 2 + off + 0.05;
  for (const sz of [-1, 1]) b.tube(gloss(), [[-e, ly + 0.07, sz * d / 2], [e, ly + 0.07, sz * d / 2]], 0.0035, { seg: 3, c: lc });
  for (const sx of [-1, 1]) b.tube(gloss(), [[sx * w / 2, ly + 0.065, -f], [sx * w / 2, ly + 0.065, f]], 0.0035, { seg: 3, c: lc });
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) stakeInto(b, sx * w / 2, sz * d / 2, { h: 0.45 });
  b.pop();
}
export const batterBoards = mk('batter-boards', batterBoardsInto);

// ------------------------------------------------------------ park / trail
/** Picnic table with attached benches, long axis X. */
export function picnicTableInto(b, x, z, o = {}) {
  const r = rng(o.seed || 2), wc = [0.55, 0.42, 0.3], L = 1.9;
  b.push(x, 0, z, o.ry || 0);
  for (let i = 0; i < 5; i++) b.box(surf('deck'), L, 0.045, 0.14, 0, 0.74, -0.32 + i * 0.16, { c: vary(wc, r, 0.07) });
  for (const s of [-1, 1]) { for (let i = 0; i < 2; i++) b.box(surf('deck'), L, 0.04, 0.13, 0, 0.44, s * (0.62 + i * 0.14), { c: vary(wc, r, 0.07) }); }
  for (const u of [-0.6, 0.6]) { for (const s of [-1, 1]) b.poly(paint(), [[u - 0.04, 0, s * 0.72], [u + 0.04, 0, s * 0.72], [u + 0.04, 0.74, s * 0.05], [u - 0.04, 0.74, s * 0.05]], { c: mulc(wc, 0.85), double: true }); b.box(paint(), 0.07, 0.07, 1.7, u, 0.37, 0, { c: mulc(wc, 0.85) }); }
  b.shadow(1.2, 1.0, 0, 0, 0.55);
  b.pop();
}
export const picnicTable = mk('picnic-table', picnicTableInto);
/** Pedestal park grill. */
export function grillInto(b, x, z, o = {}) {
  b.push(x, 0, z, o.ry || 0);
  b.box(groundMat('concrete'), 0.4, 0.05, 0.4, 0, 0, 0, { c: [0.8, 0.8, 0.79] });
  b.cyl(gloss(), 0.04, 0.04, 0.85, 0, 0.05, 0, { seg: 6, c: [0.15, 0.15, 0.15] });
  b.box(gloss(), 0.55, 0.22, 0.4, 0, 0.88, 0, { c: [0.12, 0.12, 0.12] });
  for (let i = 0; i < 7; i++) b.box(gloss(), 0.012, 0.012, 0.38, -0.24 + i * 0.08, 1.1, 0, { c: [0.25, 0.25, 0.25] });
  b.box(gloss(), 0.55, 0.22, 0.02, 0, 1.1, -0.2, { c: [0.12, 0.12, 0.12], r: [-0.5, 0, 0] });
  b.pop();
}
export const grill = mk('grill', grillInto);
/** Routed-wood trail sign on two posts, facing +Z. opts: { lines: ['RIDGE TRAIL', 'LAKE VIEW 1.8 MI'] } */
export function trailSignInto(b, x, z, o = {}) {
  const lines = o.lines || ['PINE RIDGE TRAIL', 'OVERLOOK  1.8 MI', 'CREEK LOOP  0.6 MI'];
  b.push(x, 0, z, o.ry || 0);
  for (const s of [-1, 1]) b.box(surf('planks'), 0.12, 1.75, 0.12, s * 0.62, 0, -0.06, { c: [0.6, 0.48, 0.36] });
  face(b, signMat('trail-' + lines.join('|'), { w: 512, h: 256, bg: '#5a3f2a', fg: '#efe2c6', border: '#3a2a1c', lines }), 1.45, 0.72, 0, 0.98, 0.0);
  b.box(surf('deck'), 1.5, 0.76, 0.04, 0, 0.96, -0.025, { c: [0.45, 0.33, 0.24] });
  b.box(paint(), 1.6, 0.04, 0.16, 0, 1.73, -0.03, { c: [0.4, 0.3, 0.22] });
  b.pop();
}
export const trailSign = mk('trail-sign', trailSignInto);
/** Timber footbridge spanning along X. opts: { length = 7, width = 1.6, rise = 0.35 } */
export function woodBridgeInto(b, x, z, o = {}) {
  const L = o.length || 7, W = o.width || 1.6, rise = o.rise ?? 0.35, r = rng(9), y = t => 0.3 + rise * Math.sin(t * PI), wc = [0.58, 0.46, 0.34];
  b.push(x, 0, z, o.ry || 0);
  const n = Math.round(L / 0.16);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; b.box(surf('deck'), 0.145, 0.05, W, -L / 2 + L * t, y(t), 0, { c: vary(wc, r, 0.08), r: [0, 0, Math.cos(t * PI) * rise * PI / L] }); }
  for (const s of [-1, 1]) {
    const beam = [], rail = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8; beam.push([-L / 2 + L * t, y(t) - 0.12, s * (W / 2 - 0.15)]); rail.push([-L / 2 + L * t, y(t) + 0.95, s * W / 2]); }
    b.tube(paint(), beam, 0.1, { seg: 4, c: mulc(wc, 0.8) }); b.tube(paint(), rail, 0.045, { seg: 5, c: mulc(wc, 0.95) });
    for (let i = 0; i <= 6; i++) { const t = i / 6; b.box(paint(), 0.1, 0.95, 0.1, -L / 2 + L * t, y(t), s * W / 2, { c: mulc(wc, 0.9) }); }
  }
  for (const s of [-1, 1]) b.box(groundMat('concrete'), 0.6, 0.4, W + 0.4, s * (L / 2 - 0.1), 0, 0, { c: [0.7, 0.7, 0.68] });
  b.pop();
}
export const woodBridge = mk('wood-bridge', woodBridgeInto);

// ------------------------------------------------------------ rooftop
/** Flat roof deck w x d with a brick parapet and coping (roof surface at y = 0 of the frame). opts: { w = 20, d = 14, h = 1.05, y = 0 } */
export function rooftopInto(b, x, z, o = {}) {
  const w = o.w || 20, d = o.d || 14, h = o.h ?? 1.05, t = 0.3;
  b.push(x, o.y || 0, z, o.ry || 0);
  b.flat(groundMat('gravel'), w, d, 0, 0.0, 0, { uv: 1, c: [1.08, 1.06, 1.04] });
  for (const [cx, cz, lw, ld] of [[0, d / 2, w + t * 2, t], [0, -d / 2, w + t * 2, t], [w / 2, 0, t, d], [-w / 2, 0, t, d]]) { b.box(surf('brick'), lw, h, ld, cx, 0, cz, { c: [0.95, 0.9, 0.88], ao: [0.75, 1] }); b.box(groundMat('concrete'), lw + 0.06, 0.07, ld + 0.06, cx, h, cz, { c: [0.85, 0.84, 0.82] }); }
  b.flat(paint(), w + t * 2, d + t * 2, 0, -0.35, 0, { c: [0.3, 0.3, 0.3], uv: false });
  b.pop();
}
export const rooftop = mk('rooftop', rooftopInto);
/** Packaged rooftop AC unit with fan grille, facing +Z. */
export function acUnitInto(b, x, z, o = {}) {
  b.push(x, o.y || 0, z, o.ry || 0);
  b.box(gloss(), 2.2, 0.15, 1.5, 0, 0, 0, { c: [0.35, 0.35, 0.36] });
  b.box(gloss(), 2.0, 1.1, 1.3, 0, 0.15, 0, { c: [0.8, 0.8, 0.78], ao: [0.8, 1] });
  b.quad(winMat(), 1.0, 0.7, -0.4, 0.35, 0.655, { rect: winCell(15), c: [0.75, 0.75, 0.73] });
  b.cyl(gloss(), 0.45, 0.45, 0.05, 0.4, 1.25, 0, { seg: 14, c: [0.22, 0.22, 0.23] });
  b.cyl(chainMat(), 0.46, 0.46, 0.02, 0.4, 1.31, 0, { seg: 14, c: [0.7, 0.7, 0.7] });
  b.tube(gloss(), [[-0.8, 0.3, -0.66], [-0.8, 0.0, -1.1], [-0.8, 0.0, -2.0]], 0.07, { seg: 6, c: [0.5, 0.5, 0.52] });
  b.shadow(1.3, 0.9, 0, 0, 0.5);
  b.pop();
}
export const acUnit = mk('ac-unit', acUnitInto);
/** Classic wooden rooftop water tank on steel legs. opts: { r = 2.2, h = 3.6, legs = 2.6 } */
export function roofTankInto(b, x, z, o = {}) {
  const r = o.r || 2.2, h = o.h || 3.6, lg = o.legs || 2.6, st = [0.3, 0.3, 0.32];
  b.push(x, o.y || 0, z, o.ry || 0);
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; b.box(gloss(), 0.14, lg, 0.14, Math.cos(a) * r * 0.8, 0, Math.sin(a) * r * 0.8, { c: st }); }
  b.cyl(gloss(), r + 0.1, r + 0.1, 0.12, 0, lg, 0, { seg: 14, c: st });
  b.cyl(surf('planks'), r, r * 1.05, h, 0, lg + 0.12, 0, { seg: 16, c: [0.62, 0.52, 0.42], uvk: 1 });
  for (let i = 0; i < 4; i++) b.cyl(gloss(), r * 1.04 - i * 0.01, r * 1.04 - i * 0.01, 0.05, 0, lg + 0.5 + i * 0.85, 0, { seg: 16, c: [0.25, 0.25, 0.26], open: true });
  b.cyl(paint(), 0.08, r * 1.15, 1.2, 0, lg + 0.12 + h, 0, { seg: 16, c: [0.35, 0.33, 0.32] });
  b.pop();
}
export const roofTank = mk('roof-tank', roofTankInto);
/** Steady warm string lights along a polyline at height. opts: { points: [[x,y,z],...], sag = 0.35, spacing = 0.5, lit = true } */
export function stringLightsInto(b, x, z, o = {}) {
  const pts = o.points || [[-5, 3, 0], [5, 3, 0]], sag = o.sag ?? 0.35, sp = o.spacing || 0.5, lit = o.lit !== false, bulb = lit ? [2.2, 1.6, 0.9] : [0.9, 0.85, 0.75];
  b.push(x, 0, z, o.ry || 0);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], c = pts[i + 1], L = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), n = Math.max(2, Math.round(L / sp)), cat = catenary(a, c, sag, Math.max(6, Math.round(n / 2)));
    b.tube(paint(), cat, 0.006, { seg: 3, c: [0.05, 0.05, 0.05] });
    for (let k = 1; k < n; k++) { const t = k / n, p = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - sag * 4 * t * (1 - t) - 0.06, a[2] + (c[2] - a[2]) * t]; b.sphere(lit ? glow() : gloss(), 0.035, p[0], p[1], p[2], { ws: 5, hs: 3, s: [1, 1.4, 1], c: bulb }); if (lit && o.halos !== false && k % 3 === 0) halo(b, p[0], p[1] + 0.14, p[2], 0.28, [0.3, 0.22, 0.13]); }
  }
  b.pop();
}
export const stringLights = mk('string-lights', stringLightsInto);

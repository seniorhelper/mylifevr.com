// MyLifeVR small props (20-300 triangles each). Every factory returns a THREE.Group:
// origin at the center of the footprint on the surface it rests on, front faces +Z, real meters,
// userData.size = [w, h, d]. Hand tools lie flat with their long axis along X (handle at -X) unless noted.
// See docs/API-furniture.md for the full table.
import { THREE, Kit, shade, TAU, PI } from './furn-core.js';
import { M, wood, fabric, leather, metal, chrome, paint, gloss, rough, stone, glow, glass, any, decalAtlas } from './fmats.js';
import { bottleInto } from './furn-play.js';
import { canvasTexture } from './util.js';

const up = (o, d) => { const r = Object.assign({}, d); if (o) for (const k in o) if (o[k] !== undefined) r[k] = o[k]; return r; };
/** build helper: k = Kit, o = options with defaults, R = seeded rng */
function make(name, size, o, d, fn, sh = true) {
  o = up(o, d); const k = new Kit(name, size, { seed: o.seed, ao: 0 }); fn(k, o, k.R);
  const s = k.size;
  return k.done(sh === false ? { shadow: false } : sh === 'round' ? { round: true, shadow: [s[0] * 0.62, s[2] * 0.62], shadowY: 0.002 } : { shadow: [s[0] * 0.58, s[2] * 0.58], shadowY: 0.002 });
}
/** part of a decal cell: f = [u0, v0, u1, v1] fractions of the cell (v up) */
function dq(k, name, f, w, h, x, y, z, o = {}) {
  const r = decalAtlas.region(name), du = r[2] - r[0], dv = r[3] - r[1];
  return k.quad({ m: o.glow ? M.decalGlow : M.decal, c: 0xffffff }, [r[0] + du * f[0], r[1] + dv * f[1], r[0] + du * f[2], r[1] + dv * f[3]], w, h, x, y, z, o);
}
const FLAT = { rx: -PI / 2 };

// =============================== KITCHEN ===============================
export const plate = o => make('plate', [0.27, 0.025, 0.27], o, { color: 0xf5f3ee, r: 0.135 }, (k, o) => { const r = o.r; k.lathe(gloss(o.color), [[0.001, 0], [r * 0.55, 0], [r * 0.62, 0.012], [r * 0.97, 0.02], [r, 0.024], [r * 0.95, 0.022], [r * 0.62, 0.016], [0.001, 0.016]], 0, 0, 0, { seg: 16 }); }, 'round');
export const bowl = o => make('bowl', [0.16, 0.07, 0.16], o, { color: 0xf1eee6, r: 0.08, food: null }, (k, o) => { const r = o.r; k.lathe(gloss(o.color), [[0.001, 0], [r * 0.45, 0], [r * 0.5, 0.008], [r * 0.9, r * 0.5], [r, r * 0.85], [r * 0.95, r * 0.86], [r * 0.85, r * 0.5], [r * 0.4, r * 0.16], [0.001, r * 0.15]], 0, 0, 0, { seg: 16 }); if (o.food != null) k.cyl(rough(o.food), r * 0.86, 0.004, 0, r * 0.62, 0, { seg: 14 }); }, 'round');
export const mug = o => make('mug', [0.12, 0.1, 0.085], o, { color: 0xe9e4d8, coffee: true }, (k, o) => {
  k.lathe(gloss(o.color), [[0.001, 0], [0.04, 0], [0.042, 0.004], [0.042, 0.095], [0.039, 0.095], [0.038, 0.012], [0.001, 0.012]], 0, 0, 0, { seg: 12 });
  k.torus(gloss(o.color), 0.026, 0.006, 0.042, 0.05, 0, { seg: 5, rseg: 10, arc: PI, rz: -PI / 2 });
  if (o.coffee) k.cyl(rough(0x2a1a10), 0.0385, 0.002, 0, 0.08, 0, { seg: 12 });
}, 'round');
export const drinkingGlass = o => make('drinkingGlass', [0.075, 0.13, 0.075], o, { fill: 0.6, liquid: 0xdfe9ee }, (k, o) => {
  k.lathe(glass(), [[0.001, 0], [0.03, 0], [0.037, 0.13], [0.034, 0.13], [0.028, 0.008], [0.001, 0.008]], 0, 0, 0, { seg: 12 });
  if (o.fill > 0) k.cyl(any(M.glass, o.liquid), 0.027, 0.12 * o.fill, 0, 0.008, 0, { r2: 0.027 + 0.008 * o.fill, seg: 12 });
}, 'round');
export const wineGlass = o => make('wineGlass', [0.085, 0.2, 0.085], o, {}, k => k.lathe(glass(), [[0.001, 0], [0.035, 0], [0.006, 0.01], [0.005, 0.08], [0.03, 0.1], [0.042, 0.15], [0.038, 0.2]], 0, 0, 0, { seg: 10 }), 'round');
export function bottle(o) {
  o = up(o, { kind: 'wine', color: 0x2a3a2a });
  const k = new Kit('bottle', [0.085, o.kind === 'beer' ? 0.23 : 0.3, 0.085], { ao: 0 }); bottleInto(k, 0, 0, 0, o.kind, o.color); return k.done({ round: true, shadow: [0.05, 0.05], shadowY: 0.002 });
}
export const pot = o => make('pot', [0.36, 0.2, 0.26], o, { r: 0.12, h: 0.16, lid: true }, (k, o) => {
  const S = metal('steel'), { r, h } = o;
  k.lathe(S, [[0.001, 0], [r - 0.005, 0], [r, 0.006], [r, h], [r - 0.004, h], [r - 0.004, 0.008], [0.001, 0.008]], 0, 0, 0, { seg: 14 });
  for (const sx of [-1, 1]) k.torus(S, 0.025, 0.006, sx * (r + 0.012), h - 0.03, 0, { seg: 4, rseg: 8, arc: PI, rz: sx > 0 ? -PI / 2 : PI / 2, rx: PI / 2 });
  if (o.lid) { k.lathe(S, [[0.001, h + 0.025], [r * 0.5, h + 0.02], [r + 0.004, h]], 0, 0, 0, { seg: 16 }); k.sphere(rough(0x1c1c1e), 0.015, 0, h + 0.03, 0, { seg: 6 }); }
}, 'round');
export const skillet = o => make('skillet', [0.48, 0.05, 0.27], o, { r: 0.13, iron: false }, (k, o) => {
  const S = o.iron ? metal('iron') : metal('steel'), r = o.r;
  k.lathe(S, [[0.001, 0], [r - 0.02, 0], [r, 0.045], [r - 0.004, 0.046], [r - 0.024, 0.006], [0.001, 0.006]], -0.1, 0, 0, { seg: 16 });
  k.beam(o.iron ? S : rough(0x1c1c1e), 0.025, 0.012, [-0.1 + r - 0.01, 0.04, 0], [-0.1 + r + 0.2, 0.07, 0], { twist: PI / 2 });
}, 'round');
export const cuttingBoard = o => make('cuttingBoard', [0.45, 0.02, 0.3], o, { w: 0.45, d: 0.3, wood: 'maple' }, (k, o) => { k.rbox(wood(o.wood), o.w, 0.02, o.d, 0.006, 0, 0, 0, { seg: 1 }); k.cyl(paint(0x2a1f17), 0.012, 0.021, o.w / 2 - 0.035, 0, 0, { seg: 8 }); });
export const chefKnife = o => make('chefKnife', [0.33, 0.02, 0.045], o, {}, k => {
  k.extrude(chrome(), [[0, 0], [0.2, 0], [0.205, 0.005], [0.17, 0.04], [0, 0.045]], 0.002, 0, 0.002, 0, { rx: PI / 2 });
  k.rbox(rough(0x1c1c1e), 0.12, 0.016, 0.022, 0.006, -0.065, 0.002, 0.023, { seg: 1 }); k.box(chrome(), 0.01, 0.018, 0.024, -0.002, 0.001, 0.023);
}, false);
export const cerealBox = o => make('cerealBox', [0.19, 0.29, 0.07], o, {}, k => {
  k.box(paint(0xd9a441), 0.19, 0.29, 0.07, 0, 0, 0); dq(k, 'cereal', [0, 0, 1, 1], 0.188, 0.288, 0, 0.145, 0.0352); dq(k, 'cereal', [0, 0, 1, 1], 0.188, 0.288, 0, 0.145, -0.0352, { ry: PI });
});
export const milkJug = o => make('milkJug', [0.15, 0.25, 0.15], o, {}, k => {
  k.rbox(gloss(0xf4f4f0), 0.15, 0.2, 0.15, 0.03, 0, 0, 0, { seg: 1 }); k.cyl(gloss(0xf4f4f0), 0.04, 0.03, -0.03, 0.2, -0.03, { seg: 8, r2: 0.022 }); k.cyl(gloss(0x2f6fb5), 0.023, 0.018, -0.03, 0.23, -0.03, { seg: 8 });
  k.box(paint(0x2f6fb5), 0.152, 0.05, 0.152, 0, 0.08, 0);
});
export const can = o => make('can', [0.068, 0.12, 0.068], o, { color: 0xa3302a, h: 0.12 }, (k, o) => { k.cyl(metal('steel'), 0.034, 0.008, 0, 0, 0, { seg: 12 }); k.cyl(paint(o.color), 0.0342, o.h - 0.016, 0, 0.008, 0, { seg: 12, open: true }); k.cyl(metal('steel'), 0.034, 0.008, 0, o.h - 0.008, 0, { seg: 12 }); k.cyl(paint(0xf0ece0), 0.0345, 0.03, 0, o.h * 0.45, 0, { seg: 12, open: true }); }, 'round');
export const pizzaBox = o => make('pizzaBox', [0.36, 0.045, 0.36], o, {}, k => { k.box(paint(0xc9b089), 0.36, 0.045, 0.36, 0, 0, 0); dq(k, 'pizza', [0, 0, 1, 1], 0.34, 0.34, 0, 0.0455, 0, FLAT); });
const PRODUCE = { apple: [0xb3322a, 0.04], orange: [0xe0801f, 0.04], tomato: [0xc7362a, 0.035], onion: [0xc9965a, 0.04], lemon: [0xe6c93a, 0.032], lime: [0x6aa83a, 0.028] };
/** round produce: kind apple | orange | tomato | onion | lemon | lime */
export const fruit = o => { const kind = (o && o.kind) || 'apple', [c, r] = PRODUCE[kind] || PRODUCE.apple; return make(kind, [r * 2, r * 2, r * 2], o, {}, k => {
  k.sphere(gloss(c), r, 0, r * 0.95, 0, { seg: 10, sy: kind === 'onion' || kind === 'apple' ? 0.92 : kind === 'lemon' ? 0.8 : 1, sx: kind === 'lemon' ? 1.2 : 1 });
  if (kind === 'apple') k.cyl(wood('walnut'), 0.002, 0.018, 0, r * 1.75, 0, { seg: 4 });
  if (kind === 'tomato') k.cyl(paint(0x3f6a2a), r * 0.35, 0.004, 0, r * 1.85, 0, { seg: 5 });
  if (kind === 'onion') k.cyl(rough(0xb5875a), 0.004, 0.02, 0, r * 1.7, 0, { seg: 4, r2: 0.001 });
}, 'round'); };
export const banana = o => make('banana', [0.2, 0.04, 0.08], o, {}, k => { const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([-0.09 + t * 0.18, 0.018, -0.03 + Math.sin(t * PI) * 0.05]); } k.tube(gloss(0xe6c84a), pts, 0.016, { seg: 5, steps: 10 }); k.cyl(rough(0x4a3a1f), 0.005, 0.02, -0.095, 0.018, -0.032, { rz: PI / 2, seg: 4 }); });
export const carrot = o => make('carrot', [0.18, 0.03, 0.03], o, {}, k => { k.cyl(gloss(0xd9701f), 0.014, 0.17, 0.085, 0.015, 0, { rz: PI / 2, r2: 0.003, seg: 7 }); for (let i = 0; i < 3; i++) k.plane({ ...paint(0x4f8a3a), m: M.leaf }, 0.06, 0.012, -0.11, 0.015 + (i - 1) * 0.006, 0, { rz: (i - 1) * 0.3 }); });
export const toaster = o => make('toaster', [0.28, 0.19, 0.17], o, { color: 0xcdd1d5 }, (k, o) => { k.rbox(gloss(o.color), 0.27, 0.18, 0.16, 0.03, 0, 0, 0, { seg: 1 }); for (const z of [-0.035, 0.035]) k.box(paint(0x1a1a1a), 0.2, 0.002, 0.025, 0, 0.181, z); k.box(rough(0x1a1a1a), 0.02, 0.025, 0.02, 0.145, 0.1, 0); });
export const coffeeMaker = o => make('coffeeMaker', [0.2, 0.34, 0.24], o, {}, k => {
  const B = gloss(0x1e1f21); k.rbox(B, 0.2, 0.04, 0.24, 0.01, 0, 0, 0, { seg: 1 }); k.rbox(B, 0.2, 0.34, 0.1, 0.02, 0, 0, -0.07, { seg: 1 }); k.rbox(B, 0.2, 0.08, 0.24, 0.02, 0, 0.26, 0, { seg: 1 });
  k.lathe(glass(), [[0.001, 0], [0.06, 0], [0.065, 0.06], [0.05, 0.13], [0.045, 0.13]], 0, 0.045, 0.04, { seg: 10 }); k.cyl(rough(0x2a1a10), 0.058, 0.05, 0, 0.045, 0.04, { seg: 10 });
  dq(k, 'lcd', [0, 0.5, 1, 1], 0.05, 0.025, 0.05, 0.3, 0.1205, { glow: true });
});
export const kettle = o => make('kettle', [0.24, 0.24, 0.18], o, { color: 0xcdd1d5 }, (k, o) => { const S = metal('steel'); k.lathe(S, [[0.001, 0], [0.09, 0], [0.095, 0.02], [0.085, 0.14], [0.05, 0.17], [0.001, 0.175]], 0, 0, 0, { seg: 14 }); k.tube(rough(0x1c1c1e), [[-0.05, 0.16, 0], [0, 0.23, 0], [0.05, 0.16, 0]], 0.01, { seg: 5, steps: 8 }); k.cyl(S, 0.014, 0.1, 0.11, 0.08, 0, { rz: 0.9, r2: 0.008, seg: 6 }); }, 'round');
export const sheetPan = o => make('sheetPan', [0.46, 0.025, 0.33], o, {}, k => { const S = metal('steel'); k.box(S, 0.44, 0.002, 0.31, 0, 0, 0); for (const sz of [-1, 1]) k.box(S, 0.46, 0.025, 0.008, 0, 0, sz * 0.161); for (const sx of [-1, 1]) k.box(S, 0.008, 0.025, 0.33, sx * 0.226, 0, 0); });
export const spatula = o => make('spatula', [0.32, 0.02, 0.07], o, {}, k => { k.rbox(rough(0x1c1c1e), 0.18, 0.016, 0.022, 0.008, -0.07, 0, 0, { seg: 1 }); k.box(metal('steel'), 0.06, 0.002, 0.01, 0.045, 0.008, 0); k.rbox(metal('steel'), 0.09, 0.003, 0.07, 0.01, 0.11, 0.002, 0, { seg: 1 }); }, false);
export const ladle = o => make('ladle', [0.3, 0.08, 0.09], o, {}, k => { k.bar(metal('steel'), 0.005, [-0.15, 0.07, 0], [0.08, 0.05, 0], { seg: 5 }); k.sphere(metal('steel'), 0.042, 0.11, 0.045, 0, { seg: 10, half: true, rx: PI }); }, false);
export const saltPepper = o => make('saltPepper', [0.1, 0.09, 0.04], o, {}, k => { for (const [x, c] of [[-0.025, 0xf2f0ea], [0.025, 0x2a2a2a]]) { k.lathe(glass(), [[0.001, 0], [0.018, 0], [0.019, 0.06], [0.001, 0.06]], x, 0, 0, { seg: 8 }); k.cyl(rough(c), 0.016, 0.04, x, 0.002, 0, { seg: 8 }); k.lathe(chrome(), [[0.019, 0.06], [0.018, 0.08], [0.001, 0.085]], x, 0, 0, { seg: 8 }); } });
export const foodThermometer = o => make('foodThermometer', [0.2, 0.02, 0.05], o, {}, k => { k.bar(chrome(), 0.002, [-0.0, 0.01, 0], [0.15, 0.01, 0], { seg: 4 }); k.rbox(gloss(0xeeeeea), 0.06, 0.018, 0.045, 0.01, -0.03, 0.001, 0, { seg: 1 }); dq(k, 'thermo', [0, 0.5, 1, 1], 0.034, 0.02, -0.03, 0.0195, 0, FLAT); }, false);
export const orderTicket = o => make('orderTicket', [0.08, 0.001, 0.14], o, {}, k => { k.plane(paint(0xf6f4ec), 0.08, 0.14, 0, 0.0005, 0, FLAT); for (let i = 0; i < 7; i++) k.plane(paint(0x6a6a6a), 0.05 - (i % 3) * 0.008, 0.004, -0.008, 0.0008, -0.05 + i * 0.015, FLAT); }, false);

// =============================== OFFICE / HOME ===============================
export function laptop(o) {
  return make('laptop', [0.32, 0.22, 0.24], o, { open: 1.9, on: true }, (k, o) => {
    const S = metal('steel'); k.rbox(S, 0.32, 0.016, 0.22, 0.008, 0, 0, 0, { seg: 1 });
    dq(k, 'keyboard', [0, 0, 1, 1], 0.27, 0.1, 0, 0.0165, -0.025, FLAT); k.rbox(gloss(0xb9bdc1), 0.09, 0.001, 0.06, 0.006, 0, 0.016, 0.065, { seg: 1 });
    const lid = k.part('lid', 0, 0.016, -0.11, true); lid.g.rotation.x = -(PI - o.open);
    lid.rbox(S, 0.32, 0.22, 0.008, 0.008, 0, 0, -0.004, { seg: 1 }); lid.plane(gloss(0x0e0f10), 0.3, 0.2, 0, 0.11, 0.0005);
    if (o.on) lid.decal('laptop', 0.28, 0.175, 0, 0.11, 0.0008, { glow: true });
  });
}
export const mouse = o => make('mouse', [0.065, 0.035, 0.11], o, {}, k => k.sphere(gloss(0x232427), 0.05, 0, 0, 0, { seg: 10, half: true, sx: 0.65, sy: 0.7, sz: 1.1 }), 'round');
export const smartphone = o => make('smartphone', [0.072, 0.009, 0.15], o, { on: true }, (k, o) => { k.rbox(gloss(0x1b1c1e), 0.072, 0.008, 0.15, 0.006, 0, 0, 0, { seg: 1 }); if (o.on) k.decal('phone', 0.064, 0.138, 0, 0.0085, 0, { glow: true, rx: -PI / 2 }); }, false);
export const tablet = o => make('tablet', [0.25, 0.008, 0.175], o, { on: true }, (k, o) => { k.rbox(gloss(0x2a2b2d), 0.25, 0.007, 0.175, 0.008, 0, 0, 0, { seg: 1 }); if (o.on) k.decal('tablet', 0.225, 0.155, 0, 0.0075, 0, { glow: true, rx: -PI / 2 }); }, false);
export const book = o => make('book', [0.16, 0.03, 0.24], o, { color: 0x2f4d7a, w: 0.16, d: 0.24, t: 0.03, seed: 1 }, (k, o) => { const { w, d, t } = o; k.rbox(gloss(o.color), w, t, d, 0.003, 0, 0, 0, { seg: 1 }); k.box(paint(0xf1ecdf), w - 0.008, t - 0.004, d - 0.01, 0.004, 0.002, 0); });
export const notebook = o => make('notebook', [0.15, 0.012, 0.21], o, { color: 0x3a3a3c }, (k, o) => { k.box(paint(o.color), 0.15, 0.012, 0.21, 0, 0, 0); k.box(paint(0xf4f2ea), 0.146, 0.008, 0.204, 0.003, 0.002, 0); for (let i = 0; i < 7; i++) k.torus(chrome(), 0.006, 0.0012, -0.075, 0.006, -0.09 + i * 0.03, { seg: 3, rseg: 6, ry: PI / 2 }); });
export const pen = o => make('pen', [0.14, 0.01, 0.01], o, { color: 0x1f3a6a }, (k, o) => { k.cyl(gloss(o.color), 0.005, 0.12, -0.06, 0.005, 0, { rz: -PI / 2, seg: 6 }); k.cyl(chrome(), 0.005, 0.015, 0.06, 0.005, 0, { rz: -PI / 2, r2: 0.001, seg: 6 }); }, false);
export const pencil = o => make('pencil', [0.19, 0.008, 0.008], o, {}, k => { k.cyl(paint(0xe6b52a), 0.0037, 0.16, -0.095, 0.004, 0, { rz: -PI / 2, seg: 6 }); k.cyl(wood('pine'), 0.0037, 0.018, 0.065, 0.004, 0, { rz: -PI / 2, r2: 0.0008, seg: 6 }); k.cyl(rough(0xd98a8a), 0.0037, 0.01, -0.105, 0.004, 0, { rz: -PI / 2, seg: 6 }); }, false);
/** pencil cup with a few pencils and pens */
export const pencilCup = o => make('pencilCup', [0.08, 0.18, 0.08], o, { color: 0x3f6a8f, seed: 3 }, (k, o, R) => {
  k.cyl(gloss(o.color), 0.035, 0.1, 0, 0, 0, { seg: 12, open: true }); k.cyl(gloss(o.color), 0.035, 0.004, 0, 0, 0, { seg: 12 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = Math.cos(a) * 0.018, z = Math.sin(a) * 0.018, c = [0xe6b52a, 0xe6b52a, 0x1f3a6a, 0xa3302a, 0xe6b52a, 0x2a2a2a][i]; k.bar(paint(c), 0.0037, [x * 0.5, 0.01, z * 0.5], [x * 2.2, 0.17 + R() * 0.02, z * 2.2], { seg: 5 }); }
}, 'round');
export const stapler = o => make('stapler', [0.17, 0.06, 0.045], o, {}, k => { k.rbox(gloss(0x232427), 0.17, 0.015, 0.045, 0.006, 0, 0, 0, { seg: 1 }); k.rbox(gloss(0x232427), 0.15, 0.035, 0.035, 0.012, 0.005, 0.02, 0, { seg: 1, rz: -0.05 }); k.box(chrome(), 0.13, 0.005, 0.03, 0.008, 0.016, 0); });
export const paperStack = o => make('paperStack', [0.216, 0.03, 0.279], o, { sheets: 0.03, seed: 2 }, (k, o, R) => { k.box(paint(0xf4f3ee), 0.216, o.sheets, 0.279, 0, 0, 0); for (let i = 0; i < 3; i++) k.box(paint(0xf8f7f2), 0.216, 0.001, 0.279, (R() - 0.5) * 0.01, o.sheets + i * 0.001, (R() - 0.5) * 0.01, { ry: (R() - 0.5) * 0.08 }); });
export const clipboard = o => make('clipboard', [0.23, 0.02, 0.32], o, {}, k => { k.rbox(wood('honey'), 0.23, 0.004, 0.32, 0.01, 0, 0, 0, { seg: 1 }); k.box(paint(0xf4f3ee), 0.216, 0.002, 0.279, 0, 0.004, 0.015); for (let i = 0; i < 9; i++) k.plane(paint(0x8a8d90), 0.12 + (i * 37 % 50) / 1000, 0.004, -0.02, 0.0062, -0.09 + i * 0.022, FLAT); k.rbox(chrome(), 0.1, 0.015, 0.035, 0.006, 0, 0.004, -0.14, { seg: 1 }); });
export const binder = o => make('binder', [0.29, 0.05, 0.3], o, { color: 0x2f4d7a }, (k, o) => { k.box(gloss(o.color), 0.29, 0.004, 0.3, 0, 0, 0); k.box(gloss(o.color), 0.29, 0.004, 0.3, 0, 0.046, 0); k.box(gloss(o.color), 0.29, 0.05, 0.004, 0, 0, -0.148); k.box(paint(0xf4f3ee), 0.27, 0.04, 0.28, 0.005, 0.004, 0.005); });
export const paperCup = o => make('paperCup', [0.08, 0.12, 0.08], o, { lid: true }, (k, o) => { k.cyl(paint(0xeae4d6), 0.028, 0.11, 0, 0, 0, { r2: 0.04, seg: 12 }); k.cyl(paint(0x6a4a34), 0.0365, 0.04, 0, 0.04, 0, { r2: 0.039, seg: 12, open: true }); if (o.lid) k.cyl(gloss(0x2a2a2a), 0.042, 0.012, 0, 0.11, 0, { r2: 0.036, seg: 12 }); }, 'round');
export const playingCards = o => make('playingCards', [0.064, 0.015, 0.089], o, { spread: false, seed: 4 }, (k, o, R) => {
  if (!o.spread) { k.box(paint(0xf6f4ee), 0.063, 0.015, 0.088, 0, 0, 0); dq(k, 'cards', [0, 0.5, 0.5, 1], 0.06, 0.085, 0, 0.0152, 0, FLAT); return; }
  for (let i = 0; i < 5; i++) { const f = [[0.5, 0.5, 1, 1], [0, 0, 0.5, 0.5], [0.5, 0, 1, 0.5]][i % 3]; dq(k, 'cards', f, 0.063, 0.088, (i - 2) * 0.03, 0.001 + i * 0.0004, 0, { rx: -PI / 2, rz: (i - 2) * 0.12 + (R() - 0.5) * 0.05 }); }
}, false);
export const deskLamp = o => make('deskLamp', [0.2, 0.45, 0.32], o, { lit: false, color: 0x232427 }, (k, o) => {
  const B = gloss(o.color); k.cyl(B, 0.08, 0.02, 0, 0, 0, { seg: 14 }); k.bar(B, 0.008, [0, 0.02, 0], [0, 0.3, 0.08], { seg: 6 }); k.bar(B, 0.008, [0, 0.3, 0.08], [0, 0.4, 0.22], { seg: 6 });
  k.lathe(B, [[0.066, -0.042], [0.07, -0.04], [0.025, 0.04], [0.012, 0.05], [0.001, 0.052]], 0, 0.4, 0.22, { seg: 12, rx: 0.5 }); k.lathe(paint(0xe9e4d6), [[0.001, 0.045], [0.02, 0.036], [0.064, -0.04]], 0, 0.4, 0.22, { seg: 12, rx: 0.5 }); if (o.lit) k.sphere(glow(0xfff2d0), 0.025, 0, 0.375, 0.235, { seg: 8 });
});
export const headset = o => make('headset', [0.18, 0.13, 0.08], o, {}, k => { k.torus(gloss(0x232427), 0.085, 0.008, 0, 0.04, 0, { seg: 5, rseg: 14, arc: PI }); for (const sx of [-1, 1]) k.cyl(leather('black'), 0.035, 0.025, sx * 0.075 - (sx > 0 ? 0.025 : 0), 0.036, 0, { rz: -PI / 2, seg: 12 }); });

// =============================== TOOLS / CONSTRUCTION ===============================
export const hammer = o => make('hammer', [0.33, 0.035, 0.13], o, { wood: true }, (k, o) => {
  k.rbox(o.wood ? wood('honey') : rough(0x1c1c1e), 0.3, 0.025, 0.032, 0.01, -0.02, 0.0, 0, { seg: 1 });
  k.box(metal('dark'), 0.035, 0.03, 0.11, 0.14, 0.0, -0.005); k.cyl(metal('dark'), 0.015, 0.03, 0.14, 0.015, 0.05, { rx: PI / 2, seg: 8 });
  k.extrude(metal('dark'), [[0, 0], [0.012, 0], [0.004, -0.06], [-0.004, -0.06]], 0.03, 0.14, 0.015, -0.06, { rx: PI / 2 });
}, false);
export const screwdriver = o => make('screwdriver', [0.24, 0.03, 0.03], o, { color: 0xc23a2a }, (k, o) => { k.cyl(gloss(o.color), 0.014, 0.1, -0.12, 0.014, 0, { rz: -PI / 2, seg: 6, r2: 0.012 }); k.cyl(chrome(), 0.003, 0.13, -0.02, 0.014, 0, { rz: -PI / 2, seg: 5 }); }, false);
export const wrench = o => make('wrench', [0.22, 0.008, 0.04], o, {}, k => { const C = chrome(); k.box(C, 0.16, 0.007, 0.016, 0, 0, 0); for (const [x, s] of [[-0.09, 1], [0.09, -1]]) { k.torus(C, 0.012, 0.004, x, 0.0035, 0, { rx: PI / 2, seg: 3, rseg: 10, arc: PI * 1.5, rz: s > 0 ? PI * 0.75 : -PI * 0.25 }); } }, false);
export const pliers = o => make('pliers', [0.2, 0.015, 0.05], o, {}, k => { for (const s of [-1, 1]) { k.box(chrome(), 0.06, 0.008, 0.008, 0.07, 0.004, s * 0.003, { ry: -s * 0.05 }); k.rbox(gloss(0xc23a2a), 0.12, 0.012, 0.014, 0.005, -0.04, 0, s * 0.014, { ry: s * 0.18, seg: 1 }); } k.cyl(chrome(), 0.007, 0.014, 0.03, 0, 0, { seg: 8 }); }, false);
export const tapeMeasure = o => make('tapeMeasure', [0.08, 0.08, 0.04], o, { out: 0 }, (k, o) => { k.rbox(gloss(0xd9a514), 0.075, 0.075, 0.04, 0.02, 0, 0, 0, { seg: 1 }); k.rbox(rough(0x1c1c1e), 0.05, 0.05, 0.042, 0.02, 0, 0.012, 0, { seg: 1 }); k.box(rough(0x1c1c1e), 0.02, 0.012, 0.03, -0.03, 0.06, 0); if (o.out > 0) dq(k, 'level', [0, 0, 1, 0.5], o.out, 0.025, 0.04 + o.out / 2, 0.002, 0, FLAT); else k.box(metal('dark'), 0.004, 0.012, 0.026, 0.04, 0.003, 0); });
export const level = o => make('level', [0.6, 0.06, 0.03], o, { length: 0.6 }, (k, o) => { const L = o.length; k.box(gloss(0x2a6fb0), L, 0.06, 0.025, 0, 0, 0); k.box(metal('steel'), L, 0.004, 0.026, 0, 0.0, 0); k.box(metal('steel'), L, 0.004, 0.026, 0, 0.056, 0); dq(k, 'level', [0.2, 0.5, 0.8, 1], 0.07, 0.03, 0, 0.03, 0.0128); dq(k, 'level', [0.2, 0.5, 0.8, 1], 0.05, 0.022, L * 0.36, 0.03, 0.0128, { rz: PI / 2 }); }, false);
export const drill = o => make('drill', [0.22, 0.26, 0.08], o, { color: 0x2f6fa8 }, (k, o) => {
  const B = gloss(o.color), D = gloss(0x1c1d1f); k.rbox(D, 0.1, 0.08, 0.08, 0.015, -0.01, 0, 0, { seg: 1 });
  k.rbox(D, 0.045, 0.13, 0.04, 0.015, 0, 0.07, 0, { seg: 1, rz: 0.15 }); k.rbox(B, 0.18, 0.065, 0.06, 0.025, 0.01, 0.19, 0, { seg: 1 });
  k.cyl(D, 0.022, 0.04, 0.1, 0.222, 0, { rz: -PI / 2, seg: 10 }); k.cyl(metal('dark'), 0.017, 0.035, 0.14, 0.222, 0, { rz: -PI / 2, r2: 0.012, seg: 8 }); k.cyl(chrome(), 0.003, 0.05, 0.175, 0.222, 0, { rz: -PI / 2, seg: 4 });
  k.rbox(rough(0x1c1d1f), 0.015, 0.03, 0.02, 0.006, 0.035, 0.14, 0, { seg: 1 });
});
export const circularSaw = o => make('circularSaw', [0.36, 0.22, 0.24], o, { color: 0xd9a514 }, (k, o) => { const B = gloss(o.color), D = gloss(0x1c1d1f); k.box(metal('steel'), 0.34, 0.006, 0.2, 0, 0, 0); k.cyl(B, 0.105, 0.04, 0, 0.1, -0.04, { rx: PI / 2, seg: 18 }); k.cyl(metal('steel'), 0.092, 0.002, 0, 0.09, -0.065, { rx: PI / 2, seg: 18 }); k.cyl(D, 0.05, 0.11, 0, 0.12, 0.0, { rx: -PI / 2, seg: 10 }); k.tube(D, [[-0.08, 0.13, 0.05], [-0.03, 0.22, 0.05], [0.05, 0.2, 0.05]], 0.016, { seg: 6, steps: 8 }); });
export const handSaw = o => make('handSaw', [0.6, 0.012, 0.15], o, {}, k => { k.extrude(metal('steel'), [[0, 0.02], [0.45, 0.0], [0.45, 0.04], [0, 0.12]], 0.001, -0.08, 0.004, -0.06, { rx: PI / 2 }); k.extrude(gloss(0xa3302a), [[0, 0], [0.12, 0], [0.12, 0.12], [0.03, 0.12]], 0.022, -0.2, 0.006, -0.065, { rx: PI / 2, holes: [[[0.03, 0.03], [0.09, 0.03], [0.09, 0.09], [0.05, 0.09]]] }); }, false);
export const nailGun = o => make('nailGun', [0.4, 0.32, 0.08], o, { color: 0xc23a2a }, (k, o) => { const B = gloss(o.color), D = gloss(0x1c1d1f); k.rbox(B, 0.22, 0.1, 0.06, 0.02, 0.05, 0.2, 0, { seg: 1 }); k.rbox(D, 0.035, 0.18, 0.035, 0.012, -0.03, 0.03, 0, { seg: 1, rz: 0.35 }); k.box(metal('dark'), 0.04, 0.2, 0.025, 0.15, 0.0, 0); k.box(metal('steel'), 0.24, 0.03, 0.02, 0.03, 0.03, 0, { rz: -0.35 }); k.cyl(D, 0.01, 0.06, -0.09, 0.0, 0, { rz: 0.35, seg: 6 }); });
export const toolbox = o => make('toolbox', [0.5, 0.25, 0.24], o, { color: 0xa3302a }, (k, o) => { const B = gloss(o.color); k.rbox(B, 0.5, 0.18, 0.24, 0.015, 0, 0, 0, { seg: 1 }); k.rbox({ ...B, c: shade(o.color, 0.9) }, 0.5, 0.05, 0.24, 0.015, 0, 0.18, 0, { seg: 1 }); k.tube(rough(0x1c1d1f), [[-0.12, 0.23, 0], [-0.1, 0.27, 0], [0.1, 0.27, 0], [0.12, 0.23, 0]], 0.012, { seg: 5, steps: 8 }); for (const sx of [-1, 1]) k.box(chrome(), 0.03, 0.04, 0.01, sx * 0.18, 0.16, 0.122); });
export const utilityKnife = o => make('utilityKnife', [0.16, 0.02, 0.03], o, {}, k => { k.rbox(gloss(0xd9a514), 0.14, 0.018, 0.026, 0.008, -0.01, 0, 0, { seg: 1 }); k.extrude(chrome(), [[0, 0], [0.025, 0], [0.012, 0.012], [0, 0.012]], 0.0015, 0.06, 0.003, 0, { rx: PI / 2 }); }, false);
export const speedSquare = o => make('speedSquare', [0.18, 0.02, 0.18], o, {}, k => k.extrude(metal('steel'), [[0, 0], [0.178, 0], [0, 0.178]], 0.004, -0.06, 0.002, 0.06, { rx: -PI / 2, holes: [[[0.03, 0.03], [0.1, 0.03], [0.03, 0.1]]] }), false);
export const safetyGlasses = o => make('safetyGlasses', [0.15, 0.05, 0.16], o, {}, k => { k.rbox(glass(0xe6eef2), 0.15, 0.045, 0.008, 0.012, 0, 0.0, 0.07, { seg: 1 }); for (const sx of [-1, 1]) k.box(gloss(0x232427), 0.006, 0.012, 0.15, sx * 0.072, 0.03, 0); }, false);
export const hardHat = o => make('hardHat', [0.27, 0.16, 0.32], o, { color: 0xd9a514 }, (k, o) => { const S = gloss(o.color); k.sphere(S, 0.12, 0, 0.02, -0.005, { seg: 12, half: true, sz: 1.2, sy: 1.15 }); k.lathe(S, [[0.001, 0.0], [0.13, 0.0], [0.135, 0.012], [0.12, 0.02]], 0, 0, 0.02, { seg: 14, sz: 1.2 }); k.box(S, 0.02, 0.012, 0.22, 0, 0.135, -0.01); }, 'round');
export const workGloves = o => make('workGloves', [0.2, 0.03, 0.2], o, { color: 0xc9a66b }, (k, o) => { for (const s of [-1, 1]) { const g = k.part(null, s * 0.045, 0, s * 0.01, false); g.g.rotation.y = s * 0.3; g.rbox(leather(o.color === 0xc9a66b ? 'tan' : 'black'), 0.09, 0.025, 0.12, 0.012, 0, 0, 0, { seg: 1 }); for (let i = 0; i < 4; i++) g.box(leather('tan'), 0.017, 0.016, 0.07, -0.03 + i * 0.02, 0.003, 0.085, { ry: (i - 1.5) * 0.06 }); g.box(fabric(0x8f6a3a), 0.095, 0.024, 0.04, 0, 0, -0.07); } });
/** box of nails or screws (label printed) */
export const nailBox = o => make('nailBox', [0.12, 0.08, 0.08], o, {}, k => { k.box(paint(0xb9a27a), 0.12, 0.08, 0.08, 0, 0, 0); dq(k, 'nails', [0, 0, 1, 1], 0.075, 0.075, 0, 0.04, 0.0402); });
export const extensionCord = o => make('extensionCord', [0.34, 0.06, 0.34], o, { color: 0xd9701f }, (k, o) => { for (let i = 0; i < 3; i++) k.torus(gloss(o.color), 0.13 + i * 0.01, 0.006, 0, 0.008 + i * 0.012, 0, { rx: PI / 2, seg: 3, rseg: 16 }); k.rbox(gloss(o.color), 0.05, 0.03, 0.04, 0.01, 0.14, 0, 0.04, { seg: 1 }); }, 'round');
export const flashlight = o => make('flashlight', [0.25, 0.05, 0.05], o, {}, k => { k.cyl(metal('dark'), 0.017, 0.18, -0.12, 0.022, 0, { rz: -PI / 2, seg: 10 }); k.cyl(metal('dark'), 0.017, 0.05, 0.06, 0.022, 0, { rz: -PI / 2, r2: 0.024, seg: 10 }); k.cyl(glass(), 0.023, 0.002, 0.11, 0.022, 0, { rz: -PI / 2, seg: 10 }); }, false);
export const multimeter = o => make('multimeter', [0.09, 0.05, 0.18], o, {}, k => { k.rbox(gloss(0xd9a514), 0.09, 0.045, 0.18, 0.014, 0, 0, 0, { seg: 1 }); k.box(gloss(0x232427), 0.075, 0.004, 0.16, 0, 0.044, 0); dq(k, 'lcd', [0, 0.5, 1, 1], 0.06, 0.03, 0, 0.0485, -0.05, FLAT); k.cyl(gloss(0x3a3c40), 0.022, 0.006, 0, 0.044, 0.02, { seg: 10 }); for (const [x, c] of [[-0.025, 0xa3302a], [0.0, 0x1c1c1e], [0.025, 0x1c1c1e]]) k.cyl(gloss(c), 0.004, 0.004, x, 0.046, 0.065, { seg: 6 }); });
export const voltageTester = o => make('voltageTester', [0.16, 0.025, 0.025], o, {}, k => { k.rbox(gloss(0xd9a514), 0.11, 0.022, 0.022, 0.01, -0.02, 0, 0, { seg: 1 }); k.cyl(gloss(0x232427), 0.008, 0.05, 0.035, 0.011, 0, { rz: -PI / 2, r2: 0.003, seg: 6 }); k.box(any(M.glow, 0x5fd17a), 0.012, 0.002, 0.01, 0.0, 0.0225, 0); }, false);
export const cableRoll = o => make('cableRoll', [0.3, 0.12, 0.3], o, { color: 0xe9e2c4 }, (k, o) => { k.cyl(paint(0xd9c9a0), 0.15, 0.12, 0, 0, 0, { seg: 16 }); k.cyl(gloss(o.color), 0.152, 0.08, 0, 0.02, 0, { seg: 16, open: true }); k.cyl(rough(0x2a2a2c), 0.05, 0.121, 0, 0, 0, { seg: 10 }); }, 'round');
/** wall receptacle (duplex outlet). origin: wall plane, centered */
export const outlet = o => make('outlet', [0.07, 0.115, 0.01], o, { box: false }, (k, o) => { if (o.box) k.box(gloss(0x2f6fa8), 0.06, 0.09, 0.07, 0, -0.045, -0.06); k.rbox(gloss(0xf1efe9), 0.07, 0.115, 0.006, 0.004, 0, -0.0575, 0.003, { seg: 1 }); dq(k, 'outlet', [0.2, 0, 0.8, 1], 0.04, 0.075, 0, 0, 0.0062); }, false);
export const lightSwitch = o => make('lightSwitch', [0.07, 0.115, 0.012], o, { on: true }, (k, o) => { k.rbox(gloss(0xf1efe9), 0.07, 0.115, 0.006, 0.004, 0, -0.0575, 0.003, { seg: 1 }); k.box(gloss(0xf1efe9), 0.012, 0.025, 0.008, 0, -0.0125, 0.006, { rx: o.on ? -0.25 : 0.25 }); }, false);
/** open electrical box (blue plastic) for rough-in, origin at its back center */
export const junctionBox = o => make('junctionBox', [0.06, 0.09, 0.07], o, {}, k => { const B = gloss(0x2f6fa8); k.box(B, 0.06, 0.09, 0.004, 0, -0.045, 0.002); for (const sx of [-1, 1]) k.box(B, 0.004, 0.09, 0.07, sx * 0.028, -0.045, 0.035); for (const sy of [-1, 1]) k.box(B, 0.06, 0.004, 0.07, 0, sy * 0.043 - 0.002, 0.035); }, false);
export const breakerPanel = o => make('breakerPanel', [0.36, 0.6, 0.1], o, { open: true }, (k, o) => { const G = gloss(0x9a9c9a); k.box(G, 0.36, 0.6, 0.1, 0, -0.3, 0.05); k.box(gloss(0x232427), 0.22, 0.5, 0.004, 0, -0.25, 0.1); for (let i = 0; i < 10; i++) for (const sx of [-1, 1]) dq(k, 'breaker', sx < 0 ? [0, 0.5, 0.5, 1] : [0.5, 0, 1, 0.5], 0.1, 0.04, sx * 0.055, 0.2 - i * 0.045, 0.1025); if (o.open) { const d = k.part('door', -0.18, -0.6, 0.1, true); d.g.rotation.y = -1.7; d.box(G, 0.36, 0.6, 0.01, 0.18, 0, 0.005); } }, false);
export const wireNuts = o => make('wireNuts', [0.06, 0.02, 0.04], o, {}, k => { for (const [x, c] of [[-0.018, 0xd9a514], [0, 0xa3302a], [0.018, 0xe6c84a]]) k.cyl(gloss(c), 0.007, 0.02, x, 0, 0, { r2: 0.004, seg: 6 }); });
/** dimensional lumber at true size. size: '1x4'|'2x4'|'2x6'|'2x8'|'2x10'|'2x12'|'4x4'; length m (default 8 ft); lies flat along X, or standing: true */
const NOMINAL = { '1x4': [0.75, 3.5], '1x6': [0.75, 5.5], '2x4': [1.5, 3.5], '2x6': [1.5, 5.5], '2x8': [1.5, 7.25], '2x10': [1.5, 9.25], '2x12': [1.5, 11.25], '4x4': [3.5, 3.5], '6x6': [5.5, 5.5] };
export function lumber(o) {
  o = up(o, { size: '2x4', length: 2.4384, standing: false, wood: 'pine', edge: false });
  const [t, w] = (NOMINAL[o.size] || NOMINAL['2x4']).map(v => v * 0.0254), L = o.length;
  const sz = o.standing ? [w, L, t] : o.edge ? [L, w, t] : [L, t, w];
  return make('lumber', sz, o, {}, (k, o2, R) => {
    const W = wood(o.wood), c = shade(W.c, 0.92 + R() * 0.12), e = 0.002;
    if (o.standing) k.rbox(W, w, L, t, e, 0, 0, 0, { seg: 1, c, grain: 1 }); else if (o.edge) k.rbox(W, L, w, t, e, 0, 0, 0, { seg: 1, c, grain: 0 }); else k.rbox(W, L, t, w, e, 0, 0, 0, { seg: 1, c, grain: 0 });
    // end grain: darker caps
    const ec = shade(c, 0.78);
    if (o.standing) k.box(W, w - 0.002, 0.001, t - 0.002, 0, L, 0, { c: ec }); else for (const sx of [-1, 1]) k.box(W, 0.001, (o.edge ? w : t) - 0.002, (o.edge ? t : w) - 0.002, sx * L / 2, 0.001, 0, { c: ec });
  });
}
/** 4 x 8 ft sheet goods lying flat. kind: 'plywood' | 'osb' | 'drywall'; thickness m */
export function sheetGood(o) {
  o = up(o, { kind: 'plywood', thickness: null });
  const t = o.thickness ?? (o.kind === 'drywall' ? 0.0127 : 0.0183);
  return make(o.kind, [2.4384, t, 1.2192], o, {}, k => {
    const S = o.kind === 'osb' ? texSpec('osb', drawOSB, 0xffffff, [0.6, 0.6]) : o.kind === 'drywall' ? paint(0xe9e7e2) : wood('ply');
    k.box(S, 2.4384, t, 1.2192, 0, 0, 0, { grain: 0 });
    if (o.kind === 'drywall') k.box(paint(0xcfc6b0), 2.4384, 0.001, 1.2192, 0, 0, 0);
  });
}
function drawOSB(c, w, h) { c.fillStyle = '#c4a36e'; c.fillRect(0, 0, w, h); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 900; i++) { const v = 150 + R() * 70 | 0; c.fillStyle = `rgba(${v},${v * 0.78 | 0},${v * 0.5 | 0},0.85)`; c.save(); c.translate(R() * w, R() * h); c.rotate(R() * 6.3); c.fillRect(-12, -3, 24 + R() * 12, 6); c.restore(); } }
const _texSpec = {};
function texSpec(key, draw, c, uv) { if (!_texSpec[key]) _texSpec[key] = new THREE.MeshLambertMaterial({ map: canvasTexture('f-p-' + key, draw, { size: 256 }), vertexColors: true }); return { m: _texSpec[key], c, uv }; }
export const cinderBlock = o => make('cinderBlock', [0.397, 0.194, 0.194], o, {}, k => { const S = stone('concrete'); k.box(S, 0.397, 0.194, 0.035, 0, 0, 0.0795); k.box(S, 0.397, 0.194, 0.035, 0, 0, -0.0795); for (const x of [-0.18, 0, 0.18]) k.box(S, 0.035, 0.194, 0.124, x, 0, 0); });
export const sandbag = o => make('sandbag', [0.6, 0.15, 0.35], o, {}, k => k.rbox(fabric(0xb9a27a), 0.6, 0.15, 0.35, 0.06, 0, 0, 0, { seg: 1, mx: 2, mz: 2, bulge: { py: 0.03 } }));
export const stake = o => make('stake', [0.04, 0.6, 0.04], o, { flag: true }, (k, o) => { k.box(wood('pine'), 0.038, 0.55, 0.038, 0, 0, 0, { grain: 1 }); k.extrude(wood('pine'), [[0, 0], [0.019, 0.05], [-0.019, 0.05]], 0.038, 0, -0.05, 0, {}); if (o.flag) { k.box(paint(0xe0408a), 0.04, 0.03, 0.039, 0, 0.5, 0); k.plane({ ...paint(0xe0408a), m: M.leaf }, 0.1, 0.02, 0.06, 0.53, 0.02, { rz: -0.3 }); } });
export const stringLine = o => make('stringLine', [1, 0.004, 0.004], o, { length: 1, color: 0xe0408a }, (k, o) => k.cyl(paint(o.color), 0.0012, o.length, -o.length / 2, 0.002, 0, { rz: -PI / 2, seg: 3 }), false);
export const shovel = o => make('shovel', [1.45, 0.05, 0.25], o, {}, k => { k.cyl(wood('honey'), 0.016, 1.15, -0.72, 0.025, 0, { rz: -PI / 2, seg: 6 }); k.tube(rough(0x1c1c1e), [[-0.72, 0.025, -0.06], [-0.78, 0.025, 0], [-0.72, 0.025, 0.06]], 0.01, { seg: 4, steps: 6 }); k.extrude(metal('dark'), [[0, -0.11], [0.2, -0.1], [0.3, 0], [0.2, 0.1], [0, 0.11]], 0.004, 0.43, 0.025, 0, { rx: PI / 2 }); }, false);
export const wheelbarrow = o => make('wheelbarrow', [0.68, 0.62, 1.5], o, { color: 0x2f5f8f }, (k, o) => {
  const B = gloss(o.color), D = metal('dark');
  k.tbox(B, 0.42, 0.6, 0.66, 0.86, 0.3, 0, 0.3, -0.05); k.box(rough(0x3a3a3a), 0.6, 0.004, 0.8, 0, 0.598, -0.05);
  k.cyl(rough(0x1c1c1e), 0.2, 0.09, -0.045, 0.2, 0.6, { rz: -PI / 2, seg: 16 }); k.cyl(D, 0.06, 0.1, -0.05, 0.2, 0.6, { rz: -PI / 2, seg: 8 });
  for (const sx of [-1, 1]) { k.bar(D, 0.016, [sx * 0.08, 0.2, 0.6], [sx * 0.26, 0.42, -0.75], { seg: 6 }); k.bar(D, 0.012, [sx * 0.2, 0.0, -0.3], [sx * 0.22, 0.34, -0.25], { seg: 5 }); k.cyl(rough(0x1c1c1e), 0.02, 0.13, sx * 0.26, 0.42, -0.75, { rx: PI / 2 - 0.13, seg: 6 }); }
});
export const bucket = o => make('bucket', [0.3, 0.38, 0.3], o, { color: 0xe6e2d6, fill: 0, fillColor: 0x8a8a84 }, (k, o) => { const S = gloss(o.color); k.cyl(S, 0.13, 0.36, 0, 0, 0, { r2: 0.15, seg: 14, open: true }); k.cyl(S, 0.13, 0.004, 0, 0, 0, { seg: 14 }); k.torus(S, 0.152, 0.006, 0, 0.36, 0, { rx: PI / 2, seg: 4, rseg: 14 }); k.torus(metal('steel'), 0.15, 0.003, 0, 0.36, 0, { seg: 3, rseg: 12, arc: PI }); if (o.fill > 0) k.cyl(rough(o.fillColor), 0.13 + 0.02 * o.fill, 0.004, 0, 0.36 * o.fill, 0, { seg: 14 }); }, 'round');

// =============================== MEDICAL ===============================
export const stethoscope = o => make('stethoscope', [0.3, 0.03, 0.35], o, {}, k => { const T = gloss(0x2a2b2d); k.tube(T, [[-0.06, 0.01, -0.15], [-0.08, 0.01, 0.0], [0.0, 0.01, 0.12], [0.08, 0.01, 0.02], [0.06, 0.01, -0.15]], 0.004, { seg: 4, steps: 20 }); k.tube(T, [[0.0, 0.01, 0.12], [0.06, 0.01, 0.17]], 0.004, { seg: 4, steps: 4 }); k.cyl(chrome(), 0.022, 0.012, 0.07, 0.0, 0.18, { seg: 12 }); for (const sx of [-1, 1]) k.sphere(gloss(0x1c1c1e), 0.007, sx * 0.06, 0.008, -0.155, { seg: 6 }); }, false);
export const pillBottle = o => make('pillBottle', [0.045, 0.085, 0.045], o, {}, k => { k.cyl(any(M.glass, 0xd98a3a), 0.02, 0.07, 0, 0, 0, { seg: 10 }); k.cyl(gloss(0xf4f4f0), 0.022, 0.016, 0, 0.07, 0, { seg: 10 }); const r = decalAtlas.region('pill'), g = new THREE.CylinderGeometry(0.0205, 0.0205, 0.04, 10, 1, true, -0.9, 1.8), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, r[0] + (r[2] - r[0]) * uv.getX(i), r[1] + (r[3] - r[1]) * uv.getY(i)); k.add({ m: M.decal, c: 0xffffff }, g, 0, 0.035, 0, { keepUV: true }); }, 'round');
export const syringe = o => make('syringe', [0.14, 0.015, 0.015], o, {}, k => { k.cyl(glass(), 0.006, 0.07, -0.04, 0.007, 0, { rz: -PI / 2, seg: 8 }); k.cyl(gloss(0xf4f4f0), 0.005, 0.05, -0.075, 0.007, 0, { rz: -PI / 2, seg: 6 }); k.box(gloss(0xf4f4f0), 0.003, 0.014, 0.014, -0.075, 0.0, 0); k.cyl(chrome(), 0.0005, 0.03, 0.03, 0.007, 0, { rz: -PI / 2, seg: 3 }); }, false);
export const scalpel = o => make('scalpel', [0.16, 0.006, 0.012], o, {}, k => { k.box(chrome(), 0.12, 0.004, 0.01, -0.02, 0, 0); k.extrude(chrome(), [[0, 0], [0.03, 0.002], [0.035, 0.008], [0, 0.008]], 0.0008, 0.04, 0.003, -0.004, { rx: PI / 2 }); }, false);
export const forceps = o => make('forceps', [0.14, 0.008, 0.02], o, {}, k => { for (const s of [-1, 1]) k.box(chrome(), 0.14, 0.003, 0.004, 0, 0.002, s * 0.004, { ry: s * 0.04 }); }, false);
export const suturePack = o => make('suturePack', [0.06, 0.004, 0.12], o, {}, k => { k.box(paint(0xeef1f4), 0.06, 0.003, 0.12, 0, 0, 0); dq(k, 'suture', [0, 0, 1, 1], 0.058, 0.058, 0, 0.0032, -0.025, FLAT); }, false);
export const gauzePad = o => make('gauzePad', [0.1, 0.006, 0.1], o, {}, k => k.rbox(fabric('white'), 0.1, 0.006, 0.1, 0.002, 0, 0, 0, { seg: 1 }), false);
export const gloveBox = o => make('gloveBox', [0.125, 0.065, 0.24], o, {}, k => { k.box(paint(0x5a8fc0), 0.125, 0.065, 0.24, 0, 0, 0); dq(k, 'gloves', [0, 0, 1, 1], 0.06, 0.06, 0, 0.0326, 0.1202); k.rbox(paint(0x7fa6d4), 0.05, 0.02, 0.03, 0.01, 0, 0.06, 0); });
export const thermometer = o => make('thermometer', [0.16, 0.025, 0.04], o, {}, k => { k.rbox(gloss(0xf4f4f0), 0.15, 0.022, 0.035, 0.01, 0, 0, 0, { seg: 1 }); dq(k, 'thermo', [0, 0.5, 1, 1], 0.04, 0.02, -0.02, 0.0225, 0, FLAT); k.cyl(chrome(), 0.004, 0.02, 0.075, 0.011, 0, { rz: -PI / 2, seg: 6 }); }, false);
export const otoscope = o => make('otoscope', [0.03, 0.2, 0.06], o, {}, k => { k.cyl(metal('dark'), 0.014, 0.12, 0, 0, 0, { seg: 8 }); k.rbox(gloss(0x232427), 0.03, 0.04, 0.04, 0.008, 0, 0.12, 0, { seg: 1 }); k.cyl(gloss(0x232427), 0.008, 0.05, 0, 0.14, 0.02, { rx: PI / 2, r2: 0.004, seg: 8 }); }, 'round');
export const bpCuff = o => make('bpCuff', [0.3, 0.04, 0.2], o, {}, k => { k.rbox(fabric('navy'), 0.25, 0.012, 0.14, 0.01, 0, 0, 0, { seg: 1 }); k.cyl(gloss(0xe6e6e0), 0.035, 0.02, 0.12, 0, 0.06, { seg: 12 }); k.sphere(gloss(0x2a2a2a), 0.03, -0.08, 0.025, 0.08, { seg: 8, sz: 1.3 }); k.tube(gloss(0x2a2a2a), [[0, 0.012, 0.07], [-0.05, 0.02, 0.09], [-0.08, 0.025, 0.08]], 0.003, { seg: 3, steps: 6 }); });
export const ivBag = o => make('ivBag', [0.12, 0.22, 0.04], o, {}, k => { k.rbox(glass(0xdfeef4), 0.12, 0.2, 0.035, 0.02, 0, 0.02, 0, { seg: 1, mx: 1, my: 2, bulge: { pz: 0.01, nz: 0.01 } }); k.rbox(paint(0xe7f0f2), 0.122, 0.12, 0.037, 0.02, 0, 0.02, 0, { seg: 1 }); k.cyl(paint(0xdfe8ea), 0.006, 0.02, 0, 0.0, 0, { seg: 5 }); }, false);
export const surgicalMask = o => make('surgicalMask', [0.17, 0.01, 0.095], o, { color: 0x8fb8d4 }, (k, o) => { k.rbox(fabric(o.color), 0.17, 0.008, 0.095, 0.004, 0, 0, 0, { seg: 1 }); for (const z of [-0.025, 0, 0.025]) k.box(fabric(shade(o.color, 0.85)), 0.17, 0.0005, 0.004, 0, 0.008, z); }, false);
export const medicalChart = o => clipboard(o);

// =============================== SPORTS / LEISURE ===============================
export const golfBall = o => make('golfBall', [0.0427, 0.0427, 0.0427], o, {}, k => k.sphere(gloss(0xf4f4f0), 0.02135, 0, 0.02135, 0, { seg: 10 }), 'round');
export const golfTee = o => make('golfTee', [0.012, 0.054, 0.012], o, { color: 0xe6e2d6 }, (k, o) => k.lathe(paint(o.color), [[0.001, 0], [0.002, 0.004], [0.003, 0.045], [0.006, 0.05], [0.006, 0.054], [0.001, 0.052]], 0, 0, 0, { seg: 6 }), false);
/** golf club lying flat along X (grip at -X). kind: 'putter' | 'iron' | 'driver' */
export const golfClub = o => make('golfClub', [0.95, 0.06, 0.12], o, { kind: 'putter' }, (k, o) => {
  k.cyl(chrome(), 0.006, 0.64, -0.2, 0.03, 0, { rz: -PI / 2, r2: 0.0045, seg: 6 }); k.cyl(rough(0x1c1c1e), 0.011, 0.27, -0.47, 0.03, 0, { rz: -PI / 2, r2: 0.0085, seg: 8 });
  if (o.kind === 'driver') k.sphere(gloss(0x1c1c1e), 0.05, 0.46, 0.03, 0.03, { seg: 10, sy: 0.6, sz: 1.1 });
  else if (o.kind === 'iron') k.extrude(chrome(), [[0, 0], [0.075, 0.005], [0.07, 0.045], [0.01, 0.03]], 0.02, 0.44, 0.03, 0.01, { rx: PI / 2, rz: 0 });
  else k.rbox(chrome(), 0.03, 0.025, 0.11, 0.008, 0.45, 0.018, 0.03, { seg: 1 });
}, false);
/** putting cup with flagstick. origin at the hole on the ground */
export const flagstick = o => make('flagstick', [0.3, 2.13, 0.11], o, { color: 0xd94a3a, number: null }, (k, o) => { k.cyl(rough(0x1c1c1e), 0.054, 0.002, 0, 0.001, 0, { seg: 14 }); k.cyl(paint(0xf2f0ea), 0.009, 2.13, 0, 0, 0, { seg: 6 }); k.plane({ ...paint(o.color), m: M.leaf }, 0.36, 0.25, 0.18, 1.98, 0); }, false);
export const baseball = o => make('baseball', [0.074, 0.074, 0.074], o, {}, k => { k.sphere(gloss(0xf2efe6), 0.037, 0, 0.037, 0, { seg: 10 }); k.torus(paint(0xc23a2a), 0.0372, 0.0012, 0, 0.037, 0, { seg: 3, rseg: 16, ry: 0.5, rx: 0.9 }); }, 'round');
export const softball = o => make('softball', [0.097, 0.097, 0.097], o, {}, k => { k.sphere(gloss(0xe6e84a), 0.0485, 0, 0.0485, 0, { seg: 10 }); k.torus(paint(0xc23a2a), 0.0487, 0.0014, 0, 0.0485, 0, { seg: 3, rseg: 16, ry: 0.5, rx: 0.9 }); }, 'round');
export const bat = o => make('bat', [0.86, 0.07, 0.07], o, { metal: true }, (k, o) => { k.lathe(o.metal ? metal('dark') : wood('honey'), [[0.001, 0], [0.03, 0.005], [0.03, 0.06], [0.014, 0.55], [0.012, 0.82], [0.02, 0.84], [0.001, 0.86]], 0.43, 0.033, 0, { seg: 10, rz: PI / 2 }); }, false);
export const baseballGlove = o => make('baseballGlove', [0.25, 0.1, 0.28], o, {}, k => { const L = leather('tan'); k.sphere(L, 0.12, 0, 0.0, 0, { seg: 10, half: true, sy: 0.6, sz: 1.1 }); for (let i = 0; i < 4; i++) k.box(L, 0.043, 0.04, 0.12, -0.07 + i * 0.045, 0, 0.12, { ry: (i - 1.5) * 0.08 }); k.box(L, 0.05, 0.04, 0.1, 0.13, 0, 0.02, { ry: -0.8 }); }, 'round');
export const soccerBall = o => make('soccerBall', [0.22, 0.22, 0.22], o, {}, k => { k.add(gloss(0xf4f4f0), new THREE.IcosahedronGeometry(0.11, 1), 0, 0.11, 0); for (const v of [[0, 1, 0], [0.9, 0.3, 0.3], [-0.6, 0.3, 0.75], [-0.4, -0.2, -0.9], [0.3, -0.8, 0.5], [0.2, 0.6, -0.75]]) { const l = Math.hypot(...v), n = v.map(a => a / l); k.cyl(gloss(0x1c1c1e), 0.032, 0.004, n[0] * 0.105, 0.11 + n[1] * 0.105, n[2] * 0.105, { seg: 5, ...rotTo(n) }); } }, 'round');
function rotTo(n) { const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...n)), e = new THREE.Euler().setFromQuaternion(q, 'YXZ'); return { rx: e.x, ry: e.y, rz: e.z }; }
export const dumbbell = o => make('dumbbell', [0.3, 0.1, 0.1], o, { kg: 10 }, (k, o) => { const r = 0.035 + o.kg * 0.0015; k.cyl(chrome(), 0.014, 0.14, -0.07, r, 0, { rz: -PI / 2, seg: 8 }); for (const sx of [-1, 1]) k.cyl(rough(0x232427), r, 0.07, sx > 0 ? 0.07 : -0.14, r, 0, { rz: -PI / 2, seg: 6 }); }, false);
export const kettlebell = o => make('kettlebell', [0.2, 0.28, 0.2], o, {}, k => { k.sphere(rough(0x232427), 0.1, 0, 0.1, 0, { seg: 10 }); k.torus(rough(0x232427), 0.065, 0.016, 0, 0.19, 0, { seg: 5, rseg: 12, arc: PI }); }, 'round');
export const waterBottle = o => make('waterBottle', [0.075, 0.25, 0.075], o, { color: 0x2f6fa8 }, (k, o) => { k.cyl(metal(o.color === 0x2f6fa8 ? 'blue' : 'steel'), 0.036, 0.21, 0, 0, 0, { seg: 12 }); k.cyl(rough(0x232427), 0.025, 0.04, 0, 0.21, 0, { seg: 10 }); k.torus(rough(0x232427), 0.015, 0.004, 0, 0.255, 0, { seg: 3, rseg: 8 }); }, 'round');
export const towel = o => make('towel', [0.35, 0.04, 0.25], o, { color: 0xe8e0cf }, (k, o) => k.rbox(fabric(o.color), 0.35, 0.04, 0.25, 0.012, 0, 0, 0, { seg: 1 }));
export const tennisBall = o => make('tennisBall', [0.067, 0.067, 0.067], o, {}, k => { k.sphere(rough(0xd4e04a), 0.0335, 0, 0.0335, 0, { seg: 10 }); k.torus(paint(0xf4f4f0), 0.0337, 0.0012, 0, 0.0335, 0, { seg: 3, rseg: 16, ry: 0.5, rx: 0.9 }); }, 'round');
export const guitarPick = o => make('guitarPick', [0.03, 0.001, 0.03], o, {}, k => k.extrude(gloss(0xd9701f), [[0, -0.015], [0.013, 0.01], [-0.013, 0.01]], 0.0008, 0, 0.0004, 0, { rx: -PI / 2 }), false);

// =============================== PET ===============================
export const dogBed = o => make('dogBed', [0.9, 0.22, 0.7], o, { color: 'brown' }, (k, o) => { const F = fabric(o.color); k.rbox(F, 0.9, 0.08, 0.7, 0.04, 0, 0, 0, { seg: 1 }); k.tube(F, [[-0.33, 0.12, 0.25], [-0.36, 0.12, -0.2], [0, 0.12, -0.27], [0.36, 0.12, -0.2], [0.33, 0.12, 0.25]], 0.075, { seg: 6, steps: 12 }); k.rbox(fabric('cream'), 0.62, 0.04, 0.45, 0.03, 0, 0.06, 0.04, { seg: 1, mx: 2, mz: 2, bulge: { py: 0.012 } }); });
export const petBowl = o => make('petBowl', [0.2, 0.06, 0.2], o, { color: 0xcdd1d5, food: true }, (k, o) => { k.lathe(metal('steel'), [[0.001, 0], [0.1, 0], [0.095, 0.01], [0.075, 0.055], [0.07, 0.055], [0.06, 0.008], [0.001, 0.008]], 0, 0, 0, { seg: 12 }); if (o.food) for (let i = 0; i < 8; i++) k.sphere(rough(0x8a5a2a), 0.012, Math.cos(i * 2.4) * (0.01 + i * 0.003), 0.02, Math.sin(i * 2.4) * (0.01 + i * 0.003), { seg: 4 }); }, 'round');
export const leash = o => make('leash', [0.3, 0.02, 0.3], o, { color: 0xa3302a }, (k, o) => { const pts = []; for (let i = 0; i <= 10; i++) { const a = i * 0.9; pts.push([Math.cos(a) * (0.12 - i * 0.006), 0.005 + i * 0.001, Math.sin(a) * (0.12 - i * 0.006)]); } k.tube(paint(o.color), pts, 0.006, { seg: 3, steps: 24 }); k.cyl(chrome(), 0.008, 0.03, 0.04, 0.005, 0, { rz: -PI / 2, seg: 6 }); }, false);
export const chewToy = o => make('chewToy', [0.14, 0.04, 0.04], o, {}, k => { k.cyl(rough(0x2f8fa8), 0.012, 0.1, -0.05, 0.02, 0, { rz: -PI / 2, seg: 6 }); for (const sx of [-1, 1]) k.sphere(rough(0x2f8fa8), 0.02, sx * 0.055, 0.02, 0, { seg: 6 }); });
export const kibbleBag = o => make('kibbleBag', [0.32, 0.5, 0.14], o, {}, k => { k.rbox(gloss(0x3f6a3a), 0.32, 0.48, 0.14, 0.04, 0, 0, 0, { seg: 1, bulge: { pz: 0.015, nz: 0.015 } }); k.box(paint(0xe6d9a8), 0.25, 0.14, 0.002, 0, 0.22, 0.083); k.box(gloss(0x2f4f2a), 0.32, 0.03, 0.06, 0, 0.48, 0); });
export const petCarrier = o => make('petCarrier', [0.32, 0.3, 0.48], o, {}, k => { const S = gloss(0xd9d6cc); k.rbox(S, 0.32, 0.14, 0.48, 0.03, 0, 0, 0, { seg: 1 }); k.rbox(gloss(0x6a6a6a), 0.32, 0.14, 0.48, 0.03, 0, 0.14, 0, { seg: 1 }); for (let i = 0; i < 6; i++) k.cyl(chrome(), 0.003, 0.22, -0.1 + i * 0.04, 0.035, 0.242, { seg: 3 }); k.tube(gloss(0x6a6a6a), [[0, 0.28, -0.08], [0, 0.32, 0], [0, 0.28, 0.08]], 0.012, { seg: 4, steps: 6 }); });
export const litterBox = o => make('litterBox', [0.5, 0.14, 0.4], o, {}, k => { const S = gloss(0x8fa8b8); k.box(S, 0.5, 0.012, 0.4, 0, 0, 0); for (const sz of [-1, 1]) k.box(S, 0.5, 0.14, 0.012, 0, 0, sz * 0.194); for (const sx of [-1, 1]) k.box(S, 0.012, 0.14, 0.4, sx * 0.244, 0, 0); k.box(rough(0xcfc6b0), 0.476, 0.06, 0.376, 0, 0.012, 0); });

// =============================== RANCH ===============================
const _hay = () => texSpec('hay', (c, w, h) => { c.fillStyle = '#c9ad62'; c.fillRect(0, 0, w, h); let s = 3; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 2600; i++) { const v = 150 + R() * 80 | 0; c.strokeStyle = `rgba(${v},${v * 0.82 | 0},${v * 0.42 | 0},0.7)`; c.lineWidth = 1; const x = R() * w, y = R() * h, a = (R() - 0.5) * 0.7; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 18, y + Math.sin(a) * 18); c.stroke(); } }, 0xffffff, [0.4, 0.4]);
/** small square hay bale (14 x 18 x 36 in), long axis along X, twine on top */
export const hayBale = o => make('hayBale', [0.91, 0.36, 0.46], o, { seed: 1 }, (k, o, R) => { k.rbox(_hay(), 0.91, 0.36, 0.46, 0.03, 0, 0, 0, { seg: 1, c: shade(0xffffff, 0.92 + R() * 0.1) }); for (const x of [-0.2, 0.2]) k.box(paint(0x9a8060), 0.006, 0.362, 0.462, x, -0.001, 0); });
export const feedBucket = o => bucket(up(o, { color: 0x2f5f8f, fill: 0.7, fillColor: 0xa88a52 }));
export const saddle = o => make('saddle', [0.5, 0.4, 0.7], o, { color: 'brown' }, (k, o) => {
  const L = leather(o.color === 'brown' ? 'brown' : o.color); k.rbox(fabric('rust'), 0.62, 0.02, 0.75, 0.04, 0, 0, 0, { seg: 1, rz: 0 });
  k.rbox(L, 0.42, 0.1, 0.6, 0.06, 0, 0.02, 0, { seg: 1, mx: 2, mz: 2, bulge: { py: -0.02 } }); k.box(L, 0.3, 0.12, 0.08, 0, 0.1, -0.24, { rx: -0.3 }); k.box(L, 0.14, 0.12, 0.1, 0, 0.1, 0.25); k.cyl(L, 0.022, 0.08, 0, 0.18, 0.27, { seg: 8 }); k.cyl(L, 0.04, 0.02, 0, 0.26, 0.27, { seg: 8 });
  for (const sx of [-1, 1]) { k.box(L, 0.012, 0.35, 0.06, sx * 0.22, -0.32, 0.02); k.box(wood('walnut'), 0.04, 0.06, 0.12, sx * 0.22, -0.36, 0.02); k.box(L, 0.01, 0.25, 0.4, sx * 0.215, -0.22, 0.0); }
}, false);
export const lassoCoil = o => make('lassoCoil', [0.45, 0.06, 0.45], o, {}, k => { for (let i = 0; i < 3; i++) k.torus(rough(0xc9b48a), 0.18 + i * 0.01, 0.007, (i - 1) * 0.008, 0.01 + (i % 2) * 0.008, 0, { rx: PI / 2, seg: 3, rseg: 16 }); }, 'round');
export const waterTrough = o => make('waterTrough', [1.8, 0.6, 0.6], o, { water: true }, (k, o) => { const S = metal('gray'); k.rbox(S, 1.8, 0.6, 0.6, 0.12, 0, 0, 0, { seg: 1 }); k.rbox(any(M.gloss, 0x2a3a3a), 1.7, 0.01, 0.5, 0.1, 0, o.water ? 0.5 : 0.08, 0, { seg: 1 }); });
export const saltLick = o => make('saltLick', [0.25, 0.22, 0.25], o, {}, k => k.rbox(rough(0xc28a7a), 0.25, 0.22, 0.25, 0.04, 0, 0, 0, { seg: 1 }));
export const fencePost = o => make('fencePost', [0.12, 1.4, 0.12], o, { h: 1.4, metal: false }, (k, o) => { if (o.metal) { k.box(metal('green'), 0.05, o.h, 0.04, 0, 0, 0); return; } k.cyl(wood('barn'), 0.06, o.h, 0, 0, 0, { seg: 8 }); k.cyl(wood('barn'), 0.06, 0.04, 0, o.h, 0, { r2: 0.03, seg: 8 }); });
export const barbedWireCoil = o => make('barbedWireCoil', [0.5, 0.25, 0.5], o, {}, k => { for (let i = 0; i < 4; i++) k.torus(metal('iron'), 0.23 - i * 0.005, 0.0025, 0, 0.12, 0, { seg: 3, rseg: 14, rx: PI / 2 + (i - 1.5) * 0.1, ry: i * 0.7 }); k.cyl(wood('pine'), 0.05, 0.26, 0, 0, 0, { seg: 8 }); }, 'round');
export const pitchfork = o => make('pitchfork', [1.5, 0.04, 0.24], o, {}, k => { k.cyl(wood('honey'), 0.016, 1.2, -0.72, 0.02, 0, { rz: -PI / 2, seg: 6 }); k.box(metal('dark'), 0.04, 0.015, 0.2, 0.5, 0.015, 0); for (let i = 0; i < 4; i++) k.cyl(metal('dark'), 0.004, 0.26, 0.5, 0.02, -0.075 + i * 0.05, { rz: -PI / 2, r2: 0.002, seg: 4 }); }, false);
export const cowboyHat = o => make('cowboyHat', [0.4, 0.15, 0.36], o, { color: 0x7a5a3a }, (k, o) => { const F = rough(o.color); k.lathe(F, [[0.001, 0.0], [0.19, 0.0], [0.2, 0.02], [0.17, 0.012], [0.1, 0.01], [0.095, 0.13], [0.04, 0.12], [0.001, 0.13]], 0, 0, 0, { seg: 16, sz: 0.9 }); k.cyl(leather('black'), 0.097, 0.02, 0, 0.012, 0, { seg: 16, open: true, sz: 0.9 }); }, 'round');
export const boots = o => make('boots', [0.25, 0.35, 0.3], o, { color: 'brown' }, (k, o) => { const L = leather(o.color); for (const sx of [-1, 1]) { k.tbox(L, 0.09, 0.1, 0.1, 0.11, 0.3, sx * 0.06, 0.04, -0.05); k.rbox(L, 0.09, 0.08, 0.27, 0.035, sx * 0.06, 0.0, 0.02, { seg: 1 }); k.box(leather('black'), 0.06, 0.04, 0.07, sx * 0.06, 0, -0.1); } });
export const lantern = o => make('lantern', [0.16, 0.3, 0.16], o, { lit: false }, (k, o) => { const M2 = metal('iron'); k.cyl(M2, 0.07, 0.03, 0, 0, 0, { seg: 10 }); k.cyl(o.lit ? glow(0xffd590) : glass(), 0.05, 0.12, 0, 0.03, 0, { seg: 10 }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; k.bar(M2, 0.003, [Math.cos(a) * 0.055, 0.03, Math.sin(a) * 0.055], [Math.cos(a) * 0.055, 0.16, Math.sin(a) * 0.055], { seg: 3 }); } k.cyl(M2, 0.065, 0.05, 0, 0.15, 0, { r2: 0.02, seg: 10 }); k.torus(M2, 0.05, 0.003, 0, 0.21, 0, { seg: 3, rseg: 10, arc: PI }); }, 'round');
export const milkCan = o => make('milkCan', [0.3, 0.6, 0.3], o, {}, k => { const S = metal('steel'); k.lathe(S, [[0.001, 0], [0.14, 0], [0.14, 0.4], [0.08, 0.48], [0.08, 0.53], [0.09, 0.56], [0.001, 0.57]], 0, 0, 0, { seg: 12 }); for (const sx of [-1, 1]) k.torus(S, 0.03, 0.006, sx * 0.1, 0.48, 0, { seg: 3, rseg: 8, arc: PI, ry: PI / 2 }); }, 'round');
export const horseshoe = o => make('horseshoe', [0.13, 0.012, 0.14], o, {}, k => k.torus(metal('iron'), 0.055, 0.009, 0, 0.006, 0, { rx: PI / 2, seg: 4, rseg: 14, arc: PI * 1.6, rz: -PI * 0.3 }), false);
export const rope = o => lassoCoil(o);

// =============================== CAMERA / AUDIO / RADIO ===============================
export const camera = o => make('camera', [0.14, 0.1, 0.12], o, {}, k => { const B = gloss(0x1c1d1f); k.rbox(B, 0.14, 0.09, 0.07, 0.012, 0, 0, -0.01, { seg: 1 }); k.rbox(B, 0.04, 0.025, 0.05, 0.008, -0.03, 0.09, -0.01, { seg: 1 }); k.cyl(B, 0.032, 0.05, 0.01, 0.045, 0.025, { rx: PI / 2, seg: 12 }); dq(k, 'camera', [0, 0, 1, 1], 0.06, 0.06, 0.01, 0.045, 0.0755); k.cyl(gloss(0xa3302a), 0.006, 0.006, 0.045, 0.09, -0.03, { seg: 6 }); });
export const tripod = o => make('tripod', [0.6, 1.5, 0.6], o, { h: 1.5 }, (k, o) => { const B = metal('black'), h = o.h; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; k.bar(B, 0.01, [Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3], [0, h * 0.75, 0], { seg: 5 }); } k.cyl(B, 0.012, h * 0.25, 0, h * 0.75, 0, { seg: 6 }); k.rbox(B, 0.06, 0.03, 0.06, 0.01, 0, h, 0, { seg: 1 }); k.bar(B, 0.006, [0, h, 0], [0.05, h - 0.05, 0.2], { seg: 4 }); }, 'round');
export const binoculars = o => make('binoculars', [0.13, 0.055, 0.16], o, {}, k => { for (const sx of [-1, 1]) { k.cyl(rough(0x232427), 0.025, 0.12, sx * 0.032, 0.026, -0.06, { rx: PI / 2, seg: 10 }); k.cyl(glass(0x6f8aa0), 0.022, 0.001, sx * 0.032, 0.026, 0.061, { rx: PI / 2, seg: 10 }); } k.box(gloss(0x232427), 0.03, 0.02, 0.06, 0, 0.03, -0.02); });
export const speaker = o => make('speaker', [0.2, 0.32, 0.2], o, {}, k => { k.rbox(wood('espresso'), 0.2, 0.32, 0.2, 0.008, 0, 0, 0, { seg: 1 }); dq(k, 'speaker', [0, 0, 1, 1], 0.18, 0.3, 0, 0.16, 0.1005); });
export const handRadio = o => make('handRadio', [0.06, 0.24, 0.04], o, {}, k => { k.rbox(gloss(0x232427), 0.06, 0.14, 0.04, 0.01, 0, 0, 0, { seg: 1 }); k.cyl(rough(0x1c1c1e), 0.007, 0.09, -0.015, 0.14, 0, { seg: 6 }); dq(k, 'speaker', [0, 0, 1, 0.6], 0.045, 0.05, 0, 0.04, 0.0205); dq(k, 'lcd', [0, 0.5, 1, 1], 0.04, 0.02, 0, 0.105, 0.0205, { glow: true }); });
export const walkieTalkie = handRadio;

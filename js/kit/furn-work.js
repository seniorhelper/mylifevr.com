// Garage/workshop, commercial/general and school furniture.
import { THREE, Kit, legs4, mix, shade, TAU, PI } from './furn-core.js';
import { M, wood, fabric, leather, metal, chrome, paint, gloss, rough, stone, glow, glass, any, screenMat, texMat, decalAtlas } from './fmats.js';
import { bookshelf, areaRug, upholstery } from './furn-living.js';
import { casework, finish, front, handle } from './furn-home.js';
import { canvasTexture } from './util.js';

const up = (o, d) => { const r = Object.assign({}, d); if (o) for (const k in o) if (o[k] !== undefined) r[k] = o[k]; return r; }; // undefined options keep their defaults
export function caster(k, x, y, z, r = 0.035, S = rough(0x2a2a2c)) {
  k.cyl(S, r, r * 0.7, x - r * 0.35, y + r, z, { rz: -PI / 2, seg: 10 });
  k.box(metal('gray'), r * 0.95, r * 1.1, r * 0.5, x, y + r * 0.9, z); k.cyl(metal('gray'), r * 0.35, r * 0.5, x, y + r * 2, z, { seg: 6 });
}

// =============================== GARAGE / WORKSHOP ===============================
export function workbench(o) {
  o = up(o, { w: 1.8, h: 0.9, d: 0.65, vise: true, wood: 'pine' });
  const { w, h, d } = o, k = new Kit('workbench', [w, h, d], { seed: o.seed }), W = wood(o.wood), T = wood('maple');
  for (let i = 0; i < 4; i++) k.box(T, w, 0.045, d / 4 - 0.002, 0, h - 0.045, -d / 2 + d / 8 + i * d / 4, { c: shade(T.c, 0.94 + (i % 2) * 0.06) });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(W, 0.089, h - 0.045, 0.089, sx * (w / 2 - 0.1), 0, sz * (d / 2 - 0.06), { grain: 1 });
  for (const sz of [-1, 1]) { k.box(W, w - 0.2, 0.089, 0.038, 0, h - 0.134, sz * (d / 2 - 0.035)); k.box(W, w - 0.2, 0.089, 0.038, 0, 0.2, sz * (d / 2 - 0.035)); }
  for (const sx of [-1, 1]) { k.box(W, 0.038, 0.089, d - 0.12, sx * (w / 2 - 0.1), h - 0.134, 0); k.box(W, 0.038, 0.089, d - 0.12, sx * (w / 2 - 0.1), 0.2, 0); }
  k.box(wood('ply'), w - 0.22, 0.018, d - 0.1, 0, 0.289, 0);
  if (o.vise) {
    const I = metal('blue'), C = metal('steel'), x = -w / 2 + 0.3, z = d / 2 - 0.09;
    k.box(I, 0.16, 0.03, 0.14, x, h, z); k.box(I, 0.09, 0.09, 0.2, x, h + 0.03, z + 0.01);
    k.box(I, 0.14, 0.075, 0.03, x, h + 0.1, z - 0.04); k.box(C, 0.13, 0.03, 0.006, x, h + 0.14, z - 0.022);
    const jaw = k.part('viseJaw', x, h + 0.03, z + 0.075, !!o.interactive);
    jaw.box(I, 0.14, 0.145, 0.035, 0, 0, 0); jaw.box(C, 0.13, 0.03, 0.006, 0, 0.11, -0.02);
    jaw.bar(C, 0.012, [0, 0.04, 0.0], [0, 0.04, 0.12], { seg: 8 }); jaw.bar(C, 0.006, [-0.09, 0.04, 0.105], [0.09, 0.04, 0.105], { seg: 6 });
    for (const sx of [-1, 1]) jaw.sphere(C, 0.011, sx * 0.09, 0.04, 0.105, { seg: 6 });
  }
  const g = k.done(); g.userData.anchors = { top: [0.2, h, 0], vise: [-w / 2 + 0.3, h + 0.16, d / 2 - 0.06] };
  return g;
}
/** wall pegboard with painted tool outlines. origin: wall plane, centered */
export function pegboard(o) {
  o = up(o, { w: 1.5, h: 0.56 });
  const { w, h } = o, k = new Kit('pegboard', [w, h, 0.03], { ao: 0 }), W = wood('pine');
  k.box(rough(0x8a6f4a), w, h, 0.012, 0, -h / 2, 0.012);
  k.decal('pegtools', w - 0.04, h - 0.04, 0, 0, 0.0186);
  k.box(W, w, 0.022, 0.026, 0, h / 2 - 0.022, 0.013); k.box(W, w, 0.022, 0.026, 0, -h / 2, 0.013);
  for (const sx of [-1, 1]) k.box(W, 0.022, h - 0.044, 0.026, sx * (w / 2 - 0.011), -h / 2 + 0.022, 0.013, { grain: 1 });
  const hooks = [[-0.42, 0.14], [-0.34, 0.14], [-0.12, 0.1], [0.1, 0.2], [0.27, 0.18], [0.33, 0.18], [0.46, 0.2], [0.55, 0.2], [0.64, 0.2]];
  for (const [fx, fy] of hooks) k.bar(chrome(), 0.003, [fx / 1.5 * w, fy / 0.56 * h, 0.018], [fx / 1.5 * w, fy / 0.56 * h + 0.008, 0.05], { seg: 4 });
  const g = k.done({ shadow: false }); g.userData.anchors = { hooks: hooks.map(([fx, fy]) => [fx / 1.5 * w, fy / 0.56 * h, 0.05]) };
  return g;
}
export function toolChest(o) {
  o = up(o, { color: 'red', top: true, interactive: false });
  const w = 0.68, d = 0.46, h = o.top ? 1.36 : 0.92, k = new Kit('toolChest', [w, h, d], { seed: o.seed });
  const colors = { red: 0x9c2a22, blue: 0x2c4a73, black: 0x1f2022, gray: 0x6b6f73 }, S = gloss(colors[o.color] ?? o.color), C = chrome();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) caster(k, sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06), 0.045);
  casework(k, S, w, 0.78, d, 0, 0.12, 0, [{ h: 0.6 }, { h: 0.6 }, { h: 1 }, { h: 1 }, { h: 1.4 }].map(r => ({ ...r, type: 'drawer', handle: 'none' })), { inter: o.interactive, prefix: 'drawer', gap: 0.006 });
  k.rbox(S, w + 0.01, 0.02, d + 0.01, 0.006, 0, 0.9, 0); k.box(rough(0x222224), w - 0.04, 0.004, d - 0.04, 0, 0.92, 0);
  k.bar(C, 0.012, [w / 2 + 0.05, 0.7, -d / 2 + 0.08], [w / 2 + 0.05, 0.7, d / 2 - 0.08]); for (const sz of [-1, 1]) k.bar(C, 0.009, [w / 2, 0.7, sz * (d / 2 - 0.08)], [w / 2 + 0.05, 0.7, sz * (d / 2 - 0.08)], { seg: 5 });
  if (o.top) {
    casework(k, S, w - 0.02, 0.4, d - 0.06, 0, 0.925, -0.02, [{ h: 0.5, n: 3 }, { h: 0.5 }, { h: 0.7 }].map(r => ({ ...r, type: 'drawer', handle: 'none' })), { inter: o.interactive, prefix: 'topDrawer', gap: 0.006 });
    k.rbox(S, w - 0.01, 0.035, d - 0.05, 0.01, 0, 1.325, -0.02);
  }
  // full-width aluminum pulls
  const ys = [0.875, 0.774, 0.673, 0.504, 0.335].concat(o.top ? [1.302, 1.186, 1.068] : []); if (!o.interactive) for (const y of ys) k.box(metal('steel'), w - 0.03, 0.014, 0.012, 0, y, d / 2 + 0.004);
  const g = k.done(); g.userData.anchors = { top: [0, h, 0] };
  return g;
}
export function sawhorse(o) {
  o = up(o, { w: 0.92, h: 0.76, wood: 'pine' });
  const { w, h } = o, k = new Kit('sawhorse', [w, h, 0.5], { seed: o.seed, ao: 0.2 }), W = wood(o.wood);
  k.box(W, w, 0.089, 0.038, 0, h - 0.089, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.beam(W, 0.089, 0.038, [sx * (w / 2 - 0.14), 0, sz * 0.23], [sx * (w / 2 - 0.1), h - 0.03, sz * 0.04], { twist: PI / 2 });
  for (const sx of [-1, 1]) k.box(W, 0.019, 0.089, 0.3, sx * (w / 2 - 0.125), h * 0.42, 0);
  return k.done({ shadow: [w * 0.5, 0.26] });
}
export function miterSawStand(o) {
  o = up(o, { w: 2.2, h: 0.86 });
  const { w, h } = o, k = new Kit('miterSawStand', [w, h + 0.48, 0.62], { seed: o.seed, ao: 0.2 }), B = metal('dark'), Y = gloss(0xd9a514), C = metal('steel');
  k.box(B, w, 0.05, 0.07, 0, h - 0.05, 0.1); k.box(B, w, 0.05, 0.07, 0, h - 0.05, -0.1);
  for (const sx of [-1, 1]) { for (const sz of [-1, 1]) k.bar(B, 0.016, [sx * 0.75, 0, sz * 0.3], [sx * 0.45, h - 0.05, sz * 0.08]); k.bar(B, 0.01, [sx * 0.7, 0.14, -0.26], [sx * 0.7, 0.14, 0.26]); k.box(C, 0.1, 0.03, 0.3, sx * (w / 2 - 0.05), h, 0); }
  // saw
  k.box(C, 0.52, 0.05, 0.4, 0, h, 0.02); k.cyl(C, 0.17, 0.012, 0, h + 0.05, 0.05, { seg: 20 });
  k.box(C, 0.6, 0.085, 0.022, 0, h + 0.05, -0.14);
  k.box(Y, 0.07, 0.16, 0.08, 0.02, h + 0.05, -0.2);
  const head = k.part('sawHead', 0.02, h + 0.2, -0.2, !!o.interactive);
  head.box(Y, 0.06, 0.06, 0.3, 0, 0, 0.13, { rx: -0.5 });
  head.cyl(metal('steel'), 0.127, 0.003, -0.01, 0.07, 0.25, { rz: PI / 2, seg: 24 });
  head.cyl(Y, 0.14, 0.03, 0.02, 0.07, 0.25, { rz: PI / 2, seg: 14 }); head.cyl(gloss(0x222224), 0.05, 0.12, 0.05, 0.07, 0.25, { rz: -PI / 2, seg: 10 });
  head.box(gloss(0x222224), 0.035, 0.13, 0.035, 0, 0.19, 0.3, { rx: 0.4 });
  const g = k.done({ shadow: [w * 0.4, 0.34] }); g.userData.anchors = { cut: [0, h + 0.06, 0.05], left: [-w / 2 + 0.1, h + 0.03, 0], right: [w / 2 - 0.1, h + 0.03, 0] };
  return g;
}
export function tote(k, x, y, z, w, h, d, c, lid = true) {
  const S = gloss(c);
  k.tbox(S, w * 0.88, d * 0.86, w, d, h, x, y, z); if (lid) k.rbox({ ...S, c: shade(c, 0.85) }, w + 0.015, 0.02, d + 0.015, 0.006, x, y + h, z);
}
export function shelvingUnit(o) {
  o = up(o, { w: 1.2, h: 1.83, d: 0.46, shelves: 5, bins: true, kind: 'steel', seed: 1 });
  const { w, h, d } = o, k = new Kit('shelvingUnit', [w, h, d], { seed: o.seed }), P = o.kind === 'wood' ? wood('pine') : metal('gray'), S = o.kind === 'wood' ? wood('ply') : rough(0xb9a27c), R = k.R;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(P, 0.038, h, 0.038, sx * (w / 2 - 0.019), 0, sz * (d / 2 - 0.019), { grain: 1 });
  const gap = (h - 0.12) / (o.shelves - 1), binC = [0x2c4a73, 0x8a8e92, 0x3a5a44, 0x9c2a22, 0x2a2b2d, 0xc9c6bd];
  for (let i = 0; i < o.shelves; i++) {
    const y = 0.1 + i * gap;
    k.box(S, w - 0.04, 0.016, d - 0.02, 0, y, 0); for (const sz of [-1, 1]) k.box(P, w - 0.04, 0.05, 0.012, 0, y - 0.036, sz * (d / 2 - 0.006));
    if (o.bins && i < o.shelves - 1) {
      let x = -w / 2 + 0.06;
      while (x < w / 2 - 0.3) {
        const bw = 0.3 + R() * 0.16, bh = Math.min(gap - 0.09, 0.2 + R() * 0.12);
        if (x + bw > w / 2 - 0.04) break;
        if (R() < 0.8) tote(k, x + bw / 2, y + 0.016, (R() - 0.5) * 0.04, bw, bh, d - 0.1, binC[(i * 3 + (R() * 6 | 0)) % 6], R() < 0.7);
        x += bw + 0.04 + R() * 0.05;
      }
    }
  }
  return k.done();
}
export function ladder(o) {
  o = up(o, { kind: 'step', h: null, lean: 0.27, color: 'fiberglass' });
  const step = o.kind === 'step', H = o.h || (step ? 1.83 : 3.6), A = metal('steel'), Rl = o.color === 'fiberglass' ? gloss(0xd0641c) : metal('steel');
  if (step) {
    const sp = H * 0.3, k = new Kit('ladder', [0.56, H, sp * 2 + 0.1], { seed: o.seed, ao: 0.2 });
    for (const sx of [-1, 1]) {
      k.beam(Rl, 0.022, 0.07, [sx * 0.27, 0, sp], [sx * 0.2, H - 0.03, 0.02]); k.beam(Rl, 0.022, 0.045, [sx * 0.25, 0, -sp], [sx * 0.19, H - 0.03, -0.02]);
      k.bar(A, 0.006, [sx * 0.245, H * 0.45, sp * 0.55], [sx * 0.23, H * 0.45, -sp * 0.55], { seg: 5 });
      for (const sz of [-1, 1]) k.box(rough(0x222224), 0.04, 0.02, 0.09, sx * (sz > 0 ? 0.27 : 0.25), 0, sz * sp);
    }
    const n = Math.round(H / 0.305) - 1;
    for (let i = 1; i <= n; i++) { const t = i / (n + 1); k.box(A, 0.52 - t * 0.14, 0.022, 0.08, 0, H * t, sp * (1 - t) + 0.02 * t, { rx: 0 }); if (i % 2) k.bar(A, 0.008, [-0.24 + t * 0.06, H * t, -sp * (1 - t)], [0.24 - t * 0.06, H * t, -sp * (1 - t)], { seg: 5 }); }
    k.rbox(gloss(0x2a2b2d), 0.44, 0.045, 0.16, 0.012, 0, H - 0.045, 0);
    return k.done({ shadow: [0.34, sp + 0.1] });
  }
  const run = Math.sin(o.lean) * H, rise = Math.cos(o.lean) * H, k = new Kit('ladder', [0.44, rise, run + 0.08], { seed: o.seed, ao: 0.2 });
  for (const sx of [-1, 1]) { k.beam(Rl, 0.028, 0.075, [sx * 0.2, 0, run / 2], [sx * 0.2, rise, -run / 2]); k.box(rough(0x222224), 0.05, 0.03, 0.1, sx * 0.2, 0, run / 2); }
  const n = Math.floor(H / 0.305) - 1;
  for (let i = 1; i <= n; i++) { const t = i / (n + 1); k.bar(A, 0.016, [-0.2, rise * t, run / 2 - run * t], [0.2, rise * t, run / 2 - run * t], { seg: 8 }); }
  return k.done({ shadow: [0.26, 0.2], shadowAt: [0, run / 2] });
}
export function shopStool(o) {
  o = up(o, { h: 0.62 });
  const h = o.h, k = new Kit('shopStool', [0.38, h, 0.38], { seed: o.seed, ao: 0.2 }), B = metal('black');
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + PI / 4; k.bar(B, 0.012, [Math.sin(a) * 0.19, 0, Math.cos(a) * 0.19], [Math.sin(a) * 0.12, h - 0.07, Math.cos(a) * 0.12]); }
  k.torus(B, 0.155, 0.008, 0, h * 0.36, 0, { rx: PI / 2, seg: 6, rseg: 20 });
  k.lathe(leather('black'), [[0.001, h - 0.07], [0.15, h - 0.07], [0.165, h - 0.05], [0.165, h - 0.02], [0.14, h], [0.001, h + 0.004]], 0, 0, 0, { seg: 18 });
  return k.done({ round: true });
}

// =============================== COMMERCIAL / GENERAL ===============================
export function lockers(o) {
  o = up(o, { n: 4, w: 0.31, h: 1.83, d: 0.46, color: 0x5f7387, tiers: 1, open: [], interactive: false, base: true });
  const n = o.n, lw = o.w, W = lw * n, d = o.d, by = o.base ? 0.1 : 0, H = o.h + by;
  const k = new Kit('lockers', [W, H, d], { seed: o.seed }), S = gloss(o.color), In = { ...S, c: shade(o.color, 0.6) }, C = chrome(), t = 0.012;
  if (o.base) k.box(paint(0x1c1c1e), W - 0.01, by, d - 0.04, 0, 0, -0.01);
  k.box(S, W, t, d, 0, H - t, 0); k.box(In, W, o.h, t, 0, by, -d / 2 + t / 2); k.box(In, W, t, d, 0, by, 0);
  for (let i = 0; i <= n; i++) k.box(i === 0 || i === n ? S : In, t, o.h, d, -W / 2 + i * lw + (i === 0 ? t / 2 : i === n ? -t / 2 : 0), by, 0);
  const th = (o.h - 0.02) / o.tiers, hooks = [];
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + lw * (i + 0.5);
    k.box(In, lw - t, t, d - 0.02, x, by + o.h - 0.3, -0.01);                 // hat shelf
    for (const sx of [-1, 1]) k.bar(C, 0.003, [x + sx * 0.07, by + o.h - 0.32, -d / 2 + 0.03], [x + sx * 0.07, by + o.h - 0.36, -d / 2 + 0.07], { seg: 4 });
    hooks.push([x, by + o.h - 0.36, -d / 2 + 0.08]);
    for (let j = 0; j < o.tiers; j++) {
      const y = by + 0.01 + j * th, isOpen = o.open.includes(i), dw = lw - 0.012, dh = th - 0.01;
      const p = k.part('door' + (i * o.tiers + j), x - dw / 2, y, d / 2 - 0.004, o.interactive || isOpen);
      p.box(S, dw, dh, 0.014, dw / 2, 0, 0.007);
      for (const vy of [0.12, dh - 0.2]) for (let v = 0; v < 5; v++) p.box(paint(0x20262c), dw * 0.6, 0.006, 0.002, dw / 2, vy + v * 0.018, 0.0148);
      p.box(C, 0.022, 0.1, 0.012, dw - 0.045, dh * 0.5 - 0.05, 0.02); p.box(paint(0xe6e2d6), 0.06, 0.028, 0.002, dw / 2, dh - 0.09, 0.0148);
      p.g.userData.hinge = -1; p.g.userData.kind = 'door';
      if (isOpen) p.g.rotation.y = -1.9;
    }
  }
  const g = k.done(); g.userData.anchors = { hooks, shelves: hooks.map(h => [h[0], by + o.h - 0.288, 0]), floors: hooks.map(h => [h[0], by + t, 0]) };
  return g;
}
/** open-front turnout gear lockers (firehouse). gear: true hangs a coat, pants, helmet and boots in each bay */
export function gearLockers(o) {
  o = up(o, { n: 4, w: 0.6, h: 1.95, d: 0.55, color: 0x8f2f28, gear: true, names: true });
  const n = o.n, W = o.w * n, H = o.h, d = o.d, k = new Kit('gearLockers', [W, H, d], { seed: o.seed }), S = metal('gray'), F = gloss(o.color), t = 0.02, C = chrome();
  const anchors = { hooks: [], shelves: [], floors: [] };
  k.box(S, W, t, d, 0, H - t, 0); k.box(S, W, t, d, 0, 0.08, 0); k.box(paint(0x1c1c1e), W - 0.02, 0.08, d - 0.06, 0, 0, 0);
  for (let i = 0; i <= n; i++) { const x = -W / 2 + i * o.w; k.box(S, t, H, d, x + (i === 0 ? t / 2 : i === n ? -t / 2 : 0), 0, 0); k.box(F, t + 0.01, H, 0.03, x + (i === 0 ? t / 2 : i === n ? -t / 2 : 0), 0, d / 2 - 0.005); }
  k.box(F, W, 0.05, 0.03, 0, H - 0.05, d / 2 - 0.005);
  // wire-grid back
  for (let i = 0; i <= n * 4; i++) k.bar(S, 0.004, [-W / 2 + i * W / (n * 4), 0.1, -d / 2 + 0.01], [-W / 2 + i * W / (n * 4), H - 0.02, -d / 2 + 0.01], { seg: 4 });
  for (let j = 0; j < 8; j++) k.bar(S, 0.004, [-W / 2, 0.2 + j * 0.22, -d / 2 + 0.01], [W / 2, 0.2 + j * 0.22, -d / 2 + 0.01], { seg: 4 });
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + o.w * (i + 0.5);
    k.box(S, o.w - t, t, d - 0.04, x, H - 0.32, -0.02);
    k.bar(C, 0.008, [x - o.w / 2 + t, H - 0.4, 0], [x + o.w / 2 - t, H - 0.4, 0], { seg: 6 });
    if (o.names) k.box(paint(0xf0ede2), o.w * 0.5, 0.035, 0.002, x, H - 0.042, d / 2 + 0.011);
    anchors.hooks.push([x, H - 0.42, 0]); anchors.shelves.push([x, H - 0.3, 0]); anchors.floors.push([x, 0.1, 0.05]);
    if (o.gear) {
      const Tn = fabric(0xb39a62), Rf = paint(0xc9c94a), Bk = rough(0x1b1b1d);
      // coat
      k.rbox(Tn, 0.4, 0.78, 0.13, 0.05, x - 0.06, H - 0.43 - 0.78, 0.0, { seg: 1, mx: 2, my: 3, bulge: { pz: 0.02 }, grad: [0.84, 1] });
      k.box(Rf, 0.405, 0.05, 0.135, x - 0.06, H - 1.12, 0.0); k.box(Rf, 0.405, 0.035, 0.135, x - 0.06, H - 0.68, 0.0);
      for (const sx of [-1, 1]) { k.rbox(Tn, 0.1, 0.6, 0.11, 0.04, x - 0.06 + sx * 0.235, H - 0.46 - 0.6, 0, { rz: sx * 0.07, seg: 1 }); k.box(Rf, 0.105, 0.04, 0.115, x - 0.06 + sx * 0.25, H - 0.98, 0); }
      // pants over boots
      for (const sx of [-1, 1]) { k.box(Bk, 0.1, 0.24, 0.18, x + 0.12 + sx * 0.065, 0.1, 0.07); k.box(Bk, 0.105, 0.09, 0.08, x + 0.12 + sx * 0.065, 0.1, 0.205); k.box(Tn, 0.125, 0.3, 0.2, x + 0.12 + sx * 0.065, 0.32, 0.07, { grad: [0.85, 1] }); k.box(Rf, 0.13, 0.035, 0.205, x + 0.12 + sx * 0.065, 0.4, 0.07); }
      // helmet on the shelf
      const hc = [0x23252a, 0xc9a514, 0x23252a, 0xa3241f][i % 4];
      k.sphere(gloss(hc), 0.115, x, H - 0.3, 0.02, { seg: 10, half: true, sz: 1.2, sy: 1.15 });
      k.lathe(gloss(hc), [[0.001, 0], [0.19, 0], [0.2, 0.012], [0.12, 0.022]], x, H - 0.3, 0.03, { seg: 14, sz: 1.25 });
      k.box(metal('gold'), 0.06, 0.08, 0.01, x, H - 0.27, 0.155, { rx: -0.3 });
    }
  }
  const g = k.done(); g.userData.anchors = anchors;
  return g;
}
export function lockerBench(o) {
  o = up(o, { w: 1.5, wood: 'maple' });
  const w = o.w, h = 0.44, d = 0.3, k = new Kit('lockerBench', [w, h, d], { seed: o.seed, ao: 0.2 }), W = wood(o.wood), B = metal('dark');
  for (let i = 0; i < 3; i++) k.rbox(W, w, 0.04, d / 3 - 0.006, 0.008, 0, h - 0.04, -d / 3 + i * d / 3);
  for (const sx of [-1, 1]) { const x = sx * (w / 2 - 0.25); k.cyl(B, 0.03, h - 0.05, x, 0.005, 0, { seg: 10 }); k.cyl(B, 0.09, 0.008, x, 0, 0, { seg: 14 }); k.box(B, 0.1, 0.008, d - 0.04, x, h - 0.048, 0); }
  return k.done({ shadow: [w * 0.5, d * 0.8] });
}
export function receptionDesk(o) {
  o = up(o, { w: 2.0, wood: 'walnut', top: 'white', monitor: true });
  const w = o.w, h = 1.08, d = 0.78, k = new Kit('receptionDesk', [w, h, d], { seed: o.seed }), W = finish(o.wood), T = stone(o.top);
  k.box(W, w, h - 0.04, 0.05, 0, 0, d / 2 - 0.025, { grain: 0 });
  for (let i = 1; i < 4; i++) k.box(paint(0x1d1b19), w, 0.006, 0.004, 0, h * 0.25 * i - 0.02, d / 2 + 0.0015);
  k.box(metal('steel'), w, 0.09, 0.012, 0, 0, d / 2 + 0.004);
  for (const sx of [-1, 1]) k.box(W, 0.05, h - 0.04, d - 0.05, sx * (w / 2 - 0.025), 0, -0.025, { grain: 1 });
  k.rbox(T, w + 0.04, 0.04, 0.32, 0.006, 0, h - 0.04, d / 2 - 0.14);
  k.rbox(wood('maple'), w - 0.1, 0.03, d - 0.1, 0.005, 0, 0.72, -0.05);
  casework(k, W, 0.42, 0.62, d - 0.2, -w / 2 + 0.28, 0.08, -0.06, [{ h: 1, type: 'drawer' }, { h: 1, type: 'drawer' }, { h: 1.4, type: 'drawer' }], {});
  if (o.monitor) { const m = monitor({}); m.position.set(w * 0.18, 0.75, -0.1); m.rotation.y = PI; k.g.add(m); const kb = new Kit('kb', [0.44, 0.02, 0.14], { ao: 0 }); keyboard(kb, 0, 0, 0); const kg = kb.done({ shadow: false }); kg.position.set(w * 0.18, 0.75, -0.32); kg.rotation.y = PI; k.g.add(kg); }
  const g = k.done(); g.userData.anchors = { counter: [0, h, d / 2 - 0.14], seat: [w * 0.18, 0, -d / 2 - 0.35] };
  return g;
}
export function waitingChairs(o) {
  o = up(o, { n: 3, color: 'teal', material: 'fabric', arms: true });
  const n = o.n, sw = 0.56, w = sw * n + 0.06, h = 0.82, d = 0.6, k = new Kit('waitingChairs', [w, h, d], { seed: o.seed, ao: 0.2 }), U = upholstery(o.material, o.color), B = metal('dark');
  k.box(B, w - 0.1, 0.05, 0.05, 0, 0.36, 0.02);
  for (const sx of [-1, 1]) { const x = sx * (w / 2 - 0.2); k.box(B, 0.05, 0.36, 0.05, x, 0.02, 0.02); k.rbox(B, 0.06, 0.025, d - 0.06, 0.01, x, 0, 0); }
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.03 + sw * (i + 0.5);
    k.rbox(U, sw - 0.05, 0.08, 0.48, 0.035, x, 0.4, 0.04, { seg: 2, mx: 2, mz: 2, bulge: { py: 0.015 }, edge: 0.22 });
    k.rbox(U, sw - 0.05, 0.42, 0.07, 0.03, x, 0.46, -d / 2 + 0.07, { seg: 2, mx: 2, my: 2, bulge: { pz: 0.015 }, rx: -0.16, edge: 0.22 });
    k.beam(B, 0.04, 0.012, [x, 0.4, -0.14], [x, 0.74, -d / 2 + 0.035]);
  }
  if (o.arms) for (let i = 0; i <= n; i++) { const x = -w / 2 + 0.03 + sw * i; k.tube(B, [[x, 0.4, 0.2], [x, 0.61, 0.22], [x, 0.63, -0.14], [x, 0.44, -0.18]], 0.011, { seg: 6, steps: 10, tension: 0.2 }); k.rbox(rough(0x1c1c1e), 0.04, 0.02, 0.26, 0.008, x, 0.625, 0.04); }
  const g = k.done({ shadow: [w * 0.52, d * 0.55] }); g.userData.anchors = { seats: Array.from({ length: n }, (_, i) => [-w / 2 + 0.03 + sw * (i + 0.5), 0.48, 0.04]) };
  return g;
}
export function keyboard(k, x, y, z, ry) {
  const p = k.part(null, x, y, z, false); if (ry) p.g.rotation.y = ry;
  p.rbox(gloss(0x1e1f21), 0.44, 0.016, 0.14, 0.005, 0, 0, 0, { rx: 0.06 }); p.decal('keyboard', 0.43, 0.13, 0, 0.0185, 0, { rx: -PI / 2 + 0.06 });
  p.rbox(gloss(0x1e1f21), 0.06, 0.026, 0.1, 0.012, 0.32, 0, 0.01, { seg: 2 });
}
export function monitor(o) {
  o = up(o, { size: 24, on: true, screen: null });
  const w = o.size * 0.0254 * 0.8716 + 0.016, sh = o.size * 0.0254 * 0.4903, h = sh + 0.02, k = new Kit('monitor', [w, h + 0.12, 0.2], { ao: 0.02 }), B = gloss(0x18191b);
  k.rbox(B, w, h, 0.03, 0.006, 0, 0.12, 0);
  if (o.screen) k.quad(any(screenMat(o.screen)), [0, 0, 1, 1], w - 0.016, sh, 0, 0.12 + h / 2, 0.0156);
  else if (o.on) k.decal('pc', w - 0.016, sh, 0, 0.12 + h / 2, 0.0156, { glow: true });
  else k.plane(gloss(0x07080a), w - 0.016, sh, 0, 0.12 + h / 2, 0.0156);
  k.box(B, 0.05, 0.2, 0.02, 0, 0.01, -0.03, { rx: 0.1 }); k.rbox(B, 0.22, 0.01, 0.17, 0.004, 0, 0, -0.01);
  return k.done({ shadow: [0.13, 0.1], shadowY: 0.002 });
}
export function officeDesk(o) {
  o = up(o, { w: 1.5, d: 0.75, top: 'maple', monitor: true, screen: null, pedestal: true, color: 0x6b6f73 });
  const { w, d } = o, h = 0.74, k = new Kit('officeDesk', [w, o.monitor ? h + 0.5 : h, d], { seed: o.seed }), T = finish(o.top), S = gloss(o.color);
  k.rbox(T, w, 0.03, d, 0.006, 0, h - 0.03, 0); k.box(rough(0x2a2a2c), w - 0.004, 0.022, d - 0.004, 0, h - 0.031, 0);
  for (const sx of [-1, 1]) { k.box(S, 0.03, h - 0.03, d - 0.08, sx * (w / 2 - 0.04), 0, 0); }
  k.box(S, w - 0.1, 0.4, 0.018, 0, h - 0.46, -d / 2 + 0.1);
  if (o.pedestal) casework(k, S, 0.4, 0.6, d - 0.14, w / 2 - 0.27, 0.03, 0.02, [{ h: 0.6, type: 'drawer' }, { h: 0.6, type: 'drawer' }, { h: 1.3, type: 'drawer' }], { inter: o.interactive, hs: chrome() });
  if (o.monitor) { const m = monitor({ screen: o.screen }); m.position.set(-0.05, h, -d / 2 + 0.22); k.g.add(m); k.parts.monitor = m; keyboard(k, -0.05, h, 0.06); }
  const g = k.done(); g.userData.anchors = { top: [0.4, h, 0.1], seat: [-0.05, 0, d / 2 + 0.3], screen: [-0.05, h + 0.3, -d / 2 + 0.24] };
  return g;
}
export function teacherDesk(o) { const g = officeDesk(up(o, { w: 1.5, top: 'oak', color: 0x8a8272, monitor: false })); g.name = 'teacherDesk'; return g; }
export function officeChair(o) {
  o = up(o, { color: 'charcoal', material: 'fabric', arms: true, interactive: false, high: false });
  const h = o.high ? 1.18 : 0.98, k = new Kit('officeChair', [0.64, h, 0.64], { seed: o.seed, ao: 0.15 }), B = gloss(0x1d1e20), U = upholstery(o.material, o.color);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, s = Math.sin(a), c = Math.cos(a); k.beam(B, 0.04, 0.028, [0, 0.1, 0], [s * 0.3, 0.075, c * 0.3], { twist: -a }); k.cyl(rough(0x161618), 0.028, 0.045, s * 0.3 - 0.0225, 0.028, c * 0.3, { rz: -PI / 2, seg: 10 }); k.cyl(B, 0.012, 0.03, s * 0.3, 0.055, c * 0.3, { seg: 6 }); }
  k.cyl(B, 0.03, 0.14, 0, 0.09, 0, { seg: 10 }); k.cyl(chrome(), 0.017, 0.2, 0, 0.22, 0, { seg: 8 });
  const s = k.part('swivel', 0, 0.42, 0, !!o.interactive);
  s.box(B, 0.2, 0.035, 0.22, 0, 0, 0);
  s.rbox(U, 0.5, 0.09, 0.48, 0.04, 0, 0.035, 0.02, { seg: 2, mx: 3, mz: 3, bulge: { py: 0.02 }, edge: 0.25 });
  s.beam(B, 0.06, 0.02, [0, 0.01, -0.2], [0, 0.34, -0.27]);
  s.rbox(U, 0.46, h - 0.42 - 0.2, 0.075, 0.035, 0, 0.19, -0.265, { seg: 2, mx: 3, my: 3, bulge: { pz: 0.025 }, rx: -0.12, edge: 0.25 });
  if (o.arms) for (const sx of [-1, 1]) { s.tube(B, [[sx * 0.2, 0.02, 0.0], [sx * 0.29, 0.03, 0.0], [sx * 0.3, 0.2, 0.0]], 0.012, { seg: 6, steps: 8 }); s.rbox(rough(0x1c1c1e), 0.06, 0.028, 0.26, 0.012, sx * 0.3, 0.2, 0.01); }
  const g = k.done({ round: true, shadow: [0.36, 0.36] }); g.userData.anchors = { seat: [0, 0.53, 0.02] };
  return g;
}
export const deskChair = o => { const g = officeChair(up(o, { arms: false, color: 'gray' })); g.name = 'deskChair'; return g; };
export function filingCabinet(o) {
  o = up(o, { drawers: 4, color: 0x8d8f8a, interactive: false });
  const w = 0.38, d = 0.62, h = 0.07 + o.drawers * 0.31, k = new Kit('filingCabinet', [w, h, d], { seed: o.seed }), S = gloss(o.color);
  const made = casework(k, S, w, h, d, 0, 0, 0, Array.from({ length: o.drawers }, () => ({ h: 1, type: 'drawer', handle: 'none' })), { inter: o.interactive, toe: 0.02, gap: 0.006 });
  const tgt = o.interactive ? made.map(g => [g, 0]) : Array.from({ length: o.drawers }, (_, i) => [null, h - (i + 1) * (h - 0.02) / o.drawers]);
  // handles and label holders (static version draws straight on the body)
  if (!o.interactive) for (const [, y] of tgt) { const fh = (h - 0.02) / o.drawers; k.rbox(chrome(), 0.11, 0.022, 0.016, 0.006, 0, y + fh * 0.62, d / 2 + 0.006); k.box(paint(0xf0ede2), 0.07, 0.03, 0.002, 0, y + fh * 0.8, d / 2 + 0.0005); }
  return k.done();
}
/** wall whiteboard; texture: optional canvas texture for the writing surface. origin: wall plane, centered */
export function whiteboard(o) {
  o = up(o, { w: 1.8, h: 1.2, texture: null, tray: true });
  const { w, h } = o, k = new Kit('whiteboard', [w, h, 0.09], { ao: 0 }), A = metal('steel'), fw = 0.022;
  if (o.texture) { k.box(paint(0xf4f4f1), w - 0.01, h - 0.01, 0.012, 0, -h / 2 + 0.005, 0.006); k.quad(any(screenMat(o.texture, false)), [0, 0, 1, 1], w - fw * 2, h - fw * 2, 0, 0, 0.0124); }
  else k.box(gloss(0xf4f5f3), w - 0.01, h - 0.01, 0.012, 0, -h / 2 + 0.005, 0.006);
  k.box(A, w, fw, 0.02, 0, h / 2 - fw, 0.01); k.box(A, w, fw, 0.02, 0, -h / 2, 0.01); for (const sx of [-1, 1]) k.box(A, fw, h - fw * 2, 0.02, sx * (w / 2 - fw / 2), -h / 2 + fw, 0.01);
  if (o.tray) { k.box(A, w * 0.6, 0.012, 0.07, 0, -h / 2 - 0.004, 0.045); k.box(A, w * 0.6, 0.02, 0.006, 0, -h / 2 - 0.004, 0.083); const cs = [0x1f1f21, 0x2c4a73, 0xa3241f, 0x35583f]; for (let i = 0; i < 4; i++) k.cyl(gloss(cs[i]), 0.008, 0.12, -0.3 + i * 0.15, -h / 2 + 0.017, 0.045, { rz: PI / 2, seg: 6 }); k.rbox(rough(0x3a3a3c), 0.13, 0.03, 0.05, 0.008, w * 0.22, -h / 2 + 0.008, 0.045); }
  const g = k.done({ shadow: false }); g.userData.anchors = { surface: [0, 0, 0.013], tray: [0, -h / 2 + 0.01, 0.045] };
  return g;
}
export function corkBoard(o) {
  o = up(o, { w: 1.2, h: 0.9, notes: true, seed: 2 });
  const { w, h } = o, k = new Kit('corkBoard', [w, h, 0.03], { ao: 0, seed: o.seed }), W = wood('oak'), fw = 0.03, R = k.R;
  k.box(rough(0xb08a5c), w - 0.01, h - 0.01, 0.014, 0, -h / 2 + 0.005, 0.007);
  k.box(W, w, fw, 0.024, 0, h / 2 - fw, 0.012); k.box(W, w, fw, 0.024, 0, -h / 2, 0.012); for (const sx of [-1, 1]) k.box(W, fw, h - fw * 2, 0.024, sx * (w / 2 - fw / 2), -h / 2 + fw, 0.012, { grain: 1 });
  if (o.notes) {
    const pc = [0xf2efe4, 0xf2efe4, 0xe9d98a, 0xbcd3e0, 0xf2efe4, 0xe6b9a8, 0xcfe0c0], pins = [0xa3241f, 0x2c4a73, 0xd9a514, 0x35583f];
    for (let i = 0; i < 9; i++) {
      const nw = 0.1 + R() * 0.14, nh = nw * (1.1 + R() * 0.4), x = (R() - 0.5) * (w - 0.3), y = (R() - 0.5) * (h - 0.36), z = 0.0146 + i * 0.0006;
      k.plane(paint(pc[i % 7]), nw, nh, x, y, z, { rz: (R() - 0.5) * 0.2 });
      for (let l = 0; l < 4; l++) k.plane(paint(0x8a8d90), nw * (0.5 + R() * 0.3), 0.004, x - nw * 0.08, y + nh * 0.25 - l * nh * 0.14, z + 0.0003);
      k.sphere(gloss(pins[i % 4]), 0.006, x, y + nh / 2 - 0.012, z + 0.006, { seg: 6 });
    }
  }
  return k.done({ shadow: false });
}
export function wireShelving(o) {
  o = up(o, { w: 1.2, h: 1.83, d: 0.46, shelves: 4, casters: false });
  const { w, h, d } = o, k = new Kit('wireShelving', [w, h, d], { seed: o.seed, ao: 0.15 }), C = chrome(), y0 = o.casters ? 0.1 : 0.01;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.cyl(C, 0.0125, h - y0, sx * (w / 2 - 0.0125), y0, sz * (d / 2 - 0.0125), { seg: 8 }); if (o.casters) caster(k, sx * (w / 2 - 0.0125), 0, sz * (d / 2 - 0.0125), 0.04); else k.cyl(rough(0x222224), 0.016, 0.012, sx * (w / 2 - 0.0125), 0, sz * (d / 2 - 0.0125), { seg: 6 }); }
  const ys = [];
  for (let i = 0; i < o.shelves; i++) {
    const y = y0 + 0.12 + i * (h - y0 - 0.2) / (o.shelves - 1); ys.push(y);
    for (const sz of [-1, 1]) { k.bar(C, 0.005, [-w / 2, y, sz * (d / 2 - 0.012)], [w / 2, y, sz * (d / 2 - 0.012)], { seg: 4 }); k.bar(C, 0.004, [-w / 2, y - 0.025, sz * (d / 2 - 0.012)], [w / 2, y - 0.025, sz * (d / 2 - 0.012)], { seg: 4 }); }
    for (const sx of [-1, 1]) k.bar(C, 0.005, [sx * (w / 2 - 0.012), y, -d / 2], [sx * (w / 2 - 0.012), y, d / 2], { seg: 4 });
    const nx = Math.round(w / 0.028);
    // wire deck as one thin slab of fine lines (cheap) plus a few real wires
    for (let j = 1; j < 4; j++) k.bar(C, 0.004, [-w / 2, y - 0.004, -d / 2 + j * d / 4], [w / 2, y - 0.004, -d / 2 + j * d / 4], { seg: 4 });
    for (let j = 1; j < nx; j += 2) k.box(C, 0.003, 0.003, d - 0.02, -w / 2 + j * w / nx, y, 0);
  }
  const g = k.done(); g.userData.anchors = { shelves: ys.map(y => [0, y + 0.004, 0]) };
  return g;
}
export function prepTable(o) {
  o = up(o, { w: 1.5, d: 0.76, h: 0.9, backsplash: false, vet: false });
  const { w, d, h } = o, k = new Kit(o.vet ? 'vetExamTable' : 'prepTable', [w, h, d], { seed: o.seed, ao: 0.2 }), S = metal('steel');
  k.rbox(S, w, 0.04, d, 0.006, 0, h - 0.04, 0); k.box({ ...S, c: shade(S.c, 0.8) }, w - 0.03, 0.03, d - 0.03, 0, h - 0.065, 0);
  if (o.backsplash) k.box(S, w, 0.12, 0.02, 0, h, -d / 2 + 0.01);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.cyl(S, 0.02, h - 0.07, sx * (w / 2 - 0.05), 0.03, sz * (d / 2 - 0.05), { seg: 8 }); k.cyl(metal('gray'), 0.024, 0.04, sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05), { seg: 8, r2: 0.02 }); }
  k.box(S, w - 0.1, 0.022, d - 0.1, 0, 0.24, 0);
  const g = k.done(); g.userData.anchors = { top: [0, h, 0], shelf: [0, 0.262, 0] };
  return g;
}
/** stainless wall shelf. origin: wall plane, centered at the shelf surface */
export function wallShelf(o) {
  o = up(o, { w: 1.2, d: 0.3, material: 'steel' });
  const { w, d } = o, k = new Kit('wallShelf', [w, 0.22, d], { ao: 0 }), S = o.material === 'wood' ? wood('oak') : metal('steel');
  k.box(S, w, 0.025, d, 0, -0.025, d / 2); if (o.material !== 'wood') k.box(S, w, 0.05, 0.012, 0, 0, 0.006);
  for (const sx of [-1, 1]) k.extrude(o.material === 'wood' ? metal('black') : S, [[0, 0], [d - 0.03, 0], [0, -0.19]], 0.012, sx * (w / 2 - 0.12), -0.025, 0, { ry: -PI / 2 });
  const g = k.done({ shadow: false }); g.userData.anchors = { top: [0, 0, d / 2] };
  return g;
}
export function rollingCart(o) {
  o = up(o, { w: 0.8, d: 0.5, h: 0.86, shelves: 2, material: 'steel' });
  const { w, d, h } = o, k = new Kit('rollingCart', [w, h + 0.06, d], { seed: o.seed, ao: 0.15 }), S = o.material === 'plastic' ? rough(0x55595d) : metal('steel'), P = o.material === 'plastic' ? S : chrome();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { caster(k, sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05), 0.045); k.cyl(P, 0.014, h - 0.1, sx * (w / 2 - 0.03), 0.1, sz * (d / 2 - 0.03), { seg: 8 }); }
  const ys = [];
  for (let i = 0; i < o.shelves; i++) {
    const y = 0.14 + i * (h - 0.17) / (o.shelves - 1 || 1); ys.push(y + 0.03);
    k.box(S, w, 0.012, d, 0, y, 0); for (const sz of [-1, 1]) k.box(S, w, 0.04, 0.012, 0, y, sz * (d / 2 - 0.006)); for (const sx of [-1, 1]) k.box(S, 0.012, 0.04, d, sx * (w / 2 - 0.006), y, 0);
  }
  k.tube(P, [[w / 2 - 0.03, h - 0.02, -d / 2 + 0.03], [w / 2 + 0.1, h + 0.05, -d / 2 + 0.03], [w / 2 + 0.1, h + 0.05, d / 2 - 0.03], [w / 2 - 0.03, h - 0.02, d / 2 - 0.03]], 0.012, { seg: 6, steps: 12, tension: 0.1 });
  const g = k.done(); g.userData.anchors = { shelves: ys.map(y => [0, y - 0.018, 0]) };
  return g;
}
export function bin(o) {
  o = up(o, { kind: 'trash' });
  const kind = o.kind;
  if (kind === 'office') {
    const k = new Kit('bin', [0.28, 0.32, 0.28], { ao: 0.1 }), S = rough(0x2c2d30);
    k.lathe(S, [[0.001, 0], [0.1, 0], [0.1, 0.008], [0.138, 0.31], [0.142, 0.32]], 0, 0, 0, { seg: 14 }); k.lathe({ ...S, c: 0x1a1b1d }, [[0.136, 0.318], [0.097, 0.012], [0.001, 0.01]], 0, 0, 0, { seg: 14 });
    return k.done({ round: true });
  }
  if (kind === 'step') {
    const k = new Kit('bin', [0.3, 0.66, 0.34], { ao: 0.12 }), S = metal('steel');
    k.cyl(S, 0.145, 0.6, 0, 0.012, 0, { seg: 18 }); k.cyl(rough(0x1c1c1e), 0.15, 0.03, 0, 0, 0, { seg: 18 });
    k.lathe(S, [[0.15, 0], [0.15, 0.015], [0.1, 0.045], [0.001, 0.05]], 0, 0.612, 0, { seg: 18 }); k.rbox(rough(0x1c1c1e), 0.1, 0.012, 0.06, 0.005, 0, 0.004, 0.17);
    return k.done({ round: true });
  }
  const col = kind === 'recycle' ? 0x2f5e8f : kind === 'compost' ? 0x3a6a45 : 0x4a4d50, w = 0.42, d = 0.42, h = 0.78, k = new Kit('bin', [w, h + 0.12, d], { ao: 0.12 }), S = rough(col);
  k.tbox(S, w * 0.8, d * 0.8, w, d, h, 0, 0, 0); k.rbox({ ...S, c: shade(col, 0.82) }, w + 0.02, 0.035, d + 0.02, 0.012, 0, h - 0.035, 0);
  k.rbox({ ...S, c: shade(col, 0.9) }, w + 0.01, 0.11, d + 0.01, 0.04, 0, h - 0.005, 0, { seg: 2 });
  if (kind === 'recycle') k.cyl(paint(0x15181c), 0.08, 0.003, 0, h + 0.104, 0.04, { seg: 16 }); else k.box(paint(0x15181c), w * 0.62, 0.11, 0.003, 0, h + 0.0, d / 2 - 0.012, { rx: -0.25 });
  return k.done();
}
export function waterCooler(o) {
  o = up(o, {});
  const k = new Kit('waterCooler', [0.32, 1.38, 0.34], { ao: 0.15 }), S = gloss(0xeeeeec);
  k.rbox(S, 0.31, 0.98, 0.32, 0.02, 0, 0.012, 0); k.box(rough(0x2a2a2c), 0.3, 0.012, 0.3, 0, 0, 0);
  k.rbox(gloss(0x3b3e42), 0.2, 0.22, 0.006, 0.01, 0, 0.6, 0.158); k.box(rough(0x2a2a2c), 0.2, 0.02, 0.07, 0, 0.6, 0.19);
  for (const [sx, c] of [[-1, 0x2c5a9c], [1, 0xa3342c]]) { k.box(gloss(c), 0.035, 0.05, 0.03, sx * 0.045, 0.76, 0.172); }
  k.lathe(S, [[0.155, 0], [0.155, 0.02], [0.1, 0.045]], 0, 0.99, 0, { seg: 16 });
  k.lathe(gloss(0xb9d6e8), [[0.05, 0], [0.06, 0.03], [0.135, 0.07], [0.135, 0.3], [0.125, 0.33], [0.001, 0.34]], 0, 1.03, 0, { seg: 16 });
  k.torus(gloss(0xa4c4d8), 0.135, 0.004, 0, 1.2, 0, { rx: PI / 2, seg: 4, rseg: 16 });
  return k.done();
}
/** wall first-aid cabinet. origin: wall plane, centered */
export function firstAidBox(o) {
  const k = new Kit('firstAidBox', [0.34, 0.34, 0.11], { ao: 0 });
  k.rbox(gloss(0xf1f1ee), 0.34, 0.34, 0.1, 0.012, 0, -0.17, 0.05); k.decal('firstaid', 0.3, 0.3, 0, 0, 0.1008); k.box(chrome(), 0.012, 0.05, 0.012, 0.162, -0.025, 0.1);
  return k.done({ shadow: false });
}
/** wall-hung fire extinguisher. origin: wall plane, centered on the cylinder */
export function fireExtinguisher(o) {
  o = up(o, { wall: true });
  const k = new Kit('fireExtinguisher', [0.16, 0.52, 0.17], { ao: o.wall ? 0 : 0.08 }), Rd = gloss(0xa3241f), B = rough(0x1b1b1d), y0 = o.wall ? -0.26 : 0, z = o.wall ? 0.085 : 0;
  k.lathe(Rd, [[0.001, 0], [0.066, 0], [0.07, 0.01], [0.07, 0.34], [0.06, 0.38], [0.03, 0.405], [0.022, 0.41]], 0, y0, z, { seg: 16 });
  k.cyl(metal('brass'), 0.02, 0.035, 0, y0 + 0.41, z, { seg: 8 }); k.box(B, 0.022, 0.016, 0.11, 0, y0 + 0.445, z + 0.025, { rx: 0.25 }); k.box(B, 0.022, 0.014, 0.1, 0, y0 + 0.425, z + 0.03);
  k.cyl(gloss(0xe6e6e0), 0.016, 0.01, 0, y0 + 0.425, z + 0.022, { rx: PI / 2, seg: 8 });
  k.tube(B, [[0.02, y0 + 0.43, z], [0.085, y0 + 0.4, z], [0.088, y0 + 0.22, z + 0.01], [0.08, y0 + 0.12, z + 0.02]], 0.009, { seg: 6, steps: 10 });
  const lb = decalAtlas.region('extlabel'), g0 = new THREE.CylinderGeometry(0.0708, 0.0708, 0.16, 12, 1, true, -0.8, 1.6), uv = g0.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, lb[0] + (lb[2] - lb[0]) * uv.getX(i), lb[1] + (lb[3] - lb[1]) * uv.getY(i));
  k.add(any(M.decal), g0, 0, y0 + 0.21, z, { keepUV: true });
  if (o.wall) { k.box(metal('gray'), 0.03, 0.3, 0.012, 0, -0.1, 0.006); k.box(metal('gray'), 0.1, 0.02, 0.03, 0, 0.1, 0.02); }
  return k.done({ shadow: o.wall ? false : 'round' });
}
/** lit sign (unlit material so it glows). text: any short word; origin: wall plane, centered. ceiling: true hangs it from above instead */
export function emissiveSign(o) {
  o = up(o, { text: 'EXIT', color: '#2f8f4e', w: 0.34, h: 0.2 });
  const { w, h } = o, k = new Kit('emissiveSign', [w, h, 0.05], { ao: 0 });
  k.rbox(gloss(0xe9e9e6), w, h, 0.045, 0.006, 0, -h / 2, 0.0225);
  if (o.text === 'EXIT' && o.color === '#2f8f4e') k.decal('exit', w - 0.03, h - 0.03, 0, 0, 0.0456, { glow: true });
  else {
    const key = 'sign-' + o.text + o.color;
    const tex = canvasTexture('f-' + key, (c, cw, ch) => { c.fillStyle = '#f4f6f2'; c.fillRect(0, 0, cw, ch); let px = 96; c.font = `bold ${px}px sans-serif`; const tw = c.measureText(o.text).width; if (tw > cw - 20) px = px * (cw - 20) / tw; c.font = `bold ${px | 0}px sans-serif`; c.fillStyle = o.color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.text, cw / 2, ch / 2 + 4); }, { w: 256, h: 128, wrap: false });
    k.quad(any(screenMat(tex, true)), [0, 0, 1, 1], w - 0.03, h - 0.03, 0, 0, 0.0456);
  }
  return k.done({ shadow: false });
}
export function foldingTable(o) {
  o = up(o, { w: 1.83, d: 0.76, h: 0.74 });
  const { w, d, h } = o, k = new Kit('foldingTable', [w, h, d], { seed: o.seed, ao: 0.2 }), T = rough(0xd9d6cc), B = metal('gray');
  k.rbox(T, w, 0.045, d, 0.012, 0, h - 0.045, 0, { seg: 2 });
  for (const sx of [-1, 1]) {
    const x = sx * (w / 2 - 0.2);
    k.tube(B, [[x, 0, -d / 2 + 0.06], [x, h - 0.06, -d / 2 + 0.1], [x, h - 0.06, d / 2 - 0.1], [x, 0, d / 2 - 0.06]], 0.013, { seg: 6, steps: 12, tension: 0.05 });
    k.bar(B, 0.011, [x, 0.25, -d / 2 + 0.07], [x, 0.25, d / 2 - 0.07], { seg: 6 }); k.bar(B, 0.009, [x, 0.3, 0], [x - sx * 0.35, h - 0.05, 0], { seg: 6 });
  }
  return k.done();
}
export function foldingChair(o) {
  o = up(o, { color: 0x6f6a5e });
  const w = 0.45, d = 0.5, h = 0.8, k = new Kit('foldingChair', [w, h, d], { seed: o.seed, ao: 0.2 }), B = metal('gray'), S = gloss(o.color);
  for (const sx of [-1, 1]) {
    const x = sx * (w / 2 - 0.015);
    k.bar(B, 0.011, [x, 0, d / 2 - 0.02], [x, h, -d / 2 + 0.06]); k.bar(B, 0.011, [x * 0.92, 0, -d / 2 + 0.03], [x * 0.92, 0.47, d / 2 - 0.1]);
  }
  k.bar(B, 0.009, [-w / 2 + 0.02, 0.12, d / 2 - 0.07], [w / 2 - 0.02, 0.12, d / 2 - 0.07]); k.bar(B, 0.009, [-w / 2 + 0.03, 0.1, -d / 2 + 0.09], [w / 2 - 0.03, 0.1, -d / 2 + 0.09]);
  k.rbox(S, w - 0.05, 0.02, 0.38, 0.008, 0, 0.44, 0.03, { rx: -0.04 }); k.rbox(S, w - 0.04, 0.2, 0.02, 0.008, 0, 0.6, -d / 2 + 0.11, { rx: -0.19 });
  return k.done({ shadow: [w * 0.55, d * 0.5] });
}

// =============================== SCHOOL ===============================
export function studentDesk(o) {
  o = up(o, { chair: true, color: 0x3f6a8f, top: 'maple' });
  const w = 0.62, d = 0.46, h = 0.62, k = new Kit('studentDesk', [w, o.chair ? 0.72 : h, o.chair ? d + 0.5 : d], { seed: o.seed, ao: 0.2 }), T = finish(o.top), B = metal('gray'), S = gloss(o.color), zd = o.chair ? -0.25 : 0;
  k.rbox(T, w, 0.022, d, 0.006, 0, h - 0.022, zd);
  k.box(B, w - 0.06, 0.012, d - 0.06, 0, h - 0.15, zd); for (const sx of [-1, 1]) k.box(B, 0.012, 0.13, d - 0.06, sx * (w / 2 - 0.036), h - 0.15, zd); k.box(B, w - 0.06, 0.13, 0.012, 0, h - 0.15, zd - d / 2 + 0.036);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.bar(B, 0.011, [sx * (w / 2 - 0.03), 0, zd + sz * (d / 2 - 0.03)], [sx * (w / 2 - 0.05), h - 0.14, zd + sz * (d / 2 - 0.05)]);
  if (o.chair) {
    const c = k.part('chair', 0, 0, 0.28, !!o.interactive), sh = 0.36;
    for (const sx of [-1, 1]) { c.bar(B, 0.01, [sx * 0.16, 0, -0.15], [sx * 0.14, sh - 0.01, -0.12]); c.bar(B, 0.01, [sx * 0.16, 0, 0.17], [sx * 0.14, sh - 0.01, 0.12]); c.bar(B, 0.01, [sx * 0.14, sh - 0.01, 0.12], [sx * 0.13, 0.68, 0.19]); }
    c.rbox(S, 0.36, 0.02, 0.34, 0.01, 0, sh, 0, { seg: 2, mx: 2, mz: 2, bulge: { py: -0.006 } });
    c.rbox(S, 0.36, 0.17, 0.02, 0.01, 0, 0.53, 0.175, { seg: 2, rx: 0.12 });
  }
  const g = k.done({ shadow: [w * 0.55, (o.chair ? d + 0.5 : d) * 0.5] }); g.userData.anchors = { top: [0, h, zd], seat: [0, 0.38, 0.28] };
  return g;
}
export function classroomRug(o) { const g = areaRug(up(o, { pattern: 'kids', w: 3, d: 2.2 })); g.name = 'classroomRug'; return g; }
export function lowBookshelf(o) { const g = bookshelf(up(o, { w: 1.2, h: 0.92, shelves: 2, wood: 'maple', decor: false, fill: 1 })); g.name = 'lowBookshelf'; return g; }
export function cubbies(o) {
  o = up(o, { cols: 4, rows: 3, cell: 0.3, d: 0.32, wood: 'maple', bins: true, seed: 4 });
  const w = o.cols * o.cell + 0.02, h = o.rows * o.cell + 0.1, d = o.d, k = new Kit('cubbies', [w, h, d], { seed: o.seed }), W = finish(o.wood), t = 0.018, R = k.R;
  k.box(W, w, h - 0.06, 0.008, 0, 0.06, -d / 2 + 0.004, { c: shade(W.c, 0.82) }); k.box(W, w - 0.02, 0.06, d - 0.03, 0, 0, -0.01, { c: shade(W.c, 0.8) });
  for (let i = 0; i <= o.cols; i++) k.box(W, t, h - 0.06, d, -w / 2 + t / 2 + i * (w - t) / o.cols, 0.06, 0, { grain: 1 });
  for (let j = 0; j <= o.rows; j++) k.box(W, w, t, d, 0, 0.06 + j * (h - 0.06 - t) / o.rows, 0);
  const cols = [0x3f6a8f, 0xb5523f, 0x4f8a5a, 0xc9a23c, 0x7a5a94, 0x5c6066], cells = [];
  for (let j = 0; j < o.rows; j++) for (let i = 0; i < o.cols; i++) {
    const x = -w / 2 + t / 2 + (i + 0.5) * (w - t) / o.cols, y = 0.06 + t + j * (h - 0.06 - t) / o.rows; cells.push([x, y, 0]);
    if (o.bins && R() < 0.7) { const c = cols[(i + j * 2 + (R() * 3 | 0)) % 6]; if (R() < 0.6) k.tbox(rough(c), 0.2, d * 0.7, 0.23, d * 0.78, 0.15 + R() * 0.05, x, y, 0.02); else { k.rbox(fabric(c), 0.2, 0.22, 0.14, 0.05, x, y, 0, { seg: 1 }); k.rbox(fabric(shade(c, 0.8)), 0.14, 0.1, 0.03, 0.012, x, y + 0.03, 0.08); } }
  }
  const g = k.done(); g.userData.anchors = { cells };
  return g;
}
// coarse continent outlines [lon, lat] for the classroom globe
const LAND = [
  [[-165, 62], [-140, 70], [-95, 72], [-65, 60], [-78, 44], [-75, 35], [-82, 26], [-97, 26], [-105, 20], [-88, 15], [-80, 9], [-105, 24], [-117, 33], [-125, 48], [-150, 60]],
  [[-80, 9], [-60, 10], [-35, -7], [-40, -22], [-58, -38], [-70, -54], [-74, -40], [-70, -18], [-81, -5]],
  [[-17, 15], [-5, 35], [10, 37], [32, 31], [43, 12], [51, 11], [40, -15], [32, -29], [20, -35], [12, -15], [9, 4], [-8, 5]],
  [[-9, 37], [-9, 43], [0, 49], [5, 58], [12, 66], [28, 71], [60, 68], [100, 76], [140, 72], [178, 66], [160, 58], [142, 46], [122, 38], [121, 25], [108, 12], [100, 8], [98, 22], [88, 22], [80, 9], [72, 20], [60, 25], [50, 30], [36, 36], [27, 40], [15, 40], [5, 43]],
  [[114, -22], [122, -18], [132, -12], [142, -11], [153, -27], [147, -38], [132, -32], [116, -34]],
  [[-52, 60], [-42, 62], [-22, 70], [-30, 82], [-58, 76]],
];
function drawGlobe(c, w, h) {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5f86a6'); g.addColorStop(0.5, '#4a7396'); g.addColorStop(1, '#5f86a6'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const cols = ['#b9a86a', '#9db06e', '#c9a063', '#a9b57f', '#c2996b', '#e6e8e6'];
  LAND.forEach((poly, i) => { c.fillStyle = cols[i]; c.strokeStyle = 'rgba(60,50,30,0.5)'; c.lineWidth = 1; c.beginPath(); poly.forEach(([lon, lat], j) => { const x = (lon + 180) / 360 * w, y = (90 - lat) / 180 * h; if (j) c.lineTo(x, y); else c.moveTo(x, y); }); c.closePath(); c.fill(); c.stroke(); });
  c.fillStyle = '#e6e8e6'; c.fillRect(0, h - 14, w, 14); c.fillRect(0, 0, w, 5);
  c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 1;
  for (let i = 0; i <= 12; i++) { c.beginPath(); c.moveTo(i * w / 12, 0); c.lineTo(i * w / 12, h); c.stroke(); } for (let j = 1; j < 6; j++) { c.beginPath(); c.moveTo(0, j * h / 6); c.lineTo(w, j * h / 6); c.stroke(); }
}
export function globe(o) {
  o = up(o, { r: 0.15 });
  const r = o.r, H = r * 2 + 0.14, k = new Kit('globe', [r * 2 + 0.06, H, r * 2 + 0.06], { ao: 0.04 }), B = metal('brass'), W = wood('walnut');
  k.lathe(W, [[0.001, 0], [r * 0.62, 0], [r * 0.62, 0.012], [r * 0.3, 0.03], [0.012, 0.05]], 0, 0, 0, { seg: 18 }); k.cyl(B, 0.007, 0.06, 0, 0.04, 0, { seg: 6 });
  const cy = 0.1 + r, tilt = 0.41;
  k.torus(B, r + 0.012, 0.004, 0, cy, 0, { rz: tilt + PI / 2, seg: 5, rseg: 20, arc: PI });
  const s = k.part('sphere', 0, cy, 0, true); s.g.rotation.z = -tilt;
  const geo = new THREE.SphereGeometry(r, 24, 16);
  s.add(any(texMat('globe', drawGlobe, { w: 512, h: 256, wrap: false })), geo, 0, 0, 0, { keepUV: true });
  s.cyl(B, 0.004, r * 2 + 0.03, 0, -r - 0.015, 0, { seg: 5 });
  return k.done({ round: true, shadow: [r * 0.8, r * 0.8], shadowY: 0.003 });
}
/** alphabet or number-line strip. origin: wall plane, centered */
export function wallStrip(o) {
  o = up(o, { kind: 'alphabet', w: 5.2 });
  const w = o.w, h = w * 48 / 1024, k = new Kit('wallStrip', [w, h, 0.006], { ao: 0 });
  k.box(paint(0xe9e4d6), w + 0.01, h + 0.01, 0.004, 0, -h / 2 - 0.005, 0.002); k.decal(o.kind === 'numbers' ? 'numbers' : 'alphabet', w, h, 0, 0, 0.0046);
  return k.done({ shadow: false });
}

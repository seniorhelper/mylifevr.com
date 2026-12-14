// Home living-room furniture.
import { THREE, Kit, legs4, rboxGeo, mix, shade, TAU, PI, twoSided, sheetGeo } from './furn-core.js';
import { M, wood, fabric, leather, metal, chrome, paint, gloss, rough, stone, leaf, glow, glass, any, screenMat, texMat, decalAtlas, artAtlas, FABRICS, rrPath } from './fmats.js';
import { rng } from './util.js';

const up = (o, d) => { const r = Object.assign({}, d); if (o) for (const k in o) if (o[k] !== undefined) r[k] = o[k]; return r; }; // undefined options keep their defaults
export const upholstery = (material, color) => (material === 'leather' ? leather(color || 'brown') : fabric(color || 'gray'));

/** soft pillow: w x h (tall) x t (thick), standing on its edge at x,y,z */
export function pillow(k, s, w, h, t, x, y, z, o) {
  return k.rbox(s, w, h, t, Math.min(t * 0.48, 0.07), x, y, z, { seg: 2, mx: 2, my: 2, mz: 1, bulge: { pz: t * 0.36, nz: t * 0.36 }, edge: 0.28, ...(o || {}) });
}
/** lathe shell with an inside surface (lamp shades, bowls, bins) */
export function shell(k, s, pts, x, y, z, o, sIn) {
  k.lathe(s, pts, x, y, z, o);
  const inner = pts.slice().reverse().map(p => [Math.max(p[0] - (o && o.wall || 0.004), 0.001), p[1]]);
  return k.lathe(sIn || s, inner, x, y, z, o);
}

// ---------- seating ----------
export function sofa(o) {
  o = up(o, { seats: 3, material: 'fabric', color: null, legs: 'walnut', pillows: true, seed: 1 });
  const n = o.seats, armW = n === 1 ? 0.17 : 0.2, cw = n === 1 ? 0.56 : 0.6;
  const w = o.w || cw * n + armW * 2 + 0.02, d = o.d || 0.94, h = 0.86, legH = 0.11;
  const k = new Kit('sofa', [w, h, d], { seed: o.seed });
  const U = upholstery(o.material, o.color), L = wood(o.legs), dark = { ...U, c: shade(U.c, 0.84) };
  const inner = w - armW * 2, E = 0.3;
  k.rbox(dark, w - 0.04, 0.2, d - 0.06, 0.03, 0, legH, 0, { grad: [0.8, 1] });                                   // plinth
  k.rbox(U, inner + 0.04, 0.62, 0.2, 0.07, 0, legH + 0.12, -d / 2 + 0.11, { edge: 0.15 });                        // back frame
  for (const sx of [-1, 1]) k.rbox(U, armW, 0.5, d - 0.02, 0.075, sx * (w / 2 - armW / 2), legH, 0, { seg: 2, mx: 1, mz: 1, my: 1, edge: 0.12, grad: [0.86, 1] }); // arms
  const sw = inner / n, seatD = d - 0.3;
  for (let i = 0; i < n; i++) {
    const x = -inner / 2 + sw * (i + 0.5);
    k.rbox(U, sw - 0.008, 0.17, seatD, 0.05, x, legH + 0.19, d / 2 - seatD / 2 - 0.01, { seg: 2, mx: 2, mz: 2, my: 1, bulge: { py: 0.028, pz: 0.014 }, edge: E });
    k.rbox(U, sw - 0.014, 0.45, 0.18, 0.075, x, legH + 0.33, -d / 2 + 0.275, { seg: 2, mx: 2, my: 2, mz: 1, bulge: { pz: 0.045 }, rx: -0.16, edge: E });
  }
  legs4(k, L, w - 0.14, d - 0.16, legH + 0.01, 0.05, 'taper');
  if (o.pillows && n > 1) {
    const pc = o.pillowColor || (o.material === 'leather' ? FABRICS.cream : mix(U.c, 0xe8dcc0, 0.65));
    pillow(k, fabric(pc), 0.42, 0.42, 0.13, -inner / 2 + 0.24, legH + 0.37, -d / 2 + 0.44, { rx: -0.22, ry: 0.25, rz: 0.06 });
    if (n > 2) pillow(k, fabric(o.pillowColor2 || 'rust'), 0.38, 0.38, 0.12, inner / 2 - 0.22, legH + 0.37, -d / 2 + 0.44, { rx: -0.2, ry: -0.3, rz: -0.05 });
  }
  return k.done({ shadow: [w * 0.56, d * 0.6] });
}
export function armchair(o) { const g = sofa(up(o, { seats: 1, pillows: false })); g.name = 'armchair'; return g; }

export function recliner(o) {
  o = up(o, { material: 'leather', color: 'brown', open: 0, seed: 1 });
  const w = 0.96, d = 0.98, h = 1.04;
  const k = new Kit('recliner', [w, h, d], { seed: o.seed });
  const U = upholstery(o.material, o.color), dark = { ...U, c: shade(U.c, 0.8) };
  k.rbox(dark, w - 0.08, 0.3, d - 0.12, 0.04, 0, 0.03, 0);
  for (const sx of [-1, 1]) {
    k.rbox(U, 0.2, 0.56, d - 0.06, 0.085, sx * (w / 2 - 0.1), 0.05, 0, { seg: 2, mz: 2 });
    k.rbox(U, 0.22, 0.09, d - 0.2, 0.045, sx * (w / 2 - 0.1), 0.56, 0.02, { seg: 2, mz: 2, bulge: { py: 0.012 } });
  }
  k.rbox(U, w - 0.4, 0.2, 0.62, 0.06, 0, 0.3, 0.1, { seg: 2, mx: 3, mz: 3, bulge: { py: 0.03 } });
  const back = k.part('back', 0, 0.42, -0.22);
  back.rbox(U, w - 0.38, 0.34, 0.2, 0.08, 0, 0.0, 0, { seg: 2, mx: 3, my: 2, bulge: { pz: 0.04 } });
  back.rbox(U, w - 0.36, 0.3, 0.22, 0.09, 0, 0.3, -0.005, { seg: 2, mx: 3, my: 2, bulge: { pz: 0.05 } });
  back.g.rotation.x = -0.2 - o.open * 0.5;
  const foot = k.part('footrest', 0, 0.3, d / 2 - 0.06);
  foot.rbox(U, w - 0.42, 0.3, 0.1, 0.045, 0, -0.27, 0, { seg: 2, mx: 3, bulge: { pz: 0.02 } });
  foot.g.rotation.x = -o.open * 1.35;
  k.box(metal('black'), 0.03, 0.14, 0.02, w / 2 + 0.005, 0.36, 0.2, { rx: 0.5 });
  return k.done();
}

// ---------- tables ----------
export function coffeeTable(o) {
  o = up(o, { w: 1.15, d: 0.6, h: 0.43, wood: 'walnut', style: 'shelf' });
  const { w, d, h } = o, k = new Kit('coffeeTable', [w, h, d], { seed: o.seed }), W = wood(o.wood);
  if (o.style === 'glass') {
    const B = metal('black');
    k.rbox(glass(), w, 0.012, d, 0.004, 0, h - 0.012, 0);
    for (const sz of [-1, 1]) { k.bar(B, 0.012, [-w / 2 + 0.05, h - 0.02, sz * (d / 2 - 0.05)], [w / 2 - 0.05, h - 0.02, sz * (d / 2 - 0.05)]); }
    for (const sx of [-1, 1]) k.bar(B, 0.012, [sx * (w / 2 - 0.05), h - 0.02, -d / 2 + 0.05], [sx * (w / 2 - 0.05), h - 0.02, d / 2 - 0.05]);
    legs4(k, B, w - 0.1, d - 0.1, h - 0.012, 0.024, 'round');
    k.rbox(W, w - 0.12, 0.02, d - 0.12, 0.004, 0, 0.12, 0);
  } else {
    k.rbox(W, w, 0.035, d, 0.007, 0, h - 0.035, 0);
    k.box(W, w - 0.1, 0.06, d - 0.1, 0, h - 0.095, 0, { c: shade(W.c, 0.9) });
    legs4(k, W, w - 0.09, d - 0.09, h - 0.035, 0.055);
    if (o.style === 'shelf') k.rbox(W, w - 0.1, 0.022, d - 0.1, 0.004, 0, 0.1, 0);
  }
  return k.done();
}
export function sideTable(o) {
  o = up(o, { w: 0.5, h: 0.56, d: 0.5, wood: 'walnut', round: false });
  const { w, d, h } = o, k = new Kit('sideTable', [w, h, d], { seed: o.seed }), W = wood(o.wood);
  if (o.round) {
    k.lathe(W, [[0.001, h - 0.03], [w / 2 - 0.006, h - 0.03], [w / 2, h - 0.022], [w / 2, h - 0.008], [w / 2 - 0.006, h], [0.001, h]], 0, 0, 0, { seg: 24, grain: 0 });
    const B = metal('black');
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; k.bar(B, 0.011, [Math.sin(a) * w * 0.42, 0, Math.cos(a) * w * 0.42], [Math.sin(a) * w * 0.2, h - 0.03, Math.cos(a) * w * 0.2]); }
    return k.done({ round: true });
  }
  k.rbox(W, w, 0.028, d, 0.006, 0, h - 0.028, 0);
  k.box(W, w - 0.07, 0.11, d - 0.07, 0, h - 0.138, 0, { c: shade(W.c, 0.92) });
  k.box(W, w - 0.11, 0.085, 0.012, 0, h - 0.126, d / 2 - 0.03, { c: shade(W.c, 1.06) });
  k.sphere(metal('brass'), 0.012, 0, h - 0.085, d / 2 - 0.012, { seg: 8 });
  legs4(k, W, w - 0.07, d - 0.07, h - 0.028, 0.04);
  k.rbox(W, w - 0.08, 0.018, d - 0.08, 0.004, 0, 0.14, 0);
  return k.done();
}
export function consoleTable(o) {
  o = up(o, { w: 1.2, h: 0.8, d: 0.34, wood: 'oak' });
  const { w, d, h } = o, k = new Kit('consoleTable', [w, h, d], { seed: o.seed }), W = wood(o.wood);
  k.rbox(W, w, 0.03, d, 0.006, 0, h - 0.03, 0);
  k.box(W, w - 0.06, 0.12, d - 0.05, 0, h - 0.15, 0, { c: shade(W.c, 0.93) });
  for (const sx of [-1, 1]) { k.box(W, w / 2 - 0.07, 0.09, 0.012, sx * (w / 4 - 0.012), h - 0.135, d / 2 - 0.02, { c: shade(W.c, 1.05) }); k.sphere(metal('dark'), 0.011, sx * (w / 4 - 0.012), h - 0.09, d / 2 - 0.006, { seg: 8 }); }
  legs4(k, W, w - 0.06, d - 0.05, h - 0.03, 0.04);
  k.rbox(W, w - 0.07, 0.02, d - 0.06, 0.004, 0, 0.16, 0);
  return k.done();
}

// ---------- TV ----------
export function tv(o) {
  o = up(o, { size: 55, on: false, screen: null, wall: false });
  const w = o.size * 0.0254 * 0.8716 + 0.02, sh = o.size * 0.0254 * 0.4903, h = sh + 0.02, t = 0.035;
  const y0 = o.wall ? -h / 2 : 0.055, zc = o.wall ? 0.03 : 0;
  const k = new Kit('tv', [w, o.wall ? h : h + 0.055, o.wall ? 0.05 : 0.24], { seed: o.seed, ao: 0 });
  const B = gloss(0x141416);
  k.rbox(B, w, h, t, 0.006, 0, y0, zc);
  if (o.screen) k.quad(any(screenMat(o.screen)), [0, 0, 1, 1], w - 0.02, sh, 0, y0 + h / 2, zc + t / 2 + 0.001);
  else if (o.on) k.decal('tv', w - 0.02, sh, 0, y0 + h / 2, zc + t / 2 + 0.001, { glow: true });
  else k.plane(gloss(0x07080a), w - 0.02, sh, 0, y0 + h / 2, zc + t / 2 + 0.001);
  if (!o.wall) for (const sx of [-1, 1]) { k.box(B, 0.03, 0.06, 0.02, sx * w * 0.32, 0.005, 0); k.rbox(B, 0.05, 0.008, 0.24, 0.003, sx * w * 0.32, 0, 0); }
  else k.box(paint(0x222224), w * 0.3, h * 0.4, 0.03, 0, -h * 0.2, 0.015);
  return k.done({ shadow: false });
}
export function tvStand(o) {
  o = up(o, { w: 1.6, h: 0.48, d: 0.42, wood: 'walnut', tv: true, tvSize: 55, on: false, screen: null });
  const { w, d, h } = o, k = new Kit('tvStand', [w, h, d], { seed: o.seed }), W = wood(o.wood), Wd = { ...W, c: shade(W.c, 0.86) };
  k.rbox(W, w, 0.028, d, 0.006, 0, h - 0.028, 0);
  k.box(Wd, w - 0.02, h - 0.028 - 0.09, d - 0.02, 0, 0.09, 0);
  const dw = (w - 0.06) / 3;
  for (const i of [-1, 1]) {
    k.box(W, dw - 0.008, h - 0.15, 0.018, i * dw, 0.105, d / 2 - 0.012);
    k.bar(metal('black'), 0.005, [i * (dw / 2 + 0.035), 0.22, d / 2 + 0.012], [i * (dw / 2 + 0.035), 0.34, d / 2 + 0.012]);
  }
  k.box(paint(0x1b1a19), dw - 0.008, h - 0.15, 0.01, 0, 0.105, d / 2 - 0.06);         // open bay
  k.box(W, dw - 0.008, 0.016, d - 0.1, 0, 0.24, 0.02);
  k.box(gloss(0x1c1d20), 0.36, 0.05, 0.24, 0, 0.256, 0.04);                             // media box
  legs4(k, W, w - 0.1, d - 0.1, 0.09, 0.045, 'taper');
  if (o.tv) { const t = tv({ size: o.tvSize, on: o.on, screen: o.screen }); t.position.set(0, h, -0.04); k.g.add(t); k.parts.tv = t; }
  const g = k.done(); if (o.tv) g.userData.size[1] = h + k.parts.tv.userData.size[1];
  return g;
}

// ---------- shelving and books ----------
const BOOKC = [0x6b2f2a, 0x2e4a63, 0x3f5a45, 0x8a6a3c, 0x2b2b30, 0x7a4a2c, 0xb9ad94, 0x5b3a55, 0xa38a5a, 0x44616b, 0x8c3b2e, 0xd2c7ad, 0x33475a, 0x5e5e58, 0x946a4a, 0x293f33];
/** fills a shelf bay from x0 to x1 (front at z) with a varied row of books; returns nothing */
export function bookRow(k, x0, x1, y, z, depth, maxH, R, fill = 0.85) {
  const sp = decalAtlas.region('spines'), du = (sp[2] - sp[0]) / 32, P = paint();
  let x = x0 + 0.004;
  const end = x0 + (x1 - x0) * (0.55 + fill * 0.45 * R());
  while (x < end) {
    if (R() < 0.07 && end - x > 0.26) {                       // a flat stack
      const n = 2 + (R() * 3 | 0), bw = 0.19 + R() * 0.05; let yy = y;
      for (let i = 0; i < n; i++) { const t = 0.022 + R() * 0.025, ci = R() * 16 | 0; k.box(P, bw - i * 0.008, t, Math.min(depth - 0.02, 0.15), x + bw / 2, yy, z - depth / 2 + 0.005, { c: BOOKC[ci], ry: (R() - 0.5) * 0.12 }); yy += t; }
      x += bw + 0.012; continue;
    }
    const t = 0.018 + R() * 0.03, h = Math.min(maxH - 0.012, 0.17 + R() * 0.1), dd = Math.min(depth - 0.015, 0.12 + R() * 0.07);
    if (x + t > x1 - 0.004) break;
    const ci = R() * 32 | 0, lean = R() < 0.06 ? 0.12 : 0, zz = z - 0.004 - R() * 0.02;
    const pagey = { c: 0xe6dfcc };
    k.box(P, t, h, dd, x + t / 2, y, zz - dd / 2, { c: BOOKC[(ci * 7) % 16], rz: -lean });
    k.box(P, t - 0.005, 0.002, dd - 0.006, x + t / 2, y + h, zz - dd / 2 - 0.002, { ...pagey, rz: -lean });
    const u0 = sp[0] + du * ci + du * 0.12, u1 = sp[0] + du * (ci + 1) - du * 0.12;
    if (!lean) k.quad(any(M.decal), [u0, sp[1], u1, sp[3]], t, h, x + t / 2, y + h / 2, zz + 0.0008);
    x += t + 0.0015 + (lean ? 0.03 : 0);
  }
}
export function bookshelf(o) {
  o = up(o, { w: 0.85, h: 1.85, d: 0.3, shelves: 5, wood: 'oak', fill: 0.85, books: true, decor: true, seed: 1 });
  const { w, d, h } = o, k = new Kit('bookshelf', [w, h, d], { seed: o.seed }), W = wood(o.wood), R = k.R, t = 0.022;
  for (const sx of [-1, 1]) k.box(W, t, h, d, sx * (w / 2 - t / 2), 0, 0, { grain: 1 });
  k.box(W, w - t * 2, t, d, 0, h - t, 0); k.box(W, w - t * 2, 0.07, d - 0.02, 0, 0, -0.005, { c: shade(W.c, 0.85) });
  k.box(W, w - t * 2, h - 0.07, 0.008, 0, 0.07, -d / 2 + 0.004, { c: shade(W.c, 0.78), grain: 1 });
  const n = o.shelves, gap = (h - 0.07 - t) / n;
  for (let i = 0; i < n; i++) {
    const y = 0.07 + i * gap;
    k.box(W, w - t * 2, t, d - 0.012, 0, y, 0.004);
    if (!o.books) continue;
    const x0 = -w / 2 + t, x1 = w / 2 - t;
    if (o.decor && (i === n - 2 || (i === 1 && n > 3))) {
      const split = x0 + (x1 - x0) * (0.5 + R() * 0.15);
      bookRow(k, x0, split, y + t, d / 2 - 0.02, d - 0.03, gap - t, R, 1);
      const cx = (split + x1) / 2 + 0.03;
      if (i === 1) { k.lathe(gloss(0xd8d2c4), [[0.03, 0], [0.055, 0.03], [0.06, 0.09], [0.035, 0.15], [0.03, 0.19], [0.036, 0.2]], cx, y + t, 0.02, { seg: 12 }); }
      else { k.box(wood('black'), 0.15, 0.19, 0.015, cx, y + t, 0, { rx: -0.14 }); k.art('photo3', 0.12, 0.16, cx, y + t + 0.094, 0.0105 - 0.013, { rx: -0.14 }); }
    } else bookRow(k, x0, x1, y + t, d / 2 - 0.02, d - 0.03, gap - t, R, o.fill);
  }
  return k.done();
}

// ---------- lamps ----------
export function floorLamp(o) {
  o = up(o, { h: 1.6, lit: true, color: 0xe9dfc8, metal: 'dark', arc: false });
  const h = o.h, k = new Kit('floorLamp', [0.42, h, 0.42], { seed: o.seed, ao: 0.12 }), B = metal(o.metal);
  k.lathe(B, [[0.001, 0], [0.15, 0], [0.15, 0.012], [0.05, 0.022], [0.014, 0.03]], 0, 0, 0, { seg: 20 });
  k.cyl(B, 0.011, h - 0.3, 0, 0.03, 0, { seg: 8 });
  const S = o.lit ? glow(mix(o.color, 0xffe2a8, 0.5)) : fabric(o.color);
  const y = h - 0.32;
  shell(k, S, [[0.2, 0], [0.16, 0.3]], 0, y, 0, { seg: 20 }, o.lit ? glow(0xfff1cf) : paint(0xf5efe0));
  k.cyl(B, 0.02, 0.06, 0, y + 0.06, 0, { seg: 8 });
  k.sphere(o.lit ? glow(0xfffbee) : gloss(0xf2f0e6), 0.035, 0, y + 0.16, 0, { seg: 8 });
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; k.bar(B, 0.003, [0, y + 0.1, 0], [Math.sin(a) * 0.185, y + 0.03, Math.cos(a) * 0.185], { seg: 4 }); }
  return k.done({ round: true, shadow: [0.2, 0.2] });
}
export function tableLamp(o) {
  o = up(o, { h: 0.56, lit: true, color: 0xe9dfc8, base: 0x5d7480 });
  const h = o.h, k = new Kit('tableLamp', [0.32, h, 0.32], { seed: o.seed, ao: 0.03 });
  k.lathe(gloss(o.base), [[0.001, 0], [0.07, 0], [0.075, 0.012], [0.05, 0.03], [0.085, 0.1], [0.09, 0.16], [0.06, 0.25], [0.022, 0.29], [0.02, 0.3]], 0, 0, 0, { seg: 16 });
  k.cyl(metal('brass'), 0.01, 0.1, 0, 0.3, 0, { seg: 6 });
  const S = o.lit ? glow(mix(o.color, 0xffe2a8, 0.5)) : fabric(o.color);
  shell(k, S, [[0.16, 0], [0.11, 0.22]], 0, h - 0.22, 0, { seg: 18 }, o.lit ? glow(0xfff1cf) : paint(0xf5efe0));
  k.sphere(o.lit ? glow(0xfffbee) : gloss(0xf2f0e6), 0.028, 0, h - 0.11, 0, { seg: 8 });
  return k.done({ round: true, shadow: [0.11, 0.11], shadowY: 0.004 });
}

// ---------- rugs ----------
const RUGS = {
  persian(c, w, h) {
    const R = rng(71); c.fillStyle = '#6e3a33'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#c9b48a'; c.fillRect(14, 14, w - 28, h - 28); c.fillStyle = '#34425a'; c.fillRect(24, 24, w - 48, h - 48); c.fillStyle = '#7a4038'; c.fillRect(38, 38, w - 76, h - 76);
    for (let j = 0; j < 9; j++) for (let i = 0; i < 5; i++) {
      const x = 60 + i * (w - 120) / 4, y = 62 + j * (h - 124) / 8;
      c.fillStyle = (i + j) % 2 ? '#c9b48a' : '#3f5068'; c.beginPath(); c.moveTo(x, y - 14); c.lineTo(x + 12, y); c.lineTo(x, y + 14); c.lineTo(x - 12, y); c.closePath(); c.fill();
      c.fillStyle = '#8f5a45'; c.beginPath(); c.arc(x, y, 3.5, 0, 6.3); c.fill();
    }
    c.fillStyle = '#c9b48a'; c.beginPath(); c.ellipse(w / 2, h / 2, 46, 70, 0, 0, 6.3); c.fill(); c.fillStyle = '#34425a'; c.beginPath(); c.ellipse(w / 2, h / 2, 34, 56, 0, 0, 6.3); c.fill(); c.fillStyle = '#9a5a48'; c.beginPath(); c.ellipse(w / 2, h / 2, 18, 34, 0, 0, 6.3); c.fill();
    for (let x = 28; x < w - 28; x += 12) { c.fillStyle = '#c9b48a'; c.fillRect(x, 27, 5, 5); c.fillRect(x, h - 32, 5, 5); }
    for (let y = 28; y < h - 28; y += 12) { c.fillStyle = '#c9b48a'; c.fillRect(27, y, 5, 5); c.fillRect(w - 32, y, 5, 5); }
    pile(c, w, h, R);
  },
  modern(c, w, h) {
    const R = rng(72); c.fillStyle = '#b9b4a8'; c.fillRect(0, 0, w, h);
    const pal = ['#8d9296', '#d6cfbf', '#6f7b84', '#a58f72'];
    for (let i = 0; i < 16; i++) { c.fillStyle = pal[i % 4]; c.globalAlpha = 0.55; const x = R() * w, y = R() * h; c.fillRect(x - 60, y - 40, 60 + R() * 120, 30 + R() * 100); }
    c.globalAlpha = 1; pile(c, w, h, R);
  },
  stripe(c, w, h) {
    const R = rng(73); c.fillStyle = '#c9c2b2'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 48) { c.fillStyle = '#9aa3a6'; c.fillRect(0, y + 8, w, 14); c.fillStyle = '#b3a58c'; c.fillRect(0, y + 30, w, 5); }
    pile(c, w, h, R);
  },
  solid(c, w, h) { const R = rng(74); c.fillStyle = '#b8b2a4'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,0.12)'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10); pile(c, w, h, R); },
  kids(c, w, h) {
    const R = rng(75); c.fillStyle = '#48607a'; c.fillRect(0, 0, w, h);
    const pal = ['#c9655a', '#d9a94e', '#6fa57a', '#5f93c0', '#9a78b5', '#d98a5a'], nx = 4, ny = 6, cw = (w - 40) / nx, ch = (h - 40) / ny;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      c.fillStyle = pal[(i + j * 2) % 6]; rrPath(c, 20 + i * cw + 5, 20 + j * ch + 5, cw - 10, ch - 10, 10); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.85)'; c.font = 'bold 40px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String.fromCharCode(65 + j * nx + i), 20 + i * cw + cw / 2, 22 + j * ch + ch / 2);
    }
    pile(c, w, h, R);
  },
  braided(c, w, h) {
    const R = rng(76); c.fillStyle = '#8a7a66'; c.fillRect(0, 0, w, h);
    const pal = ['#8f7f69', '#6a6f64', '#a9977a', '#7a5f4c', '#9aa093'];
    for (let r = 26; r > 0; r--) { c.fillStyle = pal[r % 5]; c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.5 * r / 26, h * 0.5 * r / 26, 0, 0, 6.3); c.fill(); }
    pile(c, w, h, R);
  },
};
function pile(c, w, h, R) {
  const im = c.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 30; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  c.putImageData(im, 0, 0);
}
export function areaRug(o) {
  o = up(o, { w: 2.4, d: 1.7, pattern: 'persian', tint: 0xffffff });
  const round = o.pattern === 'braided';
  const k = new Kit('areaRug', [o.w, 0.014, o.d], { seed: o.seed, ao: 0 });
  const Mt = any(texMat('rug-' + o.pattern, RUGS[o.pattern] || RUGS.solid, { w: 256, h: 512, wrap: false }), o.tint);
  if (round) {
    const g = new THREE.CylinderGeometry(0.5, 0.5, 0.012, 32); g.translate(0, 0.006, 0);
    const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getZ(i) + 0.5, p.getX(i) + 0.5);
    k.add(Mt, g, 0, 0, 0, { keepUV: true, sx: o.w, sz: o.d });
  } else {
    k.box(rough(0x6f685c), o.w, 0.008, o.d, 0, 0, 0);
    k.quad(Mt, [0, 0, 1, 1], o.d - 0.004, o.w - 0.004, 0, 0.0086, 0, { rx: -PI / 2, rz: PI / 2 });
    k.box(rough(0x8a8272), o.w - 0.004, 0.0075, o.d - 0.004, 0, 0.0005, 0);
  }
  return k.done({ shadow: false });
}

// ---------- curtains (origin: wall plane, floor level, centered on the window) ----------
export function curtains(o) {
  o = up(o, { w: 1.6, h: 2.25, open: 0.6, color: 'cream', rod: 'dark', drop: null });
  const { w, h } = o, k = new Kit('curtains', [w + 0.5, h + 0.06, 0.16], { seed: o.seed, ao: 0.2, aoLo: 0.82 });
  const F = fabric(o.color), B = metal(o.rod), R = k.R, z = 0.09, drop = o.drop || h - 0.02;
  k.bar(B, 0.012, [-w / 2 - 0.22, h, z], [w / 2 + 0.22, h, z]);
  for (const sx of [-1, 1]) { k.sphere(B, 0.024, sx * (w / 2 + 0.23), h, z, { seg: 8 }); k.bar(B, 0.008, [sx * (w / 2 + 0.12), h, 0], [sx * (w / 2 + 0.12), h, z]); }
  const pw = (w / 2 + 0.2) * (1 - o.open * 0.72);
  for (const sx of [-1, 1]) {
    const folds = Math.max(4, Math.round(pw / 0.11)), n = folds * 5, amp = 0.022 + o.open * 0.022, pts = [];
    const ph = R() * 6.28;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = t * pw, zz = Math.sin(t * folds * TAU + ph + Math.sin(t * 7 + ph) * 0.9) * amp * (0.6 + 0.4 * Math.sin(t * 11 + ph * 2));
      pts.push([x, zz]);
    }
    const x0 = sx > 0 ? w / 2 + 0.2 - pw : -w / 2 - 0.2;
    k.add(F, sheetGeo(pts, 0, drop), x0, h - 0.035 - drop, z, { grain: 0, grad: [0.86, 1] });
    for (let i = 0; i < 7; i++) k.torus(B, 0.018, 0.003, x0 + pw * (i + 0.5) / 7, h - 0.004, z, { ry: PI / 2, seg: 4, rseg: 8 });
  }
  return k.done({ shadow: false });
}

// ---------- wall decor (origin: wall plane, centered) ----------
const ART = { land1: [3, 2], land2: [3, 2], land3: [3, 2], abs1: [1, 1], abs2: [1, 1], photo1: [4, 3], photo2: [3, 4], photo3: [4, 3], botan: [3, 4] };
export const ART_KINDS = Object.keys(ART);
function artUV(kind) {
  const r = artAtlas.region(kind), [aw, ah] = ART[kind], fu = Math.min(1, aw / ah), fv = Math.min(1, ah / aw);
  return [r[0], r[3] - (r[3] - r[1]) * fv, r[0] + (r[2] - r[0]) * fu, r[3]];
}
export function wallArt(o) {
  o = up(o, { kind: 'land1', w: 0.9, frame: 'black', mat: 0.06, texture: null });
  const [aw, ah] = ART[o.kind] || [3, 2], w = o.w, h = o.h || w * ah / aw, fw = o.frameW || 0.028, dp = 0.03;
  const k = new Kit('wallArt', [w, h, dp], { seed: o.seed, ao: 0 });
  const Fm = o.frame === 'gold' ? metal('gold') : o.frame === 'white' ? paint(0xf1efe9) : wood(o.frame === 'wood' ? 'oak' : o.frame === 'walnut' ? 'walnut' : 'black');
  k.box(Fm, w, fw, dp, 0, h / 2 - fw, 0.015 - dp / 2 + dp / 2); k.box(Fm, w, fw, dp, 0, -h / 2, dp / 2);
  for (const sx of [-1, 1]) k.box(Fm, fw, h - fw * 2, dp, sx * (w / 2 - fw / 2), -h / 2 + fw, dp / 2, { grain: 1 });
  const iw = w - fw * 2, ih = h - fw * 2, m = Math.min(o.mat, iw * 0.2);
  k.box(paint(0xf2efe6), iw + 0.01, ih + 0.01, 0.012, 0, -ih / 2 - 0.005, 0.008);
  const S = o.texture ? any(screenMat(o.texture, false)) : any(M.art);
  k.quad(S, o.texture ? [0, 0, 1, 1] : artUV(o.kind), iw - m * 2, ih - m * 2, 0, 0, 0.0146);
  return k.done({ shadow: false });
}
/** small free-standing or wall photo frame handled in props.pictureFrame; this is a gallery group of 3-5 frames */
export function galleryWall(o) {
  o = up(o, { w: 1.8, seed: 3 });
  const g = new THREE.Group(); g.name = 'galleryWall';
  const R = rng(o.seed), kinds = ['photo1', 'botan', 'photo2', 'land2', 'photo3', 'abs1'];
  let x = -o.w / 2;
  for (let i = 0; i < 5 && x < o.w / 2 - 0.2; i++) {
    const kind = kinds[(i + (o.seed | 0)) % kinds.length], w = 0.26 + R() * 0.2;
    const a = wallArt({ kind, w, frame: ['black', 'wood', 'white'][i % 3], mat: 0.035, frameW: 0.018 });
    a.position.set(x + w / 2, (R() - 0.5) * 0.2, 0); g.add(a); x += w + 0.07;
  }
  g.userData.size = [o.w, 0.7, 0.03]; g.userData.parts = {};
  return g;
}
export function wallClock(o) {
  o = up(o, { d: 0.32, rim: 'black', hour: 10, minute: 9 });
  const r = o.d / 2, k = new Kit('wallClock', [o.d, o.d, 0.045], { seed: o.seed, ao: 0 });
  const Rm = o.rim === 'wood' ? wood('walnut') : o.rim === 'steel' ? chrome() : gloss(0x1a1a1c);
  k.lathe(Rm, [[0.001, 0], [r, 0], [r, 0.036], [r - 0.004, 0.042], [r - 0.02, 0.04], [r - 0.022, 0.03]], 0, 0, 0, { seg: 28, rx: PI / 2 });
  const f = decalAtlas.region('clock');
  const g = new THREE.CircleGeometry(r - 0.02, 28), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, f[0] + (f[2] - f[0]) * uv.getX(i), f[1] + (f[3] - f[1]) * uv.getY(i));
  k.add(any(M.decal), g, 0, 0, 0.031, { keepUV: true });
  const hands = k.part('hands', 0, 0, 0.034), Bk = paint(0x151515);
  const ha = -((o.hour % 12) + o.minute / 60) / 12 * TAU, ma = -o.minute / 60 * TAU;
  hands.box(Bk, 0.011, r * 0.5, 0.002, 0, -0.012, 0, { rz: ha }); hands.box(Bk, 0.007, r * 0.76, 0.002, 0, -0.014, 0.0025, { rz: ma });
  hands.cyl(Bk, 0.009, 0.006, 0, 0, 0, { rx: PI / 2, seg: 8 });
  return k.done({ shadow: false });
}
export function mirror(o) {
  o = up(o, { w: 0.6, h: 0.9, frame: 'wood', round: false, standing: false });
  const { w } = o, h = o.round ? w : o.h;
  const k = new Kit('mirror', [w, o.standing ? h + 0.1 : h, o.standing ? 0.4 : 0.03], { seed: o.seed, ao: 0 });
  const Fm = o.frame === 'gold' ? metal('gold') : o.frame === 'black' ? metal('black') : o.frame === 'white' ? paint(0xf1efe9) : wood('walnut');
  const P = o.standing ? k.part('panel', 0, 0.1 + h / 2, 0) : k;
  if (o.standing) P.g.userData.dynamic = false;
  const silver = (geo, x, y, z) => {  // pale reflective-looking gradient baked per vertex
    P.add(gloss(0xc5d0d6), geo, x, y, z, { keepUV: true });
  };
  if (o.round) {
    P.torus(Fm, w / 2 - 0.012, 0.014, 0, 0, 0.014, { seg: 8, rseg: 32 });
    P.cyl(paint(0x3a3a3a), w / 2 - 0.012, 0.008, 0, 0, 0, { rx: PI / 2, seg: 32 });
    silver(new THREE.CircleGeometry(w / 2 - 0.02, 32), 0, 0, 0.0095);
  } else {
    const fw = 0.035;
    P.box(Fm, w, fw, 0.028, 0, h / 2 - fw, 0.014); P.box(Fm, w, fw, 0.028, 0, -h / 2, 0.014);
    for (const sx of [-1, 1]) P.box(Fm, fw, h - fw * 2, 0.028, sx * (w / 2 - fw / 2), -h / 2 + fw, 0.014, { grain: 1 });
    P.box(paint(0x3a3a3a), w - fw * 2, h - fw * 2, 0.008, 0, -h / 2 + fw, 0.004);
    const g = new THREE.PlaneGeometry(w - fw * 2, h - fw * 2, 1, 4);
    silver(g, 0, 0, 0.0085);
  }
  // gradient: brighter toward the top, like a reflected ceiling
  if (o.standing) {
    P.g.rotation.x = -0.14;
    for (const sx of [-1, 1]) { k.bar(Fm, 0.012, [sx * (w / 2 - 0.02), 0, 0.1], [sx * (w / 2 - 0.02), h * 0.55, -0.03]); k.bar(Fm, 0.012, [sx * (w / 2 - 0.02), 0, -0.3], [sx * (w / 2 - 0.02), h * 0.55, -0.03]); }
  }
  const g = k.done({ shadow: o.standing ? [w * 0.5, 0.2] : false });
  g.traverse(m => {
    if (m.isMesh && m.material === M.gloss) {
      const p = m.geometry.attributes.position, c = m.geometry.attributes.color, n = m.geometry.attributes.normal;
      for (let i = 0; i < p.count; i++) if (n.getZ(i) > 0.9 && Math.abs(c.getX(i) - c.getZ(i)) < 0.2 && c.getY(i) > 0.4) { const t = (p.getY(i) + h / 2) / h, kk = 0.72 + 0.4 * t; c.setXYZ(i, c.getX(i) * kk, c.getY(i) * kk, c.getZ(i) * kk); }
    }
  });
  return g;
}

// ---------- plants ----------
/** curved leaf blade from origin along +Z bending down; returns geometry */
export function leafGeo(len, wid, bend = 0.5, segs = 5, fold = 0.25) {
  const pos = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, a = t * bend, z = Math.sin(a) / (bend || 1) * len, y = (1 - Math.cos(a)) / (bend || 1) * -len + 0;
    const ww = wid * Math.pow(Math.sin(Math.min(1, t * 1.06 + 0.03) * PI), 0.55) * 0.5 + (i === 0 ? wid * 0.04 : 0);
    pos.push(-ww, y + ww * fold, z, 0, y, z, ww, y + ww * fold, z);
    if (i < segs) { const b = i * 3; idx.push(b, b + 1, b + 3, b + 1, b + 4, b + 3, b + 1, b + 2, b + 4, b + 2, b + 5, b + 4); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return twoSided(g);
}
export function planter(k, kind, r, h, color) {
  const S = kind === 'terracotta' ? rough(color || 0xb0664a) : kind === 'basket' ? fabric(color || 0xb39a70) : gloss(color || 0xe8e4da);
  shell(k, S, [[r * 0.72, 0], [r * 0.78, 0.01], [r, h - 0.012], [r * 1.03, h - 0.01], [r * 1.03, h]], 0, 0, 0, { seg: 16, wall: 0.012 });
  k.cyl(rough(0x33271e), r * 0.94, 0.01, 0, h - 0.04, 0, { seg: 16 });
  k.cyl(S, r * 0.72, 0.004, 0, 0, 0, { seg: 16 });
}
export function plant(o) {
  o = up(o, { kind: 'fiddle', h: null, pot: null, seed: 1 });
  const kind = o.kind, H = o.h || { fiddle: 1.5, snake: 0.85, pothos: 0.42, palm: 1.6, fern: 0.5 }[kind] || 1;
  const pr = { fiddle: 0.17, snake: 0.13, pothos: 0.1, palm: 0.19, fern: 0.12 }[kind] || 0.15, ph = pr * (kind === 'pothos' || kind === 'fern' ? 1.3 : 1.7);
  const spread = { fiddle: 0.7, snake: 0.36, pothos: 0.5, palm: 1.1, fern: 0.6 }[kind] || 0.6;
  const k = new Kit('plant', [spread, H, spread], { seed: o.seed, ao: 0.1 }), R = k.R;
  planter(k, o.pot || { fiddle: 'ceramic', snake: 'terracotta', pothos: 'ceramic', palm: 'basket', fern: 'terracotta' }[kind], pr, ph, o.potColor);
  const greens = [0x3f6a3a, 0x4a7a42, 0x356034, 0x5a8448, 0x2f5630];
  const L = (geo, x, y, z, ry, rx, c) => k.add(paint(c), geo, x, y, z, { ry, rx, keepUV: true });
  if (kind === 'fiddle') {
    const T = wood(0x6a5440);
    for (const [ox, top] of [[0, 0.93], [0.03, 0.7]]) {
      k.tube(T, [[ox, ph - 0.05, 0], [ox * 2 + 0.02, H * 0.35 * top, 0.01], [ox * 3 - 0.02, H * 0.62 * top, -0.01], [ox * 4 + 0.01, H * top, 0]], 0.013, { seg: 6, steps: 8 });
      const nL = top > 0.9 ? 17 : 9;
      for (let i = 0; i < nL; i++) {
        const t = 0.3 + 0.7 * i / (nL - 1), y = H * t * top, a = i * 2.4 + R() + ox * 40, len = 0.34 - t * 0.1 + R() * 0.06;
        L(leafGeo(len, len * 0.6, 0.7 + R() * 0.6, 5, 0.14), ox * (1 + t * 3) + Math.sin(a) * 0.015, y, Math.cos(a) * 0.015, a, -0.95 + t * 0.6 + R() * 0.25, greens[i % 5]);
      }
    }
  } else if (kind === 'snake') {
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4 + R(), rr = R() * pr * 0.5, len = (H - ph) * (0.55 + R() * 0.5);
      L(leafGeo(len, 0.055 + R() * 0.02, 0.12 + R() * 0.2, 4, 0.5), Math.sin(a) * rr, ph - 0.05, Math.cos(a) * rr, a, -PI / 2 + 0.1 + R() * 0.16, i % 3 ? greens[i % 5] : mix(greens[1], 0xb9b46a, 0.35));
    }
  } else if (kind === 'palm') {
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * TAU + R() * 0.5, len = (H - ph) * (0.75 + R() * 0.3), tilt = 0.12 + R() * 0.5, sa = Math.sin(a), ca = Math.cos(a);
      const at = t => { const b = tilt + t * t * 0.95, rr = Math.sin(b) * len * t; return [sa * rr, ph - 0.05 + Math.cos(b * 0.8) * len * t, ca * rr]; };
      const pts = []; for (let j = 0; j <= 5; j++) pts.push(at(j / 5));
      k.tube(paint(0x5f7742), pts, 0.006, { seg: 4, steps: 7 });
      const pos = [], nL = 15;
      for (let j = 0; j < nL; j++) {
        const t = 0.22 + 0.78 * j / (nL - 1), p0 = at(t - 0.018), p1 = at(t + 0.018), ll = (0.3 - Math.abs(t - 0.55) * 0.25) * (0.8 + R() * 0.3);
        for (const s2 of [-1, 1]) {
          const tx = p1[0] - p0[0], ty = p1[1] - p0[1], tz = p1[2] - p0[2], tl = Math.hypot(tx, ty, tz) || 1;
          // side direction: horizontal perpendicular to the frond
          const px = ca * s2, pz = -sa * s2;
          pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], (p0[0] + p1[0]) / 2 + px * ll * 0.8 + tx / tl * ll * 0.55, (p0[1] + p1[1]) / 2 - ll * 0.42 + ty / tl * ll * 0.3, (p0[2] + p1[2]) / 2 + pz * ll * 0.8 + tz / tl * ll * 0.55);
        }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
      k.add(paint(greens[i % 5]), twoSided(g), 0, 0, 0, { keepUV: true });
    }
  } else { // pothos / fern: mound of small leaves on short arcs
    const fern = kind === 'fern';
    for (let i = 0; i < (fern ? 22 : 26); i++) {
      const a = i * 2.4 + R(), len = (fern ? 0.3 : 0.1) + R() * (fern ? 0.14 : 0.05), tilt = -1.1 + R() * 1.2, rr = R() * pr * 0.8;
      L(leafGeo(len, fern ? 0.085 : len * 0.8, fern ? 1.5 : 0.8, fern ? 5 : 3, 0.2), Math.sin(a) * rr, ph - 0.03 + (fern ? 0 : R() * (H - ph) * 0.6 * (1 - rr / pr * 0.6)), Math.cos(a) * rr, a, tilt, greens[i % 5]);
    }
    if (!fern) for (let i = 0; i < 3; i++) { // trailing vines
      const a = i * 2.1 + 0.4; const pts = [[0, ph, 0], [Math.sin(a) * pr * 1.1, ph + 0.02, Math.cos(a) * pr * 1.1], [Math.sin(a) * pr * 1.35, ph - 0.12, Math.cos(a) * pr * 1.35], [Math.sin(a) * pr * 1.3, ph - 0.26, Math.cos(a) * pr * 1.3]];
      k.tube(leaf(0x4d6a3a), pts, 0.003, { seg: 3, steps: 6 });
      for (let j = 1; j < 4; j++) L(leafGeo(0.09, 0.07, 0.6, 3, 0.2), pts[j][0], pts[j][1], pts[j][2], a + (j % 2 ? 0.8 : -0.8), 0.6, greens[(i + j) % 5]);
    }
  }
  return k.done({ round: true, shadow: [pr * 1.5, pr * 1.5] });
}

export function coatRack(o) {
  o = up(o, { h: 1.75, wood: 'walnut', coat: false });
  const h = o.h, k = new Kit('coatRack', [0.5, h, 0.5], { seed: o.seed, ao: 0.15 }), W = wood(o.wood);
  k.cyl(W, 0.022, h - 0.03, 0, 0.03, 0, { seg: 10, r2: 0.018, grain: 1 });
  k.sphere(W, 0.03, 0, h, 0, { seg: 10 });
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * TAU + 0.4, s = Math.sin(a), c = Math.cos(a);
    k.bar(W, 0.016, [s * 0.24, 0.012, c * 0.24], [0, 0.2, 0], { seg: 6 });
    k.tube(W, [[0, h - 0.2, 0], [s * 0.09, h - 0.15, c * 0.09], [s * 0.14, h - 0.07, c * 0.14]], 0.009, { seg: 5, steps: 5 });
    k.sphere(W, 0.013, s * 0.14, h - 0.07, c * 0.14, { seg: 6 });
  }
  if (o.coat) { // a jacket hanging from one hook
    const F = fabric('navy'), s = Math.sin(0.4), c = Math.cos(0.4);
    k.rbox(F, 0.4, 0.66, 0.11, 0.05, s * 0.13, h - 0.84, c * 0.13, { seg: 2, mx: 2, my: 3, ry: 0.4, bulge: { pz: 0.02 } });
    for (const sx of [-1, 1]) k.rbox(F, 0.11, 0.56, 0.1, 0.045, s * 0.13 + c * sx * 0.23, h - 0.78, c * 0.13 - s * sx * 0.23, { seg: 1, ry: 0.4, rz: sx * 0.08 });
  }
  return k.done({ round: true, shadow: [0.28, 0.28] });
}

// ---------- fireplace (origin: wall plane, floor level) ----------
export function fireplace(o) {
  o = up(o, { w: 1.5, h: 1.22, d: 0.36, lit: true, surround: 'soap', mantel: 0xf1eee6 });
  const { w, h, d } = o, k = new Kit('fireplace', [w, h, d], { seed: o.seed }), P = paint(o.mantel), S = stone(o.surround);
  const ow = 0.82, oh = 0.66;                   // firebox opening
  k.box(S, w + 0.3, 0.035, 0.5, 0, 0, 0.25);                                   // hearth slab
  for (const sx of [-1, 1]) { k.box(S, (w - ow) / 2 - 0.13, oh + 0.14, 0.03, sx * (ow / 2 + ((w - ow) / 2 - 0.13) / 2), 0.035, d - 0.05); k.box(P, 0.15, h - 0.1, d, sx * (w / 2 - 0.075), 0.035, d / 2); k.box(P, 0.18, 0.12, d + 0.012, sx * (w / 2 - 0.075), 0.035, d / 2 + 0.006); }
  k.box(S, ow, 0.14, 0.03, 0, 0.035 + oh, d - 0.05);
  k.box(P, w - 0.3, h - 0.1 - oh - 0.175 + 0.035, d - 0.04, 0, oh + 0.175, d / 2 - 0.02);
  k.box(P, w - 0.3, 0.03, d - 0.02, 0, h - 0.16, d / 2 - 0.01);
  k.rbox(P, w + 0.12, 0.06, d + 0.08, 0.008, 0, h - 0.06, d / 2 + 0.02);          // mantel shelf
  k.box(P, w + 0.04, 0.04, d + 0.03, 0, h - 0.1, d / 2 + 0.005);
  // firebox
  const Bk = rough(0x1d1b1a);
  k.box(Bk, ow, oh, 0.02, 0, 0.035, 0.03); k.box(Bk, ow, 0.012, d - 0.08, 0, 0.035, d / 2 - 0.04);
  for (const sx of [-1, 1]) k.box(Bk, 0.02, oh, d - 0.08, sx * (ow / 2 + 0.01), 0.035, d / 2 - 0.04);
  k.box(Bk, ow, 0.02, d - 0.08, 0, 0.035 + oh, d / 2 - 0.04);
  const I = metal('black');
  for (let i = 0; i < 5; i++) k.bar(I, 0.008, [-0.24 + i * 0.12, 0.1, 0.08], [-0.24 + i * 0.12, 0.1, d - 0.12], { seg: 5 });
  for (const sx of [-1, 1]) { k.bar(I, 0.01, [sx * 0.26, 0.047, 0.1], [sx * 0.26, 0.1, 0.1], { seg: 5 }); k.bar(I, 0.01, [sx * 0.26, 0.047, d - 0.14], [sx * 0.26, 0.17, d - 0.14], { seg: 5 }); }
  const Lg = wood(0x4a3526);
  k.bar(Lg, 0.05, [-0.27, 0.16, 0.14], [0.26, 0.155, 0.16], { seg: 8 }); k.bar(Lg, 0.045, [-0.24, 0.155, 0.23], [0.27, 0.16, 0.21], { seg: 8 }); k.bar(Lg, 0.04, [-0.2, 0.235, 0.2], [0.22, 0.24, 0.15], { seg: 8 });
  if (o.lit) {
    const em = k.part('embers', 0, 0.1, 0.17);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true }); mat.name = 'f-embers';
    for (let i = 0; i < 7; i++) em.rbox(any(mat, [0xd9702c, 0xe0913a, 0xc9582a][i % 3]), 0.07 + k.R() * 0.05, 0.022, 0.05, 0.01, -0.21 + i * 0.07, -0.02 + (i % 2) * 0.008, (k.R() - 0.5) * 0.08);
    em.rbox(any(mat, 0xe9a04a), 0.36, 0.012, 0.03, 0.005, 0, 0.1, 0.01);
    k.g.userData.emberMaterial = mat;
    /** slow calm pulse (0.25 Hz, small swing); call from the scene update with time in seconds */
    k.g.userData.update = t => { const v = 0.86 + 0.14 * Math.sin(t * 1.57); mat.color.setRGB(v, v * 0.96, v * 0.9); };
  }
  return k.done({ shadow: [w * 0.6, 0.4], shadowAt: [0, d / 2] });
}

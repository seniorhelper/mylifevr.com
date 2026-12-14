// Bedroom, kitchen/dining and bathroom furniture.
import { THREE, Kit, legs4, rboxGeo, mix, shade, TAU, PI, sheetGeo } from './furn-core.js';
import { M, wood, fabric, leather, metal, chrome, paint, gloss, rough, stone, glow, glass, any, screenMat, decalAtlas, WOODS } from './fmats.js';
import { pillow, upholstery, mirror } from './furn-living.js';

const up = (o, d) => { const r = Object.assign({}, d); if (o) for (const k in o) if (o[k] !== undefined) r[k] = o[k]; return r; }; // undefined options keep their defaults
/** cabinet finish: wood name, or 'white' / 'gray' / 'navy' / 'sage' / hex for painted */
const PAINTED = { white: 0xf0eee8, gray: 0x8e9294, navy: 0x2f3f56, sage: 0x8a9a86, black: 0x242526, cream: 0xe6dfcc, blue: 0x5f7f9c, green: 0x4f6a57 };
export function finish(v) { return typeof v === 'number' ? paint(v) : PAINTED[v] != null ? paint(PAINTED[v]) : wood(v); }

/** handle on a front. kind: 'bar' | 'knob' | 'cup' | 'none'. vertical bars for doors */
export function handle(k, kind, x, y, z, vertical = false, S = metal('dark'), len = 0.12) {
  if (kind === 'none') return;
  if (kind === 'knob') { k.cyl(S, 0.006, 0.014, x, y, z, { rx: PI / 2, seg: 6 }); k.sphere(S, 0.013, x, y, z + 0.02, { seg: 8 }); return; }
  if (kind === 'cup') { k.rbox(S, 0.09, 0.03, 0.022, 0.01, x, y - 0.015, z + 0.011); return; }
  const a = vertical ? [x, y - len / 2, z + 0.026] : [x - len / 2, y, z + 0.026], b = vertical ? [x, y + len / 2, z + 0.026] : [x + len / 2, y, z + 0.026];
  k.bar(S, 0.0055, a, b, { seg: 6 });
  for (const t of [0.12, 0.88]) k.bar(S, 0.004, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z], [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z + 0.026], { seg: 4 });
}
/** door/drawer front centered on x, bottom at y, back face at z. style: 'slab' | 'shaker' */
export function front(k, S, w, h, x, y, z, o = {}) {
  const t = 0.018, style = o.style || 'slab';
  k.box(S, w, h, t, x, y, z + t / 2, { grain: o.grain ?? (w > h ? 0 : 1), c: o.c });
  if (style === 'shaker' && w > 0.16 && h > 0.16) {
    const f = Math.min(0.055, w * 0.22), e = 0.004, c = shade(o.c ?? S.c, 1.03);
    k.box(S, w, f, e, x, y, z + t + e / 2, { c, grain: 0 }); k.box(S, w, f, e, x, y + h - f, z + t + e / 2, { c, grain: 0 });
    for (const sx of [-1, 1]) k.box(S, f, h - f * 2, e, x + sx * (w / 2 - f / 2), y + f, z + t + e / 2, { c, grain: 1 });
  }
  const hk = o.handle || 'bar';
  if (hk !== 'none') {
    if (o.door) handle(k, hk, x + (o.door === 'L' ? 1 : -1) * (w / 2 - 0.04), o.handleY != null ? y + o.handleY : y + h / 2, z + t + (style === 'shaker' ? 0.004 : 0), true, o.hs);
    else handle(k, hk, x, y + h / 2, z + t + (style === 'shaker' && h > 0.16 ? 0.004 : 0), false, o.hs, Math.min(0.14, w * 0.4));
  }
}
/**
 * Casework: carcass plus a grid of fronts. rows: [{ h (fraction), n (fronts across), type: 'drawer'|'door' }] listed top to bottom.
 * o: { style, handle, toe (toe-kick height), inter (interactive: fronts become dynamic parts named prefix+index), prefix, top (bool: draw a top panel), gap }
 */
export function casework(k, S, w, h, d, x, y, z, rows, o = {}) {
  const toe = o.toe ?? 0, gap = o.gap ?? 0.004, zf = z + d / 2, body = { ...S, c: shade(S.c, 0.9) };
  k.box(body, w, h - toe, d - 0.02, x, y + toe, z - 0.01, { grain: 1 });
  if (toe) k.box(paint(0x1c1c1c), w - 0.01, toe, d - 0.09, x, y, z - 0.02);
  if (o.inter) k.box(paint(0x16130f), w - 0.03, h - toe - 0.03, 0.002, x, y + toe + 0.015, zf - 0.0195);
  const total = rows.reduce((a, r) => a + r.h, 0), fh = h - toe - gap;
  let yy = y + h, idx = 0; const made = [];
  for (const r of rows) {
    const rh = fh * r.h / total; yy -= rh;
    const n = r.n || 1, fw = (w - gap) / n;
    for (let i = 0; i < n; i++) {
      const fx = x - w / 2 + gap / 2 + fw * (i + 0.5), ww = fw - gap, hh = rh - gap;
      const door = r.type === 'door' ? (n === 1 ? (o.hinge || 'L') : (i % 2 === 0 ? 'L' : 'R')) : null;
      const fo = { style: o.style, handle: r.handle || o.handle, door, hs: o.hs, handleY: r.handleY, c: o.frontC };
      if (o.inter) {
        const name = (o.prefix || (r.type === 'door' ? 'door' : 'drawer')) + ((o.start || 0) + idx);
        if (door) { // hinge on the far side from the handle
          const hx = fx + (door === 'L' ? -1 : 1) * ww / 2;
          const p = k.part(name, hx, yy + gap / 2, zf - 0.02); front(p, S, ww, hh, (door === 'L' ? 1 : -1) * ww / 2, 0, 0, fo);
          p.g.userData.hinge = door === 'L' ? -1 : 1; p.g.userData.kind = 'door'; made.push(p.g);
        } else {
          const p = k.part(name, fx, yy + gap / 2, zf - 0.02); front(p, S, ww, hh, 0, 0, 0, fo);
          const B = paint(0xcbb994), dd = Math.min(d - 0.08, 0.45), bh = Math.max(0.04, hh - 0.05);
          p.box(B, ww - 0.04, 0.008, dd, 0, 0.012, -dd / 2); p.box(B, ww - 0.04, bh, 0.01, 0, 0.012, -dd);
          for (const sx of [-1, 1]) p.box(B, 0.01, bh, dd, sx * (ww / 2 - 0.025), 0.012, -dd / 2);
          p.g.userData.kind = 'drawer'; p.g.userData.travel = dd - 0.05; made.push(p.g);
        }
      } else front(k, S, ww, hh, fx, yy + gap / 2, zf - 0.02, fo);
      idx++;
    }
  }
  return made;
}

// =============================== BEDROOM ===============================
const BEDS = { twin: [0.97, 1.9], full: [1.37, 1.9], queen: [1.52, 2.03], king: [1.93, 2.03], crib: [0.71, 1.32] };
function rumple(geo, amp, R) { // gentle wrinkles on upward faces
  const p = geo.attributes.position, n = geo.attributes.normal, a = R() * 6, b = R() * 6;
  for (let i = 0; i < p.count; i++) if (n.getY(i) > 0.5) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, p.getY(i) + amp * (Math.sin(x * 9 + a) * Math.cos(z * 7 + b) + 0.6 * Math.sin(x * 17 + z * 13 + a)));
  }
  geo.computeVertexNormals();
  return geo;
}
export function bed(o) {
  o = up(o, { size: 'queen', wood: 'walnut', bedding: 'white', throwColor: 'navy', headboard: 'panel', sleptIn: false, kid: false, seed: 1 });
  const [mw, ml] = BEDS[o.size] || BEDS.queen, w = mw + 0.1, d = ml + 0.12, hbH = o.kid ? 0.85 : o.headboard === 'none' ? 0.56 : 1.15;
  const k = new Kit('bed', [w, hbH, d], { seed: o.seed }), W = finish(o.wood), R = k.R;
  const railY = 0.16, mh = o.kid ? 0.16 : 0.26, mY = railY + 0.14, top = mY + mh, zH = -d / 2;
  // frame
  for (const sx of [-1, 1]) k.box(W, 0.035, 0.2, d - 0.06, sx * (w / 2 - 0.0175), railY, 0.01);
  k.box(W, w, 0.2, 0.035, 0, railY, d / 2 - 0.0175); k.box(paint(0x2a2623), w - 0.08, 0.02, d - 0.1, 0, railY + 0.1, 0);
  for (const sx of [-1, 1]) k.box(W, 0.06, railY + 0.22, 0.06, sx * (w / 2 - 0.03), 0, d / 2 - 0.03, { grain: 1 });
  if (o.headboard === 'upholstered') {
    const U = fabric(o.headColor || 'gray');
    k.rbox(U, w + 0.04, hbH - 0.2, 0.09, 0.04, 0, 0.2, zH + 0.045, { seg: 2, mx: 4, my: 2, bulge: { pz: 0.015 }, edge: 0.2 });
    for (const sx of [-1, 1]) k.box(W, 0.05, 0.2, 0.05, sx * (w / 2 - 0.05), 0, zH + 0.045);
  } else if (o.headboard !== 'none') {
    for (const sx of [-1, 1]) k.box(W, 0.06, hbH, 0.06, sx * (w / 2 - 0.03), 0, zH + 0.03, { grain: 1 });
    k.rbox(W, w - 0.08, 0.07, 0.07, 0.01, 0, hbH - 0.07, zH + 0.03);
    if (o.headboard === 'slat') { const n = Math.round((w - 0.12) / 0.11); for (let i = 0; i < n; i++) k.box(W, 0.05, hbH - 0.45, 0.02, -w / 2 + 0.06 + (w - 0.12) * (i + 0.5) / n, 0.38, zH + 0.03, { grain: 1 }); k.box(W, w - 0.1, 0.06, 0.03, 0, 0.34, zH + 0.03); }
    else k.box(W, w - 0.1, hbH - 0.36, 0.025, 0, 0.3, zH + 0.03, { c: shade(W.c, 0.94) });
  }
  // mattress and bedding
  const Wh = fabric('white'), Bd = fabric(o.bedding), mz = 0.03;
  k.rbox(Wh, mw, mh, ml, 0.05, 0, mY, mz, { seg: 2, edge: 0.12 });
  const pn = mw > 1.3 ? 2 : 1, pw = mw > 1.8 ? 0.76 : mw > 1.3 ? 0.66 : 0.6;
  const dvL = ml * (o.sleptIn ? 0.58 : 0.7), dvZ = mz + ml / 2 - dvL / 2 + 0.03;
  // duvet: one soft volume draped over the mattress
  const dh = mh * 0.78 + 0.075, dg = rboxGeo(mw + 0.11, dh, dvL + 0.06, 0.07, { seg: 2, mx: 8, mz: 8, my: 1, bulge: { py: 0.025 } });
  rumple(dg, o.sleptIn ? 0.022 : 0.006, R);
  k.add(Bd, dg, o.sleptIn ? 0.05 : 0, top + 0.075 - dh, dvZ + 0.03, { ry: o.sleptIn ? 0.06 : 0, edge: 0.1, grad: [0.8, 1] });
  if (o.sleptIn) { // folded-back corner
    const fg = rboxGeo(mw * 0.62, 0.09, 0.42, 0.04, { seg: 2, mx: 4, mz: 3, bulge: { py: 0.025 } }); rumple(fg, 0.015, R);
    k.add(Bd, fg, -mw * 0.14, top + 0.03, dvZ - dvL / 2 + 0.2, { ry: -0.32, c: shade(Bd.c, 0.95), edge: 0.15 });
  } else { // tidy sheet fold + throw blanket
    k.rbox(Wh, mw + 0.125, 0.05, 0.24, 0.024, 0, top + 0.04, dvZ - dvL / 2 + 0.1, { seg: 2, mx: 3, bulge: { py: 0.006 } });
    if (o.throwColor && !o.kid) { const T = fabric(o.throwColor); k.rbox(T, mw + 0.15, mh * 0.6 + 0.1, 0.5, 0.075, 0, top + 0.09 - mh * 0.6 - 0.1, mz + ml / 2 - 0.36, { seg: 2, mx: 6, mz: 2, bulge: { py: 0.022 }, edge: 0.1 }); }
  }
  for (let i = 0; i < pn; i++) {
    const px = pn === 1 ? 0 : (i - 0.5) * (mw / 2 + 0.02), askew = o.sleptIn ? (i ? 0.25 : -0.12) : 0;
    k.rbox(Wh, pw, 0.15, 0.44, 0.07, px + (o.sleptIn ? 0.04 * (i ? 1 : -1) : 0), top - 0.01, mz - ml / 2 + 0.27 + (o.sleptIn && i ? 0.08 : 0), { seg: 2, mx: 3, mz: 2, bulge: { py: 0.045 }, ry: askew, rx: o.sleptIn ? 0 : -0.25, edge: 0.22 });
  }
  if (!o.sleptIn && !o.kid && pn === 2) pillow(k, fabric(o.throwColor || 'navy'), 0.46, 0.34, 0.12, 0, top + 0.07, mz - ml / 2 + 0.52, { rx: -0.35 });
  if (o.kid) { // low guard rail and a soft toy shape
    k.box(W, 0.025, 0.26, ml * 0.45, w / 2 - 0.0125, railY + 0.2, -ml * 0.16);
    k.sphere(fabric('beige'), 0.07, -mw * 0.2, top + 0.13, mz - ml / 2 + 0.6, { seg: 10, sy: 1.15 }); k.sphere(fabric('beige'), 0.05, -mw * 0.2, top + 0.24, mz - ml / 2 + 0.6, { seg: 10 });
    for (const sx of [-1, 1]) k.sphere(fabric('beige'), 0.02, -mw * 0.2 + sx * 0.04, top + 0.285, mz - ml / 2 + 0.6, { seg: 6 });
  }
  const g = k.done({ shadow: [w * 0.56, d * 0.55] });
  g.userData.anchors = { pillow: [0, top + 0.1, mz - ml / 2 + 0.3], side: [w / 2 + 0.45, 0, 0.1] };
  return g;
}
export function kidBed(o) { const g = bed(up(o, { size: 'twin', kid: true, bedding: 'blue', wood: 'white', headboard: 'panel' })); g.name = 'kidBed'; return g; }
export function crewBunk(o) {
  o = up(o, { double: false, blanket: 'charcoal', frame: 'dark' });
  const w = 0.99, d = 2.0, h = o.double ? 1.72 : 0.9;
  const k = new Kit('crewBunk', [w, h, d], { seed: o.seed }), Fm = metal(o.frame), Wh = fabric('white'), Bl = fabric(o.blanket);
  const levels = o.double ? [0.32, 1.22] : [0.38];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(Fm, 0.04, h - (sz > 0 && !o.double ? 0.3 : 0), 0.04, sx * (w / 2 - 0.02), 0, sz * (d / 2 - 0.02));
  for (const sz of [-1, 1]) { const hh = h - (sz > 0 && !o.double ? 0.3 : 0); k.bar(Fm, 0.016, [-w / 2 + 0.03, hh - 0.03, sz * (d / 2 - 0.02)], [w / 2 - 0.03, hh - 0.03, sz * (d / 2 - 0.02)]); for (let i = 1; i < 5; i++) k.bar(Fm, 0.008, [-w / 2 + w * i / 5, levels[levels.length - 1], sz * (d / 2 - 0.02)], [-w / 2 + w * i / 5, hh - 0.03, sz * (d / 2 - 0.02)], { seg: 5 }); }
  for (const y of levels) {
    for (const sx of [-1, 1]) k.box(Fm, 0.03, 0.06, d - 0.06, sx * (w / 2 - 0.02), y - 0.06, 0);
    k.rbox(Wh, w - 0.08, 0.15, d - 0.1, 0.04, 0, y, 0, { seg: 1, edge: 0.1 });
    k.rbox(Bl, w - 0.06, 0.05, d * 0.66, 0.02, 0, y + 0.125, d * 0.15, { seg: 1, mx: 3, mz: 3, bulge: { py: 0.008 } });
    for (const sx of [-1, 1]) k.rbox(Bl, 0.02, 0.15, d * 0.66, 0.009, sx * (w / 2 - 0.03), y + 0.01, d * 0.15);
    k.rbox(Wh, w - 0.06, 0.02, 0.16, 0.008, 0, y + 0.16, d * 0.15 - d * 0.33 + 0.09);
    k.rbox(Wh, 0.56, 0.12, 0.36, 0.055, 0, y + 0.14, -d / 2 + 0.27, { seg: 2, mx: 3, mz: 2, bulge: { py: 0.03 }, edge: 0.2 });
  }
  if (o.double) { for (let i = 0; i < 4; i++) k.bar(Fm, 0.012, [w / 2 - 0.02, 0.36 + i * 0.27, d / 2 - 0.32], [w / 2 - 0.02, 0.36 + i * 0.27, d / 2 - 0.02]); k.bar(Fm, 0.014, [w / 2 - 0.02, 0.1, d / 2 - 0.32], [w / 2 - 0.02, 1.5, d / 2 - 0.32]); }
  return k.done();
}
export function nightstand(o) {
  o = up(o, { w: 0.5, h: 0.6, d: 0.42, wood: 'walnut', drawers: 2, interactive: false, handle: 'knob' });
  const { w, h, d } = o, k = new Kit('nightstand', [w, h, d], { seed: o.seed }), W = finish(o.wood);
  k.rbox(W, w + 0.02, 0.025, d + 0.015, 0.006, 0, h - 0.025, 0.005);
  casework(k, W, w, h - 0.025 - 0.1, d, 0, 0.1, 0, Array.from({ length: o.drawers }, () => ({ h: 1, type: 'drawer' })), { handle: o.handle, inter: o.interactive, hs: metal('brass') });
  legs4(k, W, w - 0.06, d - 0.06, 0.1, 0.045, 'taper');
  return k.done();
}
export function dresser(o) {
  o = up(o, { w: 1.4, h: 0.86, d: 0.48, wood: 'walnut', rows: 3, cols: 2, interactive: false, handle: 'bar' });
  const { w, h, d } = o, k = new Kit('dresser', [w, h, d], { seed: o.seed }), W = finish(o.wood);
  k.rbox(W, w + 0.02, 0.028, d + 0.015, 0.006, 0, h - 0.028, 0.005);
  casework(k, W, w, h - 0.028 - 0.1, d, 0, 0.1, 0, Array.from({ length: o.rows }, (_, i) => ({ h: i === 0 ? 0.8 : 1, n: o.cols, type: 'drawer' })), { handle: o.handle, inter: o.interactive });
  legs4(k, W, w - 0.08, d - 0.08, 0.1, 0.05, 'taper');
  return k.done();
}
export function wardrobe(o) {
  o = up(o, { w: 1.1, h: 2.0, d: 0.6, wood: 'white', interactive: false, style: 'shaker' });
  const { w, h, d } = o, k = new Kit('wardrobe', [w, h, d], { seed: o.seed }), W = finish(o.wood);
  k.box(W, w + 0.03, 0.04, d + 0.02, 0, h - 0.04, 0.005);
  if (o.interactive) { // hollow carcass with a rail and hanging clothes
    const t = 0.02, dk = { ...W, c: shade(W.c, 0.85) };
    for (const sx of [-1, 1]) k.box(dk, t, h - 0.04, d, sx * (w / 2 - t / 2), 0, 0, { grain: 1 });
    k.box(dk, w - t * 2, h - 0.04, 0.01, 0, 0, -d / 2 + 0.005, { grain: 1 }); k.box(dk, w - t * 2, 0.08, d - 0.02, 0, 0, 0); k.box(dk, w - t * 2, t, d - 0.03, 0, h - 0.34, 0);
    k.bar(chrome(), 0.012, [-w / 2 + t, h - 0.42, 0], [w / 2 - t, h - 0.42, 0]);
    const cols = ['navy', 'gray', 'cream', 'rust', 'charcoal', 'sage'];
    for (let i = 0; i < 6; i++) { const x = -w / 2 + 0.14 + i * (w - 0.28) / 5; k.rbox(fabric(cols[i]), 0.05, 0.78 + (i % 3) * 0.1, 0.42, 0.02, x, h - 0.46 - 0.78 - (i % 3) * 0.1, 0, { grad: [0.85, 1] }); }
    const dw = w / 2 - 0.004;
    for (const sx of [-1, 1]) { const p = k.part(sx < 0 ? 'doorL' : 'doorR', sx * (w / 2), 0.08, d / 2 - 0.02); front(p, W, dw - 0.004, h - 0.13, -sx * dw / 2, 0, 0, { style: o.style, door: sx < 0 ? 'L' : 'R', handleY: 0.9 }); p.g.userData.hinge = sx; p.g.userData.kind = 'door'; }
  } else casework(k, W, w, h - 0.04, d, 0, 0, 0, [{ h: 1, n: 2, type: 'door', handleY: 0.98 }], { style: o.style, toe: 0.08 });
  return k.done();
}
export function desk(o) {
  o = up(o, { w: 1.3, h: 0.75, d: 0.62, wood: 'oak', drawers: true, interactive: false, legs: 'wood' });
  const { w, h, d } = o, k = new Kit('desk', [w, h, d], { seed: o.seed }), W = finish(o.wood), L = o.legs === 'metal' ? metal('black') : W;
  k.rbox(W, w, 0.03, d, 0.007, 0, h - 0.03, 0);
  if (o.drawers) {
    const pw = 0.4;
    casework(k, W, pw, h - 0.03 - 0.08, d - 0.06, w / 2 - pw / 2 - 0.02, 0.08, 0, [{ h: 0.7, type: 'drawer' }, { h: 1, type: 'drawer' }, { h: 1.3, type: 'drawer' }], { inter: o.interactive });
    for (const sz of [-1, 1]) k.box(L, 0.045, 0.08, 0.045, w / 2 - 0.05, 0, sz * (d / 2 - 0.06)), k.box(L, 0.045, 0.08, 0.045, w / 2 - pw + 0.01, 0, sz * (d / 2 - 0.06));
    for (const sz of [-1, 1]) k.box(L, 0.05, h - 0.03, 0.05, -w / 2 + 0.045, 0, sz * (d / 2 - 0.045), { grain: 1 });
    k.box(W, w - pw - 0.1, 0.07, 0.02, -pw / 2, h - 0.1, -d / 2 + 0.05); k.box(W, 0.02, 0.07, d - 0.12, -w / 2 + 0.045, h - 0.1, 0);
  } else {
    legs4(k, L, w - 0.09, d - 0.09, h - 0.03, 0.045, o.legs === 'metal' ? 'sq' : 'sq');
    k.box(W, w - 0.12, 0.07, d - 0.12, 0, h - 0.1, 0, { c: shade(W.c, 0.92) });
  }
  const g = k.done(); g.userData.anchors = { top: [0, h, 0], seat: [-(o.drawers ? 0.2 : 0), 0, d / 2 + 0.35] };
  return g;
}

// =============================== KITCHEN ===============================
export function faucet(k, x, y, z, o = {}) {
  const C = chrome(), h = o.h || 0.3, reach = o.reach || 0.2;
  k.cyl(C, 0.024, 0.035, x, y, z, { seg: 10 });
  k.tube(C, [[x, y + 0.03, z], [x, y + h * 0.75, z], [x, y + h, z + reach * 0.3], [x, y + h * 0.97, z + reach * 0.8], [x, y + h * 0.8, z + reach]], 0.011, { seg: 7, steps: 14 });
  k.bar(C, 0.006, [x + 0.022, y + 0.03, z], [x + 0.07, y + 0.07, z + 0.01], { seg: 5 });
}
function sinkBowl(k, w, d, x, y, z, S = metal('steel')) { // drop-in bowl whose rim sits at y
  const dp = 0.19, dk = { ...S, c: shade(S.c, 0.55) }, md = { ...S, c: shade(S.c, 0.75) };
  k.box(dk, w - 0.02, 0.004, d - 0.02, x, y - dp, z);
  k.box(md, w, dp, 0.004, x, y - dp, z - d / 2 + 0.002, { grad: [0.6, 1] }); k.box(md, w, dp, 0.004, x, y - dp, z + d / 2 - 0.002, { grad: [0.6, 1] });
  for (const sx of [-1, 1]) k.box(md, 0.004, dp, d, x + sx * (w / 2 - 0.002), y - dp, z, { grad: [0.6, 1] });
  for (const sx of [-1, 1]) k.box(S, 0.025, 0.004, d + 0.05, x + sx * (w / 2 + 0.0125), y, z);
  for (const sz of [-1, 1]) k.box(S, w + 0.05, 0.004, 0.025, x, y, z + sz * (d / 2 + 0.0125));
  k.cyl(chrome(), 0.022, 0.003, x, y - dp + 0.004, z, { seg: 10 });
}
function drawRange(k, o) {
  const w = 0.76, h = 0.915, d = 0.66, S = o.color === 'white' ? gloss(0xeeeeec) : o.color === 'black' ? gloss(0x1b1c1e) : metal('steel');
  k.box(S, w, h - 0.1, d - 0.03, 0, 0.1, -0.015); k.box(paint(0x161616), w - 0.02, 0.1, d - 0.1, 0, 0, -0.02);
  k.box(gloss(0x101112), w, 0.012, d - 0.02, 0, h - 0.012, -0.01);
  k.decal('stovetop', w - 0.06, d - 0.14, 0, h + 0.0008, 0.0, { rx: -PI / 2 });
  k.box(S, w, 0.13, 0.05, 0, h, -d / 2 + 0.025); k.box(gloss(0x101112), w * 0.3, 0.06, 0.004, 0, h + 0.04, -d / 2 + 0.052);
  // oven door
  const door = k.part(o.name || 'ovenDoor', 0, 0.16, d / 2 - 0.03, !!o.interactive);
  door.box(S, w - 0.01, 0.56, 0.035, 0, 0, 0.0175); door.box(gloss(0x0c0d0e), w - 0.2, 0.3, 0.004, 0, 0.12, 0.037);
  door.bar(chrome(), 0.011, [-w / 2 + 0.07, 0.5, 0.075], [w / 2 - 0.07, 0.5, 0.075]); for (const sx of [-1, 1]) door.bar(chrome(), 0.008, [sx * (w / 2 - 0.1), 0.5, 0.035], [sx * (w / 2 - 0.1), 0.5, 0.075], { seg: 5 });
  door.g.userData.kind = 'flap';
  k.box(S, w - 0.01, 0.13, 0.03, 0, 0.74, d / 2 - 0.03 + 0.015);
  for (let i = 0; i < 5; i++) { k.cyl(metal('dark'), 0.019, 0.022, -w / 2 + 0.1 + i * (w - 0.2) / 4, 0.805, d / 2 + 0.0, { rx: PI / 2, seg: 10 }); }
  k.box(S, w - 0.01, 0.045, 0.03, 0, 0.1, d / 2 - 0.03 + 0.015, { c: shade(S.c, 0.8) });
}
function drawHood(k, o) { // origin: wall plane (z=0) at the hood's bottom center
  const w = o.w || 0.76, S = metal('steel');
  const pts = [[-0.25, 0], [0.25, 0], [0.25, 0.2], [-0.12, 0.2], [-0.25, 0.05]];
  k.extrude(S, pts, w, 0, 0, 0.25, { ry: PI / 2 });
  k.box(S, w * 0.38, (o.chimney ?? 0.5), 0.26, 0, 0.2, 0.13);
  k.box(paint(0x2a2b2c), w - 0.06, 0.004, 0.4, 0, -0.002, 0.27);
  k.box(glow(0xfff3d6), 0.1, 0.004, 0.05, -w * 0.3, -0.004, 0.36); k.box(glow(0xfff3d6), 0.1, 0.004, 0.05, w * 0.3, -0.004, 0.36);
}
function drawFridge(k, o) {
  const w = o.w || 0.91, h = 1.78, d = 0.74, S = o.color === 'white' ? gloss(0xefefed) : o.color === 'black' ? gloss(0x1c1d1f) : metal('steel'), H = o.color === 'steel' || !o.color ? chrome() : metal('steel');
  k.box({ ...S, c: shade(S.c, 0.85) }, w, h - 0.02, d - 0.07, 0, 0.02, -0.035); k.box(paint(0x161616), w - 0.02, 0.06, d - 0.12, 0, 0, -0.04);
  const fz = d / 2 - 0.07, inter = !!o.interactive, pre = o.prefix || 'fridge';
  if (inter) k.box(paint(0xe9eef0), w - 0.04, h - 0.1, 0.002, 0, 0.06, fz - 0.001);
  const doorH = h - 0.72 - 0.004, dw = w / 2 - 0.003;
  for (const sx of [-1, 1]) {
    const p = k.part(pre + (sx < 0 ? 'DoorL' : 'DoorR'), sx * w / 2, 0.72, fz, inter);
    p.rbox(S, dw, doorH, 0.07, 0.012, -sx * dw / 2, 0, 0.035, { grain: 1 });
    p.bar(H, 0.011, [-sx * (dw - 0.05), 0.12, 0.105], [-sx * (dw - 0.05), doorH - 0.25, 0.105]);
    for (const t of [0.14, doorH - 0.27]) p.bar(H, 0.008, [-sx * (dw - 0.05), t, 0.07], [-sx * (dw - 0.05), t, 0.105], { seg: 5 });
    p.g.userData.hinge = sx; p.g.userData.kind = 'door';
  }
  const fr = k.part(pre + 'Freezer', 0, 0.07, fz, inter);
  fr.rbox(S, w - 0.004, 0.64, 0.07, 0.012, 0, 0, 0.035); fr.bar(H, 0.011, [-w / 2 + 0.1, 0.55, 0.105], [w / 2 - 0.1, 0.55, 0.105]);
  for (const sx of [-1, 1]) fr.bar(H, 0.008, [sx * (w / 2 - 0.12), 0.55, 0.07], [sx * (w / 2 - 0.12), 0.55, 0.105], { seg: 5 });
  fr.g.userData.kind = 'drawer'; fr.g.userData.travel = 0.4;
}
function drawDishwasher(k, o) {
  const w = 0.6, S = metal('steel');
  k.box(paint(0x161616), w - 0.02, 0.1, 0.5, 0, 0, -0.02);
  k.box(S, w - 0.006, 0.76, 0.03, 0, 0.1, 0.3); k.box(gloss(0x121314), w - 0.006, 0.07, 0.03, 0, 0.8, 0.3);
  k.bar(chrome(), 0.011, [-w / 2 + 0.07, 0.76, 0.35], [w / 2 - 0.07, 0.76, 0.35]); for (const sx of [-1, 1]) k.bar(chrome(), 0.008, [sx * (w / 2 - 0.1), 0.76, 0.315], [sx * (w / 2 - 0.1), 0.76, 0.35], { seg: 5 });
}
export function range(o) {
  o = up(o, { color: 'steel', hood: false, interactive: false });
  const k = new Kit('range', [0.76, o.hood ? 2.3 : 1.045, 0.66], { seed: o.seed });
  drawRange(k, o);
  if (o.hood) drawHood(k.part(null, 0, 1.68, -0.33, false), { chimney: 0.42 });
  const g = k.done(); g.userData.anchors = { burners: [[-0.2, 0.92, 0.12], [0.2, 0.92, 0.12], [-0.2, 0.92, -0.14], [0.2, 0.92, -0.14]] };
  return g;
}
/** wall-mounted hood. origin: wall plane, bottom center */
export function rangeHood(o) { o = up(o, { w: 0.76, chimney: 0.5 }); const k = new Kit('rangeHood', [o.w, 0.2 + o.chimney, 0.5], { ao: 0 }); drawHood(k, o); return k.done({ shadow: false }); }
export function refrigerator(o) {
  o = up(o, { color: 'steel', interactive: false });
  const k = new Kit('refrigerator', [0.91, 1.78, 0.74], { seed: o.seed }); drawFridge(k, o); return k.done();
}
export function dishwasher(o) { const k = new Kit('dishwasher', [0.6, 0.87, 0.62], {}); k.box(metal('steel'), 0.6, 0.77, 0.56, 0, 0.1, -0.02, { c: 0x9a9da0 }); drawDishwasher(k, o || {}); return k.done(); }
export function microwave(o) {
  o = up(o, { color: 'steel' });
  const w = 0.5, h = 0.29, d = 0.37, k = new Kit('microwave', [w, h, d], { ao: 0.03 }), S = o.color === 'black' ? gloss(0x1b1c1e) : o.color === 'white' ? gloss(0xeeeeec) : metal('steel');
  k.rbox(S, w, h - 0.012, d - 0.02, 0.008, 0, 0.012, -0.01); for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.cyl(paint(0x1a1a1a), 0.012, 0.012, sx * (w / 2 - 0.04), 0, sz * (d / 2 - 0.05), { seg: 6 });
  k.decal('microwave', w - 0.012, h - 0.024, 0, 0.012 + (h - 0.012) / 2, d / 2 - 0.0195);
  k.bar(chrome(), 0.007, [w * 0.2, 0.06, d / 2 + 0.006], [w * 0.2, h - 0.05, d / 2 + 0.006], { seg: 6 });
  return k.done({ shadowY: 0.003 });
}
const COUNTER_H = 0.915, BASE_D = 0.61, UP_Y = 1.37, UP_H = 0.76, UP_D = 0.33;
/**
 * Straight cabinet run along X (back toward -Z). Positions are meters from the LEFT end.
 * o: { length, sink (center x | true | false), stove (center x | true | false), fridge ('left'|'right'|false), dishwasher (bool, beside the sink),
 *      corner ('left'|'right'|false) + cornerLength (return leg toward +Z), upper (bool), hood (bool), cabinet (finish), counter (stone name), style, interactive, backsplash }
 */
export function kitchenRun(o) {
  o = up(o, { length: 3.6, sink: true, stove: true, fridge: 'right', dishwasher: true, corner: false, cornerLength: 1.8, upper: true, hood: true, cabinet: 'white', counter: 'granite', style: 'shaker', interactive: false, backsplash: true, handle: 'bar', microwave: false });
  const L = o.length, d = BASE_D + 0.03, k = new Kit('kitchenRun', [L, o.upper ? UP_Y + UP_H : COUNTER_H + 0.04, d], { seed: o.seed });
  const C = finish(o.cabinet), T = stone(o.counter), X0 = -L / 2, zc = 0, anchors = { counter: [] };
  // fixed appliances
  const fixed = [];
  let a = 0, b = L;
  if (o.fridge === 'left') { fixed.push({ t: 'fridge', x0: 0, x1: 0.93 }); a = 0.93; } else if (o.fridge === 'right') { fixed.push({ t: 'fridge', x0: L - 0.93, x1: L }); b = L - 0.93; }
  const cornerW = o.corner ? 0.64 : 0;
  if (o.corner === 'left') a += 0; if (o.corner === 'right') b -= 0;
  const usable = b - a;
  const lo = a + (o.corner === 'left' ? cornerW : 0), hi = b - (o.corner === 'right' ? cornerW : 0);
  let sinkX = o.sink === true ? (o.dishwasher && usable >= 2.4 ? lo + 1.07 : lo + Math.max(0.47, usable * (o.stove ? 0.3 : 0.5))) : o.sink;
  const hasSink = sinkX !== false && sinkX != null;
  if (hasSink) sinkX = Math.min(hi - 0.45, Math.max(lo + 0.45, sinkX));
  let stoveX = o.stove === true ? (hasSink ? Math.max(sinkX + 0.45 + 0.4 + 0.38, lo + (hi - lo) * 0.76) : lo + (hi - lo) * 0.5) : o.stove;
  const hasStove = stoveX !== false && stoveX != null;
  if (hasStove) { stoveX = Math.min(hi - 0.38 - (hi - lo > 3 ? 0.3 : 0), Math.max(lo + 0.38, stoveX)); fixed.push({ t: 'stove', x0: stoveX - 0.38, x1: stoveX + 0.38 }); }
  let sinkOK = hasSink;
  if (hasSink && hasStove && Math.abs(sinkX - stoveX) < 0.83) { sinkX = stoveX > sinkX || stoveX + 0.83 + 0.45 > hi ? stoveX - 0.83 : stoveX + 0.83; if (sinkX - 0.45 < lo - 0.001 || sinkX + 0.45 > hi + 0.001) sinkOK = false; }
  if (sinkOK) {
    fixed.push({ t: 'sink', x0: sinkX - 0.45, x1: sinkX + 0.45 });
    if (o.dishwasher) {
      const free = (x0, x1) => x0 >= lo - 0.001 && x1 <= hi + 0.001 && !(hasStove && x1 > stoveX - 0.38 + 0.001 && x0 < stoveX + 0.38 - 0.001);
      const L1 = [sinkX - 1.05, sinkX - 0.45], R1 = [sinkX + 0.45, sinkX + 1.05];
      const pick = hasStove && stoveX > sinkX ? [L1, R1] : [R1, L1];
      for (const c of pick) if (free(c[0], c[1])) { fixed.push({ t: 'dw', x0: c[0], x1: c[1] }); break; }
    }
  }
  fixed.sort((p, q) => p.x0 - q.x0);
  // fill gaps with cabinets
  const segs = []; let cur = 0;
  for (const f of fixed.concat([{ t: 'end', x0: L, x1: L }])) {
    const gap = f.x0 - cur;
    if (gap > 0.12) { const n = Math.max(1, Math.round(gap / 0.52)); for (let i = 0; i < n; i++) segs.push({ t: 'cab', x0: cur + gap * i / n, x1: cur + gap * (i + 1) / n }); }
    else if (gap > 0.005) segs.push({ t: 'filler', x0: cur, x1: f.x0 });
    if (f.t !== 'end') segs.push(f); cur = Math.max(cur, f.x1);
  }
  let di = 0, ci = 0;
  const copt = { style: o.style, handle: o.handle, toe: 0.1, inter: o.interactive };
  for (const s of segs) {
    const w = s.x1 - s.x0, x = X0 + (s.x0 + s.x1) / 2;
    if (s.t === 'fridge') { drawFridge(k.part(null, x, 0, zc - 0.0, false), { interactive: o.interactive, color: o.appliance, w: 0.91 }); anchors.fridge = [x, 0, d / 2 + 0.5]; if (o.upper) casework(k, C, w, 0.33, UP_D + 0.25, x, 1.8, -d / 2 + (UP_D + 0.25) / 2, [{ h: 1, n: 2, type: 'door' }], { style: o.style, handle: 'none' }); continue; }
    if (s.t === 'stove') { drawRange(k.part(null, x, 0, zc + 0.01, false), { interactive: o.interactive, color: o.appliance }); anchors.stove = [x, COUNTER_H, 0]; if (o.hood) drawHood(k.part(null, x, 1.68, -d / 2, false), { chimney: o.upper ? UP_Y + UP_H - 1.88 : 0.45 }); continue; }
    if (s.t === 'dw') { drawDishwasher(k.part(null, x, 0, zc, false), {}); k.box({ ...C, c: shade(C.c, 0.9) }, w, COUNTER_H - 0.14, d - 0.06, x, 0.1, -0.03); }
    else if (s.t === 'filler') k.box(C, w, COUNTER_H - 0.04, d - 0.02, x, 0, -0.01);
    else if (s.t === 'sink') { casework(k, C, w, COUNTER_H - 0.04, BASE_D, x, 0, zc - 0.015, [{ h: 0.24, n: 1, type: 'drawer', handle: 'none' }, { h: 1, n: 2, type: 'door' }], { ...copt, inter: false }); }
    else { const dr = (ci++ % 3) === 1; const made = casework(k, C, w, COUNTER_H - 0.04, BASE_D, x, 0, zc - 0.015, dr ? [{ h: 0.6, type: 'drawer' }, { h: 1, type: 'drawer' }, { h: 1.2, type: 'drawer' }] : [{ h: 0.24, n: 1, type: 'drawer' }, { h: 1, n: w > 0.5 ? 2 : 1, type: 'door' }], { ...copt, start: di, prefix: 'base' }); di += made.length; }
    if (s.t !== 'sink') anchors.counter.push([x, COUNTER_H, 0.02]);
  }
  // countertop slabs (skip fridge and stove), with a sink cut-out built from strips
  const slab = (x0, x1) => { if (x1 - x0 > 0.01) k.rbox(T, x1 - x0, 0.04, d + 0.02, 0.005, X0 + (x0 + x1) / 2, COUNTER_H - 0.04, 0.01); };
  const tops = []; cur = 0;
  for (const f of fixed.filter(f => f.t === 'fridge' || f.t === 'stove').concat([{ x0: L, x1: L }])) { if (f.x0 - cur > 0.01) tops.push([cur, f.x0]); cur = f.x1; }
  const sk = fixed.find(f => f.t === 'sink');
  for (const [t0, t1] of tops) {
    if (sk && sk.x0 >= t0 - 0.001 && sk.x1 <= t1 + 0.001) {
      const sx = (sk.x0 + sk.x1) / 2, bw = 0.76, bd = 0.42, bz = 0.03;
      slab(t0, sx - bw / 2); slab(sx + bw / 2, t1);
      const zb = 0.01 - (d + 0.02) / 2, zf = 0.01 + (d + 0.02) / 2;
      k.box(T, bw, 0.04, zf - (bz + bd / 2), X0 + sx, COUNTER_H - 0.04, (zf + bz + bd / 2) / 2);
      k.box(T, bw, 0.04, (bz - bd / 2) - zb, X0 + sx, COUNTER_H - 0.04, (zb + bz - bd / 2) / 2);
      sinkBowl(k, bw - 0.02, bd - 0.02, X0 + sx, COUNTER_H + 0.001, bz);
      faucet(k, X0 + sx, COUNTER_H, bz - bd / 2 - 0.055, { h: 0.32, reach: 0.2 });
      anchors.sink = [X0 + sx, COUNTER_H, bz];
    } else slab(t0, t1);
  }
  if (o.backsplash) for (const [t0, t1] of tops) k.box(gloss(0xe9e6de), t1 - t0, UP_Y - COUNTER_H, 0.012, X0 + (t0 + t1) / 2, COUNTER_H, -d / 2 + 0.006);
  const st = fixed.find(f => f.t === 'stove'); if (st && o.backsplash) k.box(gloss(0xe9e6de), 0.76, UP_Y - COUNTER_H + 0.31, 0.012, X0 + (st.x0 + st.x1) / 2, COUNTER_H, -d / 2 + 0.006);
  // upper cabinets over plain cabinet segments (not over sink or stove)
  if (o.upper) {
    let run = null; const runs = [];
    for (const s of segs) { const ok = s.t === 'cab' || s.t === 'dw' || s.t === 'filler'; if (ok) { if (run && Math.abs(run[1] - s.x0) < 0.001) run[1] = s.x1; else { run = [s.x0, s.x1]; runs.push(run); } } else run = null; }
    let ui = 0;
    for (const [u0, u1] of runs) { const n = Math.max(1, Math.round((u1 - u0) / 0.45)); const made = casework(k, C, u1 - u0, UP_H, UP_D, X0 + (u0 + u1) / 2, UP_Y, -d / 2 + UP_D / 2, [{ h: 1, n, type: 'door', handleY: 0.1 }], { style: o.style, handle: o.handle, inter: o.interactive, prefix: 'upper', start: ui }); ui += made.length; k.box(C, u1 - u0, 0.02, UP_D, X0 + (u0 + u1) / 2, UP_Y + UP_H, -d / 2 + UP_D / 2, { c: shade(C.c, 0.95) }); }
    if (o.microwave && runs.length) { const m = microwave(); m.position.set(X0 + (runs[0][0] + runs[0][1]) / 2, COUNTER_H, -0.08); k.g.add(m); }
  }
  // L-shaped return
  if (o.corner) {
    const sx = o.corner === 'left' ? -1 : 1, cl = o.cornerLength, n = Math.max(1, Math.round((cl - d) / 0.52)), xw = sx * (L / 2 - d / 2), z0 = d / 2;
    const leg = k.part(null, xw, 0, z0 + (cl - d) / 2 + 0.0, false); leg.g.rotation.y = -sx * PI / 2;
    for (let i = 0; i < n; i++) { const w = (cl - d) / n; casework(leg, C, w, COUNTER_H - 0.04, BASE_D, -(cl - d) / 2 + w * (i + 0.5), 0, -0.015, [{ h: 0.24, n: 1, type: 'drawer' }, { h: 1, n: w > 0.5 ? 2 : 1, type: 'door' }], { ...copt, inter: false }); anchors.counter.push([xw, COUNTER_H, z0 + w * (i + 0.5)]); }
    leg.rbox(T, cl - d + 0.02, 0.04, d + 0.02, 0.005, 0.01 * 0, COUNTER_H - 0.04, 0.01);
    k.g.userData.sizeL = [d, COUNTER_H, cl];
  }
  const g = k.done({ shadow: [L * 0.52, d * 0.7] });
  g.userData.anchors = anchors;
  return g;
}
export function island(o) {
  o = up(o, { w: 1.7, d: 0.95, cabinet: 'navy', counter: 'quartz', style: 'shaker', overhang: 0.28 });
  const { w, d } = o, k = new Kit('island', [w, COUNTER_H, d], { seed: o.seed }), C = finish(o.cabinet), bd = d - o.overhang;
  const n = Math.round(w / 0.55);
  for (let i = 0; i < n; i++) casework(k, C, (w - 0.06) / n, COUNTER_H - 0.04, bd, -w / 2 + 0.03 + (w - 0.06) / n * (i + 0.5), 0, d / 2 - bd / 2 - 0.015, i % 2 ? [{ h: 0.6, type: 'drawer' }, { h: 1, type: 'drawer' }, { h: 1.2, type: 'drawer' }] : [{ h: 0.24, type: 'drawer' }, { h: 1, n: 2, type: 'door' }], { style: o.style, toe: 0.1 });
  for (const sx of [-1, 1]) k.box(C, 0.03, COUNTER_H - 0.04, bd, sx * (w / 2 - 0.015), 0, d / 2 - bd / 2 - 0.015, { grain: 1 });
  k.box(C, w, COUNTER_H - 0.04, 0.02, 0, 0, d / 2 - bd - 0.005, { grain: 1 });
  k.rbox(stone(o.counter), w + 0.04, 0.04, d + 0.03, 0.006, 0, COUNTER_H - 0.04, 0);
  const g = k.done(); g.userData.anchors = { top: [0, COUNTER_H, 0], stools: [[-w / 4, 0, -d / 2 - 0.2], [w / 4, 0, -d / 2 - 0.2]] };
  return g;
}

// =============================== DINING ===============================
export function diningTable(o) {
  o = up(o, { seats: 4, wood: 'oak', round: false });
  const w = o.w || (o.round ? 1.1 : o.seats > 4 ? 1.8 : 1.25), d = o.d || (o.round ? w : o.seats > 4 ? 0.92 : 0.82), h = o.h || 0.75;
  const k = new Kit('diningTable', [w, h, d], { seed: o.seed }), W = finish(o.wood);
  if (o.round) {
    k.lathe(W, [[0.001, h - 0.035], [w / 2 - 0.008, h - 0.035], [w / 2, h - 0.027], [w / 2, h - 0.008], [w / 2 - 0.008, h], [0.001, h]], 0, 0, 0, { seg: 32, grain: 0 });
    k.lathe(W, [[0.001, 0], [0.3, 0], [0.3, 0.02], [0.08, 0.05], [0.055, 0.1], [0.05, h - 0.12], [0.12, h - 0.035]], 0, 0, 0, { seg: 16 });
    return k.done({ round: true, shadow: [w * 0.5, w * 0.5] });
  }
  k.rbox(W, w, 0.035, d, 0.008, 0, h - 0.035, 0);
  k.box(W, w - 0.14, 0.085, 0.022, 0, h - 0.12, d / 2 - 0.08); k.box(W, w - 0.14, 0.085, 0.022, 0, h - 0.12, -d / 2 + 0.08);
  for (const sx of [-1, 1]) k.box(W, 0.022, 0.085, d - 0.16, sx * (w / 2 - 0.08), h - 0.12, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.tbox(W, 0.04, 0.04, 0.062, 0.062, h - 0.035, sx * (w / 2 - 0.075), 0, sz * (d / 2 - 0.075));
  const g = k.done(); g.userData.anchors = { top: [0, h, 0] };
  return g;
}
export function diningChair(o) {
  o = up(o, { wood: 'oak', seat: null, style: 'slat' });
  const w = 0.44, d = 0.5, h = 0.92, sh = 0.46, k = new Kit('diningChair', [w, h, d], { seed: o.seed, ao: 0.2 }), W = finish(o.wood);
  for (const sx of [-1, 1]) {
    k.tbox(W, 0.026, 0.026, 0.036, 0.036, sh - 0.02, sx * (w / 2 - 0.03), 0, d / 2 - 0.05);
    k.beam(W, 0.034, 0.034, [sx * (w / 2 - 0.03), 0, -d / 2 + 0.03], [sx * (w / 2 - 0.03), sh, -d / 2 + 0.08]);
    k.beam(W, 0.034, 0.03, [sx * (w / 2 - 0.03), sh, -d / 2 + 0.08], [sx * (w / 2 - 0.03), h, -d / 2 + 0.015]);
    k.box(W, 0.02, 0.05, d - 0.16, sx * (w / 2 - 0.03), sh - 0.075, 0.015);
  }
  k.box(W, w - 0.08, 0.05, 0.02, 0, sh - 0.075, d / 2 - 0.05); k.box(W, w - 0.08, 0.05, 0.02, 0, sh - 0.075, -d / 2 + 0.085);
  if (o.seat) k.rbox(upholstery(o.seatMaterial || 'fabric', o.seat), w - 0.01, 0.05, d - 0.09, 0.022, 0, sh - 0.025, 0.035, { seg: 2, mx: 2, mz: 2, bulge: { py: 0.012 }, edge: 0.2 });
  else k.rbox(W, w, 0.025, d - 0.08, 0.008, 0, sh - 0.025, 0.04);
  k.box(W, w - 0.06, 0.06, 0.022, 0, h - 0.07, -d / 2 + 0.02, { rx: -0.13 });
  if (o.style === 'slat') for (let i = 0; i < 3; i++) k.beam(W, 0.045, 0.012, [(i - 1) * 0.1, sh + 0.06, -d / 2 + 0.073], [(i - 1) * 0.1, h - 0.06, -d / 2 + 0.024]);
  else k.box(W, w - 0.08, 0.05, 0.018, 0, sh + 0.2, -d / 2 + 0.05, { rx: -0.13 });
  k.box(W, w - 0.07, 0.03, 0.018, 0, sh + 0.045, -d / 2 + 0.078);
  return k.done({ shadow: [w * 0.55, d * 0.55] });
}
export function barStool(o) {
  o = up(o, { h: 0.75, style: 'wood', wood: 'walnut', seat: 'black' });
  const h = o.h, k = new Kit('barStool', [0.4, h, 0.4], { seed: o.seed, ao: 0.2 });
  if (o.style === 'metal') {
    const C = chrome();
    k.lathe(C, [[0.001, 0], [0.21, 0], [0.21, 0.008], [0.06, 0.03], [0.028, 0.05]], 0, 0, 0, { seg: 20 });
    k.cyl(C, 0.026, h - 0.11, 0, 0.04, 0, { seg: 10 });
    k.torus(C, 0.15, 0.01, 0, 0.27, 0, { rx: PI / 2, seg: 6, rseg: 20 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; k.bar(C, 0.007, [0, 0.27, 0], [Math.sin(a) * 0.15, 0.27, Math.cos(a) * 0.15], { seg: 5 }); }
    const s = k.part('seat', 0, h - 0.07, 0);
    s.lathe(leather(o.seat), [[0.001, 0], [0.17, 0], [0.185, 0.02], [0.185, 0.05], [0.16, 0.07], [0.001, 0.075]], 0, 0, 0, { seg: 20 });
    return k.done({ round: true });
  }
  const W = finish(o.wood);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.bar(W, 0.017, [sx * 0.17, 0, sz * 0.17], [sx * 0.12, h - 0.03, sz * 0.12], { seg: 8, r2: 0.02 });
  for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) k.bar(W, 0.011, [a[0] * 0.152, 0.26, a[1] * 0.152], [b[0] * 0.152, 0.26, b[1] * 0.152], { seg: 6 });
  k.lathe(W, [[0.001, h - 0.035], [0.165, h - 0.035], [0.175, h - 0.025], [0.175, h - 0.008], [0.165, h], [0.001, h]], 0, 0, 0, { seg: 20, grain: 0 });
  return k.done({ round: true });
}

// =============================== BATHROOM ===============================
export function vanity(o) {
  o = up(o, { w: 0.9, cabinet: 'white', counter: 'white', mirror: true, style: 'shaker' });
  const w = o.w, h = 0.86, d = 0.53, k = new Kit('vanity', [w, o.mirror ? 1.95 : h, d], { seed: o.seed }), C = finish(o.cabinet), T = stone(o.counter);
  casework(k, C, w, h - 0.03, d - 0.03, 0, 0, -0.015, [{ h: 1, n: 2, type: 'door' }], { style: o.style, toe: 0.09, handle: 'knob', hs: chrome() });
  const bw = 0.46, bd = 0.3;
  k.rbox(T, (w + 0.02 - bw) / 2, 0.03, d + 0.01, 0.005, -(bw + (w + 0.02 - bw) / 2) / 2, h - 0.03, 0); k.rbox(T, (w + 0.02 - bw) / 2, 0.03, d + 0.01, 0.005, (bw + (w + 0.02 - bw) / 2) / 2, h - 0.03, 0);
  k.box(T, bw, 0.03, (d + 0.01 - bd) / 2 - 0.02, 0, h - 0.03, d / 2 + 0.005 - ((d + 0.01 - bd) / 2 - 0.02) / 2); k.box(T, bw, 0.03, (d + 0.01 - bd) / 2 + 0.02, 0, h - 0.03, -d / 2 - 0.005 + ((d + 0.01 - bd) / 2 + 0.02) / 2);
  // porcelain basin
  const P = gloss(0xf4f4f1);
  k.lathe(P, [[0.21, 0], [0.2, -0.02], [0.16, -0.09], [0.06, -0.125], [0.02, -0.13]], 0, h, 0.02, { seg: 20, sx: bw / 0.44, sz: bd / 0.44 });
  k.cyl(chrome(), 0.02, 0.003, 0, h - 0.128, 0.02, { seg: 8 });
  k.box(T, w + 0.02, 0.09, 0.015, 0, h, -d / 2 + 0.0025);
  faucet(k, 0, h, -d / 2 + 0.075, { h: 0.16, reach: 0.13 });
  if (o.mirror) { const m = mirror({ w: Math.min(w - 0.1, 0.8), h: 0.8, frame: 'black' }); m.position.set(0, 1.5, -d / 2); k.g.add(m); }
  const g = k.done(); g.userData.anchors = { sink: [0, h, 0.02] };
  return g;
}
export function toilet(o) {
  o = up(o, {});
  const w = 0.4, h = 0.76, d = 0.72, k = new Kit('toilet', [w, h, d], { seed: o.seed, ao: 0.15 }), P = gloss(0xf5f5f2);
  // pedestal + bowl
  k.lathe(P, [[0.001, 0], [0.13, 0], [0.135, 0.02], [0.115, 0.12], [0.13, 0.24], [0.185, 0.36], [0.19, 0.385], [0.16, 0.39]], 0, 0, 0.08, { seg: 18, sz: 1.3 });
  k.lathe(P, [[0.16, 0.39], [0.13, 0.3], [0.05, 0.25]], 0, 0, 0.08, { seg: 18, sz: 1.3, c: 0xdfe6e8 });
  k.rbox(P, 0.22, 0.34, 0.2, 0.04, 0, 0, -0.14, { seg: 1 });
  // seat + lid
  k.lathe(P, [[0.115, 0.39], [0.195, 0.39], [0.2, 0.4], [0.195, 0.41], [0.115, 0.41]], 0, 0, 0.08, { seg: 18, sz: 1.3 });
  const lid = k.part('lid', 0, 0.412, -0.165, !!o.interactive);
  lid.lathe(P, [[0.001, 0], [0.195, 0], [0.2, 0.008], [0.19, 0.018], [0.001, 0.022]], 0, 0, 0.245, { seg: 18, sz: 1.3 });
  if (o.open) lid.g.rotation.x = -1.65;
  // tank
  k.rbox(P, 0.38, 0.36, 0.17, 0.025, 0, 0.38, -d / 2 + 0.085, { seg: 1 }); k.rbox(P, 0.4, 0.03, 0.19, 0.012, 0, 0.73, -d / 2 + 0.09);
  k.bar(chrome(), 0.008, [-0.15, 0.66, -d / 2 + 0.175], [-0.09, 0.655, -d / 2 + 0.19], { seg: 5 });
  return k.done({ shadow: [0.24, 0.4] });
}
export function bathtub(o) {
  o = up(o, { shower: true, curtain: true, w: 1.52 });
  const w = o.w, d = 0.78, h = o.shower ? 2.05 : 0.52, th = 0.52, k = new Kit('bathtub', [w, h, d], { seed: o.seed }), P = gloss(0xf4f4f1);
  // apron + rim + inner
  k.box(P, w, th - 0.03, 0.03, 0, 0, d / 2 - 0.015, { grad: [0.9, 1] });
  const rim = 0.07;
  k.rbox(P, w, 0.035, rim, 0.012, 0, th - 0.035, d / 2 - rim / 2); k.rbox(P, w, 0.035, rim, 0.012, 0, th - 0.035, -d / 2 + rim / 2);
  for (const sx of [-1, 1]) k.rbox(P, rim + 0.02, 0.035, d - rim * 2 + 0.01, 0.012, sx * (w / 2 - rim / 2 - 0.01), th - 0.035, 0);
  const iw = w - rim * 2 - 0.04, id = d - rim * 2, dk = gloss(0xdde3e4);
  k.box(dk, iw, 0.01, id, 0, 0.1, 0);
  k.box(P, iw, th - 0.13, 0.01, 0, 0.1, id / 2, { grad: [0.78, 1] }); k.box(P, iw, th - 0.13, 0.01, 0, 0.1, -id / 2, { grad: [0.78, 1] });
  for (const sx of [-1, 1]) k.box(P, 0.01, th - 0.13, id, sx * iw / 2, 0.1, 0, { grad: [0.78, 1] });
  k.cyl(chrome(), 0.025, 0.004, -iw / 2 + 0.16, 0.11, 0, { seg: 10 });
  // spout and valve on the left end wall
  k.bar(chrome(), 0.018, [-w / 2, th + 0.12, 0], [-w / 2 + 0.13, th + 0.11, 0], { seg: 8 }); k.cyl(chrome(), 0.05, 0.02, -w / 2, th + 0.42, 0, { rz: -PI / 2, seg: 14 }); k.bar(chrome(), 0.01, [-w / 2 + 0.02, th + 0.42, 0], [-w / 2 + 0.06, th + 0.42, 0.05], { seg: 6 });
  if (o.shower) {
    k.tube(chrome(), [[-w / 2, 1.98, 0], [-w / 2 + 0.1, 2.0, 0], [-w / 2 + 0.18, 1.94, 0]], 0.01, { seg: 6, steps: 8 });
    k.cyl(chrome(), 0.055, 0.03, -w / 2 + 0.185, 1.925, 0, { r2: 0.02, seg: 12, rz: 0.6 });
    if (o.curtain) {
      k.bar(chrome(), 0.012, [-w / 2, 1.98, d / 2 - 0.03], [w / 2, 1.98, d / 2 - 0.03]);
      const pts = [], pw = w * 0.42, n = 40; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([t * pw, Math.sin(t * 9 * TAU / 2 + 1) * 0.03 * (0.6 + 0.4 * Math.sin(t * 13))]); }
      k.add(fabric(o.curtainColor || 'white'), sheetGeo(pts, 0, 1.78), w / 2 - pw, 0.18, d / 2 - 0.03, { grad: [0.88, 1] });
    }
  }
  return k.done();
}
/** wall towel bar with a folded towel. origin: wall plane, centered on the bar */
export function towelBar(o) {
  o = up(o, { w: 0.6, towel: 'white' });
  const w = o.w, k = new Kit('towelBar', [w, o.towel ? 0.5 : 0.06, 0.09], { ao: 0 }), C = chrome();
  k.bar(C, 0.009, [-w / 2, 0, 0.07], [w / 2, 0, 0.07]);
  for (const sx of [-1, 1]) { k.bar(C, 0.008, [sx * (w / 2 - 0.01), 0, 0], [sx * (w / 2 - 0.01), 0, 0.07], { seg: 6 }); k.cyl(C, 0.022, 0.008, sx * (w / 2 - 0.01), 0, 0, { rx: PI / 2, seg: 10 }); }
  if (o.towel) {
    const F = fabric(o.towel), tw = w * 0.62;
    k.rbox(F, tw, 0.44, 0.014, 0.006, 0.02, -0.44, 0.084, { grad: [0.88, 1] }); k.rbox(F, tw, 0.3, 0.014, 0.006, 0.02, -0.3, 0.056, { grad: [0.85, 1] });
    k.cyl(F, 0.02, tw, 0.02 - tw / 2, 0, 0.07, { rz: -PI / 2, seg: 10 });
  }
  return k.done({ shadow: false });
}

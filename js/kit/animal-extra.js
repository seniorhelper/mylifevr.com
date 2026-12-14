// Extra parts for the animal kit: horse mane, forelock and western tack; cattle horns, ear tags and udder; cat whiskers.
import { densify, addTube, addCap, uvA, uvG, sstep, n1, surfAt } from './animal-core.js';
import { clamp, lerp } from './util.js';

const PI = Math.PI;
const setW = (V, wt) => { V.b0 = wt[0]; V.w0 = wt[1]; V.b1 = wt[2]; V.w1 = wt[3]; V.b2 = wt[4]; V.w2 = wt[5]; };
/** Fractional ring index whose center is nearest to z (searching rings j0..j1). */
export function jfAtZ(rings, z, j0 = 0, j1 = rings.length - 1) {
  for (let j = j0; j < j1; j++) { const a = rings[j].z, b = rings[j + 1].z; if ((z - a) * (z - b) <= 0 && a !== b) return j + (z - a) / (b - a); }
  return z < rings[j0].z ? j0 : j1;
}
/** Bone weights of the trunk ring nearest to a free point. */
function wtNear(rings, x, y, z) { let best = 0, bd = 1e9; for (let j = 0; j < rings.length; j++) { const r = rings[j], d = Math.hypot(r.z - z, r.y - y); if (d < bd) { bd = d; best = j; } } return rings[best].wt; }
const o6 = [0, 0, 0, 0, 0, 0];

/** Surface-hugging patch over trunk rings jf0..jf1, angles th0..th1, with offset fn off(a,b) and uv fn. Goes into builder T. */
export function patch(ctx, T, jf0, jf1, th0, th1, nj, ni, off, uv, o = {}) {
  const { rings, surf } = ctx, mid = [0, 0, 0, 0, 0, 0];
  surf(lerp(jf0, jf1, 0.5), lerp(th0, th1, 0.5), 0, mid);
  return T.grid(nj, ni, false, (j, i, V) => {
    const a = j / (nj - 1), b = i / (ni - 1), jf = lerp(jf0, jf1, a), th = lerp(th0, th1, typeof o.thMap === 'function' ? o.thMap(a, b) : b);
    surf(jf, th, off(a, b), o6);
    V.x = o6[0] * (o.mirror ? -1 : 1); V.y = o6[1]; V.z = o6[2]; uv(a, b, V);
    const r = rings[clamp(Math.round(jf), 0, rings.length - 1)]; setW(V, o.wt || r.wt); V.ao = o.ao ? o.ao(a, b) : 1;
  }, { inside: [mid[0] - mid[3] * 0.2, mid[1] - mid[4] * 0.2, mid[2] - mid[5] * 0.2], flip: o.flip });
}
/** Free tube along points [[x,y,z,r]...] with weights from the nearest trunk ring (or a fixed bone). */
export function freeTube(ctx, T, pts, M, uv, o = {}) {
  const ctrl = pts.map(p => ({ x: p[0], y: p[1], z: p[2], up: p[3], dn: p[3], w: p[4] ?? p[3], n: o.n || 2 }));
  const R = densify(ctrl, 0, 0, o.sub || 2);
  // frame: densify assumes y/z tangents; rebuild a full 3D frame
  for (let j = 0; j < R.length; j++) {
    const a = R[Math.max(j - 1, 0)], b = R[Math.min(j + 1, R.length - 1)];
    let tx = b.x - a.x, ty = b.y - a.y, tz = b.z - a.z; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
    const ref = Math.abs(ty) > 0.9 ? [0, 0, 1] : [0, 1, 0];
    let ux = ref[0] - tx * (ref[0] * tx + ref[1] * ty + ref[2] * tz), uy = ref[1] - ty * (ref[0] * tx + ref[1] * ty + ref[2] * tz), uz = ref[2] - tz * (ref[0] * tx + ref[1] * ty + ref[2] * tz);
    const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    R[j].U = [ux, uy, uz]; R[j].S = [ty * uz - tz * uy, tz * ux - tx * uz, tx * uy - ty * ux];
  }
  const nj = R.length, mid = R[nj >> 1];
  return T.grid(nj, M, true, (j, i, V) => {
    const r = R[j], th = -PI + 2 * PI * i / M, c = Math.cos(th), s = Math.sin(th);
    V.x = r.x + r.U[0] * r.up * c + r.S[0] * r.w * s; V.y = r.y + r.U[1] * r.up * c + r.S[1] * r.w * s; V.z = r.z + r.U[2] * r.up * c + r.S[2] * r.w * s;
    uv(r.a, i / M, V);
    if (o.bone !== undefined) { V.b0 = o.bone; V.w0 = 1; } else if (o.wtFn) setW(V, o.wtFn(r)); else setW(V, wtNear(ctx.rings, V.x, V.y, V.z));
  }, { inside: [mid.x, mid.y, mid.z], capA: o.capA !== false, capB: o.capB !== false });
}

// ------------------------------------------------------------------ horse
export function horseExtra(ctx) {
  const { sp, B, G, rings, opt, lod, bi } = ctx, tg = rings.tags;
  // mane: hangs on the right side from crest, ragged lower edge
  const jw = tg.withers + 1.2, jo = tg.occ - 0.15, nj = lod ? 8 : 14, ni = lod ? 4 : 6;
  patch(ctx, B, jw, jo, 0.22, -1.0, nj, ni, (a, b) => {
    const T = lerp(0.02, 0.034, sstep(0, 0.3, a)) * (1 - 0.35 * sstep(0.75, 1, a));
    return 0.003 + T * Math.pow(Math.sin(PI * clamp(b * 0.92 + 0.08, 0, 1)), 0.55) * (1 + 0.25 * n1(a * 23 + b * 3));
  }, (a, b, V) => uvA('mane', b, a, V), { thMap: (a, b) => b * (0.78 + 0.22 * (0.5 + 0.5 * n1(a * 17 + 3))) * (0.75 + 0.25 * sstep(0, 0.25, a)) });
  // forelock
  const jf0 = tg.occ - 0.6, jf1 = tg.eye + 0.4;
  patch(ctx, B, jf0, jf1, -0.5, 0.5, lod ? 4 : 7, lod ? 4 : 6, (a, b) => 0.002 + 0.016 * Math.pow(Math.sin(PI * b), 0.6) * (1 - 0.6 * a), (a, b, V) => uvA('mane', a, b, V),
    { thMap: (a, b) => b * (1 - 0.45 * a) + 0.225 * a, wt: [bi.head, 1, 0, 0, 0, 0] });
  if (!opt.tack || lod) return;
  // ---- western tack
  const z = zz => jfAtZ(rings, zz, tg.croup, tg.withers + 3);
  const jp0 = z(0.5), jp1 = z(1.1);
  patch(ctx, G, jp0, jp1, -1.42, 1.42, 7, 11, (a, b) => 0.004 + 0.012 * sstep(0, 0.06, Math.min(a, 1 - a, b, 1 - b)), (a, b, V) => uvG('pad', a, b, V), { ao: (a, b) => 0.85 + 0.15 * Math.sin(PI * b) });
  const js0 = z(0.6), js1 = z(1.04);
  const prof = a => 0.15 * Math.exp(-Math.pow((a - 0.05) / 0.07, 2)) + 0.03 * sstep(0.2, 0.5, a) + 0.13 * Math.exp(-Math.pow((a - 0.92) / 0.06, 2));
  patch(ctx, G, js0, js1, -1.12, 1.12, 11, 13, (a, b) => {
    const e = sstep(0, 0.08, Math.min(a, 1 - a, b, 1 - b)), dors = sstep(0.36, 0.1, Math.abs(b - 0.5));
    return 0.018 + 0.026 * e + prof(a) * dors * (a < 0.5 ? 1 : 0.9);
  }, (a, b, V) => uvG('leather', a, b, V), { ao: (a, b) => 0.75 + 0.25 * sstep(0, 0.1, Math.min(b, 1 - b)) });
  // horn
  const hp = surfAt(rings, z(0.985), 0, 0.15, sp.sculpt, [0, 0, 0, 0, 0, 0]), wt = rings[Math.round(z(0.98))].wt;
  freeTube(ctx, G, [[0, hp[1] - 0.03, hp[2], 0.022], [0, hp[1] + 0.05, hp[2] + 0.01, 0.018], [0, hp[1] + 0.075, hp[2] + 0.015, 0.04], [0, hp[1] + 0.085, hp[2] + 0.016, 0.03]], 8, (a, b, V) => uvG('leather', a, b, V), { wtFn: () => wt });
  // cinch
  const jc = z(1.08);
  patch(ctx, G, jc - 0.35, jc + 0.35, -PI * 0.995, PI * 0.995, 3, 18, (a, b) => 0.008 + 0.004 * Math.sin(PI * a), (a, b, V) => uvG('rope', b * 4 % 1, a, V));
  // fenders and stirrups (both sides)
  const jfz = z(0.79), rr = rings[Math.round(jfz)];
  for (const side of [1, -1]) {
    const pts = [];
    for (let k = 0; k <= 5; k++) {
      const th = lerp(1.0, 1.9, k / 5) * side; surfAt(rings, jfz, th, 0.03, sp.sculpt, o6);
      pts.push({ x: o6[0] + side * 0.01 * k / 5, y: Math.max(o6[1] - 0.03 * k, 0), z: o6[2] + 0.02 * (k / 5), up: 0.085 - 0.012 * k / 5, dn: 0.085 - 0.012 * k / 5, w: 0.006, n: 6 });
    }
    const R = densify(pts, 0, 0, 1);
    for (const r of R) { r.wt = rr.wt; }
    addTube(G, R, { M: 8, uv: (a, b, V) => uvG('leather', b, a, V), capA: true, capB: true });
    const bt = R[R.length - 1], sy = bt.y - 0.05;
    freeTube(ctx, G, [[bt.x, bt.y + 0.01, bt.z - 0.065, 0.012], [bt.x + side * 0.02, sy, bt.z - 0.06, 0.014], [bt.x + side * 0.02, sy - 0.02, bt.z, 0.016, 0.05], [bt.x + side * 0.02, sy, bt.z + 0.06, 0.014], [bt.x, bt.y + 0.01, bt.z + 0.065, 0.012]], 5,
      (a, b, V) => uvG('strap', a, b, V), { wtFn: () => rr.wt, sub: 1 });
  }
  // bridle: crownpiece, browband, noseband, cheek straps, bit rings
  const hb = [bi.head, 1, 0, 0, 0, 0];
  const band = (jf, w, th0, th1, ni) => patch(ctx, G, jf - w, jf + w, th0, th1, 3, ni, (a, b) => 0.004 + 0.004 * Math.sin(PI * a), (a, b, V) => uvG('strap', b, a, V), { wt: hb });
  band(tg.occ - 0.25, 0.12, -PI * 0.995, PI * 0.995, 14);
  band(tg.occ + 0.35, 0.1, -1.25, 1.25, 8);
  band(tg.stop + 1.1, 0.14, -PI * 0.995, PI * 0.995, 14);
  for (const side of [1, -1]) {
    patch(ctx, G, tg.occ - 0.2, tg.nose + 0.3, side * 1.32, side * 1.52, 8, 3, (a, b) => 0.006 * Math.sin(PI * b) + 0.002, (a, b, V) => uvG('strap', a, b, V), { wt: hb });
    surfAt(rings, tg.nose + 0.45, side * 1.75, 0.008, sp.sculpt, o6);
    addCap(G, [o6[0], o6[1], o6[2]], [o6[3], o6[4], o6[5]], [0, 1, 0], [o6[5] * side, 0, -o6[3] * side], 0.02, 1.6, 3, 8, (pf, az, V) => { uvG('metal', pf, az, V); V.b0 = bi.head; }, { scale: [0.3, 1, 1] });
    ctx.bit = ctx.bit || []; ctx.bit.push([o6[0], o6[1], o6[2]]);
  }
  // reins: bit -> drape along the neck -> horn
  const hz = hp[2], hy = hp[1] + 0.03;
  for (const side of [1, -1]) {
    const b0 = ctx.bit[side > 0 ? 0 : 1], pts = [];
    const ctrl = [[b0[0], b0[1], b0[2]], [side * 0.12, 1.5, 1.85], [side * 0.17, 1.28, 1.55], [side * 0.16, 1.3, 1.3], [side * 0.08, hy + 0.04, hz + 0.08], [0.02 * side, hy, hz]];
    for (let k = 0; k < 11; k++) {
      const t = k / 10 * (ctrl.length - 1), i = Math.min(Math.floor(t), ctrl.length - 2), f = t - i, p0 = ctrl[Math.max(i - 1, 0)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(i + 2, ctrl.length - 1)];
      const cr = (q) => 0.5 * ((2 * p1[q]) + (-p0[q] + p2[q]) * f + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * f * f + (-p0[q] + 3 * p1[q] - 3 * p2[q] + p3[q]) * f * f * f);
      pts.push([cr(0), cr(1), cr(2), 0.0075]);
    }
    freeTube(ctx, G, pts, 4, (a, b, V) => uvG('strap', a, b, V), { sub: 1, wtFn: r => (r.z > 1.95 ? [bi.head, 1, 0, 0, 0, 0] : r.z > 1.7 ? [bi.neck2, 1, bi.head, 0, 0, 0] : r.z > 1.15 ? [bi.neck1, 1, 0, 0, 0, 0] : wt) });
  }
  surfAt(rings, z(0.78), 0, 0.075, sp.sculpt, o6);
  const sw = rings[Math.round(z(0.78))].wt;
  ctx.anchors.saddle = { bone: sw[0], p: [0, o6[1] + 0.02, o6[2]] };
}

// ------------------------------------------------------------------ cattle
export function cowExtra(ctx) {
  const { sp, B, rings, lod, bi, opt } = ctx, tg = rings.tags;
  const hb = [bi.head, 1, 0, 0, 0, 0];
  if (sp.horns) {
    const L = sp.horns.len, r0 = sp.horns.base;
    surfAt(rings, tg.skull - 0.2, 0.75, -0.01, sp.sculpt, o6);
    for (const side of [1, -1]) {
      const x = o6[0] * side, y = o6[1], z = o6[2];
      const pts = [[x, y, z, r0], [x + side * L * 0.3, y + 0.02, z + 0.02, r0 * 0.8], [x + side * L * 0.62, y + 0.06, z + 0.03, r0 * 0.55], [x + side * L * 0.88, y + 0.15, z + 0.04, r0 * 0.35], [x + side * L, y + 0.26, z + 0.02, r0 * 0.12]];
      freeTube(ctx, B, pts, lod ? 5 : 8, (a, b, V) => uvA('horn', a, b, V), { bone: bi.head, sub: lod ? 1 : 2 });
    }
  }
  if (sp.earTag !== false && sp.kind !== 'bull') {
    // blank yellow tag hanging below the left ear (and the right on some animals)
    const ep = sp.ear.path[1], both = (opt.seed || 1) % 2 === 0;
    for (const side of both ? [1, -1] : [1]) {
      const cx = (ep[0] + 0.02) * side, cy = ep[1] - 0.012, cz = ep[2] + 0.012, s = sp.kind === 'calf' ? 0.7 : 1;
      freeTube(ctx, B, [[cx, cy, cz, 0.0035 * s, 0.024 * s], [cx, cy - 0.045 * s, cz + 0.004, 0.0035 * s, 0.026 * s], [cx, cy - 0.06 * s, cz + 0.005, 0.0035 * s, 0.018 * s]], 6,
        (a, b, V) => uvA('tag', a, b, V), { bone: side > 0 ? bi.earl : bi.earr, n: 4, sub: 1 });
    }
  }
  if (sp.kind === 'cow' && !lod) {
    const c = [0, 0.6, 0.12];
    addCap(B, c, [0, -1, 0], [0, 0, 1], [1, 0, 0], 0.1, 1.9, 5, 10, (pf, az, V) => { uvA('udder', pf, az, V); V.b0 = bi.hips; }, { scale: [0.7, 1.1, 1] });
    for (const tx of [-0.045, 0.045]) for (const tz of [0.07, 0.16]) freeTube(ctx, B, [[tx, 0.56, tz, 0.012], [tx, 0.51, tz, 0.009], [tx, 0.495, tz, 0.006]], 5, (a, b, V) => uvA('udder', a, b, V), { bone: bi.hips, sub: 1 });
  }
}

// ------------------------------------------------------------------ cat whiskers
export function catExtra(ctx) {
  const { G, rings, sp, bi, lod } = ctx; if (lod) return;
  const tg = rings.tags;
  for (const side of [1, -1]) for (let k = 0; k < 6; k++) {
    surfAt(rings, tg.nose - 0.9 + 0.12 * (k % 3), side * (1.45 + 0.13 * Math.floor(k / 3) + 0.05 * (k % 3)), -0.001, sp.sculpt, o6);
    const x = o6[0], y = o6[1], z = o6[2], ang = -0.2 + 0.16 * (k % 3) + 0.1 * Math.floor(k / 3), L = 0.055 + 0.012 * ((k * 7) % 3);
    const dx = side * Math.cos(ang) * 0.85, dy = Math.sin(ang) * 0.6 - 0.15, dz = -0.25 + 0.1 * (k % 2);
    freeTube(ctx, G, [[x, y, z, 0.0007], [x + dx * L * 0.5, y + dy * L * 0.5, z + dz * L * 0.5, 0.0005], [x + dx * L, y + (dy - 0.15) * L, z + dz * L, 0.0003]], 3, (a, b, V) => uvG('metal', a, b, V), { bone: bi.head, sub: 1, capA: false, capB: false });
  }
}

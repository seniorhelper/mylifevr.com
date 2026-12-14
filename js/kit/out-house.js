// MyLifeVR outdoor kit: house exteriors (5 styles), neighborhood rows, small commercial and civic buildings, barn.
import { rng, lin, mulc, Builder, paint, glow, gloss } from './out-core.js';
import { surf, winMat, winLitMat, winCell, groundMat, signMat } from './out-tex.js';
import { treeInto, shrubInto, flowerBedInto } from './out-plants.js';
import { sidewalk, curb, driveway, ground, road } from './out-ground.js';

const PI = Math.PI;
const SIDE = { f: 0, r: PI / 2, b: PI, l: -PI / 2 };
const WALLS = [0xd8d0bc, 0xa7b2b0, 0xc3b698, 0x8f9c8a, 0xb3aa9c, 0xe4e1d9, 0x7f8c98, 0xb7907a, 0xc9c4a4, 0x9aa7b4];
const ROOFS = [[0.4, 0.39, 0.38], [0.5, 0.42, 0.36], [0.45, 0.47, 0.5], [0.36, 0.36, 0.37], [0.52, 0.46, 0.42]];
const DOORS = [0x8a2f2a, 0x2f4560, 0x2f5140, 0x2e2e30, 0x7a5234, 0x5a6f7a];
const TRIM = 0xf1eee6;

/** Sloped slab (roof plane): top surface in `mat`, soffit and edges in trim paint. P = 4 points CCW seen from above (eave-left, eave-right, ridge-right, ridge-left). */
function slab(b, mat, P, th, topC, trimC, o = {}) {
  const T = P.map(p => [p[0], p[1] + th, p[2]]);
  b.poly(mat, T, { c: topC });
  b.poly(paint(), [P[1], P[0], P[3], P[2]], { c: mulc(trimC, 0.6) });
  const n = P.length;
  for (let i = 0; i < n; i++) { if (o.skip && o.skip.includes(i)) continue; const j = (i + 1) % n; b.poly(paint(), [P[i], P[j], T[j], T[i]], { c: trimC, double: true }); }
}
/** Gable roof with ridge along local X. gables: draw the triangular end walls. Returns ridge height. */
function gableRoof(b, o) {
  const { w, d, pitch, oe = 0.45, og = 0.35, y0, x = 0, z = 0, ry = 0, roof, rc, wall, wc, trim = TRIM, th = 0.14, gables = true } = o;
  const rise = d / 2 * pitch, hw = w / 2 + og, ez = d / 2 + oe, ey = y0 - oe * pitch, ty = y0 + rise;
  b.push(x, 0, z, ry);
  slab(b, roof, [[-hw, ey, ez], [hw, ey, ez], [hw, ty, 0], [-hw, ty, 0]], th, rc, trim, { skip: [2] });
  slab(b, roof, [[hw, ey, -ez], [-hw, ey, -ez], [-hw, ty, 0], [hw, ty, 0]], th, rc, trim, { skip: [2] });
  b.box(roof, hw * 2, 0.05, 0.3, 0, ty + th - 0.02, 0, { c: mulc(rc, 0.8) });
  if (gables && wall) {
    b.poly(wall, [[w / 2, y0, d / 2], [w / 2, y0, -d / 2], [w / 2, ty, 0]], { c: wc, cols: [0.92, 0.92, 0.8] });
    b.poly(wall, [[-w / 2, y0, -d / 2], [-w / 2, y0, d / 2], [-w / 2, ty, 0]], { c: wc, cols: [0.92, 0.92, 0.8] });
  }
  b.pop();
  return ty;
}
/** Hip roof over a w x d rectangle (w >= d), ridge along local X. */
function hipRoof(b, o) {
  const { w, d, pitch, oe = 0.5, y0, x = 0, z = 0, ry = 0, roof, rc, trim = TRIM, th = 0.14 } = o;
  const hw = w / 2 + oe, ez = d / 2 + oe, ey = y0 - oe * pitch, ty = ey + ez * pitch, rl = Math.max(0.01, hw - ez);
  b.push(x, 0, z, ry);
  const E = ey + th;
  b.poly(roof, [[-hw, E, ez], [hw, E, ez], [rl, ty + th, 0], [-rl, ty + th, 0]], { c: rc });
  b.poly(roof, [[hw, E, -ez], [-hw, E, -ez], [-rl, ty + th, 0], [rl, ty + th, 0]], { c: rc });
  b.poly(roof, [[hw, E, ez], [hw, E, -ez], [rl, ty + th, 0]], { c: mulc(rc, 0.94) });
  b.poly(roof, [[-hw, E, -ez], [-hw, E, ez], [-rl, ty + th, 0]], { c: mulc(rc, 0.94) });
  b.poly(paint(), [[hw, ey, ez], [-hw, ey, ez], [-hw, ey, -ez], [hw, ey, -ez]], { c: mulc(trim, 0.6) });
  b.box(paint(), hw * 2, th + 0.04, 0.03, 0, ey - 0.02, ez, { c: trim }); b.box(paint(), hw * 2, th + 0.04, 0.03, 0, ey - 0.02, -ez, { c: trim });
  b.box(paint(), 0.03, th + 0.04, ez * 2, hw, ey - 0.02, 0, { c: trim }); b.box(paint(), 0.03, th + 0.04, ez * 2, -hw, ey - 0.02, 0, { c: trim });
  b.pop();
  return ty;
}
/** Window with trim on the current wall frame (local +Z is the outward normal). u = center along wall, y = sill height. */
function win(b, u, y, w, h, dist, o = {}) {
  const trim = o.trim ?? TRIM, lit = !!o.lit, m = lit ? winLitMat() : winMat(), cell = (o.cell ?? 0) + (lit ? 4 : 0), n = o.panes || 1;
  for (let i = 0; i < n; i++) b.quad(m, w / n, h, u - w / 2 + (i + 0.5) * w / n, y, dist + 0.02, { rect: winCell(cell), c: lit ? [1.05, 1, 0.95] : (o.frame ?? [1, 1, 1]) });
  const p = paint(), t = 0.09, pr = 0.05;
  b.box(p, w + t * 2, t, pr, u, y + h, dist, { c: trim }); b.box(p, w + t * 2 + 0.06, 0.05, pr + 0.05, u, y - 0.05, dist, { c: trim });
  b.box(p, t, h, pr, u - w / 2 - t / 2, y, dist, { c: trim }); b.box(p, t, h, pr, u + w / 2 + t / 2, y, dist, { c: trim });
  if (o.shutters !== undefined) { const sw = Math.min(0.42, w * 0.42); b.box(p, sw, h, 0.035, u - w / 2 - t - sw / 2 - 0.01, y, dist, { c: o.shutters }); b.box(p, sw, h, 0.035, u + w / 2 + t + sw / 2 + 0.01, y, dist, { c: o.shutters }); }
}
function door(b, u, y, dist, o = {}) {
  const w = o.w || 0.92, h = o.h || 2.05, trim = o.trim ?? TRIM, p = paint(), lit = o.lit && o.glass;
  b.quad(lit ? winLitMat() : winMat(), w, h, u, y, dist + 0.02, { rect: winCell(lit ? 11 : (o.glass ? 9 : 8)), c: o.c ?? 0x8a2f2a });
  b.box(p, w + 0.2, 0.1, 0.05, u, y + h, dist, { c: trim }); b.box(p, 0.1, h, 0.05, u - w / 2 - 0.05, y, dist, { c: trim }); b.box(p, 0.1, h, 0.05, u + w / 2 + 0.05, y, dist, { c: trim });
  b.box(groundMat('concrete'), w + 0.3, 0.04, 0.12, u, y - 0.04, dist, { c: [0.8, 0.8, 0.8] });
}
function porchLight(b, u, y, dist, lit) {
  b.box(paint(), 0.1, 0.2, 0.09, u, y, dist, { c: 0x2a2a2c });
  b.box(lit ? glow() : paint(), 0.07, 0.12, 0.07, u, y + 0.03, dist + 0.02, { c: lit ? [1.6, 1.25, 0.75] : 0xd8d4c4 });
}
/** Walls of a rectangular volume with foundation strip and contact shadow. */
function body(b, mat, w, h, d, x, z, c, o = {}) {
  b.box(mat, w, h, d, x, o.y || 0, z, { c, ao: o.ao || [0.9, 0.84] });
  if (o.corners !== false && mat === surf('siding')) for (const [cx, cz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) b.box(paint(), 0.14, h - 0.1, 0.14, x + cx * (w / 2 - 0.05), 0.08, z + cz * (d / 2 - 0.05), { c: TRIM });
  if (!o.noBase) { b.box(groundMat('concrete'), w + 0.06, 0.28, d + 0.06, x, -0.02, z, { c: [0.7, 0.69, 0.67] }); b.shadow(w * 0.6, d * 0.62, x, z, 0.6); }
}
const onSide = (b, side, x, z, w, d, fn) => { const fb = side === 'f' || side === 'b'; b.push(x, 0, z, SIDE[side]); fn(fb ? d / 2 : w / 2, fb ? w : d); b.pop(); };
function gutters(b, w, z, y, trim) {
  b.box(paint(), w, 0.09, 0.1, 0, y - 0.1, z + 0.05, { c: trim });
  b.box(paint(), 0.07, y, 0.07, w / 2 - 0.2, 0, z - 0.42, { c: trim }); b.box(paint(), 0.07, y, 0.07, -w / 2 + 0.2, 0, z - 0.42, { c: trim });
}
function chimney(b, x, z, h, w = 0.8) {
  b.box(surf('brick'), w, h, w * 0.75, x, 0, z, { c: [0.92, 0.9, 0.88], ao: [0.9, 1] });
  b.box(groundMat('concrete'), w + 0.12, 0.09, w * 0.75 + 0.12, x, h, z, { c: [0.8, 0.8, 0.8] });
  b.box(paint(), w * 0.4, 0.22, w * 0.4, x, h + 0.09, z, { c: 0x6a4a3a });
}
function steps(b, u, dist, n, w, rise = 0.17, tread = 0.3, mat = groundMat('concrete'), c = [0.86, 0.86, 0.85]) {
  for (let i = 0; i < n; i++) b.box(mat, w, rise * (n - i), tread, u, 0, dist + tread * (i + 0.5), { c, ao: [0.8, 1] });
}
function railing(b, x0, x1, z, y, h = 0.9, c = TRIM) {
  const p = paint(), len = Math.abs(x1 - x0), cx = (x0 + x1) / 2, n = Math.max(2, Math.round(len / 0.32));
  b.box(p, len, 0.06, 0.07, cx, y + h - 0.06, z, { c }); b.box(p, len, 0.05, 0.05, cx, y + 0.1, z, { c });
  for (let i = 1; i < n; i++) b.box(p, 0.035, h - 0.2, 0.035, x0 + (x1 - x0) * i / n, y + 0.14, z, { c });
}

const STYLES = ['ranch', 'two-story', 'craftsman', 'farmhouse', 'bungalow'];
export const HOUSE_STYLES = STYLES;
/**
 * Build a house into a Builder at (x, z) facing +Z (rotate with ry). Returns info { width, depth, height, door: [x,y,z] local, driveX, garage }.
 */
export function houseInto(b, opts = {}) {
  const { style = 'ranch', seed = 1, garage = true, porch = true, litWindows = false, x = 0, z = 0, ry = 0 } = opts, r = rng(seed * 71 + 3);
  const col = opts.colors || {}, wallC = lin(col.wall ?? WALLS[(r() * WALLS.length) | 0]), trimC = col.trim ?? TRIM, roofC = col.roof ? lin(col.roof) : ROOFS[(r() * ROOFS.length) | 0], doorC = col.door ?? DOORS[(r() * DOORS.length) | 0], accent = col.accent ?? [0x2e3a44, 0x34463a, 0x4a3030, 0x2c2c2e][(r() * 4) | 0];
  const sid = surf('siding'), brick = surf('brick'), shingle = surf('shingle'), W = { trim: trimC };
  let nLit = 0; const lit = () => !!litWindows && (nLit++ === 0 || r() < (typeof litWindows === 'number' ? litWindows : 0.6));
  const info = { style, width: 0, depth: 0, height: 0, door: [0, 0, 0], driveX: 0, garage: false };
  b.push(x, 0, z, ry);
  if (style === 'ranch') {
    const w = 16.5, d = 8.4, h = 2.65, gx = -w / 2 + 3.1, wingX = 4.6, wingW = 5.6, wingP = 1.7, dx0 = 0.5;
    body(b, sid, w, h, d, 0, 0, wallC);
    b.box(brick, 2.2, 0.95, 0.1, -1.2, 0.2, d / 2 + 0.02, { c: [0.95, 0.93, 0.9] });           // brick wainscot on the living side
    body(b, sid, wingW, h, wingP + 0.4, wingX, d / 2 + wingP / 2 - 0.2, wallC);                            // projecting bedroom wing
    gableRoof(b, { w, d, pitch: 0.36, y0: h, roof: shingle, rc: roofC, wall: sid, wc: wallC, trim: trimC });
    gableRoof(b, { w: wingP + d / 2, d: wingW, pitch: 0.36, y0: h, x: wingX, z: (d / 2 + wingP) / 2, ry: -PI / 2, og: 0.4, roof: shingle, rc: roofC, wall: sid, wc: wallC, trim: trimC });
    onSide(b, 'f', wingX, d / 2 + wingP / 2 - 0.2, wingW, wingP + 0.4, dist => { win(b, 0, 0.95, 2.2, 1.35, dist, { ...W, cell: 2, lit: lit(), shutters: accent }); b.quad(winMat(), 0.5, 0.45, 0, h + 0.25, dist + 0.02, { rect: winCell(15), c: trimC }); });
    onSide(b, 'f', 0, 0, w, d, dist => {
      if (garage) { for (let i = 0; i < 2; i++) b.quad(winMat(), 2.45, 2.15, gx - 1.225 + i * 2.45, 0.02, dist + 0.02, { rect: winCell(10), c: trimC }); b.box(paint(), 5.1, 0.12, 0.05, gx, 2.17, dist, { c: trimC }); }
      else { win(b, gx - 1.2, 0.95, 1.0, 1.35, dist, { ...W, cell: 0, lit: lit(), shutters: accent }); win(b, gx + 1.3, 0.95, 1.0, 1.35, dist, { ...W, cell: 1, lit: lit(), shutters: accent }); }
      door(b, dx0, 0.2, dist, { c: doorC, trim: trimC }); porchLight(b, dx0 + 0.75, 1.6, dist, litWindows);
      win(b, -1.2, 0.9, 1.6, 1.4, dist, { ...W, cell: 1, panes: 2, lit: lit() });
      b.box(groundMat('concrete'), 2.2, 0.2, 1.5, dx0, 0, dist + 0.75, { c: [0.85, 0.85, 0.84] }); steps(b, dx0, dist + 1.5, 1, 1.6, 0.1);
      gutters(b, w, dist + 0.45, h - 0.14, trimC);
    });
    onSide(b, 'l', 0, 0, w, d, dist => { win(b, 1.5, 1.0, 1.0, 1.25, dist, { ...W, cell: 0, lit: lit() }); });
    onSide(b, 'r', 0, 0, w, d, dist => { win(b, -1.2, 1.0, 1.0, 1.25, dist, { ...W, cell: 0, lit: lit() }); win(b, 1.8, 1.0, 1.0, 1.25, dist, { ...W, cell: 1, lit: lit() }); });
    onSide(b, 'b', 0, 0, w, d, dist => { for (const u of [-5, -1.5, 3.6, 6]) win(b, u, 1.0, 1.1, 1.25, dist, { ...W, cell: u % 2 ? 0 : 1, lit: lit() }); door(b, 1.2, 0.2, dist, { c: trimC, trim: trimC, glass: true, lit: litWindows }); steps(b, 1.2, dist, 1, 1.4, 0.2); });
    chimney(b, 1.2, -1.2, h + d / 2 * 0.36 + 0.7);
    Object.assign(info, { width: w, depth: d + wingP, height: h + d / 2 * 0.36, door: [dx0, 0.2, d / 2], driveX: garage ? gx : -w / 2 - 2.2, garage: !!garage, front: d / 2 + wingP, garageFront: d / 2, walk: [dx0, d / 2 + 1.8],
      beds: [[garage ? -2.3 : -w / 2 + 0.4, -0.4, d / 2 + 0.6], [wingX - wingW / 2 + 0.4, wingX + wingW / 2 - 0.4, d / 2 + wingP + 0.6]] });
  } else if (style === 'two-story') {
    const w = 9.6, d = 8.4, h = 5.5, gw = 6.2, gd = 6.6, gh = 2.75, gx = -w / 2 - gw / 2 + 0.02, gz = d / 2 - gd / 2 + 0.6;
    body(b, sid, w, h, d, 0, 0, wallC);
    b.box(paint(), w + 0.06, 0.18, d + 0.06, 0, 2.72, 0, { c: trimC });                                      // belt course between floors
    gableRoof(b, { w, d, pitch: 0.6, y0: h, roof: shingle, rc: roofC, wall: sid, wc: wallC, trim: trimC });
    if (garage) {
      body(b, sid, gw, gh, gd, gx, gz, wallC);
      gableRoof(b, { w: gd, d: gw, pitch: 0.5, y0: gh, x: gx, z: gz, ry: -PI / 2, roof: shingle, rc: roofC, wall: sid, wc: wallC, trim: trimC });
      onSide(b, 'f', gx, gz, gw, gd, dist => { for (let i = 0; i < 2; i++) b.quad(winMat(), 2.45, 2.15, -1.225 + i * 2.45, 0.02, dist + 0.02, { rect: winCell(10), c: trimC }); b.box(paint(), 5.1, 0.12, 0.05, 0, 2.17, dist, { c: trimC }); b.quad(winMat(), 0.55, 0.55, 0, gh + 0.55, dist + 0.02, { rect: winCell(15), c: trimC }); porchLight(b, 2.75, 1.7, dist, litWindows); });
    }
    onSide(b, 'f', 0, 0, w, d, dist => {
      door(b, 0, 0.36, dist, { c: doorC, trim: trimC, glass: true, lit: litWindows }); porchLight(b, 0.85, 1.8, dist, litWindows);
      for (const u of [-3, 3]) { win(b, u, 1.1, 1.3, 1.5, dist, { ...W, cell: u < 0 ? 0 : 1, panes: 1, lit: lit(), shutters: accent }); win(b, u, 3.75, 1.15, 1.35, dist, { ...W, cell: 0, lit: lit(), shutters: accent }); }
      win(b, 0, 3.75, 1.0, 1.35, dist, { ...W, cell: 1, lit: lit() });
      if (porch) {   // small gabled portico
        b.box(groundMat('concrete'), 2.6, 0.34, 1.7, 0, 0, dist + 0.85, { c: [0.85, 0.85, 0.84] }); steps(b, 0, dist + 1.7, 2, 1.8);
        for (const u of [-1.15, 1.15]) b.box(paint(), 0.16, 2.35, 0.16, u, 0.34, dist + 1.5, { c: trimC });
        gableRoof(b, { w: 1.9, d: 2.8, pitch: 0.55, y0: 2.72, x: 0, z: dist + 0.85, ry: -PI / 2, oe: 0.15, og: 0.1, roof: shingle, rc: roofC, wall: paint(), wc: lin(trimC), trim: trimC });
      } else steps(b, 0, dist, 2, 1.4);
      gutters(b, w, dist + 0.45, h - 0.14, trimC);
    });
    onSide(b, 'r', 0, 0, w, d, dist => { for (const [u, y] of [[-2, 1.1], [2, 1.1], [-2, 3.75], [2, 3.75]]) win(b, u, y, 1.05, 1.4, dist, { ...W, cell: u < 0 ? 0 : 1, lit: lit() }); });
    onSide(b, 'l', 0, 0, w, d, dist => { for (const u of [-2, 2]) win(b, u, 3.75, 1.05, 1.4, dist, { ...W, lit: lit() }); });
    onSide(b, 'b', 0, 0, w, d, dist => { for (const [u, y] of [[-3, 1.1], [3, 1.1], [-3, 3.75], [0, 3.75], [3, 3.75]]) win(b, u, y, 1.1, 1.4, dist, { ...W, cell: 1, lit: lit() }); door(b, 0, 0.36, dist, { c: trimC, trim: trimC, glass: true, lit: litWindows }); steps(b, 0, dist, 2, 1.4); porchLight(b, 0.8, 1.8, dist, litWindows); });
    chimney(b, w / 2 - 0.5, -1, h + 2.9, 0.9);
    Object.assign(info, { width: w + (garage ? gw : 0), depth: d, height: h + d / 2 * 0.6, door: [0, 0.36, d / 2], driveX: garage ? gx : -w / 2 - 2.2, garage: !!garage, front: d / 2 + (porch ? 2.3 : 0.6), garageFront: gz + gd / 2, walk: [0, d / 2 + (porch ? 2.3 : 0.6)],
      beds: [[-w / 2 + 0.4, -1.6, d / 2 + 0.6], [1.6, w / 2 - 0.4, d / 2 + 0.6]] });
  } else if (style === 'craftsman') {
    const w = 8.8, d = 10.4, h = 2.95, pd = porch ? 2.4 : 0, fy = 0.5, shc = mulc(wallC, 0.78);
    body(b, sid, w, h + fy, d, 0, 0, wallC);
    b.box(paint(), w + 0.08, 0.2, d + 0.08, 0, h + fy - 0.1, 0, { c: trimC });
    const top = gableRoof(b, { w: d, d: w, pitch: 0.55, y0: h + fy, ry: -PI / 2, oe: 0.75, og: 0.7, roof: shingle, rc: roofC, wall: sid, wc: shc, trim: trimC, th: 0.18 });
    onSide(b, 'f', 0, 0, w, d, dist => {
      win(b, 0, h + fy + 0.55, 1.5, 0.85, dist, { ...W, cell: 3, panes: 2, lit: lit() });
      for (const u of [-w / 2 - 0.35, -w / 4, w / 4, w / 2 + 0.35]) b.box(paint(), 0.12, 0.12, 0.8, u, h + fy + (w / 2 - Math.abs(u)) * 0.55 - 0.16, dist + 0.35, { c: trimC });   // exposed beam ends
      door(b, -1.6, fy, dist, { c: doorC, trim: trimC, glass: true, lit: litWindows }); porchLight(b, -0.8, fy + 1.5, dist, litWindows);
      win(b, 1.7, fy + 0.8, 2.3, 1.5, dist, { ...W, cell: 0, panes: 3, lit: lit() });
      if (porch) {
        b.box(surf('deck'), w, 0.12, pd, 0, fy - 0.12, dist + pd / 2, { c: [0.6, 0.56, 0.5] }); b.box(brick, w, fy - 0.1, pd, 0, 0, dist + pd / 2, { c: [0.85, 0.83, 0.8], ao: [0.75, 1] });
        for (const u of [-w / 2 + 0.3, -0.75, w / 2 - 0.3]) { b.box(brick, 0.56, 1.0, 0.56, u, fy, dist + pd - 0.3, { c: [0.95, 0.93, 0.9] }); b.box(groundMat('concrete'), 0.66, 0.06, 0.66, u, fy + 1.0, dist + pd - 0.3, { c: [0.82, 0.82, 0.8] }); b.cyl(paint(), 0.11, 0.19, 1.45, u, fy + 1.06, dist + pd - 0.3, { seg: 4, c: trimC, ry: PI / 4 }); }
        b.box(paint(), w + 0.3, 0.26, 0.22, 0, fy + 2.5, dist + pd - 0.3, { c: trimC });
        slab(b, shingle, [[-w / 2 - 0.5, fy + 2.74, dist + pd + 0.35], [w / 2 + 0.5, fy + 2.74, dist + pd + 0.35], [w / 2 + 0.5, fy + 3.2, dist], [-w / 2 - 0.5, fy + 3.2, dist]], 0.14, roofC, trimC);
        railing(b, 0.1, w / 2 - 0.5, dist + pd - 0.3, fy, 0.8, trimC); railing(b, -w / 2 + 0.5, -2.5, dist + pd - 0.3, fy, 0.8, trimC);
        steps(b, -1.6, dist + pd, 3, 1.5, fy / 3 + 0.001);
      } else steps(b, -1.6, dist, 3, 1.3, fy / 3);
    });
    onSide(b, 'r', 0, 0, w, d, dist => { for (const u of [-3, 0.5, 3.4]) win(b, u, fy + 0.9, 1.0, 1.4, dist, { ...W, cell: 0, lit: lit() }); });
    onSide(b, 'l', 0, 0, w, d, dist => { for (const u of [-3, 0.5, 3.4]) win(b, u, fy + 0.9, 1.0, 1.4, dist, { ...W, cell: 1, lit: lit() }); });
    onSide(b, 'b', 0, 0, w, d, dist => { win(b, 2, fy + 0.9, 1.0, 1.4, dist, { ...W, lit: lit() }); door(b, -1.5, fy, dist, { c: trimC, trim: trimC }); steps(b, -1.5, dist, 3, 1.2, fy / 3); win(b, 0, h + fy + 0.6, 1.0, 0.9, dist, { ...W, cell: 3, lit: lit() }); });
    chimney(b, w / 2 + 0.32, -1.5, top + 0.5, 0.85);
    Object.assign(info, { width: w, depth: d + pd, height: top, door: [-1.6, fy, d / 2], driveX: w / 2 + 2.6, garage: false, front: d / 2 + pd + 0.9, walk: [-1.6, d / 2 + pd + 0.9],
      beds: [[-w / 2 + 0.2, -2.6, d / 2 + pd + 0.6], [-0.6, w / 2 - 0.2, d / 2 + pd + 0.6]] });
  } else if (style === 'farmhouse') {
    const w = 7.4, d = 9.2, h = 5.4, fy = 0.45, ww = 5.2, wd = 6.4, wh = 2.8, wx = w / 2 + ww / 2 - 0.02, wz = -0.6, pd = porch ? 2.2 : 0, metal = surf('metalroof'), mC = col.roof ? lin(col.roof) : [0.62, 0.64, 0.66], white = lin(col.wall ?? 0xeceae4);
    body(b, sid, w, h + fy, d, 0, 0, white);
    body(b, sid, ww, wh + fy, wd, wx, wz, white);
    const top = gableRoof(b, { w: d, d: w, pitch: 0.85, y0: h + fy, ry: -PI / 2, roof: metal, rc: mC, wall: sid, wc: white, trim: trimC });
    gableRoof(b, { w: ww, d: wd, pitch: 0.6, y0: wh + fy, x: wx, z: wz, roof: metal, rc: mC, wall: sid, wc: white, trim: trimC });
    onSide(b, 'f', 0, 0, w, d, dist => {
      door(b, 0, fy, dist, { c: doorC, trim: trimC, glass: true, lit: litWindows }); porchLight(b, 0.8, fy + 1.6, dist, litWindows);
      for (const u of [-2.3, 2.3]) { win(b, u, fy + 0.75, 0.95, 1.75, dist, { ...W, cell: 0, lit: lit() }); win(b, u, fy + 3.4, 0.95, 1.6, dist, { ...W, cell: 0, lit: lit() }); }
      win(b, 0, fy + 3.4, 0.95, 1.6, dist, { ...W, cell: 1, lit: lit() }); b.quad(winMat(), 0.6, 0.75, 0, h + fy + 1.2, dist + 0.02, { rect: winCell(15), c: trimC });
      if (porch) {
        const pw = w + 0.6;
        b.box(surf('deck'), pw, 0.12, pd, 0, fy - 0.12, dist + pd / 2, { c: [0.66, 0.64, 0.6] }); b.box(surf('planks'), pw - 0.1, fy - 0.12, pd - 0.1, 0, 0, dist + pd / 2, { c: [0.8, 0.8, 0.78], ao: [0.7, 1] });
        for (const u of [-pw / 2 + 0.12, -1.3, 1.3, pw / 2 - 0.12]) b.box(paint(), 0.13, 2.45, 0.13, u, fy, dist + pd - 0.15, { c: trimC });
        b.box(paint(), pw, 0.2, 0.16, 0, fy + 2.45, dist + pd - 0.15, { c: trimC });
        slab(b, metal, [[-pw / 2 - 0.2, fy + 2.62, dist + pd + 0.3], [pw / 2 + 0.2, fy + 2.62, dist + pd + 0.3], [pw / 2 + 0.2, fy + 3.15, dist], [-pw / 2 - 0.2, fy + 3.15, dist]], 0.08, mC, trimC);
        railing(b, 1.3, pw / 2 - 0.12, dist + pd - 0.15, fy, 0.85, trimC); railing(b, -pw / 2 + 0.12, -1.3, dist + pd - 0.15, fy, 0.85, trimC);
        steps(b, 0, dist + pd, 3, 2.2, fy / 3 + 0.001, 0.3, surf('deck'), [0.66, 0.64, 0.6]);
      } else steps(b, 0, dist, 3, 1.4, fy / 3);
    });
    onSide(b, 'f', wx, wz, ww, wd, dist => { win(b, 0, fy + 0.8, 1.9, 1.5, dist, { ...W, cell: 0, panes: 2, lit: lit() }); });
    onSide(b, 'r', wx, wz, ww, wd, dist => { win(b, 0, fy + 0.9, 0.95, 1.4, dist, { ...W, lit: lit() }); });
    onSide(b, 'l', 0, 0, w, d, dist => { for (const [u, y] of [[-2.2, fy + 0.8], [2.2, fy + 0.8], [-2.2, fy + 3.4], [2.2, fy + 3.4]]) win(b, u, y, 0.95, 1.6, dist, { ...W, lit: lit() }); });
    onSide(b, 'r', 0, 0, w, d, dist => { win(b, -2.2, fy + 3.4, 0.95, 1.6, dist, { ...W, lit: lit() }); win(b, 2.2, fy + 3.4, 0.95, 1.6, dist, { ...W, lit: lit() }); win(b, -3.4, fy + 0.8, 0.95, 1.6, dist, { ...W, lit: lit() }); });
    onSide(b, 'b', 0, 0, w, d, dist => { for (const [u, y] of [[-2.2, fy + 0.8], [2.2, fy + 0.8], [0, fy + 3.4]]) win(b, u, y, 0.95, 1.6, dist, { ...W, cell: 1, lit: lit() }); door(b, 0, fy, dist, { c: trimC, trim: trimC, glass: true, lit: litWindows }); steps(b, 0, dist, 3, 1.4, fy / 3); });
    chimney(b, -w / 2 + 0.9, -2.2, top + 0.2, 0.75);
    Object.assign(info, { width: w + ww, depth: d + pd, height: top, door: [0, fy, d / 2], driveX: -w / 2 - 3, garage: false, front: d / 2 + pd + 0.9, walk: [0, d / 2 + pd + 0.9],
      beds: [[-w / 2, -1.5, d / 2 + pd + 0.6], [1.5, w / 2, d / 2 + pd + 0.6], [wx - ww / 2 + 0.6, wx + ww / 2 - 0.3, wz + wd / 2 + 0.6]] });
  } else {   // bungalow: stucco, hip roof, gabled front porch
    const w = 9.6, d = 8.8, h = 2.75, fy = 0.3, st = surf('stucco'), pw = 4.2, pd = porch ? 2.1 : 0, px = -1.6;
    body(b, st, w, h + fy, d, 0, 0, wallC, { ao: [0.92, 0.84] });
    const top = hipRoof(b, { w, d, pitch: 0.45, y0: h + fy, roof: shingle, rc: roofC, trim: trimC });
    onSide(b, 'f', 0, 0, w, d, dist => {
      door(b, px, fy, dist, { c: doorC, trim: trimC }); porchLight(b, px + 0.8, fy + 1.55, dist, litWindows);
      win(b, 2.4, fy + 0.85, 2.1, 1.4, dist, { ...W, cell: 2, lit: lit() }); win(b, px - 1.45, fy + 0.95, 0.7, 1.2, dist, { ...W, cell: 0, lit: lit() });
      if (porch) {
        b.box(groundMat('concrete'), pw, fy, pd, px, 0, dist + pd / 2, { c: [0.84, 0.84, 0.83], ao: [0.8, 1] });
        for (const u of [px - pw / 2 + 0.25, px + pw / 2 - 0.25]) { b.box(st, 0.5, 2.5, 0.5, u, fy, dist + pd - 0.25, { c: wallC, ao: [0.9, 0.95] }); }
        b.box(st, pw / 2 - 1.1, 0.8, 0.22, px + pw / 4 + 0.3, fy, dist + pd - 0.25, { c: wallC }); b.box(st, 0.22, 0.8, pd - 0.5, px - pw / 2 + 0.25, fy, dist + pd / 2 - 0.25, { c: wallC });
        gableRoof(b, { w: pd + 0.3, d: pw + 0.2, pitch: 0.42, y0: fy + 2.5, x: px, z: dist + pd / 2 - 0.15, ry: -PI / 2, oe: 0.3, og: 0.3, roof: shingle, rc: roofC, wall: st, wc: wallC, trim: trimC });
        steps(b, px - 0.3, dist + pd, 2, 1.5, fy / 2 + 0.001);
      } else steps(b, px, dist, 2, 1.3, fy / 2);
    });
    onSide(b, 'r', 0, 0, w, d, dist => { for (const u of [-2.4, 2]) win(b, u, fy + 0.95, 1.0, 1.3, dist, { ...W, lit: lit() }); });
    onSide(b, 'l', 0, 0, w, d, dist => { for (const u of [-2, 2.4]) win(b, u, fy + 0.95, 1.0, 1.3, dist, { ...W, cell: 1, lit: lit() }); });
    onSide(b, 'b', 0, 0, w, d, dist => { win(b, -2.5, fy + 0.95, 1.0, 1.3, dist, { ...W, lit: lit() }); win(b, 2.5, fy + 1.2, 0.9, 0.9, dist, { ...W, cell: 3, lit: lit() }); door(b, 0.3, fy, dist, { c: trimC, trim: trimC }); steps(b, 0.3, dist, 2, 1.2, fy / 2); });
    chimney(b, w / 2 - 1.6, -0.5, top + 0.6, 0.7);
    Object.assign(info, { width: w, depth: d + pd, height: top, door: [px, fy, d / 2], driveX: w / 2 + 2.4, garage: false, front: d / 2 + pd + 0.7, walk: [px - 0.3, d / 2 + pd + 0.6],
      beds: [[-w / 2 + 0.3, px - 2.3, d / 2 + 0.6], [px + 2.3, w / 2 - 0.3, d / 2 + 0.6]] });
  }
  b.pop();
  return info;
}
/**
 * House exterior facing +Z. opts: { style, seed, colors: { wall, trim, roof, door, accent }, garage = true, porch = true, litWindows = false | true | 0..1 }
 * Returns a Group; userData = { style, width, depth, height, door: [x,y,z], driveX, garage, front }.
 */
export function house(opts = {}) {
  const b = new Builder('house'), info = houseInto(b, { ...opts, x: 0, z: 0, ry: 0 }), g = b.build('house-' + info.style);
  g.userData = info; return g;
}

/**
 * A row of varied houses with lawns, driveways, walks, sidewalk, curb, mailboxes and trees, along a street running on local X.
 * opts: { seed, houses = 5, side: 1 (lots on -Z, facing +Z) | -1 (lots on +Z) | 'both', length = houses * 24, time ('night'/'dusk' lights windows), setback = 9, roadWidth = 8.8,
 *         ground = true (lawn under the lots), road = false (add the street), season, styles, skip: [lot indexes left empty], treeLod = 0 }
 * Returns a Group; userData = { lots: [{ x, z, side, width, style, door: [x,y,z], empty }], length, roadWidth }.
 */
export function neighborhood(opts = {}) {
  const { seed = 1, houses = 5, side = 1, setback = 9, roadWidth = 8.8, time = 'afternoon', season = 'summer', skip = [], treeLod = 0 } = opts;
  const length = opts.length || houses * 24, b = new Builder('neighborhood'), r = rng(seed * 131 + 17), lots = [], night = time === 'night' || time === 'dusk', styles = opts.styles || STYLES;
  const sides = side === 'both' ? [1, -1] : [side], lotW = length / houses, extras = [], scratch = new Builder('scratch');
  for (const s of sides) {
    const zc = -s * (roadWidth / 2), sw = sidewalk({ length, width: 1.5, seed: seed + (s > 0 ? 1 : 2) }), cb = curb({ length });
    cb.position.set(0, 0, zc - s * 0.08); cb.rotation.y = s > 0 ? 0 : PI; sw.position.set(0, 0, zc - s * 2.0); extras.push(cb, sw);
    for (let i = 0; i < houses; i++) {
      const lx = -length / 2 + lotW * (i + 0.5), idx = lots.length, style = styles[(i * 3 + (s > 0 ? 0 : 2) + ((r() * 2) | 0) + seed) % styles.length];
      const lot = { x: lx, z: 0, side: s, width: lotW, style, empty: skip.includes(idx), index: idx, door: null };
      lots.push(lot);
      if (lot.empty) { lot.z = zc - s * (setback + 6); continue; }
      const hs = seed * 10 + idx * 7 + 1, garage = style === 'ranch' || style === 'two-story', probe = houseInto(scratch, { style, seed: hs, garage });
      const hx = (r() - 0.5) * 2, hz = -setback - probe.front, rr = rng(seed * 977 + idx * 13);
      b.push(lx, 0, zc, s > 0 ? 0 : PI);
      const info = houseInto(b, { style, seed: hs, garage, litWindows: night ? 0.55 : false, x: hx, z: hz });
      const doorX = hx + info.door[0], walkX = hx + info.walk[0], walkZ = hz + info.walk[1], dx = hx + info.driveX, dw = info.garage ? 5.4 : 3.2;
      const dEnd = info.garage ? hz + info.garageFront : hz - 1, dl = Math.max(4, -0.2 - dEnd);
      const drv = driveway({ width: dw, length: dl, seed: idx + 3 }); drv.position.set(dx, 0, -0.2); b.add(drv);
      const wl = Math.max(0.4, -walkZ - 2.75);
      b.box(groundMat('concrete'), 1.1, 0.05, wl, walkX, 0, walkZ + wl / 2, { c: [0.9, 0.9, 0.89] });
      // foundation planting along the beds
      for (const [x0, x1, bz] of info.beds) {
        for (let sx = x0 + 0.5; sx <= x1 - 0.3; sx += 1.0 + rr() * 0.6) { if (rr() < 0.18) continue; shrubInto(b, hx + sx, hz + bz, { seed: seed + idx * 5 + ((sx * 7) | 0), size: 0.7 + rr() * 0.45, kind: rr() < 0.25 ? 'flowering' : 'round' }); }
      }
      if (rr() < 0.55) flowerBedInto(b, walkX + (dx < walkX ? 2.2 : -2.2), walkZ + 1.6, { w: 2.4, d: 0.9, seed: seed + idx });
      // yard trees, kept off the driveway and the walk
      const sp = ['maple', 'oak', 'birch', 'ornamental', 'spruce', 'maple'], nt = 1 + (rr() < 0.45 ? 1 : 0);
      for (let k = 0; k < nt; k++) {
        const tx = (rr() - 0.5) * lotW * 0.8, tz = -4 - rr() * 3;
        if (Math.abs(tx - dx) < dw / 2 + 2 || Math.abs(tx - walkX) < 2.5) continue;
        treeInto(b, tx, tz, { species: sp[(rr() * sp.length) | 0], seed: seed * 3 + idx * 11 + k, season, lod: treeLod });
      }
      const mx = dx + dw / 2 + 0.7;
      b.box(paint(), 0.09, 1.05, 0.09, mx, 0, -0.55, { c: 0x5a4a3c }); b.box(gloss(), 0.2, 0.22, 0.48, mx, 1.05, -0.5, { c: [0x2c2c2e, 0x3b4c5a, 0xd8d4c8][idx % 3] });
      b.pop();
      const k = s > 0 ? 1 : -1;
      Object.assign(lot, { style: info.style, z: zc + k * hz, door: [lx + k * doorX, info.door[1], zc + k * (hz + info.door[2])], walk: [lx + k * walkX, zc + k * walkZ], height: info.height });
    }
  }
  const g = b.build('neighborhood');
  for (const o of extras) g.add(o);
  if (opts.ground !== false) for (const s of sides) { const gr = ground({ size: [length, 44], type: 'lawn', seed: seed + 5 + s }); gr.position.set(0, -0.005, -s * (roadWidth / 2 + 22)); g.add(gr); }
  if (opts.road) g.add(road({ length, lanes: 2, laneWidth: roadWidth / 2, markings: true, seed }));
  g.userData = { lots, length, roadWidth };
  return g;
}

// ------------------------------------------------------------ commercial / civic
/**
 * Two-story brick storefront with awning and sign, facing +Z. opts: { type: 'cafe'|'bakery'|'grocery'|'hardware'|'bookstore'|'generic', signText, seed, width = 8, depth = 10, lit = false, awning (hex) }
 */
export function storefront(opts = {}) {
  const b = new Builder('storefront'); storefrontInto(b, opts); const g = b.build('storefront'); g.userData = { width: opts.width || 8, depth: opts.depth || 10, door: [(opts.width || 8) * 0.28, 0.05, (opts.depth || 10) / 2] }; return g;
}
const AWN = { cafe: 0x7a3b34, bakery: 0xb9895a, grocery: 0x3f6a48, hardware: 0x9a3a2c, bookstore: 0x34506a, generic: 0x55595e };
const NAMES = { cafe: 'CORNER CAFE', bakery: 'BAKERY', grocery: 'MARKET', hardware: 'HARDWARE', bookstore: 'BOOKS', generic: 'SHOP' };
const BRICKS = [[0.95, 0.92, 0.9], [0.8, 0.74, 0.7], [1.05, 0.98, 0.9], [0.72, 0.72, 0.76], [0.98, 0.86, 0.78]];
export function storefrontInto(b, opts = {}) {
  const { type = 'generic', seed = 1, width: w = 8, depth: d = 10, lit = false, x = 0, z = 0, ry = 0 } = opts, r = rng(seed * 37 + 5), h = 7.4, brick = surf('brick'), bc = BRICKS[(r() * BRICKS.length) | 0], dark = 0x2e3236, text = opts.signText || NAMES[type] || NAMES.generic, aw = lin(opts.awning ?? AWN[type] ?? AWN.generic);
  b.push(x, 0, z, ry);
  b.box(brick, w, h, d, 0, 0, 0, { c: bc, ao: [0.86, 0.96] }); b.shadow(w * 0.6, d * 0.6, 0, 0, 0.6);
  b.box(paint(), w + 0.24, 0.3, d + 0.24, 0, h, 0, { c: 0xd9d5cb }); b.box(paint(), w + 0.1, 0.14, d + 0.1, 0, h - 0.3, 0, { c: 0xcfcabf });
  const f = d / 2, dx = w * 0.28, gw = w - 0.9;
  // ground floor: bulkhead, glazing, recessed-look door, sign band
  b.box(paint(), w - 0.5, 3.15, 0.1, 0, 0, f, { c: dark });
  const panes = Math.max(2, Math.round((gw - 1.3) / 1.5)), pw = (gw - 1.3) / panes, gl = lit ? winLitMat() : winMat();
  for (let i = 0; i < panes; i++) b.quad(gl, pw - 0.06, 2.0, -gw / 2 + pw * (i + 0.5) + (dx > 0 ? 0 : 1.3), 0.55, f + 0.06, { rect: winCell(lit ? 13 : 12) });
  b.quad(gl, 1.0, 2.2, dx + (gw / 2 - 0.65 - dx), 0.06, f + 0.06, { rect: winCell(lit ? 11 : 9), c: 0x4a4e52 });
  b.quad(signMat('store-' + text, { w: 512, h: 128, bg: '#2f3338', fg: '#e9e4d6', text }), Math.min(w - 1.2, text.length * 0.36 + 1), 0.7, 0, 3.25, f + 0.03, { uv: false });
  // awning: sloped fabric with valance
  const ay = 2.75, ad = 1.25;
  b.poly(paint(), [[-gw / 2, ay - 0.42, f + ad], [gw / 2, ay - 0.42, f + ad], [gw / 2, ay + 0.2, f + 0.06], [-gw / 2, ay + 0.2, f + 0.06]], { c: aw, double: true });
  b.poly(paint(), [[-gw / 2, ay - 0.66, f + ad], [gw / 2, ay - 0.66, f + ad], [gw / 2, ay - 0.42, f + ad], [-gw / 2, ay - 0.42, f + ad]], { c: mulc(aw, 0.85), double: true });
  // upper floor windows with stone lintels
  const nw = Math.max(2, Math.round(w / 2.7));
  for (let i = 0; i < nw; i++) { const u = -w / 2 + w * (i + 0.5) / nw; win(b, u, 4.5, 1.1, 1.7, f, { trim: 0xd9d5cb, cell: i % 2, lit: lit && r() < 0.5 }); }
  for (const sd of ['l', 'r']) onSide(b, sd, 0, 0, w, d, dist => { for (const u of [-2.5, 2.5]) win(b, u, 4.5, 1.0, 1.6, dist, { trim: 0xd9d5cb, lit: lit && r() < 0.4 }); });
  b.pop();
}
/** Row of storefronts sharing side walls, along local X, facing +Z. opts: { shops: [{ type, signText, width }], seed, lit } */
export function storefrontRow(opts = {}) {
  const shops = opts.shops || [{ type: 'bakery' }, { type: 'cafe' }, { type: 'grocery' }, { type: 'bookstore' }], b = new Builder('storefront-row'), tot = shops.reduce((a, s) => a + (s.width || 8), 0);
  let x = -tot / 2; const doors = [];
  shops.forEach((s, i) => { const w = s.width || 8; storefrontInto(b, { ...s, seed: (opts.seed || 1) + i * 3, lit: opts.lit, x: x + w / 2, z: (i % 2) * 0.0, width: w - 0.02 }); doors.push([x + w / 2 + (w - 0.02) * 0.28 + ((w - 0.92) / 2 - 0.65 - (w - 0.02) * 0.28), 0, 5]); x += w; });
  const g = b.build('storefront-row'); g.userData = { width: tot, doors }; return g;
}
/** Flagpole. */
export function flagpoleInto(b, x, z, h = 8) {
  b.cyl(gloss(), 0.035, 0.05, h, x, 0, z, { seg: 6, c: 0xc8cace }); b.sphere(gloss(), 0.07, x, h + 0.05, z, { ws: 6, hs: 4, c: 0xc9b060 });
  b.box(groundMat('concrete'), 0.5, 0.12, 0.5, x, 0, z, { c: [0.85, 0.85, 0.84] });
  b.poly(paint(), [[x, h - 1.2, z], [x + 1.6, h - 1.25, z + 0.1], [x + 1.6, h - 0.25, z + 0.1], [x, h - 0.2, z]], { c: 0x39547a, double: true });
}
/**
 * Fire station front, facing +Z. opts: { bays = 2, seed, lit = false, signText = 'FIRE STATION 7', doorsOpen = 0 (number of open bays) }
 * userData = { width, depth, bays: [[x, z]...] (apron points in front of each bay), door }
 */
export function fireStationExterior(opts = {}) {
  const { bays = 2, lit = false, signText = 'FIRE STATION 7', doorsOpen = 0 } = opts, b = new Builder('fire-station'), brick = surf('brick'), bw = 4.6, w = bays * bw + 7.5, d = 14, h = 6.6, f = d / 2;
  b.box(brick, w, h, d, 0, 0, 0, { c: [0.98, 0.9, 0.86], ao: [0.86, 0.96] }); b.shadow(w * 0.6, d * 0.6, 0, 0, 0.6);
  b.box(groundMat('concrete'), w + 0.2, 0.3, d + 0.2, 0, h, 0, { c: [0.82, 0.82, 0.8] });
  b.box(groundMat('concrete'), w + 0.04, 0.5, 0.06, 0, 4.55, f, { c: [0.84, 0.84, 0.82] });
  const x0 = -w / 2 + 0.8, bayPts = [];
  for (let i = 0; i < bays; i++) {
    const u = x0 + bw * (i + 0.5);
    b.box(paint(), 4.2, 4.3, 0.12, u, 0, f - 0.02, { c: 0x26282b });
    if (i >= doorsOpen) { for (let k = 0; k < 2; k++) b.quad(winMat(), 2.0, 4.1, u - 1.0 + k * 2.0, 0.02, f + 0.06, { rect: winCell(10), c: 0xa83a30 }); for (let k = 0; k < 4; k++) b.quad(lit ? winLitMat() : winMat(), 0.8, 0.55, u - 1.5 + k * 1.0, 2.7, f + 0.075, { rect: winCell(lit ? 13 : 12) }); }
    else b.box(paint(), 4.0, 0.5, 0.1, u, 3.75, f, { c: 0xa83a30 });
    bayPts.push([u, f + 5]);
  }
  const ox = x0 + bays * bw + 3.1;
  door(b, ox - 1.6, 0.06, f, { c: 0xa83a30, trim: 0xd9d5cb, glass: true, lit });
  win(b, ox + 0.6, 0.95, 1.6, 1.5, f, { trim: 0xd9d5cb, cell: 0, panes: 2, lit });
  for (let i = 0; i < Math.round(w / 3.2); i++) win(b, -w / 2 + w * (i + 0.5) / Math.round(w / 3.2), 5.0, 1.2, 1.1, f, { trim: 0xd9d5cb, cell: 3, lit: lit && i % 2 === 0 });
  b.quad(signMat('fs-' + signText, { w: 1024, h: 64, bg: '#d9d5cb', fg: '#7a2620', text: signText }), Math.min(w - 2, 7), 0.5, x0 + bays * bw / 2, 4.55, f + 0.04, { uv: false });
  porchLight(b, ox - 0.8, 1.9, f, lit);
  for (const sd of ['l', 'r']) onSide(b, sd, 0, 0, w, d, dist => { for (const u of [-4, 0, 4]) { win(b, u, 1.1, 1.2, 1.4, dist, { trim: 0xd9d5cb, lit: lit && u === 0 }); win(b, u, 4.6, 1.2, 1.1, dist, { trim: 0xd9d5cb, cell: 3, lit: false }); } });
  // concrete apron
  const ap = driveway({ width: bays * bw + 1, length: 10, flare: 1.2, seed: 5 }); ap.position.set(x0 + bays * bw / 2, 0, f + 10); b.add(ap);
  flagpoleInto(b, w / 2 - 1.2, f + 3.2, 8.5);
  const g = b.build('fire-station'); g.userData = { width: w, depth: d, height: h, bays: bayPts, door: [ox - 1.6, 0.06, f] }; return g;
}
/** Single-story brick elementary school front with entry canopy, facing +Z. opts: { seed, signText = 'ELEMENTARY SCHOOL', length = 40, lit } */
export function schoolExterior(opts = {}) {
  const { signText = 'ELEMENTARY SCHOOL', length: w = 40, lit = false } = opts, b = new Builder('school'), brick = surf('brick'), d = 14, h = 4.3, f = d / 2, stone = [0.84, 0.83, 0.8];
  b.box(brick, w, h, d, 0, 0, 0, { c: [1.02, 0.94, 0.84], ao: [0.88, 0.96] }); b.shadow(w * 0.58, d * 0.62, 0, 0, 0.6);
  b.box(groundMat('concrete'), w + 0.2, 0.22, d + 0.2, 0, h, 0, { c: stone }); b.box(groundMat('concrete'), w + 0.04, 0.5, 0.05, 0, 0.0, f, { c: stone });
  // entry block, taller, with canopy
  b.box(brick, 8, h + 1.2, 1.2, 0, 0, f + 0.3, { c: [0.9, 0.82, 0.76], ao: [0.88, 0.96] }); b.box(groundMat('concrete'), 8.2, 0.22, 1.4, 0, h + 1.2, f + 0.3, { c: stone });
  const ef = f + 0.9;
  for (const u of [-0.95, 0.95]) b.quad(lit ? winLitMat() : winMat(), 1.8, 2.3, u, 0.06, ef + 0.02, { rect: winCell(lit ? 11 : 9), c: 0x3f5f7a });
  b.box(paint(), 9, 0.22, 3, 0, 2.75, ef + 1.5, { c: 0xdad6cc }); for (const u of [-4.1, 4.1]) b.cyl(paint(), 0.11, 0.11, 2.75, u, 0, ef + 2.7, { seg: 8, c: 0x4a5560 });
  b.quad(signMat('school-' + signText, { w: 1024, h: 128, bg: '#ded9cd', fg: '#2f3e52', text: signText }), 6.6, 0.62, 0, h + 0.2, ef + 0.02, { uv: false });
  b.box(groundMat('concrete'), 9, 0.08, 6, 0, 0, ef + 3, { c: [0.9, 0.9, 0.89] });
  const n = Math.floor((w / 2 - 5) / 3.4);
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) win(b, s * (5.6 + i * 3.4), 1.0, 2.6, 1.7, f, { trim: 0xdad6cc, cell: 2, lit: lit && i % 3 === 0 });
  for (const sd of ['l', 'r']) onSide(b, sd, 0, 0, w, d, dist => { for (const u of [-3.5, 3.5]) win(b, u, 1.0, 2.6, 1.7, dist, { trim: 0xdad6cc, cell: 2 }); });
  onSide(b, 'b', 0, 0, w, d, dist => { for (let i = 0; i < Math.floor(w / 3.6); i++) win(b, -w / 2 + 2.4 + i * 3.6, 1.0, 2.6, 1.7, dist, { trim: 0xdad6cc, cell: 2 }); for (const u of [-w / 4, w / 4]) door(b, u, 0.06, dist, { c: 0x3f5f7a, trim: 0xdad6cc, glass: true }); });
  flagpoleInto(b, 7.5, ef + 5, 8);
  const g = b.build('school'); g.userData = { width: w, depth: d, height: h, door: [0, 0.06, ef] }; return g;
}
/**
 * Gambrel-roof barn, big doors on +Z. opts: { seed, color = 0x8c3027, w = 10, d = 14, doors: 'open'|'closed' }
 * userData = { width, depth, height, door: [x,y,z] }
 */
export function barn(opts = {}) {
  const b = new Builder('barn'); const info = barnInto(b, opts); const g = b.build('barn'); g.userData = info; return g;
}
export function barnInto(b, opts = {}) {
  const { color = 0x8c3027, w = 10, d = 14, doors = 'closed', x = 0, z = 0, ry = 0 } = opts, pl = surf('planks'), metal = surf('corrugated'), c = lin(color), h = 3.6, f = d / 2, white = 0xe9e6de, mc = [0.66, 0.67, 0.68];
  b.push(x, 0, z, ry);
  b.box(pl, w, h, d, 0, 0, 0, { c: mulc(c, 1.25), ao: [0.82, 0.96] }); b.shadow(w * 0.62, d * 0.6, 0, 0, 0.6);
  b.box(groundMat('concrete'), w + 0.1, 0.3, d + 0.1, 0, -0.02, 0, { c: [0.6, 0.59, 0.57] });
  // gambrel: steep lower slopes, shallow upper slopes; ridge along Z
  const x1 = w / 2 + 0.35, x2 = w * 0.27, y1 = h - 0.35, y2 = h + 2.6, y3 = h + 3.9, oz = f + 0.5;
  for (const s of [1, -1]) {
    slab(b, metal, s > 0 ? [[x1, y1, oz], [x1, y1, -oz], [x2, y2, -oz], [x2, y2, oz]] : [[-x1, y1, -oz], [-x1, y1, oz], [-x2, y2, oz], [-x2, y2, -oz]], 0.08, mc, white, { skip: [2] });
    slab(b, metal, s > 0 ? [[x2, y2, oz], [x2, y2, -oz], [0, y3, -oz], [0, y3, oz]] : [[-x2, y2, -oz], [-x2, y2, oz], [0, y3, oz], [0, y3, -oz]], 0.08, mulc(mc, 1.05), white, { skip: [0, 2] });
  }
  for (const s of [1, -1]) {
    const zz = s * f, P = [[-w / 2, h, zz], [w / 2, h, zz], [x2 - 0.25, y2 - 0.1, zz], [0, y3 - 0.1, zz], [-x2 + 0.25, y2 - 0.1, zz]];
    b.poly(pl, s > 0 ? P : P.slice().reverse(), { c: mulc(c, 1.2), cols: s > 0 ? [0.95, 0.95, 0.85, 0.8, 0.85] : [0.85, 0.8, 0.85, 0.95, 0.95] });
  }
  // doors
  const dwid = 3.4, dh = 3.2;
  if (doors === 'open') { b.box(paint(), dwid, dh, 0.1, 0, 0, f - 0.03, { c: 0x2e261e }); for (const s of [-1, 1]) b.quad(winMat(), dwid / 2, dh, s * (dwid * 0.75 + 0.05), 0.02, f + 0.09, { rect: winCell(14), c: mulc(c, 1.25) }); }
  else for (const s of [-1, 1]) b.quad(winMat(), dwid / 2, dh, s * dwid / 4, 0.02, f + 0.03, { rect: winCell(14), c: mulc(c, 1.25) });
  b.box(paint(), dwid * 2 + 0.3, 0.1, 0.08, 0, dh + 0.04, f + 0.05, { c: 0x3a3a3c });
  b.quad(winMat(), 1.3, 1.3, 0, h + 1.0, f + 0.03, { rect: winCell(14), c: mulc(c, 1.25) });                // hay loft door
  for (const u of [-w / 2 + 0.05, w / 2 - 0.05]) b.box(paint(), 0.14, h, 0.05, u, 0, f + 0.01, { c: white });
  for (const sd of ['l', 'r']) onSide(b, sd, 0, 0, w, d, dist => { for (const u of [-4, 0, 4]) win(b, u, 1.5, 0.8, 0.8, dist, { trim: white, cell: 3 }); });
  b.pop();
  return { width: w, depth: d, height: y3, door: [0, 0, f] };
}

// Builder life: Lot 14, the one piece of ground that changes through the build.
// One scene group holds the street, the neighbors and the sky for every time of day; small toggled groups hold
// each stage (flat staked dirt, the dug pit, footings, foundation walls, the floor deck, framed walls, the finished house).
// The life makes several scene defs that share this one group, so the same lot is seen at every step.
import * as THREE from '../../three.js';
import { mergeByMaterial, blobShadow, rng } from '../../kit/util.js';
import { Builder, paint, gloss, mulc } from '../../kit/out-core.js';
import { signMat, surf } from '../../kit/out-tex.js';
import { sky, backdrop } from '../../kit/out-sky.js';
import { ground, road, sidewalk, curb, driveway, pit, moundInto } from '../../kit/out-ground.js';
import { houseInto, house } from '../../kit/out-house.js';
import { treeInto, treeInstances, shrubInto, flowerBedInto } from '../../kit/out-plants.js';
import * as OP from '../../kit/out-props.js';
import { IN, T2, W4, W6, W10, STUD, WALL_H, board, addBoard, wallFrame, bake, concreteMat, treatedMat, osbMat, plyMat, rebarMat, steelMat, solid, glossy, worldUV, lumberMat } from './kit.js';

const PI = Math.PI;
export const FOOT = { x: 0, z: -6, w: 12, d: 9 };          // house footprint (outer faces of the foundation), front faces +Z
export const FRONT = FOOT.z + FOOT.d / 2;                 // z = -1.5
export const BACK = FOOT.z - FOOT.d / 2;                  // z = -10.5
export const PIT_Y = -1.7;                                 // excavation floor
export const FTG = { w: 0.61, t: 0.254 };                  // footing 24 x 10 in
export const FWALL = { t: 0.2032, top: 0.2 };              // 8 in foundation wall, top 8 in above grade
export const DECK_Y = FWALL.top + T2 + W10 + 0.0191;       // sill + rim/joists + 3/4 in subfloor
const CURB_Z = 14, RW = 8.8;

/** Merge a sub-root into one toggled unit. */
function unit(name, ...objs) { const g = new THREE.Group(); g.name = name; for (const o of objs) g.add(o); const m = mergeByMaterial(g); m.name = name; m.userData.dynamic = true; return m; }
function face(b, mat, w, h, x, y, z, o = {}) { b.quad(mat, w, h, x, y, z, { uv: false, ...o }); }

export function buildLot(seed = 3) {
  const root = new THREE.Group(); root.name = 'lot14';
  const parts = {};
  // ---------------- skies (one per time of day used here)
  const skies = {};
  for (const time of ['morning', 'overcast', 'storm', 'golden']) {
    const s = sky({ time, seed }); s.dome.userData.dynamic = true; s.dome.visible = false; root.add(s.dome);
    const bd = backdrop({ type: 'suburb-treeline', time: time === 'storm' ? 'overcast' : time, seed: seed + 7 });
    const bdm = unit('backdrop-' + time, bd); bdm.visible = false; root.add(bdm);
    skies[time] = { sky: s, back: bdm };
  }
  // ---------------- street, neighbors, trees (always there)
  {
    const b = new Builder('lot-common'), list = [];
    const rd = road({ length: 140, lanes: 2, laneWidth: RW / 2, seed }); rd.position.z = CURB_Z + RW / 2 + 0.1; list.push(rd);
    const cb = curb({ length: 140 }); cb.position.z = CURB_Z; list.push(cb);
    const sw = sidewalk({ length: 140, seed }); sw.position.z = CURB_Z - 1.6; list.push(sw);
    houseInto(b, { style: 'two-story', seed: seed + 21, x: -26, z: -4, garage: true });
    houseInto(b, { style: 'ranch', seed: seed + 22, x: 26, z: -3, garage: true });
    for (const x of [-26, 26]) { const dv = driveway({ width: 5.2, length: 12.5, seed: x > 0 ? 2 : 3 }); dv.position.set(x + (x > 0 ? -5.15 : -10.1), 0, CURB_Z - 0.1); list.push(dv); }
    treeInto(b, -18, 8, { species: 'maple', seed: 4 }); treeInto(b, 19, 9, { species: 'oak', seed: 5 });
    houseInto(b, { style: 'craftsman', seed: seed + 23, x: -12, z: CURB_Z + RW + 14, ry: PI }); houseInto(b, { style: 'bungalow', seed: seed + 24, x: 14, z: CURB_Z + RW + 13, ry: PI });
    list.push(b.build('lot-common'));
    const tr = rng(seed + 9), tl = []; for (let i = 0; i < 24; i++) tl.push({ species: ['oak', 'maple', 'cottonwood', 'pine'][(tr() * 4) | 0], x: -70 + i * 6 + tr() * 3, z: -40 - tr() * 12, scale: 0.9 + tr() * 0.4 });
    const trees = treeInstances(tl, { lod: 1, seed });
    const common = unit('lot-common', ...list); root.add(common); root.add(trees);
  }
  // ---------------- ground variants
  const p = pit({ w: FOOT.w + 1.2, d: FOOT.d + 1.2, depth: -PIT_Y, seed, spoil: true });
  p.group.position.set(0, 0, FOOT.z);
  const hole = { x: 0, z: FOOT.z, w: p.hole.w, d: p.hole.d };
  parts.lawnFull = unit('lawn-full', ground({ size: 160, type: 'lawn', seed: seed + 6, horizon: 420, y: -0.01 }));
  parts.lawnHole = unit('lawn-hole', ground({ size: 160, type: 'lawn', seed: seed + 6, horizon: 420, y: -0.01, holes: [hole] }));
  const lotFlat = ground({ size: [30, 28], type: 'dirt', seed: seed + 5 }); lotFlat.position.set(0, 0.004, -2);
  parts.dirtFlat = unit('dirt-flat', lotFlat);
  const lotHole = ground({ size: [30, 28], type: 'dirt', seed: seed + 5, holes: [{ x: hole.x, z: hole.z + 2, w: hole.w, d: hole.d }] }); lotHole.position.set(0, 0.004, -2);
  parts.pit = unit('pit', p.group, lotHole);
  parts.pitInfo = p;
  // ---------------- jobsite clutter (gone for the finished house)
  {
    const b = new Builder('lot-clutter'), list = [];
    OP.portaPottyInto(b, -13, 8, { ry: PI / 2 });
    OP.lumberStackInto(b, 11, 7, { ry: 0.15, seed: seed + 2 }); OP.lumberStackInto(b, 11.5, 3, { ry: -0.05, bundles: 2, seed: seed + 3 });
    OP.tempPowerInto(b, -11, 12, {});
    b.box(gloss(), 6, 1.6, 2.4, -12, 0.1, -2, { c: [0.24, 0.36, 0.3], ao: [0.75, 1], r: [0, PI / 2, 0] }); b.box(paint(), 2.2, 0.15, 5.8, -12, 0.0, -2, { c: [0.2, 0.2, 0.2] });
    for (let i = 0; i < 6; i++) b.box(surf('deck'), 2.0, 0.1, 0.4, -12 + (i % 3 - 1) * 0.4, 1.6 + i * 0.03, -2 + (i - 3) * 0.8, { c: [0.8, 0.7, 0.55], r: [0, i * 0.4, 0.1] });
    b.shadow(1.6, 3.4, -12, -2, 0.6);
    moundInto(b, 8, -14, 2.2, 0.9, 'gravel', seed + 4, 1.2, 0.3);
    b.push(6, 0, CURB_Z - 3.2, 0); for (const s of [-1, 1]) b.box(paint(), 0.1, 2.3, 0.1, s * 0.9, 0, 0, { c: [0.8, 0.72, 0.58] });
    face(b, signMat('b-lot-sign', { w: 512, h: 256, bg: '#f4f2ea', fg: '#2c3f2e', border: '#2c3f2e', lines: ['FUTURE HOME', 'LOT 14', 'BUILDING PERMIT POSTED'] }), 2.0, 1.0, 0, 1.25, 0.06);
    b.pop();
    list.push(b.build('lot-clutter'));
    const fen = OP.fence({ type: 'construction-orange', points: [[-15, CURB_Z - 2.6], [15, CURB_Z - 2.6]], gates: [{ seg: 0, at: 0.62, width: 4 }], seed });
    for (const g of fen.userData.gates) g.setOpen(1);
    list.push(fen);
    parts.clutter = unit('lot-clutter', ...list);
  }
  // ---------------- the finished house (epilogue)
  {
    const b = new Builder('lot-done'), list = [];
    const info = houseInto(b, { style: 'craftsman', seed: 77, x: 0, z: FOOT.z, garage: true, colors: { wall: 0x93a98c, trim: 0xf2ede2, roof: 0x5a524c, door: 0x8a4430, accent: 0xb9a27a } });
    parts.houseInfo = info;
    flowerBedInto(b, -4.5, FRONT + 1.2, { w: 4, d: 1.1, seed: 5 }); flowerBedInto(b, 4.5, FRONT + 1.2, { w: 3, d: 1.1, seed: 6 });
    shrubInto(b, -6.8, FRONT + 0.8, { seed: 3, size: 1.1 }); shrubInto(b, 6.6, FRONT + 0.9, { seed: 4, size: 1.0 });
    treeInto(b, -9, 5, { species: 'ornamental', seed: 8 });
    OP.mailboxInto && OP.mailboxInto(b, 3.4, CURB_Z - 0.6, {});
    list.push(b.build('lot-done'));
    const dv = driveway({ width: 5, length: 13, seed: 9 }); dv.position.set(info.driveX ?? 4, 0, CURB_Z - 0.1); list.push(dv);
    parts.finished = unit('finished-house', ...list);
  }
  for (const k of ['lawnFull', 'lawnHole', 'dirtFlat', 'pit', 'clutter', 'finished']) { parts[k].visible = false; root.add(parts[k]); }
  return { root, parts, skies, hole };
}

// ============================================================ stage dressings
/** Batter boards and string lines at the front-left corner plus the far corners (staking week). Strings are dynamic. */
export function buildStaking() {
  const g = new THREE.Group(); g.name = 'staking';
  const wood = lumberMat();
  const ly = 0.62;
  const x0 = FOOT.x - FOOT.w / 2, x1 = FOOT.x + FOOT.w / 2, z0 = FRONT, z1 = BACK;
  const corners = [[x0, z0, -1, 1], [x1, z0, 1, 1], [x1, z1, 1, -1], [x0, z1, -1, -1]];
  const st = new THREE.Group();
  for (const [cx, cz, sx, sz] of corners) {
    const bx = cx + sx * 1.4, bz = cz + sz * 1.4;
    for (const [px, pz] of [[bx, bz], [bx - sx * 1.5, bz], [bx, bz - sz * 1.5]]) addBoard(st, ly + 0.2, 'y', 0.045, 0.045, px, (ly + 0.2) / 2 - 0.1, pz, { seed: px * 3 + pz });
    addBoard(st, 1.6, 'x', 0.14, 0.022, bx - sx * 0.75, ly - 0.05, bz + sz * 0.025, { seed: 3 });
    addBoard(st, 1.6, 'z', 0.14, 0.022, bx + sx * 0.025, ly - 0.05, bz - sz * 0.75, { seed: 4 });
  }
  // the three far corners keep their stakes (the front-left one is the task's)
  for (const [cx, cz] of corners.slice(1)) stakeMesh(st, cx, cz);
  g.add(bake(st, 'batter'));
  // string lines: front line (fixed) and the left side line (adjustable in the task), others fixed
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf2d630 });
  const line = (ax, az, bx, bz) => {
    const L = Math.hypot(bx - ax, bz - az), m = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 4), lineMat);
    m.scale.y = L; m.position.set((ax + bx) / 2, ly + 0.07, (az + bz) / 2); m.rotation.set(PI / 2, 0, -Math.atan2(bx - ax, bz - az)); m.rotation.order = 'YXZ'; m.rotation.set(PI / 2, Math.atan2(bx - ax, bz - az), 0);
    m.userData.dynamic = true; g.add(m); return m;
  };
  const e = 1.5;
  line(x0 - e, z0, x1 + e, z0);                 // front
  line(x0 - e, z1, x1 + e, z1);                 // back
  line(x1, z0 + e, x1, z1 - e);                 // right
  // left side line pivots at the front-left corner (task: square it). Built as a pivot group.
  const pivot = new THREE.Group(); pivot.position.set(x0, ly + 0.07, z0); pivot.userData.dynamic = true;
  const len = FOOT.d + 2 * e, lm = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, len, 4), lineMat);
  lm.rotation.x = PI / 2; lm.position.z = -len / 2 + e; pivot.add(lm); g.add(pivot);
  return { group: g, leftLine: pivot, lineY: ly + 0.07, lineMat };
}
export function stakeMesh(parent, x, z, h = 0.45) {
  addBoard(parent, h, 'y', 0.038, 0.038, x, h / 2 - 0.06, z, { seed: x * 7 + z });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.05), new THREE.MeshLambertMaterial({ color: 0xf04a86, side: THREE.DoubleSide }));
  f.position.set(x + 0.08, h - 0.1, z); f.rotation.y = 0.4; parent.add(f);
}

/** Footings (concrete strips on the pit floor) for the whole perimeter, as one unit. */
export function buildFootings() {
  const g = new THREE.Group(), cm = concreteMat();
  const y = PIT_Y + FTG.t / 2, hw = FOOT.w / 2 - FWALL.t / 2, hd = FOOT.d / 2 - FWALL.t / 2;
  for (const [cx, cz, w, d] of [[0, FRONT - FWALL.t / 2, FOOT.w + FTG.w - FWALL.t, FTG.w], [0, BACK + FWALL.t / 2, FOOT.w + FTG.w - FWALL.t, FTG.w],
    [-hw, FOOT.z, FTG.w, FOOT.d - FWALL.t], [hw, FOOT.z, FTG.w, FOOT.d - FWALL.t]]) {
    const m = new THREE.Mesh(worldUV(new THREE.BoxGeometry(w, FTG.t, d), 'concrete-raw'), cm); m.position.set(cx, y, cz); g.add(m);
  }
  return g;
}
/** Foundation walls with anchor bolts (1/2 in, max 6 ft apart, within 12 in of the ends). */
export function buildFoundationWalls() {
  const g = new THREE.Group(), cm = concreteMat(), t = FWALL.t, top = FWALL.top, y0 = PIT_Y + FTG.t, h = top - y0;
  const xo = FOOT.w / 2, zf = FRONT, zb = BACK;
  for (const [cx, cz, w, d] of [[0, zf - t / 2, FOOT.w, t], [0, zb + t / 2, FOOT.w, t], [-xo + t / 2, FOOT.z, t, FOOT.d - 2 * t], [xo - t / 2, FOOT.z, t, FOOT.d - 2 * t]]) {
    const m = new THREE.Mesh(worldUV(new THREE.BoxGeometry(w, h, d), 'concrete-raw'), cm); m.position.set(cx, y0 + h / 2, cz); g.add(m);
    // form-tie dimples: small dark squares on the outside faces
  }
  // bolts
  const bolt = steelMat(), bg = new THREE.CylinderGeometry(0.0064, 0.0064, 0.07, 6);
  const runs = [[-xo + 0.25, zf - t / 2, xo - 0.25, zf - t / 2], [-xo + 0.25, zb + t / 2, xo - 0.25, zb + t / 2], [-xo + t / 2, zf - 0.3, -xo + t / 2, zb + 0.3], [xo - t / 2, zf - 0.3, xo - t / 2, zb + 0.3]];
  for (const [ax, az, bx, bz] of runs) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 1.6);
    for (let i = 0; i <= n; i++) { const u = i / n, m = new THREE.Mesh(bg, bolt); m.position.set(ax + (bx - ax) * u, top + 0.035, az + (bz - az) * u); g.add(m); }
  }
  return g;
}
/** Treated sill plates, rim and floor joists, and the subfloor sheets. Deck top at DECK_Y. */
export function buildDeck({ sheets = true } = {}) {
  const g = new THREE.Group(), tm = treatedMat(), xo = FOOT.w / 2, top = FWALL.top;
  // sill (2x6 treated) on the foundation walls
  const sy = top + T2 / 2;
  addBoard(g, FOOT.w, 'x', T2, W6, 0, sy, FRONT - W6 / 2, { mat: tm, seed: 1 });
  addBoard(g, FOOT.w, 'x', T2, W6, 0, sy, BACK + W6 / 2, { mat: tm, seed: 2 });
  addBoard(g, FOOT.d - 2 * W6, 'z', W6, T2, -xo + W6 / 2, sy, FOOT.z, { mat: tm, seed: 3 });
  addBoard(g, FOOT.d - 2 * W6, 'z', W6, T2, xo - W6 / 2, sy, FOOT.z, { mat: tm, seed: 4 });
  // nuts and washers on the bolts are hidden under the rim; rim joists 2x10 on the outer edge
  const jy = top + T2 + W10 / 2;
  addBoard(g, FOOT.w, 'x', W10, T2, 0, jy, FRONT - T2 / 2, { seed: 5 });
  addBoard(g, FOOT.w, 'x', W10, T2, 0, jy, BACK + T2 / 2, { seed: 6 });
  addBoard(g, FOOT.d - 2 * T2, 'z', T2, W10, -xo + T2 / 2, jy, FOOT.z, { seed: 7 });
  addBoard(g, FOOT.d - 2 * T2, 'z', T2, W10, xo - T2 / 2, jy, FOOT.z, { seed: 8 });
  // joists 16 in o.c. spanning front to back onto a center beam
  for (let x = -xo + 16 * IN; x < xo - 0.1; x += 16 * IN) addBoard(g, FOOT.d - 2 * T2, 'z', T2, W10, x, jy, FOOT.z, { seed: Math.round(x * 50) });
  // subfloor: 4x8 sheets, long side across the joists, staggered
  if (sheets) {
    const om = osbMat(), th = 0.0191, sy2 = top + T2 + W10 + th / 2;
    const geo = new THREE.BoxGeometry(2.438 - 0.004, th, 1.219 - 0.004);
    worldUV(geo, 'osb');
    for (let row = 0; row * 1.219 < FOOT.d - 0.01; row++) {
      const z = FRONT - row * 1.219 - 0.6095, off = row % 2 ? 1.219 : 0;
      for (let x = -xo - off; x < xo - 0.01; x += 2.438) {
        const a = Math.max(-xo, x), b = Math.min(xo, x + 2.438), d = Math.min(1.219, z + 0.6095 - BACK) - 0.004;
        if (b - a < 0.05) continue;
        const m = new THREE.Mesh(geo, om); m.scale.set((b - a) / 2.434, 1, Math.max(0.05, d) / 1.215); m.position.set((a + b) / 2, sy2, z + (1.219 - d - 0.004) / 2); g.add(m);
      }
    }
  }
  return g;
}

/** Framed walls standing on the deck. which: list of 'front' | 'left' | 'right' | 'firstPanel'. Returns a Group (not merged). */
export function buildStandingWalls(which, { issues = true } = {}) {
  const g = new THREE.Group(), xo = FOOT.w / 2, y = DECK_Y, inset = W4 / 2;
  const put = (wf, x, z, ry) => { wf.group.position.set(x, y, z); wf.group.rotation.y = ry; g.add(wf.group); return wf; };
  const lenF = FOOT.w / IN, lenS = (FOOT.d - 2 * W4) / IN;
  const res = {};
  if (which.includes('front')) {
    // front wall: the left 8 ft panel (Day 1) plus the rest with a door and two windows
    res.front = put(wallFrame({ len: lenF, seed: 11, openings: [{ x0: 132, x1: 168, head: 82 }, { x0: 40, x1: 76, head: 82, sill: 36 }, { x0: 300, x1: 372, head: 82, sill: 36 }],
      doubleTop: issues ? [[0, 210], [258, lenF]] : true, studs: frontStuds(lenF, issues) }), -xo, FRONT - inset, 0);
  }
  if (which.includes('left')) res.left = put(wallFrame({ len: lenS, seed: 21, openings: [{ x0: 130, x1: 166, head: 82, sill: 36 }], notch: issues ? { at: 208, depth: 0.55 } : null }), -xo + inset, FRONT - W4, PI / 2);
  if (which.includes('right')) res.right = put(wallFrame({ len: lenS, seed: 31, openings: [{ x0: 170, x1: 206, head: 82, sill: 36 }] }), xo - inset, BACK + W4, -PI / 2);
  return { group: g, walls: res };
}
function frontStuds(len, issues) {
  const xs = [0.75]; for (let s = 16; s < len - 1.5; s += 16) xs.push(s); xs.push(len - 0.75);
  if (issues) { const i = xs.indexOf(240); if (i > 0) xs[i] = 244.5; }        // one stud drifted off layout (20.5 in from its neighbor)
  return xs;
}

/**
 * A wall built flat on the deck, outside face up, ready to tilt up. The pivot sits on the deck at the inner edge of where the
 * bottom plate will stand (deck edge minus 3-1/2 in); local +X runs along the wall, local -Z points into the building.
 * Returns { pivot, holder, frame, setRaise(u 0 flat .. 1 standing) }.
 */
export function flatWall({ len, x, z, ry, seed = 5, studs, doubleTop, mergeIt = true }) {
  const wf = wallFrame({ len, seed, studs, doubleTop });
  const pivot = new THREE.Group(); pivot.position.set(x, DECK_Y, z); pivot.rotation.y = ry; pivot.userData.dynamic = true;
  const holder = new THREE.Group(); holder.rotation.x = -PI / 2; pivot.add(holder);
  wf.group.position.set(0, 0, W4 / 2);
  if (mergeIt) { const m = bake(wf.group, 'flat-wall'); m.position.copy(wf.group.position); holder.add(m); } else holder.add(wf.group);
  return { pivot, holder, frame: wf, setRaise(u) { holder.rotation.x = -PI / 2 * (1 - u); } };
}
export { DECK_Y as deckY };

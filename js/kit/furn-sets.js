// Composite room sets. Each returns { group, stations }.
// group origin: floor center of the set's footprint; the open side (where the user arrives) faces +Z.
// Wall items assume walls along the footprint's back edge (z = -d/2) unless noted; pass walls: false to leave them out.
// stations: { name: { pos: [x, 0, z] (floor point to stand or sit), yaw, look: [x, y, z], sit?: seatHeight } }
//   yaw is radians about +Y; yaw 0 faces -Z (three.js default), yaw = PI faces +Z.
import { THREE } from './furn-core.js';
import * as L from './furn-living.js';
import * as H from './furn-home.js';
import * as W from './furn-work.js';
import * as P from './furn-play.js';
import { rng } from './util.js';

function builder(name) {
  const group = new THREE.Group(); group.name = name; const stations = {}, items = {};
  const put = (key, obj, x, z, ry = 0, y = 0) => { obj.position.set(x, y, z); obj.rotation.y = ry; group.add(obj); if (key) items[key] = obj; return obj; };
  const st = (key, pos, look, sit) => { const dx = look[0] - pos[0], dz = look[2] - pos[2]; stations[key] = { pos: [pos[0], 0, pos[2]], yaw: Math.atan2(-dx, -dz), look: look.slice() }; if (sit) stations[key].sit = sit; };
  const done = size => { group.userData.size = size; group.userData.items = items; group.userData.stations = stations; return { group, stations }; };
  return { group, put, st, done, items };
}
const sz = g => g.userData.size;

/** living room: sofa facing a TV stand across a rug, armchair, coffee table, lamps, bookshelf, plant, art */
export function livingSet(o = {}) {
  const w = o.w || 4.6, d = o.d || 4.2, seed = o.seed ?? 1, R = rng(seed), b = builder('livingSet'), walls = o.walls !== false;
  const fab = o.color || R.pick(['gray', 'beige', 'navy', 'sage', 'charcoal']);
  b.put('rug', L.areaRug({ w: 2.6, d: 1.9, pattern: o.rug || 'persian', seed }), 0, 0.1);
  const sofa = b.put('sofa', L.sofa({ seats: 3, color: fab, seed }), 0, -d / 2 + 0.55, 0);
  b.put('coffeeTable', L.coffeeTable({ seed }), 0, 0.05);
  const tv = b.put('tvStand', L.tvStand({ on: !!o.tvOn, screen: o.screen }), 0, d / 2 - 0.3, Math.PI);
  b.put('armchair', L.armchair({ color: o.chairColor || 'rust', seed: seed + 1 }), -1.65, 0.25, Math.PI / 2 - 0.35);
  b.put('sideTable', L.sideTable({ round: true, seed }), 1.55, -d / 2 + 0.45);
  const lamp = L.tableLamp({ lit: !!o.lampsOn, seed }); b.put('tableLamp', lamp, 1.55, -d / 2 + 0.45, 0, sz(b.items.sideTable)[1]);
  b.put('floorLamp', L.floorLamp({ lit: !!o.lampsOn }), -1.65, -d / 2 + 0.4);
  b.put('bookshelf', L.bookshelf({ seed }), w / 2 - 0.2, -0.4, -Math.PI / 2);
  b.put('plant', L.plant({ kind: 'fiddle', seed }), w / 2 - 0.35, d / 2 - 0.45);
  if (walls) { b.put('art', L.wallArt({ kind: 'land1', w: 1.0 }), 0, -d / 2, 0, 1.55); b.put('clock', L.wallClock(), -w / 2 + 0.4, -d / 2, 0, 1.9); }
  b.st('sofa', [0, 0, -d / 2 + 0.62], [0, 1.0, d / 2], 0.45);
  b.st('armchair', [-1.6, 0, 0.25], [0, 1.0, 0.1], 0.45);
  b.st('tv', [0, 0, 0.9], [0, 0.85, d / 2 - 0.3]);
  b.st('bookshelf', [w / 2 - 1.1, 0, -0.4], [w / 2, 1.0, -0.4]);
  b.st('lamp', [1.0, 0, -d / 2 + 0.9], [1.55, 0.7, -d / 2 + 0.45]);
  return b.done([w, 2.2, d]);
}
/** bedroom: bed (headboard to the back wall), nightstands with lamps, dresser, wardrobe, rug, curtains */
export function bedroomSet(o = {}) {
  const w = o.w || 4.2, d = o.d || 4.2, seed = o.seed ?? 2, R = rng(seed), b = builder('bedroomSet'), walls = o.walls !== false;
  const bed = H.bed({ size: o.size || 'queen', sleptIn: !!o.sleptIn, bedding: o.bedding || R.pick(['white', 'sage', 'blue', 'cream']), wood: o.wood || 'walnut', seed });
  const bs = sz(bed); b.put('bed', bed, 0, -d / 2 + bs[2] / 2 + 0.02);
  b.put('rug', L.areaRug({ w: 2.4, d: 1.7, pattern: 'modern', seed }), 0, -d / 2 + bs[2] * 0.75);
  for (const sx of [-1, 1]) { const n = b.put(sx < 0 ? 'nightstandL' : 'nightstandR', H.nightstand({ wood: o.wood || 'walnut', seed }), sx * (bs[0] / 2 + 0.3), -d / 2 + 0.25); b.put(sx < 0 ? 'lampL' : 'lampR', L.tableLamp({ lit: !!o.lampsOn, seed }), sx * (bs[0] / 2 + 0.3), -d / 2 + 0.25, 0, sz(n)[1]); }
  b.put('dresser', H.dresser({ wood: o.wood || 'walnut', interactive: !!o.interactive, seed }), 0.4, d / 2 - 0.27, Math.PI);
  b.put('wardrobe', H.wardrobe({ wood: o.wood || 'walnut', interactive: !!o.interactive, seed }), -w / 2 + 0.32, d / 2 - 0.9, Math.PI / 2);
  if (walls) { b.put('curtains', L.curtains({ w: 1.6, h: 2.2 }), w / 2, -0.2, -Math.PI / 2); b.put('art', L.wallArt({ kind: 'abs1', w: 0.9 }), 0, -d / 2, 0, 1.6); }
  b.st('bedside', [bs[0] / 2 + 0.45, 0, -d / 2 + bs[2] * 0.55], [0, 0.5, -d / 2 + bs[2] * 0.55]);
  b.st('inBed', [0, 0, -d / 2 + bs[2] * 0.55], [0, 1.0, d / 2], 0.62);
  b.st('dresser', [0.4, 0, d / 2 - 0.95], [0.4, 0.8, d / 2]);
  b.st('wardrobe', [-w / 2 + 1.1, 0, d / 2 - 0.9], [-w / 2, 1.0, d / 2 - 0.9]);
  b.st('nightstand', [bs[0] / 2 + 0.3, 0, -d / 2 + 0.85], [bs[0] / 2 + 0.3, 0.6, -d / 2 + 0.25]);
  return b.done([w, 2.3, d]);
}
/** dining: table for 4 or 6 with chairs, rug, console, pendant-free (the room provides lights) */
export function diningSet(o = {}) {
  const seats = o.seats || 6, w = o.w || 3.6, d = o.d || 3.2, seed = o.seed ?? 3, b = builder('diningSet'), walls = o.walls !== false;
  const t = H.diningTable({ seats, wood: o.wood || 'oak', seed }), ts = sz(t);
  b.put('rug', L.areaRug({ w: ts[0] + 1.4, d: ts[2] + 1.4, pattern: 'solid', tint: 0x8a7a66, seed }), 0, 0);
  b.put('table', t, 0, 0);
  const per = seats / 2, chairs = [];
  for (let i = 0; i < per; i++) for (const sz2 of [-1, 1]) {
    const x = (i - (per - 1) / 2) * (ts[0] / per), z = sz2 * (ts[2] / 2 + 0.12), c = H.diningChair({ wood: o.wood || 'oak', seed: seed + i });
    b.put('chair' + chairs.length, c, x, z, sz2 > 0 ? Math.PI : 0); chairs.push([x, z]);
  }
  b.put('console', L.consoleTable({ seed }), 0, -d / 2 + 0.22);
  if (walls) b.put('art', L.galleryWall({ seed }), 0, -d / 2, 0, 1.6);
  chairs.forEach(([x, z], i) => b.st('seat' + i, [x, 0, z + Math.sign(z) * 0.05], [x, 0.75, 0], 0.46));
  b.st('table', [ts[0] / 2 + 0.6, 0, 0], [0, 0.75, 0]);
  return b.done([w, 2.2, d]);
}
/** kitchen: a counter run along the back wall plus an island with stools */
export function kitchenSet(o = {}) {
  const len = o.length || 3.6, d = o.d || 3.8, seed = o.seed ?? 4, b = builder('kitchenSet');
  const run = H.kitchenRun({ length: len, cabinet: o.cabinet, counter: o.counter, interactive: !!o.interactive, microwave: true, seed }), rs = sz(run);
  b.put('run', run, 0, -d / 2 + rs[2] / 2);
  const isl = o.island !== false ? b.put('island', H.island({ seed }), 0, 0.35) : null;
  if (isl) for (let i = 0; i < 2; i++) b.put('stool' + i, H.barStool({ seed: seed + i }), (i - 0.5) * 0.7, 0.35 + sz(isl)[2] / 2 + 0.28, Math.PI);
  const a = run.userData.anchors, zr = -d / 2 + rs[2] / 2, fix = p => [p[0], p[1], p[2] + zr];
  if (a.sink) b.st('sink', [a.sink[0], 0, zr + 0.75], fix(a.sink));
  if (a.stove) b.st('stove', [a.stove[0], 0, zr + 0.75], fix(a.stove));
  if (a.fridge) b.st('fridge', [a.fridge[0], 0, zr + 1.0], [a.fridge[0], 1.2, zr]);
  if (a.counter && a.counter.length) b.st('counter', [a.counter[0][0], 0, zr + 0.75], fix(a.counter[0]));
  if (isl) { b.st('island', [0, 0, 0.35 + sz(isl)[2] / 2 + 0.45], [0, 0.92, 0.35]); b.st('stool', [-0.35, 0, 0.35 + sz(isl)[2] / 2 + 0.28], [-0.35, 0.92, 0.35], 0.75); }
  return b.done([Math.max(len, 2.5), 2.4, d]);
}
/** bathroom: vanity with mirror, toilet, tub with shower curtain, towel bar */
export function bathroomSet(o = {}) {
  const w = o.w || 2.6, d = o.d || 2.4, seed = o.seed ?? 5, b = builder('bathroomSet'), walls = o.walls !== false;
  const tub = H.bathtub({ shower: true, curtain: true, seed }), ts = sz(tub);
  b.put('tub', tub, 0, -d / 2 + ts[2] / 2);
  const v = H.vanity({ mirror: walls, seed }), vs = sz(v); b.put('vanity', v, -w / 2 + vs[2] / 2, 0.45, Math.PI / 2);
  const t = H.toilet({ seed }), tz = sz(t); b.put('toilet', t, w / 2 - tz[2] / 2, 0.4, -Math.PI / 2);
  if (walls) b.put('towelBar', H.towelBar(), -w / 2 + 0.01, d / 2 - 0.55, Math.PI / 2, 1.1);
  b.st('sink', [-w / 2 + vs[2] + 0.4, 0, 0.45], [-w / 2, 0.9, 0.45]);
  b.st('tub', [0, 0, -d / 2 + ts[2] + 0.45], [0, 0.5, -d / 2 + ts[2] / 2]);
  b.st('toilet', [w / 2 - tz[2] - 0.45, 0, 0.4], [w / 2, 0.45, 0.4]);
  return b.done([w, 2.3, d]);
}
/** firehouse dayroom: two couches facing a TV, pool table, kitchen table with six chairs, cue rack */
export function dayroomSet(o = {}) {
  const w = o.w || 9, d = o.d || 7, seed = o.seed ?? 6, b = builder('dayroomSet'), walls = o.walls !== false;
  // lounge corner (left)
  const lx = -w / 2 + 2.0;
  b.put('rug', L.areaRug({ w: 3.0, d: 2.4, pattern: 'modern', seed }), lx, -d / 2 + 2.0);
  b.put('couchA', L.sofa({ seats: 3, material: 'leather', color: 'brown', seed }), lx, -d / 2 + 0.5);
  b.put('couchB', L.sofa({ seats: 3, color: 'charcoal', seed: seed + 1 }), lx - 1.75, -d / 2 + 2.2, Math.PI / 2);
  b.put('coffeeTable', L.coffeeTable({ seed }), lx, -d / 2 + 1.75);
  b.put('tvStand', L.tvStand({ tvSize: 65, on: !!o.tvOn, screen: o.screen }), lx, -d / 2 + 3.6, Math.PI);
  // pool table (center)
  const pt = b.put('poolTable', P.poolTable({ seed, balls: o.balls ?? 'racked' }), 1.1, -d / 2 + 2.0);
  if (walls) b.put('cueRack', P.cueRack(), 1.1, -d / 2, 0, 0.15);
  // kitchen table (right/front)
  const kt = H.diningTable({ seats: 6, wood: 'oak', seed }), ks = sz(kt), kx = w / 2 - 1.7, kz = d / 2 - 1.6;
  b.put('kitchenTable', kt, kx, kz);
  let ci = 0;
  for (let i = 0; i < 3; i++) for (const s2 of [-1, 1]) b.put('chair' + ci++, H.diningChair({ wood: 'oak', seed: seed + i }), kx + (i - 1) * ks[0] / 3, kz + s2 * (ks[2] / 2 + 0.12), s2 > 0 ? Math.PI : 0);
  b.put('plant', L.plant({ kind: 'snake', seed }), w / 2 - 0.4, -d / 2 + 0.4);
  const T = pt.userData.table;
  b.st('couch', [lx, 0, -d / 2 + 0.58], [lx, 1.0, -d / 2 + 3.6], 0.45);
  b.st('tv', [lx, 0, -d / 2 + 2.6], [lx, 0.9, -d / 2 + 3.6]);
  b.st('poolHead', [1.1 - T.halfL - 0.75, 0, -d / 2 + 2.0], [1.1 + T.halfL / 2, 0.76, -d / 2 + 2.0]);
  b.st('poolFoot', [1.1 + T.halfL + 0.75, 0, -d / 2 + 2.0], [1.1 - T.halfL / 2, 0.76, -d / 2 + 2.0]);
  b.st('poolSide', [1.1, 0, -d / 2 + 2.0 + T.halfW + 0.8], [1.1, 0.76, -d / 2 + 2.0]);
  b.st('kitchenTable', [kx, 0, kz + ks[2] / 2 + 0.17], [kx, 0.75, kz], 0.46);
  return b.done([w, 2.6, d]);
}
/** locker room: a row of lockers (or firehouse gear lockers) with a bench */
export function lockerRoomSet(o = {}) {
  const n = o.n || 6, seed = o.seed ?? 7, b = builder('lockerRoomSet'), gear = !!o.gear;
  const row = gear ? W.gearLockers({ n, seed }) : W.lockers({ n, interactive: !!o.interactive, color: o.color, seed }), rs = sz(row);
  const d = o.d || 2.6, w = Math.max(rs[0] + 0.6, 2.5);
  b.put('lockers', row, 0, -d / 2 + rs[2] / 2);
  if (o.second) { const r2 = W.lockers({ n, seed: seed + 1, color: o.color }); b.put('lockers2', r2, 0, d / 2 - sz(r2)[2] / 2, Math.PI); }
  b.put('bench', W.lockerBench({ w: Math.min(rs[0] - 0.2, 2.4) }), 0, -d / 2 + rs[2] + 0.55);
  const lw = rs[0] / n, z0 = -d / 2 + rs[2];
  for (let i = 0; i < n; i++) { const x = -rs[0] / 2 + lw * (i + 0.5); b.st('locker' + i, [x, 0, z0 + 0.7], [x, 1.2, z0 - rs[2] / 2]); }
  b.st('bench', [0, 0, -d / 2 + rs[2] + 0.55], [0, 1.2, -d / 2], 0.44);
  return b.done([w, 2.2, d]);
}
/** office: desk with monitor and chair, filing cabinet, bookshelf, whiteboard, plant, bin */
export function officeSet(o = {}) {
  const w = o.w || 3.6, d = o.d || 3.4, seed = o.seed ?? 8, b = builder('officeSet'), walls = o.walls !== false;
  const desk = W.officeDesk({ screen: o.screen, seed }), ds = sz(desk);
  b.put('desk', desk, 0, -d / 2 + ds[2] / 2 + 0.25);
  b.put('chair', W.officeChair({ interactive: !!o.interactive, seed }), -0.05, -d / 2 + ds[2] + 0.55, Math.PI);
  b.put('filing', W.filingCabinet({ seed }), w / 2 - 0.25, -d / 2 + 0.35);
  b.put('bookshelf', L.bookshelf({ seed }), -w / 2 + 0.2, 0.1, Math.PI / 2);
  b.put('plant', L.plant({ kind: 'snake', seed }), -w / 2 + 0.35, -d / 2 + 0.35);
  b.put('bin', W.bin({ kind: 'office' }), ds[0] / 2 + 0.2, -d / 2 + 0.45);
  if (walls) b.put('whiteboard', W.whiteboard({ texture: o.whiteboardTexture }), w / 2, 0.3, -Math.PI / 2, 1.45);
  b.st('desk', [-0.05, 0, -d / 2 + ds[2] + 0.55], desk.userData.anchors.screen.map((v, i) => v + [0, 0, -d / 2 + ds[2] / 2 + 0.25][i]), 0.5);
  b.st('filing', [w / 2 - 0.25, 0, -d / 2 + 1.25], [w / 2 - 0.25, 0.8, -d / 2 + 0.35]);
  b.st('whiteboard', [w / 2 - 1.4, 0, 0.3], [w / 2, 1.45, 0.3]);
  b.st('bookshelf', [-w / 2 + 1.1, 0, 0.1], [-w / 2, 1.0, 0.1]);
  return b.done([w, 2.4, d]);
}
/** waiting room: reception desk, rows of waiting chairs, low table, plant, water cooler, art */
export function waitingRoomSet(o = {}) {
  const w = o.w || 5, d = o.d || 4.4, seed = o.seed ?? 9, b = builder('waitingRoomSet'), walls = o.walls !== false;
  const rd = W.receptionDesk({ seed }), rs = sz(rd);
  b.put('reception', rd, -w / 2 + rs[0] / 2 + 0.3, -d / 2 + rs[2] / 2 + 0.9);
  const ch = o.chairColor || 'teal';
  b.put('chairsA', W.waitingChairs({ n: 3, color: ch, seed }), 1.0, -d / 2 + 0.35);
  b.put('chairsB', W.waitingChairs({ n: 3, color: ch, seed: seed + 1 }), w / 2 - 0.35, 0.4, -Math.PI / 2);
  b.put('table', L.coffeeTable({ style: 'shelf', seed }), 1.3, 0.3);
  b.put('plant', L.plant({ kind: 'palm', seed }), w / 2 - 0.4, -d / 2 + 0.4);
  b.put('cooler', W.waterCooler(), -w / 2 + 0.3, d / 2 - 0.6, Math.PI / 2);
  b.put('bin', W.bin({ kind: 'office' }), -w / 2 + 0.35, d / 2 - 1.1);
  if (walls) { b.put('art', L.wallArt({ kind: 'land2', w: 1.0 }), 1.0, -d / 2, 0, 1.6); b.put('clock', L.wallClock(), -w / 2 + rs[0] / 2 + 0.3, -d / 2, 0, 2.0); }
  const rx = -w / 2 + rs[0] / 2 + 0.3, rz = -d / 2 + rs[2] / 2 + 0.9;
  b.st('reception', [rx, 0, rz + rs[2] / 2 + 0.45], [rx, 1.1, rz]);
  b.st('receptionist', [rx + rs[0] * 0.18, 0, rz - rs[2] / 2 - 0.35], [rx, 1.1, rz + 1], 0.5);
  [0, 1, 2].forEach(i => b.st('seat' + i, [1.0 + (i - 1) * 0.56, 0, -d / 2 + 0.4], [1.0 + (i - 1) * 0.56, 1.0, 1], 0.48));
  b.st('cooler', [-w / 2 + 1.0, 0, d / 2 - 0.6], [-w / 2 + 0.3, 1.0, d / 2 - 0.6]);
  return b.done([w, 2.4, d]);
}

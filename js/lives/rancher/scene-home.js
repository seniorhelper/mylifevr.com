// The Lawson house (kitchen + living room, built dark outside: 4:50 AM and after supper look the same through the
// windows), the front porch at dusk, and the Cattleman's Cafe in town at dusk.
import * as THREE from '../../three.js';
import { mergeByMaterial, canvasTexture } from '../../kit/util.js';
import { floorplan, buildRoom } from '../../kit/room.js';
import * as F from '../../kit/furniture.js';
import * as P from '../../kit/props.js';
import * as OUT from '../../kit/outdoor.js';
import { PI, V, st, lam, pho, basic, box, cyl, dyn, grp, boardMat, sidingMat, shadow, compact } from './common.js';
import { ledger, receipts, tallyBook, calculator, thermos } from './props.js';

const fixed = o => { o.userData.dynamic = false; return o; };

/** Kitchen radio: wood case, cloth grille, tuning dial. */
function radio() {
  const g = grp('radio');
  g.add(box(0.3, 0.17, 0.13, boardMat(0x8a5a36), 0, 0.085, 0));
  g.add(box(0.15, 0.11, 0.005, lam(0x3a3128), -0.05, 0.09, 0.066));
  g.add(cyl(0.025, 0.025, 0.012, lam(0xe0d6c0), 0.09, 0.09, 0.068, 14).rotateX(PI / 2));
  g.add(cyl(0.015, 0.015, 0.012, lam(0x2a2620), 0.09, 0.04, 0.068, 10).rotateX(PI / 2));
  return g;
}
/** A breakfast plate (eggs and toast) as one small group. */
function breakfastPlate(seed = 1) {
  const g = grp('plate');
  const pl = P.plate({ color: 0xf2efe6 }); g.add(pl);
  g.add(cyl(0.045, 0.045, 0.012, lam(0xf8f6ee), -0.03, 0.02, 0.02, 12), cyl(0.018, 0.018, 0.014, lam(0xf2b12e), -0.03, 0.026, 0.02, 10));
  g.add(box(0.08, 0.012, 0.07, lam(0xc58a4a), 0.05, 0.02, -0.03 + seed * 0.002));
  return g;
}

// ======================================================================= house (night)
export function buildHouse() {
  const root = new THREE.Group(); root.name = 'house';
  const KX = 5.4 / 2 + 0.12 + 4.2 / 2, KZ = -0.5;
  const home = floorplan({
    time: 'night', seed: 31,
    rooms: [
      { id: 'living', preset: 'living-room', at: [0, 0], walls: 'paint:#e4dac6', floor: 'walnut' },
      { id: 'kitchen', preset: 'kitchen', at: [KX, KZ], walls: 'paint:#efe3c8', wainscot: { surface: 'beadboard', h: 0.95, capColor: 'wood' },
        openings: [{ wall: 'n', type: 'window', x: 0.2, w: 1.1, h: 1.0, sill: 1.07, style: 'slider' }, { wall: 'e', type: 'door', x: 0.9, door: { style: 'exterior', swing: 'in-left' }, exterior: true, view: 'night', viewKind: 'rural' }] },
    ],
    links: [{ a: 'living', b: 'kitchen', type: 'opening', w: 1.5 }],
  });
  root.add(home.group);
  const S = new THREE.Group();
  const liv = F.livingSet({ w: 5.0, d: 4.2, seed: 7, walls: false, tvOn: false, lampsOn: true, color: 'tan', rug: true });
  liv.group.position.set(0, 0, 0.1); S.add(liv.group);
  { const bs = liv.group.userData.items.bookshelf; if (bs) bs.position.z = 1.35; }
  const kr = F.kitchenRun({ length: 3.4, fridge: 'right', dishwasher: false, cabinet: 0xa98f6a, counter: 'butcher', microwave: false, seed: 9 });
  kr.position.set(KX - 0.2, 0, KZ - 1.8 + 0.33); S.add(kr);
  const T = { x: KX + 0.2, z: KZ + 0.45, y: 0.76 };
  const tbl = F.diningTable({ seats: 4, wood: 'walnut' }); tbl.position.set(T.x, 0, T.z); S.add(tbl);
  const chairs = [];
  for (const [dx, dz, ry] of [[0, -0.62, 0], [0, 0.62, PI], [0.85, 0, -PI / 2], [-0.85, 0, PI / 2]]) { const c = F.diningChair({ wood: 'walnut' }); c.position.set(T.x + dx, 0, T.z + dz); c.rotation.y = ry; S.add(c); chairs.push(c); }
  // counter things: coffee maker, radio, thermos, hat on a peg by the door, boots
  const ctrY = 0.92, ctrZ = KZ - 1.8 + 0.33;
  const cm = P.coffeeMaker(); cm.position.set(KX - 1.45, ctrY, ctrZ); S.add(cm);
  const rd = radio(); rd.position.set(KX - 0.95, ctrY, ctrZ - 0.05); S.add(rd);
  const th = thermos(); th.position.set(KX - 0.62, ctrY, ctrZ + 0.05); S.add(fixed(th));
  const hat = P.cowboyHat({ color: 0x6b5236 }); hat.position.set(KX + 2.0, 1.62, KZ + 0.35); hat.rotation.set(0, -PI / 2, PI / 2 - 0.2); S.add(hat);
  S.add(box(0.03, 0.03, 0.1, boardMat(0x6b5236), KX + 2.06, 1.62, KZ + 0.35));
  const boots = P.boots({ color: 'brown' }); boots.position.set(KX + 1.75, 0, KZ + 1.35); boots.rotation.y = -PI / 2; S.add(boots);
  const art = F.wallArt({ kind: 'photo1', w: 0.5, seed: 4 }); art.position.set(KX + 0.2, 1.5, KZ + 1.79); art.rotation.y = PI; S.add(art);
  const clk = F.wallClock ? F.wallClock({}) : null; if (clk) { clk.position.set(KX - 1.2, 2.0, KZ + 1.79); clk.rotation.y = PI; S.add(clk); }
  // living room: dog bed, guitar on its stand
  const bed = P.dogBed(); bed.position.set(1.7, 0, 1.4); bed.rotation.y = -0.4; S.add(bed);
  const gt = F.guitar({ onStand: true }); gt.position.set(-2.3, 0, 1.7); gt.rotation.y = PI * 0.8; S.add(gt);
  root.add(mergeByMaterial(S));
  // breakfast (dynamic, shown at breakfast) and the bookkeeping things (dynamic, shown in the evening)
  let breakfast = dyn('breakfast');
  for (const [dx, dz] of [[0, -0.3], [0.3, 0.05], [0, 0.3]]) { const p = breakfastPlate(dx * 10); p.position.set(dx, 0, dz); breakfast.add(p); }
  for (const [dx, dz, c] of [[0.18, -0.22, 0x8a3a2a], [0.42, 0.22, 0x3b5b7a], [-0.2, 0.25, 0xd8cdb4]]) { const m = P.mug({ color: c }); m.position.set(dx, 0, dz); breakfast.add(m); }
  breakfast = compact(breakfast); breakfast.position.set(T.x, T.y, T.z); root.add(breakfast);
  const books = dyn('books');
  const L = ledger(); L.position.set(0.05, 0, -0.06); L.rotation.y = 0.05;
  const Rc = receipts(); Rc.position.set(-0.36, 0, -0.08); Rc.rotation.y = 0.3;
  const Tb = tallyBook(); Tb.position.set(0.4, 0, -0.1); Tb.rotation.y = -0.2;
  const Ca = calculator(); Ca.position.set(0.32, 0, 0.18); Ca.rotation.y = 0.15;
  const pen = P.pen({ color: 0x223355 }); pen.position.set(0.12, 0.03, 0.16); pen.rotation.y = 0.5;
  const lamp = P.lantern({ lit: false }); void lamp;
  const mug = P.mug({ color: 0x3b5b7a }); mug.position.set(-0.42, 0, 0.2);
  books.add(L, Rc, Tb, Ca, pen, mug);
  books.position.set(T.x, T.y, T.z); root.add(books);
  const stations = {
    kitchen: st(KX - 1.25, KZ + 1.3, KX - 0.16, KZ - 0.38, -0.2),   // the counter on the left, the table on the right
    breakfast: st(T.x + 0.91, T.z, T.x - 1.0, T.z, -0.25, -0.4),     // seated at the east end of the table
    table: st(T.x, T.z + 0.68, T.x, T.z - 0.6, -0.5, -0.4),        // seated at the table, eyes about 1.2 m up
    living: st(-0.5, 1.4, -1.0, -1.6, -0.16),
    late: st(-0.5, 1.4, -0.1, -1.6, -0.16),                          // same spot, later (a fade marks the time passing)
    door: st(KX + 1.2, KZ + 0.6, KX - 0.4, KZ - 1.0, -0.15),
  };
  const spots = { chairN: chairs[0], chairS: chairs[1], chairE: chairs[2], chairW: chairs[3],
    sofa: liv.group.userData.stations ? liv.group.userData.stations.sofa : null, counter: [KX - 1.42, KZ - 1.05], dogBed: [1.7, 1.4] };
  return { group: root, home, liv, stations, spots, T, breakfast, books, bookItems: { ledger: L, receipts: Rc, tally: Tb, calc: Ca },
    radio: rd, thermos: th, light: home.lightInfo.light, background: home.lightInfo.background };
}

// ======================================================================= porch at dusk
export function buildPorch() {
  const root = new THREE.Group(); root.name = 'porch';
  const sky = OUT.sky({ time: 'dusk', seed: 6 });
  root.add(sky.dome);
  const S = new THREE.Group(), b = new OUT.Builder('porchYard');
  S.add(OUT.ground({ size: 220, type: 'pasture', seed: 6, horizon: 420 }));
  S.add(OUT.dirtPath({ points: [[2, 1], [0, -8], [-6, -20], [-16, -30]], width: 3.2, type: 'gravel', y: 0.03 }));
  OUT.barnInto(b, { x: -18, z: -34, ry: PI * 0.1, doors: 'closed' });
  OUT.waterTankInto(b, 12, -38, { r: 2, h: 1.5 });
  for (const [x, z, s] of [[-7, -10, 3], [9, -14, 5], [16, 2, 6], [-14, 6, 7]]) OUT.treeInto(b, x, z, { species: 'cottonwood', seed: s, season: 'spring' });
  OUT.streetlightInto(b, -9, -24, { lit: true, height: 7 });
  OUT.hayInto(b, 16, -30, { kind: 'round', count: 5, seed: 8 });
  S.add(b.build('porchYard'));
  S.add(OUT.fence({ type: 'ranch-rail', points: [[-30, -18], [-4, -18], [4, -18], [30, -18]], seed: 7 }));
  S.add(OUT.backdrop({ type: 'mountains', time: 'dusk', seed: 9 }));
  // the porch: deck at 0.45 m, the house wall behind you, a roof, posts and a rail
  const D = 0.45, wood = boardMat(0xb59e82), dark = boardMat(0x7a6650), sid = sidingMat();
  S.add(box(4.4, 0.1, 2.6, wood, 0, D - 0.05, 0.55));
  S.add(box(4.4, D - 0.1, 0.06, dark, 0, (D - 0.1) / 2, -0.72));
  S.add(box(4.6, 2.8, 0.12, sid, 0, 1.4 + D, 1.9));
  const win = box(1.0, 1.1, 0.02, basic(0xf4c98a), -1.2, 1.55 + D, 1.83); S.add(win);
  S.add(box(1.1, 0.06, 0.06, lam(0xf0ece2), -1.2, 2.13 + D, 1.82), box(1.1, 0.06, 0.06, lam(0xf0ece2), -1.2, 0.97 + D, 1.82));
  S.add(box(0.92, 2.05, 0.04, boardMat(0x6d4c32), 1.1, 1.03 + D, 1.83));
  const roof = box(4.8, 0.08, 2.9, pho(0x5c5a58, 20, 0x333333), 0, 2.85 + D, 0.5); roof.rotation.x = -0.1; S.add(roof);
  for (const x of [-2.1, 2.1]) S.add(box(0.12, 2.7, 0.12, lam(0xf0ece2), x, D + 1.35, -0.62));
  for (const [x0, x1] of [[-2.1, -0.6], [0.6, 2.1]]) { S.add(box(x1 - x0, 0.07, 0.07, lam(0xf0ece2), (x0 + x1) / 2, D + 0.85, -0.62)); for (let x = x0 + 0.12; x < x1 - 0.05; x += 0.14) S.add(box(0.03, 0.8, 0.03, lam(0xf0ece2), x, D + 0.42, -0.62)); }
  for (let i = 0; i < 3; i++) S.add(box(1.2, 0.08, 0.3, wood, 0, D - 0.15 * (i + 1), -0.85 - i * 0.28));
  // two chairs on the porch, a side table with two glasses
  const chairs = [];
  for (const [x, z, ry] of [[0.55, 1.0, PI + 0.25], [-0.6, 0.05, PI - 0.6]]) { const c = F.diningChair({ wood: 'oak', style: 'slat' }); c.position.set(x, D, z); c.rotation.y = ry; S.add(c); chairs.push(c); }
  const side = F.sideTable({ wood: 'oak' }); side.position.set(-0.15, D, 0.85); S.add(side);
  const gl = P.drinkingGlass ? P.drinkingGlass({}) : null; if (gl) { gl.position.set(-0.2, D + 0.56, 0.85); S.add(gl); }
  const lantern = P.lantern({ lit: true }); lantern.position.set(-0.02, D + 0.56, 0.95); S.add(lantern);
  S.add(shadow(1.8, 1.0, 0.2)); S.children[S.children.length - 1].position.set(0, D + 0.006, 0.8);
  root.add(mergeByMaterial(S));
  // the guitar across your lap
  const gt = F.guitar({ onStand: false }); gt.userData.dynamic = true;
  gt.position.set(0.62, D + 0.5, 0.72); gt.rotation.set(0, PI + 0.25, PI / 2 - 0.35); root.add(gt);
  const stations = { porch: st(0.55, 1.05, -0.5, -6, -0.1, D - 0.4) };
  return { group: root, stations, chairs, D, guitar: gt, light: sky.light, background: sky.background, fog: sky.fog, update: (dt, t) => sky.update(dt, t) };
}

// ======================================================================= the cafe in town at dusk
const menuTex = () => canvasTexture('rr-menu', (c, w, h) => {
  c.fillStyle = '#2c2a26'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#d8c79a'; c.lineWidth = 6; c.strokeRect(10, 10, w - 20, h - 20);
  c.fillStyle = '#f0e6c8'; c.font = 'bold 54px serif'; c.textAlign = 'center'; c.fillText('TODAY', w / 2, 74);
  c.font = '38px serif'; const items = ['Chicken fried steak', 'Pot roast', 'Chili and cornbread', 'Pie of the day'];
  items.forEach((s, i) => c.fillText(s, w / 2, 140 + i * 50));
}, { w: 512, h: 512, wrap: false });
export function buildDiner() {
  const root = new THREE.Group(); root.name = 'diner';
  const room = buildRoom({
    w: 7.6, d: 6.0, h: 2.9, floor: 'vinyl-school', walls: 'paint:#d9c8a4', wainscot: { surface: 'beadboard', h: 1.0, capColor: 'wood' }, trim: 'wood', ceiling: 'flat-white', time: 'dusk', seed: 41,
    openings: [{ wall: 'n', type: 'picture-window', x: -1.9, w: 2.2, h: 1.4, sill: 0.8, view: 'dusk', viewKind: 'suburb' }, { wall: 'n', type: 'picture-window', x: 1.9, w: 2.2, h: 1.4, sill: 0.8, view: 'dusk', viewKind: 'suburb' },
      { wall: 'e', type: 'door', x: -1.6, w: 0.95, door: { style: 'glass', swing: 'in-left' }, exterior: true, view: 'dusk', viewKind: 'suburb' }],
    ceilingLights: [-2.6, 0, 2.6].map(x => ({ type: 'pendant', x, z: -1.6, drop: 0.8 })).concat([{ type: 'recessed', x: -1.5, z: 1.6 }, { type: 'recessed', x: 1.5, z: 1.6 }]),
  });
  root.add(room.group);
  const S = new THREE.Group();
  // window booths along the north wall (benches face east-west)
  const booths = [];
  for (const x of [-2.55, -0.45, 1.65]) { const bt = F.booth({ w: 1.2, color: 'oxblood', material: 'leather', wood: 'walnut', table: true, settings: 0 }); bt.position.set(x, 0, -2.4); bt.rotation.y = PI / 2; S.add(bt); booths.push(bt); }
  // lunch counter with stools along the south side, pie case and coffee on the back counter
  S.add(box(4.0, 1.0, 0.6, boardMat(0x8a5a3a), -0.8, 0.5, 2.0), box(4.1, 0.05, 0.7, pho(0xd8d2c2, 40, 0x444444), -0.8, 1.02, 1.95));
  S.add(box(4.0, 0.9, 0.5, boardMat(0x8a5a3a), -0.8, 0.45, 2.7), box(4.0, 0.04, 0.55, pho(0xd8d2c2, 40, 0x444444), -0.8, 0.92, 2.7));
  for (let i = 0; i < 5; i++) { const s = F.barStool({ h: 0.75, style: 'wood', wood: 'walnut', seat: 'black' }); s.position.set(-2.4 + i * 0.8, 0, 1.45); S.add(s); }
  const cm = P.coffeeMaker(); cm.position.set(-2.2, 0.94, 2.75); S.add(cm);
  const cm2 = P.coffeeMaker(); cm2.position.set(-1.9, 0.94, 2.75); S.add(cm2);
  S.add(box(0.9, 0.45, 0.45, new THREE.MeshPhongMaterial({ color: 0xcfe0e6, transparent: true, opacity: 0.35, shininess: 90 }), 0.4, 1.27, 1.95));
  for (let i = 0; i < 3; i++) S.add(cyl(0.11, 0.11, 0.05, lam([0xc8843c, 0x9a3a44, 0xd8b04a][i]), 0.12 + i * 0.28, 1.08, 1.95, 16));
  const menu = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshLambertMaterial({ map: menuTex() })); menu.position.set(-0.8, 1.85, 2.97); menu.rotation.y = PI; S.add(menu);
  const art = F.wallArt({ kind: 'photo1', w: 0.6, seed: 8 }); art.position.set(-3.77, 1.6, 0.2); art.rotation.y = PI / 2; S.add(art);
  const clk = F.wallClock({}); clk.position.set(3.77, 2.1, 0.9); clk.rotation.y = -PI / 2; S.add(clk);
  // supper on your table: two plates, coffee
  const B = booths[1].position, Y = 0.76;
  for (const [dz, dx] of [[0.25, 0.32], [-0.25, -0.32]]) { const p = P.plate({ color: 0xf4f1e8 }); p.position.set(B.x + dx, Y, B.z + dz); S.add(p); }
  for (const [dz, dx] of [[-0.05, 0.4], [0.1, -0.4]]) { const m = P.mug({ color: 0xf2efe6 }); m.position.set(B.x + dx, Y, B.z + dz); S.add(m); }
  S.add(cyl(0.06, 0.07, 0.04, lam(0x7a4a2a), B.x + 0.32, Y + 0.035, B.z + 0.25, 14), cyl(0.06, 0.07, 0.04, lam(0x8a5232), B.x - 0.32, Y + 0.035, B.z - 0.25, 14));
  root.add(mergeByMaterial(S));
  // seats: booth seat anchors are local (+-0.3, 0.46, +-0.63); rotated a quarter turn the aisle-side seats sit at z = B.z + 0.3
  // Carol sits diagonally across (window side) so she shows right of the dialogue panel; the aisle is on the left
  const seatMe = [B.x + 0.63, B.z + 0.3], seatCarol = [B.x - 0.63, B.z - 0.3];
  const stations = { booth: st(seatMe[0] + 0.05, seatMe[1], seatMe[0] + 0.05 - 1.956, seatMe[1] + 0.416, -0.06, -0.4) };
  return { group: root, room, stations, booths, seats: { me: seatMe, carol: seatCarol }, booth: B,
    light: room.lightInfo.light, background: room.lightInfo.background };
}
void V;

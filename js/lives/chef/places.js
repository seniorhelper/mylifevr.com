// Places in Elena's life: the apartment above the bistro, the dawn market, the bistro kitchen,
// the dining room (family meal by day, a full house at night) and the rooftop herb garden.
import * as THREE from '../../three.js';
import { mergeByMaterial, blobShadow, canvasTexture, rng } from '../../kit/util.js';
import { preset, floorplan } from '../../kit/room.js';
import { signTexture } from '../../kit/tex.js';
import * as F from '../../kit/furniture.js';
import * as P from '../../kit/props.js';
import * as OUT from '../../kit/outdoor.js';
import {
  PI, V, box, cyl, sph, grp, dyn, lam, pho, basic, steel, darkSteel, st, sign, paper, crate,
  tomatoCrate, herbCrate, squashCrate, onionHalf, onionY, ONION_R, ONION_SX, cutLines, peeledCarrot, juliennePile, dicePile,
  chickenThigh, salmonFillet, potatoes, greens, saucePot, sauceSwoosh, plate, garnish, ticket, probeThermometer, readoutPanel,
} from './common.js';

const put = (parent, o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; parent.add(o); return o; };
const lightOf = room => ({ light: room.lightInfo.light, background: room.lightInfo.background });

// ======================================================================= apartment
/** Elena and Mateo's apartment above the bistro: living room + kitchen. time 'dusk' (dawn light) or 'night'. */
export function buildApt({ time = 'dusk' } = {}) {
  const root = new THREE.Group(); root.name = 'apt-' + time;
  const KX = 5.4 / 2 + 0.12 + 4.2 / 2, KZ = -0.5;
  const home = floorplan({
    time, seed: 31, name: 'apt',
    rooms: [
      { id: 'living', preset: 'living-room', at: [0, 0], walls: 'paint:#e6dccb', floor: 'walnut',
        openings: [{ wall: 'n', type: 'picture-window', x: -0.2, w: 2.6, h: 1.5, sill: 0.55, viewKind: 'city' }, { wall: 'w', type: 'opening', x: 1.2, w: 1.0 }, { wall: 's', type: 'door', x: -1.6, door: { style: 'panel', swing: 'in-left' }, view: 'none' }] },
      { id: 'kitchen', preset: 'kitchen', at: [KX, KZ], walls: 'paint:#efe6d2',
        openings: [{ wall: 'n', type: 'window', x: 0.5, w: 1.1, h: 1.0, sill: 1.07, style: 'slider', viewKind: 'city' }] },
    ],
    links: [{ a: 'living', b: 'kitchen', type: 'opening', w: 1.5 }],
  });
  root.add(home.group);
  const S = new THREE.Group();
  const night = time === 'night';
  // ---- kitchen
  const run = F.kitchenRun({ length: 3.6, fridge: 'right', cabinet: 0x7d8c76, counter: 'butcher', seed: 4 }); put(S, run, KX - 0.15, 0, KZ - 1.8 + 0.33);
  const cm = P.coffeeMaker(); put(S, cm, KX - 1.35, 0.93, KZ - 1.62, 0.2);
  put(S, P.mug({ color: 0x9a4458 }), KX - 1.0, 0.93, KZ - 1.45, 0.4); put(S, P.mug({ color: 0x3f6a7a }), KX - 0.88, 0.93, KZ - 1.5, -0.3);
  put(S, P.bowl({ r: 0.12, food: 0xc0702a }), KX + 0.35, 0.93, KZ - 1.55);
  put(S, P.cuttingBoard({ w: 0.4, d: 0.28 }), KX - 0.4, 0.93, KZ - 1.6, 0.1);
  put(S, P.kettle({ color: 0xb8b2a8 }), KX + 0.75, 0.93, KZ - 1.6, 0.3);
  for (let i = 0; i < 3; i++) put(S, OUT.herbPot({ herb: ['basil', 'thyme', 'rosemary'][i], seed: 3 + i, size: 0.13 }), KX + 0.15 + i * 0.2, 1.07, KZ - 1.92);
  const btable = F.diningTable({ seats: 2, round: true, wood: 'walnut', w: 0.8 }); put(S, btable, KX + 1.25, 0, KZ + 0.65);
  const ch1 = F.diningChair({ wood: 'walnut' }); put(S, ch1, KX + 1.25 - 0.55, 0, KZ + 0.65, PI / 2);
  const ch2 = F.diningChair({ wood: 'walnut' }); put(S, ch2, KX + 1.25, 0, KZ + 0.65 + 0.55, PI);
  put(S, P.mug({ color: 0xe9e4da }), KX + 1.15, 0.75, KZ + 0.6); put(S, P.notebook({ color: 0x9a4458 }), KX + 1.35, 0.75, KZ + 0.7, 0.4);
  put(S, P.petBowl({ food: true }), KX - 1.75, 0, KZ - 0.9); put(S, P.petBowl({ food: false, color: 0x6c8fa8 }), KX - 1.75, 0, KZ - 0.62);
  const cal = sign('FARMERS MARKET\nSAT + WED 6 AM', 0.42, 0.21, { style: 'paper' }); cal.material = new THREE.MeshLambertMaterial({ map: cal.material.map }); cal.position.set(KX + 2.08, 1.55, KZ + 0.2); cal.rotation.y = -PI / 2; S.add(cal);
  // ---- living room
  const rug = F.areaRug({ w: 2.6, d: 1.9, pattern: 'persian', tint: 0x8a5a4a }); put(S, rug, 0.5, 0, 0.2);
  const sofa = F.sofa({ seats: 3, color: 'olive', seed: 3 }); put(S, sofa, 0.6, 0, 1.75, PI);
  const ct = F.coffeeTable({}); put(S, ct, 0.6, 0, 0.75);
  put(S, P.book({ color: 0x9a4458 }), 0.4, 0.43, 0.75, 0.3); put(S, P.book({ color: 0x2f5a6a, seed: 4 }), 0.42, 0.46, 0.75, 0.1);
  const shelf = F.bookshelf({ w: 0.9, wood: 'walnut', seed: 7 }); put(S, shelf, -2.53, 0, 0.0, PI / 2);
  const shelf2 = F.bookshelf({ w: 0.9, wood: 'walnut', seed: 9 }); put(S, shelf2, -2.53, 0, -0.95, PI / 2);
  const dtab = F.diningTable({ seats: 4, wood: 'oak' }); put(S, dtab, -1.2, 0, -1.25);
  for (const [dx, dz, ry] of [[-0.35, -0.55, 0], [0.35, -0.55, 0], [-0.35, 0.55, PI], [0.35, 0.55, PI]]) { const c = F.diningChair({ wood: 'oak' }); put(S, c, -1.2 + dx, 0, -1.25 + dz, ry); }
  const lamp = F.floorLamp({ lit: night }); put(S, lamp, 2.2, 0, 1.6);
  const plant = F.plant({ kind: 'fiddle', seed: 2 }); put(S, plant, 1.8, 0, -1.85);
  const plant2 = F.plant({ kind: 'snake', seed: 5, h: 0.8 }); put(S, plant2, -2.3, 0, 1.9);
  const cons = F.consoleTable({ w: 1.1 }); put(S, cons, 2.48, 0, 0.2, -PI / 2);
  put(S, P.speaker(), 2.45, 0.8, -0.1, -PI / 2); put(S, P.speaker(), 2.45, 0.8, 0.5, -PI / 2);
  const art = F.wallArt({ kind: 'land2', w: 1.1 }); home.addOn('living', 's', art, 0.8, 1.6);
  const gal = F.galleryWall({ seed: 6 }); home.addOn('living', 'e', gal, 1.6, 1.55);
  // books paperwork on the table (for the books evening)
  const laptop = P.laptop({ on: night }); put(S, laptop, -1.2, 0.75, -1.0, PI);
  const papers = P.paperStack({ seed: 3 }); put(S, papers, -1.62, 0.75, -0.98, 0.2);
  const binder = P.binder({ color: 0x3a4a5a }); put(S, binder, -0.75, 0.75, -1.1, -0.3);
  const statics = mergeByMaterial(S); root.add(statics);
  // books task objects (separate, selectable)
  const books = {
    invoice: grp('invoice'), order: grp('order'), schedule: grp('schedule'), menu: grp('menu'), receipt: grp('receipt'),
  };
  const docMat = (key, lines) => new THREE.MeshLambertMaterial({ map: signTexture(lines, { style: 'paper', w: 256, h: 256, even: false }) });
  const mkDoc = (g, lines, x, z, ry, w = 0.2, h = 0.26) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-PI / 2), docMat(lines, lines)); g.add(m); g.position.set(x, 0.753, z); g.rotation.y = ry; g.userData.dynamic = true; root.add(g); return g; };
  mkDoc(books.invoice, 'INVOICE\nPRODUCE - UNPAID', -1.55, -1.38, 0.15);
  mkDoc(books.order, 'SATURDAY ORDER\nFISH + PRODUCE', -1.15, -1.45, -0.05);
  mkDoc(books.schedule, 'SCHEDULE\nSAT: LINE GAP', -0.75, -1.38, -0.12);
  mkDoc(books.menu, 'OLD MENU\nSPRING', -1.65, -1.05, 0.4, 0.18, 0.22);
  mkDoc(books.receipt, 'GROCERY\nRECEIPT', -0.7, -0.98, -0.5, 0.12, 0.18);
  const stations = {
    kitchen: st(KX - 0.6, KZ + 1.45, KX - 0.2, KZ - 1.6),
    living: st(0.6, 1.05, 0.2, -1.6),
    table: st(-1.2, 0.45, -1.2, -1.4),
    sofa: st(0.1, -0.75, -0.3, 1.7),
    door: st(-1.6, 1.6, 1.5, -1.0),
  };
  return { group: root, stations, ...lightOf(home), home, KX, KZ, spots: { mateoCounter: [KX - 1.1, KZ - 1.15], cat: [KX - 1.4, KZ - 0.55], catSofa: [0.1, 1.6], rug: [1.05, -0.8] }, books };
}

// ======================================================================= market
/** Main Street farmers market at dawn, plus Ruth's stall with the produce for the find task. */
export function buildMarket() {
  const env = OUT.marketStreet({ time: 'dawn', seed: 8 });
  const root = new THREE.Group(); root.name = 'market'; root.add(env.group);
  const SX = -3.5, SZ = -2.2;
  const stall = OUT.marketStall({ produce: [], signText: 'MEADOWLARK FARM', seed: 3, color: 0xe6dfcf, priceLines: ['PICKED TODAY', 'TOMATOES $3/LB', 'BASIL $2', 'ZUCCHINI $1'] });
  stall.position.set(SX, 0, SZ); root.add(stall);
  const T = 0.8;  // stall table top
  const mk = (o, lx, lz, raise) => { if (raise) { const r = crate(0.42, 0.3, 0.12); r.rotation.x = PI; r.position.set(SX + lx, T + 0.12, SZ + lz); root.add(r); } o.position.set(SX + lx, T + (raise ? 0.12 : 0), SZ + lz); o.rotation.x = 0.22; root.add(o); return o; };
  const produce = {
    tomGood: mk(tomatoCrate({ seed: 4 }), -0.62, 0.8, false),
    basilBad: mk(herbCrate({ wilted: true, seed: 5 }), 0, 0.8, false),
    zucGood: mk(squashCrate({ seed: 6 }), 0.62, 0.8, false),
    zucBad: mk(squashCrate({ soft: true, seed: 7 }), -0.62, 0.42, true),
    tomBad: mk(tomatoCrate({ bruised: true, seed: 8 }), 0, 0.42, true),
    basilGood: mk(herbCrate({ seed: 9 }), 0.62, 0.42, true),
  };
  // a wooden tote of Elena's on the ground, and a scale on the table
  const S = new THREE.Group();
  const scale = grp('scale', box(0.22, 0.05, 0.2, pho(0xd9d6cf, 40), 0, 0.025, 0), box(0.24, 0.01, 0.22, steel(), 0, 0.055, 0), box(0.1, 0.05, 0.01, basic(0x9bbf8a), 0, 0.03, 0.101));
  put(S, scale, SX + 1.0, T, SZ + 0.75, -0.2);
  const tote = crate(0.5, 0.34, 0.2); put(S, tote, SX - 1.1, 0, SZ + 1.55, 0.3);
  put(S, P.paperCup({ lid: true }), SX + 0.95, T, SZ + 0.45);
  root.add(mergeByMaterial(S));
  const stations = { stall: st(SX, SZ + 1.95, SX, SZ - 0.4), street: { pos: [SX + 2.5, 0, SZ + 3.4], yaw: env.stations[1].yaw } };
  stations.street = st(SX + 3.0, SZ + 3.2, SX - 2.5, SZ + 0.6);
  return { group: root, stations, light: env.light, background: env.background, fog: env.fog, env, produce, SX, SZ };
}

// ======================================================================= bistro kitchen
/** The bistro kitchen: cooking line, Elena's prep station, the pass with heat lamps and a ticket rail, dish pit. */
export function buildKitchen() {
  const root = new THREE.Group(); root.name = 'kitchen';
  const room = preset('restaurant-kitchen', { seed: 5,
    openings: [{ wall: 's', type: 'door', x: -2.4, w: 0.9, door: { style: 'swing', swing: 'in-left' } }, { wall: 'n', type: 'door', x: 2.8, door: { style: 'steel', swing: 'in-right' } }] });
  root.add(room.group);
  const S = new THREE.Group(), st1 = steel(), st2 = darkSteel(), iron = pho(0x1c1d1f, 30, 0x333333), black = lam(0x161616);
  const NZ = -2.9;
  // ---- cooking line (north wall)
  // six-burner range with two ovens
  const rg = grp('range');
  rg.add(box(1.2, 0.86, 0.8, st1, 0, 0.43, 0), box(1.2, 0.04, 0.8, st2, 0, 0.88, 0));
  for (const sx of [-1, 1]) { rg.add(box(0.52, 0.46, 0.01, st1, sx * 0.29, 0.38, 0.405)); rg.add(cyl(0.012, 0.012, 0.42, st2, sx * 0.29, 0.66, 0.43, 8).rotateZ(PI / 2)); }
  rg.add(box(1.2, 0.1, 0.05, st2, 0, 0.75, 0.42));
  for (let i = 0; i < 6; i++) rg.add(cyl(0.018, 0.022, 0.03, black, -0.5 + i * 0.2, 0.75, 0.455, 10).rotateX(PI / 2));
  for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) {
    const gx = -0.4 + i * 0.4, gz = -0.18 + k * 0.36;
    rg.add(box(0.36, 0.02, 0.02, iron, gx, 0.92, gz), box(0.02, 0.02, 0.34, iron, gx, 0.92, gz), box(0.36, 0.02, 0.015, iron, gx, 0.92, gz - 0.16), box(0.36, 0.02, 0.015, iron, gx, 0.92, gz + 0.16));
    rg.add(cyl(0.05, 0.06, 0.02, iron, gx, 0.905, gz, 12));
  }
  rg.add(box(1.2, 0.36, 0.06, st1, 0, 1.08, -0.37));     // back riser
  put(S, rg, -2.0, 0, NZ + 0.4);
  // flat-top griddle
  const ft = grp('flattop');
  ft.add(box(0.9, 0.86, 0.8, st1, 0, 0.43, 0), box(0.9, 0.03, 0.7, pho(0x2a2a2c, 50, 0x555555), 0, 0.875, 0.02));
  ft.add(box(0.9, 0.12, 0.04, st1, 0, 0.92, -0.37), box(0.03, 0.08, 0.7, st1, -0.44, 0.92, 0.02), box(0.03, 0.08, 0.7, st1, 0.44, 0.92, 0.02));
  ft.add(box(0.8, 0.06, 0.08, st2, 0, 0.82, 0.42));
  for (let i = 0; i < 3; i++) ft.add(cyl(0.018, 0.022, 0.03, black, -0.25 + i * 0.25, 0.75, 0.42, 10).rotateX(PI / 2));
  put(S, ft, -0.95, 0, NZ + 0.4);
  // hood
  const hood = grp('hood');
  hood.add(box(2.5, 0.55, 1.05, st1, 0, 0.275, 0), box(2.5, 0.06, 1.0, pho(0x8f9396, 40, 0x666666), 0, 0.0, 0.02));
  for (let i = 0; i < 5; i++) hood.add(box(0.42, 0.04, 0.3, pho(0x7c8084, 30, 0x555555), -1.0 + i * 0.5, -0.01, 0.1));
  hood.add(box(2.5, 0.5, 0.02, st1, 0, 0.6, -0.42));
  put(S, hood, -1.55, 2.0, NZ + 0.52);
  // wall shelf with stock pots beside the hood
  const wshelf = F.wallShelf({ w: 1.0, material: 'steel' }); put(S, wshelf, 0.75, 2.05, NZ + 0.02);
  put(S, P.pot({ r: 0.16, h: 0.22 }), 0.5, 2.06, NZ + 0.16); put(S, P.pot({ r: 0.13, h: 0.18 }), 0.95, 2.06, NZ + 0.16);
  // two-door reach-in
  const ri = grp('reachin');
  ri.add(box(1.3, 1.95, 0.78, st1, 0, 0.98, 0), box(1.3, 0.12, 0.78, st2, 0, 1.96, 0));
  for (const sx of [-1, 1]) { ri.add(box(0.62, 1.6, 0.02, pho(0xc6c9cc, 60, 0x888888), sx * 0.32, 1.0, 0.4)); ri.add(box(0.03, 0.5, 0.04, st2, sx * 0.06, 1.15, 0.42)); }
  ri.add(box(1.0, 0.08, 0.01, pho(0x3a3d40, 40), 0, 1.86, 0.4));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) ri.add(cyl(0.03, 0.03, 0.05, black, sx * 0.55, 0.025, sz * 0.3, 8));
  put(S, ri, 0.75, 0, NZ + 0.41);
  const lbl = sign('WALK-IN', 0.4, 0.1, { style: 'label' }); lbl.position.set(2.8, 2.2, NZ + 0.01); S.add(lbl);
  // ---- dish pit (east wall)
  const dish = grp('dish');
  dish.add(box(0.75, 0.86, 1.9, st1, 0, 0.43, 0), box(0.75, 0.04, 1.9, st2, 0, 0.88, 0));
  for (let i = 0; i < 3; i++) dish.add(box(0.5, 0.02, 0.5, pho(0x6f7376, 70, 0x888888), 0.02, 0.86, -0.6 + i * 0.6));
  dish.add(box(0.06, 0.3, 1.9, st1, 0.35, 1.05, 0));
  const faucet = cyl(0.012, 0.012, 0.4, st1, 0.3, 1.15, 0, 8); dish.add(faucet); dish.add(cyl(0.01, 0.01, 0.25, st1, 0.2, 1.35, 0, 8).rotateZ(PI / 2));
  put(S, dish, 3.37, 0, 0.75);
  const dshelf = F.wireShelving({ w: 1.2, shelves: 4, seed: 2 }); put(S, dshelf, 3.5, 0, -1.2, -PI / 2);
  for (let s = 0; s < 3; s++) for (let i = 0; i < 6; i++) { const p = plate(0.13); p.userData.dynamic = false; p.rotation.x = PI / 2; put(S, p, 3.48 - 0.04, 0.48 + s * 0.42 + 0.14, -1.6 + i * 0.08); }
  put(S, P.bucket({ color: 0x3a5a8a, fill: 0.6, fillColor: 0x9ab0b8 }), 3.0, 0, 2.1);
  // ---- west wall: dry storage, hand sink, sheet pans
  const ws = F.wireShelving({ w: 1.2, shelves: 4, seed: 3 }); put(S, ws, -3.5, 0, -1.4, PI / 2);
  const ws2 = F.shelvingUnit({ w: 1.2, kind: 'steel', bins: true, seed: 4 }); put(S, ws2, -3.5, 0, -0.1, PI / 2);
  const hs = grp('handsink', box(0.45, 0.25, 0.4, st1, 0, 0.82, 0), box(0.38, 0.02, 0.32, pho(0x6f7376, 70, 0x888888), 0, 0.94, 0), cyl(0.012, 0.012, 0.25, st1, -0.15, 1.05, 0, 8), cyl(0.03, 0.03, 0.12, pho(0xdedbd2, 30), -0.15, 1.3, -0.15, 10));
  put(S, hs, -3.5, 0, 1.4, PI / 2);
  const wash = sign('EMPLOYEES MUST\nWASH HANDS', 0.36, 0.18, { style: 'safety' }); wash.position.set(-3.74, 1.6, 1.4); wash.rotation.y = PI / 2; S.add(wash);
  // whiteboard prep list on the south wall
  const wbTex = signTexture('PREP LIST\nonion brunoise\ncarrot julienne\nchicken thighs\nherb oil\nfennel', { style: 'whiteboard', w: 512, h: 512, align: 'left', even: true });
  const wb = F.whiteboard({ w: 1.0, h: 0.9, texture: wbTex }); wb.position.set(-0.6, 1.0, 2.9); wb.rotation.y = PI; S.add(wb);
  const clock = F.wallClock({ hour: 4, minute: 15 }); clock.position.set(0.8, 2.25, 2.9); clock.rotation.y = PI; S.add(clock);
  const ext = F.fireExtinguisher({ wall: true }); ext.position.set(-3.74, 1.05, -2.3); ext.rotation.y = PI / 2; S.add(ext);
  put(S, F.bin({ kind: 'trash' }), -3.35, 0, 2.45);
  // ---- Elena's prep table (center west) and a cart with her mise en place
  const PT = { x: -2.05, z: 0.25 };
  const ptab = F.prepTable({ w: 1.8, d: 0.76 }); put(S, ptab, PT.x, 0, PT.z);
  const cartF = F.rollingCart({ w: 0.7, d: 0.45, material: 'steel' }); put(S, cartF, 2.75, 0, 2.35, PI / 2);
  // ---- the pass: steel counter, heat-lamp gantry, ticket rail
  const PS = { x: 1.0, z: -0.55 };
  const pass = F.prepTable({ w: 2.0, d: 0.7 }); put(S, pass, PS.x, 0, PS.z);
  const gan = grp('gantry');
  for (const sx of [-0.98, 0.98]) gan.add(box(0.04, 0.85, 0.04, st1, sx, 1.33, 0));
  gan.add(box(2.0, 0.08, 0.3, st1, 0, 1.76, 0));
  gan.add(box(1.9, 0.015, 0.22, basic(0xffc98a), 0, 1.715, 0));
  gan.add(box(1.96, 0.014, 0.022, st1, 0, 1.48, 0.34));      // ticket rail
  gan.add(box(0.04, 0.02, 0.35, st1, -0.98, 1.48, 0.17), box(0.04, 0.02, 0.35, st1, 0.98, 1.48, 0.17));
  put(S, gan, PS.x, 0, PS.z);
  // warm pool of light under the heat lamp
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.5).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x4a3418, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  pool.position.set(PS.x, 0.912, PS.z); pool.renderOrder = 2; S.add(pool);
  // pass dressing: stacked plates, towel, squeeze bottles
  for (let i = 0; i < 5; i++) { const p = plate(0.14); p.userData.dynamic = false; put(S, p, PS.x + 0.82, 0.905 + i * 0.018, PS.z - 0.12); }
  put(S, P.towel({ color: 0xf2f0ea }), PS.x - 0.85, 0.905, PS.z - 0.15, 0.2);
  for (let i = 0; i < 3; i++) put(S, cyl(0.022, 0.025, 0.17, lam([0xd04a2a, 0xe8d6a0, 0x3e6a2a][i]), 0, 0.085, 0, 10), PS.x - 0.8 + i * 0.06, 0.905, PS.z - 0.25);
  // line dressing: pans and a stock pot on the range
  put(S, P.pot({ r: 0.15, h: 0.24 }), -2.4, 0.93, NZ + 0.22);
  put(S, P.skillet({ r: 0.13 }), -1.6, 0.93, NZ + 0.24, 0.6);
  put(S, P.sheetPan(), -1.0, 0.905, NZ + 0.38);
  const statics = mergeByMaterial(S); root.add(statics);

  // ---------------------------------------------------------------- dynamic task objects
  const T0 = 0.905;   // prep table top
  // mise en place: items start on the cart, slots on the prep table
  const cartTop = T0, CX = PT.x + 0.72, CZ = PT.z + 0.08;
  const mise = {
    board: P.cuttingBoard({ w: 0.45, d: 0.3 }),
    knife: P.chefKnife(),
    pans: grp('ninths', ...[0, 1, 2].map(i => { const g = grp('ninth', box(0.1, 0.065, 0.11, pho(0xdfe3e6, 60, 0x777777, { transparent: true, opacity: 0.9 }), 0, 0.033, 0)); g.add(box(0.09, 0.02, 0.1, lam([0xf1ead6, 0xe0782c, 0x3f7f2c][i]), 0, 0.055, 0)); g.position.x = (i - 1) * 0.11; return g; })),
    scrap: P.bowl({ r: 0.09, color: 0xd9d6cf }),
  };
  for (const k in mise) mise[k].userData.dynamic = true;
  put(root, mise.board, PT.x + 0.65, cartTop + 0.004, PT.z + 0.12, PI / 2);
  put(root, mise.knife, PT.x + 0.42, cartTop + 0.012, PT.z + 0.1, PI / 2);
  put(root, mise.pans, PT.x + 0.62, cartTop, PT.z - 0.25, 0);
  put(root, mise.scrap, PT.x + 0.4, cartTop, PT.z - 0.18);
  const towel = P.towel({ color: 0xe9e6dd }); towel.scale.set(1.4, 0.6, 1.4); put(root, towel, PT.x - 0.1, T0, PT.z + 0.05);
  const miseSlots = {
    board: [PT.x - 0.1, T0 + 0.01, PT.z + 0.05], knife: [PT.x + 0.3, T0 + 0.01, PT.z + 0.1], pans: [PT.x - 0.1, T0 + 0.01, PT.z - 0.24], scrap: [PT.x - 0.55, T0 + 0.01, PT.z + 0.06],
  };
  // knife cuts on the board
  const BY = T0 + 0.025;
  const onion = onionHalf(); onion.visible = false; put(root, onion, PT.x - 0.03, BY, PT.z + 0.05);
  const OX = PT.x - 0.03, OZ = PT.z + 0.05;
  const onionCuts = [];
  for (let i = -2; i <= 2; i++) onionCuts.push([[-ONION_R * ONION_SX * 0.8, i * 0.014], [ONION_R * ONION_SX * 0.95, i * 0.014]]);
  for (let i = -2; i <= 3; i++) onionCuts.push([[i * 0.014, -ONION_R * 0.95], [i * 0.014, ONION_R * 0.95]]);
  const oCut = cutLines(onionCuts, onionY, 0x7a6a48); oCut.position.set(OX, BY, OZ); root.add(oCut); oCut.visible = false;
  // trace path over the onion: lengthwise strokes, then crosswise strokes, at the dome surface
  const lift = 0.012, onionPath = [];
  const P3 = (x, z) => [OX + x, BY + onionY(x, z) + lift, OZ + z];
  for (let i = -2; i <= 2; i++) { const a = i % 2 === 0; const xs = a ? [-0.04, 0.05] : [0.05, -0.04]; onionPath.push(P3(xs[0], i * 0.014), P3(xs[1], i * 0.014)); }
  for (let i = -2; i <= 3; i++) { const a = i % 2 === 0; const zs = a ? [-0.04, 0.04] : [0.04, -0.04]; onionPath.push(P3(i * 0.014, zs[0]), P3(i * 0.014, zs[1])); }
  const diced = dicePile(36, 4); diced.visible = false; put(root, diced, PT.x - 0.16, BY, PT.z + 0.1);
  const carrot = peeledCarrot(0.2); carrot.visible = false; put(root, carrot, PT.x, BY, PT.z + 0.04);
  const julienne = juliennePile(18, 6); julienne.visible = false; put(root, julienne, PT.x + 0.13, BY, PT.z + 0.12);
  const carrotPath = [];
  for (let i = 0; i < 4; i++) { const z = PT.z + 0.04 + (i - 1.5) * 0.008, y = BY + 0.034; const xs = i % 2 ? [0.1, -0.1] : [-0.1, 0.1]; carrotPath.push([PT.x + xs[0], y, z], [PT.x + xs[1], y, z]); }
  const cutKnife = P.chefKnife(); cutKnife.userData.dynamic = true; cutKnife.visible = false; root.add(cutKnife);

  // temperatures: chicken thighs in a skillet on the front-left burner
  const RX = -2.4, RZ = NZ + 0.58;
  const sk = P.skillet({ r: 0.15, iron: true }); sk.userData.dynamic = true; put(root, sk, RX, 0.935, RZ, 0.5);
  const thighs = [chickenThigh(1), chickenThigh(2), chickenThigh(3)];
  thighs.forEach((t, i) => put(root, t, RX - 0.06 + i * 0.06, 0.95, RZ + (i % 2 ? 0.05 : -0.03), i));
  const salmonPan = P.skillet({ r: 0.14 }); salmonPan.userData.dynamic = true; put(root, salmonPan, RX + 0.8, 0.935, RZ, -0.4);
  const salmonCook = salmonFillet({ seared: true }); put(root, salmonCook, RX + 0.8, 0.95, RZ, 0.2);
  const temps = [70, 90, 110, 125, 135, 140, 145, 150, 155, 160, 165];
  const thermo = probeThermometer(temps); thermo.visible = false; root.add(thermo);
  const readout = readoutPanel(temps, 0.34, 0.17); readout.position.set(-2.0, 1.17, NZ + 0.065 + 0.0); root.add(readout);
  readout.visible = false;
  const temps6 = [70, 90, 110, 125, 135, 140, 145];
  const readout6 = readoutPanel(temps6, 0.34, 0.17, 145); readout6.position.copy(readout.position); readout6.visible = false; root.add(readout6);
  // probe targets (small invisible-ish markers on the thickest part)
  const probeMark = (x, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, depthWrite: false })); m.position.set(x, y, z); m.userData.dynamic = true; root.add(m); return m; };
  const probes = { thigh1: probeMark(thighs[0].position.x, 0.975, thighs[0].position.z), thigh2: probeMark(thighs[2].position.x, 0.975, thighs[2].position.z), salmon: probeMark(RX + 0.8, 0.975, RZ) };

  // the pass: tickets on the rail, plates and food for plating
  const railY = 1.47, railZ = PS.z + 0.36;
  const mkTickets = (list) => list.map((lines, i) => { const t = ticket(lines, 0.17, 0.24); const xs = list.length === 4 ? [-0.9, -0.5, 0.5, 0.9] : [-0.9, -0.5, 0, 0.5, 0.9]; t.position.set(PS.x + xs[i], railY, railZ + 0.005); root.add(t); t.visible = false; return t; });
  const tickets1 = mkTickets([['TABLE 9', '7:09 PM', '2 chicken', '1 salmon'], ['TABLE 4', '7:02 PM', '2 chicken'], ['TABLE 12', '7:11 PM', '1 steak', '1 salmon'], ['TABLE 7', '7:05 PM', '3 chicken', '1 soup']]);
  const tickets2 = mkTickets([['TABLE 3', '7:48 PM', '2 salmon'], ['TABLE 6', '7:41 PM', '1 salmon', 'NOTE: VIP?'], ['TABLE 11', '7:44 PM', '4 chicken'], ['TABLE 2', '7:37 PM', '2 steak'], ['TABLE 8', '7:46 PM', '2 chicken', '1 soup']]);
  const PY = 0.905;
  const plating = {
    plate: plate(0.15), chicken: chickenThigh(5), pots: potatoes(3), greensObj: greens(4), sauce: saucePot(0xe9c46a), herbs: garnish(),
    salmon: salmonFillet({ seared: true }), fennel: greens(8, 0xb8c98a), lemon: saucePot(0xf0d878), herbs2: garnish(),
  };
  put(root, plating.plate, PS.x, PY, PS.z);
  // food waiting in pans on the counter to the left and right of the plate
  const hp = (x, z) => { const h = grp('hotelpan', box(0.18, 0.05, 0.14, steel(), 0, 0.025, 0)); h.userData.dynamic = true; put(root, h, x, PY, z); return h; };
  const pans = [hp(PS.x - 0.5, PS.z - 0.05), hp(PS.x - 0.28, PS.z - 0.18), hp(PS.x + 0.32, PS.z - 0.18), hp(PS.x + 0.52, PS.z - 0.04)];
  put(root, plating.chicken, PS.x - 0.5, PY + 0.05, PS.z - 0.05); put(root, plating.pots, PS.x - 0.28, PY + 0.05, PS.z - 0.18); put(root, plating.greensObj, PS.x + 0.32, PY + 0.05, PS.z - 0.18); put(root, plating.sauce, PS.x + 0.52, PY, PS.z - 0.04);
  plating.herbs.scale.setScalar(1.7); plating.herbs2.scale.setScalar(1.7);
  { const sau = plate(0.07); put(root, sau, PS.x + 0.5, PY, PS.z + 0.2); }
  put(root, plating.herbs, PS.x + 0.5, PY + 0.014, PS.z + 0.2);
  put(root, plating.salmon, PS.x - 0.5, PY + 0.05, PS.z - 0.05); put(root, plating.fennel, PS.x + 0.32, PY + 0.05, PS.z - 0.18); put(root, plating.lemon, PS.x + 0.52, PY, PS.z - 0.04); put(root, plating.herbs2, PS.x + 0.5, PY + 0.014, PS.z + 0.2);
  const swoosh = sauceSwoosh(0xe9c46a); swoosh.visible = false; put(root, swoosh, PS.x - 0.02, PY + 0.013, PS.z + 0.085);
  const swoosh2 = sauceSwoosh(0xf0d878); swoosh2.visible = false; put(root, swoosh2, PS.x - 0.02, PY + 0.013, PS.z + 0.085);
  const plateSlots = {
    center: [PS.x, PY + 0.014, PS.z + 0.01], back: [PS.x - 0.01, PY + 0.014, PS.z - 0.085], side: [PS.x + 0.095, PY + 0.014, PS.z - 0.01], front: [PS.x - 0.02, PY + 0.014, PS.z + 0.085],
  };
  // plates that slide down the pass during the timing task
  const runPlates = [0, 1, 2, 3].map(i => { const g = dyn('run' + i); g.add(plate(0.14)); const c = chickenThigh(10 + i); c.position.set(0, 0.012, 0); g.add(c); const gr = greens(20 + i); gr.position.set(0.05, 0.012, -0.05); g.add(gr); g.visible = false; g.position.set(PS.x - 0.9, PY, PS.z + 0.05); root.add(g); return g; });
  const stations = {
    door: st(-2.4, 2.1, 0.2, -1.6),
    board: st(PT.x, PT.z + 1.15, PT.x, PT.z - 0.4),
    range: st(-2.0, -1.2, -2.0, NZ),
    pass: st(PS.x, PS.z + 1.35, PS.x, PS.z - 0.6),
  };
  return {
    group: root, stations, ...lightOf(room), room,
    PT, PS, NZ, mise, miseSlots, towel, onion, oCut, onionPath, diced, carrot, carrotPath, julienne, cutKnife,
    sk, thighs, salmonCook, thermo, readout, readout6, probes, T0, tickets1, tickets2, plating, pans, swoosh, swoosh2, plateSlots, runPlates,
  };
}

// ======================================================================= dining room
/** Bistro dining room. mode 'meal' (late afternoon, a long staff table) or 'service' (night, full house). */
export function buildDining({ mode = 'service' } = {}) {
  const night = mode === 'service', view = night ? 'night' : 'day';
  const root = new THREE.Group(); root.name = 'dining-' + mode;
  const room = preset('dining-room', { seed: 6, time: night ? 'night' : 'day',
    walls: 'paint:#d9cbb4', wainscot: { surface: 'paneling-dark', h: 1.0, capColor: 'wood' },
    openings: [{ wall: 'n', type: 'picture-window', x: -2.4, w: 2.4, h: 1.8, sill: 0.6, view, viewKind: 'city' }, { wall: 'n', type: 'picture-window', x: 2.0, w: 2.4, h: 1.8, sill: 0.6, view, viewKind: 'city' },
      { wall: 's', type: 'door', x: 3.0, w: 0.9, door: { style: 'swing', swing: 'in-right', color: '#5b4330' } }, { wall: 'e', type: 'door', x: -1.5, w: 1.0, door: { style: 'glass', swing: 'in-left' }, exterior: true, view, viewKind: 'city' }] });
  root.add(room.group);
  const S = new THREE.Group();
  const W = 9.5 / 2, D = 7.5 / 2;
  // booths along the west wall
  const booths = [];
  for (const z of [-2.3, 0.1, 2.5]) { const b = F.booth({ w: 1.2, color: 'oxblood', wood: 'walnut', settings: 4 }); put(S, b, -W + 0.62, 0, z); booths.push({ x: -W + 0.62, z }); }
  // two-tops; table six by the north-west window
  const tops = { six: { x: -1.5, z: -2.55 } };
  const others = night ? [[0.9, -2.55], [3.2, -2.55], [-1.5, 0.3], [0.9, 0.3], [3.3, 0.4], [-0.3, 2.6]] : [[0.9, -2.55], [3.2, -2.55], [3.3, 0.4], [-0.3, 2.6]];
  for (const [x, z] of [[tops.six.x, tops.six.z], ...others]) { const t = F.twoTop({ wood: 'walnut' }); put(S, t, x, 0, z); }
  others.forEach((p, i) => { tops['t' + i] = { x: p[0], z: p[1] }; });
  // staff table for family meal
  if (!night) {
    const tab = F.diningTable({ seats: 6, wood: 'walnut' }); put(S, tab, 0.3, 0, 0.4, PI / 2);
    for (const [dx, dz, ry] of [[-0.55, -0.5, PI / 2], [-0.55, 0.0, PI / 2], [-0.55, 0.5, PI / 2], [0.55, -0.5, -PI / 2], [0.55, 0.0, -PI / 2], [0.55, 0.5, -PI / 2]]) { const c = F.diningChair({ wood: 'walnut', style: 'slat' }); put(S, c, 0.3 + dx, 0, 0.4 + dz, ry); }
    // family meal on the table: a big bowl of pasta, salad, bread, water
    put(S, P.bowl({ r: 0.16, color: 0xe9e4da, food: 0xd9b25a }), 0.3, 0.75, 0.25); put(S, P.bowl({ r: 0.13, color: 0x5a7a6a, food: 0x5f8f3a }), 0.3, 0.75, 0.7);
    for (const [dx, dz] of [[-0.3, -0.5], [-0.3, 0.0], [-0.3, 0.5], [0.3, -0.5], [0.3, 0.0], [0.3, 0.5]]) { put(S, plate(0.12), 0.3 + dx, 0.75, 0.4 + dz); put(S, P.drinkingGlass({ fill: 0.7 }), 0.3 + dx * 0.6, 0.75, 0.4 + dz + 0.14); }
  }
  // host stand and a sideboard with wine
  const host = grp('host', box(0.6, 1.1, 0.45, lam(0x4a3424), 0, 0.55, 0), box(0.66, 0.03, 0.5, lam(0x2f2118), 0, 1.115, 0));
  put(S, host, W - 0.9, 0, -0.2, -PI / 2);
  put(S, P.tablet({ on: night }), W - 0.9, 1.13, -0.2, -PI / 2);
  const side = F.consoleTable({ w: 1.4, h: 0.9, d: 0.45, wood: 'walnut' }); put(S, side, W - 0.25, 0, 2.0, -PI / 2);
  for (let i = 0; i < 6; i++) put(S, P.bottle({ kind: 'wine', color: [0x3a1a1e, 0x2a3a20, 0x4a1c22][i % 3] }), W - 0.25, 0.9, 1.5 + i * 0.18);
  // specials chalkboard and art
  const chalk = sign('TONIGHT\nRoast chicken, herb jus\nSalmon, lemon butter, fennel\nMarket tomato salad', 1.0, 1.0, { style: 'chalk', w: 512, h: 512, even: true });
  chalk.position.set(W - 0.015, 1.65, 0.9); chalk.rotation.y = -PI / 2; S.add(chalk);
  const nm = sign('BISTRO ROSSI', 1.4, 0.35, { style: 'brass', w: 512, h: 128 }); nm.position.set(0.0, 2.45, D - 0.015); nm.rotation.y = PI; S.add(nm);
  const a1 = F.wallArt({ kind: 'land1', w: 1.0 }); a1.position.set(-W + 0.015, 1.75, -1.1); a1.rotation.y = PI / 2; S.add(a1);
  const a2 = F.wallArt({ kind: 'abs1', w: 0.8 }); a2.position.set(-W + 0.015, 1.75, 1.3); a2.rotation.y = PI / 2; S.add(a2);
  const pl = F.plant({ kind: 'fiddle', seed: 4 }); put(S, pl, -W + 0.45, 0, -D + 0.45);
  const pl2 = F.plant({ kind: 'palm', seed: 6, h: 1.4 }); put(S, pl2, W - 0.45, 0, -D + 0.45);
  root.add(mergeByMaterial(S));
  const stations = {
    floor: st(1.6, 1.6, 0.0, -3.2),
    six: st(-0.7, -1.2, -0.3, -3.2),
    meal: st(0.3, 1.9, 0.3, -0.4),
    kitchenDoor: st(3.0, 2.9, -0.5, -1.5),
  };
  return { group: root, stations, ...lightOf(room), room, booths, tops };
}

// ======================================================================= rooftop herb garden
/** Rooftop over the bistro at night: planters, a potting bench with herb pots, string lights, the city around. */
export function buildRoof() {
  const root = new THREE.Group(); root.name = 'roof';
  const sk = OUT.sky({ time: 'night', seed: 4 }); root.add(sk.dome);
  root.add(OUT.backdrop({ type: 'city-skyline', time: 'night', seed: 5 }));
  const b = new OUT.Builder('roof');
  OUT.rooftopInto(b, 0, 0, { w: 9, d: 7 });
  OUT.acUnitInto(b, 2.8, -2.0, { ry: 0.0 });
  OUT.roofTankInto(b, -9.5, -13.0, { r: 1.6, h: 2.6, legs: 2.0 });
  for (let i = 0; i < 4; i++) OUT.planterInto(b, -3.2 + i * 1.4, 2.9, { w: 1.2, d: 0.5, h: 0.45, material: 'wood', plants: i % 2 ? 'flowers' : 'herbs', seed: 3 + i });
  for (let i = 0; i < 3; i++) OUT.planterInto(b, -4.0, -2.4 + i * 1.3, { w: 1.2, d: 0.5, h: 0.45, material: 'wood', plants: 'herbs', seed: 9 + i, ry: PI / 2 });
  OUT.stringLightsInto(b, 0, 0, { points: [[-4.4, 2.7, 3.4], [-1.0, 2.6, -1.6], [4.4, 2.7, 3.4]], lit: true, sag: 0.4 });
  OUT.stringLightsInto(b, 0, 0, { points: [[-4.4, 2.7, -3.4], [-1.0, 2.6, -1.6]], lit: true, sag: 0.3 });
  root.add(b.build('roof'));
  const S = new THREE.Group();
  for (const [x, z] of [[-4.4, 3.4], [4.4, 3.4], [-4.4, -3.4]]) put(S, cyl(0.03, 0.03, 2.7, lam(0x3a3a3a), 0, 1.35, 0, 8), x, 0, z);
  // potting bench with herb pots (the find task)
  const bench = F.workbench({ w: 1.6, h: 0.86, vise: false, wood: 'pine' }); put(S, bench, -0.8, 0, -1.2);
  const lantern = P.lantern({ lit: true }); put(S, lantern, -1.45, 0.86, -1.32);
  put(S, P.bucket({ color: 0x6a7a5a, fill: 0.5, fillColor: 0x5a4a38 }), 0.25, 0, -1.05);
  put(S, P.workGloves({ color: 0x7a6a4a }), -0.15, 0.86, -1.42, 0.3);
  const chairs = [F.foldingChair({ color: 0x4a5a4a }), F.foldingChair({ color: 0x4a5a4a })];
  put(S, chairs[0], 1.6, 0, 1.2, -0.6); put(S, chairs[1], 2.4, 0, 1.0, -1.2);
  root.add(mergeByMaterial(S));
  const pot = (herb, seed, x, z, size = 0.2) => { const g = OUT.herbPot({ herb, seed, size }); g.position.set(x, 0.86, z); g.userData.dynamic = true; root.add(g); return g; };
  const herbs = {
    basil: pot('basil', 3, -1.3, -1.1), thyme: pot('thyme', 4, -0.55, -1.0), rosemary: pot('rosemary', 5, -0.05, -1.2, 0.24),
    mint: pot('mint', 6, -0.95, -1.35, 0.18), parsley: pot('parsley', 7, -0.3, -1.38, 0.18),
  };
  // a basket for the snipped herbs
  const basket = crate(0.3, 0.22, 0.09); basket.userData.dynamic = true; put(root, basket, -0.8, 0.86, -0.92);
  // soft warm fill from the string lights (one small point light)
  const pl = new THREE.PointLight(0xffc98a, 1.6, 7, 1.6); pl.position.set(-0.8, 2.1, -0.4); root.add(pl);
  const stations = { garden: st(-0.8, 0.1, -0.8, -1.4), edge: st(1.0, 1.6, -2.0, -6.0) };
  const light = { ...sk.light, hemiIntensity: Math.max(0.55, sk.light.hemiIntensity || 0.4) };
  return { group: root, stations, light, background: sk.background, fog: sk.fog, sky: sk, herbs, basket };
}

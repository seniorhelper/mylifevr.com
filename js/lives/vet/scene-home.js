// Hannah's bungalow: a small living room and kitchen, lived in by one vet and one dog.
// Built twice (morning and night), because window views are fixed per time of day.
import * as THREE from '../../three.js';
import { mergeByMaterial } from '../../kit/util.js';
import { floorplan } from '../../kit/room.js';
import * as F from '../../kit/furniture.js';
import * as P from '../../kit/props.js';
import { PI, box, cyl, lam, pho, st, canvasPlane, font, speckle } from './common.js';

export function buildHome({ time = 'day' } = {}) {
  const night = time === 'night';
  const root = new THREE.Group(); root.name = 'home-' + time;
  // living room at the origin, kitchen to the west through a wide cased opening
  const LW = 5.0, LD = 4.4, KW = 3.8, KD = 3.4;
  const KX = -(LW / 2 + 0.12 + KW / 2), KZ = -0.5;
  const plan = floorplan({
    time, seed: 71, name: 'bungalow',
    rooms: [
      { id: 'living', preset: 'living-room', at: [0, 0], w: LW, d: LD, walls: 'paint:#e6dfd0', lightsOn: night,
        openings: [{ wall: 'n', type: 'picture-window', x: 0.2, w: 2.2, h: 1.45, sill: 0.6 }, { wall: 'e', type: 'window', x: 0.2 },
          { wall: 's', type: 'door', x: 1.5, door: { style: 'exterior', swing: 'in-right' }, exterior: true, view: 'none' }] },
      { id: 'kitchen', preset: 'kitchen', at: [KX, KZ], w: KW, d: KD, walls: 'paint:#dfe5da', lightsOn: night,
        openings: [{ wall: 'n', type: 'window', x: KX + 0.2, w: 1.1, h: 1.0, sill: 1.07, style: 'slider' }] },
    ],
    links: [{ a: 'living', b: 'kitchen', type: 'opening', w: 1.5 }],
  });
  root.add(plan.group);
  const S = new THREE.Group();
  // ---- living room: sofa under the picture window, TV across, Juniper's bed by the armchair
  const liv = F.livingSet({ w: LW - 0.3, d: LD - 0.2, seed: 14, walls: false, color: 'sage', chairColor: 'tan', rug: 'stripe', lampsOn: night, tvOn: night });
  S.add(liv.group);
  const it = liv.group.userData.items;
  if (it.bookshelf) { it.bookshelf.position.set(LW / 2 - 0.2, 0, 0.9); }
  if (it.plant) it.plant.position.set(LW / 2 - 0.4, 0, -LD / 2 + 0.45);
  if (it.armchair) it.armchair.position.set(-1.7, 0, 0.9);
  const dogBed = P.dogBed({ color: 'sage' }); dogBed.position.set(-1.45, 0, -0.65); dogBed.rotation.y = 0.4; S.add(dogBed);
  const toy = P.chewToy(); toy.position.set(-0.9, 0.01, -0.2); toy.rotation.y = 1.1; S.add(toy);
  const ball = P.tennisBall(); ball.position.set(0.95, 0.035, 0.85); S.add(ball);
  // a framed photo of Hannah's graduation and two pet portraits over the sofa
  const gal = F.galleryWall({ w: 1.2, seed: 8 }); gal.position.set(-1.75, 1.55, -LD / 2 + 0.01); S.add(gal);
  // leash hook and leash by the front door, running shoes on a mat
  const hook = box(0.3, 0.06, 0.03, lam(0x5a4632), 1.5 + 0.75, 1.45, LD / 2 - 0.02); S.add(hook);
  const leash = P.leash({ color: 0x2f6b8a }); leash.rotation.x = PI / 2; leash.position.set(2.25, 1.27, LD / 2 - 0.05); S.add(leash);
  const mat = box(0.8, 0.012, 0.5, lam(0x55483c), 1.5, 0.006, LD / 2 - 0.45); S.add(mat);
  for (const s of [-1, 1]) { const sh = shoe(); sh.position.set(1.32 + s * 0.08, 0.012, LD / 2 - 0.42); sh.rotation.y = 0.15 * s; S.add(sh); }
  // vet books on the coffee table and a blanket on the sofa arm
  for (let i = 0; i < 3; i++) { const b = P.book({ color: [0x2f4f6f, 0x7a3a2e, 0x3e5a3a][i], w: 0.2, d: 0.27, t: 0.035, seed: i + 2 }); b.position.set(-0.15 + i * 0.01, 0.43 + i * 0.035, 0.05); b.rotation.y = 0.2 - i * 0.15; S.add(b); }
  const mugL = P.mug({ color: 0x7a68a8 }); mugL.position.set(0.3, 0.43, 0.15); S.add(mugL);
  // ---- kitchen: counters on the north wall, a two-person table, the dog bowls
  const kr = F.kitchenRun({ length: 3.2, fridge: 'right', dishwasher: false, cabinet: 0xd8d2c0, counter: 'butcher', microwave: false, hood: true, seed: 31 });
  kr.position.set(KX - 0.1, 0, KZ - KD / 2 + 0.33); S.add(kr);
  const tbl = F.diningTable({ seats: 2, wood: 'oak', round: true }); tbl.position.set(KX + 0.45, 0, KZ + 0.55); S.add(tbl);
  for (const [dx, dz, ry] of [[-0.55, 0, PI / 2], [0.55, 0, -PI / 2]]) { const c = F.diningChair({ wood: 'oak' }); c.position.set(KX + 0.45 + dx, 0, KZ + 0.55 + dz); c.rotation.y = ry; S.add(c); }
  const T = { x: KX + 0.45, z: KZ + 0.55, y: 0.75 };
  const laptop = P.laptop({ on: true }); laptop.position.set(T.x + 0.05, T.y, T.z - 0.12); laptop.rotation.y = PI * 0.95; S.add(laptop);
  const mug = P.mug({ color: 0x7a68a8 }); mug.position.set(T.x + 0.25, T.y, T.z + 0.15); S.add(mug);
  const bowlA = P.petBowl({ color: 0x8a9aa6, food: true }); bowlA.position.set(KX + 1.25, 0, KZ - KD / 2 + 0.95); S.add(bowlA);
  const bowlB = P.petBowl({ color: 0x8a9aa6, food: false }); bowlB.position.set(KX + 1.5, 0, KZ - KD / 2 + 0.95); S.add(bowlB);
  const bowlMat = box(0.6, 0.008, 0.32, lam(0x4a5a64), KX + 1.38, 0.004, KZ - KD / 2 + 0.95); S.add(bowlMat);
  const kibble = P.kibbleBag(); kibble.position.set(KX - 1.62, 0, KZ - KD / 2 + 0.85); kibble.rotation.y = 0.5; S.add(kibble);
  const cm = P.coffeeMaker(); cm.position.set(KX - 1.0, 0.92, KZ - KD / 2 + 0.2); S.add(cm);
  const fb = P.bowl({ color: 0xe9e2d2, r: 0.1 }); fb.position.set(KX - 0.55, 0.92, KZ - KD / 2 + 0.25); S.add(fb);
  for (let i = 0; i < 3; i++) { const f = P.fruit(); f.position.set(KX - 0.57 + i * 0.03, 0.95 + (i === 1 ? 0.02 : 0), KZ - KD / 2 + 0.25 + (i - 1) * 0.03); S.add(f); }
  // fridge door: a clinic magnet calendar and a drawing (paper)
  const note = canvasPlane('fridge-note', 0.18, 0.24, 128, 256, (c, w, h) => { c.fillStyle = '#f7f3e8'; c.fillRect(0, 0, w, h); speckle(c, w, h, 4, 300, 0.1); c.strokeStyle = '#5b7a99'; c.lineWidth = 3; for (let y = 60; y < h; y += 26) { c.beginPath(); c.moveTo(12, y); c.lineTo(w - 12, y); c.stroke(); } c.fillStyle = '#2b3440'; c.font = font(20); c.fillText('Juniper', 14, 40); c.font = font(16, 500); c.fillText('heartworm pill', 14, 82); c.fillText('1st of month', 14, 108); });
  note.position.set(KX - 0.1 + 1.6 - 0.45, 1.35, KZ - KD / 2 + 0.33 + 0.38); S.add(note);
  root.add(mergeByMaterial(S));
  const stations = {
    kitchen: st(KX + 0.55, KZ + 1.35, KX + 1.2, KZ - 0.9, -0.3),
    living: st(0.6, 1.3, -0.9, -0.7, -0.22),
    door: st(1.2, 1.2, 1.9, LD / 2, -0.15),
    sofa: st(0.3, -1.25, 0.3, 2.0, -0.14),
    entry: st(1.4, 1.65, -0.5, -0.8, -0.22),
  };
  const spots = {
    bowls: [KX + 1.38, KZ - KD / 2 + 1.35], table: T, dogBed: [-1.45, -0.65], door: [1.6, LD / 2 - 0.9],
    sofaSeat: [0.55, -LD / 2 + 0.75], tvFront: [0, 0.7],
  };
  const light = night ? { ...plan.lightInfo.light } : plan.lightInfo.light;
  return { group: root, plan, liv, stations, spots, light, background: plan.lightInfo.background };
}

function shoe() {
  const g = new THREE.Group();
  g.add(box(0.1, 0.05, 0.27, lam(0x3e5f86), 0, 0.03, 0), box(0.105, 0.02, 0.28, lam(0xe7e4dc), 0, 0.01, 0));
  g.add(cyl(0.04, 0.045, 0.05, lam(0x3e5f86), 0, 0.06, -0.07, 10));
  return g;
}
void pho;

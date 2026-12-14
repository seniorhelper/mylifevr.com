// Electrician life: Andre and Tasha's apartment (living room + kitchen). A day copy for the mornings and a night copy
// (window views are fixed per time of day). Jalen's circuits worksheet sits on the kitchen table.
import * as THREE from '../../three.js';
import { mergeByMaterial, canvasTexture } from '../../kit/util.js';
import { floorplan } from '../../kit/room.js';
import * as F from '../../kit/furniture.js';
import * as P from '../../kit/props.js';
import { PI, st, box, grp, lam, FONT } from './common.js';

/** Jalen's worksheet: a series loop and a parallel circuit, hand-drawn style. */
const worksheetTex = () => canvasTexture('el-worksheet', (c, w, h) => {
  c.fillStyle = '#f7f6f0'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#26323e'; c.font = FONT(30, 760); c.textAlign = 'left'; c.fillText('Physical Science: Circuits', 26, 48);
  c.font = FONT(20, 500); c.fillText('Name: Jalen W.', 26, 82);
  c.strokeStyle = '#26323e'; c.lineWidth = 4;
  const bulb = (x, y) => { c.beginPath(); c.arc(x, y, 16, 0, PI * 2); c.stroke(); c.beginPath(); c.moveTo(x - 10, y - 10); c.lineTo(x + 10, y + 10); c.moveTo(x + 10, y - 10); c.lineTo(x - 10, y + 10); c.stroke(); };
  // series
  c.font = FONT(22, 700); c.fillText('1. Series', 26, 132);
  c.strokeRect(60, 160, 360, 120); bulb(160, 160); bulb(320, 160);
  c.fillStyle = '#f7f6f0'; c.fillRect(225, 266, 30, 28); c.fillStyle = '#26323e'; c.fillRect(229, 262, 4, 36); c.fillRect(243, 270, 4, 20);
  // parallel
  c.fillText('2. Parallel', 26, 340);
  c.strokeRect(60, 370, 360, 120); c.beginPath(); c.moveTo(240, 370); c.lineTo(240, 490); c.stroke(); bulb(150, 430); bulb(330, 430);
  c.fillStyle = '#f7f6f0'; c.fillRect(55, 415, 14, 30); c.fillStyle = '#26323e'; c.fillRect(48, 428, 28, 4); c.fillRect(54, 438, 16, 4);
  c.font = FONT(19, 500); c.fillText('If one bulb burns out, what happens to the other?', 26, h - 50);
  c.fillStyle = 'rgba(40,70,140,0.9)'; c.font = 'italic 600 20px system-ui, sans-serif'; c.fillText('series: both go out  /  parallel: ...?', 40, h - 20);
}, { w: 512, h: 1024, wrap: false });

export function buildHome(ctx, { time = 'day' } = {}) {
  const night = time === 'night';
  const root = new THREE.Group(); root.name = 'apt-' + time;
  const KX = 5.4 / 2 + 0.12 + 4.2 / 2, KZ = -0.5;
  const home = floorplan({
    time, seed: 44,
    rooms: [
      { id: 'living', preset: 'living-room', at: [0, 0], walls: 'paint:#d9dfe0', lightsOn: night,
        openings: [{ wall: 'n', type: 'picture-window', x: -0.6 }, { wall: 's', type: 'door', x: 1.8, door: { style: 'exterior', open: 0 } }] },
      { id: 'kitchen', preset: 'kitchen', at: [KX, KZ], walls: 'paint:#efe3cf', lightsOn: night,
        openings: [{ wall: 'n', type: 'window', x: 0.4, w: 1.0, h: 0.95, sill: 1.1, style: 'slider' }] },
    ],
    links: [{ a: 'living', b: 'kitchen', type: 'opening', w: 1.6 }],
  });
  root.add(home.group);
  const s = new THREE.Group();
  const liv = F.livingSet({ w: 5.0, d: 4.2, seed: 9, walls: false, color: 'charcoal', chairColor: 'mustard', tvOn: night, lampsOn: night });
  liv.group.position.set(0, 0, 0.1); s.add(liv.group);
  { const bs = liv.group.userData.items.bookshelf; if (bs) bs.position.z = 1.35; }
  const kr = F.kitchenRun({ length: 3.4, fridge: 'right', dishwasher: true, cabinet: 'navy', counter: 'quartz', microwave: false, seed: 5 });
  kr.position.set(KX - 0.2, 0, KZ - 1.8 + 0.33); s.add(kr);
  // round table with three chairs (homework table)
  const T = { x: KX + 0.45, z: KZ + 0.6, y: 0.75 };
  const tbl = F.diningTable({ seats: 4, wood: 'walnut', round: true }); tbl.position.set(T.x, 0, T.z); s.add(tbl);
  const chairs = [];
  for (const [dx, dz, ry] of [[0, 0.62, PI], [-0.62, 0, PI / 2], [0.62, 0, -PI / 2]]) { const c = F.diningChair({ wood: 'walnut' }); c.position.set(T.x + dx, 0, T.z + dz); c.rotation.y = ry; s.add(c); chairs.push(c); }
  // the worksheet, a textbook, pencils; coffee and breakfast on the counter
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.42), lam(0xffffff, { map: worksheetTex() })); ws.rotation.set(-PI / 2, 0, 0.12); ws.position.set(T.x - 0.02, T.y + 0.004, T.z + 0.2); s.add(ws);
  const bk = P.book({ seed: 7, open: false }); bk.position.set(T.x + 0.3, T.y, T.z + 0.05); bk.rotation.y = 0.4; s.add(bk);
  const pc = P.pencil(); pc.position.set(T.x + 0.12, T.y + 0.004, T.z + 0.26); pc.rotation.y = 1.1; s.add(pc);
  const nb = P.notebook({ seed: 3 }); nb.position.set(T.x - 0.3, T.y, T.z - 0.12); nb.rotation.y = -0.3; s.add(nb);
  const cm = P.coffeeMaker(); cm.position.set(KX - 1.62, 0.92, KZ - 1.55); s.add(cm);
  const m1 = P.mug({ color: 0xc9603c }); m1.position.set(KX - 1.36, 0.92, KZ - 1.4); s.add(m1);
  const m2 = P.mug({ color: 0x3b5b7a }); m2.position.set(T.x - 0.25, T.y, T.z + 0.32); s.add(m2);
  const bowl = P.bowl({ color: 0xf2efe6 }); bowl.position.set(T.x + 0.2, T.y, T.z - 0.28); s.add(bowl);
  const cereal = P.cerealBox({ seed: 5 }); cereal.position.set(T.x + 0.05, T.y, T.z - 0.38); s.add(cereal);
  const fruit = P.fruit({ kind: 'apple' }); fruit.position.set(KX - 0.6, 0.92, KZ - 1.45); s.add(fruit);
  // a school backpack by Andre's work boots at the door, framed photos
  const boots = grp('boots');
  for (const dx of [-0.07, 0.07]) boots.add(box(0.1, 0.16, 0.28, lam(0x6b4a2b), dx, 0.08, 0));
  boots.position.set(1.0, 0, 2.05); boots.rotation.y = 0.3; s.add(boots);
  const art = F.wallArt({ kind: 'photo2', w: 0.5, seed: 8 }); art.position.set(KX + 2.06, 1.5, KZ + 0.4); art.rotation.y = -PI / 2; s.add(art);
  const clock = F.wallClock({ hour: night ? 9 : 6, minute: night ? 40 : 20 }); clock.position.set(KX + 0.9, 2.05, KZ - 1.8 + 0.01); s.add(clock);
  const ctrl = grp('controller', box(0.15, 0.03, 0.09, lam(0x23262a), 0, 0.015, 0)); ctrl.position.set(-0.1, 0.42, 0.35); s.add(ctrl);
  root.add(mergeByMaterial(s));
  const sofa = liv.group.userData.stations && liv.group.userData.stations.sofa;
  const stations = {
    kitchen: st(KX - 1.25, 0, KZ + 1.45, KX + 0.35, KZ - 0.2, -0.2),
    table: st(T.x - 1.3, 0, T.z + 0.55, T.x, T.z - 0.25, -0.36),
    living: st(-1.55, 0, 1.55, -0.6, -0.9, -0.16),
  };
  // facing the sofa from just past the coffee table, close enough that two people on it sit either side of the dialogue panel
  if (sofa) {
    const y = sofa.yaw, fx = -Math.sin(y), fz = -Math.cos(y);
    stations.couch = st(sofa.pos[0] + fx * 1.75, 0, sofa.pos[2] + fz * 1.75, sofa.pos[0], sofa.pos[2], -0.24);
  }
  const spots = {
    counter: [KX - 1.0, KZ - 1.05, 0], kidChair: [T.x, T.z + 0.62, PI], sideChair: [T.x + 0.62, T.z, -PI / 2],
    sofa: sofa ? [sofa.pos[0], sofa.pos[2], sofa.yaw + PI] : [0, -1.1, 0],
    sofaRight: sofa ? [Math.cos(sofa.yaw), -Math.sin(sofa.yaw)] : [1, 0],
  };
  const light = Object.assign({}, home.lightInfo.light);
  return { group: root, stations, spots, T, chairs, light, background: home.lightInfo.background, KX, KZ };
}

// The Okafor family home: an open kitchen with a table and a living room. Built once per time of day
// (window views are fixed per time). 'day' is the 6:30 AM kitchen and the Day 2 homecoming; 'night' is the video call.
import * as THREE from '../../three.js';
import { floorplan } from '../../kit/room.js';
import * as F from '../../kit/furniture.js';
import * as P from '../../kit/props.js';
import { V, PI, lam, box, grp, station, mergeByMaterial } from './common.js';

export function buildHome({ time = 'day' } = {}) {
  const root = grp('home-' + time);
  const KX = 5.4 / 2 + 0.12 + 4.2 / 2, KZ = -0.5;
  const night = time === 'night';
  const home = floorplan({
    time, seed: 44,
    rooms: [
      { id: 'living', preset: 'living-room', at: [0, 0], walls: 'paint:#e4ddcf', lightsOn: night || time === 'dusk' },
      { id: 'kitchen', preset: 'kitchen', at: [KX, KZ], walls: 'paint:#ece5d6', lightsOn: true,
        openings: [{ wall: 'n', type: 'window', x: 0.2, w: 1.1, h: 1.0, sill: 1.07, style: 'slider' }] },
    ],
    links: [{ a: 'living', b: 'kitchen', type: 'opening', w: 1.5 }],
  });
  root.add(home.group);
  const S = grp('home-statics');
  const liv = F.livingSet({ w: 5.0, d: 4.2, seed: 9, walls: false, tvOn: false, lampsOn: night, color: 'navy', chairColor: 'tan' });
  liv.group.position.set(0, 0, 0.1); S.add(liv.group);
  { const bs = liv.group.userData.items.bookshelf; if (bs) bs.position.z = 1.35; }
  const kr = F.kitchenRun({ length: 3.4, fridge: 'right', dishwasher: true, cabinet: 0x9aa9b8, counter: 'butcher', microwave: false, seed: 14 });
  kr.position.set(KX - 0.2, 0, KZ - 1.8 + 0.33); S.add(kr);
  const T = { x: KX + 0.4, z: KZ + 0.55, y: 0.76 };
  const tbl = F.diningTable({ seats: 4, wood: 'oak' }); tbl.position.set(T.x, 0, T.z); S.add(tbl);
  const chairs = [];
  for (const [dx, dz, ry] of [[0, -0.62, 0], [0, 0.62, PI], [0.85, 0, -PI / 2]]) { const c = F.diningChair({ wood: 'oak' }); c.position.set(T.x + dx, 0, T.z + dz); c.rotation.y = ry; S.add(c); chairs.push(c); }
  if (!night) {
    // breakfast: eggs and toast, coffee, Theo's physics worksheet and a pencil
    for (const [dx, dz] of [[0, -0.3], [0, 0.3], [0.45, 0]]) { const p = P.plate({ color: 0xf2efe6 }); p.position.set(T.x + dx, T.y, T.z + dz); S.add(p); }
    const mug = P.mug({ color: 0x2f4f6f }); mug.position.set(T.x - 0.3, T.y, T.z - 0.12); S.add(mug);
    const mug2 = P.mug({ color: 0xb8563c }); mug2.position.set(T.x + 0.3, T.y, T.z + 0.32); S.add(mug2);
    const nb = P.notebook({ color: 0xe9e3d3 }); nb.position.set(T.x - 0.18, T.y, T.z + 0.3); nb.rotation.y = 0.3; S.add(nb);
    const pen = P.pencil(); pen.position.set(T.x - 0.05, T.y + 0.012, T.z + 0.34); pen.rotation.y = 0.9; S.add(pen);
    const juice = P.milkJug(); juice.position.set(T.x + 0.25, T.y, T.z - 0.05); S.add(juice);
  }
  const cm = P.coffeeMaker(); cm.position.set(KX - 1.4, 0.92, KZ - 1.55); S.add(cm);
  const toaster = P.toaster(); toaster.position.set(KX - 0.95, 0.92, KZ - 1.5); S.add(toaster);
  // the captain's roller bag and flight bag by the front door, a framed photo of the family, a model plane on the shelf
  const bag = grp('rollerBag', box(0.38, 0.55, 0.24, lam(0x24272b), 0, 0.33, 0), box(0.3, 0.02, 0.02, lam(0x8d939a), 0, 0.98, -0.08), box(0.02, 0.38, 0.02, lam(0x8d939a), -0.12, 0.79, -0.08), box(0.02, 0.38, 0.02, lam(0x8d939a), 0.12, 0.79, -0.08));
  bag.position.set(2.0, 0, 1.9); bag.rotation.y = -0.4; if (!night) S.add(bag);
  const fbag = box(0.42, 0.3, 0.2, lam(0x1f1f21), 2.5, 0.15, 1.75); if (!night) S.add(fbag);
  const art = F.wallArt({ kind: 'photo1', w: 0.5, seed: 7 }); art.position.set(KX + 2.06, 1.5, KZ + 0.4); art.rotation.y = -PI / 2; S.add(art);
  const plane = grp('modelPlane', box(0.34, 0.05, 0.05, lam(0xf2f2f2), 0, 0, 0), box(0.06, 0.012, 0.34, lam(0xf2f2f2), 0.02, 0, 0), box(0.05, 0.09, 0.012, lam(0x2f5d8a), -0.15, 0.05, 0));
  plane.position.set(-2.3, 1.28, 1.2); plane.rotation.y = 0.6; S.add(plane);
  if (night) { const lap = P.laptop({ on: true }); lap.position.set(0, 0.42, 0.25); lap.rotation.y = PI; S.add(lap); }
  root.add(mergeByMaterial(S));
  const stations = {
    kitchen: station(KX - 1.25, 0, KZ + 1.45, T.x, T.z - 0.1, -0.2),
    door: station(1.2, 0, 1.4, 2.4, 0.2, -0.12),
    living: station(-1.2, 0, 1.5, 0.2, -1.4, -0.15),
    // the video call: the view from the laptop on the coffee table toward the sofa
    call: station(0.15, 0, 0.95, 0, -1.7, -0.1),
  };
  const spots = {
    momCounter: [KX - 0.9, KZ - 1.05, 0],
    chairN: [T.x, T.z - 0.62, 0], chairS: [T.x, T.z + 0.62, PI], chairE: [T.x + 0.85, T.z, -PI / 2],
    sofa: liv.group.userData.stations ? liv.group.userData.stations.sofa : null,
    T,
  };
  return { group: root, home, liv, stations, spots, light: home.lightInfo.light, background: home.lightInfo.background };
}
void V;

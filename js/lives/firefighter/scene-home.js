// The Reed family's home (morning kitchen + living room) and the burning house's interior on Maple Street.
import * as THREE from '../../three.js';
import { mergeByMaterial } from '../../kit/util.js';
import { floorplan } from '../../kit/room.js';
import * as F from '../../kit/furniture.js';
import * as P from '../../kit/props.js';
import * as OUT from '../../kit/outdoor.js';
import { V, box, cyl, sph, dyn, lam, basic, hoseLine } from './common.js';
import { st } from './scene-station.js';

const PI = Math.PI;

// ======================================================================= home
export function buildHome({ time = 'day' } = {}) {
  const root = new THREE.Group(); root.name = 'home-' + time;
  const KX = 5.4 / 2 + 0.12 + 4.2 / 2, KZ = -0.5;
  const home = floorplan({
    time, seed: 21,
    rooms: [
      { id: 'living', preset: 'living-room', at: [0, 0] },
      { id: 'kitchen', preset: 'kitchen', at: [KX, KZ], walls: 'paint:#efe6d2',
        openings: [{ wall: 'n', type: 'window', x: 0.2, w: 1.1, h: 1.0, sill: 1.07, style: 'slider' }] },
    ],
    links: [{ a: 'living', b: 'kitchen', type: 'opening', w: 1.5 }],
  });
  root.add(home.group);
  const statics = new THREE.Group();
  // living room furniture (open side faces +Z, sofa against the back)
  const liv = F.livingSet({ w: 5.0, d: 4.2, seed: 3, walls: false, tvOn: false, lampsOn: true });
  liv.group.position.set(0, 0, 0.1); statics.add(liv.group);
  { const bs = liv.group.userData.items.bookshelf; if (bs) bs.position.z = 1.35; }   // keep the kitchen opening clear
  // kitchen: counters along the north wall, a small table with three chairs
  const kr = F.kitchenRun({ length: 3.4, fridge: 'right', dishwasher: true, cabinet: 0x9fae96, counter: 'butcher', microwave: false, seed: 8 });
  kr.position.set(KX - 0.2, 0, KZ - 1.8 + 0.33); statics.add(kr);
  const tbl = F.diningTable({ seats: 4, wood: 'oak' }); tbl.position.set(KX + 0.4, 0, KZ + 0.55); statics.add(tbl);
  const chairs = [];
  for (const [dx, dz, ry] of [[0, -0.62, 0], [0, 0.62, PI], [0.85, 0, -PI / 2]]) { const c = F.diningChair({ wood: 'oak' }); c.position.set(KX + 0.4 + dx, 0, KZ + 0.55 + dz); c.rotation.y = ry; statics.add(c); chairs.push(c); }
  // breakfast things
  const T = { x: KX + 0.4, z: KZ + 0.55, y: 0.76 };
  const bowl = P.bowl({ color: 0xf2efe6 }); bowl.position.set(T.x, T.y, T.z + 0.3); statics.add(bowl);
  const cereal = P.cerealBox({ seed: 2 }); cereal.position.set(T.x + 0.35, T.y, T.z + 0.05); statics.add(cereal);
  const milk = P.milkJug(); milk.position.set(T.x - 0.3, T.y, T.z + 0.05); statics.add(milk);
  const mug = P.mug({ color: 0x3b5b7a }); mug.position.set(T.x - 0.15, T.y, T.z - 0.25); statics.add(mug);
  const cm = P.coffeeMaker(); cm.position.set(KX - 1.4, 0.92, KZ - 1.55); statics.add(cm);
  const toaster = P.toaster(); toaster.position.set(KX - 0.95, 0.92, KZ - 1.5); statics.add(toaster);
  // lunch-making on the counter: cutting board, bread, a paper bag and a sticky note
  const bag = new THREE.Group();
  bag.add(box(0.15, 0.24, 0.09, lam(0xb98d5a), 0, 0.12, 0));
  const note = box(0.07, 0.07, 0.002, lam(0xf3e27a), 0, 0.14, 0.046); bag.add(note);
  bag.position.set(T.x - 0.42, T.y, T.z + 0.22); bag.rotation.y = 0.5; statics.add(bag);
  // a school backpack by the table, family photo on the wall, a kid's drawing of a fire truck
  const art = F.wallArt({ kind: 'photo1', w: 0.5, seed: 4 }); art.position.set(KX + 2.06, 1.5, KZ + 0.4); art.rotation.y = -PI / 2; statics.add(art);
  const putter = P.golfClub({ kind: 'putter' }); putter.position.set(-2.4, 0.02, 2.0); putter.rotation.set(0, 0.4, 0.06); statics.add(putter);
  root.add(mergeByMaterial(statics));
  const stations = {
    kitchen: st(KX - 1.2, KZ + 1.35, KX + 0.4, KZ - 0.3, -0.18),
    living: st(-1.6, 1.4, -1.18, -1.57, -0.15),
    door: st(-0.4, 1.7, 2.0, 0.2, -0.12),
  };
  const spots = { kidChair: [T.x, T.z + 0.62, PI], momCounter: [KX - 0.9, KZ - 1.05, 0], tableSide: [T.x + 0.85, T.z, -PI / 2],
    sofa: liv.group.userData.stations ? liv.group.userData.stations.sofa : null };
  return { group: root, home, liv, stations, spots, T, light: home.lightInfo.light, background: home.lightInfo.background };
}

// ======================================================================= inside the burning house
export function buildInside() {
  const root = new THREE.Group(); root.name = 'inside';
  const KX = 5.4 / 2 + 0.12 + 4.2 / 2, KZ = -0.5;
  const plan = floorplan({
    time: 'dusk', seed: 33,
    rooms: [
      { id: 'living', preset: 'living-room', at: [0, 0], lightsOn: false,
        openings: [{ wall: 'n', type: 'picture-window', x: 0.4 }, { wall: 's', type: 'door', x: 1.6, door: { style: 'exterior', open: 0.85 } }] },
      { id: 'kitchen', preset: 'kitchen', at: [KX, KZ], lightsOn: false },
    ],
    links: [{ a: 'living', b: 'kitchen', type: 'opening', w: 1.5 }],
  });
  root.add(plan.group);
  const statics = new THREE.Group();
  const liv = F.livingSet({ w: 5.0, d: 4.2, seed: 11, walls: false, tvOn: false, lampsOn: false, color: 'tan' });
  statics.add(liv.group);
  { const bs = liv.group.userData.items.bookshelf; if (bs) bs.position.z = 1.35; }
  const kr = F.kitchenRun({ length: 3.4, fridge: 'left', dishwasher: true, cabinet: 'white', counter: 'laminate', microwave: true, seed: 12 });
  kr.position.set(KX + 0.2, 0, KZ - 1.8 + 0.33); statics.add(kr);
  const stoveL = kr.userData.anchors.stove; const stove = V(stoveL[0], stoveL[1], stoveL[2]).add(kr.position);
  const tbl = F.diningTable({ seats: 4, wood: 'walnut' }); tbl.position.set(KX - 1.15, 0, KZ + 0.95); statics.add(tbl);
  // soot on the wall and ceiling behind the range
  const soot = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.5), new THREE.MeshBasicMaterial({ color: 0x1a1612, transparent: true, opacity: 0.55, depthWrite: false }));
  soot.position.set(stove.x, 1.75, KZ - 1.8 + 0.01); statics.add(soot);
  root.add(mergeByMaterial(statics));
  // ---- the fire: on the range top (one PointLight), smoke rolling along the ceiling ----
  const fire = OUT.fireGlow({ x: stove.x, y: stove.y + 0.05, z: stove.z, size: 0.95, light: true, smoke: false, seed: 4 });
  root.add(fire.group);
  const smoke = OUT.smoke({ x: stove.x, y: stove.y + 0.5, z: stove.z, count: 26, height: 1.4, spread: 1.6, wind: [-0.5, 0.25], dark: true, alpha: 0.42, seed: 5 });
  root.add(smoke.group);
  const steam = OUT.steam({ x: stove.x, y: stove.y + 0.15, z: stove.z, count: 18, spread: 0.35, height: 1.6, seed: 6 });
  steam.setIntensity(0); root.add(steam.group);
  // water from the nozzle (from is read live; the life points it every frame)
  const sprayFrom = [0, 0, 0];
  const spray = OUT.waterSpray({ from: sprayFrom, dir: [0, 0.1, -1], speed: 8.5, spread: 0.05, count: 110, mist: true, seed: 7 });
  spray.setIntensity(0); root.add(spray.group);
  // the hold target: the base of the fire, plus the search targets (invisible pick volumes over real things)
  const pickMat = new THREE.MeshBasicMaterial({ visible: false });
  const base = dyn('fireBase', new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), pickMat)); base.position.set(stove.x, stove.y + 0.06, stove.z); root.add(base);
  const proxy = (name, w, h, d, x, y, z) => { const g = dyn(name, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pickMat)); g.position.set(x, y, z); root.add(g); return g; };
  const search = {
    ceiling: proxy('ceilingAboveStove', 1.1, 0.2, 0.9, stove.x, 2.5, stove.z),
    wall: proxy('wallBehindRange', 1.0, 0.9, 0.2, stove.x, 1.55, KZ - 1.8 + 0.1),
    cabinet: proxy('cabinetAboveRange', 0.9, 0.6, 0.4, stove.x + 0.9, 1.75, KZ - 1.8 + 0.25),
  };
  const decoys = {
    table: proxy('table', 1.0, 0.8, 0.8, KX - 1.15, 0.4, KZ + 0.95),
    fridge: proxy('fridge', 0.9, 1.8, 0.7, KX + 0.2 - 1.7 + 0.45, 0.9, KZ - 1.8 + 0.4),
  };
  // the hose line comes in through the front door and ends at your feet
  const ent = V(1.6, 0.04, 2.45);
  const stations = {
    nozzle: st(stove.x - 0.9, stove.z + 2.25, stove.x, stove.z, -0.2),
    search: st(stove.x - 0.35, stove.z + 1.55, stove.x + 0.1, stove.z, 0.05),
  };
  const nz = stations.nozzle.pos;
  const hose = hoseLine([V(1.6, 0.04, 4.0), ent, V(1.9, 0.04, 1.6), V(nz[0] - 0.6, 0.04, nz[2] + 0.5), V(nz[0] - 0.05, 0.04, nz[2] + 0.2)]);
  root.add(hose);
  return { group: root, plan, stove, fire, smoke, steam, spray, sprayFrom, base, search, decoys, stations, KX, KZ,
    light: Object.assign({}, plan.lightInfo.light, { hemiIntensity: 0.55, sunIntensity: 0.35 }), background: 0x2a2624, fog: [0x3d3833, 1.5, 11] };
}

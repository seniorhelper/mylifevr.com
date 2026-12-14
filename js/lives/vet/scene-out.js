// Evening places: the creek trailhead (golden hour) and the county animal shelter's adoption room.
import * as THREE from '../../three.js';
import { mergeByMaterial } from '../../kit/util.js';
import { buildRoom } from '../../kit/room.js';
import { signTexture } from '../../kit/tex.js';
import * as OUT from '../../kit/outdoor.js';
import * as F from '../../kit/furniture.js';
import * as P from '../../kit/props.js';
import { PI, V, box, cyl, lam, pho, st, pickBall } from './common.js';

// =================================================================== trailhead
export function buildTrail() {
  const env = OUT.trailhead({ time: 'golden', seed: 9 });
  const root = new THREE.Group(); root.name = 'trail';
  root.add(env.group);
  const h = env.heightAt;
  // stepping stones across the creek, west of the footbridge (the creek runs along X at z = -12)
  const stones = [];
  const S = new THREE.Group();
  const sm = lam(0xb4ada0);
  const zs = [-10.55, -11.25, -11.95, -12.65, -13.35];
  zs.forEach((z, i) => {
    const x = -3.2 + (i % 2 ? 0.22 : -0.12), y = h(x, z) + 0.05;
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.14, 9), sm); s.scale.set(1, 1, 0.8); s.rotation.y = i; s.position.set(x, y, z); S.add(s);
    stones.push(V(x, y + 0.06, z));
  });
  root.add(mergeByMaterial(S));
  const creekY = h(-3, -12);
  const stations = {
    sign: { pos: env.stations[0].pos, yaw: env.stations[0].yaw, pitch: -0.12 },
    creek: { ...st(-2.75, -8.6, -3.1, -12.2, -0.38), pos: [-2.75, h(-2.75, -8.6), -8.6] },
  };
  return { group: root, env, stones, stations, creekY, update: (dt, t) => env.update(dt, t), light: env.light, background: env.background, fog: env.fog };
}

// =================================================================== shelter
export function buildShelter() {
  const root = new THREE.Group(); root.name = 'shelter';
  const W = 6.4, D = 5.2;
  const room = buildRoom({
    w: W, d: D, h: 2.9, floor: 'concrete-polished', walls: { all: 'cinder-block-cream', s: 'paint:#e4dfcf' }, ceiling: 'drop', trim: 'gray', seed: 47, time: 'dusk',
    baseboard: { style: 'cove', color: '#6a6c64' },
    openings: [{ wall: 's', type: 'door', x: 2.2, door: { style: 'flush-lite', swing: 'in-right' } }, { wall: 'e', type: 'window', x: 1.0, w: 1.2, h: 1.1, sill: 1.0, style: 'slider' }],
    ceilingLights: [{ type: 'troffer', x: -1.5, z: -0.8 }, { type: 'troffer', x: 1.5, z: -0.8 }, { type: 'troffer', x: 0, z: 1.4 }],
  });
  root.add(room.group);
  const S = new THREE.Group();
  // three kennel runs along the north wall: block dividers, steel gates with vertical bars
  const steel = pho(0xb8bdc1, 50, 0x666666), runD = 1.5, runW = 1.7;
  const runs = [];
  for (let i = 0; i < 3; i++) {
    const x = -runW + i * runW, z = -D / 2 + runD;
    S.add(box(0.12, 1.2, runD, lam(0xd9d2bf), x - runW / 2, 0.6, -D / 2 + runD / 2));
    // gate: frame + bars (spaced 9 cm, low contrast)
    S.add(box(runW - 0.1, 0.04, 0.04, steel, x, 1.4, z), box(runW - 0.1, 0.04, 0.04, steel, x, 0.06, z));
    for (let b = 0; b < 17; b++) S.add(cyl(0.008, 0.008, 1.34, steel, x - runW / 2 + 0.1 + b * 0.094, 0.73, z, 6));
    S.add(box(0.05, 1.44, 0.05, steel, x - runW / 2 + 0.06, 0.72, z), box(0.05, 1.44, 0.05, steel, x + runW / 2 - 0.06, 0.72, z));
    // bed, bowl, toy and a name card
    const bed = P.dogBed({ color: ['blue', 'rust', 'olive'][i] }); bed.position.set(x - 0.3, 0, -D / 2 + 0.55); S.add(bed);
    const bowl = P.petBowl({ food: false }); bowl.position.set(x + 0.5, 0, -D / 2 + 0.4); S.add(bowl);
    const card = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshBasicMaterial({ map: signTexture(['Clover', 'Duke', 'Maple'][i] + '\n' + ['Shy - go slow', 'Loves walks', 'Adopted!'][i], { style: 'paper', w: 256, h: 128 }), toneMapped: false }));
    card.position.set(x + 0.45, 1.25, z + 0.03); S.add(card);
    runs.push({ x, z, gateZ: z });
  }
  S.add(box(0.12, 1.2, runD, lam(0xd9d2bf), runW * 1.5, 0.6, -D / 2 + runD / 2));
  // cat condo tower and a bench on the east side, supplies on wire shelving
  const condo = new THREE.Group();
  for (let i = 0; i < 3; i++) condo.add(box(0.5, 0.04, 0.45, lam(0xb8a27c), 0, 0.45 + i * 0.45, 0), box(0.5, 0.45, 0.02, lam(0x9c8968), 0, 0.22 + i * 0.45, -0.22));
  condo.add(cyl(0.05, 0.05, 1.35, lam(0xc9b48a), 0.18, 0.67, 0.1, 10));
  condo.position.set(W / 2 - 0.4, 0, -0.2); condo.rotation.y = -PI / 2; S.add(condo);
  const bench = F.lockerBench({ w: 1.4, wood: 'maple' }); bench.position.set(0.6, 0, 0.9); S.add(bench);
  const shelf = F.wireShelving({ w: 1.0, shelves: 4 }); shelf.position.set(-W / 2 + 0.3, 0, 1.2); shelf.rotation.y = PI / 2; S.add(shelf);
  for (let i = 0; i < 4; i++) { const k = P.kibbleBag(); k.position.set(-W / 2 + 0.3, 0.02 + (i % 2) * 0.47, 0.9 + Math.floor(i / 2) * 0.5); k.rotation.y = PI / 2; S.add(k); }
  const leashRack = box(0.8, 0.06, 0.03, lam(0x5a4632), -1.2, 1.6, D / 2 - 0.02); S.add(leashRack);
  for (let i = 0; i < 4; i++) { const l = P.leash({ color: [0xb5342c, 0x2f6b8a, 0x3e5a3a, 0x8a6a2a][i] }); l.rotation.x = PI / 2; l.position.set(-1.5 + i * 0.2, 1.42, D / 2 - 0.05); S.add(l); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.35), new THREE.MeshBasicMaterial({ map: signTexture('Meet Your Match\nAdoption Room', { style: 'sign', w: 1024, h: 256 }), toneMapped: false }));
  sign.position.set(0, 2.25, -D / 2 + 0.012); S.add(sign);
  root.add(mergeByMaterial(S));
  // the shy dog's calm spot (hold target) and where she comes to
  const shy = { x: runs[0].x, bedZ: -D / 2 + 0.55, gateZ: runs[0].gateZ - 0.35 };
  const stations = {
    runs: st(runs[0].x + 0.15, runs[0].gateZ + 0.95, runs[0].x - 0.2, -D / 2 + 0.5, -0.45),
    room: st(1.2, 1.4, -0.5, -1.5, -0.15),
  };
  const calm = pickBall('shyDog', 0.18, shy.x - 0.3, 0.3, shy.bedZ); root.add(calm);
  return { group: root, room, runs, shy, calm, stations, condo: [W / 2 - 0.4, -0.2], light: room.lightInfo.light, background: room.lightInfo.background };
}
void box;

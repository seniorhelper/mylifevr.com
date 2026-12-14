// The layover: a hotel room (evening and night copies), the hotel gym, the street market downtown at dusk,
// and the hotel's late-night bistro.
import * as THREE from '../../three.js';
import { preset, buildRoom } from '../../kit/room.js';
import * as F from '../../kit/furniture.js';
import * as P from '../../kit/props.js';
import * as OUT from '../../kit/outdoor.js';
import { PI, lam, box, grp, station, mergeByMaterial } from './common.js';

const roller = () => grp('rollerBag', box(0.38, 0.55, 0.24, lam(0x24272b), 0, 0.33, 0), box(0.3, 0.02, 0.02, lam(0x8d939a), 0, 0.98, -0.08), box(0.02, 0.38, 0.02, lam(0x8d939a), -0.12, 0.79, -0.08), box(0.02, 0.38, 0.02, lam(0x8d939a), 0.12, 0.79, -0.08));

/** Hotel room 4.2 x 7.4: window (city) at the north wall, bed against the west wall, dresser and TV on the east wall. */
export function buildHotel({ time = 'dusk' } = {}) {
  const night = time === 'night';
  const room = preset('hotel-room', { time, seed: 5, lightsOn: true });
  const root = grp('hotel-' + time);
  root.add(room.group);
  const S = grp('hotel-statics');
  const bed = F.bed({ size: 'queen', bedding: 'white', wood: 'walnut', headboard: 'panel', sleptIn: false }); bed.position.set(-1.02, 0, 0.2); bed.rotation.y = PI / 2; S.add(bed);
  for (const dz of [-1.15, 1.15]) { const n = F.nightstand({ wood: 'walnut' }); n.position.set(-1.85, 0, 0.2 + dz); n.rotation.y = PI / 2; S.add(n);
    const l = F.tableLamp({ lit: true }); l.position.set(-1.85, 0.6, 0.2 + dz); S.add(l); }
  const dr = F.dresser({ w: 1.4, wood: 'walnut' }); dr.position.set(1.83, 0, 0.2); dr.rotation.y = -PI / 2; S.add(dr);
  const tv = F.tv({ size: 49, on: false }); tv.position.set(1.85, 0.86, 0.2); tv.rotation.y = -PI / 2; S.add(tv);
  const desk = F.desk({ w: 1.2, wood: 'walnut', drawers: false }); desk.position.set(1.75, 0, -2.4); desk.rotation.y = -PI / 2; S.add(desk);
  const chair = F.officeChair({}); chair.position.set(1.2, 0, -2.4); chair.rotation.y = PI / 2; S.add(chair);
  const lap = P.laptop({ on: true }); lap.position.set(1.72, 0.75, -2.4); lap.rotation.y = -PI / 2; S.add(lap);
  const arm = F.armchair({ color: 'sage' }); arm.position.set(-1.35, 0, -2.75); arm.rotation.y = 0.5; S.add(arm);
  const bag = roller(); bag.position.set(0.9, 0, 2.6); bag.rotation.y = 0.3; S.add(bag);
  const hat = grp('pilotCap', new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.07, 18), lam(0x1c2433)), box(0.2, 0.012, 0.09, lam(0x111111), 0, -0.03, 0.1));
  hat.position.set(1.83, 0.9, 0.75); S.add(hat);
  if (night) { const ph = P.smartphone({ on: false }); ph.position.set(-1.85, 0.6, 1.25); S.add(ph); }
  else { const wb = P.waterBottle(); wb.position.set(1.83, 0.86, -0.25); S.add(wb); }
  root.add(mergeByMaterial(S));
  const stations = {
    room: station(0.9, 0, 1.1, -0.9, -3.2, -0.12),
    bed: station(0.4, 0, 1.6, -1.6, -0.6, -0.22),
  };
  return { group: root, room, stations, light: room.lightInfo.light, background: room.lightInfo.background };
}

/** Hotel gym at night: two treadmills facing the window, a bike, a dumbbell rack and a mirror wall. */
export function buildGym() {
  const room = buildRoom({ w: 6.0, d: 5.0, h: 2.8, floor: 'rubber-mat', walls: 'paint:#dfe3e6', ceiling: 'flat-white', trim: 'gray', time: 'night', seed: 6,
    openings: [{ wall: 'n', type: 'picture-window', x: 0, w: 4.4, h: 1.7, sill: 0.6, panes: 3, viewKind: 'city' }, { wall: 's', type: 'door', x: 2.0, door: { style: 'flush-lite' } }],
    ceilingLights: [{ type: 'troffer', x: -1.4, z: 0 }, { type: 'troffer', x: 1.4, z: 0 }] });
  const root = grp('gym'); root.add(room.group);
  const S = grp('gym-statics');
  const tm = [];
  for (const x of [-0.55, 0.75]) { const t = F.treadmill({}); t.position.set(x, 0, -1.1); S.add(t); tm.push(t); }
  const bike = F.exerciseBike({}); bike.position.set(2.15, 0, -1.4); S.add(bike);
  const mir = F.mirror({ w: 2.4, h: 1.6 }); mir.position.set(2.94, 1.35, 0.9); mir.rotation.y = -PI / 2; S.add(mir);
  for (let i = 0; i < 5; i++) { const d = P.dumbbell({ kg: 5 + i * 2.5 }); d.position.set(-2.6, 0.02, 0.2 + i * 0.32); S.add(d); }
  const tw = P.towel({ color: 0xf1efe8 }); tw.position.set(-0.55, 1.33, -1.75); S.add(tw);
  const wb = P.waterBottle(); wb.position.set(-0.3, 1.33, -1.75); S.add(wb);
  root.add(mergeByMaterial(S));
  const stations = {
    // standing on the left treadmill belt (deck about 0.22 m), facing the window
    run: { pos: [-0.55, 0.22, -0.75], yaw: 0, pitch: -0.12 },
    door: station(1.6, 0, 1.6, -0.3, -1.4, -0.1),
  };
  return { group: root, room, stations, light: room.lightInfo.light, background: room.lightInfo.background };
}

/** Downtown at dusk: the street market, string lights on. Dinner at a sidewalk table. */
export function buildCity() {
  const m = OUT.marketStreet({ time: 'dusk', seed: 8 });
  const root = grp('city'); root.add(m.group);
  const S = grp('city-statics');
  const tbl = F.diningTable({ seats: 4, wood: 'walnut' }); tbl.position.set(-4.0, 0, -7.35); S.add(tbl);
  const chairs = [];
  for (const [dx, dz, ry] of [[-0.85, 0, PI / 2], [0.85, 0, -PI / 2], [0, -0.62, 0]]) { const c = F.diningChair({ wood: 'walnut' }); c.position.set(-4.0 + dx, 0, -7.35 + dz); c.rotation.y = ry; S.add(c); chairs.push(c); }
  for (const [dx, dz] of [[-0.35, 0], [0.35, 0], [0, -0.22], [0, 0.22]]) { const p = P.plate({ color: 0xf2efe6 }); p.position.set(-4.0 + dx, 0.75, -7.35 + dz); S.add(p); }
  for (const [dx, dz] of [[-0.2, 0.1], [0.25, -0.1], [0.05, -0.3]]) { const g = P.drinkingGlass({}); g.position.set(-4.0 + dx, 0.75, -7.35 + dz); S.add(g); }
  root.add(mergeByMaterial(S));
  // a warm cafe lamp over the sidewalk table (steady)
  const lamp = new THREE.PointLight(0xffc98a, 1.4, 7, 1.5); lamp.position.set(-4.0, 2.7, -6.9); root.add(lamp);
  const stations = { table: station(-4.0, 0, -5.75, -4.0, -8.6, -0.22), street: station(-1.0, 0, -4.2, -5.0, -7.6, -0.1) };
  return { group: root, stations, light: m.light, background: m.background, fog: m.fog, update: m.update };
}

/** The hotel bistro late at night: a dining room with the city view, one table for the crew. */
export function buildBistro() {
  const room = preset('dining-room', { time: 'night', seed: 9, lightsOn: true });
  const root = grp('bistro'); root.add(room.group);
  const S = grp('bistro-statics');
  const T = { x: -2.4, z: -2.1 };
  const tbl = F.diningTable({ seats: 4, wood: 'walnut' }); tbl.position.set(T.x, 0, T.z); S.add(tbl);
  for (const [dx, dz, ry] of [[-0.38, -0.62, 0], [0.38, -0.62, 0], [0, 0.62, PI]]) { const c = F.diningChair({ wood: 'walnut' }); c.position.set(T.x + dx, 0, T.z + dz); c.rotation.y = ry; S.add(c); }
  for (const [dx, dz] of [[-0.38, -0.22], [0.38, -0.22], [0, 0.22]]) { const p = P.plate({ color: 0xf2efe6 }); p.position.set(T.x + dx, 0.75, T.z + dz); S.add(p); }
  for (const [dx, dz] of [[-0.12, -0.12], [0.6, -0.1], [0.25, 0.25]]) { const g = P.drinkingGlass({}); g.position.set(T.x + dx, 0.75, T.z + dz); S.add(g); }
  for (const [x, z] of [[1.5, -1.5], [3.2, 0.8], [-0.2, 1.6]]) { const t = F.twoTop({}); t.position.set(x, 0, z); S.add(t); }
  root.add(mergeByMaterial(S));
  const stations = { table: { pos: [T.x, -0.42, T.z + 0.62], yaw: 0, pitch: -0.28 } };
  return { group: root, room, stations, T, light: room.lightInfo.light, background: room.lightInfo.background };
}

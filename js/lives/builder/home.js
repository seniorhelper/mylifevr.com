// Builder life: Maya and Sam's small craftsman house (living room, kitchen, bedroom), built for one time of day.
import * as THREE from '../../three.js';
import { mergeByMaterial } from '../../kit/util.js';

const look = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));

/**
 * opts: { time: 'day' | 'dusk' | 'night', seed }. Returns { group, stations, light, background, spots, props }.
 * Layout (scene space, meters): living room 5.4 x 4.6 centered at the origin, kitchen 4.2 x 3.6 to the east, bedroom 3.6 x 3.9 to the west.
 */
export function buildHome(ctx, { time = 'day', seed = 21 } = {}) {
  const R = ctx.kit.room, F = ctx.kit.furniture, Pr = ctx.kit.props;
  const kx = 5.4 / 2 + 0.12 + 4.2 / 2, kz = -0.5, bx = -(5.4 / 2 + 0.12 + 3.6 / 2), bz = -0.35;
  const home = R.floorplan({
    time, seed, name: 'home-' + time,
    rooms: [
      { id: 'living', preset: 'living-room', at: [0, 0], walls: 'paint:#e7dfcf', floor: 'oak', crown: true,
        openings: [{ wall: 'n', type: 'picture-window', x: -0.6, w: 2.0, h: 1.4, sill: 0.7 }, { wall: 's', type: 'door', x: 1.4, door: { style: 'exterior', color: '#7a3b2a' } }] },
      { id: 'kitchen', preset: 'kitchen', at: [kx, kz], walls: 'paint:#eae4d6',
        openings: [{ wall: 'n', type: 'window', x: 0.4, w: 1.1, h: 1.0, sill: 1.07, style: 'slider' }, { wall: 's', type: 'door', x: 1.3, door: { style: 'six-panel', swing: 'in-right' } }] },
      { id: 'bedroom', preset: 'bedroom', at: [bx, bz], walls: 'paint:#d9dfe3', openings: [{ wall: 'n', type: 'window', x: 0, w: 1.0, h: 1.3, sill: 0.8 }],
        lightsOn: time !== 'day' },
    ],
    links: [{ a: 'living', b: 'kitchen', type: 'opening', w: 1.6 }, { a: 'living', b: 'bedroom', type: 'door', w: 0.86, door: { style: 'panel', open: 0.85 } }],
  });
  const group = new THREE.Group(); group.name = 'home-' + time;
  group.add(home.group);
  const st = new THREE.Group();
  // kitchen
  const ks = F.kitchenSet({ d: 3.3, seed: seed + 1, length: 3.6, cabinet: 'sage', counter: 'butcher', island: true });
  ks.group.position.set(kx, 0, kz - 0.1); st.add(ks.group);
  const coffee = Pr.coffeeMaker(); coffee.position.set(kx + 1.25, 0.92, kz - 1.55); st.add(coffee);
  const m1 = Pr.mug({ color: 0x3a6ea5 }); m1.position.set(kx - 0.15, 0.92, kz + 0.42); st.add(m1);
  const m2 = Pr.mug({ color: 0xb8563c }); m2.position.set(kx + 0.7, 0.92, kz - 0.1); st.add(m2);
  // living room
  const ls = F.livingSet({ w: 4.8, d: 4.0, seed: seed + 2, color: 'beige', chairColor: 'rust', rug: true, tvOn: false, lampsOn: time !== 'day', walls: false });
  ls.group.position.set(-0.2, 0, -0.1); st.add(ls.group);
  const dogBed = Pr.dogBed({ color: 'brown' }); dogBed.position.set(0.95, 0, 1.45); dogBed.rotation.y = 0.1; st.add(dogBed);
  const bowl = Pr.petBowl({ color: 0x3a6ea5 }); bowl.position.set(kx - 1.7, 0, kz + 1.45); st.add(bowl);
  const boots = Pr.boots({ color: 'brown' }); boots.position.set(2.1, 0, 2.0); boots.rotation.y = 0.4; st.add(boots);
  const hat = Pr.hardHat({ color: 0xe8e2d4 }); hat.position.set(2.45, 0, 2.05); st.add(hat);
  // breakfast and dinner happen at the island (plates on its top)
  const plate1 = Pr.plate({ color: 0xf1ede4 }); plate1.position.set(kx - 0.45, 0.915, kz + 0.38); st.add(plate1);
  const plate2 = Pr.plate({ color: 0xf1ede4 }); plate2.position.set(kx + 0.4, 0.915, kz - 0.05); st.add(plate2);
  // bedroom
  const bs = F.bedroomSet({ w: 3.4, d: 3.7, seed: seed + 3, size: 'queen', bedding: 'white', sleptIn: true, lampsOn: time !== 'day', walls: false });
  bs.group.position.set(bx, 0, bz); st.add(bs.group);
  const leash = Pr.leash({ color: 0x2f5a8a }); leash.position.set(2.3, 0.82, 2.1); st.add(leash);
  group.add(mergeByMaterial(st));
  const at = (s, ox, oz) => ({ pos: [s.pos[0] + ox, 0, s.pos[2] + oz], yaw: s.yaw, pitch: -0.2 });
  const stations = {
    // standing in the kitchen, west of the island, looking toward the stove
    kitchen: { pos: [4.0, 0, 0.75], yaw: look(4.0, 0.75, 5.4, -1.0), pitch: -0.22 },
    // at the near side of the island, plates in front, Sam across the counter
    table: { pos: [4.25, 0, 0.95], yaw: look(4.25, 0.95, 5.2, -0.6), pitch: -0.32 },
    living: { pos: [-1.0, 0, 1.25], yaw: look(-1.0, 1.25, 1.0, -0.8), pitch: -0.2 },
    door: { pos: [1.4, 0, 1.4], yaw: look(1.4, 1.4, 1.9, 2.4) + 0, pitch: -0.3 },
    // by the foot of the bed
    bed: { pos: [-3.6, 0, 0.55], yaw: look(-3.6, 0.55, -4.2, -1.0), pitch: -0.25 },
  };
  void at;
  return {
    group, stations, light: home.lightInfo.light, background: home.lightInfo.background,
    spots: { kx, kz, bx, bz, stove: [kx - 0.2, kz - 0.95] },
  };
}

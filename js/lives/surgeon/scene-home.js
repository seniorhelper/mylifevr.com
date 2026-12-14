// Priya and Arun's city apartment (living room with a city view, open kitchen, bedroom), built for night:
// the life only uses it in the dark (a December morning before six, the evening, and the 2 AM page).
import * as THREE from '../../three.js';
import { mergeByMaterial } from '../../kit/util.js';
import { look, lam, pho, box, cyl, signPlane, PI } from './common.js';

/** Returns { group, stations, light, background, spots, props }. Living room 5.4 x 4.6 at the origin, kitchen east, bedroom west. */
export function buildHome(ctx, { time = 'night', seed = 41 } = {}) {
  const R = ctx.kit.room, F = ctx.kit.furniture, Pr = ctx.kit.props;
  const kx = 5.4 / 2 + 0.12 + 4.2 / 2, kz = -0.5, bx = -(5.4 / 2 + 0.12 + 3.6 / 2), bz = -0.35;
  const home = R.floorplan({
    time, seed, name: 'apt-' + time,
    rooms: [
      { id: 'living', preset: 'living-room', at: [0, 0], walls: 'paint:#e6e2da', floor: 'walnut', crown: true, viewKind: 'city',
        openings: [{ wall: 'n', type: 'picture-window', x: -0.4, w: 2.6, h: 1.6, sill: 0.55, panes: 3, viewKind: 'city' }, { wall: 's', type: 'door', x: 1.5, door: { style: 'flush', color: '#5a5248' } }] },
      { id: 'kitchen', preset: 'kitchen', at: [kx, kz], walls: 'paint:#e9e6df', viewKind: 'city',
        openings: [{ wall: 'n', type: 'window', x: 0.4, w: 1.1, h: 1.0, sill: 1.07, style: 'slider', viewKind: 'city' }] },
      { id: 'bedroom', preset: 'bedroom', at: [bx, bz], walls: 'paint:#d6dbe0', viewKind: 'city',
        openings: [{ wall: 'n', type: 'window', x: 0.2, w: 1.2, h: 1.3, sill: 0.8, viewKind: 'city' }], lightsOn: true },
    ],
    links: [{ a: 'living', b: 'kitchen', type: 'opening', w: 1.8 }, { a: 'living', b: 'bedroom', type: 'door', w: 0.86, door: { style: 'flush', open: 0.85 } }],
  });
  const group = new THREE.Group(); group.name = 'apt-' + time;
  group.add(home.group);
  const st = new THREE.Group();
  // ---- kitchen: island with two stools, chai things, fruit
  const ks = F.kitchenSet({ d: 3.3, seed: seed + 1, length: 3.6, cabinet: 'white', counter: 'quartz', island: true });
  ks.group.position.set(kx, 0, kz - 0.1); st.add(ks.group);
  const add = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; st.add(o); return o; };
  add(Pr.kettle({ color: 0x2f3a44 }), kx + 0.9, 0.92, kz - 1.5);
  add(Pr.coffeeMaker(), kx + 1.35, 0.92, kz - 1.55);
  add(Pr.mug({ color: 0x2a8a8f }), kx - 0.25, 0.92, kz + 0.42, 0.4);
  add(Pr.mug({ color: 0xc9b98f }), kx + 0.45, 0.92, kz - 0.05, -0.7);
  add(Pr.bowl({ color: 0xe9e4d6, r: 0.12 }), kx + 0.1, 0.92, kz + 0.1);
  add(Pr.fruit(), kx + 0.08, 0.955, kz + 0.08); add(Pr.fruit(), kx + 0.14, 0.955, kz + 0.13); add(Pr.banana(), kx + 0.1, 0.965, kz + 0.06, 0.6);
  add(Pr.cuttingBoard({ wood: 'maple' }), kx - 1.25, 0.92, kz - 1.45);
  add(Pr.pot({ r: 0.12 }), kx - 0.25, 0.92, kz - 1.5);
  // ---- living room: sofa set facing the wall TV, a reading desk by the window
  const ls = F.livingSet({ w: 4.8, d: 4.0, seed: seed + 2, color: 'charcoal', chairColor: 'rust', rug: true, tvOn: false, lampsOn: true, walls: false });
  ls.group.position.set(-0.2, 0, -0.1); st.add(ls.group);
  // desk with laptop, journals and a desk lamp, against the west wall near the bedroom door
  const desk = F.desk({ w: 1.2, wood: 'walnut', drawers: true });
  add(desk, -2.25, 0, 1.55, PI / 2);
  add(F.deskChair({ color: 'gray' }), -1.7, 0, 1.55, -PI / 2);
  add(Pr.laptop({ open: 1.9, on: true }), -2.3, 0.75, 1.5, PI / 2);
  add(Pr.deskLamp({ lit: true }), -2.5, 0.75, 1.95, PI / 2 + 0.4);
  add(Pr.book({ color: 0x2f4f6f, w: 0.21, d: 0.28, t: 0.05 }), -2.4, 0.75, 1.13, PI / 2 + 0.1);
  add(Pr.book({ color: 0x7a2f2a, w: 0.2, d: 0.27, t: 0.04 }), -2.42, 0.8, 1.14, PI / 2 - 0.08);
  add(Pr.notebook({ color: 0x3a3a3a }), -2.15, 0.75, 1.82, PI / 2 + 0.3);
  add(Pr.pen(), -2.1, 0.756, 1.72, 0.8);
  // running shoes and a rolled yoga mat by the front door; plants; art
  add(Pr.boots({ color: 'gray' }), 2.15, 0, 2.05, 0.3);
  add(F.yogaMat({ color: 0x5f7f6a, rolled: true }), 2.55, 0, 1.9, 0.2);
  add(F.plant({ kind: 'fiddle', seed: 3 }), 2.25, 0, -1.85);
  add(F.plant({ kind: 'snake', seed: 5 }), -1.95, 0, -1.95);
  add(F.coatRack({ coat: true }), 2.4, 0, 1.25);
  // ---- bedroom
  const bs = F.bedroomSet({ w: 3.4, d: 3.7, seed: seed + 3, size: 'queen', bedding: 'white', sleptIn: true, lampsOn: true, walls: false });
  bs.group.position.set(bx, 0, bz); st.add(bs.group);
  group.add(mergeByMaterial(st));
  // wall pieces (gallery of family photos over the sofa side, a print in the bedroom)
  home.addOn('living', 'e', F.galleryWall({ w: 1.6, seed: 9 }), -0.4, 1.55);
  home.addOn('bedroom', 'e', F.wallArt({ kind: 'land2', w: 0.8 }), 0.4, 1.5);
  // her phone on the nightstand (the night page lands here); the screen glows only when it rings
  const phone = Pr.smartphone({ on: true }); phone.userData.dynamic = true;
  const ns = (bs.group.userData.stations && bs.group.userData.stations.nightstand) || null;
  const phonePos = ns ? [bx + ns.pos[0] + 0.1, 0.605, bz + ns.pos[2] - 0.47] : [bx + 1.2, 0.605, bz - 1.45];
  phone.position.set(...phonePos); phone.rotation.y = 0.3; group.add(phone);
  // a framed photo on the desk (small, personal)
  const frame = new THREE.Group();
  frame.add(box(0.13, 0.17, 0.015, pho(0x2b2622, 30)));
  const pic = signPlane('photo', 0.11, 0.15, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9fb8c9'); g.addColorStop(0.55, '#d8c7a3'); g.addColorStop(1, '#6f7f5a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#3a2f2a'; for (const [x, s] of [[0.38, 1], [0.62, 0.92]]) { c.beginPath(); c.ellipse(w * x, h * 0.42, w * 0.07 * s, h * 0.07 * s, 0, 0, 7); c.fill(); c.fillRect(w * (x - 0.08 * s), h * 0.5, w * 0.16 * s, h * 0.4); }
  }, { px: 128, lit: false });
  pic.position.z = 0.009; frame.add(pic);
  frame.position.set(-2.5, 0.84, 1.3); frame.rotation.set(-0.1, PI / 2 - 0.3, 0); group.add(frame);
  const stations = {
    // standing at the island, Arun across it by the stove
    kitchen: { pos: [kx - 0.95, 0, kz + 1.05], yaw: look(kx - 0.95, kz + 1.05, kx - 0.75, kz - 1.1), pitch: -0.22 },
    desk: { pos: [-1.45, 0, 1.55], yaw: look(-1.45, 1.55, -2.35, 1.5), pitch: -0.42 },
    sofa: { pos: [0.3, 0, 1.3], yaw: look(0.3, 1.3, -0.6, -0.8), pitch: -0.25 },
    door: { pos: [1.3, 0, 1.55], yaw: look(1.3, 1.55, -0.4, -1.9), pitch: -0.15 },
    bed: { pos: [bx + 0.9, 0, bz + 1.35], yaw: look(bx + 0.9, bz + 1.35, bx + 0.95, bz - 1.2), pitch: -0.22 },
  };
  void lam; void cyl;
  // a blanket that covers Arun when he is asleep (shown only for the night beats)
  const bg = new THREE.BoxGeometry(0.78, 0.32, 1.0, 10, 1, 4);
  const bp = bg.attributes.position;
  for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i); if (y > 0) bp.setY(i, y - Math.pow(Math.abs(x) / 0.39, 3) * 0.14); }
  bg.computeVertexNormals();
  const blanket = new THREE.Group(); blanket.userData.dynamic = true; blanket.visible = false;
  blanket.add(new THREE.Mesh(bg, lam(0x8a9cb4)));
  blanket.add(box(0.46, 0.04, 0.14, lam(0xe8e4dc), 0, 0.15, -0.45));
  blanket.position.set(bx - 0.35, 0.65, bz - 0.72 + 0.62); group.add(blanket);
  return { group, stations, light: home.lightInfo.light, background: home.lightInfo.background, spots: { kx, kz, bx, bz }, props: { phone, blanket }, bedSet: bs.group };
}

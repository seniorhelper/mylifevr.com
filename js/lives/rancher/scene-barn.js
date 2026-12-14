// The calving barn at night: three steel-panel pens along the east wall with the bred heifers, hay and tack on
// the west side, an aisle down the middle. Pen B (middle) is where the calf arrives on Day 2.
import * as THREE from '../../three.js';
import { mergeByMaterial } from '../../kit/util.js';
import { preset } from '../../kit/room.js';
import * as P from '../../kit/props.js';
import { cow, calf } from '../../kit/animals.js';
import { PI, V, st, lam, box, cyl, dyn, boardMat, strawMat, shadow } from './common.js';
import { livestockPanel, heatLamp, saddleRack } from './props.js';

const fixed = o => { o.userData.dynamic = false; return o; };

export function buildBarn({ seed = 12 } = {}) {
  const root = new THREE.Group(); root.name = 'calving-barn';
  const night = 'night';
  const room = preset('barn', {
    time: night, seed,
    openings: [
      { wall: 's', type: 'opening', x: 0, w: 3.4, h: 3.0, cased: false, exterior: true, view: night, viewKind: 'rural' },
      { wall: 'n', type: 'door', x: 0, w: 3.4, h: 3.0, door: { style: 'barn', leaves: 2, slide: true, open: 0 }, cased: false, exterior: true, view: night, viewKind: 'rural' },
      { wall: 'e', type: 'window', x: -3, w: 0.9, h: 0.8, sill: 1.6, style: 'grid', grid: [2, 2], frame: '#6d5845', view: night, viewKind: 'rural' },
      { wall: 'e', type: 'window', x: 3, w: 0.9, h: 0.8, sill: 1.6, style: 'grid', grid: [2, 2], frame: '#6d5845', view: night, viewKind: 'rural' },
      { wall: 'w', type: 'window', x: 0, w: 0.9, h: 0.8, sill: 1.6, style: 'grid', grid: [2, 2], frame: '#6d5845', view: night, viewKind: 'rural' }],
  });
  root.add(room.group);
  const S = new THREE.Group();
  // ---- pens along the east wall: dividers at z = -4.6, -1.4, 1.8, 5.0; fronts along x = 1.6
  const X0 = 1.6, X1 = 4.95, Z = [-4.6, -1.4, 1.8, 5.0];
  for (const z of Z) { const p = livestockPanel(X1 - X0, 1.5); p.position.set((X0 + X1) / 2, 0, z); S.add(p); }
  // fronts: pens A and C closed, pen B has its gate swung open into the aisle
  for (const [za, zb] of [[Z[0], Z[1]], [Z[2], Z[3]]]) { const p = livestockPanel(zb - za, 1.5); p.position.set(X0, 0, (za + zb) / 2); p.rotation.y = PI / 2; S.add(p); }
  { const p = livestockPanel(1.6, 1.5); p.position.set(X0, 0, Z[1] + 0.8); p.rotation.y = PI / 2; S.add(p); }
  { const p = livestockPanel(1.5, 1.5); p.position.set(X0 - 0.72, 0, Z[2] - 0.2); p.rotation.y = 0.25; S.add(p); }
  // deep straw in the pens
  const straw = strawMat();
  for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 - 0.1, Z[i + 1] - Z[i] - 0.1), straw); s.rotation.x = -PI / 2; s.position.set((X0 + X1) / 2, 0.02, (Z[i] + Z[i + 1]) / 2); S.add(s); }
  // hay racks on the east wall of pens A and C, water buckets
  for (const z of [-3.0, 3.4]) { const hb = P.hayBale({ seed: (z * 10) | 0 }); hb.position.set(X1 - 0.35, 0, z); hb.rotation.y = PI / 2; S.add(hb); }
  for (const z of [-2.0, 1.0, 4.4]) { const bk = P.bucket({ color: 0x2c4a6e, fill: 0.6, fillColor: 0x40505a }); bk.position.set(X1 - 0.25, 0, z); S.add(bk); }
  // ---- west side: stacked square bales, tack, tools
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) {
    if (row === 2 && i > 1) continue;
    const hb = P.hayBale({ seed: row * 7 + i }); hb.position.set(-4.5 + row * 0.0, row * 0.37, -5.6 + i * 0.95); hb.rotation.y = PI / 2; S.add(hb);
    if (row < 2) { const hb2 = P.hayBale({ seed: row * 7 + i + 30 }); hb2.position.set(-4.0, row * 0.37, -5.6 + i * 0.95); hb2.rotation.y = PI / 2; S.add(hb2); }
  }
  for (const z of [0.6, 1.5]) { const rk = saddleRack(); rk.position.set(-4.95, 0, z); rk.rotation.y = PI / 2; S.add(rk); const sd = P.saddle({ color: 'brown' }); sd.position.set(-4.6, 0.98, z); sd.rotation.y = PI / 2; S.add(sd); }
  const lasso = P.lassoCoil(); lasso.position.set(-4.93, 1.55, 2.6); lasso.rotation.set(0, PI / 2, PI / 2); S.add(lasso);
  const fork = P.pitchfork(); fork.position.set(-4.7, 0.8, 3.4); fork.rotation.set(0, 0.2, 1.25); S.add(fork);
  const wb = P.wheelbarrow(); wb.position.set(-3.6, 0, 4.4); wb.rotation.y = 0.7; S.add(wb);
  const stool = box(0.32, 0.04, 0.32, boardMat(0x9a8468), -1.4, 0.48, -3.2); S.add(stool); for (const [dx, dz] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]]) S.add(cyl(0.02, 0.02, 0.46, boardMat(0x9a8468), -1.4 + dx, 0.23, -3.2 + dz, 6));
  const lantern = P.lantern({ lit: true }); lantern.position.set(-1.4, 0.5, -3.1); S.add(lantern);
  const tbucket = P.feedBucket({ fill: 0 }); tbucket.position.set(1.15, 0, 1.25); S.add(tbucket);
  
  S.add(shadow(0.6, 0.6, 0.25)); S.children[S.children.length - 1].position.set(-1.4, 0.015, -3.2);
  root.add(mergeByMaterial(S));

  // ---- the heifers
  const animals = [];
  const heiferA = cow({ breed: 'angus', seed: 61 }); heiferA.group.position.set(3.35, 0, -3.0); heiferA.group.rotation.y = PI * 0.95; heiferA.pose('lie', { snap: true }); heiferA.play('idle');
  const mother = cow({ breed: 'hereford', seed: 62 }); mother.group.position.set(4.05, 0, 0.3); mother.group.rotation.y = PI + 0.15; mother.pose('stand', { snap: true }); mother.play('idle');
  const heiferC = cow({ breed: 'angus', seed: 63 }); heiferC.group.position.set(3.6, 0, 3.4); heiferC.group.rotation.y = PI / 2 + 0.1; heiferC.pose('stand', { snap: true }); heiferC.play('eat');
  const baby = calf({ breed: 'hereford', seed: 64 }); baby.group.scale.setScalar(0.82); baby.group.position.set(3.05, 0, 0.55); baby.group.rotation.y = -PI / 2 - 0.5; baby.pose('lie', { snap: true }); baby.play('idle');
  for (const a of [heiferA, mother, heiferC, baby]) { root.add(a.group); animals.push(a); }
  const PICK = new THREE.MeshBasicMaterial({ visible: false });
  const proxy = (a, y, z, r = 0.3) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), PICK); o.position.set(0, y, z); o.userData.dynamic = true; a.group.add(o); return o; };
  // where the calf ends up to nurse: alongside the mother's flank, head toward the udder
  const nurse = { x: 3.42, z: 1.22, yaw: PI * 0.9 };

  // ---- heat lamp over the calf corner (dynamic; one small warm PointLight that only glows when you switch it on)
  const lamp = heatLamp({ drop: 1.7 }); lamp.position.set(2.85, 1.35, 0.75); root.add(lamp);
  const glow = new THREE.PointLight(0xff8a4a, 0, 3.2, 2); glow.position.set(2.85, 1.15, 0.75); root.add(glow);
  const setLamp = on => { lamp.userData.bulb.material = on ? lamp.userData.mats.on : lamp.userData.mats.off; glow.intensity = on ? 1.4 : 0; };
  // a folded towel you rub the calf dry with (dynamic: it moves to the calf)
  const rub = dyn('rubTowel', box(0.32, 0.03, 0.22, lam(0x8e6a50), 0, 0.015, 0)); rub.position.set(2.0, 0.03, 1.35); root.add(rub);
  const pick = new THREE.MeshBasicMaterial({ visible: false });
  const pk = (name, w, h, d, x, y, z) => { const g = dyn(name, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pick)); g.position.set(x, y, z); root.add(g); return g; };

  const stations = {
    pens: st(-0.55, 0.5, 3.2, 0.3, -0.22),
    calf: st(2.05, 1.55, 3.3, 0.4, -0.42, -0.62),      // kneeling in the straw (eyes about 1 m up)
    aisle: st(-0.4, 3.6, 1.6, -0.4, -0.12),
  };
  return {
    group: root, room, stations, animals, heiferA, mother, heiferC, baby, nurse, lamp, setLamp, rub,
    targets: { calf: proxy(baby, 0.35, 0.2, 0.32), calfHead: proxy(baby, 0.55, 0.5, 0.1), heiferA: proxy(heiferA, 0.7, 0.2, 0.7), heiferC: proxy(heiferC, 1.0, 0.3, 0.75), mother: proxy(mother, 1.0, 0.2, 0.7),
      udder: pk('udder', 0.35, 0.3, 0.35, 3.75, 0.62, 0.9), lampSwitch: pk('lampCord', 0.18, 0.3, 0.18, 2.85, 1.4, 0.75) },
    light: Object.assign({}, room.lightInfo.light), background: room.lightInfo.background,
    update(dt, t) { for (const a of animals) if (a.group.visible) a.update(dt, t); },
  };
}
void V;

// Electrician life: the Porters' street. A ranch house with an attached garage, Andre's service van backed into the
// driveway with its rear doors open onto the shelving, Ray's pickup at the curb. The job-bag pieces sit on the van
// shelves (the find task picks from them).
import * as THREE from '../../three.js';
import { mergeByMaterial } from '../../kit/util.js';
import * as OUT from '../../kit/outdoor.js';
import { PI, V, st, box, cyl, grp, dyn, lam, pho, compact, stat, pickMat } from './common.js';
import { M, receptacle, voltageTester, multimeter, lockoutPouch, cableMat } from './gear.js';

export function buildStreet(ctx) {
  const Vh = ctx.kit.vehicles, Pr = ctx.kit.props;
  const time = 'morning';
  const sky = OUT.sky({ time, seed: 5 });
  const root = new THREE.Group(); root.name = 'street';
  root.add(sky.dome);
  const s = new THREE.Group();
  // ground, road along X at z = +10, sidewalks
  s.add(OUT.ground({ size: [140, 90], type: 'lawn', seed: 6, horizon: 420, y: -0.01 }));
  const rd = OUT.road({ length: 140, lanes: 2, laneWidth: 4.2, seed: 7 }); rd.position.z = 11.5; s.add(rd);
  const sw = OUT.sidewalk({ length: 140, width: 1.5, seed: 8 }); sw.position.z = 6.9; s.add(sw);
  const cb = OUT.curb({ length: 140 }); cb.position.z = 7.68; s.add(cb);
  // the Porters' ranch (garage on the -X side), neighbors on both sides
  const H = OUT.house({ style: 'ranch', seed: 14, garage: true, porch: true, colors: { wall: 0xb8b39f, trim: 0xf1efe6, roof: 0x4b4a48, door: 0x7a2f2a } });
  H.position.set(0, 0, -9); s.add(H);
  const hu = H.userData, driveX = hu.driveX, garageZ = -9 + hu.garageFront;
  const dw = OUT.driveway({ width: 5.4, length: 6.2 - garageZ, type: 'concrete', seed: 3 }); dw.position.set(driveX, 0.005, 6.15); s.add(dw);
  const n1 = OUT.house({ style: 'craftsman', seed: 21, garage: false }); n1.position.set(-22, 0, -10); s.add(n1);
  const n2 = OUT.house({ style: 'two-story', seed: 22, garage: true }); n2.position.set(21, 0, -9.5); s.add(n2);
  const n3 = OUT.house({ style: 'bungalow', seed: 23 }); n3.position.set(-4, 0, 33); n3.rotation.y = PI; s.add(n3);
  const n4 = OUT.house({ style: 'ranch', seed: 24 }); n4.position.set(18, 0, 33.5); n4.rotation.y = PI; s.add(n4);
  const b = new OUT.Builder('street-kit');
  OUT.mailboxInto(b, driveX + 3.4, 7.2, {});
  OUT.streetlightInto(b, 12, 7.9, { lit: false, ry: -PI / 2, arm: 2.0 });
  OUT.treeInto(b, 6.5, 2.5, { species: 'maple', seed: 4 });
  OUT.treeInto(b, -14, 3.5, { species: 'oak', seed: 5 });
  OUT.treeInto(b, 13, -1, { species: 'birch', seed: 6 });
  OUT.shrubInto(b, 2.0, -3.4, { seed: 2 }); OUT.shrubInto(b, 4.5, -3.3, { seed: 3, kind: 'flowering' });
  OUT.hydrantInto(b, -11, 7.4);
  s.add(b.build('street-kit'));
  s.add(OUT.backdrop({ type: 'suburb-treeline', time, seed: 9 }));
  // Ray's pickup at the curb
  if (Vh && Vh.pickup) { const pk = Vh.pickup({ seed: 8, color: 0x8a8d90 }); pk.position.set(5.0, 0, 10.2); pk.rotation.y = -PI / 2; s.add(pk); }
  if (Vh && Vh.parkedCar) { const c = Vh.parkedCar({ kind: 'suv', seed: 3 }); c.position.set(21.5, 0, -1.5); s.add(c); }
  root.add(mergeByMaterial(s));
  // the van: nose toward the garage, rear doors open toward the street
  const van = Vh.cargoVan({ signText: 'BRIGHTLINE ELECTRIC', signSub: 'Residential  Service  Repair', signColor: '#1f3f66', seed: 4, color: 0xf2f2ee });
  const VZ = 0.2;                                   // van center z
  van.position.set(driveX, 0, VZ); van.rotation.y = PI; root.add(van);
  if (van.userData.setRearDoors) van.userData.setRearDoors(1);
  // job-bag pieces on the van's shelves (world positions; the rear opening is at z = VZ + 3.01)
  const rearZ = VZ + 3.01;
  const shelf = (side, y, depth) => V(driveX + side * 0.6, y, rearZ - depth);  // side +1 = street-left of the opening
  const kit = dyn('vanKit');
  const put = (o, p, ry = 0) => { o.position.copy(p); o.rotation.y = ry; kit.add(o); return o; };
  const items = {};
  items.tester = put(voltageTester(), shelf(1, 1.21, 0.35), 0.4);
  items.meter = put(multimeter(), shelf(-1, 1.21, 0.38), -0.3);
  items.lockout = put(lockoutPouch(), shelf(1, 0.82, 0.42), 0.2);
  const rbox = grp('receptBox', box(0.09, 0.12, 0.05, lam(0xe2d6b8), 0, 0.06, 0), box(0.07, 0.07, 0.002, lam(0x2d5b8a), 0, 0.07, 0.026));
  items.recept = put(compact(rbox), shelf(-1, 0.82, 0.36), -0.2);
  // decoys: a conduit bender, a big spool of cable, a box of staples (not needed for this call)
  const bender = grp('bender', cyl(0.012, 0.012, 1.0, M.steelDark(), 0, 0.5, 0, 8), box(0.16, 0.04, 0.05, lam(0x2f6a3a), 0.05, 0.02, 0));
  bender.rotation.x = PI / 2; items.bender = put(compact(bender), V(driveX - 0.22, 0.5, rearZ - 0.75), 0.15);
  const spool = grp('spool', cyl(0.16, 0.16, 0.14, cableMat('yellow'), 0, 0, 0, 18).rotateZ(PI / 2), cyl(0.2, 0.2, 0.012, lam(0x2c2a28), -0.075, 0, 0, 18).rotateZ(PI / 2), cyl(0.2, 0.2, 0.012, lam(0x2c2a28), 0.075, 0, 0, 18).rotateZ(PI / 2));
  items.spool = put(compact(spool), V(driveX + 0.28, 0.62, rearZ - 0.55), 0);
  root.add(kit);
  // pick proxies (generous) over each item, so tiny tools are easy to select
  const pk = (o, r) => { const p = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), pickMat()); p.position.set(0, 0.04, 0); o.add(p); return o; };
  pk(items.tester, 0.09); pk(items.meter, 0.1); pk(items.lockout, 0.1); pk(items.recept, 0.09);
  const stations = {
    van: st(driveX, 0, rearZ + 1.25, driveX, rearZ - 1, -0.3),
    drive: st(driveX + 3.2, 0, 4.6, driveX - 0.5, -2.5, -0.08),
  };
  return {
    group: root, stations, van, items, driveX, rearZ,
    light: Object.assign({}, sky.light), background: sky.background, fog: sky.fog, update: dt => sky.update(dt),
    spots: { ray: [driveX + 1.55, rearZ + 0.55], gene: [driveX + 3.0, -1.6] },
  };
}

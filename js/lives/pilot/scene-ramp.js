// The ramp at the gate: a generic narrow-body jet at the stand, tug, baggage cart, chocks and airstairs.
// Walkaround targets are invisible pick volumes over real parts (plus a static port plate and a cowl latch built here).
import * as THREE from '../../three.js';
import * as OUT from '../../kit/outdoor.js';
import * as VEH from '../../kit/vehicles.js';
import { V, PI, lam, pho, basic, box, cyl, grp, dyn, compact, station, mergeByMaterial } from './common.js';

/** Simple airstairs truck at a door sill: platform at the top, steps down toward -X. */
function airstairs(topY) {
  const g = grp('airstairs');
  const steel = lam(0xd7d9db), dark = lam(0x3b3f44), tread = lam(0x6c7076), base = lam(0x2f5d8a);
  const run = 3.9, n = 16;
  // chassis
  g.add(box(4.8, 0.7, 2.0, base, -2.6, 0.55, 0));
  for (const [x, z] of [[-0.8, -0.85], [-0.8, 0.85], [-4.4, -0.85], [-4.4, 0.85]]) { const w = cyl(0.33, 0.33, 0.25, dark, x, 0.33, z, 14); w.rotation.x = PI / 2; g.add(w); }
  // stair stringers and treads
  const sx0 = -0.9, sy0 = topY, sx1 = sx0 - run, sy1 = 0.95;
  for (const zz of [-0.62, 0.62]) {
    const len = Math.hypot(run, sy0 - sy1), s = box(len, 0.16, 0.06, steel, (sx0 + sx1) / 2, (sy0 + sy1) / 2, zz); s.rotation.z = Math.atan2(sy0 - sy1, run); g.add(s);
    const r = box(len, 0.04, 0.04, steel, (sx0 + sx1) / 2, (sy0 + sy1) / 2 + 0.95, zz * 1.04); r.rotation.z = s.rotation.z; g.add(r);
    for (let i = 0; i <= 4; i++) { const t = i / 4; g.add(box(0.04, 0.95, 0.04, steel, sx0 + (sx1 - sx0) * t, sy0 + (sy1 - sy0) * t + 0.47, zz * 1.04)); }
  }
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; g.add(box(run / n * 0.9, 0.04, 1.2, tread, sx0 + (sx1 - sx0) * t, sy0 + (sy1 - sy0) * t - 0.02, 0)); }
  // top platform with rails, supported by legs
  g.add(box(1.0, 0.08, 1.3, tread, -0.45, topY - 0.04, 0));
  for (const zz of [-0.65, 0.65]) g.add(box(1.0, 0.04, 0.04, steel, -0.45, topY + 1.0, zz));
  for (const [x, z] of [[-0.2, -0.6], [-0.2, 0.6], [-0.9, -0.6], [-0.9, 0.6]]) g.add(box(0.08, topY - 0.9, 0.08, dark, x, (topY + 0.9) / 2, z));
  return g;
}

export function buildRamp() {
  const ramp = OUT.airportRamp({ time: 'morning', seed: 6 });
  const root = grp('ramp-scene');
  root.add(ramp.group);
  // the jet: nose toward the terminal (-Z), nose gear on the stop bar
  const jet = VEH.airliner({});
  jet.rotation.y = PI; jet.position.set(0, 0, 4.9);
  root.add(jet);
  if (jet.userData.setLights) jet.userData.setLights(true);
  const A = jet.userData.anchors;
  const W = v => jet.localToWorld(v.clone());
  jet.updateMatrixWorld(true);
  const ng = W(A.noseGear), pitot = W(A.pitot), door = W(A.frontDoor), eng = W(A.leftEngine), lmg = W(A.leftMainGear);

  const statics = grp('ramp-statics');
  // pushback tug at the nose, towbar on the nose gear
  const tug = VEH.pushbackTug({});
  tug.rotation.y = 0; tug.position.set(0, 0, ng.z - (0.2 + tug.userData.towbarLength + 2.78));
  root.add(tug);
  // chocks at the nose wheel
  const chocks = VEH.wheelChocks({}); chocks.position.set(ng.x - 0.36, 0, ng.z); statics.add(chocks);
  // baggage cart off the left wing, and a second one behind it
  const cart = VEH.baggageCart({ seed: 3 }); cart.position.set(-11.6, 0, -2.6); cart.rotation.y = -0.35; statics.add(cart);
  const cart2 = VEH.baggageCart({ seed: 4 }); cart2.position.set(-13.2, 0, 1.4); cart2.rotation.y = -0.35; statics.add(cart2);
  // airstairs at the forward left door
  // (passengers board through the terminal's jet bridge; no airstairs at this stand)
  const stairs = null;
  // a static port plate on the left side under the cockpit (flush, with three tiny holes)
  const sp = { p: V(-1.66, 3.15, -10.0), n: V(-0.86, -0.5, 0).normalize() };
  const plate = grp('staticPort', cyl(0.1, 0.1, 0.006, pho(0xc9ccd0, 60, 0x555555), 0, 0, 0, 20));
  for (const dz of [-0.035, 0, 0.035]) plate.add(cyl(0.009, 0.009, 0.008, lam(0x1a1a1a), dz, 0, 0, 6));
  plate.add(cyl(0.16, 0.16, 0.003, lam(0xb8402e), 0, 0, 0, 24));
  plate.children[0].rotation.x = PI / 2; for (let i = 1; i < plate.children.length; i++) { plate.children[i].rotation.x = PI / 2; plate.children[i].position.set(plate.children[i].position.x, 0, 0.002); }
  plate.position.copy(sp.p); plate.lookAt(sp.p.clone().add(sp.n)); statics.add(plate);
  // the loose fan cowl latch (outboard lower side of the left engine): hangs open until maintenance closes it
  const latchP = V(eng.x - 0.72, 0.86, eng.z + 1.1);
  const latch = compact(dyn('latch', box(0.05, 0.28, 0.1, lam(0x8b9096), 0, -0.14, 0), box(0.06, 0.05, 0.11, lam(0xd1492f), 0, -0.28, 0)));
  latch.position.copy(latchP); latch.rotation.set(0, 0, -0.9); root.add(latch);
  const setLatch = closed => { latch.rotation.z = closed ? 0.55 : -0.9; };
  // a cone at the wing tip and one at the nose (decoys, and they are on every real ramp)
  root.add(mergeByMaterial(statics));

  // ---- pick volumes (invisible) for the walkaround
  const pickMat = new THREE.MeshBasicMaterial({ visible: false });
  const pick = (name, r, p) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), pickMat); m.name = name; m.position.copy(p); m.userData.dynamic = true; root.add(m); return m; };
  const chk = {
    noseTires: pick('noseTires', 0.55, V(ng.x, 0.45, ng.z)),
    pitot: pick('pitot', 0.3, pitot),
    staticPort: pick('staticPort', 0.25, sp.p),
    inlet: pick('inlet', 0.85, V(eng.x, eng.y, eng.z - 0.2)),
    latch: pick('latchPick', 0.3, latchP.clone().add(V(0, -0.1, 0))),
    leak: pick('leak', 0.6, V(eng.x - 0.2, 0.05, eng.z + 1.6)),
    slats: pick('slats', 0.7, V(-9.0, 3.35, 2.9)),
    mainTires: pick('mainTires', 0.6, V(lmg.x, 0.55, lmg.z)),
  };
  const decoys = {
    tug: pick('tugPick', 1.1, V(tug.position.x, 1.1, tug.position.z)),
    chocks: pick('chocksPick', 0.35, V(ng.x - 0.75, 0.15, ng.z)),
    cart: pick('cartPick', 1.2, V(-11.6, 1.0, -2.6)),
    wingLight: pick('wingLightPick', 0.4, W(A.leftWingTip)),
  };
  // the ground under the engine is dry: a faint clean patch only (no fluid), so the check reads "no leaks"

  const stations = {
    brief: station(-8.2, 0, -14.6, -4.2, -11.2, -0.08),
    nose: { pos: [-4.8, 0, -15.4], yaw: -172 * PI / 180, pitch: 0.12 },   // nose gear, static port and pitot to the left of the panel
    wing: { pos: [-8.6, 0, -5.6], yaw: -183 * PI / 180, pitch: -0.08 },  // engine and main gear to the left of the panel
    mx: { pos: [-8.9, 0, -3.4], yaw: -182 * PI / 180, pitch: -0.1 },
  };
  return { group: root, jet, tug, chocks, stairs, latch, setLatch, chk, decoys, stations, ramp, ng, eng, door,
    light: ramp.light, background: ramp.background, fog: ramp.fog, update: ramp.update };
}

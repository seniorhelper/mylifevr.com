// Outdoor scenes: Maple Street at dusk (the house fire), a street at 3 AM (car fire), the putting green, the Reeds' backyard.
import * as THREE from '../../three.js';
import { mergeByMaterial } from '../../kit/util.js';
import * as OUT from '../../kit/outdoor.js';
import * as VEH from '../../kit/vehicles.js';
import * as P from '../../kit/props.js';
import * as F from '../../kit/furniture.js';
import { V, box, cyl, dyn, lam, hoseLine } from './common.js';
import { st } from './scene-station.js';

const PI = Math.PI;
const pickMat = new THREE.MeshBasicMaterial({ visible: false });
const proxy = (root, name, geo, x, y, z) => { const g = dyn(name, new THREE.Mesh(geo, pickMat)); g.position.set(x, y, z); root.add(g); return g; };
/** world position of a local engine point (engine at (ex, ez), rotation.y = PI/2 so its front points +X) */
const engW = (ex, ez, l) => V(ex + l[2], l[1], ez - l[0]);

// ======================================================================= Maple Street, dusk
export function buildStreet() {
  const root = new THREE.Group(); root.name = 'street';
  const env = OUT.suburbStreet({ time: 'dusk', seed: 3 });
  root.add(env.group);
  const EX = -6.2, EZ = -2.0;
  const engine = VEH.fireEngine({ lights: true });
  engine.position.set(EX, 0, EZ); engine.rotation.y = PI / 2; root.add(engine);
  const lot = env.lots[2], door = lot.door, walk = lot.walk;
  // fire at the front room window of the Larson house (lot 2), smoke from the roof
  const fire = OUT.fireGlow({ x: door[0] + 2.75, y: 1.15, z: door[2] + 0.22, size: 1.35, light: true, smoke: false, seed: 9 });
  root.add(fire.group);
  const smoke = OUT.smoke({ x: door[0] + 2.7, y: 2.2, z: door[2] - 0.2, count: 40, height: 10, spread: 1.4, wind: [0.7, 0.1], dark: true, alpha: 0.6, seed: 3 });
  root.add(smoke.group);
  // the hose line: pump panel discharge -> across the sidewalk -> up the walk -> front door
  const pp = engW(EX, EZ, [1.27, 1.0, 0.61]);
  const pts = [V(pp.x, 0.95, pp.z - 0.05), V(pp.x + 0.15, 0.05, pp.z - 0.7), V(-3.6, 0.17, -5.6), V(walk[0] - 0.4, 0.17, -6.4),
    V(walk[0], 0.05, -8.0), V(walk[0] + 0.1, 0.05, -10.5), V(walk[0], 0.05, -13.0), V(door[0], door[1] + 0.05, door[2] + 0.6), V(door[0] + 0.1, door[1] + 0.05, door[2] - 0.2)];
  const hose = hoseLine(pts); hose.userData.reveal(0); root.add(hose);
  // trace path on the ground in front of you (the part of the stretch you pull)
  const trace = [V(-3.35, 0.18, -6.3), V(-2.95, 0.18, -6.9), V(walk[0] - 0.1, 0.06, -7.9), V(walk[0], 0.06, -9.0), V(walk[0] + 0.15, 0.06, -10.0)];
  // a few things on the lawn: the family's lawn chair and the neighbor's mailbox are part of the street kit already
  const statics = new THREE.Group();
  const cone = (x, z) => { const g = new THREE.Group(); g.add(cyl(0.02, 0.15, 0.45, lam(0xe2672c), 0, 0.225, 0, 10)); g.add(box(0.34, 0.03, 0.34, lam(0x2a2a2a), 0, 0.015, 0)); g.position.set(x, 0, z); return g; };
  statics.add(cone(EX - 6.2, EZ), cone(EX + 5.8, EZ + 1.6));
  root.add(mergeByMaterial(statics));
  const dog = { pos: [6.2, 0, -6.1] };
  const stations = {
    curb: st(-1.5, -3.4, door[0] + 1.2, door[2], -0.04),
    stretch: st(-3.7, -5.0, walk[0] - 0.4, -11.0, -0.32),
    family: st(2.9, -3.6, 3.94, -8.49, -0.1),
  };
  return { group: root, env, engine, fire, smoke, hose, trace, door, walk, pp, dog, stations, light: env.light, background: env.background, fog: env.fog, EX, EZ };
}

// ======================================================================= 3 AM: car fire
export function buildCarfire() {
  const root = new THREE.Group(); root.name = 'carfire';
  const env = OUT.suburbStreet({ time: 'night', seed: 8 });
  root.add(env.group);
  const EX = -3.6, EZ = 1.9;
  const engine = VEH.fireEngine({ lights: true });
  engine.position.set(EX, 0, EZ); engine.rotation.y = PI / 2; root.add(engine);
  const car = VEH.sedan({ color: 'silver' });
  const CX = 7.2, CZ = 2.75;
  car.position.set(CX, 0, CZ); car.rotation.y = PI / 2; root.add(car);
  const hoodX = CX + 1.75;
  const fire = OUT.fireGlow({ x: hoodX + 0.15, y: 0.9, z: CZ, size: 0.85, light: true, smoke: true, seed: 12 });
  root.add(fire.group);
  const steam = OUT.steam({ x: hoodX, y: 0.9, z: CZ, count: 18, spread: 0.4, height: 1.8, seed: 13 }); steam.setIntensity(0); root.add(steam.group);
  const sprayFrom = [0, 0, 0];
  const spray = OUT.waterSpray({ from: sprayFrom, dir: [0, 0.1, -1], speed: 8, spread: 0.06, count: 110, mist: true, seed: 14 });
  spray.setIntensity(0); root.add(spray.group);
  const base = proxy(root, 'carFireBase', new THREE.SphereGeometry(0.18, 8, 6), hoodX + 0.1, 0.72, CZ);
  const pp = engW(EX, EZ, [1.27, 1.0, 0.61]);
  const stations = { car: st(hoodX - 0.9, 0.35, hoodX + 0.25, CZ, -0.2) };
  const sp = stations.car.pos;
  const hose = hoseLine([V(pp.x, 0.95, pp.z - 0.05), V(pp.x + 0.3, 0.04, pp.z - 0.8), V(sp[0] - 3.5, 0.04, sp[2] - 0.5), V(sp[0] - 0.6, 0.04, sp[2] + 0.1), V(sp[0] - 0.1, 0.04, sp[2] + 0.15)]);
  root.add(hose);
  return { group: root, env, engine, car, fire, steam, spray, sprayFrom, base, hose, stations, CX, CZ, hoodX,
    light: Object.assign({}, env.light, { hemiIntensity: Math.max(0.5, env.light.hemiIntensity || 0) }), background: env.background, fog: env.fog };
}

// ======================================================================= putting green
export function buildGolf() {
  const root = new THREE.Group(); root.name = 'golf';
  const env = OUT.golfGreen({ time: 'afternoon', seed: 2 });
  root.add(env.group);
  const [cx, cz] = env.cup;
  const me = V(cx - 0.35, 0, cz + 5.6);
  const dir = V(cx - me.x, 0, cz - me.z).normalize();
  const ballSpot = me.clone().addScaledVector(dir, 1.6);
  const balls = [];
  for (let i = 0; i < 3; i++) {
    const b = P.golfBall(); b.userData.dynamic = true;
    const sd = V(-dir.z, 0, dir.x); b.position.copy(ballSpot).addScaledVector(sd, i * 0.22).addScaledVector(dir, -0.05 * i); b.position.y = 0.047;
    root.add(b); balls.push(b);
  }
  const statics = new THREE.Group();
  const bag = F.golfBag({ seed: 3 }); bag.position.set(me.x - 1.4, 0, me.z + 0.4); bag.rotation.set(0, 0.3, 0.08); statics.add(bag);
  root.add(mergeByMaterial(statics));
  const side = V(-dir.z, 0, dir.x);  // to the right of the putting line
  const stations = { putt: { pos: [me.x, 0, me.z], yaw: Math.atan2(-dir.x, -dir.z), pitch: -0.5 } };
  const buddy = me.clone().addScaledVector(side, 1.45).addScaledVector(dir, 2.3);
  return { group: root, env, cup: V(cx, 0, cz), me, dir, ballSpot, balls, buddy, stations, light: env.light, background: env.background, fog: env.fog };
}

// ======================================================================= backyard barbecue
export function buildBackyard() {
  const root = new THREE.Group(); root.name = 'backyard';
  const env = OUT.backyard({ time: 'golden', seed: 2 });
  root.add(env.group);
  const hz = -8;
  // burgers and corn on the grill grate, a plate on the side shelf
  const food = [];
  const brown = lam(0x6b4630), corn = lam(0xe3c24a);
  const statics = new THREE.Group();
  for (const [x, z] of [[-1.2, hz + 2.4], [-0.7, hz + 2.3]]) {
    statics.add(cyl(0.05, 0.05, 0.02, brown, x - 0.03, 0.8, z, 12));
    const c = cyl(0.025, 0.025, 0.16, corn, x + 0.05, 0.81, z + 0.04, 10); c.rotation.z = PI / 2; statics.add(c);
  }
  const plate = P.plate({ color: 0xf0ece2 }); plate.position.set(-1.2, 0.78, hz + 2.4); statics.add(plate);
  const plate2 = P.plate({ color: 0xf0ece2 }); plate2.position.set(-0.7, 0.78, hz + 2.3); statics.add(plate2);
  const cup = P.paperCup({ lid: false }); cup.position.set(-1.0, 0.78, hz + 2.6); statics.add(cup);
  root.add(mergeByMaterial(statics));
  const stations = { table: st(0.5, hz + 4.3, 0.31, hz + 1.31, -0.22) };
  return { group: root, env, food, stations, light: env.light, background: env.background, fog: env.fog };
}

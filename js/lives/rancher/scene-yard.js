// The Lawson place: barn, feed pen and corrals, built for one time of day (dawn chores or the storm on Day 2).
// Scene space: the chores station is at the origin looking north (-Z). The feed pen is straight ahead, the flatbed
// truck to the left, the hitching rail with Dusty and Rio to the right, the barn beyond the truck.
import * as THREE from '../../three.js';
import { mergeByMaterial } from '../../kit/util.js';
import * as OUT from '../../kit/outdoor.js';
import * as V from '../../kit/vehicles.js';
import * as P from '../../kit/props.js';
import { cow } from '../../kit/animals.js';
import { PI, st, movable, dyn } from './common.js';
const fixed = o => { o.userData.dynamic = false; return o; };
import { feedBunk, hydrant, hoseCoil, grainBarrel, hitchRail, feedTub, scoop } from './props.js';

export function buildYard({ time = 'dawn', seed = 4 } = {}) {
  const root = new THREE.Group(); root.name = 'yard-' + time;
  const storm = time === 'storm';
  const sky = OUT.sky({ time, seed });
  root.add(sky.dome);
  const S = new THREE.Group();                 // statics, merged at the end
  const dynamics = [];                         // separate movable objects
  const b = new OUT.Builder('yard');
  // ground: pasture with a packed-dirt yard and the gravel drive
  S.add(OUT.ground({ size: 220, type: 'pasture', seed, horizon: 420 }));
  const yardDirt = OUT.ground({ size: [30, 26], type: 'dirt', seed: seed + 1, y: 0.012 }); yardDirt.position.set(-3, 0, -5); S.add(yardDirt);
  S.add(OUT.dirtPath({ points: [[-60, 34], [-20, 14], [-4, 6], [8, 5], [40, 12]], width: 3.6, type: 'gravel', y: 0.03 }));
  // barn on the left, doors open toward the yard (+X)
  OUT.barnInto(b, { x: -17, z: -8, ry: PI / 2, doors: 'open' });
  // the windmill and stock tank north of the feed pen, farmhouse to the south-east, round bales by the barn
  OUT.waterTankInto(b, 3, -24, { r: 2.0, h: 1.6 });
  OUT.hayInto(b, -12, 6, { kind: 'round', count: 6, seed: seed + 2, ry: 0.4 });
  OUT.hayInto(b, -10, -16, { kind: 'square', seed: seed + 3, ry: PI / 2 });
  OUT.houseInto(b, { style: 'farmhouse', seed: 9, x: 22, z: 20, ry: -PI * 0.78, litWindows: time === 'dawn' || storm ? 0.6 : false, colors: { wall: 0xe6dcc6, roof: 0x5c5a58 } });
  for (const [x, z, s] of [[16, 10, 3], [30, 12, 5], [-28, -2, 6], [-32, 14, 7], [26, -30, 8]]) OUT.treeInto(b, x, z, { species: 'cottonwood', seed: s, season: 'spring' });
  OUT.streetlightInto(b, -4.5, 3.2, { lit: time === 'dawn' || storm, height: 7, ry: PI });
  S.add(b.build('yard'));
  // feed pen (ranch rail): 8 x 9 m, south fence 3.1 m ahead, gate on the east side
  S.add(OUT.fence({ type: 'ranch-rail', points: [[-4, -3.1], [4, -3.1], [4, -12], [-4, -12], [-4, -3.1]], gates: [{ seg: 1, at: 0.6, width: 3.2 }], seed: seed + 5 }));
  // the big corral further north-east and the pasture fence
  const cor = OUT.corral({ size: [16, 12], seed }); cor.position.set(14, 0, -16); S.add(cor);
  S.add(OUT.fence({ type: 'ranch-rail', points: [[-30, -34], [34, -34], [34, 4]], seed: seed + 6 }));
  // feed bunk on the south fence (right of center), water trough on the left, hydrant and hose beside it
  const bunk = feedBunk({ len: 2.6 }); bunk.position.set(1.0, 0, -2.62); S.add(fixed(bunk));
  const trough = P.waterTrough({ water: true }); trough.position.set(-1.95, 0, -2.55); S.add(trough);
  const hyd = hydrant(); hyd.position.set(-0.75, 0, -2.75); S.add(fixed(hyd));
  const hose = hoseCoil(); hose.position.set(-0.55, 0, -1.95); dynamics.push(hose);
  // flatbed truck parked at an angle on the left, its deck end toward you
  const truck = V.ranchTruck({ bales: 0, seed: 3 });
  const rear = new THREE.Vector3(-1.97, 0, -0.72), dir = new THREE.Vector3(-0.94, 0, -0.34).normalize();
  truck.position.set(rear.x + dir.x * 3.0, 0, rear.z + dir.z * 3.0); truck.rotation.y = Math.atan2(dir.x, dir.z);
  S.add(truck);
  truck.updateMatrixWorld(true);
  const deckY = truck.userData.anchors && truck.userData.anchors.deck ? truck.userData.anchors.deck.y : 0.98;
  const along = (u, side, up = 0) => new THREE.Vector3(rear.x + dir.x * u - dir.z * side, deckY + up, rear.z + dir.z * u + dir.x * side);
  // a stack of square bales on the deck plus the one you carry (rear of the deck)
  for (const [u, s, lvl] of [[1.1, -0.5, 0], [1.1, 0.5, 0], [2.1, -0.5, 0], [2.1, 0.5, 0], [1.6, 0, 1]]) { const hb = P.hayBale({ seed: (u * 10 + s * 3) | 0 }); hb.position.copy(along(u, s, lvl * 0.37)); hb.rotation.y = truck.rotation.y; S.add(hb); }
  const bale = movable(P.hayBale({ seed: 7 })); bale.position.copy(along(0.45, 0.25)); bale.rotation.y = truck.rotation.y + PI / 2; dynamics.push(bale);
  // hitching rail on the right with grain barrel, scoop and two rubber feed tubs
  const rail = hitchRail(3.2); rail.position.set(3.35, 0, -0.45); rail.rotation.y = PI / 2; S.add(fixed(rail));
  const barrel = grainBarrel(); barrel.position.set(1.45, 0, -0.75); S.add(fixed(barrel));
  const sc = scoop(); sc.position.set(1.45, 0.9, -0.75); sc.rotation.y = 0.6; dynamics.push(sc);
  const tubs = [];
  for (const z of [-1.15, 0.35]) { const tb = feedTub(); tb.position.set(2.85, 0, z); S.add(fixed(tb)); tubs.push(tb); }
  // ranch things lying about
  const saddle = P.saddle(); saddle.position.set(3.35, 0.92, 0.75); saddle.rotation.y = 0; S.add(saddle);
  const fork = P.pitchfork(); fork.position.set(-0.2, 0.75, -2.95); fork.rotation.set(0, 0.1, 1.2); S.add(fork);
  const buck = P.feedBucket({ fill: 0 }); buck.position.set(-2.95, 0, -1.9); S.add(buck);
  // tractor and stock trailer behind you
  const tr = V.tractor({ seed: 2 }); tr.position.set(-7.2, 0, 4.6); tr.rotation.y = PI * 0.15; S.add(tr);
  const trl = V.stockTrailer({ seed: 2 }); trl.position.set(7.5, 0, 6.5); trl.rotation.y = -PI / 2 + 0.2; S.add(trl);
  // backdrop and merge
  S.add(OUT.backdrop({ type: 'mountains', time, seed: seed + 7 }));
  const merged = mergeByMaterial(S); merged.name = 'yard-static';
  root.add(merged);
  for (const d of dynamics) { d.userData.dynamic = true; root.add(d); }
  // the dynamic fills inside the bunk and tubs came through the merge as separate objects: start them hidden
  const fills = { hay: bunk.userData.hay, grain: tubs.map(t => t.userData.grain) };
  fills.hay.visible = false; for (const g of fills.grain) g.visible = false;
  // effects: a little dust (dawn) or rain (storm)
  const fx = [];
  if (storm) { const rn = OUT.rain({ area: [26, 26], count: 700, alpha: 0.32 }); root.add(rn.group); fx.push(rn); }
  const du = OUT.dust({ area: { x: 0, z: -7, w: 8, d: 8 }, count: storm ? 10 : 6, alpha: storm ? 0.16 : 0.1, seed: 3 }); root.add(du.group); fx.push(du);
  // invisible pick volumes over the merged feed bunk, trough and the first feed tub (place-task slots)
  const pickMat = new THREE.MeshBasicMaterial({ visible: false });
  const pk = (name, w, h, d, x, y, z) => { const g = dyn(name, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pickMat)); g.position.set(x, y, z); root.add(g); return g; };
  const slotPicks = { bunk: pk('bunkPick', 2.4, 0.5, 0.7, 1.0, 0.7, -2.62), trough: pk('troughPick', 1.7, 0.5, 0.6, -1.95, 0.4, -2.55), tubs: pk('tubPick', 0.6, 0.35, 2.0, 2.85, 0.2, -0.4) };
  const stations = {
    chores: st(0, 2.0, 0, -3, -0.2),   // truck and bale on the left, trough, bunk, scoop and tubs across the view
    horses: st(2.2, -2.2, 4.2, -1.0, -0.2),
    storm: st(0.4, 1.4, -1.0, -4, -0.12),
  };
  // spots for people and animals: [x, z, yaw (front +Z)]
  const spots = {
    dusty: [5.45, -1.15, -PI / 2], rio: [5.45, 0.4, -PI / 2],
    emma: [2.4, 1.5, -2.6], emmaStorm: [-1.6, -1.2, 2.6], scout: [0.45, -1.25, -0.4], scoutStorm: [1.5, -0.3, -2.2],
    cows: [[-2.4, -4.3, 0.1], [0.2, -4.15, -0.05], [1.6, -4.2, 0.08], [2.9, -4.4, -0.12], [-1.0, -7.5, 0.9], [2.2, -8.8, -2.4]],
  };
  // the cows in the feed pen (the first four wait along the bunk)
  const cows = spots.cows.map((c, i) => { const a = cow({ breed: i % 3 === 2 ? 'hereford' : 'angus', seed: 80 + i }); a.group.position.set(c[0], 0, c[1]); a.group.rotation.y = c[2]; a.pose(i < 4 ? 'stand' : 'graze', { snap: true }); a.play(i < 4 ? 'idle' : 'graze'); root.add(a.group); return a; });
  return {
    cows,
    group: root, stations, light: sky.light, background: sky.background, fog: sky.fog, spots,
    items: { bale, scoop: sc, hose }, slots: slotPicks, tubs, fills,
    update(dt, t) { sky.update(dt, t); for (const f of fx) f.update(dt, t); for (const c of cows) c.update(dt, t); },
  };
}

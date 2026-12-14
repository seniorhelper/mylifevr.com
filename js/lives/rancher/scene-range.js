// The open range north of the Lawson place: the overlook where you count the herd, the south fence that needs
// mending, the cross fence with the gate into the fresh pasture, and (storm copy) the windbreak and loafing shed.
// Riding stations put your eyes about 0.8 m above Dusty's seat; Dusty stands under the station.
import * as THREE from '../../three.js';
import { mergeByMaterial } from '../../kit/util.js';
import * as OUT from '../../kit/outdoor.js';
import * as P from '../../kit/props.js';
import { cow, calf, herd } from '../../kit/animals.js';
import { PI, V, st, lam, pho, basic, box, cyl, grp, dyn, wire, boardMat, shadow } from './common.js';
import { fenceStretcher } from './props.js';

export const SEAT = 1.5925;                       // horse saddle seat height (animals kit, tacked horse)
export const RIDE_Y = SEAT + 0.8 - 1.6;           // station floor y so the eyes sit 0.8 m above the seat

const ride = (x, z, tx, tz, pitch = -0.2) => st(x, z, tx, tz, pitch, RIDE_Y);
const fixed = o => { o.userData.dynamic = false; return o; };

/** Invisible pick sphere that rides along with an animal (hold and find targets). */
const PICK = new THREE.MeshBasicMaterial({ visible: false });
export function proxy(a, y = 1.0, z = 0.2, r = 0.45) { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), PICK); o.position.set(0, y, z); o.userData.dynamic = true; a.group.add(o); return o; }

export function buildRange({ time = 'morning', seed = 5 } = {}) {
  const storm = time === 'storm';
  const root = new THREE.Group(); root.name = 'range-' + time;
  const sky = OUT.sky({ time, seed });
  root.add(sky.dome);
  const S = new THREE.Group(), animals = [], updaters = [];
  const T = OUT.terrain({ size: 420, seed, relief: 7, type: 'dry-grass', flat: 52, segments: 80 });
  S.add(T.group);
  const h = T.heightAt;
  const b = new OUT.Builder('range');
  // distant cottonwoods along a creek, the spruce windbreak to the east, sage clumps
  const r = (() => { let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); })();
  for (let i = 0; i < 8; i++) { const x = -110 + i * 26 + r() * 10, z = -70 - r() * 50; OUT.treeInto(b, x, z, { species: 'cottonwood', seed: i + 2, y: h(x, z) - 0.1, lod: 1, season: 'spring' }); }
  for (let i = 0; i < 9; i++) { const x = 16 + (i % 3) * 3.2 + r(), z = -16 - Math.floor(i / 3) * 4 - r() * 1.5; OUT.treeInto(b, x + (storm ? 0 : 20), z - (storm ? 0 : 20), { species: 'spruce', seed: 40 + i, y: 0, lod: 1 }); }
  for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 70, z = -6 - r() * 40; if (Math.abs(x) < 4 && z > -12) continue; OUT.shrubInto(b, x, z, { seed: 60 + i, size: 0.5 + r() * 0.4, tint: 0x8a9a74 }); }
  S.add(b.build('range'));
  S.add(OUT.grassTufts({ area: [80, 80], count: 2200, kind: 'wheat', seed, heightAt: h, keepOut: [] }));
  S.add(OUT.grassTufts({ area: [90, 90], count: 400, kind: 'weed', seed: seed + 1, heightAt: h }));
  S.add(OUT.backdrop({ type: 'mountains', time, seed: seed + 7 }));
  // windmill and stock tank on the rise to the north-west
  const mill = OUT.windmill({ height: 9 }); mill.position.set(-38, h(-38, -52) - 0.1, -52); root.add(mill); updaters.push(dt => mill.userData.update && mill.userData.update(dt));
  { const bt = new OUT.Builder('tank'); OUT.waterTankInto(bt, -34, -50, { r: 2.2, h: 0.9 }); S.add(bt.build('tank')); }

  // the herd, spread out north of the overlook (static and merged per breed)
  const hd = herd({ count: storm ? 18 : 24, area: storm ? [22, 12] : [34, 16], seed: seed + 11, breed: 'mixed', calves: 0.25, center: storm ? [14, -28] : [-6, -36] });
  root.add(hd.group);

  // south fence along z = 8.9 with a 3.2 m span you rebuild (between x = -31.6 and -28.4)
  const FZ = 8.9;
  S.add(OUT.fence({ type: 'barbed-wire', points: [[-70, FZ], [-31.6, FZ]], seed: seed + 2 }));
  S.add(OUT.fence({ type: 'barbed-wire', points: [[-28.4, FZ], [60, FZ]], seed: seed + 3 }));
  // cross fence with the gate into the fresh pasture (gate centered at x = 26 on z = -4)
  const gf = OUT.fence({ type: 'barbed-wire', points: [[60, -4], [12, -4], [12, -60]], gates: [{ seg: 0, at: (60 - 26) / 48, width: 4 }], seed: seed + 4 });
  const gate = gf.userData.gates[0];
  root.add(gate.pivot); S.add(gf);

  const parts = {};
  const out = { group: root, parts, heightAt: h, herd: hd, animals };

  if (!storm) {
    // ---------------------------------------------------------------- the count (find the stray calf)
    const count = grp('count'); count.userData.dynamic = true; root.add(count);
    const stray = calf({ breed: 'hereford', seed: 21 }); stray.group.position.set(-8.6, 0, -9.4); stray.group.rotation.y = 0.9; stray.pose('stand', { snap: true }); stray.play('idle');
    const lying = cow({ breed: 'angus', seed: 22 }); lying.group.position.set(5.6, 0, -10.4); lying.group.rotation.y = -2.4; lying.pose('lie', { snap: true }); lying.play('idle');
    const mom = cow({ breed: 'hereford', seed: 23 }); mom.group.position.set(-2.6, 0, -17.2); mom.group.rotation.y = 0.6; mom.pose('stand', { snap: true }); mom.play('idle');
    const nurseCow = cow({ breed: 'angus', seed: 24 }); nurseCow.group.position.set(10.4, 0, -15.0); nurseCow.group.rotation.y = -PI / 2; nurseCow.pose('graze', { snap: true }); nurseCow.play('graze');
    const nurseCalf = calf({ breed: 'angus', seed: 25 }); nurseCalf.group.position.set(10.1, 0, -14.1); nurseCalf.group.rotation.y = PI / 2 + 0.25; nurseCalf.pose('stand', { snap: true }); nurseCalf.play('eat');
    for (const a of [stray, lying, mom, nurseCow, nurseCalf]) { count.add(a.group); animals.push(a); }
    // salt lick by the mother cow
    const salt = P.saltLick(); salt.position.set(-1.7, 0, -16.6); S.add(fixed(salt));
    parts.count = { group: count, stray, lying, mom, nurseCow, nurseCalf,
      targets: { stray: proxy(stray, 0.55, 0.1, 0.5), lying: proxy(lying, 0.6, 0.2, 0.8), mom: proxy(mom, 1.0, 0.3, 0.8), pair: proxy(nurseCow, 0.9, 0.2, 0.9) } };

    // ---------------------------------------------------------------- the fence span
    const span = grp('fenceSpan'), X0 = -31.6, X1 = -28.4, XM = -30.0, steel = pho(0x6e6a66, 50, 0x555555), post = lam(0x9a9286);
    for (const [x, y] of [[XM, 0]]) { const p = cyl(0.065, 0.075, 1.38, post, x, 0.69 + y, FZ); span.add(p); }
    span.add(shadow(0.18, 0.18, 0.35)); span.children[span.children.length - 1].position.set(XM, 0.02, FZ);
    const strands = [0.32, 0.62, 1.18];
    for (const y of strands) { span.add(wire([[X0, y, FZ + 0.03], [XM, y - 0.01, FZ + 0.08], [X1, y, FZ + 0.03]], 0.0045, steel, 8, 4)); }
    S.add(span);
    // the broken strand: two ends curling down to the grass (shown until you pull it tight)
    const broken = dyn('brokenWire',
      wire([[X0, 0.92, FZ + 0.03], [X0 + 0.55, 0.82, FZ + 0.1], [X0 + 1.0, 0.45, FZ + 0.22], [X0 + 1.25, 0.12, FZ + 0.3], [X0 + 1.1, 0.04, FZ + 0.38]], 0.0045, steel, 18, 4),
      wire([[X1, 0.92, FZ + 0.03], [X1 - 0.5, 0.78, FZ + 0.12], [X1 - 0.85, 0.4, FZ + 0.25], [X1 - 0.95, 0.08, FZ + 0.33], [X1 - 0.75, 0.03, FZ + 0.4]], 0.0045, steel, 18, 4));
    root.add(broken);
    // the strand pulled tight (ends overlapping at the splice), and the finished splice wrap
    const tight = dyn('tightWire', wire([[X0, 0.92, FZ + 0.03], [XM, 0.915, FZ + 0.08], [X1, 0.92, FZ + 0.03]], 0.0045, steel, 8, 4));
    root.add(tight);
    const splice = dyn('splice');
    for (let i = 0; i < 6; i++) { const c = cyl(0.008, 0.008, 0.012, steel, -30.85 + i * 0.018, 0.917, FZ + 0.068, 6); c.rotation.z = PI / 2; splice.add(c); }
    root.add(splice);
    // staples at the middle post (one per strand), hidden until hammered
    const stMat = pho(0x8c8c8c, 60, 0x777777), staples = [];
    for (const y of [1.18, 0.92, 0.62, 0.32]) { const s = box(0.03, 0.008, 0.01, stMat, XM, y, FZ + 0.075); s.userData.dynamic = true; root.add(s); staples.push(s); }
    // tools: the stretcher lying on the grass by the left post, the hammer and staple bag near the middle post
    const stretcher = fenceStretcher(); stretcher.position.set(X0 + 0.45, 0.03, FZ + 0.55); stretcher.rotation.set(0, 0.4, PI / 2); root.add(stretcher);
    const stretcherOn = { pos: V(X0 + 0.18, 0.92, FZ + 0.12), rot: new THREE.Euler(0, 0, -PI / 2 + 0.08) };
    const stretcherOff = { pos: stretcher.position.clone(), rot: stretcher.rotation.clone() };
    const hammer = P.hammer(); hammer.userData.dynamic = true; hammer.position.set(XM + 0.25, 1.0, FZ + 0.32); hammer.rotation.set(0, 0, 0.3); root.add(hammer);
    const hammerRest = { pos: hammer.position.clone(), rot: hammer.rotation.clone() };
    const coil = P.barbedWireCoil(); coil.position.set(X1 + 0.6, 0, FZ + 0.6); S.add(fixed(coil));
    const gloves = P.workGloves ? P.workGloves() : null; if (gloves) { gloves.position.set(X1 + 0.35, 0.02, FZ + 0.9); S.add(fixed(gloves)); }
    // pick proxies
    const pick = new THREE.MeshBasicMaterial({ visible: false });
    const pk = (name, w, hh, d, x, y, z) => { const g = dyn(name, new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), pick)); g.position.set(x, y, z); root.add(g); return g; };
    parts.fence = { broken, tight, splice, staples, stretcher, stretcherOn, stretcherOff, hammer, hammerRest,
      spliceAt: pk('spliceAt', 0.3, 0.2, 0.2, -30.8, 0.92, FZ + 0.08), postAt: pk('middlePost', 0.25, 1.1, 0.25, XM, 0.75, FZ),
      leftPost: pk('leftPost', 0.25, 0.6, 0.25, X0, 0.95, FZ) };

    // ---------------------------------------------------------------- the gate bunch: five pairs' worth of cattle
    const gateG = grp('gateBunch'); gateG.userData.dynamic = true; root.add(gateG);
    const herdAt = [
      { k: 'cow', breed: 'angus', at: [25.6, 1.4], d: 0.0 }, { k: 'cow', breed: 'hereford', at: [27.4, 2.2], d: 0.07 },
      { k: 'calf', breed: 'angus', at: [24.6, 2.6], d: 0.13 }, { k: 'cow', breed: 'angus', at: [28.6, 3.4], d: 0.2 },
      { k: 'calf', breed: 'hereford', at: [26.4, 3.6], d: 0.26 }, { k: 'cow', breed: 'hereford', at: [24.2, 4.0], d: 0.32 },
    ];
    const bunch = herdAt.map((c, i) => {
      const a = (c.k === 'cow' ? cow : calf)({ breed: c.breed, seed: 30 + i });
      const dest = [21.0 + (i % 3) * 2.3 + (i > 2 ? 0.6 : 0), -10 - (i % 2) * 2.4 - (i > 2 ? 2.2 : 0)];
      const pts = [V(c.at[0], 0, c.at[1]), V(26 + (i % 2 ? 0.5 : -0.5), 0, -2.2), V(26 + (i % 2 ? 0.4 : -0.4), 0, -5.8), V(dest[0], 0, dest[1])];
      const lens = [0]; for (let j = 1; j < pts.length; j++) lens.push(lens[j - 1] + pts[j].distanceTo(pts[j - 1]));
      a.group.position.copy(pts[0]); a.group.rotation.y = Math.atan2(pts[1].x - pts[0].x, pts[1].z - pts[0].z);
      a.pose('stand', { snap: true }); a.play(i % 3 === 2 ? 'graze' : 'idle');
      gateG.add(a.group); animals.push(a);
      return { a, pts, lens, d: c.d, s: -1, moving: false };
    });
    parts.gate = { group: gateG, gate, bunch, targets: [proxy(bunch[0].a, 1.0, 0.4, 0.3), proxy(bunch[3].a, 1.0, 0.4, 0.3), proxy(bunch[5].a, 1.0, 0.4, 0.3)] };
  } else {
    // ---------------------------------------------------------------- storm: the bunch you push to the windbreak
    const shed = grp('shed'), wood = boardMat(0x8f7a62), tin = pho(0x8a9096, 30, 0x444444);
    const SX = 15.5, SZ = -11;
    for (const [dx, dz] of [[-3, -2.2], [3, -2.2], [-3, 2.2], [3, 2.2], [0, -2.2], [0, 2.2]]) shed.add(box(0.16, 2.8, 0.16, wood, SX + dx * 0.5 + (dx < 0 ? 0 : 0), 1.4, SZ + dz));
    shed.add(box(0.12, 2.6, 4.6, wood, SX + 1.6, 1.3, SZ));
    const roof = box(3.6, 0.06, 5.0, tin, SX, 2.75, SZ); roof.rotation.z = -0.12; shed.add(roof);
    S.add(shed);
    const bunchG = grp('stormBunch'); bunchG.userData.dynamic = true; root.add(bunchG);
    const list = [[-2.2, -7.4, 'angus', 'cow'], [0.6, -8.6, 'hereford', 'cow'], [2.6, -7.0, 'angus', 'calf'], [-0.8, -10.6, 'angus', 'cow'], [3.6, -10.2, 'hereford', 'cow'], [-3.4, -10.2, 'hereford', 'calf']];
    const bunch = list.map(([x, z, breed, k], i) => {
      const a = (k === 'cow' ? cow : calf)({ breed, seed: 50 + i });
      const dest = V(12.2 + (i % 3) * 1.5, 0, SZ - 1.6 + Math.floor(i / 3) * 2.4 + (i % 2) * 0.6);
      a.group.position.set(x, 0, z); a.group.rotation.y = PI / 2 + (i % 2 ? 0.3 : -0.25);
      a.pose('stand', { snap: true }); a.play('idle');
      bunchG.add(a.group); animals.push(a);
      return { a, from: V(x, 0, z), to: dest, moving: false };
    });
    // the outrun ribbon you trace for Scout (behind the bunch, then around to the far side)
    const path = [V(-2.6, 0.06, -3.6), V(-5.6, 0.06, -6.4), V(-6.4, 0.06, -10.4), V(-4.0, 0.06, -13.4), V(0.4, 0.06, -14.0), V(4.2, 0.06, -12.6)];
    const curve = new THREE.CatmullRomCurve3(path);
    const N = 80, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const p = curve.getPoint(i / N), t = curve.getTangent(i / N), nx = -t.z, nz = t.x, l = Math.hypot(nx, nz) || 1, w = 0.16;
      pos.push(p.x + nx / l * w, p.y, p.z + nz / l * w, p.x - nx / l * w, p.y, p.z - nz / l * w);
      if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setIndex(idx);
    const ribbon = new THREE.Mesh(rg, basic(0xf2d27a, { transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
    ribbon.userData.dynamic = true; ribbon.renderOrder = 2; root.add(ribbon);
    parts.storm = { bunch, path: curve.getSpacedPoints(24), ribbon, shed: { x: SX, z: SZ } };
  }

  // merge statics
  const merged = mergeByMaterial(S); merged.name = 'range-static'; root.add(merged);
  // things hidden at the start (they had to be visible for the merge pass to keep them)
  if (parts.fence) { parts.fence.tight.visible = false; parts.fence.splice.visible = false; for (const s of parts.fence.staples) s.visible = false; }
  if (parts.storm) parts.storm.ribbon.visible = false;

  // weather effects
  const fx = [];
  if (storm) { const rn = OUT.rain({ area: [28, 28], count: 800, alpha: 0.34, z: -4 }); root.add(rn.group); fx.push(rn); }

  out.stations = storm
    ? { storm: ride(0, 0, 1.5, -9, -0.24) }
    : {
      ride: ride(0, 0, -0.5, -10, -0.16),
      fence: st(-30.0, 10.55, -30.0, FZ, -0.3),
      gate: ride(26, 7.2, 26, -2, -0.24),
      lunch: st(8.0, 13.3, 9.6, 9.8, -0.3),
    };
  out.light = sky.light; out.background = sky.background; out.fog = sky.fog;
  out.update = (dt, t) => {
    sky.update(dt, t);
    for (const f of fx) f.update(dt, t);
    for (const u of updaters) u(dt, t);
    for (let i = 0; i < animals.length; i++) { const a = animals[i]; if (a.group.parent && a.group.parent.visible !== false && a.group.visible) a.update(dt, t); }
  };
  void lam;
  return out;
}

/** Place a horse so its saddle seat sits under a riding station (the rider looks along the station yaw). */
export function seatHorse(horse, station) {
  const yaw = station.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw);   // look direction
  const sz = horse.anchors && horse.anchors.saddle ? horse.anchors.saddle.z : 0.8;
  horse.group.position.set(station.pos[0] - fx * sz, station.pos[1] - RIDE_Y, station.pos[2] - fz * sz);
  horse.group.rotation.set(0, Math.atan2(fx, fz), 0);
}

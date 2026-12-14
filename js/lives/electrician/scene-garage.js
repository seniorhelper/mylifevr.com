// Electrician life: Gene Porter's garage (the dead circuit). A real garage shell from the room kit, a workbench,
// a chest freezer, shelves, the family car, and the electrical pieces the tasks use: the load center, the
// receptacles on the bench wall, the lockout kit, the tester and the meter.
import * as THREE from '../../three.js';
import { mergeByMaterial } from '../../kit/util.js';
import { V, PI, st, box, cyl, dyn, grp, compact, stat, lam, pho, basic, tube, pickMat, signPlane } from './common.js';
import { M, receptacle, nailBox, voltageTester, setTesterLed, multimeter, lockoutSet, lockoutPouch, loadCenter } from './gear.js';

export const GZ = -3.4;          // north wall plane (room is 6.4 x 6.8 centered on the origin)
const WY = 1.15;                 // device height on the bench wall
export const X = { panel: -0.85, live: -0.25, g1: 0.55, g2: 1.15, bench: 0.85, freezer: -0.2 };

/** A device on the wall with its cover plate. Origin on the wall plane at the device center. */
function plate() { const g = grp('plate'); g.add(box(0.07, 0.115, 0.006, pho(0xf1efe9, 40, 0x2a2a2a), 0, 0, 0.003)); return g; }

export function buildGarage(ctx) {
  const R = ctx.kit.room, F = ctx.kit.furniture, Pr = ctx.kit.props, Vh = ctx.kit.vehicles;
  const room = R.preset('garage', {
    time: 'day', seed: 31, outlets: false, walls: 'paint:#d6d2c6',
    openings: [{ wall: 's', type: 'garage-door', x: 0, w: 4.9, h: 2.13, door: { open: 0.42 } },
      { wall: 'n', type: 'door', x: 2.3, door: { style: 'six-panel', swing: 'in-right', open: 0.0 }, view: 'none' },
      { wall: 'e', type: 'window', x: -1.2, w: 0.9, h: 0.9, sill: 1.2, style: 'slider' }],
  });
  const R0 = room;
  const group = new THREE.Group(); group.name = 'garage'; group.add(room.group);
  const s = new THREE.Group();
  // ---- furniture and the lived-in clutter
  const bench = F.workbench({ w: 1.3, h: 0.9, d: 0.62, vise: true, wood: 'pine' }); bench.position.set(X.bench, 0, GZ + 0.31); s.add(bench);
  const peg = F.pegboard({ w: 1.3, h: 0.56 }); peg.position.set(X.bench, 1.62, GZ + 0.002); s.add(peg);
  // chest freezer under the live outlet
  const fz = grp('freezer');
  fz.add(box(0.78, 0.82, 0.62, pho(0xeeeeea, 30, 0x333333), 0, 0.41, 0), box(0.8, 0.06, 0.64, pho(0xf4f4f0, 30, 0x333333), 0, 0.85, 0));
  fz.add(box(0.22, 0.03, 0.02, lam(0x9a9c9e), 0, 0.78, 0.322));
  fz.position.set(X.freezer, 0, GZ + 0.34); s.add(fz);
  const cordF = tube([[X.live, WY - 0.03, GZ + 0.01], [X.live + 0.02, WY - 0.2, GZ + 0.03], [X.freezer + 0.25, 0.86, GZ + 0.06]], 0.004, lam(0x2a2a2a)); s.add(cordF);
  const shelf = F.shelvingUnit({ w: 1.2, h: 1.83, d: 0.46, kind: 'steel', seed: 7 }); shelf.position.set(-2.55, 0, GZ + 0.25); s.add(shelf);
  const shelf2 = F.shelvingUnit({ w: 1.2, h: 1.83, d: 0.46, kind: 'steel', seed: 9 }); shelf2.position.set(-2.95, 0, -1.6); shelf2.rotation.y = PI / 2; s.add(shelf2);
  const chest = F.toolChest({ color: 'red' }); chest.position.set(2.75, 0, -1.2); chest.rotation.y = -PI / 2; s.add(chest);
  const bin = F.bin({ kind: 'trash' }); bin.position.set(2.85, 0, 0.0); s.add(bin);
  const ladder = F.ladder({ kind: 'step' }); ladder.position.set(-2.95, 0, 0.4); ladder.rotation.y = PI / 2; s.add(ladder);
  if (Vh && Vh.parkedCar) { const car = Vh.parkedCar({ kind: 'sedan', seed: 6, color: 0x5d6a74 }); car.position.set(0.9, 0, 1.2); car.rotation.y = PI; s.add(car); }
  // bench clutter: a half-built birdhouse, clamps, a coffee can of pencils
  const ply = box(0.18, 0.02, 0.14, lam(0xc49a64), X.bench - 0.4, 0.91, GZ + 0.42); s.add(ply);
  const bh = grp('birdhouse', box(0.14, 0.16, 0.13, lam(0xbf9461), 0, 0.08, 0), box(0.17, 0.012, 0.16, lam(0x9b7348), 0, 0.17, 0));
  bh.add(cyl(0.02, 0.02, 0.005, lam(0x2a2018), 0, 0.1, 0.066).rotateX(PI / 2)); bh.position.set(X.bench + 0.45, 0.9, GZ + 0.3); s.add(bh);
  const cup = Pr.pencilCup({ seed: 4 }); cup.position.set(X.bench + 0.18, 0.9, GZ + 0.12); s.add(cup);
  const mug = Pr.mug({ color: 0x7a3f34 }); mug.position.set(X.bench - 0.15, 0.9, GZ + 0.5); s.add(mug);
  const fe = F.fireExtinguisher({ wall: true }); fe.position.set(2.95, 0.95, GZ + 0.002); s.add(fe);
  const cal = F.wallArt({ kind: 'land2', w: 0.42, frame: 'black' }); cal.position.set(-2.0, 1.55, GZ + 0.002); s.add(cal);
  // conduit-style cable runs above the panel into the ceiling
  for (const dx of [-0.08, 0, 0.08]) s.add(box(0.022, 2.75 - 1.75, 0.022, lam(0xd8d6d0), X.panel + dx, 1.75 + (2.75 - 1.75) / 2, GZ + 0.04));
  // the visible cable from the panel to the bench outlets is inside the wall (finished garage): nothing to draw
  // device plates
  { const p = plate(); p.position.set(X.live, WY, GZ); s.add(p); }
  // ---- dynamic: the load center
  const slots = [
    { label: 'KITCHEN', amp: 20 }, { label: 'FURNACE', amp: 15 }, { label: 'BATH', amp: 20 }, { label: 'BEDROOMS', amp: 15 },
    { label: 'LIVING RM', amp: 15 }, { label: 'DINING', amp: 20 }, { label: 'GARAGE WALL', amp: 20, hi: true }, { label: 'FREEZER', amp: 20 },
    { label: 'LAUNDRY', amp: 20 }, { label: 'OUTSIDE', amp: 15 }, { label: 'DISHWASHER', amp: 20 }, { label: 'MICROWAVE', amp: 20 },
    { label: 'SPACE', empty: true }, { label: 'SPACE', empty: true }, { label: 'SPACE', empty: true }, { label: 'SPACE', empty: true },
  ];
  const lc = loadCenter({ rows: 8, slots, directory: true, door: 2.55, key: 'gene', live: [6] });
  lc.group.position.set(X.panel, 1.12, GZ); group.add(lc.group);
  const ckt = 6;                                   // GARAGE WALL breaker index
  const brk = lc.handles[ckt];
  const brkWorld = lc.slotPos(ckt).add(lc.group.position);
  // pick proxies on the panel (breaker handle region and the directory card)
  const proxy = (name, w, h, d, x, y, z) => { const g = dyn(name, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pickMat())); g.position.set(x, y, z); group.add(g); return g; };
  const breakerPick = proxy('breakerPick', 0.1, 0.05, 0.05, brkWorld.x, brkWorld.y, brkWorld.z + 0.02);
  const dirPick = dyn('dirPick'); lc.dirCard.add(dirPick); dirPick.add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.03), pickMat()));
  // the lockout on the breaker (hidden until step 3)
  const lock = lockoutSet(); lock.position.set(brkWorld.x + 0.012, brkWorld.y, brkWorld.z + 0.02); lock.visible = false; group.add(lock);
  // tools on the freezer lid
  const top = 0.88;
  const pouch = lockoutPouch(); pouch.position.set(X.freezer - 0.2, top, GZ + 0.45); pouch.rotation.y = 0.2; group.add(pouch);
  const tester = voltageTester(); tester.position.set(X.freezer + 0.18, top, GZ + 0.42); tester.rotation.y = -0.4; group.add(tester);
  // pick proxies for the tester steps: the freezer outlet (known live) twice (before and after), and the dead outlet G1
  const livePickA = proxy('livePickA', 0.09, 0.14, 0.05, X.live, WY, GZ + 0.05);
  const livePickB = proxy('livePickB', 0.09, 0.14, 0.05, X.live, WY, GZ + 0.035);
  const g1Pick = proxy('g1Pick', 0.09, 0.14, 0.05, X.g1, WY, GZ + 0.04);
  // ---- the live freezer outlet (a separate circuit) and the work outlets
  const liveDev = stat(receptacle()); liveDev.position.set(X.live, WY, GZ + 0.012); s.add(liveDev);
  const plugF = grp('plug', box(0.03, 0.035, 0.03, lam(0x2a2a2a), 0, 0, 0.015)); plugF.position.set(X.live, WY - 0.016, GZ + 0.02); s.add(plugF);
  // G1: the culprit (pulled out of its box during troubleshooting); G2 downstream (also pulled out)
  const g1 = buildOpenBox(X.g1, true), g2 = buildOpenBox(X.g2, false);
  group.add(g1.group, g2.group);
  // the closed look (before troubleshooting and after the fix): both devices in the wall behind their plates
  const cl = grp('closedDevices');
  for (const x of [X.g1, X.g2]) { const p = plate(); p.position.set(x, WY, GZ); const d = stat(receptacle()); d.position.set(x, WY, GZ + 0.012); cl.add(p, d); }
  const closedDevs = compact(cl); group.add(closedDevs);
  // the meter on the bench
  const meter = multimeter(); meter.position.set(X.bench - 0.2, 0.9, GZ + 0.36); meter.rotation.y = 0.25; group.add(meter);
  const sign = signPlane('gz-note', ['Gene\'s Shop'], 0.32, 0.08, { bg: '#e9dfc8', fg: '#4a3a28', bar: null, px: 110, basicMat: false }); sign.position.set(X.bench, 1.95, GZ + 0.01); s.add(sign);
  group.add(mergeByMaterial(s));
  // ---- wiring task pieces (on G1): three pigtails from the splices, the new device, connected wires
  const wiring = buildWiring(X.g1);
  group.add(wiring.group);

  const tasks = {
    setState(mode) {
      // mode: 'closed' (plates on) | 'open' (devices pulled for troubleshooting) | 'wire' (old device out, pigtails ready) | 'done'
      const closed = mode === 'closed', open = mode === 'open', wire = mode === 'wire', done = mode === 'done';
      closedDevs.visible = closed || done;
      g1.group.visible = open; g2.group.visible = open || wire;
      wiring.group.visible = wire; if (wire) wiring.reset();
    },
    setBreaker(on) { brk.rotation.x = on ? -0.35 : 0.35; },
    setLock(on) { lock.visible = on; pouch.visible = !on; },
    resetTester() { tester.position.set(X.freezer + 0.18, top, GZ + 0.42); tester.rotation.set(0, -0.4, 0); setTesterLed(tester, false); },
    /** move the tester's probes to a device on the wall (x) and light it or not */
    testAt(x, live) { tester.position.set(x + 0.05, WY - 0.14, GZ + 0.09); tester.rotation.set(-1.25, 0, 0); setTesterLed(tester, live); },
  };
  tasks.setState('closed'); tasks.setBreaker(true);
  const stations = {
    door: st(1.9, 0, -1.6, 0.6, -3.4, -0.12),
    panel: st(0.12, 0, -1.78, 0.0, GZ, -0.22),
    bench: st(X.bench, 0, GZ + 0.72, X.bench, GZ, -0.42),
    device: st(X.g1, 0, GZ + 0.66, X.g1, GZ, -0.56),
    wide: st(0.6, 0, -0.9, -0.2, GZ, -0.18),
  };
  const light = Object.assign({}, R0.lightInfo.light, { hemiIntensity: (R0.lightInfo.light.hemiIntensity || 1) * 1.05 });
  return {
    group, stations, light, background: R0.lightInfo.background, room,
    lc, brk, breakerPick, dirPick, livePickA, livePickB, g1Pick, lock, pouch, tester, g1, g2, closedDevs, wiring, meter, tasks, WY,
    spots: { gene: [2.1, -2.3], ray: [-0.6, -2.3] },
  };
}

// ---------------------------------------------------------------- an opened box with the device pulled out
function buildOpenBox(x, culprit) {
  const g = dyn(culprit ? 'g1open' : 'g2open'), gs = grp('openStatic');
  const bx = nailBox(); bx.position.set(x, WY, GZ + 0.004); gs.add(stat(bx));
  // two cables enter from the top and bottom (line and load); conductors fold out to the device held 9 cm out
  const dev = receptacle({ damaged: culprit }); dev.position.set(x, WY, GZ + 0.09); dev.rotation.x = -0.12; gs.add(stat(dev));
  const sc = dev.userData.screws, w = (p) => V(x + p.x, WY + p.y, GZ + 0.09 + p.z);
  const ins = { blk: M.blackIns(), wht: M.whiteIns(), cu: M.copper() };
  const r = 0.0021;
  // line side (top cable) to the top screws; load side (bottom cable) to the bottom screws
  gs.add(tube([[x - 0.004, WY + 0.03, GZ - 0.04], [x + 0.01, WY + 0.03, GZ + 0.03], w(sc.brass[1])], r, ins.blk));
  gs.add(tube([[x - 0.01, WY + 0.03, GZ - 0.04], [x - 0.012, WY + 0.03, GZ + 0.03], w(sc.silver[1])], r, ins.wht));
  gs.add(tube([[x + 0.004, WY - 0.03, GZ - 0.04], [x + 0.012, WY - 0.03, GZ + 0.03], w(sc.brass[0])], r, ins.blk));
  // grounds twisted to the green screw
  gs.add(tube([[x, WY + 0.02, GZ - 0.04], [x + 0.004, WY - 0.02, GZ + 0.04], w(sc.green)], 0.0012, ins.cu));
  // the load-side neutral: on the culprit it has slid out of its push-in hole (darkened end, hanging)
  let loose = null;
  if (culprit) {
    loose = dyn('looseNeutral');
    loose.add(tube([[x - 0.008, WY - 0.03, GZ - 0.04], [x - 0.02, WY - 0.04, GZ + 0.04], [x - 0.03, WY - 0.06, GZ + 0.09], [x - 0.026, WY - 0.075, GZ + 0.11]], r, ins.wht));
    loose.add(tube([[x - 0.026, WY - 0.075, GZ + 0.11], [x - 0.024, WY - 0.083, GZ + 0.118]], r * 1.05, M.scorch()));
    g.add(loose);
  } else {
    gs.add(tube([[x - 0.008, WY - 0.03, GZ - 0.04], [x - 0.012, WY - 0.03, GZ + 0.03], w(sc.silver[0])], r, ins.wht));
  }
  g.add(compact(gs));
  // pick proxies: the loose wire, the heat-darkened device body, the good device, the box splice
  const pk = (name, rad, px, py, pz) => { const o = dyn(name, new THREE.Mesh(new THREE.SphereGeometry(rad, 8, 6), pickMat())); o.position.set(px, py, pz); g.add(o); return o; };
  const out = { group: g, device: dev, loose };
  if (culprit) {
    out.loosePick = pk('loosePick', 0.03, x - 0.026, WY - 0.072, GZ + 0.105);
    out.heatPick = pk('heatPick', 0.03, x, WY + 0.012, GZ + 0.1);
  } else {
    out.goodPick = pk('goodPick', 0.04, x, WY, GZ + 0.09);
  }
  out.boxPick = pk('boxPick' + x, 0.03, x + (culprit ? 0.002 : 0), WY + 0.04, GZ + 0.0);
  return out;
}

// ---------------------------------------------------------------- the wiring task at G1
function buildWiring(x) {
  const g = dyn('wiring'), gs = grp('wireStatic');
  const bx = nailBox(); bx.position.set(x, WY, GZ + 0.004); gs.add(stat(bx));
  // the splices in the back of the box (three wire nut bundles) are implied by the box; three pigtails come out
  const dev = receptacle(); dev.position.set(x, WY + 0.005, GZ + 0.11); gs.add(stat(dev));
  const sc = dev.userData.screws, w = (p, dz = 0) => V(x + p.x, WY + 0.005 + p.y, GZ + 0.11 + p.z + dz);
  const r = 0.0024;
  // pigtails hanging out of the box, fanned so each end is easy to pick (ends are the task items)
  const ends = {}, conn = {};
  const tail = (name, mat, path, endPos) => {
    gs.add(tube(path, name === 'ground' ? 0.0016 : r, mat));
    const e = dyn(name + 'End');
    const strip = cyl(name === 'ground' ? 0.0016 : 0.0013, name === 'ground' ? 0.0016 : 0.0013, 0.018, M.copper(), 0, -0.009, 0, 6);
    e.add(strip, cyl(r * 1.3, r * 1.3, 0.016, mat, 0, 0.008, 0, 8));
    e.add(new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), pickMat()));    // a comfortable pick target
    e.position.copy(endPos); g.add(e); ends[name] = e; return e;
  };
  tail('hot', M.blackIns(), [[x + 0.006, WY + 0.0, GZ - 0.03], [x + 0.03, WY - 0.05, GZ + 0.06], [x + 0.11, WY - 0.12, GZ + 0.1], [x + 0.13, WY - 0.14, GZ + 0.1]], V(x + 0.13, WY - 0.145, GZ + 0.1));
  tail('neutral', M.whiteIns(), [[x - 0.006, WY + 0.0, GZ - 0.03], [x - 0.03, WY - 0.05, GZ + 0.06], [x - 0.11, WY - 0.12, GZ + 0.1], [x - 0.13, WY - 0.14, GZ + 0.1]], V(x - 0.13, WY - 0.145, GZ + 0.1));
  tail('ground', M.copper(), [[x, WY - 0.02, GZ - 0.03], [x, WY - 0.08, GZ + 0.06], [x, WY - 0.18, GZ + 0.1], [x, WY - 0.2, GZ + 0.1]], V(x, WY - 0.205, GZ + 0.1));
  g.add(compact(gs));
  // connected versions (shown when placed): wire wraps the screw clockwise
  const hook = (mat, from, at, rr) => {
    const c = grp('conn');
    c.add(tube([from, [at.x + (at.x > x ? 0.02 : at.x < x ? -0.02 : 0), at.y - 0.03, at.z - 0.01], [at.x + (at.x > x ? 0.006 : at.x < x ? -0.006 : 0), at.y - 0.006, at.z]], rr, mat));
    c.add(new THREE.Mesh(new THREE.TorusGeometry(0.0046, 0.0012, 5, 12, PI * 1.6), M.copper()).translateX(at.x).translateY(at.y).translateZ(at.z).rotateY(at.x === x ? 0 : PI / 2));
    c.visible = false; g.add(c); return c;
  };
  conn.hot = hook(M.blackIns(), [x + 0.006, WY, GZ - 0.03], w(sc.brass[0], 0), r);
  conn.neutral = hook(M.whiteIns(), [x - 0.006, WY, GZ - 0.03], w(sc.silver[0], 0), r);
  conn.ground = hook(M.copper(), [x, WY - 0.02, GZ - 0.03], w(sc.green, 0.002), 0.0016);
  // slot targets: the screws (small spheres sized for picking)
  const slot = (name, p, rad) => { const o = dyn(name + 'Slot', new THREE.Mesh(new THREE.SphereGeometry(rad, 10, 8), pickMat())); o.position.copy(p); g.add(o); return o; };
  const brassC = w(sc.brass[0]).lerp(w(sc.brass[1]), 0.5), silverC = w(sc.silver[0]).lerp(w(sc.silver[1]), 0.5);
  const slots = { brass: slot('brass', brassC.add(V(0.006, 0, 0)), 0.022), silver: slot('silver', silverC.add(V(-0.006, 0, 0)), 0.022), green: slot('green', w(sc.green, 0.004), 0.018) };
  const home = {}; for (const [k, e] of Object.entries(ends)) home[k] = e.position.clone();
  return {
    group: g, ends, conn, slots, device: dev,
    reset() { for (const [k, e] of Object.entries(ends)) { e.visible = true; e.position.copy(home[k]); e.rotation.set(0, 0, 0); conn[k].visible = false; } },
    connect(k) { ends[k].visible = false; conn[k].visible = true; },
  };
}

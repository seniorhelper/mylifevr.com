// Station 7: the apparatus bay (Engine 7, gear rack, lockers), the upstairs dayroom and the bunk room.
import * as THREE from '../../three.js';
import { mergeByMaterial, blobShadow, canvasTexture, rng } from '../../kit/util.js';
import { preset, buildRoom } from '../../kit/room.js';
import * as F from '../../kit/furniture.js';
import * as P from '../../kit/props.js';
import * as VEH from '../../kit/vehicles.js';
import { signTexture } from '../../kit/tex.js';
import { V, box, cyl, grp, dyn, lam, pho, basic, scba, scbaCylinder, coat, bunkerPants, hood, helmet, gloves, halligan, axe, nozzle, hoseRoll, cart } from './common.js';

const PI = Math.PI;
const sign = (text, w, h, opts = {}) => { const t = signTexture(text, { style: 'sign', w: 512, h: 256, ...opts }); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); return m; };
/** Look-at station: stand at (x, z), face the point (tx, tz). */
export const st = (x, z, tx, tz, pitch) => { const s = { pos: [x, 0, z], yaw: Math.atan2(-(tx - x), -(tz - z)) }; if (pitch !== undefined) s.pitch = pitch; return s; };

// ======================================================================= bay
export function buildBay({ time = 'day' } = {}) {
  const root = new THREE.Group(); root.name = 'bay-' + time;
  const room = preset('apparatus-bay', { d: 14, seed: 7, time });
  root.add(room.group);
  const statics = new THREE.Group();
  // ---- Engine 7 (already merged; kept as its own subtree) ----
  const engine = VEH.fireEngine({ lights: false });
  engine.position.set(-3.4, 0, 0.2); root.add(engine);
  const EX = -3.4, EZ = 0.2, ud = engine.userData;
  const toW = a => V(a.x + EX, a.y, a.z + EZ);
  // floor stripe lanes + painted bay number
  const lane = lam(0xc9a63a);
  for (const x of [-5.75, -1.05]) statics.add(box(0.1, 0.004, 13.4, lane, x, 0.003, 0));
  for (const x of [1.05, 5.75]) statics.add(box(0.1, 0.004, 13.4, lane, x, 0.003, 0));
  // wheel chocks in front of the front wheels
  // ---- wall dressing ----
  const plaque = sign('STATION 7\nENGINE 7', 2.0, 1.0, { style: 'plaque' }); plaque.position.set(0, 3.1, -6.88); statics.add(plaque);
  const safety = sign('SPEED LIMIT\n5 MPH IN BAY', 0.8, 0.4, { style: 'safety' }); safety.position.set(-6.88, 1.8, -5.4); safety.rotation.y = PI / 2; statics.add(safety);
  // gear lockers along the east wall (crew)
  const lockers = F.gearLockers({ n: 6, seed: 3 }); lockers.position.set(6.7, 0, -0.2); lockers.rotation.y = -PI / 2; statics.add(lockers);
  const bench = F.lockerBench({ w: 2.4 }); bench.position.set(5.7, 0, -0.2); bench.rotation.y = -PI / 2; statics.add(bench);
  // hose rack on the north wall: shelving with rolled hose
  const shelf = F.shelvingUnit({ w: 1.8, h: 1.83, d: 0.5, shelves: 4, bins: false, seed: 4 }); shelf.position.set(-0.2, 0, -6.6); statics.add(shelf);
  for (let s = 0; s < 3; s++) for (let i = 0; i < 3; i++) { const h = hoseRoll({ color: i % 2 ? 0xd9d2b8 : 0xc9b26a }); h.userData.dynamic = false; h.rotation.x = PI / 2; h.position.set(-0.75 + i * 0.55, 0.42 + s * 0.45 + 0.24, -6.52); statics.add(h); }
  // SCBA fill station and cylinder rack along the north wall, east end
  const fill = grp('fill');
  fill.add(box(1.1, 1.6, 0.7, pho(0xc8cbc6, 30, 0x333333), 0, 0.8, 0), box(0.8, 0.5, 0.02, pho(0x30343a, 50, 0x555555), 0, 1.3, 0.36));
  for (let i = 0; i < 3; i++) fill.add(cyl(0.06, 0.06, 0.04, pho(0xe1e1dc, 40), -0.25 + i * 0.25, 1.3, 0.38, 14).rotateX(PI / 2));
  const fsign = sign('SCBA FILL', 0.6, 0.15, { style: 'label' }); fsign.position.set(0, 1.7, 0.36); fill.add(fsign);
  fill.position.set(5.6, 0, -6.55); statics.add(fill);
  for (let i = 0; i < 6; i++) { const c = scbaCylinder({ gaugeVal: 0.9 }); c.userData.dynamic = false; c.position.set(4.0 + i * 0.22, 0, -6.6); statics.add(c); }
  statics.add(box(1.4, 0.05, 0.3, pho(0x9da1a5, 40), 4.55, 0.55, -6.6));
  // workbench, tool chest
  const wb = F.workbench({ w: 1.8 }); wb.position.set(-5.6, 0, -6.55); statics.add(wb);
  const tc = F.toolChest({ color: 'red' }); tc.position.set(-6.5, 0, -5.2); tc.rotation.y = PI / 2; statics.add(tc);
  const ext = F.fireExtinguisher({ wall: true }); ext.position.set(-6.9, 1.1, 1.5); ext.rotation.y = PI / 2; statics.add(ext);
  const fa = F.firstAidBox(); fa.position.set(-6.9, 1.5, 3.0); fa.rotation.y = PI / 2; statics.add(fa);
  const wc = F.waterCooler(); wc.position.set(6.6, 0, 4.6); wc.rotation.y = -PI / 2; statics.add(wc);
  const bin = F.bin({ kind: 'trash' }); bin.position.set(6.6, 0, 5.3); statics.add(bin);
  // mop bucket, cones
  // ---- Marcus's gear rack beside the cab (front faces +X toward the user) ----
  const rack = grp('rack'), steel = pho(0x9aa0a6, 50, 0x666666);
  for (const x of [-0.55, 0.55]) { rack.add(cyl(0.018, 0.018, 1.72, steel, x, 0.86, -0.12, 8)); rack.add(box(0.04, 0.03, 0.5, steel, x, 0.015, 0.05)); }
  rack.add(cyl(0.014, 0.014, 1.1, steel, 0, 1.66, -0.12, 8).rotateZ(PI / 2));      // hanging bar
  rack.add(box(1.12, 0.022, 0.36, steel, 0, 1.4, -0.06));                        // top shelf (helmet)
  rack.add(box(1.12, 0.022, 0.46, steel, 0, 0.36, 0.0));                         // low shelf (boots, SCBA)
  rack.add(box(0.34, 0.022, 0.26, steel, 0.36, 0.95, -0.02));                    // glove shelf
  const nameTag = sign('REED', 0.3, 0.075, { style: 'label' }); nameTag.position.set(0, 1.44, 0.125); rack.add(nameTag);
  rack.add(blobShadow(0.7, 0.35, 0.3));
  rack.position.set(0.1, 0, 3.7); rack.rotation.y = PI / 2;    // front (+Z) now faces +X
  root.add(rack);
  const R = (x, y, z) => V(x, y, z).applyAxisAngle(V(0, 1, 0), PI / 2).add(rack.position);
  const gear = {
    pants: bunkerPants(), hood: hood(), coat: coat(), scba: scba({ gaugeVal: 0.93 }), helmet: helmet({ color: 0x1f1f22 }), gloves: gloves()
  };
  gear.pants.position.copy(R(-0.28, 0, 0.26)); gear.pants.rotation.y = PI / 2; gear.pants.scale.set(1, 0.55, 1);
  gear.coat.position.copy(R(-0.05, 1.64, -0.1)); gear.coat.rotation.y = PI / 2;
  gear.hood.position.copy(R(0.36, 0.961, -0.05)); gear.hood.rotation.y = PI / 2; gear.hood.scale.setScalar(0.95);
  gear.scba.position.copy(R(0.3, 0.371, 0.0)); gear.scba.rotation.y = PI / 2;
  gear.helmet.position.copy(R(0.2, 1.411, -0.04)); gear.helmet.rotation.y = PI / 2 + 0.5;
  gear.gloves.position.copy(R(-0.3, 1.411, 0.0)); gear.gloves.rotation.y = PI / 2;
  for (const g of Object.values(gear)) root.add(g);
  // ---- rig check pieces ----
  ud.setCompartment(1);
  const chk = {};
  const proxy = (name, p) => { const g = dyn(name); g.position.copy(p); root.add(g); return g; };
  chk.tire = proxy('tireProxy', V(EX + 1.25, 0.53, EZ + 2.75));
  chk.water = proxy('waterProxy', toW(ud.anchors.pumpPanel).add(V(0.02, 0.12, 0)));
  // SCBA lying on a cart by the pump panel (gauge toward the user)
  const c1 = cart({ w: 0.8, d: 0.5, h: 0.7 }); c1.position.set(-0.75, 0, 0.55); c1.rotation.y = PI / 2; root.add(c1);
  chk.scba = dyn('scbaCheck'); { const s0 = scba({ gaugeVal: 0.95 }); s0.userData.dynamic = false; s0.rotation.x = PI / 2; s0.position.set(0, 0.03, -0.32); chk.scba.add(s0); } chk.scba.rotation.y = PI / 2; chk.scba.position.set(-0.75, 0.71, 0.45); root.add(chk.scba);
  // tools mounted on the open compartment
  chk.tools = dyn('tools');
  const h1 = halligan(), a1 = axe(); h1.rotation.y = PI / 2; a1.rotation.y = PI / 2; h1.position.set(0, 0.0, 0); a1.position.set(0, -0.14, 0);
  chk.tools.add(h1, a1); chk.tools.position.copy(toW(ud.anchors.sideCompartment)).add(V(0.12, -0.25, 0)); root.add(chk.tools);
  // decoys: a wash bucket by the rear wheels, Walt's coffee on the step
  const bucket = P.bucket({ color: 0x3e6e9a, fill: 0.6, fillColor: 0xd9e2e6 }); bucket.position.set(EX + 1.6, 0, EZ - 2.3); root.add(bucket);
  const mug = P.mug({ color: 0x2b4a6a }); mug.position.set(EX + 1.35, 0.62, EZ + 1.7); mug.rotation.y = -1.2; root.add(mug);
  const sponge = box(0.14, 0.05, 0.09, lam(0xd6b23a), EX + 1.6, 0.36, EZ - 2.3); root.add(sponge);
  const radio = P.handRadio(); radio.position.set(-0.55, 0.72, 0.75); radio.rotation.z = PI / 2; root.add(radio);
  // ---- restock items on a second cart, and their slots on the compartment and SCBA cart ----
  const c2 = cart({ w: 0.9, d: 0.55, h: 0.86 }); c2.position.set(0.25, 0, -0.8); c2.rotation.y = PI / 2; root.add(c2);
  const rs = { roll: hoseRoll(), bottle: scbaCylinder({ gaugeVal: 0.95 }), noz: nozzle() };
  rs.roll.position.set(0.25, 0.875, -1.0); rs.bottle.rotation.z = PI / 2; rs.bottle.position.set(0.2, 0.96, -0.5); rs.noz.position.set(0.32, 0.92, -1.07); rs.noz.rotation.y = PI / 2;
  rs.roll.visible = rs.bottle.visible = rs.noz.visible = false;
  root.add(rs.roll, rs.bottle, rs.noz);
  const comp = toW(ud.anchors.sideCompartment);
  rs.slots = { shelf: V(comp.x + 0.02, comp.y - 0.05, comp.z + 0.2), hook: V(comp.x + 0.02, comp.y + 0.35, comp.z - 0.3), scba: V(-0.68, 0.73, 0.45) };
  // ---- final merge of static dressing ----
  root.add(mergeByMaterial(statics));
  const stations = {
    brief: st(2.0, 6.1, -2.4, 2.6, -0.08),
    rig: st(0.75, 1.15, -3.0, 1.15, -0.2),
    gear: st(1.75, 3.7, 0.1, 3.7, -0.36),
    restock: st(1.5, 0.45, -2.4, -0.5, -0.25),
  };
  return { group: root, engine, room, gear, chk, decoys: { bucket, mug, radio }, rs, stations, light: room.lightInfo.light, background: room.lightInfo.background };
}

// ======================================================================= dayroom
export function buildDayroom({ time = 'day' } = {}) {
  const root = new THREE.Group(); root.name = 'dayroom-' + time;
  const room = preset('dayroom', { w: 9, d: 7, seed: 5, time }); root.add(room.group);
  const set = F.dayroomSet({ w: 9, d: 7, seed: 6, tvOn: true, balls: 'racked' });
  const items = set.group.userData.items;
  if (items.plant) set.group.remove(items.plant);
  const pool = items.poolTable; pool.userData.dynamic = false;
  const statics = new THREE.Group();
  statics.add(set.group);
  // a game in progress: only a few balls left on the table (fewer draw calls, clearer shots)
  const keep = [0, 1, 3, 6, 8, 11, 14];
  const allBalls = pool.userData.balls;
  for (const b of allBalls) if (!keep.includes(b.userData.number)) b.visible = false;
  pool.traverse(o => { if (o.name === 'cue') o.visible = false; });   // the life brings its own cue for the shots
  // kitchen along the east wall (front faces -X)
  const kr = F.kitchenRun({ length: 3.2, fridge: 'right', dishwasher: true, cabinet: 'white', counter: 'granite', microwave: true, seed: 4 });
  kr.position.set(4.5 - 0.33, 0, -1.85); kr.rotation.y = -PI / 2; statics.add(kr);
  const stoveL = kr.userData.anchors.stove; const stove = V(stoveL[0], stoveL[1], stoveL[2]).applyAxisAngle(V(0, 1, 0), -PI / 2).add(kr.position);
  // bulletin board, clock, big shift calendar
  const cb = F.corkBoard({ w: 1.4, h: 0.9, seed: 3 }); cb.position.set(-4.5, 1.5, 1.6); cb.rotation.y = PI / 2; statics.add(cb);
  const clk = F.wallClock(time === 'day' ? { hour: 11, minute: 32 } : { hour: 6, minute: 50 }); clk.position.set(-1.0, 2.2, -3.5); statics.add(clk);
  const art = F.wallArt({ kind: 'land2', w: 1.1 }); art.position.set(-2.5, 1.6, 3.5); art.rotation.y = PI; statics.add(art);
  const bs = F.bookshelf({ seed: 9, w: 0.85 }); bs.position.set(-3.7, 0, -3.27); statics.add(bs);
  // things on the kitchen table: coffee mugs, a newspaper
  const kt = items.kitchenTable.position;
  for (const [dx, dz, c] of [[-0.35, -0.18, 0x7a2f2a], [0.4, 0.2, 0.25 * 0 + 0x2f4f6a], [0.1, -0.25, 0xe8e2d4]]) { const m = P.mug({ color: c }); m.position.set(kt.x + dx, 0.75, kt.z + dz); statics.add(m); }
  const paper = P.paperStack({ seed: 3 }); paper.position.set(kt.x - 0.1, 0.75, kt.z + 0.15); paper.rotation.y = 0.4; statics.add(paper);
  // coffee maker and things on the counter
  const cm = P.coffeeMaker(); cm.position.set(4.2, 0.92, -0.65); cm.rotation.y = -PI / 2; statics.add(cm);
  // cook props on the range: skillet with patties, a pot of beans
  const cook = {};
  cook.skillet = P.skillet({ r: 0.15, iron: true }); cook.skillet.position.set(stove.x - 0.05, stove.y + 0.02, stove.z - 0.18); cook.skillet.rotation.y = PI / 2; root.add(cook.skillet);
  const pot = P.pot({ r: 0.12 }); pot.position.set(stove.x + 0.0, stove.y + 0.02, stove.z + 0.22); root.add(pot);
  cook.patties = [];
  cook.skillet.updateMatrixWorld(true);
  const sb = new THREE.Box3().setFromObject(cook.skillet), panTop = sb.max.y;
  // pan center: the bowl is the wide part; the handle sticks out toward -Z (rotated), so use the +Z end minus the radius
  const pc = V(stove.x - 0.05, 0, sb.max.z - 0.15);
  const pm = lam(0x6b4630), pmTop = lam(0x8a5d3c);
  for (let i = 0; i < 4; i++) {
    const g = dyn('patty' + i), a = i * PI / 2 + 0.4;
    g.add(cyl(0.045, 0.045, 0.018, pm, 0, 0, 0, 14)); const top = cyl(0.044, 0.044, 0.002, pmTop, 0, 0.0095, 0, 14); g.add(top);
    g.position.set(pc.x + Math.cos(a) * 0.07, panTop - 0.03, pc.z + Math.sin(a) * 0.07);
    root.add(g); cook.patties.push(g);
  }
  cook.spatula = P.spatula(); cook.spatula.userData.dynamic = true; cook.spatula.position.set(stove.x - 0.25, stove.y + 0.08, stove.z - 0.2); cook.spatula.rotation.y = PI / 2; root.add(cook.spatula);
  cook.plate = P.plate({ color: 0xf0ece2 }); cook.plate.position.set(stove.x + 0.05, stove.y + 0.005, stove.z - 0.5); root.add(cook.plate);
  cook.stove = stove; cook.panCenter = pc; cook.panTop = panTop;
  // pool: the table's balls are parts; a cue for the shots and an aim line
  const T = pool.userData.table, poolPos = pool.position.clone();
  set.group.updateMatrixWorld(true); pool.getWorldPosition(poolPos);
  const balls = allBalls.filter(b => b.visible);
  root.add(mergeByMaterial(statics));
  // evening: dinner on the kitchen table (plates at each place, a pot of chili, cornbread)
  let dinner = null;
  if (time !== 'day') {
    const dg = new THREE.Group();
    for (let i = 0; i < 6; i++) { const c = items['chair' + i]; if (!c) continue; const pl = P.plate({ color: 0xf0ece2 }); const sgn = c.position.z < kt.z ? 1 : -1; pl.position.set(c.position.x, 0.755, c.position.z + sgn * 0.42); dg.add(pl); const bw = P.bowl({ color: 0xe9e2d2, food: 0x7a3524 }); bw.position.set(c.position.x, 0.77, c.position.z + sgn * 0.42); dg.add(bw); }
    const potD = P.pot({ r: 0.14 }); potD.position.set(kt.x + 0.1, 0.755, kt.z); dg.add(potD);
    dg.add(box(0.26, 0.05, 0.18, lam(0xd8a548), kt.x - 0.45, 0.78, kt.z));
    dinner = mergeByMaterial(dg); dinner.userData.dynamic = true; root.add(dinner);
  }
  // after the merge each ball sits in room space; lay out the leftover game
  const ballAt = (b, lx, lz) => b.position.set(poolPos.x + lx, T.feltY + T.ballR, poolPos.z + lz);
  const layout0 = [[-0.62, 0.05], [0.45, -0.3], [0.2, 0.32], [0.62, 0.1], [-0.15, -0.38], [0.85, -0.42], [0.05, 0.05]];
  balls.forEach((b, i) => ballAt(b, layout0[i][0], layout0[i][1]));
  const stations = {
    door: st(1.3, 2.9, -0.9, -1.3, -0.1),
    pool: st(poolPos.x - T.halfL - 0.85, poolPos.z + 0.12, poolPos.x + 0.3, poolPos.z, -0.5),
    stove: st(stove.x - 1.15, stove.z, stove.x, stove.z, -0.35),
    couch: set.stations.couch,
    table: { pos: [kt.x, 0, kt.z + 1.15], yaw: 0, pitch: -0.43 },
    tv: st(-1.0, 1.4, -2.6, -1.3, -0.15),
    seat: { pos: [items.couchA.position.x + 0.05, -0.45, items.couchA.position.z + 0.3], yaw: PI, pitch: -0.04 },
  };
  return { group: root, room, set, items, pool, T, balls, ballAt, poolPos, cook, dinner, stations, light: room.lightInfo.light, background: room.lightInfo.background };
}

// ======================================================================= bunk room (night)
export function buildBunks() {
  const root = new THREE.Group(); root.name = 'bunks';
  const room = buildRoom({ w: 6.0, d: 4.4, h: 2.6, floor: 'carpet-gray', walls: 'paint:#cfcabd', ceiling: 'drop', time: 'night', lightsOn: false, seed: 9,
    openings: [{ wall: 'n', type: 'window', x: 1.9, w: 1.0, h: 1.0, sill: 1.0, style: 'slider', frosted: false, view: 'night' }, { wall: 's', type: 'door', x: -2.2, door: { style: 'flush', swing: 'in-left', open: 0.35 } }],
    ceilingLights: [{ type: 'troffer', x: 0, z: 0 }], baseboard: { style: 'cove', color: '#4d4a46' } });
  root.add(room.group);
  const statics = new THREE.Group();
  for (let i = 0; i < 3; i++) { const b = F.crewBunk({ blanket: ['charcoal', 'navy', 'charcoal'][i], seed: i }); b.position.set(-2.0 + i * 2.0, 0, -1.15); statics.add(b); }
  const lk = F.lockers({ n: 4, color: 0x5a6670, seed: 2 }); lk.position.set(2.75, 0, 1.0); lk.rotation.y = -PI / 2; statics.add(lk);
  for (let i = 0; i < 2; i++) { const ns = F.nightstand({ seed: i }); ns.position.set(-1.0 + i * 2.0, 0, -1.9); statics.add(ns); }
  const lamp = P.deskLamp({ lit: true }); lamp.position.set(-1.0, 0.6, -1.95); statics.add(lamp);
  const boots = P.boots({ color: 'black' }); boots.position.set(0.55, 0, 0.1); statics.add(boots);
  const ph = P.smartphone({ on: true }); ph.position.set(1.0, 0.61, -1.85); statics.add(ph);
  // a soft hallway light spilling in at the door and a dim night-light glow
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.6).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0.12, depthWrite: false, toneMapped: false }));
  spill.position.set(-2.2, 0.005, 1.5); statics.add(spill);
  root.add(mergeByMaterial(statics));
  const stations = { bunk: st(0.0, 0.6, -1.0, -1.6, -0.2) };
  const light = { ...room.lightInfo.light, hemiIntensity: Math.max(0.42, room.lightInfo.light.hemiIntensity || 0) };
  return { group: root, room, stations, light, background: room.lightInfo.background };
}

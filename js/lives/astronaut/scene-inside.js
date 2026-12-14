// Inside the station: the node with the crew quarters and galley, the lab module, and the airlock.
import * as THREE from '../../three.js';
import { mergeByMaterial, canvasTexture, rng } from '../../kit/util.js';
import { buildModule } from '../../kit/room.js';
import { emissive } from '../../kit/mats.js';
import { PI, V, lam, pho, basic, box, cyl, plane, grp, rbox, bar, st, labelTex } from './common.js';
import * as SP from './props.js';

const STATION_LIGHT = { sun: [1, 6, 2], sunColor: 0xf4f7ff, sunIntensity: 0.6, sky: 0xffffff, ground: 0xd9dde2, hemiIntensity: 2.6 };
const NIGHT_LIGHT = { sun: [1, 6, 2], sunColor: 0xb9c6e8, sunIntensity: 0.35, sky: 0xc8d2ee, ground: 0x8a93a8, hemiIntensity: 1.25 };

/** Dim the module's LED strips on a night copy (swap the shared glow material for a dim one on this copy only). */
function dimGlow(group, color = 0x6d7a96) {
  const bright = emissive('#ffffff', 1, { vc: true });
  const dim = new THREE.MeshBasicMaterial({ color, vertexColors: true, toneMapped: false });
  group.traverse(o => { if (o.isMesh && o.material === bright) o.material = dim; });
}

// =========================================================================== family video screen
/** Painted evening kitchen behind the family (soft focus, like a laptop camera's background). */
const kitchenTex = () => canvasTexture('ast-fam-kitchen', (c, W, H) => {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#d8c8ae'); g.addColorStop(1, '#c4b294'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  // window with a dusk sky
  const wx = W * 0.58, wy = H * 0.12, ww = W * 0.26, wh = H * 0.42;
  const s = c.createLinearGradient(0, wy, 0, wy + wh); s.addColorStop(0, '#4a5f8a'); s.addColorStop(0.7, '#d89a6a'); s.addColorStop(1, '#e8b07a'); c.fillStyle = s; c.fillRect(wx, wy, ww, wh);
  c.fillStyle = '#3c4a3a'; c.beginPath(); c.moveTo(wx, wy + wh); for (let i = 0; i <= 10; i++) c.lineTo(wx + ww * i / 10, wy + wh * (0.78 + 0.1 * Math.sin(i * 1.7))); c.lineTo(wx + ww, wy + wh); c.fill();
  c.strokeStyle = '#f1ece2'; c.lineWidth = W * 0.012; c.strokeRect(wx, wy, ww, wh); c.beginPath(); c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh); c.stroke();
  // upper cabinets
  c.fillStyle = '#7d8f78'; c.fillRect(0, H * 0.06, W * 0.5, H * 0.3); c.fillRect(W * 0.9, H * 0.06, W * 0.1, H * 0.3);
  c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = 3; for (let i = 0; i < 4; i++) c.strokeRect(i * W * 0.125 + 4, H * 0.06 + 4, W * 0.125 - 8, H * 0.3 - 8);
  // counter and lower cabinets
  c.fillStyle = '#b9b2a4'; c.fillRect(0, H * 0.6, W, H * 0.04); c.fillStyle = '#7d8f78'; c.fillRect(0, H * 0.64, W, H * 0.36);
  // fridge door with kid drawings, a pendant lamp glow
  c.fillStyle = '#e2e0da'; c.fillRect(W * 0.02, H * 0.38, W * 0.12, H * 0.62);
  for (const [x, y, col] of [[0.04, 0.45, '#e8d25a'], [0.08, 0.52, '#7ab8e0'], [0.05, 0.62, '#e88a7a']]) { c.fillStyle = col; c.fillRect(W * x, H * y, W * 0.04, H * 0.07); }
  const lg = c.createRadialGradient(W * 0.36, H * 0.2, 2, W * 0.36, H * 0.2, W * 0.25); lg.addColorStop(0, 'rgba(255,236,200,0.8)'); lg.addColorStop(1, 'rgba(255,236,200,0)'); c.fillStyle = lg; c.fillRect(0, 0, W, H);
  // soft focus: a few blur passes by drawing the canvas onto itself, offset
  c.globalAlpha = 0.25; for (const [dx, dy] of [[3, 0], [-3, 0], [0, 3], [0, -3], [5, 5], [-5, -5]]) c.drawImage(c.canvas, dx, dy); c.globalAlpha = 1;
}, { w: 512, h: 256, wrap: false });

/**
 * A wall-mounted screen in a rack, with a small set behind it that shows the family's kitchen (people from the
 * people kit at 40% scale, sitting just behind the glass). Origin at the rack's floor, front center; front faces +Z.
 */
export function familyScreen() {
  const g = grp('family-screen'), face = lam(0xe2dfd7), dk = pho(0x1c1d20, 40, 0x444444);
  const W = 1.0, D = 0.52, BD = 0.41, SY = 1.42, SW = 0.66, SH = 0.4, IY0 = 0.9, IY1 = 1.9;
  // rack body (closed below the screen cavity)
  g.add(box(W, IY0, D, face, 0, IY0 / 2, -D / 2));
  g.add(box(W, 2.0 - IY1, D, face, 0, IY1 + (2.0 - IY1) / 2, -D / 2));
  // front panel around the screen opening
  const fz = -0.015;
  g.add(box(W, SY - SH / 2 - IY0, 0.03, face, 0, IY0 + (SY - SH / 2 - IY0) / 2, fz));
  g.add(box(W, IY1 - (SY + SH / 2), 0.03, face, 0, SY + SH / 2 + (IY1 - SY - SH / 2) / 2, fz));
  for (const s of [-1, 1]) g.add(box((W - SW) / 2, SH, 0.03, face, s * (SW / 2 + (W - SW) / 4), SY, fz));
  // bezel
  for (const [w, h, x, y] of [[SW + 0.04, 0.02, 0, SY + SH / 2 + 0.01], [SW + 0.04, 0.03, 0, SY - SH / 2 - 0.015], [0.02, SH, -SW / 2 - 0.01, SY], [0.02, SH, SW / 2 + 0.01, SY]]) g.add(box(w, h, 0.02, dk, x, y, 0.005));
  // the family's kitchen: walls of the cavity painted like the room, a table edge in front
  const wallM = lam(0xcdbb9c), backM = lam(0xffffff, { map: kitchenTex() });
  g.add(plane(W - 0.04, IY1 - IY0, backM, 0, (IY0 + IY1) / 2, -BD));
  for (const s of [-1, 1]) { const p = plane(BD, IY1 - IY0, wallM, s * (W / 2 - 0.021), (IY0 + IY1) / 2, -BD / 2); p.rotation.y = -s * PI / 2; g.add(p); }
  g.add(plane(W - 0.04, BD, lam(0xe8e2d4), 0, IY1 - 0.005, -BD / 2).rotateX(PI / 2));
  g.add(plane(W - 0.04, BD, lam(0x8a7a62), 0, IY0 + 0.005, -BD / 2).rotateX(-PI / 2));
  g.add(box(W - 0.06, 0.03, 0.16, lam(0x9a7650), 0, 1.255, -0.11));              // table top (40% of a real table)
  g.add(box(0.06, 0.02, 0.05, lam(0xe9e4d8), 0.17, 1.28, -0.1), cyl(0.014, 0.014, 0.035, lam(0x3b5b7a), -0.2, 1.29, -0.12, 10));   // a plate, a mug
  // call overlay: status bar and self view, both on the glass
  const bar1 = plane(SW, 0.045, basic(0xffffff, { map: labelTex('call-bar', ['HOME  -  VIDEO CALL'], { w: 512, h: 32, bg: '#1d2a36', fg: '#e8eef3', border: null }) }), 0, SY - SH / 2 + 0.0225, 0.007);
  const self = plane(0.13, 0.085, lam(0xd9dcdf), SW / 2 - 0.075, SY + SH / 2 - 0.055, 0.007);
  const selfFace = new THREE.Mesh(new THREE.CircleGeometry(0.016, 12), lam(0xa87a5e)); selfFace.position.set(SW / 2 - 0.075, SY + SH / 2 - 0.05, 0.008); selfFace.scale.y = 1.25;
  const selfHair = new THREE.Mesh(new THREE.CircleGeometry(0.021, 12), lam(0x2a1d16)); selfHair.position.set(SW / 2 - 0.075, SY + SH / 2 - 0.045, 0.0075); selfHair.scale.y = 1.3;
  const selfBody = plane(0.06, 0.025, lam(0x2b3a55), SW / 2 - 0.075, SY + SH / 2 - 0.085, 0.0078);
  const overlay = grp('overlay', bar1, self, selfHair, selfFace, selfBody); overlay.userData.dynamic = true; g.add(overlay);
  const glassM = new THREE.MeshPhongMaterial({ color: 0xa8c0d4, transparent: true, opacity: 0.07, shininess: 90, specular: 0x88aacc, depthWrite: false });
  g.add(plane(SW, SH, glassM, 0, SY, 0.004));
  // screen off: a dark glossy pane that hides the set
  const off = plane(SW, SH, pho(0x0b0d10, 80, 0x334455), 0, SY, 0.005); off.userData.dynamic = true; g.add(off);
  // where the family sits / stands (rack local, 40% scale)
  const spots = { mateo: [0.0, IY0 + 0.06, -0.3], lucia: [-0.2, IY0 + 0.06, -0.35], gabe: [0.21, IY0 + 0.06, -0.27] };
  // a small camera above the screen and a speaker grille below it
  g.add(box(0.05, 0.025, 0.03, dk, 0, SY + SH / 2 + 0.035, 0.01), cyl(0.007, 0.007, 0.01, lam(0x3a4a5a), 0, SY + SH / 2 + 0.035, 0.027, 8).rotateX(PI / 2));
  g.add(box(0.3, 0.05, 0.01, lam(0x9aa0a6), 0, SY - SH / 2 - 0.09, 0.002));
  g.add(plane(0.24, 0.06, basic(0xffffff, { map: labelTex('comm-lbl', ['CREW COMM'], { w: 256, h: 64, border: null }) }), 0, 1.84, 0.002));
  g.userData = { ...g.userData, off, overlay, spots, scale: 0.4 };
  return g;
}

// =========================================================================== node: crew quarters + galley
export function buildNode({ night = false } = {}) {
  const root = new THREE.Group(); root.name = night ? 'node-night' : 'node';
  const mod = buildModule({ len: 7, hatches: [0, 1], name: 'node' });
  if (night) dimGlow(mod.group);
  root.add(mod.group);
  const statics = new THREE.Group(), r = rng(night ? 5 : 4);
  // Sofia's sleep station (left wall) and Ben's (right wall), opposite each other
  const mine = SP.sleepStation({ mine: true, seed: 3, bagTint: 0x3d5f8a });
  mine.rotation.y = PI / 2; mine.position.set(-1.1 + 0.6, 0, -2.2); statics.add(mine);
  const bens = SP.sleepStation({ seed: 6, bagTint: 0x6b5a3a });
  bens.rotation.y = -PI / 2; bens.position.set(1.1 - 0.6, 0, -2.2); statics.add(bens);
  // the family screen rack on the right wall
  const screen = familyScreen(); screen.rotation.y = -PI / 2; screen.position.set(1.1 - 0.52, 0.17, -0.45); root.add(screen);
  // galley table near the aft hatch, food containers and bags on the walls
  const gal = SP.galleyTable(); gal.position.set(0, 0, 1.75); statics.add(gal);
  for (let i = 0; i < 4; i++) { const b = SP.cargoBag({ w: 0.48, h: 0.26, d: 0.36, seed: 10 + i, tint: i % 2 ? 0xffffff : 0xf2ead8 }); b.rotation.y = PI / 2; b.position.set(-0.88, 0.62 + (i % 2) * 0.3, 0.9 + Math.floor(i / 2) * 0.55); statics.add(b); }
  for (let i = 0; i < 3; i++) { const b = SP.cargoBag({ w: 0.5, h: 0.3, d: 0.4, seed: 20 + i }); b.rotation.set(0, -PI / 2, 0); b.position.set(0.87, 0.6 + i * 0.33, 2.2); statics.add(b); }
  // ceiling stowage and a laptop on an arm over the galley
  for (let i = 0; i < 2; i++) { const b = SP.cargoBag({ w: 0.55, h: 0.2, d: 0.42, seed: 30 + i }); b.position.set(i ? 0.42 : -0.42, 2.06, i ? 2.6 : -1.0); b.rotation.y = (r() - 0.5) * 0.3; statics.add(b); }
  const lap = SP.laptop({ title: 'DAILY PLAN', kind: 'proc', seed: 7, w: 0.34 }); lap.position.set(-0.86, 1.32, 1.05); lap.rotation.set(0, PI / 2, 0); statics.add(lap);
  statics.add(bar([-1.05, 1.3, 1.05], [-0.95, 1.31, 1.05], 0.012, pho(0x8d9399, 50, 0x666666)));
  // a water dispenser box on the left wall by the galley
  statics.add(box(0.3, 0.4, 0.18, pho(0xd5d8db, 40, 0x555555), -1.0, 1.15, 2.3), cyl(0.012, 0.012, 0.06, lam(0x3a7ab8), -0.89, 1.02, 2.3, 8));
  statics.add(plane(0.2, 0.06, basic(0xffffff, { map: labelTex('potable', ['POTABLE WATER'], { w: 256, h: 64, border: null }) }), -0.909, 1.27, 2.3).rotateY(PI / 2));
  // a strip of family photos above Sofia's station
  root.add(mergeByMaterial(statics));
  const stations = {
    bunk: st(0.3, -2.0, -0.6, -2.25, -0.1),
    call: st(-0.3, -0.25, 1.0, -0.45, 0.02),
    galley: st(0.0, 0.25, 0.0, 1.8, -0.18),
  };
  return { group: root, mod, screen, stations, light: night ? NIGHT_LIGHT : STATION_LIGHT, background: 0x0b0d12 };
}

// =========================================================================== lab module
export function buildLab() {
  const root = new THREE.Group(); root.name = 'lab';
  const mod = buildModule({ len: 7, hatches: [1, 1], name: 'lab' });
  root.add(mod.group);
  const statics = new THREE.Group(), r = rng(12);
  // racks along both walls (fronts set into the wall), except where the experiments sit
  const rackAt = (side, z, seed, label) => { const rk = SP.rackFront({ w: 0.95, h: 1.3, seed, label }); rk.rotation.y = side < 0 ? PI / 2 : -PI / 2; rk.position.set(side * 1.08, 0.45, z); statics.add(rk); };
  rackAt(-1, -2.4, 3, 'FLUIDS'); rackAt(1, -2.4, 4, 'MATERIALS'); rackAt(1, 0.95, 5, 'LIFE SCI'); rackAt(-1, 2.3, 6, 'STOWAGE'); rackAt(1, 2.3, 7, 'EXERCISE');
  // plant chamber in its rack (left wall), seed pillows waiting in a holder beside it
  const chamberRack = SP.rackFront({ w: 0.95, h: 1.3, seed: 9, label: 'PLANT GROWTH' }); chamberRack.rotation.y = PI / 2; chamberRack.position.set(-1.08, 0.45, -1.05); statics.add(chamberRack);
  const chamber = SP.plantChamber(); chamber.rotation.y = PI / 2; chamber.position.set(-0.72, 0.95, -1.05); statics.add(chamber);
  const slotsW = chamber.userData.slots.map(p => p.clone().applyAxisAngle(V(0, 1, 0), PI / 2).add(chamber.position));
  // three grown plants in the back row, the front row (toward the aisle) is empty and waits for new pillows
  const grownPillows = [];
  for (let i = 0; i < 3; i++) { const p = SP.pillow({ grown: 0.6 + i * 0.15, seed: 40 + i }); p.position.copy(slotsW[i]); root.add(p); grownPillows.push(p); }
  // order the empty front-row slots left to right as seen from the aisle
  const frontSlots = slotsW.slice(3).sort((a, b) => b.z - a.z);
  const holder = grp('holder'); holder.add(box(0.28, 0.3, 0.03, lam(0x8a8f96), 0, 0, 0)); holder.position.set(-1.04, 1.25, -0.42); holder.rotation.y = PI / 2; statics.add(holder);
  const newPillows = [];
  for (let i = 0; i < 3; i++) { const p = SP.pillow({ grown: 0, seed: 50 + i }); p.position.set(-1.0, 1.15 + i * 0.1, -0.42 + 0.06); p.rotation.set(0, 0, PI / 2); root.add(p); newPillows.push(p); }
  // pillow number tags
  const tags = [];
  for (let i = 0; i < 3; i++) { const t = plane(0.06, 0.04, basic(0xffffff, { map: labelTex('pil' + i, [String(i + 1)], { w: 64, h: 64, bg: '#fbfaf3' }) })); t.position.set(0, 0.03, 0.055); t.rotation.x = -0.4; newPillows[i].add(t); tags.push(t); }
  for (let i = 0; i < 3; i++) { const t = plane(0.05, 0.05, basic(0xffffff, { map: labelTex('pil' + i, [String(i + 1)], { w: 64, h: 64, bg: '#fbfaf3' }) })); t.position.copy(frontSlots[i]).add(V(0.09, 0.005, 0)); t.rotation.set(-PI / 2, 0, PI / 2); statics.add(t); }
  // water syringe and its port
  const syringe = grp('syringe'); syringe.add(cyl(0.015, 0.015, 0.16, lam(0xe2ecf2), 0, 0, 0, 10), cyl(0.004, 0.004, 0.05, lam(0x9aa0a6), 0, 0.1, 0, 6), cyl(0.02, 0.02, 0.01, lam(0x3a7ab8), 0, -0.085, 0, 10));
  syringe.position.set(-1.0, 1.15, -0.26); syringe.rotation.z = PI / 2 - 0.2; syringe.userData.dynamic = true; root.add(syringe);
  const port = V(-0.62, 1.0, -1.33);
  statics.add(cyl(0.018, 0.018, 0.04, lam(0x3a7ab8), port.x, port.y, port.z, 10));
  // glovebox (right wall) and a laptop for the morning planning call
  const gb = SP.glovebox(); gb.rotation.y = -PI / 2; gb.position.set(0.82, 0.85, -2.2); statics.add(gb);
  const gbRack = SP.rackFront({ w: 0.95, h: 1.3, seed: 11, label: 'GLOVEBOX' }); gbRack.rotation.y = -PI / 2; gbRack.position.set(1.08, 0.45, -1.0); statics.add(gbRack);
  const lap = SP.laptop({ title: 'PLANNING CONF', kind: 'plot', seed: 9, w: 0.36 }); lap.position.set(0.86, 1.32, -0.35); lap.rotation.set(0, -PI / 2, 0); statics.add(lap);
  statics.add(bar([1.06, 1.3, -0.35], [0.9, 1.31, -0.35], 0.012, pho(0x8d9399, 50, 0x666666)));
  const lap2 = SP.laptop({ title: 'STATION MAP', kind: 'map', seed: 11, w: 0.34 }); lap2.position.set(-0.86, 1.6, 0.6); lap2.rotation.set(0, PI / 2, 0); statics.add(lap2);
  // treadmill set into the deck (aft end), the resistance device beyond it
  const tm = SP.stationTreadmill(); tm.position.set(0, 0, 1.55); statics.add(tm);
  const marks = SP.beltMarks(); marks.position.set(0, 0, 1.55); root.add(marks);
  const rd = SP.resistanceDevice(); rd.position.set(0, 0, -2.85); rd.rotation.y = PI; statics.add(rd);
  // stowage bags on the ceiling
  for (let i = 0; i < 3; i++) { const b = SP.cargoBag({ w: 0.52, h: 0.2, d: 0.4, seed: 60 + i }); b.position.set(i % 2 ? 0.45 : -0.45, 2.07, -2.6 + i * 1.6); b.rotation.y = (r() - 0.5) * 0.4; statics.add(b); }
  root.add(mergeByMaterial(statics));
  const stations = {
    treadmill: { pos: [0, 0.12, 2.2], yaw: 0, pitch: -0.42 },
    plants: st(0.25, -0.8, -1.0, -1.05, -0.36),
    plan: st(-0.2, 1.15, 0.3, -0.6, -0.1),
  };
  return { group: root, mod, stations, light: STATION_LIGHT, background: 0x0b0d12, chamber, frontSlots, newPillows, grownPillows, syringe, port, marks, tm };
}

// =========================================================================== airlock
export function buildAirlock() {
  const root = new THREE.Group(); root.name = 'airlock';
  const mod = buildModule({ len: 3.6, hatches: [0, 1], name: 'airlock' });
  root.add(mod.group);
  const statics = new THREE.Group();
  // suit pieces laid out on the walls ahead, left to right in a loose arc (not in donning order)
  const P = {
    lcvg: SP.coolingGarment(), lta: SP.lowerTorso(), hut: SP.upperTorso(), cap: SP.commCap(), helmet: SP.helmetGloves(),
  };
  P.hut.position.set(0.0, 0.88, -1.3);
  P.lta.position.set(-0.62, 1.0, -0.95); P.lta.rotation.set(0, 0.6, 0);
  P.lcvg.position.set(-0.72, 1.62, -0.35); P.lcvg.rotation.y = 1.0;
  P.cap.position.set(0.55, 1.32, -0.95); P.cap.rotation.y = -0.5;
  P.helmet.position.set(0.5, 0.92, -0.55); P.helmet.rotation.y = -0.6;
  for (const k in P) root.add(P[k]);
  const mount = SP.suitMount(); mount.position.set(0.0, 0.25, -1.6); statics.add(mount);
  // airlock check items: depress panel (right wall), tether reel by the outer hatch
  const panel = SP.depressPanel(); panel.position.set(1.06, 1.25, -0.7); panel.rotation.y = -PI / 2; root.add(panel);
  const tether = SP.tetherReel(); tether.position.set(-0.75, 1.55, -1.55); root.add(tether);
  const outer = mod.doors[0];
  // a small cue light by the hatch
  statics.add(box(0.3, 0.1, 0.04, lam(0xd5d8db), 0.6, 1.85, -1.75), plane(0.22, 0.05, basic(0xffffff, { map: labelTex('hatch-lbl', ['OUTER HATCH'], { w: 256, h: 64, border: null }) }), 0.6, 1.85, -1.727));
  for (let i = 0; i < 2; i++) { const b = SP.cargoBag({ w: 0.45, h: 0.25, d: 0.35, seed: 80 + i }); b.position.set(-0.5 + i * 0.9, 2.0, 0.9); statics.add(b); }
  root.add(mergeByMaterial(statics));
  const stations = { suits: st(0.0, 1.3, 0.0, -1.0, -0.26), hatch: st(0.0, 0.55, 0.0, -1.8, -0.18) };
  return { group: root, mod, P, panel, tether, outer, stations, light: STATION_LIGHT, background: 0x0b0d12 };
}
void lam; void rbox; void V;

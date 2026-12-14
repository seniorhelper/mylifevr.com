// Daniel's shared rental house (morning and night copies), the garage where the band practices,
// and the corner café where the band plays a late set.
import * as THREE from '../../three.js';
import { floorplan, buildRoom, preset } from '../../kit/room.js';
import * as F from '../../kit/furniture.js';
import * as P from '../../kit/props.js';
import * as OUT from '../../kit/outdoor.js';
import { PI, V, st, box, cyl, sph, plane, dyn, grp, at, lam, pho, basic, paperMat, compact, mergeByMaterial, blobShadow, labelTex, rng } from './common.js';
import { canvasTexture } from '../../kit/util.js';

// house layout: living room at the origin, kitchen to the east, Daniel's bedroom to the west
export const KX = 5.4 / 2 + 0.12 + 4.2 / 2, KZ = -0.5;
export const BX = -(5.4 / 2 + 0.12 + 3.6 / 2), BZ = 0.35;

/** Band poster (fictional band) */
const posterTex = () => canvasTexture('tch-bandposter', (c, w, h) => {
  c.fillStyle = '#20262e'; c.fillRect(0, 0, w, h);
  const g = c.createRadialGradient(w / 2, h * 0.42, 10, w / 2, h * 0.42, w * 0.6); g.addColorStop(0, 'rgba(214,150,70,0.9)'); g.addColorStop(1, 'rgba(214,150,70,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#efe4c8'; c.lineWidth = 6; c.beginPath(); c.arc(w / 2, h * 0.42, w * 0.22, 0, 6.3); c.stroke();
  c.fillStyle = '#efe4c8'; c.textAlign = 'center'; c.font = '800 64px system-ui, Arial, sans-serif'; c.fillText('THE LATE', w / 2, h * 0.78); c.fillText('BELLS', w / 2, h * 0.88);
  c.font = '600 26px system-ui, Arial, sans-serif'; c.fillText('Live at the Copper Kettle', w / 2, h * 0.96);
}, { w: 512, h: 1024, wrap: false });

/** Lesson-plan cards for the couch planning task (Hunter's lesson design, in a scrambled layout). */
export const LESSON_STEPS = [
  ['Anticipatory set', 'the hook'], ['Objective', 'what we will learn'], ['Input', 'new words and ideas'], ['Modeling', 'I do'],
  ['Guided practice', 'we do'], ['Check for understanding', 'can they?'], ['Independent practice', 'you do'], ['Closure', 'wrap it up'],
];
const cardTex = i => canvasTexture('tch-card-' + i, (c, w, h) => {
  c.fillStyle = '#fbf8ef'; c.fillRect(0, 0, w, h); c.fillStyle = '#357f4e'; c.fillRect(0, 0, w, 18);
  c.strokeStyle = 'rgba(0,0,0,0.15)'; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4);
  const [a, b] = LESSON_STEPS[i];
  c.fillStyle = '#1f2328'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const words = a.split(' ');
  let px = 66; c.font = `700 ${px}px system-ui, Arial, sans-serif`;
  const lines = words.length > 1 && c.measureText(a).width > w * 0.9 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [a];
  for (const ln of lines) while (px > 20 && c.measureText(ln).width > w * 0.9) { px -= 2; c.font = `700 ${px}px system-ui, Arial, sans-serif`; }
  lines.forEach((ln, k) => c.fillText(ln, w / 2, h * (lines.length > 1 ? 0.33 + k * 0.24 : 0.42)));
  c.fillStyle = '#5a6470'; c.font = `italic 600 44px system-ui, Arial, sans-serif`; c.fillText(b, w / 2, h * 0.84);
}, { w: 512, h: 256, wrap: false });
export function lessonCard(i) {
  const g = dyn('card-' + i);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.14), paperMat(cardTex(i))); m.rotation.x = -PI / 2; m.position.y = 0.003; g.add(m);
  g.add(box(0.282, 0.002, 0.142, lam(0xe8e2d2), 0, 0.001, 0));
  return compact(g);
}

/** The rental house. time: 'day' | 'night'. */
export function buildHome({ time = 'day' } = {}) {
  const night = time === 'night';
  const root = new THREE.Group(); root.name = 'home-' + time;
  const home = floorplan({
    time: night ? 'night' : 'day', seed: 61,
    rooms: [
      { id: 'living', preset: 'living-room', at: [0, 0], walls: 'paint:#dcd8cc', openings: [{ wall: 'n', type: 'picture-window', x: -0.6, w: 2.2, h: 1.4, sill: 0.7 }, { wall: 's', type: 'door', x: -1.6, door: { style: 'exterior', swing: 'in-left' }, exterior: true, view: 'none' }] },
      { id: 'kitchen', preset: 'kitchen', at: [KX, KZ], walls: 'paint:#e9e0c8', openings: [{ wall: 'n', type: 'window', x: 0.2, w: 1.1, h: 1.0, sill: 1.07, style: 'slider' }] },
      { id: 'bed', preset: 'bedroom', at: [BX, BZ], walls: 'paint:#cfd6d6', openings: [{ wall: 'n', type: 'window', x: 0.2, w: 1.1, h: 1.2, sill: 0.85 }] },
    ],
    links: [{ a: 'living', b: 'kitchen', type: 'opening', w: 1.5 }, { a: 'bed', b: 'living', type: 'door', x: 1.0, door: { style: 'panel', open: 0.85 } }],
  });
  root.add(home.group);
  const S = new THREE.Group();
  // ---- living room: hand-me-down couch, coffee table, TV, guitar corner
  const liv = F.livingSet({ w: 5.0, d: 4.2, seed: 7, walls: false, tvOn: false, lampsOn: night, color: 'charcoal', chairColor: 'tan', rug: 'modern' });
  liv.group.position.set(0, 0, 0.1); S.add(liv.group);
  const it = liv.group.userData.items || {};
  if (it.bookshelf) it.bookshelf.position.z = 1.25;            // keep the kitchen opening clear
  if (it.armchair) it.armchair.visible = false;                // the corner belongs to the guitars
  const gtr = F.guitar({ onStand: true, wood: 0xb5763a, seed: 3 }); at(gtr, -1.9, 0, 0.0, 0.7); S.add(gtr);
  const gtr2 = F.guitar({ onStand: true, color: 0x2a3a4a, seed: 4 }); at(gtr2, -2.25, 0, 0.45, 0.9); S.add(gtr2);
  const amp = ampBox(0.42, 0.38, 0.24); at(amp, -2.25, 0, -0.55, 0.6); S.add(amp);
  const poster = plane(0.5, 1.0, paperMat(posterTex())); poster.position.set(-2.68, 1.55, -0.2); poster.rotation.y = PI / 2; S.add(poster);
  const pics = F.galleryWall({ w: 1.6, seed: 5 }); pics.position.set(0, 1.55, -2.18); S.add(pics);
  // coffee table: graded papers and a mug; tote bag of papers by the couch
  const ct = it.coffeeTable ? it.coffeeTable.position : V(0, 0, 0.05);
  const cY = 0.43;
  const mug = P.mug({ color: 0x357f4e }); if (night) at(mug, ct.x + 0.5, cY, ct.z - 0.22); else at(mug, ct.x + 0.45, cY, ct.z + 0.2); S.add(mug);
  const papers = P.paperStack({ seed: 7 }); if (night) at(papers, ct.x - 0.85, 0.005, ct.z + 0.35, 0.4); else at(papers, ct.x - 0.5, cY, ct.z + 0.12, 0.2); S.add(papers);
  const tote = box(0.38, 0.32, 0.12, lam(0x8a7a5a), 0.95, 0.16, -1.55); tote.rotation.y = 0.2; S.add(tote);
  // ---- kitchen: counters, a small table, cereal and coffee
  const kr = F.kitchenRun({ length: 3.4, fridge: 'right', dishwasher: false, cabinet: 0xd8d2c2, counter: 'laminate', microwave: true, seed: 9 });
  kr.position.set(KX - 0.2, 0, KZ - 1.8 + 0.33); S.add(kr);
  const tbl = F.diningTable({ seats: 4, wood: 'oak' }); tbl.position.set(KX + 0.5, 0, KZ + 0.65); S.add(tbl);
  for (const [dx, dz, ry] of [[0, -0.62, 0], [0, 0.62, PI], [-0.85, 0, PI / 2]]) { const c = F.diningChair({ wood: 'oak', style: 'slat' }); at(c, KX + 0.5 + dx, 0, KZ + 0.65 + dz, ry); S.add(c); }
  const T = { x: KX + 0.5, z: KZ + 0.65, y: 0.76 };
  const coffee = P.coffeeMaker(); at(coffee, KX - 1.5, 0.92, KZ - 1.55); S.add(coffee);
  const toaster = P.toaster({ color: 0xb8bcc0 }); at(toaster, KX - 1.05, 0.92, KZ - 1.5); S.add(toaster);
  if (night) {
    for (const dz of [-0.25, 0.25]) { const pl = P.plate({ color: 0xf2efe6 }); at(pl, T.x, T.y, T.z + dz); S.add(pl); }
    const pot = P.pot({}); at(pot, KX + 0.6, 0.92, KZ - 1.5); S.add(pot);
  } else {
    const cereal = P.cerealBox({ seed: 3 }); at(cereal, T.x + 0.3, T.y, T.z - 0.1); S.add(cereal);
    const bowl = P.bowl({ color: 0xf2efe6 }); at(bowl, T.x - 0.1, T.y, T.z + 0.2); S.add(bowl);
    const m2 = P.mug({ color: 0xb05a3a }); at(m2, T.x - 0.3, T.y, T.z - 0.2); S.add(m2);
  }
  // fridge: class photo and a band flyer as paper rectangles
  const fr = plane(0.18, 0.24, paperMat(labelTex('fridgeflyer', ['The Late Bells', 'Fri 9 PM'], { w: 128, h: 256, bg: '#efe4c8', fg: '#20262e' })));
  fr.position.set(KX - 0.2 + 1.7 - 0.45, 1.45, KZ - 1.8 + 0.33 + 0.38); S.add(fr);
  // ---- bedroom: bed, nightstand, alarm clock glow at night
  const bed = F.bed({ size: 'full', wood: 'oak', bedding: 'blue', sleptIn: !night, seed: 3 }); at(bed, BX + 0.1, 0, BZ - 1.95 + 1.08); S.add(bed);
  const ns = F.nightstand({ wood: 'oak' }); at(ns, BX + 1.15, 0, BZ - 1.65); S.add(ns);
  const lamp = F.tableLamp({ lit: night }); at(lamp, BX + 1.15, 0.6, BZ - 1.7); S.add(lamp);
  const phone = P.smartphone({ on: night }); at(phone, BX + 1.05, 0.6, BZ - 1.55, 0.3); S.add(phone);
  const dresser = F.dresser({ w: 1.0, wood: 'oak' }); at(dresser, BX - 0.9, 0, BZ + 1.7, PI); S.add(dresser);
  root.add(mergeByMaterial(S));
  const stations = {
    kitchen: st(KX - 1.25, KZ + 1.25, KX + 0.4, KZ - 0.2, -0.18),
    table: st(KX - 0.75, KZ + 1.35, KX - 0.2, KZ - 0.4, -0.22),
    living: st(0.9, 1.55, -1.6, -0.5, -0.15),
    couch: st(ct.x + 0.1, ct.z + 1.1, ct.x, ct.z, -0.55),
    door: st(-1.1, 1.7, 2.2, -0.4, -0.12),
    bed: st(BX + 0.6, BZ + 1.3, BX, BZ - 1.2, -0.25),
  };
  // lesson cards on the coffee table (night copy only), in a scrambled layout
  const cards = [];
  if (night) {
    const order = [5, 2, 7, 0, 3, 6, 1, 4];
    order.forEach((idx, k) => {
      const c = lessonCard(idx);
      const col = k % 4, row = Math.floor(k / 4);
      c.position.set(ct.x - 0.44 + col * 0.295, cY + 0.002 + row * 0.0004, ct.z - 0.085 + row * 0.165);
      c.rotation.y = (k % 3 - 1) * 0.04;
      root.add(c); cards[idx] = c;
    });
  }
  const spots = { stove: [KX + 0.6, KZ - 1.0], tableFar: [T.x + 0.85, T.z], sofa: [ct.x, ct.z - 0.85], counter: [KX - 0.4, KZ - 0.95] };
  return { group: root, home, stations, cards, spots, T, ct,
    light: home.lightInfo.light, background: home.lightInfo.background };
}

/** Guitar amp: tolex box with a cloth grille and a control strip. Origin at floor center, front +Z. */
export function ampBox(w = 0.5, h = 0.45, d = 0.26) {
  const g = new THREE.Group(); g.name = 'amp';
  const tol = pho(0x1c1c1e, 15, 0x222222), grille = lam(0x5a5246), metal = pho(0xb5b8bb, 70, 0x777777);
  g.add(box(w, h, d, tol, 0, h / 2, 0));
  g.add(box(w - 0.05, h * 0.62, 0.004, grille, 0, h * 0.38, d / 2 + 0.002));
  g.add(box(w - 0.04, h * 0.16, 0.004, lam(0x2e2e30), 0, h * 0.84, d / 2 + 0.002));
  for (let i = 0; i < 5; i++) g.add(cyl(0.012, 0.012, 0.015, metal, -w * 0.3 + i * w * 0.15, h * 0.84, d / 2 + 0.008, 10).rotateX(PI / 2));
  g.add(box(0.12, 0.02, 0.03, tol, 0, h + 0.01, 0));
  g.add(blobShadow(w * 0.6, d * 0.7, 0.3));
  return g;
}

/** A drum kit: kick, snare, two toms, floor tom, hi-hat, ride and crash, throne. Origin: kit center, drummer sits at -Z facing +Z. */
export function drumKit() {
  const g = new THREE.Group(); g.name = 'drums';
  const shell = pho(0x7a2a2a, 60, 0x553333), head = lam(0xeeeae0), chrome = pho(0xc8ccd0, 90, 0xaaaaaa), black = lam(0x1d1d1f);
  const bronze = pho(0xc0973e, 80, 0x887744);
  const drum = (r, h, x, y, z, rx = 0, rz = 0) => {
    const d = new THREE.Group(); d.add(cyl(r, r, h, shell, 0, 0, 0, 20), cyl(r * 1.01, r * 1.01, 0.012, chrome, 0, h / 2, 0, 20), cyl(r * 1.01, r * 1.01, 0.012, chrome, 0, -h / 2, 0, 20));
    const top = new THREE.Mesh(new THREE.CircleGeometry(r * 0.98, 20), head); top.rotation.x = -PI / 2; top.position.y = h / 2 + 0.007; d.add(top);
    d.position.set(x, y, z); d.rotation.set(rx, 0, rz); g.add(d); return d;
  };
  drum(0.28, 0.4, 0, 0.29, 0.15, PI / 2);                       // kick drum on its side
  drum(0.18, 0.14, -0.2, 0.62, -0.15, 0.15);                    // snare
  drum(0.16, 0.16, -0.14, 0.78, 0.15, 0.35); drum(0.17, 0.17, 0.18, 0.78, 0.15, 0.35);   // rack toms
  drum(0.21, 0.36, 0.45, 0.42, -0.2, 0.05);                     // floor tom
  for (const [x, z, h] of [[-0.2, -0.15, 0.55], [0.45, -0.2, 0.24]]) g.add(cyl(0.01, 0.01, h, chrome, x, h / 2, z, 6));
  const stand = (x, z, h, r, tilt) => { g.add(cyl(0.01, 0.01, h, chrome, x, h / 2, z, 6), cyl(0.12, 0.12, 0.01, black, x, 0.01, z, 6)); const c = cyl(r, r * 0.15, 0.012, bronze, x, h, z, 24); c.rotation.x = tilt; g.add(c); return c; };
  const hat = stand(-0.55, -0.1, 0.92, 0.17, 0.0); g.add(cyl(0.17, 0.03, 0.012, bronze, -0.55, 0.9, -0.1, 24));
  const ride = stand(0.65, 0.2, 1.05, 0.25, -0.25);
  const crash = stand(-0.45, 0.35, 1.2, 0.21, -0.3);
  // throne
  g.add(cyl(0.17, 0.17, 0.08, black, 0, 0.47, -0.55, 16), cyl(0.015, 0.015, 0.42, chrome, 0, 0.22, -0.55, 6), cyl(0.2, 0.2, 0.01, black, 0, 0.01, -0.55, 6));
  g.add(blobShadow(0.8, 0.7, 0.3));
  // the cymbals move a little when hit (separate, dynamic)
  const moving = [crash, ride];
  for (const c of moving) { c.userData.dynamic = true; c.userData.baseRx = c.rotation.x; }
  return { group: g, crash, ride, throne: V(0, 0, -0.55) };
}

/** The guitar in your hands, as you see it looking down: neck to the left and a little up, strings toward you. */
function holdGuitar(held, wrap) {
  const th = PI / 2 - 0.3;
  held.rotation.set(0, 0, th);
  held.position.set(0.12 + 0.3 * Math.sin(th), -0.3 * Math.cos(th), -0.05);   // soundhole lands 12 cm right of the wrap origin
  wrap.rotation.order = 'YXZ'; wrap.rotation.x = -0.6;
}
function placeHeld(wrap, s, y0) {
  const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
  wrap.position.set(s.pos[0] + fx * 0.4, y0 + 1.05, s.pos[2] + fz * 0.4); wrap.rotation.y = s.yaw;
}

/** The garage where the band practices (night). */
export function buildGarage() {
  const root = new THREE.Group(); root.name = 'garage';
  const room = preset('garage', { time: 'night', seed: 62 });
  root.add(room.group);
  const S = new THREE.Group();
  const rug = F.areaRug({ w: 3.2, d: 2.6, pattern: 'persian', tint: 0x7a4a3a }); at(rug, 0, 0, -1.2); S.add(rug);
  const kit = drumKit(); at(kit.group, 0, 0, -2.2, 0); root.add(kit.group);
  for (const [x, z, ry, s] of [[-1.35, -1.9, 0.5, 1], [1.4, -1.7, -0.5, 1.15]]) { const a = ampBox(0.5 * s, 0.46 * s, 0.27 * s); at(a, x, 0, z, ry); S.add(a); }
  const couch = F.sofa({ seats: 2, color: 'brown', seed: 4 }); at(couch, 2.4, 0, 0.5, -PI / 2); S.add(couch);
  const fridge = F.refrigerator({ color: 'white' }); fridge.scale.setScalar(0.55); at(fridge, -2.75, 0, -2.9); S.add(fridge);
  const shelf = F.shelvingUnit({ w: 1.2, kind: 'steel', seed: 2 }); at(shelf, -2.95, 0, 0.6, PI / 2); S.add(shelf);
  const cord = P.extensionCord({ color: 0xd66a22 }); at(cord, -0.6, 0, -1.5); S.add(cord);
  const micStand = grp('mic', cyl(0.012, 0.012, 1.5, pho(0x1d1d1f, 40), 0, 0.75, 0, 8), cyl(0.15, 0.15, 0.015, lam(0x1d1d1f), 0, 0.01, 0, 12), cyl(0.02, 0.016, 0.09, pho(0x2a2a2a, 60), 0, 1.53, 0.02, 10));
  at(micStand, -0.65, 0, -0.45); S.add(micStand);
  const setlist = plane(0.21, 0.297, paperMat(labelTex('setlist', ['SET', 'Porch Light', 'Late Bell', 'Highway Hum', 'Paper Planes', 'Last Call'], { w: 256, h: 512, hand: true })));
  setlist.rotation.x = -PI / 2; setlist.position.set(0.25, 0.012, -0.95); S.add(setlist);
  const bassStand = F.guitar({ onStand: true, color: 0x2a3a4a, seed: 9 }); at(bassStand, 1.9, 0, -1.2, -0.6); S.add(bassStand);
  const b = new OUT.Builder('garage-lights');
  OUT.stringLightsInto(b, 0, 0, { points: [[-3.0, 2.5, -3.2], [0, 2.3, -1.2], [3.0, 2.5, -3.2]], sag: 0.25, spacing: 0.4, lit: true });
  S.add(b.build('garage-lights'));
  root.add(mergeByMaterial(S));
  // the guitar in your hands (shown during practice)
  const held = F.guitar({ onStand: false, wood: 0xb5763a, seed: 3 });
  held.userData.dynamic = true;
  const heldWrap = dyn('heldGuitar', held);
  holdGuitar(held, heldWrap);
  heldWrap.visible = false;
  root.add(heldWrap);
  const stations = { play: st(0.05, 1.3, 0, -2.0, -0.4), door: st(1.6, 2.4, -0.5, -1.6, -0.12) };
  placeHeld(heldWrap, stations.play, 0);
  const light = Object.assign({}, room.lightInfo.light, { hemiIntensity: (room.lightInfo.light.hemiIntensity || 1) * 1.15 });
  return { group: root, room, kit, heldWrap, stations, light, background: room.lightInfo.background };
}

/** The Copper Kettle: a small café with a corner stage, at night. */
export function buildGig() {
  const root = new THREE.Group(); root.name = 'gig';
  const room = preset('dining-room', { time: 'night', seed: 63 });
  root.add(room.group);
  const S = new THREE.Group();
  // riser in the southwest corner (user plays from here, looking northeast)
  const riser = box(3.4, 0.3, 2.3, pho(0x2a2420, 30, 0x222222), -2.8, 0.15, 2.45); S.add(riser);
  S.add(box(3.4, 0.02, 2.3, lam(0x1d1a18), -2.8, 0.31, 2.45));
  const kit = drumKit(); kit.group.scale.setScalar(0.95); at(kit.group, -3.6, 0.3, 3.0, PI * 0.85); root.add(kit.group);
  for (const [x, z, ry] of [[-1.5, 3.3, PI * 0.9], [-4.1, 1.7, PI * 0.7]]) { const a = ampBox(0.5, 0.46, 0.27); at(a, x, 0.3, z, ry); S.add(a); }
  for (const [x, z, s] of [[1.0, -1.0, 1], [2.4, 0.6, 2], [-0.6, -2.2, 3], [3.0, -2.0, 4], [0.6, 1.6, 5]]) { const t = F.twoTop({ wood: 'walnut', cloth: false, chairs: true, seed: s }); at(t, x, 0, z, s * 0.7); S.add(t); }
  const bar = F.barCounter({ length: 3.0, seed: 5 }); at(bar, 3.2, 0, 3.1, PI); S.add(bar);
  const b = new OUT.Builder('gig-lights');
  OUT.stringLightsInto(b, 0, 0, { points: [[-4.6, 2.7, 3.6], [-1.0, 2.5, 1.2], [4.6, 2.7, -3.6]], sag: 0.3, spacing: 0.45, lit: true });
  S.add(b.build('gig-lights'));
  const chalk = plane(0.9, 0.9, paperMat(labelTex('gigsign', ['Tonight', 'The Late Bells', '10 PM'], { w: 512, h: 512, bg: '#2a2c2a', fg: '#efe8d6', hand: true })));
  room.addOn('e', chalk, 1.0, 1.6); S.add(chalk);
  root.add(mergeByMaterial(S));
  const held = F.guitar({ onStand: false, wood: 0xb5763a, seed: 3 });
  const heldWrap = dyn('heldGuitar', held);
  holdGuitar(held, heldWrap);
  root.add(heldWrap);
  const stations = { stage: st(-2.4, 2.2, 1.0, -1.0, -0.22) };
  stations.stage.pos[1] = 0.3;                       // standing on the riser
  placeHeld(heldWrap, stations.stage, 0.3);
  const light = Object.assign({}, room.lightInfo.light);
  return { group: root, room, kit, heldWrap, stations, light, background: room.lightInfo.background, stageY: 0.3 };
}

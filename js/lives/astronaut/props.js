// Station props for the astronaut life: cargo bags, laptops, racks, the sleep station, galley table, treadmill,
// plant chamber, glovebox, robotics hand controllers, a camera, and the spacesuit pieces for suit-up.
import * as THREE from '../../three.js';
import { rng, canvasTexture } from '../../kit/util.js';
import { PI, V, lam, pho, basic, box, cyl, sph, plane, grp, dyn, compact, rbox, tube, bar, bagTex, labelTex, screenTex } from './common.js';

const WHITE = 0xe9e7e1, OFF = 0xd8d4ca, GRAY = 0x8d9399, DARK = 0x2b2e33, RAIL = 0x5f7a99, BLUE = 0x3d5f8a;
const bagMat = tint => lam(tint, { map: bagTex() });

/** Soft cargo bag with straps, a handle and a label patch. Origin at its center; front faces +Z. */
export function cargoBag({ w = 0.5, h = 0.25, d = 0.42, tint = 0xffffff, seed = 1, label = true } = {}) {
  const g = grp('bag'), r = rng(seed);
  const tintC = new THREE.Color(tint).multiplyScalar(0.93 + r() * 0.07).getHex();
  g.add(rbox(w, h, d, Math.min(0.04, h * 0.25), bagMat(tintC)));
  const strap = lam(0xb9b09a);
  for (const sx of [-0.3, 0.3]) g.add(box(0.035, h + 0.006, d + 0.006, strap, sx * w, 0, 0));
  g.add(box(0.16, 0.025, 0.02, strap, 0, h / 2 + 0.01, d / 2 - 0.05));
  if (label) g.add(plane(Math.min(0.14, w * 0.3), Math.min(0.07, h * 0.4), lam(0xf6f5f0), (r() - 0.5) * w * 0.3, (r() - 0.5) * h * 0.2, d / 2 + 0.002));
  return g;
}

/** Slim laptop on a short wall bracket, screen facing +Z (tilted up a little). Origin at the bracket foot. */
export function laptop({ title = 'STATION', kind = 'proc', seed = 1, w = 0.36 } = {}) {
  const g = grp('laptop'), h = w * 0.62, body = pho(0x2a2c30, 30, 0x333333);
  const base = box(w, 0.018, w * 0.68, body, 0, 0, 0); g.add(base);
  g.add(plane(w * 0.88, w * 0.4, lam(0x1b1c1f), 0, 0.0095, 0.02).rotateX(-PI / 2));
  const lid = grp('lid'); lid.position.set(0, 0.009, -w * 0.34); lid.rotation.x = -0.25; g.add(lid);
  lid.add(box(w, h, 0.012, body, 0, h / 2, 0));
  lid.add(plane(w * 0.92, h * 0.86, basic(0xffffff, { map: screenTex(title + kind + seed, title, { seed, kind }) }), 0, h / 2, 0.0065));
  return g;
}

/** A rack front: a 1 m x 1.9 m face with drawers, panels, knobs and labels. Origin at the bottom center, faces +Z. */
export function rackFront({ w = 1.0, h = 1.85, seed = 1, tone = 0xe6e3dc, label = 'RACK' } = {}) {
  const g = grp('rack'), r = rng(seed), face = lam(tone), dk = lam(0x6d7379), knob = pho(0x2a2c30, 40, 0x444444);
  g.add(box(w, h, 0.04, face, 0, h / 2, 0));
  let y = 0.08;
  while (y < h - 0.18) {
    const dh = [0.12, 0.18, 0.24, 0.3][Math.floor(r() * 4)], cols = r() < 0.4 ? 2 : 1;
    for (let c = 0; c < cols; c++) {
      const cw = w / cols - 0.04, cx = -w / 2 + (c + 0.5) * w / cols;
      g.add(box(cw, dh - 0.02, 0.02, lam(r() < 0.25 ? 0xcfd3d6 : tone), cx, y + dh / 2, 0.03));
      g.add(box(cw * 0.25, 0.018, 0.018, dk, cx, y + dh - 0.035, 0.045));
      if (r() < 0.6) for (let k = 0; k < 2; k++) g.add(cyl(0.012, 0.012, 0.02, knob, cx - cw * 0.35 + k * 0.05, y + dh * 0.45, 0.05, 8).rotateX(PI / 2));
    }
    y += dh;
  }
  g.add(plane(0.18, 0.06, basic(0xffffff, { map: labelTex(label, [label], { w: 256, h: 64, border: null, bg: '#f7f6f1' }) }), w * 0.3, h - 0.06, 0.045));
  return g;
}

/** Crew sleep station: a closet-sized booth against a wall, open toward +Z. Origin at the floor, front center. */
export function sleepStation({ w = 0.92, h = 2.05, d = 0.6, seed = 1, mine = false, bagTint = 0x3d5f8a } = {}) {
  const g = grp('sleep-station'), panel = lam(0xdedbd3), inner = lam(0xc9c4b8), edge = lam(0xb9b4a8);
  const z0 = -d;   // back wall
  g.add(box(w, h, 0.03, inner, 0, h / 2, z0 + 0.015));
  for (const sx of [-1, 1]) { g.add(box(0.04, h, d, panel, sx * (w / 2 - 0.02), h / 2, z0 + d / 2)); g.add(box(0.05, h, 0.03, edge, sx * (w / 2 - 0.025), h / 2, -0.015)); }
  g.add(box(w, 0.04, d, panel, 0, h - 0.02, z0 + d / 2), box(w, 0.04, d, panel, 0, 0.02, z0 + d / 2));
  // folded accordion door pushed to one side
  for (let i = 0; i < 4; i++) { const p = box(0.05, h - 0.1, 0.012, lam(i % 2 ? 0xd2cec4 : 0xc6c1b5), -w / 2 + 0.06 + i * 0.035, h / 2, -0.03 + (i % 2) * 0.03); p.rotation.y = (i % 2 ? 0.7 : -0.7); g.add(p); }
  // sleeping bag hung on the back wall, with restraint straps
  const bag = lam(0xffffff, { map: quiltTex(bagTint) }), lining = lam(0xb8b2a2);
  g.add(rbox(0.55, 1.55, 0.14, 0.14, bag, 0.04, 1.0, z0 + 0.11));
  g.add(rbox(0.5, 0.26, 0.06, 0.1, lining, 0.04, 1.62, z0 + 0.19));
  for (const y of [0.55, 0.95, 1.35]) g.add(box(0.6, 0.04, 0.02, lam(0x2f3236), 0.04, y, z0 + 0.185));
  // reading light, laptop on the side wall, a net of clothes, photos
  g.add(box(0.16, 0.04, 0.05, lam(0x9aa0a6), 0, h - 0.07, z0 + 0.1), plane(0.13, 0.025, basic(0xfff3dc), 0, h - 0.091, z0 + 0.1).rotateX(PI / 2));
  const lap = laptop({ title: mine ? 'MESSAGES' : 'CREW', kind: 'proc', seed: seed + 3, w: 0.28 }); lap.rotation.set(0, PI / 2, 0); lap.position.set(-w / 2 + 0.19, 1.05, z0 + d * 0.45); g.add(lap);
  g.add(box(0.2, 0.012, 0.3, lam(0x9aa0a6), -w / 2 + 0.14, 1.035, z0 + d * 0.45));
  const net = lam(0x7a7f86);
  g.add(rbox(0.24, 0.34, 0.08, 0.05, lam(seed % 2 ? 0x6b7f5a : 0x8a5a4a), w / 2 - 0.15, 0.55, z0 + 0.12));
  g.add(box(0.26, 0.36, 0.005, lam(0x555a60, { transparent: true, opacity: 0.5 }), w / 2 - 0.15, 0.55, z0 + 0.17));
  void net;
  if (mine) {
    // family photos and a child's drawing taped to the side wall, a small plush rocket
    const photo = (k, c1, c2) => planeTexBox(k, c1, c2);
    const p1 = photo('fam1', '#c98f5a', '#4a6a8a'), p2 = photo('fam2', '#6f9a5a', '#e0c070'), p3 = drawing();
    p1.position.set(w / 2 - 0.045, 1.55, z0 + 0.3); p1.rotation.y = -PI / 2; g.add(p1);
    p2.position.set(w / 2 - 0.045, 1.32, z0 + 0.42); p2.rotation.y = -PI / 2; g.add(p2);
    p3.position.set(w / 2 - 0.045, 1.25, z0 + 0.2); p3.rotation.set(0, -PI / 2, 0.06); g.add(p3);
    const plush = grp('plush'); plush.add(cyl(0.035, 0.035, 0.14, lam(0xe8e4da), 0, 0, 0, 10), new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.06, 10), lam(0xb8443a)).translateY(0.1));
    for (let k = 0; k < 3; k++) { const f = box(0.004, 0.05, 0.04, lam(0xb8443a), Math.cos(k * 2.1) * 0.035, -0.06, Math.sin(k * 2.1) * 0.035); f.rotation.y = -k * 2.1; plush.add(f); }
    plush.position.set(-0.22, 1.82, z0 + 0.16); plush.rotation.z = 0.3; g.add(plush);
  }
  return g;
}
/** Quilted sleeping-bag fabric: vertical shading and stitched channels. */
function quiltTex(tint) {
  return canvasTexture('ast-quilt-' + tint, (c, W, H) => {
    const base = '#' + tint.toString(16).padStart(6, '0');
    c.fillStyle = base; c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += H / 8) { const gr = c.createLinearGradient(0, y, 0, y + H / 8); gr.addColorStop(0, 'rgba(0,0,0,0.22)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0.22)'); c.fillStyle = gr; c.fillRect(0, y, W, H / 8); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, y, W, 2); }
    const sg = c.createLinearGradient(0, 0, W, 0); sg.addColorStop(0, 'rgba(0,0,0,0.25)'); sg.addColorStop(0.2, 'rgba(0,0,0,0)'); sg.addColorStop(0.8, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,0.25)'); c.fillStyle = sg; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(30,30,30,0.6)'; c.fillRect(W * 0.86, 0, 3, H);
  }, { w: 128, h: 256, repeat: [1.7, 0.55] });
}
/** A printed photo with a simple scene (sky, land, two figures as soft shapes): reads as a photo from a meter away. */
function planeTexBox(key, c1, c2) {
  const t = labelTex('photo-' + key, [' '], { w: 128, h: 128, bg: '#ffffff', border: null });
  // draw a soft photo over the label canvas
  const c = t.image.getContext('2d');
  const gr = c.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#9cc3df'); gr.addColorStop(0.55, '#dce8ef'); gr.addColorStop(0.56, c1); gr.addColorStop(1, c2);
  c.fillStyle = '#f4f2ec'; c.fillRect(0, 0, 128, 128); c.fillStyle = gr; c.fillRect(8, 8, 112, 96);
  for (const [x, hh, col] of [[44, 46, '#3a3f58'], [64, 38, '#b8443a'], [82, 30, '#e0b040']]) { c.fillStyle = col; c.beginPath(); c.ellipse(x, 104 - hh / 2, 7, hh / 2, 0, 0, 7); c.fill(); c.fillStyle = '#c79a78'; c.beginPath(); c.arc(x, 104 - hh - 5, 6, 0, 7); c.fill(); }
  t.needsUpdate = true;
  return plane(0.15, 0.15, lam(0xffffff, { map: t }));
}
function drawing() {
  const t = labelTex('drawing', [' '], { w: 128, h: 128, bg: '#fbfaf5', border: null });
  const c = t.image.getContext('2d');
  c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, 128, 128);
  c.strokeStyle = '#2f5aa8'; c.lineWidth = 4; c.beginPath(); c.arc(64, 78, 30, 0, 7); c.stroke();                // Earth
  c.fillStyle = '#5aa85a'; c.beginPath(); c.ellipse(56, 72, 12, 8, 0.4, 0, 7); c.fill();
  c.strokeStyle = '#555'; c.lineWidth = 3; c.strokeRect(78, 22, 34, 8); c.beginPath(); c.moveTo(70, 26); c.lineTo(120, 26); c.stroke();   // station
  c.fillStyle = '#d84a3a'; c.font = 'bold 18px sans-serif'; c.fillText('MOM', 10, 24);
  t.needsUpdate = true;
  return plane(0.14, 0.14, lam(0xffffff, { map: t }));
}

/** Galley table: a small surface with food pouches held by straps, a drink pouch, a food warmer box. Origin floor center. */
export function galleyTable({ seed = 2 } = {}) {
  const g = grp('galley'), r = rng(seed), top = lam(0xcfcbc2), leg = pho(0xa9aeb3, 50, 0x666666);
  g.add(rbox(0.9, 0.62, 0.04, 0.08, top, 0, 0.92, 0).rotateX(-PI / 2));
  g.add(cyl(0.035, 0.035, 0.9, leg, 0, 0.45, 0, 10));
  g.add(box(0.5, 0.02, 0.05, lam(0x2f3236), 0, 0.95, -0.12), box(0.5, 0.02, 0.05, lam(0x2f3236), 0, 0.95, 0.14));
  const cols = [0xc9a04a, 0x8a5a3a, 0xd9d4c4, 0xb8443a, 0x6a8a4a, 0xe0d8b8];
  for (let i = 0; i < 6; i++) { const p = rbox(0.11, 0.15, 0.02, 0.025, lam(cols[i]), -0.3 + i * 0.12, 0.955, (i % 2 ? 0.14 : -0.12) + (r() - 0.5) * 0.03); p.rotation.set(-PI / 2, 0, (r() - 0.5) * 0.4); g.add(p); }
  g.add(rbox(0.07, 0.12, 0.03, 0.02, lam(0xd9e3ea), 0.32, 0.97, 0.02).rotateX(-PI / 2), cyl(0.008, 0.008, 0.05, lam(0x3a7ab8), 0.32, 0.97, -0.05, 6).rotateX(PI / 2));
  // food warmer box with a handle, on the table edge
  g.add(box(0.36, 0.14, 0.26, pho(0xb9bec3, 40, 0x555555), -0.2, 1.01, 0.42), box(0.2, 0.02, 0.02, lam(DARK), -0.2, 1.09, 0.42));
  return g;
}

/** Station treadmill: deck-level platform, belt, side rails and two harness bungees rising toward the runner. Origin floor center, run toward -Z. */
export function stationTreadmill() {
  const g = grp('treadmill'), frame = pho(0x5b6168, 40, 0x444444), belt = lam(0x1d1e20), rail = pho(0xb9bec3, 60, 0x777777);
  g.add(box(0.72, 0.1, 1.6, frame, 0, 0.05, 0));
  g.add(box(0.5, 0.012, 1.45, belt, 0, 0.106, 0));
  for (const sx of [-1, 1]) { g.add(box(0.09, 0.03, 1.55, lam(0x9aa0a6), sx * 0.31, 0.115, 0)); g.add(bar([sx * 0.34, 0.12, -0.6], [sx * 0.34, 0.85, -0.5], 0.015, rail)); g.add(bar([sx * 0.34, 0.85, -0.5], [sx * 0.34, 0.85, 0.1], 0.015, rail)); }
  // bungee harness cords from the rails up and out of view (they clip to the runner's harness)
  const cord = lam(0x2b4a7a);
  for (const sx of [-1, 1]) g.add(bar([sx * 0.33, 0.85, -0.05], [sx * 0.2, 1.35, 0.25], 0.008, cord, 6), bar([sx * 0.33, 0.12, 0.45], [sx * 0.18, 1.0, 0.32], 0.008, cord, 6));
  const disp = laptop({ title: 'TREADMILL', kind: 'plot', seed: 4, w: 0.32 }); disp.position.set(0, 1.12, -0.78); disp.rotation.x = 0.35; g.add(disp);
  g.add(bar([0, 0.1, -0.8], [0, 1.1, -0.8], 0.02, frame));
  return g;
}
/** Animated belt stripes: a thin tread mark group that the life slides along -Z. */
export function beltMarks() {
  const g = dyn('belt-marks'), m = lam(0x3a3c40);
  for (let i = 0; i < 6; i++) g.add(box(0.48, 0.003, 0.04, m, 0, 0.114, -0.6 + i * 0.24));
  return g;
}

/** Resistance exercise device: a platform with two arms and a bar (dressing). Origin floor center. */
export function resistanceDevice() {
  const g = grp('resistance'), frame = pho(0x5b6168, 40, 0x444444), cylm = pho(0xb9bec3, 70, 0x888888);
  g.add(box(0.9, 0.08, 0.7, frame, 0, 0.04, 0));
  for (const sx of [-1, 1]) { g.add(cyl(0.05, 0.05, 0.6, cylm, sx * 0.38, 0.38, -0.25, 12)); g.add(bar([sx * 0.38, 0.68, -0.25], [sx * 0.3, 1.25, 0.05], 0.022, frame)); }
  g.add(bar([-0.42, 1.25, 0.05], [0.42, 1.25, 0.05], 0.018, pho(0x2a2c30, 40, 0x444444)));
  g.add(box(0.12, 0.06, 0.12, lam(0x2b4a7a), -0.2, 1.25, 0.05), box(0.12, 0.06, 0.12, lam(0x2b4a7a), 0.2, 1.25, 0.05));
  return g;
}

// ---------------------------------------------------------------- plants
/** A lettuce-like rosette of leaves (size = diameter). */
export function rosette(size = 0.12, seed = 1, tint = 0x5f9a48) {
  const g = grp('rosette'), r = rng(seed), leaf = lam(tint), leaf2 = lam(new THREE.Color(tint).multiplyScalar(0.8).getHex());
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + r() * 0.4, k = 0.55 + (i / 9) * 0.45, L = size * 0.42 * k;
    const s = sph(1, i % 2 ? leaf : leaf2, 0, 0, 0, 8, 6); s.scale.set(L * 0.55, L * 0.12, L);
    s.position.set(Math.sin(a) * L * 0.55, size * 0.12 + (1 - k) * size * 0.25, Math.cos(a) * L * 0.55); s.rotation.set(-0.5 - (1 - k) * 0.5, a, 0, 'YXZ');
    g.add(s);
  }
  return g;
}
/** A seed pillow: small fabric cushion with a wick; grown = with a rosette. Origin at its bottom. */
export function pillow({ grown = 0, seed = 1 } = {}) {
  const g = dyn('pillow'), fab = lam(0xd9cfb4), dk = lam(0x8a7a5a);
  g.add(rbox(0.09, 0.09, 0.05, 0.02, fab, 0, 0.025, 0).rotateX(-PI / 2));
  g.add(box(0.03, 0.01, 0.03, dk, 0, 0.051, 0));
  if (grown) { const ro = rosette(0.06 + grown * 0.1, seed); ro.position.y = 0.05; g.add(ro); }
  else for (let i = 0; i < 2; i++) g.add(sph(0.006, lam(0x7fb35a), -0.01 + i * 0.02, 0.058, 0, 6, 4));
  return compact(g);
}
/** Plant growth chamber: base tray with six slots, accordion bellows and an LED panel on top. Front faces +Z. Origin bottom center. */
export function plantChamber() {
  const g = grp('plant-chamber'), frame = pho(0xc9cdd1, 40, 0x555555), tray = lam(0x3a3d42);
  g.add(box(0.62, 0.06, 0.42, frame, 0, 0.03, 0), box(0.58, 0.01, 0.38, tray, 0, 0.065, 0));
  g.add(box(0.62, 0.07, 0.42, frame, 0, 0.6, 0));
  g.add(plane(0.56, 0.36, basic(0xffe6f0), 0, 0.564, 0).rotateX(PI / 2));      // LED panel glow (pinkish white)
  const bell = lam(0xe9e4f0, { transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
  g.add(plane(0.6, 0.5, lam(0xd9d6e0), 0, 0.32, -0.205));
  for (const [w, x, z, ry] of [[0.4, -0.305, 0, PI / 2], [0.4, 0.305, 0, PI / 2]]) { const p = plane(w, 0.5, bell, x, 0.32, z); p.rotation.y = ry; g.add(p); }
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) g.add(box(0.005, 0.004, 0.4, lam(0xb0aab8), s * 0.305, 0.12 + i * 0.1, 0));
  // slot markers on the tray
  const slots = [];
  for (let i = 0; i < 6; i++) { const x = -0.18 + (i % 3) * 0.18, z = i < 3 ? -0.08 : 0.1; slots.push(V(x, 0.07, z)); g.add(box(0.1, 0.003, 0.1, lam(0x55595f), x, 0.071, z)); }
  g.userData.slots = slots;
  return g;
}
/** Glovebox: a sealed work box with a window and two glove ports, front faces +Z. Origin bottom center. */
export function glovebox() {
  const g = grp('glovebox'), shell = pho(0xd5d8db, 40, 0x555555), dk = lam(0x2b2e33);
  g.add(box(0.9, 0.5, 0.5, shell, 0, 0.25, 0));
  g.add(plane(0.78, 0.28, pho(0x26323c, 90, 0x99aabb), 0, 0.34, 0.252));
  for (const sx of [-0.2, 0.2]) { g.add(cyl(0.075, 0.075, 0.03, dk, sx, 0.15, 0.26, 18).rotateX(PI / 2)); g.add(cyl(0.06, 0.05, 0.02, lam(0x111214), sx, 0.15, 0.27, 18).rotateX(PI / 2)); }
  return g;
}

// ---------------------------------------------------------------- robotics + camera
/** Robotics workstation: two hand controllers on a small bracket and a laptop row. Origin at the controllers' bracket center. */
export function handControllers() {
  const g = grp('hand-controllers'), base = pho(0x3a3d42, 30, 0x333333), grip = lam(0x1d1e20);
  g.add(box(0.75, 0.05, 0.2, base, 0, 0, 0));
  for (const sx of [-0.27, 0.27]) {
    g.add(box(0.14, 0.06, 0.14, base, sx, 0.05, 0));
    g.add(cyl(0.028, 0.032, 0.13, grip, sx, 0.14, 0.0, 12));
    g.add(sph(0.035, grip, sx, 0.21, 0.0, 12, 8));
    g.add(cyl(0.01, 0.01, 0.02, lam(0xb8443a), sx + 0.02, 0.235, 0.01, 8));
  }
  return g;
}
/** Camera with a long lens, lens along -Z. Origin at the body center. */
export function camera() {
  const g = dyn('camera'), body = pho(0x1d1e20, 30, 0x444444), lens = pho(0x2a2c30, 40, 0x555555);
  g.add(rbox(0.15, 0.1, 0.08, 0.015, body, 0, 0, 0), box(0.04, 0.05, 0.03, body, 0.045, 0.06, 0));
  g.add(cyl(0.04, 0.04, 0.26, lens, 0, 0, -0.17, 16).rotateX(PI / 2), cyl(0.046, 0.046, 0.05, lam(0x111214), 0, 0, -0.3, 16).rotateX(PI / 2));
  g.add(cyl(0.041, 0.041, 0.01, pho(0xd8dade, 60, 0x888888), 0, 0, -0.1, 16).rotateX(PI / 2));
  g.add(new THREE.Mesh(new THREE.CircleGeometry(0.034, 16), pho(0x1a2a3a, 100, 0x8899aa)).translateZ(-0.326).rotateY(PI));
  return compact(g);
}

// ---------------------------------------------------------------- spacesuit pieces (for the suit-up sequence)
const SUIT = 0xeceae4, SUIT2 = 0xd9d6ce, RING = pho(0xa8adb2, 60, 0x888888);
/** Liquid cooling and ventilation garment: a light long-sleeve body suit with a tube network. Origin at its center. */
export function coolingGarment() {
  const g = dyn('lcvg'), cloth = lam(0xdfe3e6), tubeM = lam(0x6f9fc8);
  g.add(rbox(0.36, 0.5, 0.1, 0.06, cloth, 0, 0.1, 0));
  for (const s of [-1, 1]) { g.add(bar([s * 0.17, 0.3, 0], [s * 0.42, 0.05, 0.02], 0.045, cloth)); g.add(bar([s * 0.1, -0.15, 0], [s * 0.13, -0.6, 0.03], 0.055, cloth)); }
  for (let i = 0; i < 7; i++) g.add(box(0.32, 0.006, 0.004, tubeM, 0, -0.1 + i * 0.06, 0.052));
  for (const s of [-1, 1]) g.add(bar([s * 0.2, 0.28, 0.05], [s * 0.4, 0.06, 0.07], 0.005, tubeM, 5));
  g.add(cyl(0.03, 0.03, 0.05, lam(0x5a6a7a), 0.08, 0.0, 0.07, 10).rotateX(PI / 2));
  return compact(g);
}
/** Lower torso assembly: suit pants with boots and the waist ring. Origin at the waist ring center. */
export function lowerTorso() {
  const g = dyn('lta'), cloth = lam(SUIT), boot = lam(SUIT2);
  g.add(cyl(0.2, 0.2, 0.05, RING, 0, 0, 0, 24));
  g.add(cyl(0.19, 0.17, 0.25, cloth, 0, -0.15, 0, 16));
  for (const s of [-1, 1]) { g.add(cyl(0.085, 0.075, 0.6, cloth, s * 0.1, -0.55, 0, 12)); g.add(cyl(0.09, 0.09, 0.03, RING, s * 0.1, -0.42, 0, 12)); g.add(rbox(0.12, 0.12, 0.26, 0.04, boot, s * 0.1, -0.9, 0.05)); }
  return compact(g);
}
/** Hard upper torso with the life-support backpack and the chest controls; it hangs on its mount. Origin at the waist ring. */
export function upperTorso() {
  const g = dyn('hut'), shell = pho(SUIT, 30, 0x444444), pack = lam(0xdedad2);
  g.add(cyl(0.2, 0.2, 0.05, RING, 0, 0, 0, 24));
  g.add(rbox(0.5, 0.5, 0.34, 0.12, shell, 0, 0.28, 0));
  g.add(rbox(0.52, 0.62, 0.22, 0.06, pack, 0, 0.32, -0.27));
  g.add(cyl(0.14, 0.14, 0.04, RING, 0, 0.55, 0.02, 20));                       // neck ring
  for (const s of [-1, 1]) { g.add(cyl(0.09, 0.09, 0.04, RING, s * 0.27, 0.38, 0, 14).rotateZ(PI / 2)); g.add(cyl(0.08, 0.07, 0.45, lam(SUIT), s * 0.45, 0.25, 0.04, 12).rotateZ(s * 1.2)); }
  // display and control module on the chest
  const dcm = rbox(0.26, 0.12, 0.1, 0.02, lam(0xc7cacd), 0, 0.12, 0.22); g.add(dcm);
  g.add(plane(0.07, 0.035, basic(0x8fd0a0), -0.07, 0.14, 0.272));
  for (let i = 0; i < 4; i++) g.add(cyl(0.012, 0.012, 0.02, lam(i === 1 ? 0xb8443a : 0x3a3d42), 0.0 + i * 0.03, 0.11, 0.275, 8).rotateX(PI / 2));
  g.add(tube([[0.2, 0.05, 0.15], [0.32, -0.1, 0.28], [0.5, -0.05, 0.3]], 0.018, lam(0x6f9fc8), 12, 6));   // cooling umbilical
  return compact(g);
}
/** Communications cap ("Snoopy cap"): brown and white fabric cap with ear cups and mic booms. Origin center. */
export function commCap() {
  const g = dyn('comm-cap'), w = lam(0xeeeae0), br = lam(0x6a4a34);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 10, 0, PI * 2, 0, PI * 0.6), w); dome.scale.set(1, 1.1, 1.15); g.add(dome);
  for (const s of [-1, 1]) { g.add(cyl(0.045, 0.045, 0.03, br, s * 0.095, -0.03, 0, 14).rotateZ(PI / 2)); g.add(bar([s * 0.1, -0.05, 0.02], [s * 0.04, -0.1, 0.11], 0.005, lam(0x2a2c30), 5)); }
  g.add(box(0.1, 0.03, 0.12, br, 0, 0.09, -0.02));
  return compact(g);
}
/** Helmet with the gold visor up front, plus a pair of gloves clipped beside it. Origin at the helmet center. */
export function helmetGloves() {
  const g = dyn('helmet'), shell = pho(SUIT, 50, 0x666666);
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), pho(0xd8dde2, 100, 0xaaaaaa, { transparent: true, opacity: 0.45, depthWrite: false })); g.add(bubble);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.168, 20, 12, -0.9, 1.8, 0.5, 1.2), pho(0xc9a24a, 90, 0xffe8a0)); visor.rotation.y = 0; g.add(visor);
  g.add(cyl(0.15, 0.15, 0.04, RING, 0, -0.15, 0, 20));
  for (const s of [-1, 1]) g.add(box(0.04, 0.05, 0.05, lam(0x3a3d42), s * 0.15, 0.06, 0.06));
  void shell;
  for (const s of [-1, 1]) { const glove = grp('glove'); glove.add(rbox(0.1, 0.17, 0.05, 0.035, lam(SUIT2), 0, 0, 0), cyl(0.055, 0.055, 0.03, RING, 0, -0.1, 0, 14)); glove.add(box(0.06, 0.04, 0.03, lam(0x8a6a3a), 0, 0.02, 0.03)); glove.position.set(s * 0.28, -0.08, 0.04); glove.rotation.z = s * 0.25; g.add(glove); }
  return compact(g);
}
/** Suit mount bracket on the airlock wall. */
export function suitMount() {
  const g = grp('suit-mount'), m = pho(0x8d9399, 50, 0x666666);
  g.add(box(0.12, 0.6, 0.06, m, 0, 0.3, 0), box(0.4, 0.06, 0.3, m, 0, 0.6, 0.12));
  return g;
}
/** Safety tether reel: a small drum with a hook. Origin at its center. */
export function tetherReel() {
  const g = dyn('tether'), body = pho(0xc9cdd1, 40, 0x555555);
  g.add(cyl(0.07, 0.07, 0.06, body, 0, 0, 0, 18).rotateX(PI / 2), cyl(0.05, 0.05, 0.065, lam(0x2b4a7a), 0, 0, 0, 18).rotateX(PI / 2));
  g.add(box(0.03, 0.12, 0.03, lam(0x3a3d42), 0, -0.1, 0));
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 6, 14, PI * 1.6), pho(0xb9bec3, 70, 0x888888)); hook.position.set(0, -0.18, 0); g.add(hook);
  return compact(g);
}
/** Airlock depress panel: valve handle, a pressure gauge, two switches. Faces +Z. Origin at its center. */
export function depressPanel() {
  const g = dyn('depress'), face = lam(0xd5d8db), dk = lam(0x2b2e33);
  g.add(box(0.36, 0.3, 0.04, face, 0, 0, 0));
  const gauge = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), basic(0xffffff, { map: labelTex('psi-gauge', ['PRESS'], { w: 128, h: 128, bg: '#f2f0e8', border: '#222' }) })); gauge.position.set(-0.08, 0.04, 0.021); g.add(gauge);
  g.add(cyl(0.035, 0.035, 0.04, dk, 0.1, 0.04, 0.03, 14).rotateX(PI / 2), box(0.12, 0.02, 0.02, lam(0xb8443a), 0.1, 0.04, 0.055));
  for (let i = 0; i < 2; i++) g.add(box(0.015, 0.035, 0.02, dk, -0.1 + i * 0.05, -0.09, 0.03));
  return compact(g);
}

export { WHITE, OFF, GRAY, DARK, RAIL, BLUE };
void tube; void sph; void bar;

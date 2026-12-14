// Shared pieces for the chef life: materials, a people registry, tweens, and the food and kitchen props
// the tasks use (produce crates, onion, carrot, tickets, plated food, thermometer readout).
import * as THREE from '../../three.js';
import { canvasTexture, blobShadow, rng, mergeByMaterial } from '../../kit/util.js';
import { signTexture } from '../../kit/tex.js';

export const PI = Math.PI;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- materials (cached)
const MC = new Map();
const memo = (k, f) => { let m = MC.get(k); if (!m) { m = f(); MC.set(k, m); } return m; };
export const lam = (hex, o = {}) => memo('l' + hex + (o.map ? o.map.uuid : '') + (o.side || '') + (o.transparent ? 't' + o.opacity : ''), () => new THREE.MeshLambertMaterial({ color: hex, ...o }));
export const pho = (hex, sh = 40, spec = 0x333333, o = {}) => memo('p' + hex + '|' + sh + '|' + spec + (o.map ? o.map.uuid : ''), () => new THREE.MeshPhongMaterial({ color: hex, shininess: sh, specular: spec, ...o }));
export const basic = (hex, o = {}) => memo('b' + hex + JSON.stringify(Object.keys(o)) + (o.map ? o.map.uuid : '') + (o.opacity || ''), () => new THREE.MeshBasicMaterial({ color: hex, toneMapped: false, ...o }));
export const steel = () => pho(0xb9bdc0, 55, 0x777777);
export const darkSteel = () => pho(0x5b5f63, 40, 0x555555);

// ---------------------------------------------------------------- geometry helpers
export const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
export const cyl = (r1, r2, h, m, x = 0, y = 0, z = 0, seg = 16) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m); o.position.set(x, y, z); return o; };
export const sph = (r, m, x = 0, y = 0, z = 0, ws = 14, hs = 10) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m); o.position.set(x, y, z); return o; };
export const grp = (name, ...kids) => { const g = new THREE.Group(); g.name = name; for (const k of kids) g.add(k); return g; };
export const dyn = (name, ...kids) => { const g = grp(name, ...kids); g.userData.dynamic = true; return g; };
/** Merge a prop's parts into one mesh per material; the result stays a movable (dynamic) group. */
export function compact(g) { const was = g.userData.dynamic; g.userData.dynamic = false; const m = mergeByMaterial(g); g.userData.dynamic = was; m.name = g.name; m.userData.dynamic = true; return m; }
/** Look-at station: stand at (x, z) facing the point (tx, tz). */
export const st = (x, z, tx, tz, pitch) => { const s = { pos: [x, 0, z], yaw: Math.atan2(-(tx - x), -(tz - z)) }; if (pitch !== undefined) s.pitch = pitch; return s; };
/** Crisp unlit sign plane. */
export const sign = (text, w, h, opts = {}) => { const t = signTexture(text, { style: 'sign', w: 512, h: 256, ...opts }); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); };
/** Printed paper (lit) sign plane. */
export const paper = (text, w, h, opts = {}) => { const t = signTexture(text, { style: 'paper', w: 256, h: 256, ...opts }); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t })); };

const speck = (c, w, h, seed, n, a = 0.1, light = '255,250,235', dark = '30,22,12') => { const r = rng(seed); for (let i = 0; i < n; i++) { c.fillStyle = r() < 0.5 ? `rgba(${light},${a * r()})` : `rgba(${dark},${a * r()})`; c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } };

// ---------------------------------------------------------------- produce
const crateTex = () => canvasTexture('chef-crate', (c, w, h) => {
  c.fillStyle = '#a5845c'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) { c.fillStyle = `rgba(60,40,20,${0.04 + 0.04 * Math.sin(y * 0.3)})`; c.fillRect(0, y, w, 1); }
  for (const y of [0, h * 0.33, h * 0.66]) { c.fillStyle = 'rgba(40,26,12,0.55)'; c.fillRect(0, y, w, 2); }
  speck(c, w, h, 3, 900, 0.12);
}, { size: 128 });
/** Shallow wooden produce crate, open top, origin at the bottom center. */
export function crate(w = 0.42, d = 0.3, h = 0.11) {
  const g = grp('crate'), m = lam(0xffffff, { map: crateTex() }), t = 0.012;
  g.add(box(w, t, d, m, 0, t / 2, 0));
  g.add(box(w, h, t, m, 0, h / 2, d / 2 - t / 2), box(w, h, t, m, 0, h / 2, -d / 2 + t / 2));
  g.add(box(t, h, d, m, w / 2 - t / 2, h / 2, 0), box(t, h, d, m, -w / 2 + t / 2, h / 2, 0));
  return g;
}
/** Fill a crate with items made by fn(i, x, z) laid in rows on its floor. */
function fillCrate(g, w, d, nx, nz, fn) {
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const o = fn(i * nz + k, -w / 2 + (i + 0.5) * w / nx, -d / 2 + (k + 0.5) * d / nz); if (o) g.add(o); }
}
const bruiseTex = () => canvasTexture('chef-bruise', (c, w, h) => {
  c.fillStyle = '#9a3a2c'; c.fillRect(0, 0, w, h);
  const r = rng(9);
  for (let i = 0; i < 9; i++) { const x = r() * w, y = h * (0.2 + r() * 0.6), s = 14 + r() * 22; const gr = c.createRadialGradient(x, y, 1, x, y, s); gr.addColorStop(0, 'rgba(70,40,25,0.95)'); gr.addColorStop(0.6, 'rgba(110,55,35,0.6)'); gr.addColorStop(1, 'rgba(120,50,35,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }
  speck(c, w, h, 4, 300, 0.12);
}, { size: 128 });
/** A crate of tomatoes: ripe and firm, or bruised and soft. */
export function tomatoCrate({ bruised = false, seed = 1 } = {}) {
  const g = crate(0.42, 0.3), r = rng(seed);
  const skin = bruised ? lam(0xffffff, { map: bruiseTex() }) : pho(0xc8392b, 70, 0x664444), stem = lam(0x4f6a2e);
  fillCrate(g, 0.42, 0.3, 4, 3, (i, x, z) => {
    const t = grp('tom'), rr = 0.04 + r() * 0.008;
    const b = sph(rr, skin, 0, 0, 0, 14, 10); b.scale.set(1, bruised ? 0.72 : 0.86, 1); if (bruised) b.rotation.set(r() * 3, r() * 3, 0); t.add(b);
    t.add(cyl(0.004, 0.006, 0.012, stem, 0, rr * 0.85, 0, 5));
    t.position.set(x + (r() - 0.5) * 0.02, 0.012 + rr * (bruised ? 0.7 : 0.85), z + (r() - 0.5) * 0.02);
    return t;
  });
  if (bruised) { const juice = new THREE.Mesh(new THREE.CircleGeometry(0.06, 14).rotateX(-PI / 2), lam(0x6a2a1e)); juice.position.set(0.08, 0.0135, 0.04); g.add(juice); }
  return compact(g);
}
/** A crate of herb bunches: fresh (bright, upright) or wilted (dull, drooping). */
export function herbCrate({ wilted = false, seed = 2 } = {}) {
  const g = crate(0.42, 0.3), r = rng(seed);
  const leaf = wilted ? lam(0x7d7a3c) : lam(0x4e8f34), leaf2 = wilted ? lam(0x938a48) : lam(0x5fa23e), tie = lam(0xb44a3a), stemM = wilted ? lam(0x8a8a50) : lam(0x6f9a46);
  for (let i = 0; i < 4; i++) {
    const bunch = grp('bunch'), x = -0.15 + i * 0.1;
    bunch.add(cyl(0.012, 0.016, 0.12, stemM, 0, 0.06, 0, 6));
    bunch.add(cyl(0.017, 0.017, 0.012, tie, 0, 0.04, 0, 8));
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * PI * 2 + r(), d = 0.018 + r() * 0.03, y = 0.12 + r() * 0.06;
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 4), k % 2 ? leaf : leaf2); l.scale.set(1, 0.35, 0.6);
      l.position.set(Math.cos(a) * d, wilted ? y * 0.6 - d * 1.2 : y, Math.sin(a) * d); l.rotation.set(wilted ? 1.1 : 0.3, a, wilted ? 0.7 : 0.1); bunch.add(l);
    }
    bunch.rotation.set(-PI / 2 + (wilted ? 0.02 : 0.12), 0, 0.12 * (i - 1.5));
    bunch.position.set(x, 0.035, 0.1);
    g.add(bunch);
  }
  return compact(g);
}
/** A crate of zucchini: firm and glossy, or soft with shriveled ends. */
export function squashCrate({ soft = false, seed = 3 } = {}) {
  const g = crate(0.42, 0.3), r = rng(seed);
  const skin = soft ? lam(0x7a7a48) : pho(0x2f5a2a, 60, 0x445544), end = soft ? lam(0x5a4228) : lam(0x8a9a5a);
  for (let i = 0; i < 6; i++) {
    const z = grp('zuc'), L = 0.19 + r() * 0.03;
    const body = cyl(0.026, 0.023, L, skin, 0, 0, 0, 10); z.add(body);
    z.add(sph(0.026, skin, 0, L / 2, 0, 10, 6), sph(0.023, end, 0, -L / 2, 0, 10, 6));
    z.add(cyl(0.006, 0.008, 0.025, lam(0x6b7a44), 0, L / 2 + 0.03, 0, 6));
    if (soft) { z.scale.set(0.9, 0.92, 0.75); body.rotation.z = 0.12; }
    z.rotation.z = PI / 2; z.rotation.y = (r() - 0.5) * 0.2 + (soft ? 0.25 : 0);
    z.position.set(0, 0.04 + (i >= 4 ? 0.045 : 0), -0.1 + (i % 4) * 0.068);
    g.add(z);
  }
  return compact(g);
}
/** Sloped wooden riser that tilts crates toward the buyer. */
export function riser(w = 1.6, d = 0.62, h0 = 0.82, h1 = 1.0) {
  const g = grp('riser'), m = lam(0xffffff, { map: crateTex() }), legM = lam(0x5a4632);
  const top = box(w, 0.025, d, m, 0, (h0 + h1) / 2, 0); top.rotation.x = -Math.atan2(h1 - h0, d) * -1; g.add(top);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const hh = sz < 0 ? h1 : h0; g.add(box(0.045, hh, 0.045, legM, sx * (w / 2 - 0.05), hh / 2, sz * (d / 2 - 0.05))); }
  g.add(box(w, 0.6, 0.02, lam(0x3f6a48), 0, 0.42, d / 2 - 0.02));   // green skirt cloth
  g.add(blobShadow(w * 0.55, d * 0.7, 0.3));
  g.userData.slope = Math.atan2(h1 - h0, d);
  return g;
}

// ---------------------------------------------------------------- kitchen food
const onionTex = () => canvasTexture('chef-onion-cut', (c, w, h) => {
  c.fillStyle = '#f3eedc'; c.fillRect(0, 0, w, h);
  for (let i = 1; i < 9; i++) { c.strokeStyle = `rgba(190,170,120,${0.5 - i * 0.03})`; c.lineWidth = 2; c.beginPath(); c.arc(w / 2, h, i * w / 18, PI, 0); c.stroke(); }
  c.strokeStyle = 'rgba(120,80,60,0.8)'; c.lineWidth = 4; c.beginPath(); c.arc(w / 2, h, w * 0.5 - 2, PI, 0); c.stroke();
}, { size: 128 });
/** Peeled half onion, flat side down, root end toward -X. Origin on the board under its center. R = 0.045. */
export const ONION_R = 0.045, ONION_SX = 1.15;
export function onionHalf() {
  const g = dyn('onion');
  const flesh = pho(0xefe6cc, 30, 0x333322), root = lam(0x9a7a4a);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(ONION_R, 22, 10, 0, PI * 2, 0, PI / 2), flesh); dome.scale.set(ONION_SX, 0.92, 1); g.add(dome);
  for (let i = 1; i < 4; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(ONION_R * (1 - i * 0.001), 0.0008, 3, 28), lam(0xd8c9a0)); ring.rotation.x = PI / 2; ring.scale.set(ONION_SX, 1, 1); ring.position.y = 0.006 * i; ring.scale.multiplyScalar(Math.sqrt(1 - Math.pow(0.006 * i / (ONION_R * 0.92), 2))); g.add(ring); }
  g.add(sph(0.01, root, -ONION_R * ONION_SX + 0.004, 0.008, 0, 8, 6));
  return compact(g);
}
/** Height of the onion dome above its base at local (x, z). */
export const onionY = (x, z) => { const q = 1 - (x * x) / (ONION_R * ONION_SX) ** 2 - (z * z) / (ONION_R * ONION_R); return q > 0 ? Math.sqrt(q) * ONION_R * 0.92 : 0; };
/** Dark hairline cuts following a surface: lines [[x0,z0],[x1,z1]], yFn(x, z) local height. reveal(u) shows the first fraction. */
export function cutLines(lines, yFn, color = 0x6a5a40, lift = 0.0012) {
  const pos = [];
  for (const [a, b] of lines) for (let k = 0; k < 8; k++) {
    const t0 = k / 8, t1 = (k + 1) / 8;
    const x0 = a[0] + (b[0] - a[0]) * t0, z0 = a[1] + (b[1] - a[1]) * t0, x1 = a[0] + (b[0] - a[0]) * t1, z1 = a[1] + (b[1] - a[1]) * t1;
    pos.push(x0, yFn(x0, z0) + lift, z0, x1, yFn(x1, z1) + lift, z1);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color })); m.userData.dynamic = true; m.frustumCulled = false;
  const n = lines.length; m.userData.reveal = u => geo.setDrawRange(0, Math.round(clamp(u, 0, 1) * n) * 16); m.userData.reveal(0);
  return m;
}
/** Peeled carrot lying along X (tip toward +X). */
export function peeledCarrot(len = 0.2) {
  const g = dyn('carrot'), m = pho(0xe07a2a, 30, 0x553322);
  const b = cyl(0.016, 0.006, len, m, 0, 0, 0, 12); b.rotation.z = -PI / 2; g.add(b);
  g.add(cyl(0.0165, 0.0165, 0.004, lam(0xc9a060), -len / 2, 0, 0, 12).rotateZ(PI / 2));
  g.position.y = 0.016;
  return compact(g);
}
/** A little pile of julienned carrot sticks (shown as they are cut). */
export function juliennePile(n = 14, seed = 5) {
  const g = dyn('jul'), m = lam(0xe0782c), r = rng(seed);
  for (let i = 0; i < n; i++) { const s = box(0.045, 0.003, 0.003, m, (r() - 0.5) * 0.04, 0.002 + r() * 0.006, (r() - 0.5) * 0.04); s.rotation.y = (r() - 0.5) * 0.6; g.add(s); }
  return compact(g);
}
export function dicePile(n = 30, seed = 6, color = 0xf1ead6) {
  const g = dyn('dice'), m = lam(color), r = rng(seed);
  for (let i = 0; i < n; i++) { const s = box(0.008, 0.006, 0.008, m, (r() - 0.5) * 0.07, 0.003 + r() * 0.006, (r() - 0.5) * 0.05); s.rotation.y = r() * 3; g.add(s); }
  return compact(g);
}
/** Seared chicken thigh (skin side up). */
export function chickenThigh(seed = 1) {
  const g = dyn('thigh'), r = rng(seed);
  const b = sph(0.05, pho(0xb87a3c, 25, 0x332211), 0, 0.016, 0, 16, 10); b.scale.set(1.1, 0.42, 0.85); b.rotation.y = r(); g.add(b);
  const c = sph(0.035, pho(0x9a5a28, 20, 0x221100), 0.012, 0.026, 0.005, 12, 8); c.scale.set(1.2, 0.3, 0.9); g.add(c);
  return compact(g);
}
/** Salmon fillet (skin down, pink flesh with fat lines). */
const salmonTex = () => canvasTexture('chef-salmon', (c, w, h) => {
  c.fillStyle = '#e8896a'; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(255,235,220,0.7)'; c.lineWidth = 3;
  for (let x = -h; x < w; x += 16) { c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + h * 0.4, h * 0.5, x + h * 0.2, h); c.stroke(); }
  speck(c, w, h, 7, 200, 0.12);
}, { size: 128 });
export function salmonFillet({ seared = true } = {}) {
  const g = dyn('salmon');
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.03, 0.07), lam(0xffffff, { map: salmonTex() })); top.position.y = 0.018; g.add(top);
  g.add(box(0.131, 0.006, 0.071, lam(0x5a5a58), 0, 0.003, 0));
  if (seared) g.add(box(0.12, 0.004, 0.06, pho(0xb86a3a, 20, 0x221100), 0, 0.035, 0));
  return compact(g);
}
export function steak() { const g = dyn('steak'); const b = sph(0.06, pho(0x6e3a22, 20, 0x221100), 0, 0.012, 0, 14, 8); b.scale.set(1.2, 0.3, 0.8); g.add(b); return compact(g); }
export function potatoes(seed = 3) {
  const g = dyn('potatoes'), m = pho(0xd9a85a, 20, 0x332211), r = rng(seed);
  for (let i = 0; i < 6; i++) { const p = sph(0.016, m, (r() - 0.5) * 0.06, 0.012, (r() - 0.5) * 0.04, 8, 6); p.scale.set(1.2, 0.8, 1); g.add(p); }
  return compact(g);
}
export function greens(seed = 4, color = 0x4f8a34) {
  const g = dyn('greens'), m = lam(color), m2 = lam(0x6aa040), r = rng(seed);
  for (let i = 0; i < 10; i++) { const p = sph(0.016, i % 2 ? m : m2, (r() - 0.5) * 0.05, 0.008 + r() * 0.01, (r() - 0.5) * 0.04, 6, 4); p.scale.set(1.4, 0.35, 0.7); p.rotation.set(r(), r() * 3, r()); g.add(p); }
  return compact(g);
}
/** Small steel sauce pot with a spoon (the sauce goes on with the spoon). */
export function saucePot(color = 0xe7c46a) {
  const g = dyn('sauce');
  g.add(cyl(0.045, 0.04, 0.06, steel(), 0, 0.03, 0, 16));
  const s = cyl(0.04, 0.04, 0.004, lam(color), 0, 0.055, 0, 16); g.add(s);
  const sp = cyl(0.004, 0.004, 0.16, steel(), 0.03, 0.09, 0, 6); sp.rotation.z = -0.5; g.add(sp);
  return compact(g);
}
/** A swoosh of sauce on the plate (appears when placed). */
export function sauceSwoosh(color = 0xe7c46a) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16).rotateX(-PI / 2), lam(color)); m.scale.set(1.6, 1, 0.6); m.userData.dynamic = true; return m;
}
/** Plate with a rim (origin at the bottom). */
export function plate(r = 0.14) {
  const g = dyn('plate'), m = pho(0xf3f1ec, 60, 0x444444);
  g.add(cyl(r * 0.62, r * 0.58, 0.01, m, 0, 0.005, 0, 24));
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.66, 0.016, 28, 1, true), m); rim.position.y = 0.013; g.add(rim);
  const well = new THREE.Mesh(new THREE.CircleGeometry(r * 0.66, 24).rotateX(-PI / 2), m); well.position.y = 0.011; g.add(well);
  return compact(g);
}
/** Sprigs of herb garnish. */
export function garnish() { const g = dyn('garnish'), m = lam(0x3f7f2c); for (let i = 0; i < 4; i++) { const l = sph(0.008, m, (i - 1.5) * 0.008, 0.004, (i % 2) * 0.006, 6, 4); l.scale.set(1.5, 0.4, 0.8); g.add(l); } return compact(g); }

// ---------------------------------------------------------------- tickets
/** Order ticket with real text (lit paper). lines[0] is the table, lines[1] the time. */
export function ticket(lines, w = 0.11, h = 0.17) {
  const tex = canvasTexture('chef-ticket-' + lines.join('|'), (c, W, H) => {
    c.fillStyle = '#fbf8ef'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#c94a3a'; c.fillRect(0, 0, W, 6);
    c.fillStyle = '#1c1c1c'; c.textAlign = 'center';
    c.font = `bold ${Math.round(W * 0.24)}px sans-serif`; c.fillText(lines[0], W / 2, H * 0.17);
    c.font = `bold ${Math.round(W * 0.22)}px sans-serif`; c.fillText(lines[1], W / 2, H * 0.33);
    c.fillStyle = '#333'; c.fillRect(W * 0.1, H * 0.43, W * 0.8, 2);
    c.font = `bold ${Math.round(W * 0.15)}px sans-serif`;
    for (let i = 2; i < lines.length; i++) c.fillText(lines[i], W / 2, H * (0.53 + (i - 2) * 0.12));
    speck(c, W, H, 8, 120, 0.06);
  }, { w: 256, h: 512, wrap: false });
  const g = dyn('ticket');
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
  m.position.y = -h / 2; g.add(m);
  return g;
}

// ---------------------------------------------------------------- thermometer readout
/** Probe thermometer with a readout that can show a few precomputed temperatures (no per-frame drawing). */
export function probeThermometer(values) {
  const g = dyn('thermo');
  const body = box(0.045, 0.085, 0.016, pho(0x2f6f9a, 40, 0x333333), 0, 0.0, 0); g.add(body);
  const probe = cyl(0.0025, 0.0018, 0.13, steel(), 0, -0.105, 0, 6); g.add(probe);
  const texs = {};
  for (const v of values) texs[v] = canvasTexture('chef-readout-' + v, (c, W, H) => {
    c.fillStyle = '#d6e4c8'; c.fillRect(0, 0, W, H); c.fillStyle = '#1b2418'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `bold ${Math.round(H * 0.62)}px sans-serif`; c.fillText(`${v}°F`, W / 2, H * 0.54);
  }, { w: 128, h: 64, wrap: false });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.018), new THREE.MeshBasicMaterial({ map: texs[values[0]], toneMapped: false }));
  screen.position.set(0, 0.018, 0.0085); g.add(screen);
  g.userData.show = v => { let best = values[0]; for (const k of values) if (k <= v) best = k; if (screen.material.map !== texs[best]) { screen.material.map = texs[best]; screen.material.needsUpdate = true; } };
  g.userData.tip = V(0, -0.17, 0);
  return g;
}
/** A big readout panel above the work, easy to read from the station (same precomputed textures idea). */
export function readoutPanel(values, w = 0.3, h = 0.15, goal = values[values.length - 1]) {
  const texs = {};
  for (const v of values) texs[v] = canvasTexture('chef-panel-' + v + '-' + goal, (c, W, H) => {
    c.fillStyle = '#20262b'; c.fillRect(0, 0, W, H);
    c.fillStyle = v >= goal ? '#8fdc8a' : '#f2efe6'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `bold ${Math.round(H * 0.6)}px sans-serif`; c.fillText(`${v}°F`, W / 2, H * 0.55);
  }, { w: 256, h: 128, wrap: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texs[values[0]], toneMapped: false }));
  m.userData.dynamic = true;
  m.userData.show = v => { let best = values[0]; for (const k of values) if (k <= v) best = k; if (m.material.map !== texs[best]) { m.material.map = texs[best]; m.material.needsUpdate = true; } };
  return m;
}

// ---------------------------------------------------------------- people
/**
 * Registry of the life's people. People move between scenes (reparented while the screen is faded);
 * each scene's update() ticks only the people currently in it, so nobody is updated twice.
 */
export function makeRegistry(ctx) {
  const R = { people: {}, list: [], tweens: [] };
  R.add = (key, opts) => {
    const p = ctx.people.createPerson(opts);
    const e = { key, p, scene: null, base: 'idle', standing: true };
    e.actor = {
      lookAt(v) { p.lookAt(v); },
      talk(on) { p.talk(on); },
      play(name) {
        if (name === 'talk') { if (e.standing && e.base === 'idle') p.play('talk'); }
        else if (name === 'idle') R.restore(e);
        else p.play(name);
      }
    };
    R.people[key] = e; R.list.push(e);
    return e;
  };
  R.restore = e => { const b = e.base; if (b && typeof b === 'object') { if (b.pose) e.p.pose(b.pose); if (b.clip) e.p.play(b.clip, b.opts); } else e.p.play(b || 'idle'); };
  /** Put a person into a scene group at (x, z) facing yaw (a person faces +Z at yaw 0), with a base activity. */
  R.put = (key, sceneName, group, x, z, yaw = 0, base = 'idle', y = 0) => {
    const e = R.people[key]; if (!e) return null;
    group.add(e.p.group); e.scene = sceneName;
    e.p.group.position.set(x, y, z); e.p.group.rotation.set(0, yaw, 0); e.p.group.visible = true;
    e.base = base;
    e.standing = !(base && typeof base === 'object') || !base.pose || base.pose === 'stand';
    if (typeof base === 'string' && ['sit-idle', 'type', 'read', 'steer', 'sleep', 'crouch-work', 'cook-stir', 'work-counter'].includes(base)) e.standing = false;
    e.p.lookAt(null);
    R.restore(e);
    return e;
  };
  R.hide = key => { const e = R.people[key]; if (e && e.p.group.parent) e.p.group.parent.remove(e.p.group); if (e) e.scene = null; };
  R.cast = () => { const c = {}; for (const e of R.list) c[e.key] = e.actor; return c; };
  R.tween = (dur, fn, done) => { R.tweens.push({ t: 0, dur: Math.max(0.001, dur), fn, done }); };
  R.tick = (sceneName, dt, t) => {
    for (let i = 0; i < R.list.length; i++) { const e = R.list[i]; if (e.scene === sceneName) e.p.update(dt, t); }
    for (let i = 0; i < R.tweens.length; i++) {
      const w = R.tweens[i]; w.t += dt; const k = Math.min(1, w.t / w.dur);
      try { w.fn(k); } catch (err) { w.t = w.dur; }
      if (k >= 1) { R.tweens.splice(i--, 1); if (w.done) try { w.done(); } catch (err) { /* ignore */ } }
    }
  };
  R.finishTweens = () => { while (R.tweens.length) { const w = R.tweens.shift(); try { w.fn(1); if (w.done) w.done(); } catch (err) { /* ignore */ } } };
  return R;
}

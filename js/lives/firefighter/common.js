// Shared pieces for the firefighter life: people registry, small tween runner, turnout gear and tool props,
// and the aim + power shot mini game used for pool and putting.
import * as THREE from '../../three.js';
import { canvasTexture, blobShadow, rng, mergeByMaterial } from '../../kit/util.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PI = Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();

// ---------------------------------------------------------------- materials ----
const MC = new Map();
const memo = (k, f) => { let m = MC.get(k); if (!m) { m = f(); MC.set(k, m); } return m; };
export const lam = (hex, o = {}) => memo('l' + hex + (o.map ? o.map.uuid : '') + (o.side || ''), () => new THREE.MeshLambertMaterial({ color: hex, ...o }));
export const pho = (hex, sh = 40, spec = 0x333333, o = {}) => memo('p' + hex + '|' + sh + '|' + spec + (o.map ? o.map.uuid : ''), () => new THREE.MeshPhongMaterial({ color: hex, shininess: sh, specular: spec, ...o }));
export const basic = (hex, o = {}) => memo('b' + hex + JSON.stringify(o), () => new THREE.MeshBasicMaterial({ color: hex, toneMapped: false, ...o }));

const speckle = (c, w, h, seed, n, a = 0.08) => { const r = rng(seed); for (let i = 0; i < n; i++) { const v = r() < 0.5; c.fillStyle = v ? `rgba(255,250,235,${a * r()})` : `rgba(30,22,12,${a * r()})`; c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } };
/** Tan turnout fabric with a fine weave. */
export const turnoutTex = () => canvasTexture('ff-turnout', (c, w, h) => {
  c.fillStyle = '#a98f5f'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) { c.fillStyle = `rgba(0,0,0,${y % 4 ? 0.05 : 0.02})`; c.fillRect(0, y, w, 1); }
  for (let x = 0; x < w; x += 2) { c.fillStyle = `rgba(255,240,210,${x % 4 ? 0.04 : 0.015})`; c.fillRect(x, 0, 1, h); }
  speckle(c, w, h, 4, 2500, 0.12);
}, { size: 256, repeat: [3, 3] });
/** Reflective trim: lime band with silver center. */
export const trimTex = () => canvasTexture('ff-trim', (c, w, h) => {
  c.fillStyle = '#c9cf3a'; c.fillRect(0, 0, w, h); c.fillStyle = '#c8cacb'; c.fillRect(0, h * 0.34, w, h * 0.32);
  speckle(c, w, h, 6, 600, 0.1);
}, { w: 128, h: 32, repeat: [4, 1] });
export const turnoutMat = () => memo('turnout', () => new THREE.MeshLambertMaterial({ map: turnoutTex() }));
export const trimMat = () => memo('trim', () => new THREE.MeshPhongMaterial({ map: trimTex(), shininess: 60, specular: 0x666666 }));

// ---------------------------------------------------------------- geometry helpers ----
export const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
export const cyl = (r1, r2, h, m, x = 0, y = 0, z = 0, seg = 16) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m); o.position.set(x, y, z); return o; };
export const sph = (r, m, x = 0, y = 0, z = 0, ws = 14, hs = 10) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m); o.position.set(x, y, z); return o; };
export const grp = (name, ...kids) => { const g = new THREE.Group(); g.name = name; for (const k of kids) g.add(k); return g; };
/** Merge a prop's parts into one mesh per material; the result is a movable (dynamic) group. */
export function compact(g) { const was = g.userData.dynamic; g.userData.dynamic = false; const m = mergeByMaterial(g); g.userData.dynamic = was; m.name = g.name; m.userData.dynamic = true; return m; }
/** A movable prop group (kept out of merges). */
export const dyn = (name, ...kids) => { const g = grp(name, ...kids); g.userData.dynamic = true; return g; };
export const rounded = (w, h, d, r, m, x = 0, y = 0, z = 0) => { const s = new THREE.Shape(); const hw = w / 2 - r, hh = h / 2 - r; s.absarc(hw, hh, r, 0, Math.PI / 2); s.absarc(-hw, hh, r, Math.PI / 2, Math.PI); s.absarc(-hw, -hh, r, Math.PI, Math.PI * 1.5); s.absarc(hw, -hh, r, Math.PI * 1.5, Math.PI * 2); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 4 }); g.translate(0, 0, -d / 2); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };

// ---------------------------------------------------------------- props ----
/** Gauge face texture (round dial, green zone, needle at `val`). */
const gaugeTex = (key, val, label) => canvasTexture('ff-gauge-' + key, (c, w, h) => {
  c.fillStyle = '#1a1b1d'; c.beginPath(); c.arc(w / 2, h / 2, w / 2, 0, 7); c.fill();
  c.fillStyle = '#f2f0e8'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.44, 0, 7); c.fill();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  c.lineWidth = w * 0.07; c.strokeStyle = '#c44a2a'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.34, a0, a0 + (a1 - a0) * 0.25); c.stroke();
  c.strokeStyle = '#3e9a52'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.34, a0 + (a1 - a0) * 0.8, a1); c.stroke();
  c.fillStyle = '#222'; c.font = `bold ${w * 0.12}px sans-serif`; c.textAlign = 'center'; c.fillText(label, w / 2, h * 0.78);
  const na = a0 + (a1 - a0) * val; c.strokeStyle = '#111'; c.lineWidth = w * 0.04; c.lineCap = 'round';
  c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(w / 2 + Math.cos(na) * w * 0.36, h / 2 + Math.sin(na) * w * 0.36); c.stroke();
  c.fillStyle = '#111'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.05, 0, 7); c.fill();
}, { size: 128, wrap: false });

/** SCBA: backplate, harness straps and a composite air cylinder with a gauge. Origin at the bottom center, back faces -Z. */
export function scba({ gaugeVal = 0.92, cylinder = true } = {}) {
  const g = dyn('scba');
  const black = pho(0x1d1e20, 20, 0x222222), strap = lam(0x2a2a2a);
  g.add(rounded(0.3, 0.62, 0.035, 0.05, black, 0, 0.36, -0.02));
  for (const s of [-1, 1]) { const st = box(0.05, 0.6, 0.02, strap, s * 0.09, 0.4, 0.03); st.rotation.x = -0.12; g.add(st); }
  g.add(box(0.34, 0.05, 0.05, strap, 0, 0.12, 0.02));
  if (cylinder) { const c = scbaCylinder({ gaugeVal }); c.userData.dynamic = false; g.add(c.translateZ(-0.12)); }
  return compact(g);
}
export function scbaCylinder({ gaugeVal = 0.92 } = {}) {
  const g = dyn('cylinder');
  const shell = pho(0xc9b45a, 50, 0x555544), band = pho(0x8a8d90, 60, 0x777777);
  g.add(cyl(0.085, 0.085, 0.5, shell, 0, 0.33, 0, 20), sph(0.085, shell, 0, 0.58, 0, 20, 8), sph(0.085, shell, 0, 0.08, 0, 20, 8));
  g.add(cyl(0.087, 0.087, 0.04, band, 0, 0.5, 0, 20), cyl(0.087, 0.087, 0.04, band, 0, 0.18, 0, 20));
  g.add(cyl(0.025, 0.03, 0.06, pho(0xb8bcc0, 80, 0x999999), 0, 0.68, 0), box(0.05, 0.04, 0.05, pho(0x9a9ea2, 70, 0x888888), 0, 0.72, 0));
  const gauge = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20), new THREE.MeshBasicMaterial({ map: gaugeTex('cyl' + gaugeVal, gaugeVal, 'PSI'), toneMapped: false }));
  gauge.position.set(0.0, 0.72, -0.026); gauge.rotation.y = PI; g.add(gauge);
  g.add(cyl(0.008, 0.008, 0.12, lam(0x2a2a2a), 0.05, 0.66, 0).rotateZ(0.8));
  return compact(g);
}
/** Turnout coat hanging on a hook: origin at the hook. */
export function coat() {
  const g = dyn('coat'), T = turnoutMat(), R = trimMat();
  const body = rounded(0.6, 0.85, 0.2, 0.06, T, 0, -0.5, 0); g.add(body);
  for (const s of [-1, 1]) { const arm = cyl(0.07, 0.075, 0.72, T, s * 0.31, -0.5, 0.02, 10); arm.rotation.z = s * 0.06; g.add(arm); g.add(cyl(0.077, 0.077, 0.06, R, s * 0.33, -0.76, 0.02, 10)); }
  g.add(box(0.61, 0.06, 0.205, R, 0, -0.85, 0), box(0.61, 0.06, 0.205, R, 0, -0.62, 0));
  g.add(rounded(0.3, 0.12, 0.2, 0.05, T, 0, -0.06, -0.02));            // collar
  g.add(box(0.03, 0.78, 0.01, lam(0x3a3020), 0, -0.5, 0.104));          // closure flap
  for (const y of [-0.3, -0.5, -0.7]) g.add(box(0.06, 0.025, 0.012, lam(0x1c1c1c), 0.06, y, 0.106));
  return compact(g);
}
/** Turnout pants pushed down over the boots (ready to step into). Origin at floor center. */
export function bunkerPants() {
  const g = dyn('pants'), T = turnoutMat(), R = trimMat(), boot = pho(0x161616, 25, 0x333333);
  for (const s of [-1, 1]) {
    g.add(cyl(0.08, 0.075, 0.34, boot, s * 0.11, 0.17, 0.02, 12), box(0.13, 0.08, 0.27, boot, s * 0.11, 0.04, 0.06));
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.05, 8, 14), T).rotateX(Math.PI / 2).translateX(s * 0.11).translateZ(-0.36).translateY(0.02));
    g.add(cyl(0.105, 0.105, 0.05, R, s * 0.11, 0.3, 0.02, 12));
  }
  // folded waist and red suspenders laid over the boots
  g.add(rounded(0.42, 0.12, 0.16, 0.05, T, 0, 0.4, 0.02));
  for (const s of [-1, 1]) { const sp = box(0.035, 0.012, 0.36, lam(0x8e2a24), s * 0.1, 0.47, 0.16); sp.rotation.x = 0.35; g.add(sp); }
  g.add(blobShadow(0.3, 0.22, 0.35));
  return compact(g);
}
/** Knit protective hood. Origin at its bottom. */
export function hood() {
  const g = dyn('hood'), m = lam(0x2b2d31);
  g.add(sph(0.11, m, 0, 0.22, 0, 16, 10), cyl(0.09, 0.14, 0.16, m, 0, 0.08, 0, 14));
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.065, 16), lam(0x141518)); face.position.set(0, 0.2, 0.1); g.add(face);
  return compact(g);
}
/** Traditional-style helmet. Origin at the brim center. */
export function helmet({ color = 0x1f1f22, shield = true } = {}) {
  const g = dyn('helmet'), shell = pho(color, 70, 0x555555);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), shell); dome.scale.set(1, 0.95, 1.1); dome.position.y = 0.03; g.add(dome);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.012, 24), shell); brim.scale.set(1, 1, 1.25); brim.position.set(0, 0.03, -0.04); g.add(brim);
  g.add(box(0.016, 0.06, 0.24, shell, 0, 0.15, 0));     // comb
  if (shield) { const s = box(0.09, 0.11, 0.01, pho(0xb08a3a, 60, 0x776633), 0, 0.12, 0.14); s.rotation.x = -0.25; g.add(s); }
  return compact(g);
}
export function gloves() {
  const g = dyn('gloves'), m = lam(0x6f5a3a), cuff = lam(0x2a2a2a);
  for (const s of [-1, 1]) { const p = rounded(0.1, 0.2, 0.035, 0.035, m, s * 0.06, 0.0175, 0); p.rotation.x = -Math.PI / 2; p.rotation.z = s * 0.15; g.add(p); g.add(box(0.1, 0.03, 0.05, cuff, s * 0.07, 0.018, 0.11)); }
  return compact(g);
}
/** Halligan bar (lies along X). */
export function halligan() {
  const g = dyn('halligan'), m = pho(0x8a8f94, 60, 0x777777);
  g.add(cyl(0.016, 0.016, 0.76, m, 0, 0, 0, 10).rotateZ(Math.PI / 2));
  g.add(box(0.04, 0.12, 0.02, m, 0.38, 0.03, 0), box(0.12, 0.02, 0.04, m, -0.4, 0, 0), cyl(0.01, 0.002, 0.1, m, 0.38, 0.1, 0, 6));
  return compact(g);
}
/** Flat-head axe (lies along X). */
export function axe() {
  const g = dyn('axe');
  g.add(cyl(0.017, 0.017, 0.9, lam(0xb58a4a), 0, 0, 0, 10).rotateZ(Math.PI / 2));
  g.add(box(0.06, 0.2, 0.025, pho(0x2b2b2d, 40, 0x444444), 0.42, 0.0, 0), box(0.03, 0.06, 0.03, pho(0x8f9499, 70, 0x888888), 0.42, -0.12, 0));
  return compact(g);
}
/** Combination nozzle with a short tail of hose (lies along -Z, held by the bale). */
export function nozzle() {
  const g = dyn('nozzle'), chrome = pho(0xc3c7cb, 90, 0xaaaaaa), black = pho(0x1e1e20, 30, 0x333333), red = lam(0x9c2a24);
  g.add(cyl(0.035, 0.03, 0.16, chrome, 0, 0, -0.08, 16).rotateX(Math.PI / 2));
  g.add(cyl(0.045, 0.04, 0.07, black, 0, 0, -0.19, 16).rotateX(Math.PI / 2));
  g.add(cyl(0.032, 0.032, 0.06, red, 0, 0, 0.03, 12).rotateX(Math.PI / 2));
  g.add(box(0.03, 0.09, 0.03, black, 0, -0.06, 0.0));                        // pistol grip
  const bale = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 6, 14, Math.PI), black); bale.position.set(0, 0.02, -0.1); bale.rotation.y = Math.PI / 2; g.add(bale);
  g.add(cyl(0.034, 0.034, 0.3, lam(0xd8d0b4), 0, 0, 0.21, 10).rotateX(Math.PI / 2));
  return compact(g);
}
/** A rolled section of hose (donut), lying flat. */
export function hoseRoll({ color = 0xd9d2b8 } = {}) {
  const g = dyn('hoseRoll'), m = lam(color);
  g.add(cyl(0.24, 0.24, 0.07, m, 0, 0.035, 0, 24), cyl(0.06, 0.06, 0.072, lam(0x6b6656), 0, 0.035, 0, 12));
  for (let i = 1; i < 5; i++) g.add(new THREE.Mesh(new THREE.TorusGeometry(0.05 + i * 0.045, 0.004, 4, 28), lam(0xb8b098)).rotateX(Math.PI / 2).translateZ(-0.071));
  g.add(cyl(0.045, 0.045, 0.05, pho(0xc0a24a, 70, 0x776633), 0.24, 0.035, 0, 12).rotateZ(Math.PI / 2));
  return compact(g);
}
/** Hose line lying on the ground: a flattened tube through points. reveal(u) shows the first fraction of it. */
export function hoseLine(points, { r = 0.034, color = 0xd4ccb0 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => (p.isVector3 ? p : V(...p))));
  const seg = Math.max(40, Math.round(curve.getLength() * 6));
  const geo = new THREE.TubeGeometry(curve, seg, r, 6, false);
  geo.scale(1, 0.6, 1);
  const mesh = new THREE.Mesh(geo, lam(color)); mesh.userData.dynamic = true; mesh.frustumCulled = false;
  const total = geo.index.count, per = total / seg;
  mesh.userData.reveal = u => { geo.setDrawRange(0, Math.max(0, Math.round(clamp(u, 0, 1) * seg) * per)); };
  return mesh;
}
/** Simple rolling cart or rack shelf. */
export function cart({ w = 0.8, d = 0.5, h = 0.86 } = {}) {
  const g = grp('cart'), steel = pho(0xa9adb1, 50, 0x666666);
  for (const y of [0.18, h - 0.02]) g.add(box(w, 0.025, d, steel, 0, y, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { g.add(cyl(0.012, 0.012, h - 0.06, steel, sx * (w / 2 - 0.02), h / 2 - 0.02, sz * (d / 2 - 0.02), 6)); g.add(cyl(0.035, 0.035, 0.03, lam(0x222222), sx * (w / 2 - 0.05), 0.035, sz * (d / 2 - 0.05), 10).rotateX(Math.PI / 2)); }
  g.add(blobShadow(w * 0.6, d * 0.6, 0.3));
  return g;
}

// ---------------------------------------------------------------- people ----
/**
 * Registry of the life's people. People can move between scenes (reparented while the screen is faded);
 * each scene's update() ticks only the people currently in it, so no person is ever updated twice.
 */
export function makeRegistry(ctx) {
  const R = { people: {}, list: [], tweens: [], fx: {} };
  /** Build one person. base: 'idle' | clip name | { pose }. */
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
  /** Put a person into a scene group at (x, z) facing yaw (person faces +Z at yaw 0), with a base activity. */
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
  /** Tween: fn(k) for k 0..1 over dur seconds, then done(). Created on events, never per frame. */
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

// ---------------------------------------------------------------- aim + power shot ----
/**
 * Two presses per shot: first stop the sweeping aim line on target, then stop the power marker in the zone.
 * o: { title, intro, traits, shots: n, setup(i) -> { origin: Vector3 (ball, scene space), dir: Vector3 (unit, flat, toward the target),
 *      len (m, aim line length), power: 0..1 (ideal) }, aimLine: Object3D (unit line along +Z, scaled in z),
 *      shoot(i, aimErr (-1..1), powErr (-1..1), quality) (animates; quality 1 | 0.6 | 0), amp (rad), labels }
 */
export function shotTask(ctx, o) {
  const accent = () => 0xd97a3a;
  return ctx.tasks.custom({
    title: o.title, intro: o.intro, traits: o.traits,
    start(api, done) {
      this.api = api; this.done = done; this.i = 0; this.sum = 0; this.phase = 'aim'; this.t = 0; this.wait = 0; this.last = -9;
      const steady = api.steady;
      this.amp = (o.amp || 0.22) * (1.25 - 0.25 * steady);
      this.period = (o.period || 2.0) * (0.85 + 0.15 * steady);
      this.aimTol = (o.aimTol || 0.22) * (0.8 + 0.2 * steady);       // fraction of amp that still goes in
      this.powTol = (o.powTol || 0.12) * (0.8 + 0.2 * steady);
      // gauge in the dock (same look as the engine's timing gauge)
      const g = new THREE.Group(), W = this.W = 0.7;
      const mk = (w, h, color, op, order) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthTest: false, depthWrite: false, toneMapped: false })); m.renderOrder = order; g.add(m); return m; };
      mk(W + 0.04, 0.1, 0xf7f4ee, 0.96, 14); mk(W, 0.05, 0x2a323c, 0.85, 15);
      this.zone = mk(W * 0.2, 0.05, accent(), 1, 16);
      this.marker = mk(0.022, 0.085, 0xffffff, 1, 17);
      this.dock = api.ui.dockGroup(0.1); api.ui.anchor.add(this.dock); this.dock.add(g);
      this.press = () => {
        if (this.phase === 'roll' || this.phase === 'end' || api.app.paused) return;
        const now = api.app.time; if (now - this.last < 0.2) return; this.last = now;
        if (this.phase === 'aim') {
          this.aimErr = this.aimVal; api.audio.ui('tick');
          this.phase = 'power'; this.t = 0; this.setZone(); this.showPrompt();
        } else if (this.phase === 'power') {
          const powErr = (this.powVal - this.s.power) / Math.max(0.05, this.powTol * 2.2);
          const aimOk = Math.abs(this.aimErr) <= this.aimTol, aimClose = Math.abs(this.aimErr) <= this.aimTol * 1.8;
          const powOk = Math.abs(powErr) <= 0.5, powClose = Math.abs(powErr) <= 1.0;
          const q = aimOk && powOk ? 1 : (aimOk && powClose) || (aimClose && powOk) ? 0.6 : 0;
          this.sum += q === 1 ? 1 : q === 0.6 ? 0.65 : 0.25;
          this.phase = 'roll'; api.ui.prompt(q === 1 ? 'Nice stroke.' : q ? 'Close...' : 'Off a bit.');
          api.audio.ui(q ? 'select' : 'back');
          try { o.shoot.call(this, this.i, this.aimErr / Math.max(0.001, this.aimTol), powErr, q, () => this.next()); } catch (e) { api.app.reportError(e, 'shot'); this.next(); }
        }
      };
      this.next = () => {
        this.i++; api.ui.progress(this.i / o.shots);
        if (this.i >= o.shots) { this.phase = 'end'; done({ score: clamp(this.sum / o.shots, 0.2, 1), notes: [`${Math.round(this.sum / o.shots * o.shots)} of ${o.shots} clean`] }); return; }
        this.setup();
      };
      this.setZone = () => {
        const W = this.W;
        if (this.phase === 'aim') { const zw = W * this.aimTol; this.zone.scale.x = zw / (W * 0.2); this.zone.position.x = 0; }
        else { const zw = W * this.powTol * 2.2; this.zone.scale.x = zw / (W * 0.2); this.zone.position.x = -W / 2 + W * this.s.power; }
      };
      this.showPrompt = () => {
        const lab = o.labels || {};
        const text = this.phase === 'aim' ? (lab.aim || 'Aim: press when the line points at the target.') : (lab.power || 'Power: press when the marker is in the bright zone.');
        api.ui.prompt(`${text}  (${this.i + 1} of ${o.shots})`, { action: this.phase === 'aim' ? 'Aim' : 'Stroke', instant: true, onEnter: this.press, onAction: this.press });
      };
      this.setup = () => {
        this.s = o.setup.call(this, this.i); this.phase = 'aim'; this.t = 0; this.aimVal = 0; this.powVal = 0;
        if (o.aimLine) { o.aimLine.visible = true; o.aimLine.position.copy(this.s.origin); o.aimLine.scale.set(1, 1, this.s.len || 1); }
        this.setZone(); this.showPrompt();
      };
      this.onP = () => this.press(); this.onS = e => { if (!e || !e.target) this.press(); };
      api.input.on('primary', this.onP); api.input.on('select', this.onS);
      api.ui.progress(0);
      this.setup();
    },
    update(dt) {
      if (!this.api || this.phase === 'end') return;
      this.t += dt;
      const ph = 0.5 - 0.5 * Math.cos(2 * Math.PI * this.t / this.period);      // 0..1 smooth
      if (this.phase === 'aim') {
        this.aimVal = (ph * 2 - 1);                                               // -1..1
        this.marker.position.x = this.aimVal * this.W / 2;
        if (o.aimLine && this.s) {
          const a = Math.atan2(this.s.dir.x, this.s.dir.z) + this.aimVal * this.amp;
          o.aimLine.rotation.set(0, a, 0);
        }
      } else if (this.phase === 'power') {
        this.powVal = ph; this.marker.position.x = -this.W / 2 + this.W * ph;
        if (o.onPower) o.onPower.call(this, ph);
      }
    },
    dispose() {
      if (!this.api) return;
      this.api.input.off('primary', this.onP); this.api.input.off('select', this.onS);
      if (this.dock && this.dock.parent) this.dock.parent.remove(this.dock);
      if (o.aimLine) o.aimLine.visible = false;
      if (o.cleanup) o.cleanup();
    },
    autoplay(skill, done) {
      for (let i = this.i || 0; i < o.shots; i++) { try { o.shoot.call(this, i, 0, 0, skill >= 0.8 ? 1 : 0.6, null, true); } catch (e) { /* visual only */ } }
      this.phase = 'end'; done({ score: skill });
    }
  });
}
/** A thin aim line along +Z (unit length), drawn on top of the felt or grass. */
export function aimLine(color = 0xf4efe2) {
  const g = new THREE.Group(); g.userData.dynamic = true; g.visible = false;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 1).rotateX(-Math.PI / 2).translate(0, 0.002, 0.5), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }));
  g.add(m);
  for (let i = 1; i <= 4; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.012, 10).rotateX(-Math.PI / 2), m.material); d.position.set(0, 0.003, i / 4); g.add(d); }
  return g;
}

/** Orient an object at `pos` so its -Z axis points along `dir` (no allocation). */
const _m4 = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0), _zero = new THREE.Vector3();
export function aimAlong(obj, dir) { _v2.copy(dir).negate(); _m4.lookAt(_zero, _v2, _up); obj.quaternion.setFromRotationMatrix(_m4); }
export { clamp, _v };

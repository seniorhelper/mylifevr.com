// Shared pieces for the rancher life: cached materials, small geometry helpers, a registry that places people
// and animals in scenes per beat, and a tiny tween runner (tweens are created on events, never per frame).
import * as THREE from '../../three.js';
import { canvasTexture, mergeByMaterial, rng, blobShadow } from '../../kit/util.js';

export const PI = Math.PI;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Yaw (engine convention: 0 looks toward -Z) from (x, z) toward (tx, tz). */
export const look = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
/** Station helper: stand at (x, z) on floor y, looking toward (tx, tz). */
export const st = (x, z, tx, tz, pitch = -0.18, y = 0) => ({ pos: [x, y, z], yaw: look(x, z, tx, tz), pitch });
/** Yaw for an object whose front is +Z (people, animals, kit furniture) so it faces (tx, tz) from (x, z). */
export const faceYaw = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

// ---------------------------------------------------------------- materials ----
const MC = new Map();
const memo = (k, f) => { let m = MC.get(k); if (!m) { m = f(); MC.set(k, m); } return m; };
export const lam = (hex, o = {}) => memo('l' + hex + (o.map ? o.map.uuid : '') + (o.side || '') + (o.vertexColors ? 'v' : ''), () => new THREE.MeshLambertMaterial({ color: hex, ...o }));
export const pho = (hex, sh = 40, spec = 0x333333, o = {}) => memo('p' + hex + '|' + sh + '|' + spec + (o.map ? o.map.uuid : ''), () => new THREE.MeshPhongMaterial({ color: hex, shininess: sh, specular: spec, ...o }));
export const basic = (hex, o = {}) => memo('b' + hex + JSON.stringify(o), () => new THREE.MeshBasicMaterial({ color: hex, toneMapped: false, ...o }));

const speckle = (c, w, h, seed, n, a = 0.08) => { const r = rng(seed); for (let i = 0; i < n; i++) { const v = r() < 0.5; c.fillStyle = v ? `rgba(255,250,235,${a * r()})` : `rgba(30,22,12,${a * r()})`; c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } };
/** Weathered rough-sawn board texture (one board, grain along U). */
export const boardTex = () => canvasTexture('rr-board', (c, w, h) => {
  c.fillStyle = '#8a7258'; c.fillRect(0, 0, w, h);
  const r = rng(11);
  for (let y = 0; y < h; y += 2) { const a = 0.04 + 0.06 * r(); c.fillStyle = r() < 0.5 ? `rgba(40,28,16,${a})` : `rgba(230,210,180,${a * 0.6})`; c.fillRect(0, y, w, 1 + (r() * 2 | 0)); }
  for (let i = 0; i < 6; i++) { const x = r() * w, y = r() * h; c.fillStyle = 'rgba(40,26,14,0.35)'; c.beginPath(); c.ellipse(x, y, 6 + r() * 6, 3 + r() * 2, 0, 0, 7); c.fill(); }
  speckle(c, w, h, 12, 1500, 0.1);
}, { w: 256, h: 64, repeat: [1, 1] });
export const boardMat = (tint = 0xffffff) => memo('board' + tint, () => new THREE.MeshLambertMaterial({ color: tint, map: boardTex() }));
/** Straw bedding texture for barn floors and calving pens. */
export const strawTex = () => canvasTexture('rr-straw', (c, w, h) => {
  c.fillStyle = '#b89a5c'; c.fillRect(0, 0, w, h);
  const r = rng(21);
  for (let i = 0; i < 2600; i++) { const x = r() * w, y = r() * h, a = r() * PI, L = 6 + r() * 16; c.strokeStyle = r() < 0.5 ? `rgba(240,215,140,${0.35 + r() * 0.4})` : `rgba(110,82,40,${0.25 + r() * 0.3})`; c.lineWidth = 1 + r(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); c.stroke(); }
}, { size: 256, repeat: [3, 3] });
export const strawMat = () => memo('straw', () => new THREE.MeshLambertMaterial({ map: strawTex() }));
/** Lap siding (horizontal boards, cream paint) for the house exterior. */
export const sidingTex = () => canvasTexture('rr-siding', (c, w, h) => {
  c.fillStyle = '#e6ddc8'; c.fillRect(0, 0, w, h);
  const n = 8;
  for (let i = 0; i < n; i++) { const y = i * h / n; const g = c.createLinearGradient(0, y, 0, y + h / n); g.addColorStop(0, 'rgba(60,50,35,0.28)'); g.addColorStop(0.12, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.04)'); c.fillStyle = g; c.fillRect(0, y, w, h / n); }
  speckle(c, w, h, 31, 900, 0.06);
}, { size: 256, repeat: [2, 2] });
export const sidingMat = () => memo('siding', () => new THREE.MeshLambertMaterial({ map: sidingTex() }));

/** Soft contact shadow decal that shares one material per opacity (kit blobShadow makes a new material each call). */
export function shadow(rx, rz = rx, opacity = 0.35) {
  const m = blobShadow(rx, rz, opacity);
  const shared = memo('shadow' + opacity, () => m.material);
  if (m.material !== shared) { m.material.dispose(); m.material = shared; }
  return m;
}

// ---------------------------------------------------------------- geometry ----
export const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
export const cyl = (r1, r2, h, m, x = 0, y = 0, z = 0, seg = 16) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m); o.position.set(x, y, z); return o; };
export const sph = (r, m, x = 0, y = 0, z = 0, ws = 14, hs = 10) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m); o.position.set(x, y, z); return o; };
export const grp = (name, ...kids) => { const g = new THREE.Group(); g.name = name; for (const k of kids) g.add(k); return g; };
/** A movable prop group (kept out of merges). */
export const dyn = (name, ...kids) => { const g = grp(name, ...kids); g.userData.dynamic = true; return g; };
/** Merge a prop's parts into one mesh per material; the result is a movable (dynamic) group. */
export function compact(g) { const was = g.userData.dynamic; g.userData.dynamic = false; const m = mergeByMaterial(g); g.userData.dynamic = was; m.name = g.name; m.userData.dynamic = true; return m; }
/** Mark a kit object as movable so scene merges leave it alone. */
export const movable = o => { o.userData.dynamic = true; return o; };
/** A thin tube through points (wire, rope, hose). */
export function wire(points, r, m, seg = 24, radial = 5) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => (p.isVector3 ? p : V(...p))));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, radial, false), m);
}

// ---------------------------------------------------------------- registry ----
/**
 * People and animals of the life. Each lives in at most one scene at a time and is updated only by that scene.
 * put() places a person in a scene with a base activity; ride() seats a person on a horse.
 */
export function makeRegistry(ctx) {
  const R = { people: {}, list: [], animals: {}, alist: [], tweens: [] };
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
  R.restore = e => {
    const b = e.base;
    if (b && typeof b === 'object') { if (b.pose) e.p.pose(b.pose); if (b.clip) e.p.play(b.clip, b.opts); }
    else e.p.play(b || 'idle');
  };
  const SEATED = ['sit-idle', 'type', 'read', 'steer', 'sleep', 'crouch-work', 'cook-stir', 'work-counter'];
  /** Put a person into a scene group at (x, z) facing yaw (person faces +Z at yaw 0), with a base activity. */
  R.put = (key, sceneName, parent, x, z, yaw = 0, base = 'idle', y = 0) => {
    const e = R.people[key]; if (!e || !parent) return null;
    parent.add(e.p.group); e.scene = sceneName;
    e.p.group.position.set(x, y, z); e.p.group.rotation.set(0, yaw, 0); e.p.group.visible = true;
    e.base = base;
    e.standing = !(base && typeof base === 'object') || !base.pose || base.pose === 'stand';
    if (base && typeof base === 'object' && base.clip) e.standing = false;
    if (typeof base === 'string' && SEATED.includes(base)) e.standing = false;
    e.p.lookAt(null);
    R.restore(e);
    return e;
  };
  R.hide = key => { const e = R.people[key]; if (e && e.p.group.parent) e.p.group.parent.remove(e.p.group); if (e) e.scene = null; };
  R.cast = () => { const c = {}; for (const e of R.list) c[e.key] = e.actor; return c; };

  /** Animals: { key, a (kit animal), scene }. */
  R.addAnimal = (key, a) => { const e = { key, a, scene: null }; R.animals[key] = e; R.alist.push(e); return e; };
  R.putAnimal = (key, sceneName, parent, x, z, yaw = 0, { pose = 'stand', clip = 'idle', y = 0 } = {}) => {
    const e = R.animals[key]; if (!e || !parent) return null;
    parent.add(e.a.group); e.scene = sceneName;
    e.a.group.position.set(x, y, z); e.a.group.rotation.set(0, yaw, 0); e.a.group.visible = true;
    e.a.lookAt(null);
    e.a.pose(pose, { snap: true }); e.a.play(clip, { fade: 0.01 });
    return e;
  };
  R.hideAnimal = key => { const e = R.animals[key]; if (e && e.a.group.parent) e.a.group.parent.remove(e.a.group); if (e) e.scene = null; };

  /** Tween: fn(k) for k 0..1 over dur seconds, then done(). */
  R.tween = (dur, fn, done) => { R.tweens.push({ t: 0, dur: Math.max(0.001, dur), fn, done }); };
  R.tick = (sceneName, dt, t) => {
    for (let i = 0; i < R.list.length; i++) { const e = R.list[i]; if (e.scene === sceneName) e.p.update(dt, t); }
    for (let i = 0; i < R.alist.length; i++) { const e = R.alist[i]; if (e.scene === sceneName) e.a.update(dt, t); }
    for (let i = 0; i < R.tweens.length; i++) {
      const w = R.tweens[i]; w.t += dt; const k = Math.min(1, w.t / w.dur);
      try { w.fn(k); } catch (err) { w.t = w.dur; }
      if (k >= 1) { R.tweens.splice(i--, 1); if (w.done) try { w.done(); } catch (err) { /* ignore */ } }
    }
  };
  R.finishTweens = () => { while (R.tweens.length) { const w = R.tweens.shift(); try { w.fn(1); if (w.done) w.done(); } catch (err) { /* ignore */ } } };
  return R;
}

// Shared pieces for the vet life: cached materials, small geometry helpers, a people + animal registry,
// a tiny event-driven tween runner, and a few clinic props the kits do not have (vials, sharps bin, scaler).
import * as THREE from '../../three.js';
import { canvasTexture, mergeByMaterial, blobShadow, rng } from '../../kit/util.js';

export const PI = Math.PI;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- materials (cached so merges collapse them)
const MC = new Map();
const memo = (k, f) => { let m = MC.get(k); if (!m) { m = f(); MC.set(k, m); } return m; };
export const lam = (hex, o = {}) => memo('l' + hex + (o.map ? o.map.uuid : '') + (o.side || '') + (o.transparent ? 't' + o.opacity : ''), () => new THREE.MeshLambertMaterial({ color: hex, ...o }));
export const pho = (hex, sh = 40, spec = 0x333333, o = {}) => memo('p' + hex + '|' + sh + '|' + spec + (o.map ? o.map.uuid : '') + (o.transparent ? 't' + o.opacity : ''), () => new THREE.MeshPhongMaterial({ color: hex, shininess: sh, specular: spec, ...o }));
export const basic = (hex, o = {}) => memo('b' + hex + (o.map ? o.map.uuid : '') + (o.transparent ? 't' + o.opacity : '') + (o.visible === false ? 'inv' : ''), () => new THREE.MeshBasicMaterial({ color: hex, toneMapped: false, ...o }));
export const pickMat = () => memo('pick', () => new THREE.MeshBasicMaterial({ visible: false }));

// ---------------------------------------------------------------- geometry helpers
export const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
export const cyl = (r1, r2, h, m, x = 0, y = 0, z = 0, seg = 16) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m); o.position.set(x, y, z); return o; };
export const sph = (r, m, x = 0, y = 0, z = 0, ws = 14, hs = 10) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m); o.position.set(x, y, z); return o; };
export const grp = (name, ...kids) => { const g = new THREE.Group(); g.name = name; for (const k of kids) g.add(k); return g; };
/** A movable (dynamic) group: kept out of scene merges. */
export const dyn = (name, ...kids) => { const g = grp(name, ...kids); g.userData.dynamic = true; return g; };
/** Merge a prop's parts into one mesh per material and keep it movable. */
export function compact(g) { const was = g.userData.dynamic; g.userData.dynamic = false; const m = mergeByMaterial(g); g.userData.dynamic = was; m.name = g.name; m.userData.dynamic = true; return m; }
/** Wrap a kit prop so it is movable and merged. */
export const movable = (name, obj) => { const g = grp(name, obj); return compact(g); };
/** Invisible pick volume (for selecting part of an animal or a region of a film). */
export const pickBox = (name, w, h, d, x, y, z) => { const g = dyn(name, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pickMat())); g.position.set(x, y, z); return g; };
export const pickBall = (name, r, x, y, z) => { const g = dyn(name, new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), pickMat())); g.position.set(x, y, z); return g; };

/** Flat sign or label from a canvas painter. size in meters, px power of two. */
export function canvasPlane(key, wm, hm, pw, ph, draw, { lit = false, mat } = {}) {
  const t = canvasTexture('vet-' + key, draw, { w: pw, h: ph, wrap: false });
  const m = mat || (lit ? new THREE.MeshBasicMaterial({ map: t, toneMapped: false }) : new THREE.MeshLambertMaterial({ map: t }));
  const o = new THREE.Mesh(new THREE.PlaneGeometry(wm, hm), m); o.name = key; return o;
}
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
export const font = (px, w = 700) => `${w} ${px}px ${FONT}`;
export function speckle(c, w, h, seed, n, a = 0.08) { const r = rng(seed); for (let i = 0; i < n; i++) { const v = r() < 0.5; c.fillStyle = v ? `rgba(255,250,235,${a * r()})` : `rgba(30,22,12,${a * r()})`; c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } }

// ---------------------------------------------------------------- clinic props the kits do not have
/** Small vaccine vial with a colored cap and a printed label (no doses written anywhere). Origin at its base. */
export function vial(cap = 0x4f7fb5) {
  const g = dyn('vial');
  g.add(cyl(0.012, 0.012, 0.038, pho(0xe9eef0, 90, 0x888888, { transparent: true, opacity: 0.85 }), 0, 0.019, 0, 14));
  g.add(cyl(0.0122, 0.0122, 0.018, lam(0xf3f1ea), 0, 0.02, 0, 14));
  g.add(cyl(0.0125, 0.0125, 0.004, lam(cap), 0, 0.024, 0, 14));
  g.add(cyl(0.008, 0.008, 0.006, pho(0xa8adb2, 60, 0x777777), 0, 0.04, 0, 12), cyl(0.0105, 0.0105, 0.006, lam(cap), 0, 0.045, 0, 14));
  return compact(g);
}
/** A capped syringe in a sealed sleeve, lying along X. */
export function syringePack() {
  const g = dyn('syringe');
  g.add(box(0.15, 0.006, 0.03, lam(0xf2f4f5, { transparent: true, opacity: 0.9 }), 0, 0.003, 0));
  g.add(cyl(0.0055, 0.0055, 0.07, pho(0xf6f8f8, 70, 0x777777), 0, 0.009, 0, 10).rotateZ(PI / 2));
  g.add(cyl(0.003, 0.003, 0.035, lam(0xe0a240), -0.052, 0.009, 0, 8).rotateZ(PI / 2));
  g.add(box(0.01, 0.012, 0.012, lam(0x6aa6c8), 0.042, 0.009, 0));
  return compact(g);
}
/** Red sharps container (counter size). Origin at its base. */
export function sharpsBin() {
  const g = dyn('sharps');
  g.add(box(0.15, 0.2, 0.11, pho(0xb5342c, 30, 0x442222), 0, 0.1, 0));
  g.add(box(0.16, 0.035, 0.12, lam(0xe9e5dc), 0, 0.215, 0), box(0.07, 0.006, 0.03, lam(0x2a2a2a), 0, 0.234, 0.015));
  const lab = canvasPlane('sharps-lab', 0.1, 0.05, 128, 64, (c, w, h) => { c.fillStyle = '#f3efe6'; c.fillRect(0, 0, w, h); c.fillStyle = '#9b2a22'; c.font = font(22); c.textAlign = 'center'; c.fillText('SHARPS', w / 2, 30); c.font = font(13, 600); c.fillText('ONLY', w / 2, 52); });
  lab.position.set(0, 0.12, 0.0555); g.add(lab);
  return compact(g);
}
/** Kidney-shaped steel prep tray. Origin at its base. */
export function prepTray() {
  const g = dyn('tray');
  const s = new THREE.Shape(); s.absellipse(0, 0, 0.13, 0.08, 0, Math.PI * 2);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 20 });
  geo.rotateX(-PI / 2);
  const m = new THREE.Mesh(geo, pho(0xb9bec2, 70, 0x888888)); g.add(m);
  return compact(g);
}
/** Hand-held dental scaler (thin instrument), lying along X with the tip at +X. */
export function scaler() {
  const g = dyn('scaler');
  g.add(cyl(0.0045, 0.0045, 0.11, pho(0xc9cdd1, 80, 0x999999), 0, 0, 0, 10).rotateZ(PI / 2));
  for (let i = 0; i < 6; i++) g.add(cyl(0.0052, 0.0052, 0.004, pho(0x8e9399, 40, 0x555555), -0.03 + i * 0.008, 0, 0, 10).rotateZ(PI / 2));
  const tip = cyl(0.0018, 0.0006, 0.035, pho(0xd5d9dc, 90, 0xaaaaaa), 0.07, 0.006, 0, 6); tip.rotation.z = -PI / 2 - 0.35; g.add(tip);
  return compact(g);
}
/** Ophthalmoscope (small head on a handle), standing. Origin at its base. */
export function ophthalmoscope() {
  const g = dyn('ophth');
  g.add(cyl(0.013, 0.013, 0.12, pho(0x2b2d30, 40, 0x444444), 0, 0.06, 0, 12));
  g.add(cyl(0.014, 0.014, 0.012, pho(0xb8bcc0, 80, 0x888888), 0, 0.126, 0, 12));
  g.add(box(0.03, 0.045, 0.018, pho(0x2b2d30, 40, 0x444444), 0, 0.153, 0));
  g.add(cyl(0.006, 0.006, 0.004, basic(0xd9e6ee), 0, 0.16, 0.0095, 10).rotateX(PI / 2));
  return compact(g);
}
/** Small paper cup of treats. */
export function treatCup() {
  const g = dyn('treats');
  g.add(cyl(0.03, 0.024, 0.06, lam(0xf1ede2), 0, 0.03, 0, 14));
  const r = rng(3); for (let i = 0; i < 6; i++) g.add(box(0.012, 0.008, 0.016, lam(0x8a5a32), (r() - 0.5) * 0.03, 0.062, (r() - 0.5) * 0.03));
  return compact(g);
}

// ---------------------------------------------------------------- registry of people and animals
/**
 * People and animals are built once during loading. A scene's onEnter stages who is in it for that beat;
 * each scene's update ticks only the actors parented to it, so nobody is updated twice.
 */
export function makeRegistry(ctx) {
  const R = { people: {}, animals: {}, list: [], tweens: [] };
  R.add = (key, opts) => {
    const p = ctx.people.createPerson(opts);
    p.group.name = 'person-' + key;
    const e = { key, p, kind: 'person', scene: null, base: 'idle', standing: true };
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
  /** Animal: a = Animal from the kit. */
  R.addAnimal = (key, a) => {
    a.group.name = 'animal-' + key;
    const e = { key, a, kind: 'animal', scene: null, base: 'idle' };
    e.actor = { lookAt(v) { try { a.lookAt(v); } catch (err) { /* optional */ } }, talk(on) { if (on) try { a.play('wag'); } catch (err) { /* optional */ } }, play() {} };
    R.animals[key] = e; R.list.push(e);
    return e;
  };
  R.restore = e => {
    const b = e.base;
    if (e.kind === 'animal') { if (b && b.pose) e.a.pose(b.pose, { snap: true }); e.a.play((b && b.clip) || 'idle'); return; }
    if (b && typeof b === 'object') { if (b.pose) e.p.pose(b.pose); if (b.clip) e.p.play(b.clip, b.opts); } else e.p.play(b || 'idle');
  };
  /** Place an actor into a scene group at (x, y, z) facing yaw (faces +Z at yaw 0) with a base activity. */
  R.put = (key, sceneName, group, x, z, yaw = 0, base = 'idle', y = 0) => {
    const e = R.people[key] || R.animals[key]; if (!e) return null;
    const g = e.kind === 'person' ? e.p.group : e.a.group;
    group.add(g); e.scene = sceneName;
    g.position.set(x, y, z); g.rotation.set(0, yaw, 0); g.visible = true;
    e.base = base;
    if (e.kind === 'person') {
      e.standing = !(base && typeof base === 'object') || !base.pose || base.pose === 'stand';
      if (typeof base === 'string' && ['sit-idle', 'type', 'read', 'steer', 'sleep', 'crouch-work', 'cook-stir', 'work-counter', 'phone-call'].includes(base)) e.standing = false;
      e.p.lookAt(null);
    } else { if (e.a.shadowMesh) e.a.shadowMesh.visible = true; try { e.a.lookAt(null); } catch (err) { /* optional */ } }
    R.restore(e);
    return e;
  };
  R.hide = key => { const e = R.people[key] || R.animals[key]; if (!e) return; const g = e.kind === 'person' ? e.p.group : e.a.group; if (g.parent) g.parent.remove(g); e.scene = null; };
  R.cast = () => { const c = {}; for (const e of R.list) c[e.key] = e.actor; return c; };
  R.tween = (dur, fn, done) => { R.tweens.push({ t: 0, dur: Math.max(0.001, dur), fn, done }); };
  R.tick = (sceneName, dt, t) => {
    for (let i = 0; i < R.list.length; i++) {
      const e = R.list[i]; if (e.scene !== sceneName) continue;
      if (e.kind === 'person') e.p.update(dt, t); else e.a.update(dt, t);
    }
    for (let i = 0; i < R.tweens.length; i++) {
      const w = R.tweens[i]; w.t += dt; const k = Math.min(1, w.t / w.dur);
      try { w.fn(k); } catch (err) { w.t = w.dur; }
      if (k >= 1) { R.tweens.splice(i--, 1); if (w.done) try { w.done(); } catch (err) { /* ignore */ } }
    }
  };
  R.finishTweens = () => { while (R.tweens.length) { const w = R.tweens.shift(); try { w.fn(1); if (w.done) w.done(); } catch (err) { /* ignore */ } } };
  return R;
}

/** Station helper: stand at (x, z) looking toward (lx, lz). yaw 0 looks toward -Z. */
export function st(x, z, lx, lz, pitch = -0.2) { return { pos: [x, 0, z], yaw: Math.atan2(-(lx - x), -(lz - z)), pitch }; }
export { blobShadow, mergeByMaterial, canvasTexture, rng };

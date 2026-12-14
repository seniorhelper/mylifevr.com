// Shared pieces for the astronaut life: cached materials, geometry helpers, a float-aware people registry,
// a small tween runner and canvas label textures.
import * as THREE from '../../three.js';
import { canvasTexture, mergeByMaterial, rng } from '../../kit/util.js';

export const PI = Math.PI;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = t => t * t * (3 - 2 * t);

// ---------------------------------------------------------------- materials (cached, so merges collapse them)
const MC = new Map();
const memo = (k, f) => { let m = MC.get(k); if (!m) { m = f(); MC.set(k, m); } return m; };
export const lam = (hex, o = {}) => memo('l' + hex + (o.map ? o.map.uuid : '') + (o.side || '') + (o.vertexColors ? 'v' : '') + (o.emissive || ''), () => new THREE.MeshLambertMaterial({ color: hex, ...o }));
export const pho = (hex, sh = 40, spec = 0x333333, o = {}) => memo('p' + hex + '|' + sh + '|' + spec + (o.map ? o.map.uuid : '') + (o.side || ''), () => new THREE.MeshPhongMaterial({ color: hex, shininess: sh, specular: spec, ...o }));
export const basic = (hex, o = {}) => memo('b' + hex + (o.map ? o.map.uuid : '') + (o.transparent ? 't' + o.opacity : '') + (o.side || ''), () => new THREE.MeshBasicMaterial({ color: hex, toneMapped: false, ...o }));

// ---------------------------------------------------------------- geometry helpers
export const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
export const cyl = (r1, r2, h, m, x = 0, y = 0, z = 0, seg = 16) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m); o.position.set(x, y, z); return o; };
export const sph = (r, m, x = 0, y = 0, z = 0, ws = 14, hs = 10) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m); o.position.set(x, y, z); return o; };
export const plane = (w, h, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); return o; };
export const grp = (name, ...kids) => { const g = new THREE.Group(); g.name = name; for (const k of kids) g.add(k); return g; };
/** A movable prop group (kept out of static merges). */
export const dyn = (name, ...kids) => { const g = grp(name, ...kids); g.userData.dynamic = true; return g; };
/** Merge a prop's parts into one mesh per material; the result stays movable. */
export function compact(g) { const was = g.userData.dynamic; g.userData.dynamic = false; const m = mergeByMaterial(g); g.userData.dynamic = was; m.name = g.name; m.userData.dynamic = true; return m; }
/** Rounded box (extruded rounded rectangle in XY, depth along Z). */
export const rbox = (w, h, d, r, m, x = 0, y = 0, z = 0) => {
  const s = new THREE.Shape(), hw = w / 2 - r, hh = h / 2 - r;
  s.absarc(hw, hh, r, 0, PI / 2); s.absarc(-hw, hh, r, PI / 2, PI); s.absarc(-hw, -hh, r, PI, PI * 1.5); s.absarc(hw, -hh, r, PI * 1.5, PI * 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 3 }); g.translate(0, 0, -d / 2);
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o;
};
/** A tube through points. */
export const tube = (pts, r, m, seg = 24, radial = 6) => {
  const c = new THREE.CatmullRomCurve3(pts.map(p => (p.isVector3 ? p : V(...p))));
  return new THREE.Mesh(new THREE.TubeGeometry(c, seg, r, radial, false), m);
};
/** Cylinder between two points. */
export const bar = (a, b, r, m, seg = 8) => {
  const A = a.isVector3 ? a : V(...a), B = b.isVector3 ? b : V(...b), d = B.clone().sub(A), L = d.length();
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, seg), m);
  o.position.copy(A).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o;
};
/** Station helper: floor point (x, z) looking at (tx, tz). */
export const st = (x, z, tx, tz, pitch) => { const s = { pos: [x, 0, z], yaw: Math.atan2(-(tx - x), -(tz - z)) }; if (pitch !== undefined) s.pitch = pitch; return s; };

// ---------------------------------------------------------------- textures
const speckle = (c, w, h, seed, n, a = 0.08) => { const r = rng(seed); for (let i = 0; i < n; i++) { c.fillStyle = r() < 0.5 ? `rgba(255,252,245,${a * r()})` : `rgba(20,20,26,${a * r()})`; c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } };
/** Soft cargo-bag fabric (Nomex-like off-white weave). */
export const bagTex = () => canvasTexture('ast-bag', (c, w, h) => {
  c.fillStyle = '#e4ded0'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) { c.fillStyle = `rgba(0,0,0,${y % 4 ? 0.045 : 0.02})`; c.fillRect(0, y, w, 1); }
  for (let x = 0; x < w; x += 2) { c.fillStyle = `rgba(255,255,255,${x % 4 ? 0.05 : 0.02})`; c.fillRect(x, 0, 1, h); }
  speckle(c, w, h, 3, 1800, 0.1);
}, { size: 256, repeat: [2, 2] });
/** Printed label / placard (power-of-two canvas). Lines: first is bold. */
export function labelTex(key, lines, { w = 256, h = 128, bg = '#f3f1ea', fg = '#22262b', border = '#3a3f46', accent = null } = {}) {
  return canvasTexture('ast-lbl-' + key, (c, W, H) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    if (accent) { c.fillStyle = accent; c.fillRect(0, 0, W, H * 0.16); }
    if (border) { c.strokeStyle = border; c.lineWidth = Math.max(2, W / 96); c.strokeRect(c.lineWidth, c.lineWidth, W - c.lineWidth * 2, H - c.lineWidth * 2); }
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    const n = lines.length, top = accent ? H * 0.16 : 0, lh = (H - top) / (n + 0.4);
    lines.forEach((t, i) => { const sz = Math.min(lh * (i === 0 ? 0.62 : 0.5), (W * 0.9) / Math.max(4, t.length) * 1.75); c.font = `${i === 0 ? 'bold ' : ''}${Math.round(sz)}px sans-serif`; c.fillText(t, W / 2, top + lh * (i + 0.7)); });
  }, { w, h, wrap: false });
}
/** Screen texture: dark UI with a few panels and plots (procedure viewer / station status). */
export function screenTex(key, title, { seed = 1, kind = 'proc' } = {}) {
  return canvasTexture('ast-scr-' + key, (c, W, H) => {
    const r = rng(seed);
    c.fillStyle = '#0f1a24'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#20384c'; c.fillRect(0, 0, W, H * 0.11);
    c.fillStyle = '#d9e6ef'; c.font = `bold ${Math.round(H * 0.07)}px sans-serif`; c.textBaseline = 'middle'; c.fillText(title, W * 0.03, H * 0.056);
    if (kind === 'proc') {
      for (let i = 0; i < 9; i++) {
        const y = H * (0.17 + i * 0.085);
        c.fillStyle = i === 3 ? '#2f5a3a' : '#16242f'; c.fillRect(W * 0.03, y - H * 0.03, W * 0.94, H * 0.064);
        c.fillStyle = i < 3 ? '#7fc28a' : '#c9d6df'; c.fillRect(W * 0.05, y - H * 0.008, W * 0.025, H * 0.016);
        c.fillStyle = '#b8c6d0'; c.fillRect(W * 0.1, y - H * 0.006, W * (0.3 + r() * 0.5), H * 0.012);
      }
    } else if (kind === 'plot') {
      for (let p = 0; p < 2; p++) {
        const x0 = W * (0.04 + p * 0.49), y0 = H * 0.18, pw = W * 0.44, ph = H * 0.36;
        c.strokeStyle = '#3c5568'; c.lineWidth = 2; c.strokeRect(x0, y0, pw, ph);
        c.strokeStyle = p ? '#e0b85a' : '#6fc3e0'; c.beginPath();
        for (let i = 0; i <= 40; i++) { const x = x0 + pw * i / 40, y = y0 + ph * (0.5 - 0.3 * Math.sin(i * 0.3 + p * 2) * (0.6 + 0.4 * r())); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
        c.stroke();
      }
      for (let i = 0; i < 5; i++) { c.fillStyle = '#16242f'; c.fillRect(W * 0.04, H * (0.6 + i * 0.075), W * 0.92, H * 0.055); c.fillStyle = '#b8c6d0'; c.fillRect(W * 0.06, H * (0.62 + i * 0.075), W * (0.2 + r() * 0.3), H * 0.014); c.fillStyle = '#7fc28a'; c.fillRect(W * 0.8, H * (0.615 + i * 0.075), W * 0.12, H * 0.02); }
    } else if (kind === 'map') {
      c.fillStyle = '#123049'; c.fillRect(W * 0.03, H * 0.14, W * 0.94, H * 0.8);
      c.fillStyle = '#2d5a3f';
      for (let i = 0; i < 6; i++) { c.beginPath(); const cx = W * (0.1 + r() * 0.8), cy = H * (0.25 + r() * 0.6); c.ellipse(cx, cy, W * (0.05 + r() * 0.1), H * (0.04 + r() * 0.08), r(), 0, 7); c.fill(); }
      c.strokeStyle = '#e8d27a'; c.lineWidth = 3; c.beginPath();
      for (let i = 0; i <= 60; i++) { const x = W * (0.03 + 0.94 * i / 60), y = H * (0.54 - 0.28 * Math.sin(i / 60 * PI * 2)); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
      c.stroke();
    }
    speckle(c, W, H, seed + 9, 400, 0.05);
  }, { w: 512, h: 256, wrap: false });
}

// ---------------------------------------------------------------- people registry
/**
 * Every person is built once during build(). People move between scenes (reparented while the screen is faded);
 * each scene's update() ticks only its own people. Base: 'idle' | 'float' | clip name | { pose }.
 */
export function makeRegistry(ctx) {
  const R = { people: {}, list: [], tweens: [] };
  R.add = (key, opts) => {
    const p = ctx.people.createPerson(opts);
    const e = { key, p, scene: null, base: 'idle' };
    e.actor = {
      lookAt(v) { p.lookAt(v); },
      talk(on) { p.talk(on); },
      play(name) {
        if (name === 'talk') { if (e.base === 'idle') p.play('talk'); }     // floaters and workers keep their clip and just talk
        else if (name === 'idle') R.restore(e);
        else p.play(name);
      },
    };
    R.people[key] = e; R.list.push(e);
    return e;
  };
  R.restore = e => { const b = e.base; if (b && typeof b === 'object') { if (b.pose) e.p.pose(b.pose); if (b.clip) e.p.play(b.clip, b.opts); } else e.p.play(b || 'idle'); };
  /** Place a person into a scene group: feet (or float origin) at (x, y, z), facing yaw (+Z at yaw 0). */
  R.put = (key, sceneName, group, x, y, z, yaw = 0, base = 'float', tilt = 0) => {
    const e = R.people[key]; if (!e) return null;
    group.add(e.p.group); e.scene = sceneName;
    e.p.group.position.set(x, y, z); e.p.group.rotation.set(tilt, yaw, 0); e.p.group.visible = true;
    e.base = base; e.p.lookAt(null); R.restore(e);
    return e;
  };
  R.hide = key => { const e = R.people[key]; if (e && e.p.group.parent) e.p.group.parent.remove(e.p.group); if (e) e.scene = null; };
  R.cast = () => { const c = {}; for (const e of R.list) c[e.key] = e.actor; return c; };
  /** fn(k) for k 0..1 over dur seconds, then done(). Created on events, never per frame. */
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

// Electrician life: shared helpers (materials, small geometry helpers, signs, tweens, the people registry).
// Everything is built from code at load time. Real-world scale: 1 unit = 1 m.
import * as THREE from '../../three.js';
import { canvasTexture, mergeByMaterial, rng } from '../../kit/util.js';

export const PI = Math.PI;
export const IN = 0.0254;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** yaw for a station at (x,z) looking at (tx,tz) (engine: yaw 0 looks toward -Z). */
export const look = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
/** yaw for a person (faces +Z) standing at (x,z) and facing (tx,tz). */
export const faceTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
/** station helper */
export const st = (x, y, z, tx, tz, pitch = -0.2) => ({ pos: [x, y, z], yaw: look(x, z, tx, tz), pitch });

// ---------------------------------------------------------------- cached materials
const MC = new Map();
const memo = (k, f) => { let m = MC.get(k); if (!m) { m = f(); MC.set(k, m); } return m; };
export const lam = (hex, o = {}) => memo('l' + hex + (o.map ? o.map.uuid : '') + (o.vertexColors ? 'vc' : '') + (o.side || ''), () => new THREE.MeshLambertMaterial({ color: hex, ...o }));
export const pho = (hex, sh = 40, spec = 0x333333) => memo('p' + hex + '|' + sh + '|' + spec, () => new THREE.MeshPhongMaterial({ color: hex, shininess: sh, specular: spec }));
export const basic = (hex, o = {}) => memo('b' + hex + JSON.stringify(o), () => new THREE.MeshBasicMaterial({ color: hex, toneMapped: false, ...o }));
/** invisible pick volume material (for find targets that sit over real geometry) */
export const pickMat = () => memo('pick', () => new THREE.MeshBasicMaterial({ visible: false }));

// ---------------------------------------------------------------- geometry helpers
export const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
export const cyl = (r1, r2, h, m, x = 0, y = 0, z = 0, seg = 14) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m); o.position.set(x, y, z); return o; };
export const sph = (r, m, x = 0, y = 0, z = 0, ws = 12, hs = 8) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m); o.position.set(x, y, z); return o; };
export const grp = (name, ...kids) => { const g = new THREE.Group(); g.name = name; for (const k of kids) g.add(k); return g; };
/** a movable group (kept out of scene merges) */
export const dyn = (name, ...kids) => { const g = grp(name, ...kids); g.userData.dynamic = true; return g; };
/** merge a prop's parts into one mesh per material and keep it movable */
export function compact(g) { const was = g.userData.dynamic; g.userData.dynamic = false; const m = mergeByMaterial(g); g.userData.dynamic = was; m.name = g.name; m.userData.dynamic = true; return m; }
/** mark a compacted prop as static again so a parent merge swallows it */
export const stat = o => { o.userData.dynamic = false; return o; };
/** a tube along points (for wires and cable); returns a Mesh */
export function tube(points, r, m, seg = 0, radial = 6) {
  const c = new THREE.CatmullRomCurve3(points.map(p => (p.isVector3 ? p : V(p[0], p[1], p[2]))), false, 'centripetal', 0.3);
  return new THREE.Mesh(new THREE.TubeGeometry(c, seg || Math.max(6, Math.round(c.getLength() / 0.02)), r, radial, false), m);
}
/** a straight-segment tube (polyline with small rounded corners), better for cable that runs straight through studs */
export function polyTube(points, r, m, radial = 6) {
  const pts = points.map(p => (p.isVector3 ? p : V(p[0], p[1], p[2])));
  const path = new THREE.CurvePath();
  for (let i = 1; i < pts.length; i++) path.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
  let len = 0; for (let i = 1; i < pts.length; i++) len += pts[i].distanceTo(pts[i - 1]);
  return new THREE.Mesh(new THREE.TubeGeometry(path, Math.max(4, Math.round(len / 0.03)), r, radial, false), m);
}

// ---------------------------------------------------------------- textures
const FONT = (px, w = 700) => `${w} ${px}px system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
export { FONT };
/** Painted card / sign as a plane. Canvas sizes are powers of two (WebGL1). */
export function signPlane(key, lines, w, h, { bg = '#f4f2ea', fg = '#22313f', bar = '#9c7a12', px = 64, basicMat = true, sub = null, align = 'center' } = {}) {
  const ch = 2 ** Math.max(6, Math.min(10, Math.round(Math.log2(1024 * h / w))));
  const t = canvasTexture('el-sign-' + key, (c, cw, chh) => {
    c.fillStyle = bg; c.fillRect(0, 0, cw, chh);
    if (bar) { c.fillStyle = bar; c.fillRect(0, 0, cw, chh * 0.07); }
    c.fillStyle = fg; c.textAlign = align; c.textBaseline = 'middle';
    const n = lines.length;
    lines.forEach((ln, i) => {
      const size = i === 0 ? px : px * 0.74;
      c.font = FONT(size, i === 0 ? 760 : 600);
      let s = size; while (c.measureText(ln).width > cw * 0.92 && s > 10) { s -= 2; c.font = FONT(s, i === 0 ? 760 : 600); }
      const y = n === 1 ? chh * 0.53 : chh * (0.3 + i * (0.55 / Math.max(1, n - 1)));
      c.fillText(ln, align === 'center' ? cw / 2 : cw * 0.05, y);
    });
    if (sub) { c.font = FONT(px * 0.5, 600); c.fillStyle = '#5d636a'; c.fillText(sub, cw / 2, chh * 0.88); }
  }, { w: 1024, h: ch, wrap: false });
  const mat = basicMat ? new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: 0xe4e4e4 }) : new THREE.MeshLambertMaterial({ map: t });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}
/** Generic fabric / noise fill for small textures. */
export function noiseFill(c, w, h, base, seed, n = 3000, a = 0.08) {
  const r = rng(seed); c.fillStyle = base; c.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { c.fillStyle = r() < 0.5 ? `rgba(255,250,240,${a * r()})` : `rgba(20,16,10,${a * r()})`; c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
}

// ---------------------------------------------------------------- tiny tween runner (driven by scene updates)
export function tweens() {
  const list = [];
  return {
    add(dur, fn, done) { list.push({ t: 0, dur, fn, done }); },
    clear() { list.length = 0; },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const w = list[i]; w.t += dt; const u = Math.min(1, w.t / w.dur); w.fn(u * u * (3 - 2 * u));
        if (u >= 1) { list.splice(i, 1); if (w.done) w.done(); }
      }
    }
  };
}

// ---------------------------------------------------------------- people
/**
 * Registry of people-kit persons. Each is built once during loading. `put` moves a person into a scene group
 * with a pose or clip; `clear(sceneGroup)` removes everyone standing in that group. The cast wrappers keep each
 * person's working clip after they talk (the engine calls play('talk') / play('idle')).
 */
export function makeRegistry(ctx) {
  const P = ctx.people;
  const people = {}, cast = {}, active = new Set();
  const add = (key, opts, castName) => {
    if (!P || !P.createPerson) return null;
    const p = P.createPerson(opts);
    p.group.name = 'person-' + key;
    const e = { key, p, base: 'idle', parent: null, castName: castName || key };
    people[key] = e;
    return e;
  };
  /** one cast entry can follow several person copies (an outfit change): set which copy is live */
  const castFor = name => {
    if (cast[name]) return cast[name];
    const a = {
      e: null,
      lookAt(v) { if (a.e) try { a.e.p.lookAt(v); } catch { /* optional */ } },
      play(n) { const e = a.e; if (!e) return; try { if (n === 'idle') { if (e.pose) e.p.pose(e.pose); else e.p.play(e.base); } else if (n === 'talk') { if (e.pose) e.p.talk(true); else e.p.play('talk'); } else e.p.play(n); } catch { /* clip missing */ } },
      talk(on) { if (a.e) try { a.e.p.talk(!!on); } catch { /* optional */ } },
    };
    cast[name] = a; return a;
  };
  const hide = key => { const e = people[key]; if (!e) return; if (e.p.group.parent) e.p.group.parent.remove(e.p.group); active.delete(e); e.parent = null; };
  /**
   * put(key, parent, x, z, ry, base = 'idle' | { pose }, y = 0, expr)
   */
  const put = (key, parent, x, z, ry, base = 'idle', y = 0, expr = null) => {
    const e = people[key]; if (!e || !parent) return;
    parent.add(e.p.group); e.parent = parent;
    e.p.group.position.set(x, y, z); e.p.group.rotation.set(0, ry || 0, 0);
    e.pose = null; e.base = 'idle';
    try {
      if (base && typeof base === 'object') { e.pose = base.pose; e.p.pose(base.pose); }
      else { e.base = base || 'idle'; e.p.play(e.base, { fade: 0 }); }
      e.p.lookAt(null); e.p.talk(false);
      if (expr) e.p.setExpression(expr);
    } catch { /* optional */ }
    active.add(e);
    const c = castFor(e.castName); c.e = e;
  };
  const clear = parent => { for (const e of Object.values(people)) if (e.parent === parent) hide(e.key); };
  const update = (dt, t) => { for (const e of active) if (e.p.group.parent) e.p.update(dt, t); };
  return { people, cast, add, put, hide, clear, update, castFor, active };
}

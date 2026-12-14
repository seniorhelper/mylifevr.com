// Shared pieces for the pilot life: cached materials, small geometry helpers, a people registry,
// a tiny tween runner and soft canvas textures (clouds, runway, ground) used by the outside views.
import * as THREE from '../../three.js';
import { canvasTexture, rng, mergeByMaterial, blobShadow } from '../../kit/util.js';

export const PI = Math.PI;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** Yaw for a station at (x, z) looking toward (tx, tz) (yaw 0 looks toward -Z). */
export const look = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
/** Yaw for a person at (x, z) facing (tx, tz) (a person faces +Z at yaw 0). */
export const faceTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
export const station = (x, y, z, tx, tz, pitch = -0.15) => ({ pos: [x, y, z], yaw: look(x, z, tx, tz), pitch });

// ---------------------------------------------------------------- materials (cached so merges collapse them)
const MC = new Map();
const memo = (k, f) => { let m = MC.get(k); if (!m) { m = f(); MC.set(k, m); } return m; };
export const lam = (hex, o = {}) => memo('l' + hex + (o.map ? o.map.uuid : '') + (o.vertexColors ? 'v' : '') + (o.side || ''), () => new THREE.MeshLambertMaterial({ color: hex, ...o }));
export const pho = (hex, sh = 40, spec = 0x333333, o = {}) => memo('p' + hex + '|' + sh + '|' + spec + (o.map ? o.map.uuid : '') + (o.vertexColors ? 'v' : ''), () => new THREE.MeshPhongMaterial({ color: hex, shininess: sh, specular: spec, ...o }));
export const basic = (hex, o = {}) => memo('b' + hex + (o.map ? o.map.uuid : '') + JSON.stringify({ ...o, map: undefined }), () => new THREE.MeshBasicMaterial({ color: hex, toneMapped: false, ...o }));

// ---------------------------------------------------------------- geometry helpers
export const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
export const cyl = (r1, r2, h, m, x = 0, y = 0, z = 0, seg = 16) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m); o.position.set(x, y, z); return o; };
export const sph = (r, m, x = 0, y = 0, z = 0, ws = 16, hs = 10) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m); o.position.set(x, y, z); return o; };
export const plane = (w, h, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); return o; };
export const grp = (name, ...kids) => { const g = new THREE.Group(); g.name = name; for (const k of kids) g.add(k); return g; };
/** A movable group (kept out of merges). */
export const dyn = (name, ...kids) => { const g = grp(name, ...kids); g.userData.dynamic = true; return g; };
/** Merge a prop's parts into one mesh per material and keep it movable. */
export function compact(g) { const was = g.userData.dynamic; g.userData.dynamic = false; const m = mergeByMaterial(g); g.userData.dynamic = was; m.name = g.name; m.userData.dynamic = true; return m; }
/** A box with rounded vertical edges (extruded rounded rectangle in XY, depth along Z). */
export function rounded(w, h, d, r, m, x = 0, y = 0, z = 0) {
  const s = new THREE.Shape(), hw = w / 2 - r, hh = h / 2 - r;
  s.absarc(hw, hh, r, 0, PI / 2); s.absarc(-hw, hh, r, PI / 2, PI); s.absarc(-hw, -hh, r, PI, PI * 1.5); s.absarc(hw, -hh, r, PI * 1.5, PI * 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 4 }); g.translate(0, 0, -d / 2);
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o;
}
/** Quad from four corners (counter-clockwise seen from the front). */
export function quad(m, a, b, c, d, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}
/** Paint a soft vertical gradient into a geometry's vertex colors (bottom darker), for baked shading. */
export function shadeY(geo, y0, y1, lo = 0.72, hi = 1.0) {
  const p = geo.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = lerp(lo, hi, smooth((p.getY(i) - y0) / Math.max(1e-4, y1 - y0))); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}
export { blobShadow, rng, mergeByMaterial, canvasTexture };

// ---------------------------------------------------------------- textures
const speckle = (c, w, h, seed, n, a = 0.08) => { const r = rng(seed); for (let i = 0; i < n; i++) { c.fillStyle = r() < 0.5 ? `rgba(255,255,255,${a * r()})` : `rgba(0,0,0,${a * r()})`; c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } };
export { speckle };
/** Soft value noise in a canvas (tileable), used by clouds and fields. */
export function noiseField(w, h, cell, seed, oct = 4) {
  const out = new Float32Array(w * h), r = rng(seed);
  let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const cw = Math.max(1, Math.round(w / cell)), ch = Math.max(1, Math.round(h / cell)), g = new Float32Array(cw * ch);
    for (let i = 0; i < g.length; i++) g[i] = r();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const fx = x / w * cw, fy = y / h * ch, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = smooth(fx - x0), ty = smooth(fy - y0);
      const a = g[(y0 % ch) * cw + (x0 % cw)], b = g[(y0 % ch) * cw + ((x0 + 1) % cw)], c2 = g[((y0 + 1) % ch) * cw + (x0 % cw)], d = g[((y0 + 1) % ch) * cw + ((x0 + 1) % cw)];
      out[y * w + x] += amp * lerp(lerp(a, b, tx), lerp(c2, d, tx), ty);
    }
    tot += amp; amp *= 0.5; cell /= 2;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
/** A soft cloud puff with alpha (white, grayer toward the bottom). */
export const puffTex = () => canvasTexture('pl-puff', (c, w, h) => {
  const n = noiseField(64, 64, 16, 77, 4), img = c.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (x / w - 0.5) * 2, dy = (y / h - 0.5) * 2, d = Math.sqrt(dx * dx + dy * dy * 1.1);
    const nn = n[((y >> 2) % 64) * 64 + ((x >> 2) % 64)];
    const a = clamp((1 - d) * 1.6 + (nn - 0.5) * 1.1, 0, 1);
    const shade = 0.78 + 0.22 * clamp(1 - (y / h) * 0.9 + (nn - 0.5) * 0.4, 0, 1);
    const i = (y * w + x) * 4; img.data[i] = img.data[i + 1] = 255 * shade; img.data[i + 2] = 255 * Math.min(1, shade + 0.02); img.data[i + 3] = 255 * smooth(a);
  }
  c.putImageData(img, 0, 0);
}, { size: 256, wrap: false });
/** Cloud deck seen from above: soft white with thin blue-gray gaps (tileable). */
export const deckTex = () => canvasTexture('pl-deck', (c, w, h) => {
  const n = noiseField(128, 128, 32, 91, 5), img = c.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = n[((y >> 2) % 128) * 128 + ((x >> 2) % 128)];
    const k = smooth(clamp((v - 0.36) * 3.2, 0, 1));
    const i = (y * w + x) * 4;
    const bright = 0.82 + 0.18 * k;
    img.data[i] = lerp(118, 244 * bright, k); img.data[i + 1] = lerp(140, 246 * bright, k); img.data[i + 2] = lerp(168, 250 * bright, k); img.data[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
}, { size: 512, repeat: [6, 6] });
/** Farmland seen from the air: muted field patches with lanes (tileable). */
export const fieldsTex = (key = 'pl-fields', tint = [1, 1, 1]) => canvasTexture(key, (c, w, h) => {
  const r = rng(12), cols = ['#6f7d4f', '#7f8a58', '#8c8a5e', '#5f6f45', '#9a9168', '#77824f', '#6a7348'];
  c.fillStyle = '#727a52'; c.fillRect(0, 0, w, h);
  const N = 6;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = i * w / N, y = j * h / N, cw = w / N, ch = h / N;
    if (r() < 0.5) { c.fillStyle = cols[Math.floor(r() * cols.length)]; c.fillRect(x, y, cw, ch); }
    else { const s = r() * 0.4 + 0.3; c.fillStyle = cols[Math.floor(r() * cols.length)]; c.fillRect(x, y, cw * s, ch); c.fillStyle = cols[Math.floor(r() * cols.length)]; c.fillRect(x + cw * s, y, cw * (1 - s), ch); }
    c.strokeStyle = 'rgba(70,70,50,0.35)'; c.lineWidth = 2; c.strokeRect(x, y, cw, ch);
  }
  speckle(c, w, h, 5, 6000, 0.1);
  const img = c.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) { img.data[i] *= tint[0]; img.data[i + 1] *= tint[1]; img.data[i + 2] *= tint[2]; }
  c.putImageData(img, 0, 0);
}, { size: 512, repeat: [1, 1] });
/** Grass beside a runway (tileable). */
export const grassTex = () => canvasTexture('pl-grass', (c, w, h) => {
  c.fillStyle = '#6d7448'; c.fillRect(0, 0, w, h);
  const n = noiseField(64, 64, 16, 5, 4);
  for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const v = n[((y >> 3) % 64) * 64 + ((x >> 3) % 64)]; c.fillStyle = `rgba(${v > 0.5 ? '140,140,90' : '50,58,30'},${Math.abs(v - 0.5) * 0.5})`; c.fillRect(x, y, 4, 4); }
  speckle(c, w, h, 9, 4000, 0.12);
}, { size: 256, repeat: [1, 1] });
/**
 * Runway body (one 60 m tile along the length, 45 m wide): asphalt, side stripes, centerline dash, edge light dots.
 * The texture's V runs along the runway. Contrast is kept moderate (gray-white paint on dark gray).
 */
export const runwayTex = () => canvasTexture('pl-runway', (c, w, h) => {
  c.fillStyle = '#4a4b4c'; c.fillRect(0, 0, w, h);
  const n = noiseField(32, 128, 8, 33, 3);
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const v = n[((y >> 2) % 128) * 32 + ((x >> 2) % 32)]; c.fillStyle = `rgba(${v > 0.5 ? '255,255,255' : '0,0,0'},${Math.abs(v - 0.5) * 0.16})`; c.fillRect(x, y, 2, 2); }
  // tire marks along the middle
  c.fillStyle = 'rgba(25,25,25,0.25)'; c.fillRect(w * 0.36, 0, w * 0.07, h); c.fillRect(w * 0.57, 0, w * 0.07, h);
  const paint = '#c9c8c2';
  c.fillStyle = paint; c.fillRect(w * 0.03, 0, w * 0.02, h); c.fillRect(w * 0.95, 0, w * 0.02, h);  // side stripes
  c.fillRect(w * 0.495, h * 0.0, w * 0.012, h * 0.5);                                               // centerline dash (30 m of 60)
  for (const yy of [0.25, 0.75]) for (const xx of [0.006, 0.994]) { c.fillStyle = '#e8e2c8'; c.beginPath(); c.arc(xx * w, yy * h, 3, 0, 7); c.fill(); }
  speckle(c, w, h, 31, 3000, 0.06);
}, { w: 256, h: 512 });
/** Runway threshold (the first 150 m): threshold stripes, a generic number, aiming-point blocks. */
export const thresholdTex = () => canvasTexture('pl-threshold', (c, w, h) => {
  c.fillStyle = '#4a4b4c'; c.fillRect(0, 0, w, h);
  speckle(c, w, h, 41, 5000, 0.08);
  const paint = '#c9c8c2'; c.fillStyle = paint;
  c.fillRect(w * 0.03, 0, w * 0.02, h); c.fillRect(w * 0.95, 0, w * 0.02, h);
  // threshold stripes (near end = bottom of the texture)
  for (let i = 0; i < 12; i++) { if (i === 5 || i === 6) continue; const x = w * (0.08 + i * 0.07); c.fillRect(x, h * 0.86, w * 0.045, h * 0.12); }
  // runway number
  c.save(); c.translate(w / 2, h * 0.72); c.font = `bold ${Math.round(w * 0.22)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.scale(1, 2.2); c.fillText('27', 0, 0); c.restore();
  // aiming point blocks
  c.fillRect(w * 0.3, h * 0.18, w * 0.08, h * 0.2); c.fillRect(w * 0.62, h * 0.18, w * 0.08, h * 0.2);
  // centerline dashes
  for (let k = 0; k < 2; k++) c.fillRect(w * 0.495, h * (0.04 + k * 0.28), w * 0.012, h * 0.12);
}, { w: 512, h: 1024 });

// ---------------------------------------------------------------- people registry
/**
 * Every person is built once during loading. stage(list) moves the right people into a scene group for a beat;
 * each scene's update ticks only the people in it.
 */
export function makeRegistry(ctx) {
  const R = { people: {}, list: [], tweens: [] };
  R.add = (key, opts) => {
    const p = ctx.people.createPerson(opts);
    p.group.name = 'person-' + key;
    const e = { key, p, scene: null, base: 'idle', standing: true };
    e.actor = {
      lookAt(v) { p.lookAt(v); },
      talk(on) { p.talk(on); },
      play(name) {
        if (name === 'talk') { if (e.standing && e.base === 'idle') p.play('talk'); }
        else if (name === 'idle') R.restore(e);
        else p.play(name);
      },
    };
    R.people[key] = e; R.list.push(e);
    return e;
  };
  R.restore = e => { const b = e.base; if (b && typeof b === 'object') { if (b.pose) e.p.pose(b.pose); if (b.clip) e.p.play(b.clip); } else e.p.play(b || 'idle'); };
  /** Put a person into a group at (x, z) facing yaw, with a base activity ('idle', a clip, or { pose }). */
  R.put = (key, sceneName, group, x, z, yaw = 0, base = 'idle', y = 0, expr = null) => {
    const e = R.people[key]; if (!e || !group) return null;
    group.add(e.p.group); e.scene = sceneName;
    e.p.group.position.set(x, y, z); e.p.group.rotation.set(0, yaw, 0); e.p.group.visible = true;
    e.base = base;
    e.standing = !(base && typeof base === 'object') || !base.pose || base.pose === 'stand';
    if (typeof base === 'string' && ['sit-idle', 'type', 'read', 'steer', 'sleep', 'crouch-work', 'cook-stir', 'work-counter', 'phone-call'].includes(base)) e.standing = false;
    e.p.lookAt(null);
    if (expr) e.p.setExpression(expr);
    R.restore(e);
    return e;
  };
  R.hide = key => { const e = R.people[key]; if (e && e.p.group.parent) e.p.group.parent.remove(e.p.group); if (e) e.scene = null; };
  R.hideScene = name => { for (const e of R.list) if (e.scene === name) R.hide(e.key); };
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

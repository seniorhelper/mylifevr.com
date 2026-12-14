// Shared pieces for the teacher life: materials, small geometry helpers, canvas textures (fraction tiles,
// worksheets, kids' posters, the morning message), a people registry, and a tiny tween runner.
import * as THREE from '../../three.js';
import { canvasTexture, mergeByMaterial, blobShadow, rng } from '../../kit/util.js';

export const PI = Math.PI;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Station: user stands at (x, z) looking toward (tx, tz). */
export const st = (x, z, tx, tz, pitch = -0.2) => ({ pos: [x, 0, z], yaw: Math.atan2(-(tx - x), -(tz - z)), pitch });
/** Person yaw (people face +Z at yaw 0) so they look from (x, z) toward (tx, tz). */
export const faceTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

// ---------------------------------------------------------------- materials (cached)
const MC = new Map();
const memo = (k, f) => { let m = MC.get(k); if (!m) { m = f(); MC.set(k, m); } return m; };
export const lam = (hex, o = {}) => memo('l' + hex + (o.map ? o.map.uuid : '') + (o.side || '') + (o.transparent ? 't' : ''), () => new THREE.MeshLambertMaterial({ color: hex, ...o }));
export const pho = (hex, sh = 40, spec = 0x333333, o = {}) => memo('p' + hex + '|' + sh + '|' + spec + (o.map ? o.map.uuid : ''), () => new THREE.MeshPhongMaterial({ color: hex, shininess: sh, specular: spec, ...o }));
export const basic = (hex, o = {}) => memo('b' + hex + (o.map ? o.map.uuid : '') + (o.transparent ? 't' : ''), () => new THREE.MeshBasicMaterial({ color: hex, toneMapped: false, ...o }));
/** Printed paper / poster: Lambert with a canvas map (lit like paper). */
export const paperMat = tex => memo('paper' + tex.uuid, () => new THREE.MeshLambertMaterial({ map: tex }));

// ---------------------------------------------------------------- geometry
export const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
export const cyl = (r1, r2, h, m, x = 0, y = 0, z = 0, seg = 16) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m); o.position.set(x, y, z); return o; };
export const sph = (r, m, x = 0, y = 0, z = 0, ws = 14, hs = 10) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m); o.position.set(x, y, z); return o; };
export const plane = (w, h, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); return o; };
export const grp = (name, ...kids) => { const g = new THREE.Group(); g.name = name; for (const k of kids) g.add(k); return g; };
/** A movable prop group (kept out of scene merges). */
export const dyn = (name, ...kids) => { const g = grp(name, ...kids); g.userData.dynamic = true; return g; };
/** Merge a prop's parts into one mesh per material; the result stays a movable (dynamic) group. */
export function compact(g) { const was = g.userData.dynamic; g.userData.dynamic = false; const m = mergeByMaterial(g); g.userData.dynamic = was; m.name = g.name; m.userData.dynamic = true; return m; }
/** Place an object and return it. */
export const at = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };
export { blobShadow, rng, mergeByMaterial };

// ---------------------------------------------------------------- text helpers for canvases
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const HAND = '"Comic Sans MS", "Chalkboard SE", "Segoe Print", "Bradley Hand", ' + FONT;
export const font = (px, weight = 700, hand = false) => `${weight} ${px}px ${hand ? HAND : FONT}`;
function fitText(c, text, maxW, px, weight, hand) { let s = px; c.font = font(s, weight, hand); while (s > 10 && c.measureText(text).width > maxW) { s -= 2; c.font = font(s, weight, hand); } return s; }
const speckle = (c, w, h, seed, n, a = 0.06) => { const r = rng(seed); for (let i = 0; i < n; i++) { c.fillStyle = r() < 0.5 ? `rgba(255,255,250,${a * r()})` : `rgba(40,30,20,${a * r()})`; c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } };

// ---------------------------------------------------------------- fraction tiles
export const TILE_COLORS = { 1: '#c4453b', 2: '#e08a35', 3: '#e3c241', 4: '#5f9a55', 6: '#4a7fb5' };
/** Fraction tile face: solid color, thin darker edge, the fraction in large dark type. */
export const tileTex = n => canvasTexture('tch-tile-' + n, (c, w, h) => {
  c.fillStyle = TILE_COLORS[n]; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(0,0,0,0.28)'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
  c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(6, 6, w - 12, h * 0.18);
  speckle(c, w, h, 30 + n, 300, 0.05);
  c.fillStyle = '#1f1d1a'; c.textAlign = 'center'; c.textBaseline = 'middle';
  if (n === 1) { c.font = font(h * 0.62); c.fillText('1', w / 2, h / 2 + 4); }
  else {   // stacked fraction: 1 over n
    c.font = font(h * 0.36); c.fillText('1', w / 2, h * 0.3); c.fillText(String(n), w / 2, h * 0.76);
    c.fillRect(w / 2 - h * 0.17, h * 0.52 - 3, h * 0.34, 6);
  }
}, { w: 256, h: 128, wrap: false });
/** One fraction tile: a thin colored slab, face toward +Z, origin at its center. */
export function fractionTile(n, { len = 0.9, h = 0.11, t = 0.012 } = {}) {
  const w = len / n - 0.004;
  const side = lam(new THREE.Color(TILE_COLORS[n]).multiplyScalar(0.8).getHex());
  const face = new THREE.MeshLambertMaterial({ map: tileTex(n) });
  const g = dyn('tile-' + n, box(w, h, t, side, 0, 0, 0));
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), face); f.position.z = t / 2 + 0.0008; g.add(f);
  g.userData.n = n; g.userData.w = w;
  return g;
}
/** Dashed outline where a tile goes (slot marker on the easel). */
export const slotTex = () => canvasTexture('tch-slot', (c, w, h) => {
  c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(40,60,90,0.75)'; c.lineWidth = 8; c.setLineDash([18, 12]); c.strokeRect(6, 6, w - 12, h - 12);
}, { w: 256, h: 128, wrap: false });

// ---------------------------------------------------------------- classroom paper goods
/** Morning message on the whiteboard (marker handwriting). */
export const morningMessageTex = (lines, key = 'msg') => canvasTexture('tch-board-' + key, (c, w, h) => {
  c.fillStyle = '#f6f7f4'; c.fillRect(0, 0, w, h);
  const r = rng(9); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(150,160,170,${0.03 + r() * 0.04})`; c.fillRect(r() * w, r() * h, 30 + r() * 120, 2 + r() * 5); }   // faint ghosting
  const cols = ['#24497a', '#1f1f22', '#1f1f22', '#2f6b3a', '#1f1f22', '#a3241f'];
  let y = 70;
  lines.forEach((ln, i) => {
    const big = i === 0, px = big ? 66 : 50;
    c.fillStyle = cols[i % cols.length]; c.textAlign = 'left';
    fitText(c, ln, w - 90, px, big ? 700 : 600, true);
    c.fillText(ln, 46, y); y += big ? 84 : 66;
  });
}, { w: 1024, h: 512, wrap: false });
/** Worksheet on a desk: a fraction-wall worksheet, blank, in progress, or done (and flipped). */
export const worksheetTex = (kind, seed = 1, name = '') => canvasTexture('tch-ws-' + kind + seed + name, (c, w, h) => {
  c.fillStyle = kind === 'back' ? '#efede6' : '#f7f5ee'; c.fillRect(0, 0, w, h);
  speckle(c, w, h, seed, 400, 0.04);
  if (kind === 'back') { c.fillStyle = '#5a6a86'; c.font = font(30, 700, true); c.textAlign = 'center'; c.fillText('Done! Can I have', w / 2, h * 0.42); c.fillText('a challenge?', w / 2, h * 0.52); c.strokeStyle = '#5a6a86'; c.lineWidth = 3; c.beginPath(); c.arc(w * 0.78, h * 0.66, 24, 0, 6.3); c.stroke(); return; }
  c.fillStyle = '#26272b'; c.font = font(26); c.textAlign = 'left'; c.fillText('Name:', 20, 40);
  if (kind !== 'blank') { c.font = font(26, 600, true); c.fillStyle = '#3a4a6a'; c.fillText(name || ['Lily', 'Amara', 'Ethan', 'Hana', 'Owen', 'Grace'][seed % 6], 110, 40); }
  else { c.font = font(26, 600, true); c.fillStyle = '#3a4a6a'; c.fillText('Mateo', 110, 40); }
  c.fillStyle = '#26272b'; c.font = font(24); c.fillText('Fraction Wall', 20, 82);
  const rows = [1, 2, 3, 4], x0 = 24, x1 = w - 24, bw = x1 - x0;
  const r = rng(seed * 3 + 1);
  const filled = kind === 'done' ? 4 : kind === 'work' ? 1 + Math.floor(r() * 3) : 0;
  rows.forEach((n, i) => {
    const y = 110 + i * 70;
    for (let k = 0; k < n; k++) {
      const a = x0 + bw * k / n, b = x0 + bw * (k + 1) / n;
      if (i < filled) { c.fillStyle = TILE_COLORS[n] + 'aa'; c.fillRect(a + 2, y + 2, b - a - 4, 46); }
      c.strokeStyle = '#3b3b40'; c.lineWidth = 2; c.strokeRect(a, y, b - a, 50);
      if (i < filled) { c.fillStyle = '#26272b'; c.font = font(20, 600, true); c.textAlign = 'center'; c.fillText(n === 1 ? '1' : '1/' + n, (a + b) / 2, y + 32); c.textAlign = 'left'; }
    }
  });
  if (kind === 'blank') { c.strokeStyle = 'rgba(60,70,100,0.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(60, 430); c.quadraticCurveTo(90, 410, 120, 432); c.stroke(); }   // one tentative pencil squiggle
  else { c.fillStyle = '#26272b'; c.font = font(20, 600); c.fillText('Which is bigger, 1/3 or 1/4?', 20, 420); if (kind === 'done') { c.font = font(24, 600, true); c.fillStyle = '#3a4a6a'; c.fillText('1/3! Fewer pieces = bigger pieces.', 20, 458); } }
}, { w: 256, h: 512, wrap: false });
/** A kid's "Jobs in Our Town" poster page (crayon drawing and a title). */
export const posterTex = (i) => canvasTexture('tch-poster-' + i, (c, w, h) => {
  const P = [
    ['Firefighters', 'by Zoe', '#c4453b'], ['Nurses', 'by Theo', '#4a7fb5'], ['Bakers', 'by Amara', '#d79b3d'], ['Mail Carriers', 'by Jamal', '#3d6aa1'],
    ['Farmers', 'by Sofia', '#5f9a55'], ['Bus Drivers', 'by Mateo', '#e3b941'], ['Librarians', 'by Lily', '#7a5a94'], ['Vets', 'by Hana', '#3f8a86'],
    ['Builders', 'by Owen', '#b8742f'], ['Cooks', 'by Nia', '#c2603c'], ['Teachers', 'by Kai', '#4f7a5a'], ['Mechanics', 'by Leo', '#5c6066'],
  ][i % 12];
  const r = rng(77 + i);
  c.fillStyle = '#f4f1e6'; c.fillRect(0, 0, w, h); speckle(c, w, h, i + 5, 500, 0.05);
  c.fillStyle = P[2]; c.fillRect(0, 0, w, 14); c.fillRect(0, h - 14, w, 14);
  c.fillStyle = '#26272b'; c.textAlign = 'center'; fitText(c, P[0], w - 30, 46, 700, true); c.fillText(P[0], w / 2, 66);
  // crayon scene: ground, a simple building, a smiling stick figure, a sun
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = '#5f9a55'; c.lineWidth = 10; c.beginPath(); c.moveTo(16, h * 0.74); c.lineTo(w - 16, h * 0.74 + (r() - 0.5) * 10); c.stroke();
  c.strokeStyle = P[2]; c.lineWidth = 7; c.strokeRect(w * 0.12, h * 0.42, w * 0.38, h * 0.3); c.beginPath(); c.moveTo(w * 0.1, h * 0.43); c.lineTo(w * 0.31, h * 0.3); c.lineTo(w * 0.52, h * 0.43); c.stroke();
  c.strokeStyle = '#2b2b2b'; c.lineWidth = 5; const fx = w * 0.72, fy = h * 0.5;
  c.beginPath(); c.arc(fx, fy - 40, 20, 0, 6.3); c.stroke(); c.beginPath(); c.moveTo(fx, fy - 20); c.lineTo(fx, fy + 40); c.moveTo(fx - 28, fy); c.lineTo(fx + 28, fy - 6); c.moveTo(fx, fy + 40); c.lineTo(fx - 20, fy + 76); c.moveTo(fx, fy + 40); c.lineTo(fx + 20, fy + 76); c.stroke();
  c.beginPath(); c.arc(fx, fy - 38, 10, 0.3, 2.8); c.stroke();
  c.strokeStyle = '#e3b941'; c.lineWidth = 6; c.beginPath(); c.arc(w * 0.85, h * 0.2, 22, 0, 6.3); c.stroke();
  c.fillStyle = '#3a4a6a'; c.font = font(30, 600, true); c.fillText(P[1], w / 2, h * 0.88);
}, { w: 256, h: 512, wrap: false });
/** Simple printed sign or label on light paper (power-of-two canvas). */
export const labelTex = (key, lines, { w = 512, h = 256, bg = '#f4f1e6', fg = '#26272b', accent = null, hand = false } = {}) => canvasTexture('tch-label-' + key, (c, W, H) => {
  c.fillStyle = bg; c.fillRect(0, 0, W, H); speckle(c, W, H, 3, 300, 0.04);
  if (accent) { c.fillStyle = accent; c.fillRect(0, 0, W, Math.round(H * 0.07)); }
  c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
  const n = lines.length, lh = H / (n + 0.6);
  lines.forEach((ln, i) => { const s = fitText(c, ln, W * 0.9, Math.round(lh * (i === 0 ? 0.72 : 0.55)), i === 0 ? 700 : 600, hand); void s; c.fillText(ln, W / 2, lh * (i + 0.8)); });
}, { w, h, wrap: false });

// ---------------------------------------------------------------- tweens (event-driven, no per-frame allocation)
export function tweens() {
  const list = [];
  return {
    add(dur, fn, done) { list.push({ t: 0, dur: Math.max(0.001, dur), fn, done }); },
    update(dt) {
      for (let i = 0; i < list.length; i++) {
        const w = list[i]; w.t += dt; const k = Math.min(1, w.t / w.dur);
        try { w.fn(k); } catch { w.t = w.dur; }
        if (k >= 1) { list.splice(i--, 1); if (w.done) try { w.done(); } catch { /* ignore */ } }
      }
    },
    finish() { while (list.length) { const w = list.shift(); try { w.fn(1); if (w.done) w.done(); } catch { /* ignore */ } } },
  };
}

// ---------------------------------------------------------------- people registry
/**
 * Every person is built once at load and moved between scene groups while the screen is faded.
 * Each scene's update ticks only the people currently in it.
 */
export function makeRegistry(ctx) {
  const R = { people: {}, list: [] };
  const SEATED = new Set(['sit-idle', 'type', 'read', 'steer']);
  R.add = (key, opts) => {
    const p = ctx.people.createPerson(opts);
    p.group.name = 'person-' + key;
    const e = { key, p, scene: null, base: 'idle', standing: true, seated: false };
    e.actor = {
      group: p.group,
      lookAt(v) { p.lookAt(v); },
      talk(on) { p.talk(on); },
      play(name) {
        if (name === 'talk') { if (e.standing) p.play('talk'); }
        else if (name === 'idle') R.restore(e);
        else p.play(name);
      },
    };
    R.people[key] = e; R.list.push(e);
    return e;
  };
  /** Return a person to their base activity: a clip name, or { pose, clip?, expr? }. */
  R.restore = e => {
    const b = e.base;
    if (b && typeof b === 'object') { if (b.pose) e.p.pose(b.pose); if (b.clip) e.p.play(b.clip, { fade: 0.2 }); }
    else e.p.play(b || 'idle', { fade: 0.2 });
  };
  /** Put a person in a scene group at (x, y, z) facing yaw with a base activity. */
  R.put = (key, sceneName, group, x, z, yaw = 0, base = 'idle', y = 0, expr = null) => {
    const e = R.people[key]; if (!e) return null;
    const bk = JSON.stringify(base), g0 = e.p.group;
    if (g0.parent === group && e.scene === sceneName && e.baseKey === bk && Math.abs(g0.position.x - x) + Math.abs(g0.position.z - z) + Math.abs(g0.position.y - y) < 0.01 && Math.abs(g0.rotation.y - yaw) < 0.01) {
      e.p.setExpression(expr || (base && base.expr) || e.expr0 || 'neutral'); g0.visible = true; return e;     // already there: keep the animation running
    }
    e.baseKey = bk;
    if (e.p.group.parent !== group) group.add(e.p.group);
    e.scene = sceneName;
    e.p.group.position.set(x, y, z); e.p.group.rotation.set(0, yaw, 0); e.p.group.visible = true;
    e.base = base;
    const pose = base && typeof base === 'object' ? base.pose : null;
    e.seated = pose === 'sit' || pose === 'sit-floor' || (typeof base === 'string' && SEATED.has(base));
    e.standing = !e.seated && pose !== 'crouch' && pose !== 'kneel' && pose !== 'lie';
    e.seatedFloor = pose === 'sit-floor';
    e.p.lookAt(null);
    if (pose) e.p.pose(pose);
    if (base && typeof base === 'object' && base.clip) e.p.play(base.clip, { fade: 0 });
    else if (typeof base === 'string') e.p.play(base, { fade: 0 });
    e.p.setExpression(expr || (base && base.expr) || e.expr0 || 'neutral');
    return e;
  };
  R.hide = key => { const e = R.people[key]; if (!e) return; if (e.p.group.parent) e.p.group.parent.remove(e.p.group); e.scene = null; e.baseKey = null; };
  R.cast = () => { const c = {}; for (const e of R.list) c[e.key] = e.actor; return c; };
  R.tick = (sceneName, dt, t) => { for (let i = 0; i < R.list.length; i++) { const e = R.list[i]; if (e.scene === sceneName) e.p.update(dt, t); } };
  return R;
}

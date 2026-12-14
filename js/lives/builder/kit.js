// Builder life: local helpers (lumber, framed walls, crew wrappers, the jobsite progress board, small tweens).
// Everything here is built from code at load time. Real-world scale: 1 unit = 1 m. Lumber uses true sizes
// (a 2x4 is 1-1/2 x 3-1/2 in; a precut stud is 92-5/8 in).
import * as THREE from '../../three.js';
import { canvasTexture, mergeByMaterial, makeCanvas, rng } from '../../kit/util.js';
import { mat, worldUV } from '../../kit/mats.js';

export const IN = 0.0254;
export const T2 = 1.5 * IN;            // 2x thickness
export const W4 = 3.5 * IN;            // 2x4 width
export const W6 = 5.5 * IN;            // 2x6 width
export const W10 = 9.25 * IN;          // 2x10 width
export const STUD = 92.625 * IN;       // precut stud for an 8 ft wall
export const WALL_H = STUD + 3 * T2;   // 97-1/8 in with a single bottom plate and a double top plate

const L = o => new THREE.MeshLambertMaterial(o);
const cache = new Map();
const memo = (k, f) => { let v = cache.get(k); if (!v) { v = f(); cache.set(k, v); } return v; };

// ---------------------------------------------------------------- textures and materials
function grain(c, w, h, base, seed, dark = '110,78,40', light = '240,214,160') {
  const r = rng(seed);
  c.fillStyle = base; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    const y = r() * h, a = 0.05 + r() * 0.14, lw = 0.6 + r() * 2.4;
    c.strokeStyle = `rgba(${r() < 0.55 ? dark : light},${a})`; c.lineWidth = lw;
    c.beginPath(); c.moveTo(0, y);
    for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x * 0.011 + i * 1.7) * 3 + Math.sin(x * 0.043 + i) * 1.2);
    c.stroke();
  }
  // a few knots
  for (let k = 0; k < 3; k++) {
    const x = r() * w, y = r() * h, rx = 5 + r() * 9;
    const g = c.createRadialGradient(x, y, 0, x, y, rx);
    g.addColorStop(0, 'rgba(90,58,28,0.85)'); g.addColorStop(0.6, 'rgba(120,82,42,0.45)'); g.addColorStop(1, 'rgba(120,82,42,0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(x, y, rx * 1.8, rx, 0, 0, Math.PI * 2); c.fill();
  }
}
/** Kiln-dried spruce-pine-fir framing lumber (grain runs along U). */
export const lumberMat = () => memo('spf', () => L({ vertexColors: true, map: canvasTexture('b-spf', (c, w, h) => grain(c, w, h, '#dcc08f', 31), { w: 512, h: 128 }) }));
/** Pressure-treated lumber (sill plates): greenish with incisions. */
export const treatedMat = () => memo('treated', () => L({ vertexColors: true, map: canvasTexture('b-treated', (c, w, h) => {
  grain(c, w, h, '#a9ab84', 47, '70,80,50', '200,206,170');
  c.fillStyle = 'rgba(60,70,45,0.35)'; for (let y = 10; y < h; y += 22) for (let x = (y % 44) ? 6 : 18; x < w; x += 24) c.fillRect(x, y, 6, 2);
}, { w: 512, h: 128 }) }));
export const osbMat = () => mat('osb');
export const plyMat = () => mat('plywood');
export const concreteMat = () => mat('concrete-raw', { color: '#d6d3cc' });
export const wetConcreteMat = () => memo('wet', () => new THREE.MeshPhongMaterial({ color: 0xd6d2ca, shininess: 46, specular: 0x2a2a2a, map: canvasTexture('b-wet', (c, w, h) => {
  const r = rng(77); c.fillStyle = '#9a9690'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2400; i++) { const v = r(); c.fillStyle = `rgba(${v < 0.5 ? '60,58,54' : '190,186,178'},${0.08 + r() * 0.14})`; c.beginPath(); c.arc(r() * w, r() * h, 1 + r() * 3.5, 0, 6.3); c.fill(); }
}, { size: 256 }) }));
export const smoothConcreteMat = () => memo('smoothwet', () => new THREE.MeshPhongMaterial({ color: 0xdedad3, shininess: 70, specular: 0x333333, map: canvasTexture('b-smooth', (c, w, h) => {
  const r = rng(78); c.fillStyle = '#a3a09a'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { c.strokeStyle = `rgba(255,255,255,${0.03 + r() * 0.04})`; c.lineWidth = 6 + r() * 14; c.beginPath(); const y = r() * h; c.moveTo(0, y); c.lineTo(w, y + (r() - 0.5) * 30); c.stroke(); }
}, { size: 256 }) }));
export const steelMat = () => memo('steel', () => new THREE.MeshPhongMaterial({ color: 0x8d9297, shininess: 50, specular: 0x555555 }));
export const rebarMat = () => memo('rebar', () => new THREE.MeshPhongMaterial({ color: 0x6d4a34, shininess: 18, specular: 0x222222 }));
export const darkMat = () => memo('dark', () => L({ color: 0x2b2d30 }));
export const solid = hex => memo('s' + hex, () => L({ color: hex }));
export const glossy = (hex, sh = 40) => memo('g' + hex + ':' + sh, () => new THREE.MeshPhongMaterial({ color: hex, shininess: sh, specular: 0x333333 }));
export const glow = hex => memo('glow' + hex, () => new THREE.MeshBasicMaterial({ color: hex }));

// ---------------------------------------------------------------- boards
const _col = new THREE.Color();
/**
 * One piece of lumber as a Mesh. sx, sy, sz are the box sizes (m); the grain runs along the longest axis.
 * Vertex colors darken the end grain and vary each piece a little (seeded).
 */
export function board(sx, sy, sz, { mat: m = null, seed = 1, tint = 1 } = {}) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  const ax = sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2;      // length axis
  const r = rng(seed * 131 + 7), shade = tint * (0.9 + r() * 0.16), uo = r() * 7, vo = r();
  const cols = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    const na = [nx, ny, nz][ax] > 0.5;            // end grain face
    const c = [p.getX(i), p.getY(i), p.getZ(i)];
    const along = c[ax];
    let across;
    if (na) { across = c[(ax + 1) % 3]; uv.setXY(i, uo + c[(ax + 2) % 3] * 3, vo + across * 3); }
    else { const other = [0, 1, 2].filter(k => k !== ax && [nx, ny, nz][k] < 0.5)[0]; across = c[other]; uv.setXY(i, uo + along / 1.1, vo + across / 0.12); }
    const k = na ? shade * 0.72 : shade;
    cols[i * 3] = k; cols[i * 3 + 1] = k * 0.985; cols[i * 3 + 2] = k * 0.96;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return new THREE.Mesh(g, m || lumberMat());
}
/** Add a board to `parent`: length `len` along axis 'x' | 'y' | 'z', cross-section a x b (a on the first other axis). */
export function addBoard(parent, len, axis, a, b, x, y, z, o = {}) {
  const s = axis === 'x' ? [len, a, b] : axis === 'y' ? [a, len, b] : [a, b, len];
  const m = board(s[0], s[1], s[2], o); m.position.set(x, y, z); parent.add(m); return m;
}

// ---------------------------------------------------------------- framed walls
/**
 * A framed 2x4 wall, standing, in local space: runs along +X from 0 to len (inches), bottom at y = 0,
 * wall thickness centered on z = 0 (3-1/2 in). Returns { group, studX (inches, stud centers), height }.
 * opts: { len (in), studs?: [centers in inches], doubleTop = true | [[from, to], ...] segments that get the second top plate,
 *         openings: [{ x0, x1, head = 82 (in, bottom of header), sill = null (in, top of rough sill) }],
 *         notch: { at (in), depth (fraction of 3.5 in) }, seed }
 */
export function wallFrame(o) {
  const len = o.len, g = new THREE.Group(), seed = o.seed || 1;
  let sd = seed * 10;
  const B = (lx, ly, lz, x, y, z, m) => { const mm = board(lx, ly, lz, { seed: ++sd, mat: m }); mm.position.set(x, y, z); g.add(mm); return mm; };
  const Lm = len * IN, t = T2, w = W4;
  // plates
  B(Lm, t, w, Lm / 2, t / 2, 0);                                     // bottom (sole) plate
  B(Lm, t, w, Lm / 2, t + STUD + t / 2, 0);                         // top plate
  const top2 = o.doubleTop === undefined ? true : o.doubleTop;
  const segs = top2 === true ? [[0, len]] : Array.isArray(top2) ? top2 : [];
  for (const [a, b] of segs) B((b - a) * IN, t, w, (a + b) / 2 * IN, 2 * t + STUD + t / 2, 0);
  // stud layout: 16 in on center from the start, plus the end stud
  let xs = o.studs ? o.studs.slice() : [];
  if (!o.studs) { xs.push(0.75); for (let s = 16; s < len - 1.5; s += 16) xs.push(s); xs.push(len - 0.75); }
  const ops = o.openings || [];
  const inOpening = x => ops.find(op => x > op.x0 - 1.5 - 0.75 && x < op.x1 + 1.5 + 0.75);
  const studY = t + STUD / 2;
  for (const x of xs) {
    const op = inOpening(x);
    if (!op) {
      const s = B(t, STUD, w, x * IN, studY, 0);
      if (o.notch && Math.abs(o.notch.at - x) < 0.8) notchStud(g, s, o.notch.depth, seed);
      continue;
    }
    // cripples above the header and below the sill keep the layout
    const head = op.head || 82, hh = W10;
    const topCrip = STUD - (head * IN - t) - hh;
    if (topCrip > 0.03) B(t, topCrip, w, x * IN, t + (head * IN - t) + hh + topCrip / 2, 0);
    if (op.sill) { const bc = op.sill * IN - t - t; if (bc > 0.03) B(t, bc, w, x * IN, t + bc / 2, 0); }
  }
  for (const op of ops) {
    const head = (op.head || 82) * IN, x0 = op.x0 * IN, x1 = op.x1 * IN;
    // king studs (full height), jack studs (under the header)
    B(t, STUD, w, x0 - t * 1.5, studY, 0); B(t, STUD, w, x1 + t * 1.5, studY, 0);
    B(t, head - t, w, x0 - t / 2, t + (head - t) / 2, 0); B(t, head - t, w, x1 + t / 2, t + (head - t) / 2, 0);
    // header: two 2x10 on edge with a spacer = 3-1/2 in thick
    B(x1 - x0 + 2 * t, W10, w, (x0 + x1) / 2, head + W10 / 2, 0);
    if (op.sill) { const sy = op.sill * IN; B(x1 - x0, t, w, (x0 + x1) / 2, sy - t / 2, 0); }
  }
  return { group: g, studX: xs, height: WALL_H, len: Lm };
}
function notchStud(g, s, depth, seed) {
  // carve a notch: replace the stud's middle with a thinner piece (the notch faces the wall's -Z side)
  const p = s.position, d = W4 * depth, ny = 1.05, nh = 0.16;
  g.remove(s);
  const lo = ny - nh / 2 - T2, hi = STUD - (ny - T2) - nh / 2;
  const a = board(T2, lo, W4, { seed }); a.position.set(p.x, T2 + lo / 2, 0); g.add(a);
  const b = board(T2, hi, W4, { seed: seed + 1 }); b.position.set(p.x, ny + nh / 2 + hi / 2, 0); g.add(b);
  const c = board(T2, nh, W4 - d, { seed: seed + 2 }); c.position.set(p.x, ny, d / 2); g.add(c);
}
/** Merge a group's meshes by material and flag the result as one moving/toggled unit. */
export function bake(g, name) { const m = mergeByMaterial(g); m.name = name || g.name || 'baked'; m.userData.dynamic = true; return m; }

// ---------------------------------------------------------------- crew wrapper
/**
 * Wrap a people-kit person so the engine's cast calls (`play('talk' | 'idle')`, `talk`, `lookAt`) keep the
 * person's own working clip: after a line they go back to `base` (hammering, listening...), not a stock idle.
 * The scene updates the person (see scenePeople); the wrapper has no `update`, so the engine never double-updates.
 */
export function crew(p, { base = 'idle', talkClip = 'talk', name } = {}) {
  const a = {
    person: p, name: name || p.name, base, talkClip,
    // `person` can be swapped (for example to an off-duty outfit); every call uses the current one
    lookAt(v) { try { a.person.lookAt(v); } catch { /* optional */ } },
    play(n) { const q = a.person; if (n === 'idle') q.play(a.base); else if (n === 'talk') q.play(a.talkClip); else q.play(n); },
    talk(on) { a.person.talk(!!on); },
    setBase(n, talkClip) { a.base = n; if (talkClip) a.talkClip = talkClip; a.person.play(n); },
    place(parent, x, z, ry = 0, y = 0) { const g = a.person.group; parent.add(g); g.position.set(x, y, z); g.rotation.set(0, ry, 0); return a; }
  };
  return a;
}
/** yaw (around +Y) so an object facing +Z looks from (x,z) toward (tx,tz). */
export const faceTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

// ---------------------------------------------------------------- progress board
export const STAGES = [
  { id: 'permit', label: 'Plans and permit', when: 'Before work' },
  { id: 'stake', label: 'Stake and square the lot', when: 'Week 1' },
  { id: 'dig', label: 'Excavation', when: 'Week 1' },
  { id: 'footing', label: 'Footings poured', when: 'Week 2' },
  { id: 'walls', label: 'Foundation walls and curing', when: 'Weeks 2-3' },
  { id: 'deck', label: 'Sill plates and floor deck', when: 'Week 3' },
  { id: 'frame', label: 'Wall framing', when: 'Week 4' },
  { id: 'raise', label: 'Walls raised and braced', when: 'Weeks 4-5' },
  { id: 'inspect', label: 'Framing inspection', when: 'Week 5' },
  { id: 'dry', label: 'Weather tight for the storm', when: 'Week 5' },
  { id: 'rough', label: 'Rough-ins: plumbing, electric, HVAC', when: 'Next' },
];
/** The jobsite board: one canvas texture shared by every board mesh; redrawn only when a stage completes. */
export function progressBoard() {
  const W = 1024, H = 640, c = makeCanvas(W, H), x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xeeeeee });
  const done = new Set(['permit']);
  const F = (px, w = 600) => `${w} ${px}px system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
  const draw = () => {
    x.fillStyle = '#f4f2ec'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#2c3a48'; x.fillRect(0, 0, W, 92);
    x.fillStyle = '#f4f2ec'; x.font = F(46, 760); x.textBaseline = 'middle'; x.fillText('LOT 14  BUILD PROGRESS', 34, 48);
    x.font = F(30, 600); x.textAlign = 'right'; x.fillStyle = '#e8b04a'; x.fillText(`Level ${done.size - 1}`, W - 34, 48); x.textAlign = 'left';
    const n = STAGES.length, top = 112, rowH = (H - top - 16) / n;
    let cur = STAGES.findIndex(s => !done.has(s.id));
    STAGES.forEach((s, i) => {
      const y = top + i * rowH + rowH / 2, ok = done.has(s.id), now = i === cur;
      if (now) { x.fillStyle = 'rgba(232,176,74,0.28)'; x.fillRect(18, y - rowH / 2 + 2, W - 36, rowH - 4); }
      x.lineWidth = 4; x.strokeStyle = ok ? '#3d7a4e' : '#8b8f94';
      x.beginPath(); x.arc(52, y, 15, 0, Math.PI * 2);
      if (ok) { x.fillStyle = '#3d7a4e'; x.fill(); x.strokeStyle = '#f4f2ec'; x.lineWidth = 5; x.beginPath(); x.moveTo(44, y); x.lineTo(50, y + 7); x.lineTo(61, y - 7); x.stroke(); } else x.stroke();
      x.fillStyle = ok ? '#2f4a3a' : now ? '#1f2a36' : '#5d636a';
      x.font = F(33, ok || now ? 680 : 560); x.fillText(s.label, 86, y + 1);
      x.textAlign = 'right'; x.font = F(27, 560); x.fillStyle = '#6d6a62'; x.fillText(s.when, W - 34, y + 1); x.textAlign = 'left';
    });
    tex.needsUpdate = true;
  };
  draw();
  return {
    material, done,
    complete(id) { if (done.has(id)) return false; done.add(id); draw(); return true; },
    reset(ids) { done.clear(); done.add('permit'); for (const i of ids || []) done.add(i); draw(); },
    level: () => done.size - 1,
    label: id => (STAGES.find(s => s.id === id) || {}).label || id,
    /** a board mesh: w x h meters, origin at its center, facing +Z */
    mesh(w = 1.2, h = 0.75) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material); m.userData.dynamic = true; return m; }
  };
}

// ---------------------------------------------------------------- tiny tween list (driven by scene updates)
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

/** Painted sign texture as a plane (letters sized for reading). */
export function signPlane(key, lines, w, h, { bg = '#f4f2ea', fg = '#22313f', bar = '#c8962e', px = 64 } = {}) {
  const t = canvasTexture('b-sign-' + key, (c, cw, ch) => {
    c.fillStyle = bg; c.fillRect(0, 0, cw, ch);
    if (bar) { c.fillStyle = bar; c.fillRect(0, 0, cw, ch * 0.08); c.fillRect(0, ch * 0.92, cw, ch * 0.08); }
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    lines.forEach((ln, i) => { c.font = `${i === 0 ? 760 : 600} ${i === 0 ? px : px * 0.72}px system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`; c.fillText(ln, cw / 2, ch * (lines.length === 1 ? 0.5 : 0.3 + i * (0.5 / Math.max(1, lines.length - 1)))); });
  }, { w: 1024, h: 2 ** Math.max(6, Math.min(10, Math.round(Math.log2(1024 * h / w)))), wrap: false });   // power of two, so WebGL1 needs no resize
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: 0xe8e8e8 }));
}
export { worldUV };

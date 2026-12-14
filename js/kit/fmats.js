// MyLifeVR furniture/prop materials. All textures are drawn by code (canvas), cached, and shared.
// Design: a handful of neutral, tileable textures that are tinted per part with vertex colors,
// so an entire furnished room collapses into roughly a dozen draw calls after mergeByMaterial().
import * as THREE from '../three.js';
import { canvasTexture, rng, blobShadow } from './util.js';

const memo = new Map();
function lazy(key, make) { let v = memo.get(key); if (!v) { v = make(); v.name = key; memo.set(key, v); } return v; }

// ---------- canvas helpers ----------
function grain(c, w, h, amt, R, mono = true) {
  const im = c.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (R() - 0.5) * amt;
    if (mono) { d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    else { d[i] += n; d[i + 1] += (R() - 0.5) * amt; d[i + 2] += (R() - 0.5) * amt; }
  }
  c.putImageData(im, 0, 0);
}
export function rrPath(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arcTo(x + w, y, x + w, y + r, r);
  c.lineTo(x + w, y + h - r); c.arcTo(x + w, y + h, x + w - r, y + h, r);
  c.lineTo(x + r, y + h); c.arcTo(x, y + h, x, y + h - r, r);
  c.lineTo(x, y + r); c.arcTo(x, y, x + r, y, r); c.closePath();
}

// ---------- tileable neutral textures (tinted by vertex color) ----------
function drawWood(c, w, h) {
  const R = rng(11);
  c.fillStyle = '#ebe6de'; c.fillRect(0, 0, w, h);
  // broad tone bands
  for (let i = 0; i < 14; i++) {
    const y = R() * h, bh = 10 + R() * 50;
    c.fillStyle = `rgba(${120 + R() * 40 | 0},${95 + R() * 30 | 0},${70 + R() * 20 | 0},${0.04 + R() * 0.07})`;
    for (const oy of [-h, 0, h]) c.fillRect(0, y + oy, w, bh);
  }
  // long grain lines (integer wave counts keep it tileable)
  for (let i = 0; i < 190; i++) {
    const y = R() * h, amp = 1 + R() * 5, ph = R() * 6.283, f = 1 + (R() * 2 | 0), f2 = 3 + (R() * 3 | 0);
    c.strokeStyle = `rgba(${70 + R() * 50 | 0},${50 + R() * 35 | 0},${30 + R() * 25 | 0},${0.05 + R() * 0.16})`;
    c.lineWidth = 0.5 + R() * 1.6;
    for (const oy of [-h, 0, h]) {
      c.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const t = x / w * 6.283, yy = y + oy + Math.sin(t * f + ph) * amp + Math.sin(t * f2 + ph * 2) * amp * 0.3;
        if (x === 0) c.moveTo(x, yy); else c.lineTo(x, yy);
      }
      c.stroke();
    }
  }
  // pores
  for (let i = 0; i < 1400; i++) {
    c.fillStyle = `rgba(60,40,25,${0.05 + R() * 0.12})`;
    c.fillRect(R() * w, R() * h, 3 + R() * 9, 1);
  }
  grain(c, w, h, 9, R);
}
function drawFabric(c, w, h) {
  const R = rng(23);
  c.fillStyle = '#dedede'; c.fillRect(0, 0, w, h);
  const s = 3;
  for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
    const over = ((x / s + y / s) & 1) === 0;
    const v = (over ? 234 : 186) + (R() - 0.5) * 44;
    c.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`;
    if (over) c.fillRect(x, y + 0.5, s, s - 1); else c.fillRect(x + 0.5, y, s - 1, s);
  }
  // heathered flecks and slubs
  for (let i = 0; i < 1500; i++) { c.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '70,70,70'},${0.08 + R() * 0.16})`; c.fillRect(R() * w, R() * h, 2 + R() * 3, 2 + R() * 2); }
  for (let i = 0; i < 260; i++) {
    c.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '80,80,80'},${0.06 + R() * 0.12})`;
    if (R() < 0.5) c.fillRect(R() * w, R() * h, 8 + R() * 30, 1.5); else c.fillRect(R() * w, R() * h, 1.5, 8 + R() * 30);
  }
  // soft tonal mottling (wrapped so it tiles)
  for (let i = 0; i < 26; i++) {
    const x = R() * w, y = R() * h, r = 24 + R() * 50, a = 0.03 + R() * 0.05, k = R() < 0.5 ? '255,255,255' : '90,90,90';
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); g.addColorStop(0, `rgba(${k},${a})`); g.addColorStop(1, `rgba(${k},0)`);
      c.fillStyle = g; c.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  grain(c, w, h, 16, R);
}
function drawLeather(c, w, h) {
  const R = rng(37);
  c.fillStyle = '#e4e4e4'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) {
    const x = R() * w, y = R() * h, r = 20 + R() * 60;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    const a = 0.05 + R() * 0.06, k = R() < 0.5 ? '255,255,255' : '120,120,120';
    g.addColorStop(0, `rgba(${k},${a})`); g.addColorStop(1, `rgba(${k},0)`);
    c.fillStyle = g;
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { c.setTransform(1, 0, 0, 1, ox, oy); c.fillRect(x - r, y - r, r * 2, r * 2); }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
  for (let i = 0; i < 900; i++) {
    const x = R() * w, y = R() * h, a = R() * 6.283, l = 3 + R() * 10;
    c.strokeStyle = `rgba(70,70,70,${0.06 + R() * 0.14})`; c.lineWidth = 0.7;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (R() - 0.5) * 4, y + Math.sin(a) * l * 0.5 + (R() - 0.5) * 4, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
  }
  grain(c, w, h, 12, R);
}
function drawBrushed(c, w, h) {
  const R = rng(41);
  c.fillStyle = '#e3e5e7'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y++) {
    const v = R();
    c.fillStyle = v < 0.5 ? `rgba(255,255,255,${v * 0.3})` : `rgba(70,75,80,${(v - 0.5) * 0.28})`;
    c.fillRect(0, y, w, 1);
  }
  for (let i = 0; i < 500; i++) {
    c.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '60,60,64'},${0.05 + R() * 0.12})`;
    const x = R() * w, l = 20 + R() * 120, y = R() * h;
    c.fillRect(x, y, l, 1); if (x + l > w) c.fillRect(0, y, x + l - w, 1);
  }
}
function drawStone(c, w, h) {
  const R = rng(53);
  c.fillStyle = '#dcdcdc'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) {
    const v = R();
    const k = v < 0.45 ? '40,40,44' : v < 0.8 ? '255,255,255' : '120,112,104';
    c.fillStyle = `rgba(${k},${0.1 + R() * 0.35})`;
    const s = 0.8 + R() * R() * 4.5;
    c.beginPath(); c.arc(R() * w, R() * h, s, 0, 6.283); c.fill();
  }
  grain(c, w, h, 16, R);
}
function drawRough(c, w, h) {
  const R = rng(67);
  c.fillStyle = '#e6e6e6'; c.fillRect(0, 0, w, h);
  grain(c, w, h, 30, R);
  for (let i = 0; i < 600; i++) { c.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '80,80,80'},${0.04 + R() * 0.08})`; c.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
}

const T = {
  get wood() { return canvasTexture('f-wood', drawWood, { size: 512 }); },
  get fabric() { return canvasTexture('f-fabric', drawFabric, { size: 256 }); },
  get leather() { return canvasTexture('f-leather', drawLeather, { size: 256 }); },
  get brushed() { return canvasTexture('f-brushed', drawBrushed, { size: 256 }); },
  get stone() { return canvasTexture('f-stone', drawStone, { size: 256 }); },
  get rough() { return canvasTexture('f-rough', drawRough, { size: 128 }); },
};

// ---------- atlases ----------
function makeAtlas(key, size) {
  const items = [], map = {};
  let packed = false;
  function pack() {
    if (packed) return; packed = true;
    const list = items.slice().sort((a, b) => b.h - a.h || b.w - a.w);
    let x = 0, y = 0, rowH = 0;
    for (const it of list) {
      if (x + it.w > size) { x = 0; y += rowH; rowH = 0; }
      it.x = x; it.y = y; x += it.w; rowH = Math.max(rowH, it.h);
      if (y + it.h > size) console.warn('atlas overflow', key, it.name);
      const p = 1.5;
      map[it.name] = [(it.x + p) / size, 1 - (it.y + it.h - p) / size, (it.x + it.w - p) / size, 1 - (it.y + p) / size];
    }
  }
  return {
    reg(name, w, h, draw) { items.push({ name, w, h, draw }); },
    /** [u0, v0, u1, v1] of a named cell */
    region(name) { pack(); const r = map[name]; if (!r) throw new Error('no atlas cell ' + name); return r; },
    get tex() {
      pack();
      return canvasTexture(key, c => {
        c.fillStyle = '#888'; c.fillRect(0, 0, size, size);
        for (const it of items) {
          c.save(); c.translate(it.x, it.y); c.beginPath(); c.rect(0, 0, it.w, it.h); c.clip();
          it.draw(c, it.w, it.h); c.restore();
        }
      }, { size, wrap: false });
    },
  };
}
export const decalAtlas = makeAtlas('f-decal', 1024);
export const artAtlas = makeAtlas('f-art', 1024);

// ---------- materials ----------
const VC = { vertexColors: true };
export const M = {
  get wood() { return lazy('f-wood', () => new THREE.MeshLambertMaterial({ map: T.wood, ...VC })); },
  get fabric() { return lazy('f-fabric', () => new THREE.MeshLambertMaterial({ map: T.fabric, ...VC })); },
  get leather() { return lazy('f-leather', () => new THREE.MeshPhongMaterial({ map: T.leather, specular: 0x2a2a2a, shininess: 22, ...VC })); },
  get metal() { return lazy('f-metal', () => new THREE.MeshPhongMaterial({ map: T.brushed, specular: 0x777777, shininess: 48, ...VC })); },
  get chrome() { return lazy('f-chrome', () => new THREE.MeshPhongMaterial({ specular: 0xffffff, shininess: 140, ...VC })); },
  get paint() { return lazy('f-paint', () => new THREE.MeshLambertMaterial({ ...VC })); },
  get gloss() { return lazy('f-gloss', () => new THREE.MeshPhongMaterial({ specular: 0x3a3a3a, shininess: 60, ...VC })); },
  get rough() { return lazy('f-rough', () => new THREE.MeshLambertMaterial({ map: T.rough, ...VC })); },
  get stone() { return lazy('f-stone', () => new THREE.MeshPhongMaterial({ map: T.stone, specular: 0x333333, shininess: 50, ...VC })); },
  get leaf() { return lazy('f-leaf', () => new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...VC })); },
  get glass() { return lazy('f-glass', () => new THREE.MeshPhongMaterial({ color: 0xcfe0e4, specular: 0xffffff, shininess: 120, transparent: true, opacity: 0.28, depthWrite: false, ...VC })); },
  get glow() { return lazy('f-glow', () => new THREE.MeshBasicMaterial({ ...VC })); },
  get decal() { return lazy('f-decal', () => new THREE.MeshLambertMaterial({ map: decalAtlas.tex, ...VC })); },
  get decalGlow() { return lazy('f-decal-glow', () => new THREE.MeshBasicMaterial({ map: decalAtlas.tex, ...VC })); },
  get art() { return lazy('f-art', () => new THREE.MeshLambertMaterial({ map: artAtlas.tex, ...VC })); },
};

/** Material for a caller-supplied screen/board texture (unlit when emissive). Cached per texture. */
export function screenMat(tex, emissive = true) {
  return lazy('f-screen-' + tex.uuid + (emissive ? 'e' : 'l'), () => emissive ? new THREE.MeshBasicMaterial({ map: tex, ...VC }) : new THREE.MeshLambertMaterial({ map: tex, ...VC }));
}
/** One-off textured Lambert material from a draw function (rugs, globe, pegboard). Cached by key. */
export function texMat(key, draw, opts = {}) {
  return lazy('f-tex-' + key, () => new THREE.MeshLambertMaterial({ map: canvasTexture('f-tex-' + key, draw, opts), ...VC }));
}

// shared contact-shadow materials (one draw call for every shadow in a merged room)
function drawRectShadow(c, w, h) {
  c.clearRect(0, 0, w, h);
  const n = 22;
  for (let i = 0; i < n; i++) {
    const t = i / n, inset = t * w * 0.3;
    c.fillStyle = `rgba(0,0,0,${0.035 + t * 0.07})`;
    rrPath(c, inset, inset, w - inset * 2, h - inset * 2, w * 0.3 * (1 - t * 0.6)); c.fill();
  }
}
export function shadow(rx, rz, kind = 'rect', y = 0.012) {
  const m = blobShadow(rx, rz, 0.38);
  if (kind === 'rect') {
    m.material = lazy('f-shadow-rect', () => {
      const mat = m.material.clone();
      mat.map = canvasTexture('f-shadow-rect', drawRectShadow, { size: 128, wrap: false, srgb: false });
      mat.opacity = 0.5;
      return mat;
    });
  } else m.material = lazy('f-shadow-round', () => m.material.clone());
  m.position.y = y;
  return m;
}

// ---------- specs: { m: material, c: tint hex, uv: [meters per tile u, v], env: fake-reflection amount } ----------
const spec = (m, c, uv, env) => ({ m, c, uv, env });
export const WOODS = { oak: 0xc9a06a, walnut: 0x70482c, pine: 0xe0be88, maple: 0xdcc096, cherry: 0x93502f, espresso: 0x3d2b21, white: 0xf0ece4, gray: 0x8f8a82, black: 0x2c2927, barn: 0x7d6a55, ply: 0xd9bd8e, honey: 0xb9813e, teak: 0x9a6a3c };
export const FABRICS = { gray: 0x90949a, charcoal: 0x4c4f55, beige: 0xcdbd9f, navy: 0x35445f, sage: 0x82927a, rust: 0xa55d3e, cream: 0xe8e0cf, teal: 0x41747a, brown: 0x72563f, blue: 0x5d7a9a, white: 0xf3f1ea, red: 0x8f3d36, olive: 0x70714a, mustard: 0xc49a3c, plum: 0x64445a, black: 0x242528, green: 0x3f6b4a, pink: 0xd8a9a6, sky: 0x9dbfd6 };
export const LEATHERS = { brown: 0x6d4128, black: 0x282421, tan: 0xad7841, oxblood: 0x5e2622, cream: 0xd9ccb4, gray: 0x6b6d70, blue: 0x2f4763, green: 0x33503f, white: 0xe8e6e0 };
export const METALS = { steel: 0xcdd1d5, dark: 0x54585c, black: 0x232426, brass: 0xc09c52, copper: 0xb5714a, iron: 0x58534f, gold: 0xc9a24a, red: 0xa3241f, blue: 0x2c4a73, green: 0x35583f, gray: 0x8a8e92, white: 0xe9eaeb, yellow: 0xd9a514, orange: 0xd0641c };
export const STONES = { granite: 0x8d8a86, black: 0x3a3a3c, white: 0xecebe6, quartz: 0xddd8ce, butcher: 0xc9a06a, laminate: 0xcfc8b8, concrete: 0xa9a7a2, marble: 0xe6e4df, soap: 0x565c5a };
const hexOf = (table, v, d) => (typeof v === 'number' ? v : table[v] ?? table[d]);
export const wood = (v = 'oak') => spec(M.wood, hexOf(WOODS, v, 'oak'), [0.9, 0.45]);
export const fabric = (v = 'gray') => spec(M.fabric, hexOf(FABRICS, v, 'gray'), [0.3, 0.3]);
export const leather = (v = 'brown') => spec(M.leather, hexOf(LEATHERS, v, 'brown'), [0.45, 0.45]);
export const metal = (v = 'steel') => spec(M.metal, hexOf(METALS, v, 'steel'), [0.5, 0.5], 0.45);
export const chrome = (v = 0xe6e9ec) => spec(M.chrome, v, null, 1);
export const paint = (v = 0xf2f0ea) => spec(M.paint, v, null);
export const gloss = (v = 0xf4f4f2) => spec(M.gloss, v, null);
export const rough = (v = 0x808080) => spec(M.rough, v, [0.12, 0.12]);
export const stone = (v = 'granite') => (v === 'butcher' ? spec(M.wood, WOODS.oak, [0.9, 0.2]) : spec(M.stone, hexOf(STONES, v, 'granite'), [0.35, 0.35]));
export const leaf = (v = 0x3f6a3a) => spec(M.leaf, v, null);
export const glow = (v = 0xfff2d8) => spec(M.glow, v, null);
export const glass = (v = 0xffffff) => spec(M.glass, v, null);
export const any = (m, c = 0xffffff) => spec(m, c, null);

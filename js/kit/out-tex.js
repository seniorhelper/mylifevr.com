// MyLifeVR outdoor kit: procedural textures and the materials that use them (all painted by code, cached).
import * as THREE from '../three.js';
import { canvasTexture } from './util.js';
import { rng, clamp, lerp, fbm, field, pixTex, wrapAt, alphaTex, dataTex, s2l, cmat, tmat, css } from './out-core.js';

// ------------------------------------------------------------ generic noise-painted surface
function noiseTex(key, size, tile, P) {
  return pixTex(key, size, (d, w, h) => {
    const seed = P.seed || 1, f1 = fbm(w, P.cells || 4, P.oct || 5, seed), f2 = fbm(w, P.rcells || 16, 4, seed + 50), r = rng(seed + 99);
    const lo = P.lo, hi = P.hi, k = P.relief || 0, sp = P.speck || 0, ct = P.contrast || 1.8;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const f = clamp((f1[i] - 0.5) * ct + 0.5, 0, 1);
      let sh = 1;
      if (k) sh += k * ((f2[i] - f2[y * w + ((x + 1) % w)]) + (f2[i] - f2[((y + 1) % h) * w + x])) * w / 16;
      if (sp) sh *= 1 + sp * (r() - 0.5);
      if (P.mod) sh *= P.mod(x / w, y / h, f2[i], f);
      const j = i * 4;
      d[j] = clamp((lo[0] + (hi[0] - lo[0]) * f) * sh, 0, 255); d[j + 1] = clamp((lo[1] + (hi[1] - lo[1]) * f) * sh, 0, 255);
      d[j + 2] = clamp((lo[2] + (hi[2] - lo[2]) * f) * sh, 0, 255); d[j + 3] = 255;
    }
  }, { repeat: [1 / tile, 1 / (P.tileV || tile)], after: P.after, aniso: 8 });
}
/** Multiply fine per-pixel noise into what is already drawn on a canvas. */
function grain(ctx, w, h, amt, seed = 5, low = 0) {
  const img = ctx.getImageData(0, 0, w, h), d = img.data, r = rng(seed), f = low ? fbm(w, 6, 4, seed) : null;
  for (let i = 0; i < d.length; i += 4) {
    let k = 1 + amt * (r() - 0.5);
    if (f) k *= 1 + low * (f[(i >> 2) % f.length] - 0.5);
    d[i] = clamp(d[i] * k, 0, 255); d[i + 1] = clamp(d[i + 1] * k, 0, 255); d[i + 2] = clamp(d[i + 2] * k, 0, 255);
  }
  ctx.putImageData(img, 0, 0);
}
function blades(n, cols, len, seed) {
  return (c, w, h) => {
    const r = rng(seed);
    c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = r() * w, y = r() * h, l = len * (0.5 + r()), a = -Math.PI / 2 + (r() - 0.5) * 1.5, col = cols[(r() * cols.length) | 0];
      c.strokeStyle = col; c.lineWidth = 0.8 + r() * 0.9; c.globalAlpha = 0.5 + r() * 0.5;
      wrapAt(w, h, x, y, len * 2, (px, py) => { c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + Math.cos(a) * l * 0.5 + (r() - 0.5) * 2, py + Math.sin(a) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l); c.stroke(); });
    }
    c.globalAlpha = 1;
  };
}
function stones(n, cols, rmin, rmax, seed) {
  return (c, w, h) => {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = r() * w, y = r() * h, rad = rmin + (rmax - rmin) * r() * r(), ang = r() * 3.14, sq = 0.6 + r() * 0.4, col = cols[(r() * cols.length) | 0], k = 0.8 + r() * 0.4;
      wrapAt(w, h, x, y, rmax * 2, (px, py) => {
        c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(px + rad * 0.25, py + rad * 0.3, rad, rad * sq, ang, 0, 6.3); c.fill();
        c.fillStyle = css(col, k); c.beginPath(); c.ellipse(px, py, rad, rad * sq, ang, 0, 6.3); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.16)'; c.beginPath(); c.ellipse(px - rad * 0.25, py - rad * 0.25, rad * 0.5, rad * sq * 0.4, ang, 0, 6.3); c.fill();
      });
    }
  };
}

// ------------------------------------------------------------ ground
export const GROUND_TILE = { lawn: 3, 'dry-grass': 3.4, pasture: 4.2, dirt: 3.2, gravel: 2.2, asphalt: 3.6, concrete: 3, sand: 3.4, snow: 5 };
export const GROUND_AVG = { lawn: 0x55793a, 'dry-grass': 0xa3925c, pasture: 0x6c8442, dirt: 0x7a5f45, gravel: 0x908a80, asphalt: 0x47484a, concrete: 0x9fa09e, sand: 0xcdb98c, snow: 0xe6ecf2 };
const groundTexFns = {
  lawn: () => noiseTex('o-g-lawn', 512, GROUND_TILE.lawn, { lo: [58, 88, 42], hi: [100, 132, 66], cells: 5, speck: 0.26, relief: 0.3, seed: 11,
    after: blades(9000, ['#7fa650', '#5e8a3a', '#466f2b', '#8fb060', '#3d6327', '#6c9444'], 9, 12) }),
  'dry-grass': () => noiseTex('o-g-dry', 512, GROUND_TILE['dry-grass'], { lo: [128, 112, 66], hi: [186, 168, 108], cells: 5, speck: 0.26, relief: 0.3, seed: 21,
    after: blades(8000, ['#c9b77a', '#a8965c', '#d8c890', '#8f8a52', '#7d8648', '#b9a468'], 11, 22) }),
  pasture: () => noiseTex('o-g-pasture', 512, GROUND_TILE.pasture, { lo: [70, 100, 44], hi: [140, 148, 78], cells: 4, speck: 0.26, relief: 0.3, seed: 31,
    after: blades(8500, ['#86a552', '#6c8f3f', '#a9b06a', '#55782f', '#96a85c', '#bdb878'], 12, 32) }),
  dirt: () => noiseTex('o-g-dirt', 512, GROUND_TILE.dirt, { lo: [96, 72, 50], hi: [150, 120, 88], cells: 4, speck: 0.16, relief: 0.32, rcells: 24, seed: 41, contrast: 1.4,
    after: stones(260, [0x8a7a68, 0x6d5d4c, 0xa39480, 0x77695a], 1.2, 4.5, 42) }),
  gravel: () => noiseTex('o-g-gravel', 512, GROUND_TILE.gravel, { lo: [104, 98, 90], hi: [136, 130, 120], cells: 5, speck: 0.3, seed: 51,
    after: stones(5200, [0x9a948a, 0x7f7a72, 0xb3ada2, 0x6c665e, 0xa8998a, 0x8d8f92], 2.2, 6.5, 52) }),
  asphalt: () => noiseTex('o-g-asphalt', 512, GROUND_TILE.asphalt, { lo: [62, 63, 65], hi: [80, 80, 81], cells: 4, speck: 0.2, relief: 0.07, rcells: 32, seed: 61, contrast: 1.3,
    after: (c, w, h) => { const r = rng(62); for (let i = 0; i < 2600; i++) { const g = 105 + r() * 70; c.fillStyle = `rgba(${g},${g},${g - 6},${0.35 + r() * 0.4})`; c.fillRect(r() * w, r() * h, 1 + r() * 1.4, 1 + r() * 1.4); } } }),
  concrete: () => noiseTex('o-g-concrete', 512, GROUND_TILE.concrete, { lo: [138, 140, 139], hi: [176, 177, 175], cells: 3, speck: 0.08, relief: 0.05, rcells: 40, seed: 71, contrast: 1.3,
    after: (c, w, h) => { const r = rng(72); for (let i = 0; i < 900; i++) { const g = 110 + r() * 50; c.fillStyle = `rgba(${g},${g},${g},${0.25 + r() * 0.3})`; c.fillRect(r() * w, r() * h, 1 + r(), 1 + r()); } } }),
  sand: () => noiseTex('o-g-sand', 512, GROUND_TILE.sand, { lo: [190, 170, 124], hi: [226, 208, 164], cells: 3, speck: 0.1, relief: 0.1, seed: 81, contrast: 1.3,
    mod: (u, v, n) => 1 + 0.07 * Math.sin((v * 22 + n * 5 + Math.sin(u * 6.283) * 0.6) * 6.283) }),
  snow: () => noiseTex('o-g-snow', 512, GROUND_TILE.snow, { lo: [226, 232, 243], hi: [248, 250, 253], cells: 3, speck: 0.03, relief: 0.12, rcells: 8, seed: 91, contrast: 1.2 }),
};
/** Tileable ground texture by type (repeat is preset in 1/meters; use UVs in meters). */
export function groundTex(type) { return (groundTexFns[type] || groundTexFns.lawn)(); }
export const groundMat = type => tmat('o-ground-' + type, () => groundTex(type));
/** Polygon-offset decal variant of a ground material (roads/paths lying on other ground). */
export const groundDecalMat = (type, level = 1) => cmat('o-ground-' + type + '-d' + level, () => {
  const m = new THREE.MeshLambertMaterial({ map: groundTex(type), vertexColors: true, polygonOffset: true, polygonOffsetFactor: -level, polygonOffsetUnits: -level * 2 });
  m.userData.ro = 0; return m;
});
/** Soft-edged strip material: texture alpha fades at the U edges (dirt paths, worn patches). uv: u 0..1 across, v meters along. */
export const softStripMat = type => cmat('o-strip-' + type, () => {
  const img = groundTex(type).image, tile = GROUND_TILE[type];
  const t = dataTex('o-strip-' + type, 512, 512, (d, w, h) => {
    const src = img.getContext('2d').getImageData(0, 0, w, h).data, f = fbm(w, 6, 4, 5);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / (w - 1), e = Math.min(u, 1 - u) * 2, n = f[y * w + x] - 0.5, i = (y * w + x) * 4;
      d[i] = s2l(src[i]); d[i + 1] = s2l(src[i + 1]); d[i + 2] = s2l(src[i + 2]);
      d[i + 3] = 255 * clamp((e - 0.14 + n * 0.4) * 4, 0, 1);
    }
  }, { repeat: [1, 1 / tile], aniso: 4 });
  t.wrapS = THREE.ClampToEdgeWrapping;
  const m = new THREE.MeshLambertMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  m.userData.ro = 1; return m;
});
/** Road paint (lines, crosswalks, apron markings): worn white/yellow, tinted by vertex color. */
export const markMat = () => cmat('o-mark', () => {
  const t = dataTex('o-mark', 128, 128, (d, w, h) => {
    const f = fbm(w, 8, 4, 7), r = rng(8);
    for (let i = 0; i < w * h; i++) { const a = clamp((f[i] - 0.22) * 5, 0, 1) * (r() < 0.06 ? 0.4 : 1), g = s2l(215 + r() * 30); d[i * 4] = g; d[i * 4 + 1] = g; d[i * 4 + 2] = g; d[i * 4 + 3] = 255 * (0.45 + 0.5 * a); }
  }, { repeat: [0.8, 0.8] });
  const m = new THREE.MeshLambertMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 });
  m.userData.ro = 2; return m;
});
/** Still water / puddle: dark glossy sheet with soft edge. */
export const puddleMat = () => cmat('o-puddle', () => {
  const t = dataTex('o-puddle', 128, 128, (d, w, h) => {
    const f = fbm(w, 3, 4, 13);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = x / w - 0.5, dy = y / h - 0.5, rr = Math.hypot(dx, dy) * 2 + (f[y * w + x] - 0.5) * 0.7, a = clamp((0.8 - rr) * 6, 0, 1), i = (y * w + x) * 4;
      d[i] = 14; d[i + 1] = 20; d[i + 2] = 30; d[i + 3] = 255 * a * 0.8;
    }
  }, { wrap: false });
  const m = new THREE.MeshPhongMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, shininess: 120, specular: 0x8899aa, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 });
  m.userData.ro = 2; return m;
});

// ------------------------------------------------------------ building surfaces (light neutral, tinted by vertex color)
function boards(key, size, tileU, tileV, n, vertical, P = {}) {
  return canvasTexture(key, (c, w, h) => {
    const r = rng(P.seed || 3), bw = (vertical ? w : h) / n;
    for (let i = 0; i < n; i++) {
      const k = 0.86 + r() * 0.14, base = P.base || 0xd8d4cc;
      if (vertical) {
        c.fillStyle = css(base, k); c.fillRect(i * bw, 0, bw, h);
        c.strokeStyle = 'rgba(0,0,0,0.10)'; c.lineWidth = 1;
        for (let g = 0; g < (P.grain || 0); g++) { const x = i * bw + r() * bw; c.globalAlpha = 0.3 + r() * 0.7; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + (r() - 0.5) * 6, h * 0.3, x + (r() - 0.5) * 6, h * 0.7, x, h); c.stroke(); }
        c.globalAlpha = 1;
        c.fillStyle = `rgba(0,0,0,${P.gap || 0.55})`; c.fillRect(i * bw, 0, Math.max(1.5, bw * 0.035), h);
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(i * bw + Math.max(1.5, bw * 0.035), 0, 1.5, h);
      } else {
        const y = i * bw, g = c.createLinearGradient(0, y, 0, y + bw);
        g.addColorStop(0, css(base, k * 0.74)); g.addColorStop(0.14, css(base, k * 1.0)); g.addColorStop(0.9, css(base, k * 0.94)); g.addColorStop(1, css(base, k * 0.86));
        c.fillStyle = g; c.fillRect(0, y, w, bw);
        c.fillStyle = 'rgba(0,0,0,0.42)'; c.fillRect(0, y, w, Math.max(1.5, bw * 0.05));
        c.strokeStyle = 'rgba(0,0,0,0.05)'; c.lineWidth = 1;
        for (let g2 = 0; g2 < (P.grain || 0); g2++) { const yy = y + r() * bw; c.beginPath(); c.moveTo(0, yy); c.lineTo(w, yy + (r() - 0.5) * 2); c.stroke(); }
        if (P.joints) { c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(r() * w, y, 1.5, bw); }
      }
    }
    if (P.knots) for (let i = 0; i < P.knots; i++) { const x = r() * w, y = r() * h; c.fillStyle = 'rgba(60,40,25,0.35)'; c.beginPath(); c.ellipse(x, y, 3 + r() * 3, 5 + r() * 5, 0, 0, 6.3); c.fill(); }
    grain(c, w, h, P.noise ?? 0.08, 17, P.low ?? 0.16);
  }, { size, repeat: [1 / tileU, 1 / tileV], aniso: 8 });
}
const T = {
  siding: () => boards('o-siding', 512, 1.2, 1.2, 8, false, { grain: 3, joints: 1 }),           // lap siding, 15 cm exposure
  planks: () => boards('o-planks', 512, 1.12, 2.4, 8, true, { grain: 9, knots: 10, base: 0xcfc6b8, noise: 0.14, low: 0.3 }),  // vertical boards 14 cm
  deck: () => boards('o-deck', 512, 2.4, 1.12, 8, false, { grain: 8, knots: 8, base: 0xcbc2b2, noise: 0.14, low: 0.3 }),
  metalroof: () => canvasTexture('o-metalroof', (c, w, h) => {
    c.fillStyle = '#c9cbcc'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { const x = i * w / 4; c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x + 5, 0, 3, h); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(x, 0, 5, h); }
    grain(c, w, h, 0.05, 23, 0.14);
  }, { size: 256, repeat: [1 / 1.6, 1 / 1.6], aniso: 8 }),
  brick: () => canvasTexture('o-brick', (c, w, h) => {
    const r = rng(33), rows = 8, cols = 4, bh = h / rows, bw = w / cols, mo = 4;
    c.fillStyle = '#b9b2a6'; c.fillRect(0, 0, w, h);
    const tones = [0xa2523c, 0x96483a, 0xb05e44, 0x8c4436, 0xa85a48, 0x9c5040, 0x7e4034];
    for (let y = 0; y < rows; y++) for (let x = -1; x < cols; x++) {
      const ox = (y % 2) * bw / 2, px = x * bw + ox + mo / 2, py = y * bh + mo / 2;
      c.fillStyle = css(tones[(r() * tones.length) | 0], 0.88 + r() * 0.24);
      c.fillRect(px, py, bw - mo, bh - mo);
      c.fillStyle = 'rgba(255,255,255,0.10)'; c.fillRect(px, py, bw - mo, 2);
      c.fillStyle = 'rgba(0,0,0,0.20)'; c.fillRect(px, py + bh - mo - 2, bw - mo, 2);
    }
    grain(c, w, h, 0.16, 34, 0.25);
  }, { size: 512, repeat: [1 / 0.9, 1 / 0.6], aniso: 8 }),
  stucco: () => noiseTex('o-stucco', 256, 1.6, { lo: [206, 202, 192], hi: [236, 232, 224], cells: 3, speck: 0.07, relief: 1.6, rcells: 32, seed: 37, contrast: 1.2 }),
  shingle: () => canvasTexture('o-shingle', (c, w, h) => {
    const r = rng(43), rows = 8, cols = 4, rh = h / rows, tw = w / cols;
    for (let y = 0; y < rows; y++) for (let x = -1; x < cols; x++) {
      const ox = ((y * 5) % 3) * tw / 3, px = x * tw + ox, py = y * rh, g = 128 + r() * 44;
      c.fillStyle = `rgb(${g | 0},${(g * 0.98) | 0},${(g * 0.95) | 0})`; c.fillRect(px, py, tw, rh);
      c.fillStyle = 'rgba(0,0,0,0.32)'; c.fillRect(px, py, 2, rh * 0.8);
      c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(px, py + rh - 3, tw, 3);
      c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(px, py + rh - 9, tw, 6);
    }
    grain(c, w, h, 0.34, 44, 0.3);
  }, { size: 512, repeat: [1 / 1.22, 1 / 1.12], aniso: 8 }),
  bark: () => pixTex('o-bark', 256, (d, w, h) => {
    const f1 = field(w, 28, 53, 5), f2 = field(w, 56, 54, 9), f3 = fbm(w, 4, 3, 55), r = rng(56);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, xx = (x + ((f3[i] - 0.5) * 22 | 0) + w) % w, j = y * w + xx;
      const v = f1[j] * 0.62 + f2[j] * 0.38, crev = clamp((v - 0.36) * 5.5, 0, 1), k = (0.34 + 0.66 * crev) * (0.82 + 0.3 * f3[i]) * (0.9 + r() * 0.2), o = i * 4;
      d[o] = clamp(205 * k, 0, 255); d[o + 1] = clamp(192 * k, 0, 255); d[o + 2] = clamp(176 * k, 0, 255); d[o + 3] = 255;
    }
  }, { repeat: [1, 1 / 1.4], aniso: 4 }),
  barkBirch: () => canvasTexture('o-bark-birch', (c, w, h) => {
    const r = rng(57); c.fillStyle = '#e4e0d6'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, l = 8 + r() * 40; c.fillStyle = `rgba(50,44,40,${0.4 + r() * 0.5})`; wrapAt(w, h, x, y, 50, (px, py) => { c.beginPath(); c.ellipse(px, py, l, 1.2 + r() * 2.6, 0, 0, 6.3); c.fill(); }); }
    for (let i = 0; i < 9; i++) { const x = r() * w, y = r() * h; c.fillStyle = 'rgba(40,36,32,0.8)'; wrapAt(w, h, x, y, 40, (px, py) => { c.beginPath(); c.moveTo(px - 22, py); c.quadraticCurveTo(px, py - 16, px + 22, py); c.quadraticCurveTo(px, py + 9, px - 22, py); c.fill(); }); }
    grain(c, w, h, 0.1, 58, 0.2);
  }, { size: 256, repeat: [1, 1 / 1.2] }),
  glass: () => canvasTexture('o-glassfacade', (c, w, h) => {
    // commercial facade: glazing grid with mullions
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8fa7ba'); g.addColorStop(1, '#4c6072'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = rng(61);
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { c.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.12})`; c.fillRect(x * w / 2, y * h / 2, w / 2, h / 2); }
    c.fillStyle = '#3c4046'; for (let i = 0; i < 2; i++) { c.fillRect(i * w / 2 - 4, 0, 8, h); c.fillRect(0, i * h / 2 - 4, w, 8); } c.fillRect(w - 4, 0, 4, h); c.fillRect(0, h - 4, w, 4);
    grain(c, w, h, 0.04, 62, 0.1);
  }, { size: 256, repeat: [1 / 3, 1 / 3] }),
  corrugated: () => canvasTexture('o-corrugated', (c, w, h) => {
    for (let x = 0; x < w; x++) { const k = 0.78 + 0.22 * Math.sin(x / w * Math.PI * 2 * 16); c.fillStyle = css(0xc4c6c6, k); c.fillRect(x, 0, 1, h); }
    grain(c, w, h, 0.06, 65, 0.25);
  }, { size: 256, repeat: [1 / 1.2, 1 / 1.2], aniso: 8 }),
};
export const tex = name => T[name]();
export const surf = name => tmat('o-surf-' + name, T[name]);

// ------------------------------------------------------------ window / door atlas (4 x 4 cells of 128 px on 512)
// cells: 0 double-hung day, 1 double-hung day (curtain), 2 picture window day, 3 small square day
//        4-7 the same lit at night, 8 front door (panel), 9 door with glass, 10 garage door, 11 lit porch door glass
//        12 storefront glass day, 13 storefront lit, 14 barn door, 15 vent/louver
function drawWindow(c, x, y, s, kind, lit, r) {
  const m = s * 0.06;
  c.fillStyle = '#ecebe6'; c.fillRect(x, y, s, s);                       // sash frame (tinted by vertex color)
  const gx = x + m, gy = y + m, gw = s - m * 2, gh = s - m * 2;
  if (lit) {
    const g = c.createLinearGradient(0, gy, 0, gy + gh); g.addColorStop(0, '#ffd68a'); g.addColorStop(0.6, '#f5b860'); g.addColorStop(1, '#c98a3c');
    c.fillStyle = g; c.fillRect(gx, gy, gw, gh);
    c.fillStyle = 'rgba(255,240,200,0.5)'; c.beginPath(); c.ellipse(gx + gw * (0.3 + r() * 0.4), gy + gh * 0.4, gw * 0.3, gh * 0.3, 0, 0, 6.3); c.fill();
    c.fillStyle = 'rgba(120,70,30,0.55)';                                 // curtain sides
    c.fillRect(gx, gy, gw * 0.16, gh); c.fillRect(gx + gw * 0.84, gy, gw * 0.16, gh);
    if (r() < 0.6) { c.fillStyle = 'rgba(60,40,25,0.5)'; c.fillRect(gx + gw * (0.3 + r() * 0.3), gy + gh * 0.62, gw * 0.22, gh * 0.38); }  // furniture silhouette
  } else {
    const g = c.createLinearGradient(0, gy, 0, gy + gh); g.addColorStop(0, '#7f9bb4'); g.addColorStop(0.5, '#4d6176'); g.addColorStop(1, '#2c3743');
    c.fillStyle = g; c.fillRect(gx, gy, gw, gh);
    c.fillStyle = 'rgba(210,225,240,0.22)'; c.beginPath(); c.moveTo(gx, gy + gh * 0.55); c.lineTo(gx + gw * 0.55, gy); c.lineTo(gx + gw * 0.8, gy); c.lineTo(gx, gy + gh * 0.9); c.fill();  // sky reflection streak
    if (kind === 1) { c.fillStyle = 'rgba(226,220,208,0.75)'; c.fillRect(gx, gy, gw * 0.2, gh); c.fillRect(gx + gw * 0.8, gy, gw * 0.2, gh); c.fillStyle = 'rgba(226,220,208,0.55)'; c.fillRect(gx, gy, gw, gh * 0.12); }
    else { c.fillStyle = 'rgba(20,24,30,0.35)'; c.fillRect(gx, gy + gh * 0.7, gw, gh * 0.3); }
  }
  c.fillStyle = '#ecebe6';
  if (kind === 0 || kind === 1) { c.fillRect(x, y + s / 2 - m * 0.6, s, m * 1.2); c.fillRect(x + s / 2 - m * 0.3, y, m * 0.6, s / 2); c.fillRect(x + s / 2 - m * 0.3, y + s / 2, m * 0.6, s / 2); }
  else if (kind === 2) { c.fillRect(x + s * 0.25 - m * 0.4, y, m * 0.8, s); c.fillRect(x + s * 0.75 - m * 0.4, y, m * 0.8, s); }
  else { c.fillRect(x + s / 2 - m * 0.4, y, m * 0.8, s); c.fillRect(x, y + s / 2 - m * 0.4, s, m * 0.8); }
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(gx, gy, gw, 2); c.fillRect(gx, gy, 2, gh);
}
function winAtlasDraw(c, w) {
  const s = w / 4, r = rng(71);
  c.fillStyle = '#888'; c.fillRect(0, 0, w, w);
  for (let i = 0; i < 4; i++) { drawWindow(c, i * s, 0, s, i, false, r); drawWindow(c, i * s, s, s, i, true, r); }
  // 8: paneled front door
  let x = 0, y = 2 * s;
  c.fillStyle = '#e9e6e0'; c.fillRect(x, y, s, s);
  c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 2;
  for (let py = 0; py < 3; py++) for (let px = 0; px < 2; px++) { c.strokeRect(x + s * (0.12 + px * 0.42), y + s * (0.06 + py * 0.31), s * 0.34, s * (py === 0 ? 0.2 : 0.27)); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(x + s * (0.12 + px * 0.42) + 2, y + s * (0.06 + py * 0.31) + 2, s * 0.34 - 4, 2); }
  c.fillStyle = '#b9a066'; c.beginPath(); c.arc(x + s * 0.88, y + s * 0.52, s * 0.035, 0, 6.3); c.fill();
  // 9: door with upper glass (day), 11: same lit
  for (const [cx, lit] of [[1, false], [3, true]]) {
    x = cx * s; c.fillStyle = '#e9e6e0'; c.fillRect(x, y, s, s);
    const g = c.createLinearGradient(0, y, 0, y + s * 0.5); if (lit) { g.addColorStop(0, '#ffd994'); g.addColorStop(1, '#e0a050'); } else { g.addColorStop(0, '#7890a6'); g.addColorStop(1, '#34424f'); }
    c.fillStyle = g; c.fillRect(x + s * 0.16, y + s * 0.07, s * 0.68, s * 0.4);
    c.fillStyle = '#e9e6e0'; c.fillRect(x + s * 0.49, y + s * 0.07, s * 0.03, s * 0.4); c.fillRect(x + s * 0.16, y + s * 0.26, s * 0.68, s * 0.025);
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.strokeRect(x + s * 0.16, y + s * 0.56, s * 0.3, s * 0.36); c.strokeRect(x + s * 0.54, y + s * 0.56, s * 0.3, s * 0.36);
    c.fillStyle = '#b9a066'; c.beginPath(); c.arc(x + s * 0.9, y + s * 0.52, s * 0.035, 0, 6.3); c.fill();
  }
  // 10: sectional garage door
  x = 2 * s; c.fillStyle = '#e6e4de'; c.fillRect(x, y, s, s);
  for (let py = 0; py < 4; py++) { c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(x, y + py * s / 4, s, 2); for (let px = 0; px < 4; px++) { c.strokeStyle = 'rgba(0,0,0,0.16)'; c.lineWidth = 1.5; c.strokeRect(x + px * s / 4 + 4, y + py * s / 4 + 6, s / 4 - 8, s / 4 - 10); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(x + px * s / 4 + 5, y + py * s / 4 + 7, s / 4 - 10, 1.5); } }
  // 12/13: storefront glazing day / lit
  y = 3 * s;
  for (const [cx, lit] of [[0, false], [1, true]]) {
    x = cx * s; const g = c.createLinearGradient(0, y, 0, y + s);
    if (lit) { g.addColorStop(0, '#ffe2a8'); g.addColorStop(1, '#d9a45e'); } else { g.addColorStop(0, '#8ba2b4'); g.addColorStop(0.55, '#4a5c6c'); g.addColorStop(1, '#28323c'); }
    c.fillStyle = g; c.fillRect(x, y, s, s);
    if (!lit) { c.fillStyle = 'rgba(220,232,244,0.18)'; c.beginPath(); c.moveTo(x, y + s * 0.6); c.lineTo(x + s * 0.6, y); c.lineTo(x + s * 0.85, y); c.lineTo(x, y + s); c.fill(); }
    else { for (let i = 0; i < 5; i++) { c.fillStyle = `rgba(90,60,30,${0.25 + r() * 0.3})`; c.fillRect(x + r() * s * 0.8, y + s * (0.5 + r() * 0.2), s * 0.14, s * 0.4); } }
    c.fillStyle = '#34383d'; c.fillRect(x, y, s, 4); c.fillRect(x, y + s - 6, s, 6); c.fillRect(x, y, 3, s); c.fillRect(x + s - 3, y, 3, s); c.fillRect(x + s / 2 - 2, y, 4, s);
  }
  // 14: barn door with X brace
  x = 2 * s; c.fillStyle = '#e2ddd4'; c.fillRect(x, y, s, s);
  for (let i = 0; i < 8; i++) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x + i * s / 8, y, 1.5, s); }
  c.strokeStyle = '#f4f2ec'; c.lineWidth = s * 0.07; c.strokeRect(x + s * 0.04, y + s * 0.04, s * 0.92, s * 0.92); c.beginPath(); c.moveTo(x + s * 0.05, y + s * 0.05); c.lineTo(x + s * 0.95, y + s * 0.95); c.moveTo(x + s * 0.95, y + s * 0.05); c.lineTo(x + s * 0.05, y + s * 0.95); c.stroke();
  // 15: louver vent
  x = 3 * s; c.fillStyle = '#d9d6cf'; c.fillRect(x, y, s, s);
  for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(x + 6, y + 8 + i * (s - 12) / 9, s - 12, (s - 12) / 18); }
}
const winTex = () => canvasTexture('o-winatlas', (c, w) => { winAtlasDraw(c, w); grain(c, w, w, 0.04, 73); }, { size: 512, wrap: false });
/** Atlas rect [u0,v0,u1,v1] for cell index (0..15), with a small inset against bleeding. */
export function winCell(i, inset = 0.006) { const x = i % 4, y = (i / 4) | 0; return [x / 4 + inset, 1 - (y + 1) / 4 + inset, (x + 1) / 4 - inset, 1 - y / 4 - inset]; }
export const winMat = () => cmat('o-win', () => new THREE.MeshPhongMaterial({ map: winTex(), vertexColors: true, shininess: 40, specular: 0x333333 }));
export const winLitMat = () => cmat('o-winlit', () => new THREE.MeshBasicMaterial({ map: winTex(), vertexColors: true, fog: true }));

// ------------------------------------------------------------ foliage atlas (4 x 4 cells of 256 px on 1024), alpha tested
export const LEAF = { oak: 0, maple: 1, small: 2, pine: 3, spruce: 4, palm: 5, blossom: 6, twigs: 7, shrub: 8, flowers: 9, tuft: 10, herb: 11, hedge: 12, wheat: 13, weed: 14, vine: 15 };
function leafShape(c, kind, x, y, s, a) {
  c.save(); c.translate(x, y); c.rotate(a); c.beginPath();
  if (kind === 1) { // maple-like: 5 points
    for (let i = 0; i < 10; i++) { const rr = i % 2 ? s * 0.45 : s, an = -Math.PI / 2 + (i - 0) * Math.PI / 5 * 0.82 - Math.PI * 0.82 + Math.PI; c.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
  } else if (kind === 0) { // oak-like lobed oval
    for (let i = 0; i <= 14; i++) { const an = i / 14 * 6.283, rr = (0.78 + 0.22 * Math.cos(an * 5)); c.lineTo(Math.cos(an) * s * rr, Math.sin(an) * s * 0.55 * rr); }
  } else { // pointed oval
    c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * 0.75, s, 0); c.quadraticCurveTo(0, s * 0.75, -s, 0);
  }
  c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-s * 0.8, 0); c.lineTo(s * 0.8, 0); c.stroke();
  c.restore();
}
const leafTone = (r, lo = 0.56, warm = 0) => { const k = lo + (1 - lo) * r(); const g = 235 * k; return `rgb(${(g * (0.9 + warm * r() * 0.12)) | 0},${g | 0},${(g * (0.84 - warm * r() * 0.1)) | 0})`; };
function leafCluster(c, ox, oy, S, kind, r, n, ls, sprigs = 5) {
  const cx = ox + S / 2, cy = oy + S / 2, R = S * 0.44, ph = r() * 6.28, items = [];
  // twigs first
  c.strokeStyle = 'rgb(150,140,120)'; c.lineCap = 'round';
  for (let i = 0; i < sprigs; i++) {
    const a = ph + i / sprigs * 6.283 + (r() - 0.5) * 0.6, l = R * (0.6 + r() * 0.35);
    c.lineWidth = 2.2; c.beginPath(); c.moveTo(cx, cy); c.quadraticCurveTo(cx + Math.cos(a + 0.3) * l * 0.5, cy + Math.sin(a + 0.3) * l * 0.5, cx + Math.cos(a) * l, cy + Math.sin(a) * l); c.stroke();
    const m = Math.round(n / sprigs);
    for (let j = 0; j < m; j++) { const t = 0.15 + 0.85 * Math.sqrt(r()), off = (r() - 0.5) * R * 0.75 * (1.1 - t * 0.5); items.push([cx + Math.cos(a) * l * t - Math.sin(a) * off, cy + Math.sin(a) * l * t + Math.cos(a) * off, r()]); }
  }
  for (let j = 0; j < n * 0.6; j++) { const a = r() * 6.283, d = R * 0.8 * Math.sqrt(r()) * (0.8 + 0.2 * Math.sin(a * 3 + ph)); items.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d, r() * 0.35]); }
  items.sort((p, q) => p[2] - q[2]);
  for (const [x, y, k] of items) {
    if (Math.hypot(x - cx, y - cy) > R * 1.04) continue;
    c.fillStyle = leafTone(() => k * 0.75 + r() * 0.25, 0.5, 1);
    leafShape(c, kind, x, y, ls * (0.7 + r() * 0.6), r() * 6.283);
  }
}
function leafAtlasDraw(c, W) {
  const S = W / 4, r = rng(101);
  const cell = i => [(i % 4) * S, ((i / 4) | 0) * S];
  let [ox, oy] = cell(LEAF.oak); leafCluster(c, ox, oy, S, 0, r, 560, 8, 9);
  [ox, oy] = cell(LEAF.maple); leafCluster(c, ox, oy, S, 1, r, 460, 9.5, 9);
  [ox, oy] = cell(LEAF.small); leafCluster(c, ox, oy, S, 2, r, 700, 5.2, 10);
  [ox, oy] = cell(LEAF.shrub); leafCluster(c, ox, oy, S, 2, r, 420, 7, 9);
  [ox, oy] = cell(LEAF.vine); leafCluster(c, ox, oy, S, 1, r, 150, 9, 8);
  // hedge: nearly solid mat of small leaves
  [ox, oy] = cell(LEAF.hedge);
  c.fillStyle = 'rgb(128,138,112)'; c.fillRect(ox + 2, oy + 2, S - 4, S - 4);
  for (let i = 0; i < 2600; i++) { const k = r(); c.fillStyle = leafTone(() => k, 0.6, 1); leafShape(c, 2, ox + 6 + r() * (S - 12), oy + 6 + r() * (S - 12), 3 + r() * 2.5, r() * 6.283); }
  // pine: needle tufts along twigs
  [ox, oy] = cell(LEAF.pine);
  c.lineCap = 'round';
  for (let t = 0; t < 13; t++) {
    const a = r() * 6.283, d = S * 0.33 * Math.sqrt(r()), x = ox + S / 2 + Math.cos(a) * d, y = oy + S / 2 + Math.sin(a) * d, k = 0.5 + r() * 0.5;
    c.strokeStyle = 'rgb(110,98,84)'; c.lineWidth = 3; c.beginPath(); c.moveTo(ox + S / 2, oy + S / 2); c.lineTo(x, y); c.stroke();
    for (let i = 0; i < 46; i++) { const na = r() * 6.283, l = S * (0.09 + r() * 0.07); c.strokeStyle = leafTone(() => k * 0.6 + r() * 0.4, 0.4); c.lineWidth = 2.1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(na) * l, y + Math.sin(na) * l); c.stroke(); }
  }
  // spruce: flat bough with drooping needle sprays
  [ox, oy] = cell(LEAF.spruce);
  for (let b = 0; b < 7; b++) {
    const a0 = -Math.PI / 2 + (b - 3) * 0.42 + (r() - 0.5) * 0.2, l = S * (0.36 + r() * 0.1), bx = ox + S / 2, by = oy + S * 0.92;
    for (let i = 0; i < 26; i++) {
      const t = i / 25, x = bx + Math.cos(a0) * l * t, y = by + Math.sin(a0) * l * t - Math.sin(t * 3.14) * 6, k = 0.45 + r() * 0.55;
      for (const sd of [-1, 1]) { const na = a0 + sd * (1.0 + r() * 0.3), nl = S * 0.085 * (1.15 - t * 0.6); c.strokeStyle = leafTone(() => k, 0.4); c.lineWidth = 3.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(na) * nl, y + Math.sin(na) * nl); c.stroke(); }
    }
    c.strokeStyle = 'rgb(104,92,78)'; c.lineWidth = 2; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + Math.cos(a0) * l, by + Math.sin(a0) * l); c.stroke();
  }
  // palm frond: rib left->right, leaflets both sides
  [ox, oy] = cell(LEAF.palm);
  for (let i = 0; i < 110; i++) {
    const t = i / 109, x = ox + 6 + t * (S - 14), y = oy + S / 2 + Math.sin(t * 2.6) * -10 + 8, ll = S * 0.36 * Math.sin(Math.min(1, t * 1.25 + 0.12) * 3.0) + 6, k = 0.5 + r() * 0.5;
    for (const sd of [-1, 1]) { c.fillStyle = leafTone(() => k, 0.45); c.beginPath(); c.moveTo(x - 4, y); c.lineTo(x + 4, y); c.lineTo(x + 16 + r() * 6, y + sd * ll * (0.85 + r() * 0.3)); c.closePath(); c.fill(); }
  }
  c.strokeStyle = 'rgb(170,168,120)'; c.lineWidth = 4; c.beginPath(); c.moveTo(ox + 4, oy + S / 2 + 8); c.quadraticCurveTo(ox + S / 2, oy + S / 2 - 6, ox + S - 8, oy + S / 2 + 6); c.stroke();
  // blossom cluster (real colors; tint with white or soft pink)
  [ox, oy] = cell(LEAF.blossom);
  leafCluster(c, ox, oy, S, 2, r, 120, 8, 7);
  for (let i = 0; i < 300; i++) { const a = r() * 6.283, d = S * 0.42 * Math.sqrt(r()), k = 0.75 + r() * 0.25; c.fillStyle = `rgb(${(255 * k) | 0},${(232 * k) | 0},${(238 * k) | 0})`; c.beginPath(); c.arc(ox + S / 2 + Math.cos(a) * d, oy + S / 2 + Math.sin(a) * d, 3 + r() * 3.5, 0, 6.3); c.fill(); }
  // bare twigs
  [ox, oy] = cell(LEAF.twigs);
  const twig = (x, y, a, l, wd, dep) => { const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; c.strokeStyle = 'rgb(214,206,196)'; c.lineWidth = wd; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); if (dep > 0) { const n = 2 + (r() * 2 | 0); for (let i = 0; i < n; i++) twig(lerp(x, x2, 0.4 + r() * 0.6), lerp(y, y2, 0.4 + r() * 0.6), a + (r() - 0.5) * 1.5, l * (0.5 + r() * 0.25), Math.max(1.6, wd * 0.72), dep - 1); } };
  for (let i = 0; i < 5; i++) twig(ox + S / 2, oy + S * 0.94, -Math.PI / 2 + (i - 2) * 0.42, S * 0.3, 4, 3);
  // flowers (real colors): stems + blooms
  [ox, oy] = cell(LEAF.flowers);
  const blooms = ['#d8524a', '#e9b93e', '#e8e4da', '#c56aa8', '#e07a3a', '#8f6fc0'];
  for (let i = 0; i < 46; i++) {
    const x = ox + 14 + r() * (S - 28), top = oy + S * (0.12 + r() * 0.5), g = 90 + r() * 60;
    c.strokeStyle = `rgb(${(g * 0.6) | 0},${g | 0},${(g * 0.4) | 0})`; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x + (r() - 0.5) * 20, oy + S - 3); c.quadraticCurveTo(x + (r() - 0.5) * 10, (top + oy + S) / 2, x, top); c.stroke();
    c.fillStyle = `rgb(${(g * 0.6) | 0},${g | 0},${(g * 0.4) | 0})`; leafShape(c, 2, x + (r() - 0.5) * 16, lerp(top, oy + S, 0.3 + r() * 0.6), 7 + r() * 5, (r() - 0.5) * 2);
  }
  for (let i = 0; i < 46; i++) { const x = ox + 16 + r() * (S - 32), y = oy + S * (0.1 + r() * 0.5), col = blooms[(r() * blooms.length) | 0], rad = 5 + r() * 5; c.fillStyle = col; for (let p = 0; p < 6; p++) { c.beginPath(); c.arc(x + Math.cos(p) * rad * 0.6, y + Math.sin(p) * rad * 0.6, rad * 0.55, 0, 6.3); c.fill(); } c.fillStyle = '#e8c84a'; c.beginPath(); c.arc(x, y, rad * 0.32, 0, 6.3); c.fill(); }
  // grass tuft / wheat / weed / herb: blades fanning from the bottom center
  const fan = (i, n, hmin, hmax, wd, spread, head) => {
    const [fx, fy] = cell(i);
    for (let b = 0; b < n; b++) {
      const k = r(), x0 = fx + S / 2 + (r() - 0.5) * S * 0.3, a = (r() - 0.5) * spread, hh = S * (hmin + (hmax - hmin) * r()), x1 = x0 + Math.sin(a) * hh, y1 = fy + S - 3 - Math.cos(a) * hh;
      c.fillStyle = leafTone(() => k, 0.45, 1);
      c.beginPath(); c.moveTo(x0 - wd, fy + S - 2); c.quadraticCurveTo(x0 + Math.sin(a) * hh * 0.3, fy + S - hh * 0.6, x1, y1); c.quadraticCurveTo(x0 + Math.sin(a) * hh * 0.3 + wd, fy + S - hh * 0.5, x0 + wd, fy + S - 2); c.fill();
      if (head) { c.fillStyle = `rgb(${(238 * (0.7 + k * 0.3)) | 0},${(226 * (0.7 + k * 0.3)) | 0},${(180 * (0.7 + k * 0.3)) | 0})`; c.beginPath(); c.ellipse(x1, y1, 4, 13, a, 0, 6.3); c.fill(); }
    }
  };
  fan(LEAF.tuft, 70, 0.35, 0.85, 3.2, 1.5, false);
  fan(LEAF.wheat, 34, 0.6, 0.9, 2.4, 0.7, true);
  fan(LEAF.weed, 26, 0.3, 0.7, 7, 1.7, false);
  // herb: leafy stems
  [ox, oy] = cell(LEAF.herb);
  for (let s2 = 0; s2 < 9; s2++) {
    const a = (s2 - 4) * 0.2 + (r() - 0.5) * 0.15, hh = S * (0.5 + r() * 0.36), x0 = ox + S / 2 + (s2 - 4) * 6;
    c.strokeStyle = 'rgb(150,170,120)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x0, oy + S - 2); c.lineTo(x0 + Math.sin(a) * hh, oy + S - 2 - Math.cos(a) * hh); c.stroke();
    for (let l = 0; l < 9; l++) { const t = 0.25 + l / 9 * 0.75, k = r(); c.fillStyle = leafTone(() => k, 0.5, 1); leafShape(c, 2, x0 + Math.sin(a) * hh * t + (l % 2 ? 12 : -12), oy + S - 2 - Math.cos(a) * hh * t, 13 - t * 4, (l % 2 ? -0.5 : Math.PI + 0.5) + a); }
  }
}
const leafTex = () => alphaTex('o-leaves', 1024, (c, w) => leafAtlasDraw(c, w), { cells: 4 });
/** Atlas rect for a foliage cell. */
export function leafCell(i, inset = 0.004) { const x = i % 4, y = (i / 4) | 0; return [x / 4 + inset, 1 - (y + 1) / 4 + inset, (x + 1) / 4 - inset, 1 - y / 4 - inset]; }
export const leafMat = () => cmat('o-leaves', () => new THREE.MeshLambertMaterial({ map: leafTex(), vertexColors: true, alphaTest: 0.4 }));

// ------------------------------------------------------------ chain link / mesh fabrics (alpha tested, tileable)
export const chainMat = () => cmat('o-chain', () => new THREE.MeshLambertMaterial({ map: alphaTex('o-chain', 128, (c, w, h) => {
  c.strokeStyle = 'rgb(176,180,184)'; c.lineWidth = 7;
  for (let i = -2; i < 4; i++) { c.beginPath(); c.moveTo(i * w / 2, 0); c.lineTo(i * w / 2 + w, h); c.stroke(); c.beginPath(); c.moveTo(i * w / 2 + w, 0); c.lineTo(i * w / 2, h); c.stroke(); }
}, { wrap: true, repeat: [1 / 0.14, 1 / 0.14] }), vertexColors: true, alphaTest: 0.3, side: THREE.DoubleSide }));
export const meshFenceMat = () => cmat('o-safetymesh', () => new THREE.MeshLambertMaterial({ map: alphaTex('o-safetymesh', 128, (c, w, h) => {
  c.fillStyle = 'rgb(236,112,40)'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) c.clearRect(x * w / 4 + 7, y * h / 4 + 5, w / 4 - 12, h / 4 - 10);
  c.fillStyle = 'rgb(236,112,40)'; c.fillRect(0, 0, w, 6);
}, { wrap: true, repeat: [1 / 0.3, 1 / 0.3] }), vertexColors: true, alphaTest: 0.3, side: THREE.DoubleSide }));

// ------------------------------------------------------------ text signs
/** Flat sign face with drawn text. opts: { w, h (px), bg, fg, border, font, lines:[...]|text, radius, shape:'rect'|'octagon'|'diamond' } */
export function signTex(key, opts) {
  return canvasTexture('o-sign-' + key, (c, w, h) => {
    const bg = opts.bg || '#f4f4f0', fg = opts.fg || '#1c1c1c', lines = opts.lines || [opts.text || ''];
    c.clearRect(0, 0, w, h);
    c.fillStyle = bg;
    if (opts.shape === 'octagon') { c.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; c.lineTo(w / 2 + Math.cos(a) * w * 0.52, h / 2 + Math.sin(a) * h * 0.52); } c.closePath(); c.fill(); c.strokeStyle = opts.border || '#fff'; c.lineWidth = w * 0.035; c.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; c.lineTo(w / 2 + Math.cos(a) * w * 0.475, h / 2 + Math.sin(a) * h * 0.475); } c.closePath(); c.stroke(); }
    else { c.fillRect(0, 0, w, h); if (opts.border) { c.strokeStyle = opts.border; c.lineWidth = Math.max(3, h * 0.05); c.strokeRect(c.lineWidth, c.lineWidth, w - 2 * c.lineWidth, h - 2 * c.lineWidth); } }
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    const n = lines.length; let fs = Math.min(h * 0.62 / n, opts.fontPx || 999);
    c.font = `bold ${fs}px ${opts.font || 'Arial, Helvetica, sans-serif'}`;
    const maxW = Math.max(...lines.map(l => c.measureText(l).width));
    if (maxW > w * 0.86) { fs *= w * 0.86 / maxW; c.font = `bold ${fs}px ${opts.font || 'Arial, Helvetica, sans-serif'}`; }
    lines.forEach((l, i) => c.fillText(l, w / 2, h / 2 + (i - (n - 1) / 2) * fs * 1.15));
    grain(c, w, h, 0.05, 7, 0.1);
  }, { w: opts.w || 256, h: opts.h || 128, wrap: false });
}
export const signMat = (key, opts) => cmat('o-sign-' + key, () => new THREE.MeshLambertMaterial({ map: signTex(key, opts), vertexColors: true, transparent: opts.shape === 'octagon', alphaTest: opts.shape === 'octagon' ? 0.5 : 0 }));

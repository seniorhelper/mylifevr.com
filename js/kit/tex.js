// MyLifeVR kit: procedural surface textures (all drawn by code, tileable, real-world scaled).
// tex(name) -> cached THREE.CanvasTexture with userData.size = [metersU, metersV] covered by one repeat.
// Generators run lazily (only the textures a scene asks for are painted).
import * as THREE from '../three.js';
import { canvasTexture, makeCanvas, rng, hash } from './util.js';

const TAU = Math.PI * 2;
const css = (c, a) => (a === undefined ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
const mul = (c, m) => [c[0] * m, c[1] * m, c[2] * m];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Tileable fractal value noise, Float32Array(w*h) in 0..1 (mean 0.5). px/py = lattice cells across the image at octave 0. */
export function fbmField(w, h, px, py, oct = 4, seed = 1, gain = 0.5) {
  const out = new Float32Array(w * h);
  const x0 = new Int32Array(w), x1 = new Int32Array(w), fx = new Float32Array(w);
  let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const nx = Math.min(w, Math.max(1, Math.round(px)) << o), ny = Math.min(h, Math.max(1, Math.round(py)) << o);
    const r = rng(seed * 7919 + o * 104729 + 13);
    const L = new Float32Array(nx * ny);
    for (let i = 0; i < L.length; i++) L[i] = r();
    for (let x = 0; x < w; x++) { const g = x / w * nx, i = Math.floor(g), f = g - i; x0[x] = i % nx; x1[x] = (i + 1) % nx; fx[x] = f * f * (3 - 2 * f); }
    for (let y = 0; y < h; y++) {
      const g = y / h * ny, iy = Math.floor(g), f = g - iy, fy = f * f * (3 - 2 * f);
      const r0 = (iy % ny) * nx, r1 = ((iy + 1) % ny) * nx, row = y * w;
      for (let x = 0; x < w; x++) {
        const a = L[r0 + x0[x]], b = L[r0 + x1[x]], c = L[r1 + x0[x]], d = L[r1 + x1[x]];
        const top = a + (b - a) * fx[x], bot = c + (d - c) * fx[x];
        out[row + x] += (top + (bot - top) * fy) * amp;
      }
    }
    tot += amp; amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}

function pixels(ctx, w, h, fn) { const img = ctx.getImageData(0, 0, w, h); fn(img.data); ctx.putImageData(img, 0, 0); }
function mulField(d, f, amt) { for (let i = 0, j = 0; i < f.length; i++, j += 4) { const m = 1 + (f[i] - 0.5) * 2 * amt; d[j] *= m; d[j + 1] *= m; d[j + 2] *= m; } }
function speckle(d, amt, seed) { const r = rng(seed); for (let j = 0; j < d.length; j += 4) { const m = 1 + (r() - 0.5) * 2 * amt; d[j] *= m; d[j + 1] *= m; d[j + 2] *= m; } }
/** Directional emboss of a height field (fake bump lighting from the top-left). */
function emboss(d, f, w, h, amt) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, a = f[i], b = f[((y + 1) % h) * w + ((x + 1) % w)];
    const m = 1 + (a - b) * amt, j = i * 4; d[j] *= m; d[j + 1] *= m; d[j + 2] *= m;
  }
}
/** Run fn(dx, dy) for the canvas and for every wrapped copy the bounding radius r touches. */
function wrapAt(ctx, w, h, x, y, r, fn) {
  for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
    const cx = x + ox * w, cy = y + oy * h;
    if (cx + r < 0 || cx - r > w || cy + r < 0 || cy - r > h) continue;
    ctx.save(); ctx.translate(ox * w, oy * h); fn(); ctx.restore();
  }
}
function softBlob(ctx, x, y, rx, ry, color, alpha, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, css(color, alpha)); g.addColorStop(0.6, css(color, alpha * 0.5)); g.addColorStop(1, css(color, 0));
  ctx.fillStyle = g; ctx.fillRect(-rx, -rx, rx * 2, rx * 2); ctx.restore();
}

// ---------------------------------------------------------------- wood
function planks(ctx, w, h, o) {
  const R = rng(o.seed || 1), rows = o.rows, ph = h / rows;
  const rowsData = [];
  for (let r = 0; r < rows; r++) {
    const joints = []; let x = o.full ? 0 : R() * w * 0.5;
    const start = x;
    if (o.full) joints.push(0);
    else while (x < start + w - o.minLen * w * 0.5) { joints.push(x); x += R.range(o.minLen, o.maxLen) * w; }
    const list = joints.map((jx, i) => {
      const end = i + 1 < joints.length ? joints[i + 1] : start + w;
      const tone = 1 + (R() - 0.5) * 2 * o.vary, warm = (R() - 0.5) * 2 * (o.hue || 0);
      const c = [o.base[0] * tone * (1 + warm), o.base[1] * tone, o.base[2] * tone * (1 - warm * 1.6)];
      return { x0: jx, x1: end, c, ox: R.int(0, w - 1), oy: R.int(0, h - 1), g: 0.75 + R() * 0.5 };
    });
    rowsData.push(list);
    for (const p of list) {
      ctx.fillStyle = css(p.c);
      ctx.fillRect(p.x0, r * ph, p.x1 - p.x0, ph);
      if (p.x1 > w) ctx.fillRect(p.x0 - w, r * ph, p.x1 - p.x0, ph);
    }
  }
  const sx = o.grainLen || 8, sy = o.grainFine || h / 4;
  const grain = fbmField(w, h, sx, sy, 3, (o.seed || 1) + 11, 0.6);
  const drift = fbmField(w, h, 3, 12, 3, (o.seed || 1) + 23);
  const ring = o.ring ? fbmField(w, h, 2, 28, 2, (o.seed || 1) + 31) : null;
  pixels(ctx, w, h, d => {
    for (let r = 0; r < rows; r++) {
      const y0 = Math.round(r * ph), y1 = Math.round((r + 1) * ph);
      for (const p of rowsData[r]) {
        const xa = Math.round(p.x0), xb = Math.round(p.x1);
        for (let y = y0; y < y1; y++) for (let xx = xa; xx < xb; xx++) {
          const x = xx % w, sxp = (x + p.ox) % w, syp = (y + p.oy) % h, k = syp * w + sxp;
          let m = 1 + (grain[k] - 0.5) * 2 * o.grain * p.g + (drift[k] - 0.5) * 2 * (o.drift ?? 0.08);
          if (ring) { const v = Math.sin((ring[k] * 7 + (y - y0) / ph * 1.2) * TAU); m *= 1 - o.ring * (v > 0.3 ? (v - 0.3) * 1.4 : 0); }
          const j = (y * w + x) * 4; d[j] *= m; d[j + 1] *= m * (1 - (m - 1) * 0.08); d[j + 2] *= m * (1 - (m - 1) * 0.16);
        }
      }
    }
    speckle(d, o.speck ?? 0.025, (o.seed || 1) + 5);
  });
  // knots
  for (let i = 0; i < (o.knots || 0); i++) {
    const x = R() * w, r = R.int(0, rows - 1), y = (r + 0.3 + R() * 0.4) * ph, s = ph * R.range(0.08, 0.2);
    wrapAt(ctx, w, h, x, y, s * 4, () => {
      softBlob(ctx, x, y, s * 3.2, s * 1.4, mul(o.base, 0.55), 0.35);
      softBlob(ctx, x, y, s * 1.2, s * 0.9, mul(o.base, 0.3), 0.8);
    });
  }
  // seams
  const sa = o.seam ?? 0.55, dark = mul(o.base, 0.18);
  if (sa > 0) for (let r = 0; r < rows; r++) {
    const y = Math.round(r * ph);
    ctx.fillStyle = css(dark, sa); ctx.fillRect(0, y - (o.gap || 1) / 2, w, o.gap || 1);
    ctx.fillStyle = css([255, 245, 225], 0.07); ctx.fillRect(0, y + (o.gap || 1) / 2, w, 1);
    ctx.fillStyle = css(dark, 0.12); ctx.fillRect(0, y - (o.gap || 1) / 2 - 1.5, w, 1.5);
    if (!o.full) for (const p of rowsData[r]) {
      const x = Math.round(p.x0) % w;
      ctx.fillStyle = css(dark, sa * 0.85); ctx.fillRect(x, y, 1, ph);
      ctx.fillStyle = css([255, 245, 225], 0.05); ctx.fillRect(x + 1, y, 1, ph);
    }
  }
  return rowsData;
}
/** Draw `draw(ctx2, h, w)` into a rotated scratch canvas so horizontal plank art becomes vertical boards. */
function rotated(ctx, w, h, draw) {
  const c2 = makeCanvas(h, w), x2 = c2.getContext('2d');
  draw(x2, h, w);
  ctx.save(); ctx.translate(w, 0); ctx.rotate(Math.PI / 2); ctx.drawImage(c2, 0, 0); ctx.restore();
}

// ---------------------------------------------------------------- tiles / masonry
function tiles(ctx, w, h, o) {
  const R = rng(o.seed || 1), tw = w / o.nx, th = h / o.ny, gw = o.gw;
  ctx.fillStyle = css(o.grout); ctx.fillRect(0, 0, w, h);
  for (let j = 0; j < o.ny; j++) {
    const off = ((j % 2) * (o.bond || 0)) * tw;
    for (let i = 0; i < o.nx; i++) {
      const c = o.color(R, i, j), x = i * tw + off, y = j * th;
      for (const dx of (x + tw > w ? [0, -w] : [0])) {
        const X = x + dx + gw / 2, Y = y + gw / 2, W = tw - gw, H = th - gw;
        if (o.grad) { const g = ctx.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, css(mul(c, 1 + o.grad))); g.addColorStop(1, css(mul(c, 1 - o.grad))); ctx.fillStyle = g; } else ctx.fillStyle = css(c);
        ctx.fillRect(X, Y, W, H);
        const b = o.bevel || 0;
        if (b) {
          ctx.fillStyle = `rgba(255,255,255,${b})`; ctx.fillRect(X, Y, W, 1.5); ctx.fillRect(X, Y, 1.5, H);
          ctx.fillStyle = `rgba(0,0,0,${b * 1.3})`; ctx.fillRect(X, Y + H - 1.5, W, 1.5); ctx.fillRect(X + W - 1.5, Y, 1.5, H);
        }
        if (o.recess) { ctx.fillStyle = `rgba(0,0,0,${o.recess})`; ctx.fillRect(X - gw / 2, Y - gw / 2, tw, gw * 0.45); }
      }
    }
  }
}

function stains(ctx, w, h, R, n, color, alpha, rmin, rmax) {
  for (let i = 0; i < n; i++) {
    const x = R() * w, y = R() * h, r = R.range(rmin, rmax), ry = r * R.range(0.5, 1), rot = R() * TAU, a = alpha * R.range(0.4, 1);
    wrapAt(ctx, w, h, x, y, r, () => softBlob(ctx, x, y, r, ry, color, a, rot));
  }
}
function cracks(ctx, w, h, R, n, color, alpha) {
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    let x = R() * w, y = R() * h, a = R() * TAU; const pts = [[x, y]], steps = R.int(8, 22);
    for (let s = 0; s < steps; s++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * R.range(6, 22); y += Math.sin(a) * R.range(6, 22); pts.push([x, y]); }
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      ctx.save(); ctx.translate(ox * w, oy * h);
      ctx.strokeStyle = css(color, alpha); ctx.lineWidth = 1; ctx.beginPath(); pts.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
      ctx.strokeStyle = css([255, 255, 255], alpha * 0.18); ctx.beginPath(); pts.forEach((p, k) => (k ? ctx.lineTo(p[0] + 1, p[1] + 1) : ctx.moveTo(p[0] + 1, p[1] + 1))); ctx.stroke();
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------- generators
const G = {};
const def = (name, m, px, draw, extra) => { G[name] = { m: Array.isArray(m) ? m : [m, m], px: Array.isArray(px) ? px : [px, px], draw, ...extra }; };

const wood = (name, base, o = {}) => def(name, o.m || 2.4, o.px || 1024, (c, w, h) => planks(c, w, h, { seed: hash(name), rows: 16, minLen: 0.25, maxLen: 0.7, base, vary: 0.1, hue: 0.03, grain: 0.16, ...o }));
wood('oak', [156, 128, 100], { knots: 2, ring: 0.07, grain: 0.2, hue: 0.015 });
def('veneer', [2.4, 0.6], [1024, 256], (c, w, h) => planks(c, w, h, { seed: 61, rows: 3, full: true, minLen: 2, maxLen: 2, base: [150, 112, 76], vary: 0.04, hue: 0.01, grain: 0.14, ring: 0.06, gap: 0, seam: 0, grainLen: 3, grainFine: 96, drift: 0.05, speck: 0.015 }));
wood('walnut', [104, 78, 58], { vary: 0.13, grain: 0.22, ring: 0.09, knots: 1, hue: 0.02 });
wood('maple', [204, 176, 134], { vary: 0.06, grain: 0.09, hue: 0.02, drift: 0.05 });
wood('laminate', [158, 142, 124], { rows: 12, minLen: 0.45, maxLen: 0.55, vary: 0.05, grain: 0.12, hue: 0.01, seam: 0.4 });

def('paneling', [1.2, 1.2], 512, (c, w, h) => rotated(c, w, h, (x, W, H) =>
  planks(x, W, H, { seed: 41, rows: 12, full: true, minLen: 2, maxLen: 2, base: [128, 92, 62], vary: 0.07, hue: 0.02, grain: 0.2, ring: 0.14, gap: 3, seam: 0.7, grainLen: 4 })));
def('beadboard', [0.6, 0.6], 256, (c, w, h) => {
  c.fillStyle = css([232, 231, 226]); c.fillRect(0, 0, w, h);
  const n = 8, bw = w / n;
  for (let i = 0; i < n; i++) {
    const x = i * bw; const g = c.createLinearGradient(x, 0, x + bw, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.22)'); g.addColorStop(0.06, 'rgba(0,0,0,0.05)'); g.addColorStop(0.12, 'rgba(255,255,255,0.10)'); g.addColorStop(0.3, 'rgba(0,0,0,0)');
    g.addColorStop(0.9, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.12)');
    c.fillStyle = g; c.fillRect(x, 0, bw, h);
  }
  pixels(c, w, h, d => { mulField(d, fbmField(w, h, 32, 4, 3, 3), 0.025); });
});
def('barn-wood', [1.6, 1.6], 1024, (c, w, h) => rotated(c, w, h, (x, W, H) =>
  planks(x, W, H, { seed: 77, rows: 8, full: true, minLen: 2, maxLen: 2, base: [124, 104, 86], vary: 0.16, hue: 0.03, grain: 0.3, ring: 0.2, gap: 4, seam: 0.85, knots: 10, speck: 0.06, drift: 0.14, grainLen: 5 })));
def('plywood', [1.22, 2.44], [512, 1024], (c, w, h) => {
  c.fillStyle = css([202, 172, 128]); c.fillRect(0, 0, w, h);
  const warp = fbmField(w, h, 3, 1, 3, 5), fine = fbmField(w, h, 128, 4, 2, 6), tone = fbmField(w, h, 3, 3, 3, 8);
  pixels(c, w, h, d => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, v = Math.sin((x / w * 5 + warp[i] * 6) * TAU);
      const m = 1 - (v > 0.3 ? (v - 0.3) * 0.11 : 0) + (fine[i] - 0.5) * 0.12 + (tone[i] - 0.5) * 0.14, j = i * 4;
      d[j] *= m; d[j + 1] *= m * (1 - (m - 1) * 0.1); d[j + 2] *= m * (1 - (m - 1) * 0.25);
    }
    speckle(d, 0.03, 9);
  });
  const R = rng(12);
  for (let i = 0; i < 3; i++) { const x = R() * w, y = R() * h; wrapAt(c, w, h, x, y, 30, () => { c.fillStyle = css([186, 150, 104], 0.55); c.beginPath(); c.ellipse(x, y, 9, 26, 0, 0, TAU); c.fill(); c.strokeStyle = css([120, 90, 60], 0.5); c.lineWidth = 1; c.stroke(); }); }
  c.fillStyle = css([60, 44, 28], 0.6); c.fillRect(0, 0, 1.5, h); c.fillRect(0, 0, w, 1.5);
  c.fillStyle = css([255, 240, 210], 0.12); c.fillRect(1.5, 0, 1, h); c.fillRect(0, 1.5, w, 1);
});
def('osb', [1.22, 1.22], 512, (c, w, h) => {
  const R = rng(19);
  c.fillStyle = css([174, 146, 104]); c.fillRect(0, 0, w, h);
  const tonesList = [[192, 162, 116], [168, 136, 94], [204, 178, 134], [150, 120, 82], [184, 154, 110], [136, 108, 74], [210, 188, 148]];
  for (let i = 0; i < 2600; i++) {
    const x = R() * w, y = R() * h, l = R.range(14, 46), t = R.range(4, 12), a = R() * TAU, col = R.pick(tonesList);
    wrapAt(c, w, h, x, y, l, () => {
      c.save(); c.translate(x, y); c.rotate(a);
      c.fillStyle = css(mul(col, R.range(0.9, 1.08)), 0.9); c.fillRect(-l / 2, -t / 2, l, t);
      c.fillStyle = 'rgba(40,24,8,0.25)'; c.fillRect(-l / 2, t / 2 - 1, l, 1);
      c.restore();
    });
  }
  pixels(c, w, h, d => { mulField(d, fbmField(w, h, 64, 64, 2, 4), 0.1); speckle(d, 0.04, 2); });
  c.fillStyle = 'rgba(40,26,10,0.55)'; c.fillRect(0, 0, 1.5, h); c.fillRect(0, 0, w, 1.5);
});

// carpet
const carpet = (name, base, o = {}) => def(name, 1.2, 512, (c, w, h) => {
  c.fillStyle = css(base); c.fillRect(0, 0, w, h);
  if (o.pattern) o.pattern(c, w, h);
  pixels(c, w, h, d => {
    mulField(d, fbmField(w, h, 4, 4, 3, hash(name)), 0.07);
    const tuft = fbmField(w, h, 128, 128, 2, hash(name) + 1);
    mulField(d, tuft, 0.2); emboss(d, tuft, w, h, 0.5); speckle(d, 0.1, hash(name) + 2);
  });
  if (o.tiles) { c.fillStyle = 'rgba(0,0,0,0.3)'; for (let i = 0; i < 2; i++) { c.fillRect(i * w / 2, 0, 1.5, h); c.fillRect(0, i * h / 2, w, 1.5); } }
});
carpet('carpet-beige', [176, 162, 142]);
carpet('carpet-gray', [122, 124, 128]);
carpet('carpet-blue', [66, 84, 110]);
carpet('carpet-green', [84, 100, 84]);
carpet('carpet-office', [78, 82, 90], { tiles: true });
carpet('carpet-hotel', [88, 80, 88], { pattern: (c, w, h) => {
  const n = 4, s = w / n; c.lineWidth = 5;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = i * s + s / 2, y = j * s + s / 2;
    c.strokeStyle = css([150, 128, 96], 0.55); c.beginPath(); c.moveTo(x, y - s * 0.5); c.lineTo(x + s * 0.5, y); c.lineTo(x, y + s * 0.5); c.lineTo(x - s * 0.5, y); c.closePath(); c.stroke();
    c.fillStyle = css([60, 54, 66], 0.6); c.beginPath(); c.moveTo(x, y - s * 0.22); c.lineTo(x + s * 0.22, y); c.lineTo(x, y + s * 0.22); c.lineTo(x - s * 0.22, y); c.closePath(); c.fill();
  }
} });

// ceramic
def('tile-floor', 1.2, 512, (c, w, h) => {
  tiles(c, w, h, { nx: 4, ny: 4, gw: 3, grout: [128, 124, 116], bevel: 0.1, seed: 3, color: R => mul([198, 188, 170], R.range(0.96, 1.04)) });
  pixels(c, w, h, d => { mulField(d, fbmField(w, h, 12, 12, 4, 31), 0.05); mulField(d, fbmField(w, h, 48, 48, 2, 32), 0.04); speckle(d, 0.02, 33); });
});
def('tile-quarry', 1.2, 512, (c, w, h) => {
  tiles(c, w, h, { nx: 8, ny: 8, gw: 4, grout: [74, 66, 60], bevel: 0.08, seed: 4, color: R => { const t = R.range(0.88, 1.08), u = R(); return [134 * t, (82 + u * 8) * t, (66 + u * 6) * t]; } });
  pixels(c, w, h, d => { mulField(d, fbmField(w, h, 8, 8, 4, 41), 0.12); speckle(d, 0.05, 43); });
  stains(c, w, h, rng(44), 6, [40, 30, 24], 0.14, 30, 90);
});
def('tile-bath', 0.8, 512, (c, w, h) => {
  tiles(c, w, h, { nx: 16, ny: 16, gw: 3, grout: [150, 150, 148], bevel: 0.1, seed: 5, color: R => mul([226, 226, 220], R.range(0.97, 1.02)) });
  pixels(c, w, h, d => { mulField(d, fbmField(w, h, 4, 4, 3, 51), 0.04); speckle(d, 0.015, 52); });
});
def('tile-subway', 0.6, 512, (c, w, h) => {
  tiles(c, w, h, { nx: 4, ny: 8, gw: 3, bond: 0.5, grout: [168, 166, 160], bevel: 0.14, grad: 0.025, seed: 6, color: R => mul([232, 232, 226], R.range(0.975, 1.015)) });
  pixels(c, w, h, d => { mulField(d, fbmField(w, h, 5, 5, 3, 61), 0.03); });
});
def('tile-wall', 1.2, 512, (c, w, h) => {
  tiles(c, w, h, { nx: 2, ny: 4, gw: 3, grout: [176, 172, 164], bevel: 0.1, grad: 0.02, seed: 7, color: R => mul([224, 218, 206], R.range(0.98, 1.02)) });
  pixels(c, w, h, d => { mulField(d, fbmField(w, h, 6, 12, 4, 71), 0.03); speckle(d, 0.012, 72); });
});

// resilient
def('vinyl-hospital', 1.2, 512, (c, w, h) => {
  c.fillStyle = css([178, 186, 186]); c.fillRect(0, 0, w, h);
  const R = rng(81), chips = [[214, 220, 220], [150, 160, 164], [130, 150, 166], [196, 196, 186]];
  for (let i = 0; i < 5200; i++) { const x = R() * w, y = R() * h, s = R.range(0.8, 2.6); c.fillStyle = css(R.pick(chips), R.range(0.35, 0.8)); c.fillRect(x, y, s, s * R.range(0.6, 1.4)); }
  pixels(c, w, h, d => { mulField(d, fbmField(w, h, 5, 5, 4, 82), 0.03); speckle(d, 0.02, 83); });
  stains(c, w, h, rng(84), 4, [90, 92, 90], 0.04, 40, 110);
});
def('vinyl-school', 1.2192, 512, (c, w, h) => {
  const R = rng(91), n = 4, s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const base = mul([190, 180, 158], R.range(0.98, 1.02)), vert = (i + j) % 2;
    c.fillStyle = css(base); c.fillRect(i * s, j * s, s, s);
    for (let k = 0; k < 260; k++) {
      const x = i * s + R() * s, y = j * s + R() * s, l = R.range(4, 16), col = R() < 0.5 ? mul(base, 1.1) : mul(base, 0.86);
      c.fillStyle = css(col, 0.5); if (vert) c.fillRect(x, y, 1.6, Math.min(l, (j + 1) * s - y)); else c.fillRect(x, y, Math.min(l, (i + 1) * s - x), 1.6);
    }
    c.fillStyle = 'rgba(50,40,26,0.45)'; c.fillRect(i * s, j * s, s, 1); c.fillRect(i * s, j * s, 1, s);
  }
  pixels(c, w, h, d => { mulField(d, fbmField(w, h, 5, 5, 4, 92), 0.04); speckle(d, 0.02, 93); });
  stains(c, w, h, rng(94), 5, [70, 60, 44], 0.07, 40, 100);
});
def('rubber-mat', 0.32, 256, (c, w, h) => {
  c.fillStyle = css([40, 40, 42]); c.fillRect(0, 0, w, h);
  const n = 8, s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = (i + 0.5) * s, y = (j + 0.5) * s, g = c.createRadialGradient(x - 2, y - 2, 0, x, y, s * 0.36);
    g.addColorStop(0, css([74, 74, 78])); g.addColorStop(0.75, css([52, 52, 55])); g.addColorStop(1, css([28, 28, 30]));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, s * 0.34, 0, TAU); c.fill();
  }
  pixels(c, w, h, d => { speckle(d, 0.08, 7); });
});

// concrete
def('concrete-polished', 3.0, 1024, (c, w, h) => {
  c.fillStyle = css([150, 150, 146]); c.fillRect(0, 0, w, h);
  const R = rng(101);
  stains(c, w, h, R, 14, [104, 102, 96], 0.2, 60, 220);
  stains(c, w, h, R, 10, [178, 178, 172], 0.16, 60, 200);
  pixels(c, w, h, d => { mulField(d, fbmField(w, h, 3, 3, 5, 102), 0.16); mulField(d, fbmField(w, h, 64, 64, 3, 103), 0.07); speckle(d, 0.035, 104); });
  cracks(c, w, h, R, 4, [60, 58, 54], 0.32);
  c.fillStyle = 'rgba(48,46,42,0.6)'; c.fillRect(0, 0, w, 2); c.fillRect(0, 0, 2, h);       // saw-cut control joints every 3 m
  c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(0, 2, w, 1); c.fillRect(2, 0, 1, h);
});
def('concrete-raw', 2.4, 1024, (c, w, h) => {
  c.fillStyle = css([164, 160, 152]); c.fillRect(0, 0, w, h);
  const R = rng(111);
  stains(c, w, h, R, 16, [120, 116, 108], 0.2, 50, 180);
  // trowel arcs
  for (let i = 0; i < 46; i++) {
    const x = R() * w, y = R() * h, r = R.range(120, 380), a0 = R() * TAU, a1 = a0 + R.range(0.3, 0.9), light = R() < 0.5;
    wrapAt(c, w, h, x, y, r + 8, () => { c.strokeStyle = light ? 'rgba(235,232,224,0.09)' : 'rgba(70,66,60,0.09)'; c.lineWidth = R.range(3, 12); c.beginPath(); c.arc(x, y, r, a0, a1); c.stroke(); });
  }
  pixels(c, w, h, d => { mulField(d, fbmField(w, h, 4, 4, 5, 112), 0.15); mulField(d, fbmField(w, h, 128, 128, 2, 113), 0.09); speckle(d, 0.06, 114); });
  for (let i = 0; i < 420; i++) { c.fillStyle = `rgba(50,48,44,${R.range(0.15, 0.45)})`; const s = R.range(1, 2.6); c.fillRect(R() * w, R() * h, s, s); }
  cracks(c, w, h, R, 5, [56, 54, 50], 0.34);
});
def('dirt', 2.0, 512, (c, w, h) => {
  c.fillStyle = css([118, 96, 72]); c.fillRect(0, 0, w, h);
  const R = rng(121);
  stains(c, w, h, R, 16, [84, 66, 48], 0.3, 30, 110);
  stains(c, w, h, R, 10, [150, 128, 98], 0.22, 30, 90);
  for (let i = 0; i < 900; i++) {           // scattered straw and chaff
    const x = R() * w, y = R() * h, l = R.range(5, 20), a = R() * TAU;
    wrapAt(c, w, h, x, y, l, () => { c.strokeStyle = css(mul([206, 180, 112], R.range(0.75, 1.05)), R.range(0.35, 0.8)); c.lineWidth = R.range(0.8, 1.6); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); });
  }
  pixels(c, w, h, d => { mulField(d, fbmField(w, h, 5, 5, 5, 122), 0.22); const f = fbmField(w, h, 96, 96, 2, 123); emboss(d, f, w, h, 0.7); speckle(d, 0.08, 124); });
});

// walls / ceilings
def('drywall', 0.6, 256, (c, w, h) => {
  c.fillStyle = css([240, 240, 238]); c.fillRect(0, 0, w, h);
  pixels(c, w, h, d => { const f = fbmField(w, h, 64, 64, 2, 131); emboss(d, f, w, h, 0.09); mulField(d, fbmField(w, h, 3, 3, 3, 132), 0.012); speckle(d, 0.008, 133); });
});
def('ceiling-popcorn', 0.6, 256, (c, w, h) => {
  c.fillStyle = css([232, 231, 226]); c.fillRect(0, 0, w, h);
  pixels(c, w, h, d => { const f = fbmField(w, h, 72, 72, 2, 141, 0.7); emboss(d, f, w, h, 0.5); mulField(d, f, 0.06); speckle(d, 0.02, 142); });
});
def('ceiling-drop', 1.2192, 512, (c, w, h) => {
  c.fillStyle = css([234, 233, 228]); c.fillRect(0, 0, w, h);
  const R = rng(151);
  for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(120,118,112,${R.range(0.12, 0.35)})`; const s = R.range(0.7, 2); c.fillRect(R() * w, R() * h, s, s); }
  c.lineCap = 'round';
  for (let i = 0; i < 420; i++) {
    let x = R() * w, y = R() * h, a = R() * TAU; c.strokeStyle = `rgba(120,116,108,${R.range(0.15, 0.35)})`; c.lineWidth = R.range(0.8, 1.6); c.beginPath(); c.moveTo(x, y);
    for (let k = 0; k < 3; k++) { a += (R() - 0.5) * 1.6; x += Math.cos(a) * R.range(2, 6); y += Math.sin(a) * R.range(2, 6); c.lineTo(x, y); } c.stroke();
  }
  pixels(c, w, h, d => { mulField(d, fbmField(w, h, 6, 6, 3, 152), 0.035); speckle(d, 0.02, 153); });
  const half = w / 2, t = 10;                                                             // T-bar grid, 24 mm
  for (let i = 0; i < 2; i++) for (const horiz of [0, 1]) {
    const p = i * half - t / 2;
    for (const off of [0, w]) {
      const q = p + off; if (q > w) continue;
      c.fillStyle = css([236, 236, 232]); horiz ? c.fillRect(0, q, w, t) : c.fillRect(q, 0, t, h);
      c.fillStyle = 'rgba(0,0,0,0.22)'; horiz ? c.fillRect(0, q + t, w, 2) : c.fillRect(q + t, 0, 2, h);
      c.fillStyle = 'rgba(0,0,0,0.10)'; horiz ? c.fillRect(0, q - 1.5, w, 1.5) : c.fillRect(q - 1.5, 0, 1.5, h);
    }
  }
});
const paper = (name, base, pattern) => def(name, 0.8, 512, (c, w, h) => {
  c.fillStyle = css(base); c.fillRect(0, 0, w, h);
  pattern(c, w, h);
  pixels(c, w, h, d => {
    const a = fbmField(w, h, 256, 8, 2, hash(name)), b = fbmField(w, h, 8, 256, 2, hash(name) + 1);
    mulField(d, a, 0.035); mulField(d, b, 0.035); mulField(d, fbmField(w, h, 3, 3, 3, 5), 0.02);
  });
});
paper('wallpaper-linen', [226, 222, 212], (c, w, h) => {
  const R = rng(3);
  for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(${R() < 0.5 ? '255,255,250' : '120,112,96'},${R.range(0.02, 0.06)})`; if (R() < 0.5) c.fillRect(R() * w, R() * h, R.range(20, 90), 1); else c.fillRect(R() * w, R() * h, 1, R.range(20, 90)); }
});
paper('wallpaper-stripe', [228, 224, 214], (c, w, h) => {
  const n = 8, s = w / n;
  for (let i = 0; i < n; i++) {
    c.fillStyle = 'rgba(150,140,120,0.16)'; c.fillRect(i * s, 0, s * 0.42, h);
    c.fillStyle = 'rgba(120,110,92,0.20)'; c.fillRect(i * s + s * 0.5, 0, 2, h); c.fillRect(i * s + s * 0.9, 0, 2, h);
  }
});
paper('wallpaper-damask', [224, 222, 214], (c, w, h) => {
  const motif = (x, y, s) => {
    c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = 'rgba(140,134,116,0.22)'; c.strokeStyle = 'rgba(140,134,116,0.3)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, -46); c.bezierCurveTo(26, -30, 30, -4, 0, 12); c.bezierCurveTo(-30, -4, -26, -30, 0, -46); c.fill();
    for (const k of [-1, 1]) {
      c.beginPath(); c.moveTo(0, 14); c.bezierCurveTo(k * 22, 8, k * 40, 22, k * 30, 40); c.bezierCurveTo(k * 20, 30, k * 10, 30, 0, 44); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(k * 34, -34); c.bezierCurveTo(k * 50, -20, k * 50, 0, k * 38, 10); c.stroke();
    }
    c.beginPath(); c.arc(0, -56, 4, 0, TAU); c.fill(); c.beginPath(); c.arc(0, 52, 3, 0, TAU); c.fill();
    c.restore();
  };
  const s = w / 2;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    motif(i * s + s / 2, j * s + s / 2, 1.2);
    for (const ox of [0, w]) for (const oy of [0, h]) motif(i * s + ox, j * s + oy, 1.2);
  }
});
def('brick-red', [1.8, 0.9], [1024, 512], (c, w, h) => {
  tiles(c, w, h, { nx: 8, ny: 12, gw: 5.5, bond: 0.5, grout: [170, 164, 152], bevel: 0.07, recess: 0.28, seed: 161, color: R => {
    const t = R.range(0.88, 1.08), u = R(); const b = u < 0.1 ? [112, 78, 68] : u < 0.3 ? [152, 104, 84] : [140, 88, 72]; return mul(b, t); } });
  pixels(c, w, h, d => { mulField(d, fbmField(w, h, 24, 12, 4, 162), 0.16); const f = fbmField(w, h, 256, 128, 2, 163); emboss(d, f, w, h, 0.45); speckle(d, 0.07, 164); });
});
def('brick-white', [1.8, 0.9], [1024, 512], (c, w, h) => {
  tiles(c, w, h, { nx: 8, ny: 12, gw: 5.5, bond: 0.5, grout: [196, 193, 186], bevel: 0.1, recess: 0.3, seed: 171, color: R => mul([228, 225, 218], R.range(0.96, 1.02)) });
  pixels(c, w, h, d => { mulField(d, fbmField(w, h, 24, 12, 4, 172), 0.06); const f = fbmField(w, h, 256, 128, 2, 173); emboss(d, f, w, h, 0.3); speckle(d, 0.025, 174); });
  const R = rng(175); for (let i = 0; i < 26; i++) { c.fillStyle = css([150, 92, 74], R.range(0.25, 0.6)); c.fillRect(R() * w, R() * h, R.range(2, 7), R.range(1, 4)); }
});
def('cinder-block', [1.6, 0.8], [1024, 512], (c, w, h) => {
  tiles(c, w, h, { nx: 4, ny: 4, gw: 6, bond: 0.5, grout: [188, 187, 182], bevel: 0.06, recess: 0.32, seed: 181, color: R => mul([222, 221, 215], R.range(0.97, 1.02)) });
  pixels(c, w, h, d => { mulField(d, fbmField(w, h, 12, 6, 4, 182), 0.05); const f = fbmField(w, h, 512, 256, 1, 183); emboss(d, f, w, h, 0.22); speckle(d, 0.03, 184); });
  const R = rng(185); for (let i = 0; i < 1500; i++) { c.fillStyle = `rgba(70,70,64,${R.range(0.12, 0.4)})`; const s = R.range(1, 2.4); c.fillRect(R() * w, R() * h, s, s); }
});
def('frp', 1.22, 512, (c, w, h) => {
  c.fillStyle = css([232, 232, 227]); c.fillRect(0, 0, w, h);
  pixels(c, w, h, d => { const f = fbmField(w, h, 110, 110, 2, 191, 0.6); emboss(d, f, w, h, 0.3); mulField(d, fbmField(w, h, 3, 3, 3, 192), 0.02); });
  c.fillStyle = css([220, 220, 214]); c.fillRect(0, 0, 8, h);                               // divider bar every 1.22 m
  c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(8, 0, 1.5, h); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(0, 0, 1.5, h);
});
// metals
const brushed = (name, base, o = {}) => def(name, 1.0, 512, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h);
  for (const [s, m] of [[0, 1], [0.18, 1.07], [0.36, 0.95], [0.55, 1.05], [0.78, 0.94], [1, 1]]) g.addColorStop(s, css(mul(base, m)));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  pixels(c, w, h, d => { mulField(d, fbmField(w, h, 2, 256, 2, hash(name), 0.7), o.streak ?? 0.11); mulField(d, fbmField(w, h, 3, 3, 3, 2), 0.04); });
});
brushed('stainless', [184, 187, 190]);
brushed('brushed-metal', [146, 149, 153], { streak: 0.14 });
def('corrugated', [0.6, 1.2], [256, 512], (c, w, h) => {
  const base = [172, 178, 182];
  pixels(c, w, h, d => {
    const mott = fbmField(w, h, 6, 12, 4, 201), sp = fbmField(w, h, 48, 96, 2, 202);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, j = i * 4, s = Math.sin(x / w * 8 * TAU), m = (0.8 + 0.2 * s + 0.06 * Math.max(0, Math.sin(x / w * 8 * TAU + 0.9)) ** 6) * (1 + (mott[i] - 0.5) * 0.14 + (sp[i] - 0.5) * 0.08);
      d[j] = base[0] * m; d[j + 1] = base[1] * m; d[j + 2] = base[2] * m; d[j + 3] = 255;
    }
  });
});
def('station-panel', 1.0, 512, (c, w, h) => {
  c.fillStyle = css([150, 150, 146]); c.fillRect(0, 0, w, h);
  const R = rng(211), n = 2, s = w / n, gap = 4, rad = 12;
  const rr = (x, y, W, H, r) => { c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + W - r, y); c.quadraticCurveTo(x + W, y, x + W, y + r); c.lineTo(x + W, y + H - r); c.quadraticCurveTo(x + W, y + H, x + W - r, y + H); c.lineTo(x + r, y + H); c.quadraticCurveTo(x, y + H, x, y + H - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath(); };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = i * s + gap, y = j * s + gap, W = s - gap * 2, H = s - gap * 2, tone = R.range(0.97, 1.02);
    rr(x, y, W, H, rad); c.fillStyle = css(mul([224, 222, 214], tone)); c.fill();
    const g = c.createRadialGradient(x + W / 2, y + H / 2, W * 0.2, x + W / 2, y + H / 2, W * 0.78);        // pillow shading
    g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(0.7, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.20)');
    rr(x, y, W, H, rad); c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(120,118,110,0.5)'; c.lineWidth = 1; c.setLineDash([4, 3]); rr(x + 7, y + 7, W - 14, H - 14, rad - 4); c.stroke(); c.setLineDash([]);   // stitching
    for (const [fx, fy] of [[0.07, 0.07], [0.93, 0.07], [0.07, 0.93], [0.93, 0.93]]) {                    // quarter-turn fasteners
      const cx = x + W * fx, cy = y + H * fy; c.fillStyle = css([150, 152, 156]); c.beginPath(); c.arc(cx, cy, 4.5, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(40,40,44,0.7)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(cx - 3, cy); c.lineTo(cx + 3, cy); c.stroke();
    }
    if ((i + j) % 2 === 0) { c.fillStyle = css([92, 108, 130]); c.fillRect(x + W * 0.18, y + H * 0.78, W * 0.3, H * 0.07); c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(x + W * 0.18, y + H * 0.78, W * 0.3, 2); }   // blue hook-and-loop strip
    else { c.fillStyle = css([236, 234, 226]); c.fillRect(x + W * 0.56, y + H * 0.16, W * 0.26, H * 0.1); c.strokeStyle = 'rgba(60,60,60,0.5)'; c.lineWidth = 1; c.strokeRect(x + W * 0.56, y + H * 0.16, W * 0.26, H * 0.1);
      c.fillStyle = 'rgba(40,40,44,0.75)'; for (let k = 0; k < 3; k++) c.fillRect(x + W * 0.58, y + H * (0.185 + k * 0.025), W * R.range(0.12, 0.22), 2); }
  }
  pixels(c, w, h, d => { const f = fbmField(w, h, 256, 256, 1, 212); mulField(d, f, 0.05); mulField(d, fbmField(w, h, 4, 4, 3, 213), 0.035); });
});
def('glass-block', 0.8, 512, (c, w, h) => {
  const n = 4, s = w / n; c.fillStyle = css([176, 182, 180]); c.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = i * s + 4, y = j * s + 4, W = s - 8, g = c.createRadialGradient(x + W * 0.4, y + W * 0.35, W * 0.1, x + W / 2, y + W / 2, W * 0.75);
    g.addColorStop(0, css([212, 226, 226])); g.addColorStop(0.7, css([190, 208, 210])); g.addColorStop(1, css([168, 190, 194]));
    c.fillStyle = g; c.fillRect(x, y, W, W);
    c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = 2; c.strokeRect(x + 5, y + 5, W - 10, W - 10);
    c.strokeStyle = 'rgba(60,90,96,0.2)'; c.lineWidth = 1; c.strokeRect(x + 12, y + 12, W - 24, W - 24);
  }
  pixels(c, w, h, d => { mulField(d, fbmField(w, h, 24, 6, 3, 221), 0.06); });
});

/** Names of every surface texture. */
export const TEX_NAMES = Object.keys(G);
const ALIAS = { 'ceiling-flat': 'drywall', 'flat-white': 'drywall', 'paint': 'drywall' };

/** Real-world size [metersU, metersV] covered by one repeat of the texture. */
export function texSize(name) { const g = G[ALIAS[name] || name]; return g ? g.m : [1, 1]; }
export function hasTex(name) { return !!G[ALIAS[name] || name]; }

/** Cached, tileable surface texture by name (see TEX_NAMES). userData.size = meters per repeat. */
export function tex(name) {
  const n = ALIAS[name] || name, g = G[n];
  if (!g) throw new Error('tex: unknown texture "' + name + '"');
  const t = canvasTexture('tex:' + n, g.draw, { w: g.px[0], h: g.px[1], aniso: 8 });
  t.userData.size = g.m; t.name = n;
  return t;
}

// ---------------------------------------------------------------- utilities
/** Tileable grayscale (or tinted) noise texture. opts: { size=256, scale=8, oct=4, seed=1, contrast=1, color='#ffffff', base=0.5 } */
export function noiseTexture(opts = {}) {
  const { size = 256, scale = 8, oct = 4, seed = 1, contrast = 1, color = '#ffffff', base = 0.5 } = opts;
  const col = new THREE.Color(color);
  return canvasTexture(`noise:${size}:${scale}:${oct}:${seed}:${contrast}:${color}:${base}`, (c, w, h) => {
    const f = fbmField(w, h, scale, scale, oct, seed), img = c.createImageData(w, h), d = img.data;
    for (let i = 0, j = 0; i < f.length; i++, j += 4) { const v = Math.max(0, Math.min(1, base + (f[i] - 0.5) * 2 * contrast)) * 255; d[j] = v * col.r; d[j + 1] = v * col.g; d[j + 2] = v * col.b; d[j + 3] = 255; }
    c.putImageData(img, 0, 0);
  }, { size });
}

function drawPool(c, kind, x0, y0, s) {
  c.save(); c.translate(x0, y0); c.beginPath(); c.rect(0, 0, s, s); c.clip();
  c.fillStyle = '#000'; c.fillRect(0, 0, s, s);
  if (kind === 'round') {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.48);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.72)'); g.addColorStop(0.55, 'rgba(255,255,255,0.28)'); g.addColorStop(0.8, 'rgba(255,255,255,0.07)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, s, s);
  } else if (kind === 'rect' || kind === 'window') {
    const m = s * 0.06, steps = 14;                           // soft-edged rectangle: stacked shrinking rects
    for (let i = 0; i < steps; i++) { const k = m + i * s * 0.008; c.fillStyle = `rgba(255,255,255,${1 / steps * 1.2})`; c.fillRect(k, k, s - 2 * k, s - 2 * k); }
    if (kind === 'window') for (let i = -3; i <= 3; i++) {    // soft muntin shadows
      c.fillStyle = `rgba(0,0,0,${0.2 - Math.abs(i) * 0.04})`; c.fillRect(s / 2 - 3 + i * 2, 0, 6, s); c.fillRect(0, s / 2 - 3 + i * 2, s, 6);
    }
  } else if (kind === 'scallop') {
    // light cone washing down a wall: bright parabola near the top, fading down and sideways
    const img = c.getImageData(x0, y0, s, s), d = img.data;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const u = (x / s - 0.5) * 2, v = y / s, top = 0.05 + u * u * 0.5;
      let a = 0;
      if (v > top) { const t = (v - top) / (1 - top); a = Math.min(1, (v - top) * 10) * Math.pow(1 - t, 1.6) * Math.max(0, 1 - Math.abs(u) ** 2.4); }
      a *= Math.min(1, (1 - Math.abs(u)) * 4) * Math.min(1, (1 - v) * 5);
      const j = (y * s + x) * 4, k = Math.max(0, Math.min(1, a)) * 255; d[j] = d[j + 1] = d[j + 2] = k; d[j + 3] = 255;
    }
    c.restore(); c.putImageData(img, x0, y0); return;
  }
  c.restore();
}
/** UV rectangles [u0, v0, u1, v1] of the four shapes inside lightPoolAtlas(). */
export const POOL_UV = { round: [0.004, 0.504, 0.496, 0.996], rect: [0.504, 0.504, 0.996, 0.996], scallop: [0.004, 0.004, 0.496, 0.496], window: [0.504, 0.004, 0.996, 0.496] };
/** One 512 px atlas with all four fake-light shapes, white on black (brightness = light). Use with mats.decalMat() or AdditiveBlending. */
export function lightPoolAtlas() {
  return canvasTexture('pool:atlas', (c, w) => { const s = w / 2; drawPool(c, 'round', 0, 0, s); drawPool(c, 'rect', s, 0, s); drawPool(c, 'scallop', 0, s, s); drawPool(c, 'window', s, s, s); }, { size: 512, wrap: false, srgb: false });
}
/** Standalone soft light shape, white on black. kind: 'round' | 'rect' | 'scallop' | 'window'. Use with AdditiveBlending. */
export function lightPool(kind = 'round') {
  return canvasTexture('pool:' + kind, (c, w) => drawPool(c, kind, 0, 0, w), { size: 256, wrap: false, srgb: false });
}

/** Faint diagonal reflection streaks for window glass (white with low alpha). */
export function glassTexture() {
  return canvasTexture('glass:refl', (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(200,220,235,0.05)'; c.fillRect(0, 0, w, h);
    const g = c.createLinearGradient(0, 0, w, h * 0.8);
    for (const [s, a] of [[0, 0.02], [0.2, 0.02], [0.28, 0.16], [0.36, 0.03], [0.5, 0.02], [0.58, 0.1], [0.63, 0.02], [1, 0.05]]) g.addColorStop(s, `rgba(255,255,255,${a})`);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const v = c.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(255,255,255,0.07)'); v.addColorStop(0.4, 'rgba(255,255,255,0)'); v.addColorStop(1, 'rgba(20,30,40,0.06)');
    c.fillStyle = v; c.fillRect(0, 0, w, h);
  }, { size: 256, wrap: false });
}

const SIGN_STYLES = {
  sign: { bg: '#f1f0ea', fg: '#1d1f22', border: '#2a2c30' },
  plaque: { bg: '#2f3338', fg: '#ece9df', border: '#8a8d90' },
  brass: { bg: '#a88a4a', fg: '#2a2110', border: '#6e5a2c' },
  exit: { bg: '#f3f1ea', fg: '#a8261c', border: '#a8261c' },
  caution: { bg: '#e2b93b', fg: '#1c1a14', border: '#1c1a14' },
  safety: { bg: '#2c6b46', fg: '#f1f0ea', border: '#f1f0ea' },
  info: { bg: '#2b4f7e', fg: '#f1f0ea', border: '#f1f0ea' },
  label: { bg: '#ecebe4', fg: '#202225', border: null },
  whiteboard: { bg: '#f2f2ee', fg: '#1f3f7a', border: null },
  chalk: { bg: '#2f4a3c', fg: '#e9e7dc', border: null },
  paper: { bg: '#f0ede2', fg: '#26282b', border: null },
};
/**
 * Readable sign / label / door plaque / whiteboard text as a texture (not tileable).
 * text: string, '\n' separates lines (first line is the headline unless opts.even).
 * opts: { style='sign' (see SIGN_STYLES), w=512, h=256, bg, fg, border, sub, pad=0.08, align='center', weight='bold', even=false, radius=0.06, wear=true }
 * userData.aspect = w / h.
 */
export function signTexture(text, opts = {}) {
  const st = { ...SIGN_STYLES[opts.style || 'sign'] };
  const o = { w: 512, h: 256, pad: 0.08, align: 'center', weight: 'bold', even: false, radius: 0.06, wear: true, ...st, ...opts };
  o.w = THREE.MathUtils.ceilPowerOfTwo(o.w); o.h = THREE.MathUtils.ceilPowerOfTwo(o.h);          // WebGL1 needs power-of-two sizes for mipmaps
  const key = 'sign:' + JSON.stringify([text, o]);
  const t = canvasTexture(key, (c, w, h) => {
    const style = opts.style || 'sign', R = rng(hash(key));
    c.fillStyle = o.bg; c.fillRect(0, 0, w, h);
    if (style === 'plaque' || style === 'brass') {              // brushed plate
      pixels(c, w, h, d => { mulField(d, fbmField(w, h, 2, Math.min(256, h), 2, 5, 0.7), 0.08); });
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.12)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    } else if (style === 'whiteboard') {
      for (let i = 0; i < 14; i++) softBlob(c, R() * w, R() * h, R.range(40, 160), R.range(20, 60), [120, 130, 150], 0.05, R() * 3);
    } else if (style === 'chalk') {
      for (let i = 0; i < 22; i++) softBlob(c, R() * w, R() * h, R.range(40, 180), R.range(20, 70), [220, 225, 215], 0.045, R() * 3);
    }
    const lines = String(text).split('\n'), sub = o.sub ? String(o.sub).split('\n') : [];
    const all = lines.map((s, i) => ({ s, k: o.even || i === 0 || lines.length > 3 ? 1 : 0.62 })).concat(sub.map(s => ({ s, k: 0.42 })));
    const hand = style === 'whiteboard' || style === 'chalk';
    const font = px => `${hand ? 'italic ' : ''}${o.weight} ${Math.max(4, px)}px ${hand ? '"Comic Sans MS", "Segoe Print", "Bradley Hand", cursive, sans-serif' : 'Arial, Helvetica, "Liberation Sans", "DejaVu Sans", sans-serif'}`;
    const availW = w * (1 - 2 * o.pad), availH = h * (1 - 2 * o.pad * (w / h > 2 ? 1.4 : 1));
    let unitW = 0, unitH = 0;
    for (const L of all) { c.font = font(100 * L.k); unitW = Math.max(unitW, c.measureText(L.s).width); unitH += 100 * L.k * 1.18; }
    const scale = Math.min(availW / Math.max(1, unitW), availH / Math.max(1, unitH));
    let y = (h - unitH * scale) / 2;
    c.textBaseline = 'middle'; c.textAlign = o.align;
    const x = o.align === 'left' ? w * o.pad : o.align === 'right' ? w * (1 - o.pad) : w / 2;
    all.forEach((L, i) => {
      const px = 100 * L.k * scale, lh = px * 1.18;
      c.font = font(px);
      c.save(); c.translate(x, y + lh / 2);
      if (hand) c.rotate((R() - 0.5) * 0.02);
      if (style === 'plaque' || style === 'brass') { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillText(L.s, 1.5, 2); }
      c.fillStyle = i >= lines.length && o.subColor ? o.subColor : o.fg;
      c.globalAlpha = hand ? 0.9 : 1; c.fillText(L.s, 0, 0);
      c.restore(); y += lh;
    });
    if (o.border) {
      const b = Math.max(3, Math.round(Math.min(w, h) * 0.022)), r = Math.min(w, h) * o.radius;
      c.strokeStyle = o.border; c.lineWidth = b; const q = b * 1.6;
      c.beginPath(); c.moveTo(q + r, q); c.lineTo(w - q - r, q); c.quadraticCurveTo(w - q, q, w - q, q + r); c.lineTo(w - q, h - q - r); c.quadraticCurveTo(w - q, h - q, w - q - r, h - q);
      c.lineTo(q + r, h - q); c.quadraticCurveTo(q, h - q, q, h - q - r); c.lineTo(q, q + r); c.quadraticCurveTo(q, q, q + r, q); c.closePath(); c.stroke();
    }
    if (o.wear && !hand) pixels(c, w, h, d => { mulField(d, fbmField(w, h, 4, 4, 3, 9), 0.03); });
  }, { w: o.w, h: o.h, wrap: false, aniso: 8 });
  t.userData.aspect = o.w / o.h;
  return t;
}

// ---------------------------------------------------------------- outside views for windows
const VIEW_SKY = {
  day: [[0, [86, 138, 204]], [0.45, [142, 184, 226]], [0.8, [196, 216, 232]], [1, [222, 230, 232]]],
  dusk: [[0, [44, 52, 96]], [0.4, [104, 88, 128]], [0.7, [214, 136, 104]], [0.9, [244, 180, 112]], [1, [248, 204, 140]]],
  night: [[0, [10, 14, 28]], [0.6, [18, 24, 44]], [1, [36, 40, 62]]],
  overcast: [[0, [150, 158, 168]], [0.6, [184, 190, 196]], [1, [206, 210, 212]]],
};
/**
 * Soft-focus outside view for windows: a horizontally tileable panorama (sky, far treeline / skyline, ground).
 * time: 'day' | 'dusk' | 'night' | 'overcast'.  kind: 'suburb' | 'city' | 'rural'.
 * The horizon sits at v = VIEW_HORIZON (from the bottom). 1024 x 512 px.
 */
export const VIEW_HORIZON = 0.375;
export function viewTexture(time = 'day', kind = 'suburb') {
  if (!VIEW_SKY[time]) time = 'day';
  return canvasTexture(`view:${time}:${kind}`, (ctx, W, H) => {
    // painted small, then scaled up in two smooth steps: the result is a soft, out-of-focus backdrop (reads as distance)
    const w = 256, h = 128, lo = makeCanvas(w, h), c = lo.getContext('2d'), R = rng(hash(time + kind) + 7);
    const hz = Math.round(h * (1 - VIEW_HORIZON)), dark = time === 'night', dusk = time === 'dusk', over = time === 'overcast';
    const skyStops = VIEW_SKY[time], haze = skyStops[skyStops.length - 1][1];
    const sky = c.createLinearGradient(0, 0, 0, hz); for (const [s, col] of skyStops) sky.addColorStop(s, css(col)); c.fillStyle = sky; c.fillRect(0, 0, w, hz + 1);
    const wx = (x, r, fn) => { for (const o of [-w, 0, w]) { if (x + o + r < 0 || x + o - r > w) continue; c.save(); c.translate(o, 0); fn(); c.restore(); } };
    if (dark) for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(230,235,255,${R.range(0.25, 0.8)})`; c.fillRect(R() * w, R() * hz * 0.8, 1, 1); }
    else for (let i = 0; i < (over ? 14 : 7); i++) {
      const x = R() * w, y = R.range(hz * 0.05, hz * 0.62), r = R.range(16, 44), col = dusk ? [252, 196, 160] : over ? [226, 228, 230] : [252, 252, 250];
      wx(x, r * 2.2, () => { for (let k = 0; k < 5; k++) softBlob(c, x + (k - 2) * r * 0.42, y + (k % 2) * 2 - R() * 3, r * R.range(0.6, 1), r * 0.24, col, dusk ? 0.22 : 0.34); });
    }
    const tone = dark ? 0.13 : dusk ? 0.4 : over ? 0.78 : 1, hz2 = dark ? 0.1 : dusk ? 0.35 : 0.3;
    const far = (col, k) => mix(mul(col, tone), haze, k);
    const lit = () => (dark || dusk) && R() < (dark ? 0.45 : 0.3);
    // far ridge / distant tree mass
    c.fillStyle = css(far([98, 122, 128], 0.55)); c.beginPath(); c.moveTo(0, hz + 1);
    for (let x = 0; x <= w; x += 4) c.lineTo(x, hz - 7 - 4 * Math.sin(x / w * TAU * 2) - 3 * Math.sin(x / w * TAU * 5 + 1) - 1.5 * Math.sin(x / w * TAU * 13 + 2));
    c.lineTo(w, hz + 1); c.fill();
    const foliage = (x, base, r, k) => wx(x, r * 2.2, () => {
      const g0 = mul(kind === 'rural' ? [62, 92, 50] : [56, 88, 54], tone * R.range(0.8, 1.15));
      for (let i = 0; i < 9; i++) {
        const px = x + R.range(-r, r) * 0.8, py = base - r * R.range(0.35, 1.7), pr = r * R.range(0.35, 0.7), up = (base - py) / (r * 1.7);
        softBlob(c, px, py, pr * 1.3, pr * 1.2, far(mix(g0, mul(g0, 1.7), up * 0.6), k), 0.95);
      }
      c.fillStyle = css(far(mul(g0, 0.7), k)); c.fillRect(x - r * 0.75, base - r * 0.7, r * 1.5, r * 0.75);
      if (r > 7 && !dark) { c.fillStyle = css(far(mul([70, 56, 44], tone), k)); c.fillRect(x - 0.7, base - r * 0.4, 1.4, r * 0.42); }
    });
    if (kind === 'city') {
      for (let layer = 0; layer < 3; layer++) {
        const n = [20, 14, 9][layer], k = [0.55, 0.3, 0.1][layer];
        for (let i = 0; i < n; i++) {
          const bw = R.range(9, 22) * (1 + layer * 0.25), bh = [R.range(12, 34), R.range(18, 52), R.range(14, 40)][layer], x = R() * w, g = R.range(0.72, 1.08);
          const col = far(mul(R.pick([[132, 130, 132], [150, 152, 158], [142, 132, 122], [118, 126, 138]]), g), k);
          wx(x, bw, () => {
            const gr = c.createLinearGradient(x, 0, x + bw, 0); gr.addColorStop(0, css(mul(col, 1.06))); gr.addColorStop(1, css(mul(col, 0.9))); c.fillStyle = gr; c.fillRect(x, hz - bh, bw, bh + 2);
            for (let yy = hz - bh + 2; yy < hz - 1; yy += 3) for (let xx = x + 1.5; xx < x + bw - 1.5; xx += 3) {
              if (lit()) { c.fillStyle = css([255, 210, 140], 0.95); c.fillRect(xx, yy, 1.5, 1.6); } else if (!dark) { c.fillStyle = css(mul(col, R() < 0.3 ? 1.12 : 0.8), 0.6); c.fillRect(xx, yy, 1.5, 1.6); }
            }
          });
        }
      }
      for (let i = 0; i < 6; i++) foliage(R() * w, hz + 3, R.range(4, 7), 0.12);
    } else {
      for (let i = 0; i < 26; i++) foliage(R() * w, hz + 1, R.range(5, 10), hz2);
      const houses = kind === 'rural' ? 1 : 6;
      for (let i = 0; i < houses; i++) {
        const x = (i + R.range(0.2, 0.8)) * w / houses, bw = R.range(18, 28), bh = R.range(7, 10), g = R.range(0.88, 1.08);
        const wall = far(mul(kind === 'rural' ? [132, 62, 52] : R.pick([[204, 196, 180], [176, 184, 188], [192, 176, 152], [168, 174, 160], [188, 170, 160]]), g), 0.12), roof = far(mul([96, 88, 86], g), 0.12);
        wx(x, bw + 4, () => {
          const gr = c.createLinearGradient(0, hz - bh, 0, hz); gr.addColorStop(0, css(mul(wall, 0.9))); gr.addColorStop(1, css(wall)); c.fillStyle = gr; c.fillRect(x, hz - bh, bw, bh + 2);
          c.fillStyle = css(mul(wall, 0.84)); c.fillRect(x + bw * 0.62, hz - bh * 1.25, bw * 0.38, bh * 1.25 + 2);
          c.fillStyle = css(roof); c.beginPath(); c.moveTo(x - 2, hz - bh); c.lineTo(x + bw * 0.3, hz - bh - bw * 0.26); c.lineTo(x + bw * 0.66, hz - bh); c.fill();
          c.beginPath(); c.moveTo(x + bw * 0.58, hz - bh * 1.25); c.lineTo(x + bw * 0.81, hz - bh * 1.25 - bw * 0.16); c.lineTo(x + bw + 2, hz - bh * 1.25); c.fill();
          for (let k = 0; k < 3; k++) { c.fillStyle = lit() ? css([255, 204, 128]) : css(mul(wall, 0.6)); c.fillRect(x + 3 + k * (bw - 6) / 3, hz - bh + 2.5, 2.6, 3.2); }
          c.fillStyle = css(mul(wall, 1.12)); c.fillRect(x + bw * 0.4, hz - 5, 3, 5);
        });
      }
      for (let i = 0; i < 10; i++) foliage(R() * w, hz + 3, R.range(6, 13), 0.06);
      for (let i = 0; i < 14; i++) foliage(R() * w, hz + 4, R.range(2, 3.5), 0.04);
    }
    // ground
    const gcol = kind === 'city' ? [104, 104, 104] : kind === 'rural' ? [124, 132, 80] : [92, 124, 70];
    const gg = c.createLinearGradient(0, hz, 0, h); gg.addColorStop(0, css(far(gcol, 0.25))); gg.addColorStop(0.25, css(mul(gcol, tone * 0.96))); gg.addColorStop(1, css(mul(gcol, tone * 0.74)));
    c.fillStyle = gg; c.fillRect(0, hz + 2, w, h - hz);
    if (kind !== 'rural') {
      c.fillStyle = css(mul([124, 122, 120], tone)); c.fillRect(0, hz + 7, w, 7); c.fillStyle = css(mul([184, 182, 174], tone)); c.fillRect(0, hz + 5.5, w, 1.6); c.fillRect(0, hz + 14, w, 1.6);
      for (let i = 0; i < 5; i++) { const x = R() * w; wx(x, 12, () => { c.fillStyle = css(mul(R.pick([[150, 40, 36], [60, 70, 90], [200, 200, 196], [50, 52, 56], [120, 126, 130]]), tone)); c.fillRect(x, hz + 6.5, 9, 2.6); c.fillRect(x + 1.8, hz + 4.6, 5, 2.2); }); }
    } else for (let x = 0; x < w; x += 8) { c.fillStyle = css(mul([112, 98, 80], tone)); c.fillRect(x, hz + 5, 1, 5); c.fillRect(x, hz + 6.5, 8, 0.6); c.fillRect(x, hz + 8.5, 8, 0.6); }
    for (let i = 0; i < 46; i++) softBlob(c, R() * w, R.range(hz + 3, h), R.range(6, 28), R.range(2, 5), mul(gcol, tone * R.range(0.62, 1.22)), 0.3);
    if (dark || dusk) for (let i = 0; i < (kind === 'rural' ? 1 : 6); i++) { const x = R() * w; wx(x, 22, () => { softBlob(c, x, hz + 1, 18, 11, [255, 204, 130], dark ? 0.55 : 0.25); softBlob(c, x, hz + 10, 22, 6, [255, 204, 130], dark ? 0.32 : 0.12); c.fillStyle = css([255, 236, 190], dark ? 1 : 0.7); c.fillRect(x - 0.6, hz - 2.6, 1.6, 1.6); }); }
    if (dusk) softBlob(c, w * 0.3, hz - 3, 100, 30, [255, 190, 110], 0.42);
    if (!dark) { const hzg = c.createLinearGradient(0, hz - 16, 0, hz + 10); hzg.addColorStop(0, css(haze, 0)); hzg.addColorStop(0.6, css(haze, dusk ? 0.2 : 0.26)); hzg.addColorStop(1, css(haze, 0)); c.fillStyle = hzg; c.fillRect(0, hz - 16, w, 26); }   // atmospheric haze band
    const mid = makeCanvas(W / 2, H / 2), m = mid.getContext('2d');
    for (const q of [m, ctx]) { q.imageSmoothingEnabled = true; if ('imageSmoothingQuality' in q) q.imageSmoothingQuality = 'high'; }
    m.drawImage(lo, 0, 0, W / 2, H / 2); ctx.drawImage(mid, 0, 0, W, H);
    if (time === 'day') { ctx.fillStyle = 'rgba(255,252,244,0.10)'; ctx.fillRect(0, 0, W, H); }                 // slight over-exposure, as seen from indoors
  }, { w: 1024, h: 512, aniso: 4 });
}

/** Looking down on Earth from orbit (tileable): ocean, land, cloud swirls. For the cupola and station windows. 1024 px. */
export function earthTexture() {
  return canvasTexture('view:earth', (c, w, h) => {
    const land = fbmField(w, h, 3, 3, 6, 301, 0.55), cloud = fbmField(w, h, 4, 4, 6, 302, 0.6), det = fbmField(w, h, 24, 24, 3, 303), warp = fbmField(w, h, 2, 2, 3, 304);
    const img = c.createImageData(w, h), d = img.data;
    for (let i = 0, j = 0; i < land.length; i++, j += 4) {
      const L = land[i] + (det[i] - 0.5) * 0.08; let col;
      if (L < 0.5) col = mix([12, 30, 62], [22, 58, 96], Math.max(0, (L - 0.32) / 0.18));
      else if (L < 0.512) col = [54, 96, 116];
      else col = mix(mix([64, 76, 50], [118, 110, 82], Math.min(1, (L - 0.512) / 0.12)), [168, 152, 120], Math.max(0, (L - 0.64) / 0.12));
      const cl = Math.max(0, Math.min(1, (cloud[i] + (warp[i] - 0.5) * 0.3 - 0.5) / 0.24)) ** 1.4;
      col = mix(col, [226, 232, 238], cl * 0.85); col = mix(col, [110, 140, 180], 0.12);
      d[j] = col[0]; d[j + 1] = col[1]; d[j + 2] = col[2]; d[j + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  }, { size: 1024, aniso: 4 });
}

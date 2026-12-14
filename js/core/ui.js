// MyLifeVR in-world UI. Every panel is a canvas texture on a quad placed in the world (never head-locked),
// so the same UI works in VR, on desktop and on phones. Canvases are redrawn only when their content changes.
import * as THREE from '../three.js';

export const UI = {
  PX: 800,                 // canvas pixels per meter of panel
  dist: 1.6,               // m from the user to dialog panels
  top: -0.2,               // m: top edge of dialog panels relative to eye height
  width: 1.25,             // m: dialog width
  recenterDeg: 40,         // re-center panels when the user looks away more than this ...
  recenterSec: 1.5,        // ... for this long
  dockTop: -0.06,          // m: top edge of the task prompt strip relative to eye height (at dockDist)
  dockDist: 1.5,
  body: 44, small: 34, title: 50, button: 42,   // font sizes in canvas px (34 px = 3 cm capital height at 1.6 m)
  maxLines: 5,             // text lines per dialog page
  ink: '#1c2530', inkSoft: '#4b5665', paper: '#f7f4ee', paperEdge: '#cfc8ba', rule: '#ddd6c8',
  accent: '#2f6f8f'
};
export const FONT_STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
export const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${FONT_STACK}`;
export const METER_INFO = [
  { id: 'energy', label: 'Energy', color: '#c58a2e' },
  { id: 'skill', label: 'Skill', color: '#3d6f9f' },
  { id: 'bonds', label: 'Bonds', color: '#b05a6c' },
  { id: 'joy', label: 'Joy', color: '#4f8a5c' }
];

const pot = n => { let p = 64; while (p < n) p *= 2; return p; };
const _inv = new THREE.Matrix4(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');

// ---- canvas helpers ---------------------------------------------------------
export function roundRect(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arcTo(x + w, y, x + w, y + r, r);
  c.lineTo(x + w, y + h - r); c.arcTo(x + w, y + h, x + w - r, y + h, r);
  c.lineTo(x + r, y + h); c.arcTo(x, y + h, x, y + h - r, r);
  c.lineTo(x, y + r); c.arcTo(x, y, x + r, y, r);
  c.closePath();
}
/** Word-wrap `text` to `maxW` px with the font already set on the context. Honors \n. */
export function wrapText(c, text, maxW) {
  const out = [];
  for (const para of String(text ?? '').split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    let line = '';
    for (let w of words) {
      while (c.measureText(w).width > maxW && w.length > 1) {      // a single word wider than the line
        let n = w.length - 1;
        while (n > 1 && c.measureText(w.slice(0, n) + '-').width > maxW) n--;
        if (line) { out.push(line); line = ''; }
        out.push(w.slice(0, n) + '-'); w = w.slice(n);
      }
      const test = line ? line + ' ' + w : w;
      if (line && c.measureText(test).width > maxW) { out.push(line); line = w; } else line = test;
    }
    out.push(line);
  }
  while (out.length > 1 && out[out.length - 1] === '') out.pop();
  return out;
}
export function drawStar(c, cx, cy, r, filled, color) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    c[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  c.closePath();
  if (filled) { c.fillStyle = color; c.fill(); } else { c.fillStyle = '#e4ded2'; c.fill(); }
  c.lineWidth = 2; c.strokeStyle = filled ? color : '#b9b1a2'; c.stroke();
}
function shade(hex, f) {     // f < 1 darker, > 1 lighter
  const n = parseInt(String(hex).replace('#', ''), 16) || 0;
  const ch = s => Math.max(0, Math.min(255, Math.round(f <= 1 ? ((n >> s) & 255) * f : 255 - (255 - ((n >> s) & 255)) / f)));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
export { shade };

// ---- ring (progress / dwell) geometry cache ---------------------------------
const RING_STEPS = 32;
const ringCache = new Map();
function ringGeos(inner, outer) {
  const key = inner + ':' + outer;
  if (!ringCache.has(key)) {
    const list = [];
    for (let i = 0; i <= RING_STEPS; i++) list.push(new THREE.RingGeometry(inner, outer, 40, 1, Math.PI / 2, -Math.max(0.0001, (i / RING_STEPS) * Math.PI * 2)));
    ringCache.set(key, list);
  }
  return ringCache.get(key);
}
/** A flat progress ring. set(f) swaps between pre-built geometries, so nothing is allocated per frame. */
export function createRing(radius = 0.05, color = 0xffffff, thickness = 0.28) {
  const geos = ringGeos(1 - thickness, 1);
  const group = new THREE.Group();
  const track = new THREE.Mesh(geos[RING_STEPS], new THREE.MeshBasicMaterial({ color: 0x1c2530, transparent: true, opacity: 0.35, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const fill = new THREE.Mesh(geos[0], new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, transparent: true }));
  track.renderOrder = 28; fill.renderOrder = 29;
  group.add(track, fill); group.scale.setScalar(radius);
  group.userData.dynamic = true;
  return { group, fill, track, set(f) { const i = Math.max(0, Math.min(RING_STEPS, Math.round(f * RING_STEPS))); fill.geometry = geos[i]; fill.visible = i > 0; } };
}

// ---- Panel ------------------------------------------------------------------
const canvasPool = new Map();
function takeCanvas(w, h) {
  const key = w + 'x' + h, list = canvasPool.get(key);
  if (list && list.length) return list.pop();
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
function giveCanvas(c) { const key = c.width + 'x' + c.height; if (!canvasPool.has(key)) canvasPool.set(key, []); const l = canvasPool.get(key); if (l.length < 4) l.push(c); }

class Panel {
  /** opts: { width (m), blocks, accent, dark, interactive=true, order=10, pad=40, bar=true } */
  constructor(ui, opts) {
    this.ui = ui; this.opts = opts;
    this.widthM = Math.min(1.28, opts.width || UI.width);
    this.W = Math.round(this.widthM * UI.PX);
    this.accent = opts.accent || ui.accent;
    this.buttons = [];
    this.interactive = opts.interactive !== false;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    this.mesh.renderOrder = opts.order || 10;
    this.mesh.userData.dynamic = true;
    this.hl = new THREE.Mesh(ui._unitPlane, new THREE.MeshBasicMaterial({ color: new THREE.Color(this.accent), transparent: true, opacity: 0.2, depthTest: false, depthWrite: false, toneMapped: false }));
    this.hl.renderOrder = this.mesh.renderOrder + 1; this.hl.visible = false; this.hl.position.z = 0.001;
    this.mesh.add(this.hl);
    this.canvas = null; this.tex = null; this.H = 0; this.heightM = 0;
    this.hover = null;
    this.body = { selectable: false, panel: this, onHover() {}, isPanel: true };
    this.redraw(opts.blocks);
  }

  redraw(blocks) {
    if (blocks) this.blocks = blocks;
    const ui = this.ui, o = this.opts, pad = o.pad ?? 40, W = this.W;
    const s = ui.textScale;
    const mctx = ui._measure;
    const innerW = W - pad * 2 - (o.bar === false ? 0 : 10);
    const x0 = pad + (o.bar === false ? 0 : 10);
    // layout pass
    let y = pad;
    const laid = [];
    for (const b of this.blocks) { if (!b) continue; const h = BLOCKS[b.t].measure(mctx, b, innerW, s, this); laid.push([b, y, h]); y += h + (b.gap ?? 14); }
    const H = Math.min(1024, Math.round(y - 14 + pad));
    const cw = 1024, ch = pot(H);
    if (!this.canvas || this.canvas.height !== ch) {
      if (this.canvas) giveCanvas(this.canvas);
      if (this.tex) this.tex.dispose();
      this.canvas = takeCanvas(cw, ch);
      this.tex = new THREE.CanvasTexture(this.canvas);
      this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
      this.tex.generateMipmaps = true; this.tex.minFilter = THREE.LinearMipmapLinearFilter;
      this.mesh.material.map = this.tex; this.mesh.material.needsUpdate = true;
    }
    const c = this.canvas.getContext('2d');
    c.clearRect(0, 0, cw, ch);
    // background
    roundRect(c, 2, 2, W - 4, H - 4, 22);
    c.fillStyle = o.dark ? 'rgba(18,22,28,0.92)' : UI.paper; c.fill();
    c.lineWidth = 3; c.strokeStyle = o.dark ? 'rgba(255,255,255,0.25)' : UI.paperEdge; c.stroke();
    if (o.bar !== false && !o.dark) { roundRect(c, 14, 22, 9, H - 44, 4); c.fillStyle = this.accent; c.fill(); }
    this.buttons.length = 0;
    c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    for (const [b, by, bh] of laid) { c.save(); BLOCKS[b.t].draw(c, b, x0, by, innerW, bh, s, this); c.restore(); }
    this.tex.needsUpdate = true;
    // geometry + uvs for the used part of the canvas
    if (H !== this.H) {
      this.H = H; this.heightM = H / UI.PX;
      this.mesh.scale.set(this.widthM, this.heightM, 1);
      const uv = this.mesh.geometry.attributes.uv, u1 = W / cw, v0 = 1 - H / ch;
      uv.setXY(0, 0, 1); uv.setXY(1, u1, 1); uv.setXY(2, 0, v0); uv.setXY(3, u1, v0); uv.needsUpdate = true;
    }
    this.setHover(null);
    if (this.onLayout) this.onLayout();
  }

  /** Register a button drawn at canvas px rect. Returns the target object the input system talks to. */
  addButton(id, x, y, w, h, onSelect, extra) {
    const panel = this;
    const t = Object.assign({ selectable: true, id, x, y, w, h, panel, label: id,
      onSelect(info) { panel.ui._buttonSound(); if (onSelect) onSelect(id, info); },
      onHover(on) { panel.setHover(on ? t : (panel.hover === t ? null : panel.hover)); } }, extra);
    this.buttons.push(t);
    return t;
  }

  setHover(t) {
    this.hover = t;
    if (!t) { this.hl.visible = false; return; }
    // the highlight is a child of the unit-scaled mesh: work in 0..1 panel space
    this.hl.visible = true;
    this.hl.scale.set(t.w / this.W, t.h / this.H, 1);
    this.hl.position.set((t.x + t.w / 2) / this.W - 0.5, 0.5 - (t.y + t.h / 2) / this.H, 0.001);
  }

  /** Ray pick in world space. Returns distance or -1; the hit target is left in this.hit. */
  pick(origin, dir) {
    if (!this.mesh.visible || !this.interactive) return -1;
    _inv.copy(this.mesh.matrixWorld).invert();
    _o.copy(origin).applyMatrix4(_inv); _d.copy(dir).transformDirection(_inv);
    if (_d.z >= -1e-5 || _o.z <= 0) return -1;
    // local space is scaled (unit plane): solve there, measure the distance in world space
    const t = -_o.z / _d.z, lx = _o.x + _d.x * t, ly = _o.y + _d.y * t;
    if (lx < -0.5 || lx > 0.5 || ly < -0.5 || ly > 0.5) return -1;
    const px = (lx + 0.5) * this.W, py = (0.5 - ly) * this.H;
    this.hit = this.body;
    for (let i = 0; i < this.buttons.length; i++) { const b = this.buttons[i]; if (b.enabled !== false && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) { this.hit = b; break; } }
    _v.set(lx, ly, 0).applyMatrix4(this.mesh.matrixWorld);
    return _v.distanceTo(origin);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.mesh.parent) this.mesh.parent.remove(this.mesh);
    this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.hl.material.dispose();
    if (this.tex) this.tex.dispose();
    if (this.canvas) giveCanvas(this.canvas);
    this.canvas = null; this.buttons.length = 0;
  }
}

// ---- blocks: measure(ctx, block, width, textScale, panel) -> px height; draw(ctx, block, x, y, w, h, textScale, panel) ----
function drawButton(c, panel, b, x, y, w, h, s) {
  const primary = !!b.primary, off = b.disabled === true;
  roundRect(c, x, y, w, h, 12);
  c.fillStyle = off ? '#e9e5dc' : primary ? panel.accent : '#ffffff'; c.fill();
  c.lineWidth = 3; c.strokeStyle = off ? '#c9c2b4' : primary ? shade(panel.accent, 0.75) : shade(panel.accent, 0.9); c.stroke();
  const ink = off ? '#8d8676' : primary ? '#ffffff' : UI.ink;
  c.textAlign = b.align === 'left' ? 'left' : 'center';
  const tx = b.align === 'left' ? x + 24 : x + w / 2;
  const fs = b._fs || (b.size || UI.button) * s;
  c.font = font(fs, 650); c.fillStyle = ink;
  const lines = b._lines || [b.label];
  const hintLines = b._hint || [];
  const lh = fs * 1.18, hs = UI.small * s, hlh = hs * 1.2;
  const total = lines.length * lh + hintLines.length * hlh;
  let ty = y + (h - total) / 2 + fs * 0.86;
  for (const l of lines) { c.fillText(l, tx, ty); ty += lh; }
  if (hintLines.length) {
    c.font = font(hs, 500); c.fillStyle = off ? '#8d8676' : primary ? 'rgba(255,255,255,0.92)' : UI.inkSoft;
    ty += hs * 0.9 - fs * 0.86 + 2;
    for (const l of hintLines) { c.fillText(l, tx, ty); ty += hlh; }
  }
  c.textAlign = 'left';
  if (!off) panel.addButton(b.id ?? b.label, x, y, w, h, b.onSelect, { label: b.label, instant: !!b.instant, onEnter: b.onEnter });
}
function fitButton(c, b, w, s) {     // wrap label and hint for width w; returns needed height
  let fs = (b.size || UI.button) * s; const hs = UI.small * s;
  // shrink (not below 34 px) rather than break a single long word across lines
  const longest = String(b.label ?? '').split(/\s+/).reduce((a, x) => (x.length > a.length ? x : a), '');
  c.font = font(fs, 650);
  while (fs > 34 && c.measureText(longest).width > w - 40) { fs -= 2; c.font = font(fs, 650); }
  b._fs = fs;
  b._lines = wrapText(c, b.label, w - 40);
  b._hint = [];
  if (b.hint) { c.font = font(hs, 500); b._hint = wrapText(c, b.hint, w - 40); }
  return Math.max(100, Math.round(b._lines.length * fs * 1.18 + b._hint.length * hs * 1.2 + 34));
}

const BLOCKS = {
  space: { measure: (c, b) => b.h || 10, draw() {} },
  rule: { measure: () => 3, draw(c, b, x, y, w) { c.fillStyle = UI.rule; c.fillRect(x, y, w, 3); } },
  tag: {
    measure: (c, b, w, s) => UI.small * s * 1.25,
    draw(c, b, x, y, w, h, s, p) {
      c.font = font(UI.small * s, 700); const tw = c.measureText(b.text).width;
      roundRect(c, x, y, tw + 32, h, 8); c.fillStyle = b.color || p.accent; c.fill();
      c.fillStyle = '#ffffff'; c.fillText(b.text, x + 16, y + h * 0.76);
    }
  },
  title: {
    measure(c, b, w, s) { const fs = (b.size || UI.title) * s; c.font = font(fs, 700); b._l = wrapText(c, b.text, w); return b._l.length * fs * 1.16; },
    draw(c, b, x, y, w, h, s, p) {
      const fs = (b.size || UI.title) * s; c.font = font(fs, 700); c.fillStyle = b.color || (p.opts.dark ? '#ffffff' : UI.ink);
      if (b.align === 'center') c.textAlign = 'center';
      b._l.forEach((l, i) => c.fillText(l, b.align === 'center' ? x + w / 2 : x, y + fs * 0.9 + i * fs * 1.16));
    }
  },
  text: {
    measure(c, b, w, s) {
      const fs = (b.size || UI.body) * s; c.font = font(fs, b.weight || 500);
      b._l = b.lines || wrapText(c, b.text, w);
      return Math.max(b._l.length, b.minLines || 0) * fs * 1.32;
    },
    draw(c, b, x, y, w, h, s, p) {
      const fs = (b.size || UI.body) * s; c.font = (b.italic ? 'italic ' : '') + font(fs, b.weight || 500);
      c.fillStyle = b.color || (p.opts.dark ? '#f2f2f2' : b.soft ? UI.inkSoft : UI.ink);
      if (b.align === 'center') c.textAlign = 'center';
      b._l.forEach((l, i) => c.fillText(l, b.align === 'center' ? x + w / 2 : x, y + fs * 0.98 + i * fs * 1.32));
    }
  },
  // one row: small soft text on the left, buttons on the right (dialog footer)
  footer: {
    measure: (c, b, w, s) => Math.round(100 * Math.max(1, s * 0.95)),
    draw(c, b, x, y, w, h, s, p) {
      let bx = x + w;
      const items = b.items || [];
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        c.font = font(UI.button * s, 650);
        const bw = Math.max(it.w || 0, Math.round(c.measureText(it.label).width + 80), 200);
        bx -= bw; it._lines = [it.label]; it._hint = [];
        drawButton(c, p, it, bx, y, bw, h, s); bx -= 26;
      }
      if (b.note) { c.font = font(UI.small * s, 500); c.fillStyle = UI.inkSoft; c.fillText(b.note, x, y + h / 2 + UI.small * s * 0.35); }
    }
  },
  // stacked or 2-column big buttons (choices, menus)
  buttons: {
    measure(c, b, w, s) {
      const n = b.items.length, gap = 26;
      let cols = b.cols || 1;
      if (!b.cols && n >= 3) {       // two columns when every label fits in two lines there (hints in one)
        const cw = (w - gap) / 2; cols = 2;
        for (const it of b.items) {
          c.font = font((it.size || UI.button) * s, 650);
          const words = String(it.label).split(/\s+/);
          if (wrapText(c, it.label, cw - 40).length > 2 || words.some(x => c.measureText(x).width > cw - 40)) cols = 1;
          if (it.hint) { c.font = font(UI.small * s, 500); if (c.measureText(it.hint).width > cw - 40) cols = 1; }
        }
      }
      b._cols = cols; b._cw = (w - gap * (cols - 1)) / cols;
      b._rows = [];
      let total = 0;
      for (let i = 0; i < n; i += cols) {
        let rh = 0;
        for (let k = i; k < Math.min(n, i + cols); k++) rh = Math.max(rh, fitButton(c, b.items[k], b._cw, s));
        if (b.rowH) rh = Math.max(rh, b.rowH);
        b._rows.push(rh); total += rh + (i ? gap : 0);
      }
      return total;
    },
    draw(c, b, x, y, w, h, s, p) {
      const gap = 26; let ry = y, r = 0;
      for (let i = 0; i < b.items.length; i += b._cols, r++) {
        for (let k = i; k < Math.min(b.items.length, i + b._cols); k++) drawButton(c, p, b.items[k], x + (k - i) * (b._cw + gap), ry, b._cw, b._rows[r], s);
        ry += b._rows[r] + gap;
      }
    }
  },
  // four meters as calm bars: { meters: {energy,..}, deltas?: {...} }
  meters: {
    measure: (c, b, w, s) => Math.round((UI.small * s) * 1.25 + 30),
    draw(c, b, x, y, w, h, s) {
      const n = METER_INFO.length, gap = 28, cw = (w - gap * (n - 1)) / n, fs = UI.small * s;
      METER_INFO.forEach((m, i) => {
        const mx = x + i * (cw + gap), v = Math.max(0, Math.min(10, +(b.meters && b.meters[m.id]) || 0));
        c.font = font(fs, 650); c.fillStyle = UI.ink; c.fillText(m.label, mx, y + fs * 0.85);
        const d = b.deltas && b.deltas[m.id];
        if (d) { c.textAlign = 'right'; c.fillStyle = d > 0 ? '#2f7a48' : '#a8503f'; c.fillText((d > 0 ? '+' : '') + d, mx + cw, y + fs * 0.85); c.textAlign = 'left'; }
        const by = y + fs * 1.25, bh = 20;
        roundRect(c, mx, by, cw, bh, 8); c.fillStyle = '#e2dccf'; c.fill();
        if (v > 0) { roundRect(c, mx, by, Math.max(16, cw * v / 10), bh, 8); c.fillStyle = m.color; c.fill(); }
        c.lineWidth = 2; c.strokeStyle = '#b8b09f'; roundRect(c, mx, by, cw, bh, 8); c.stroke();
      });
    }
  },
  // labeled bars: { rows: [{ label, value 0..1, color, note }] }
  bars: {
    measure: (c, b, w, s) => b.rows.length * Math.round(UI.small * s * 1.7),
    draw(c, b, x, y, w, h, s, p) {
      const fs = UI.small * s, rh = Math.round(fs * 1.7);
      c.font = font(fs, 600);
      let lw = b.labelW || 250;          // widen the label column to the longest label (bars keep at least 40% of the row)
      for (const r of b.rows) lw = Math.max(lw, c.measureText(String(r.label)).width + 24);
      lw = Math.min(lw, w * 0.6);
      b.rows.forEach((r, i) => {
        const ry = y + i * rh;
        c.font = font(fs, 600); c.fillStyle = UI.ink; c.fillText(r.label, x, ry + fs * 1.0);
        const bx = x + lw, bw = w - lw - (r.note ? 150 : 0), bh = 22, by = ry + (rh - bh) / 2;
        roundRect(c, bx, by, bw, bh, 8); c.fillStyle = '#e2dccf'; c.fill();
        const v = Math.max(0, Math.min(1, r.value || 0));
        if (v > 0) { roundRect(c, bx, by, Math.max(16, bw * v), bh, 8); c.fillStyle = r.color || p.accent; c.fill(); }
        if (r.note) { c.textAlign = 'right'; c.fillStyle = UI.inkSoft; c.fillText(r.note, x + w, ry + fs * 1.0); c.textAlign = 'left'; }
      });
    }
  },
  // rows of "label ..... stars"
  starRows: {
    measure: (c, b, w, s) => b.rows.length * Math.round(UI.small * s * 1.65),
    draw(c, b, x, y, w, h, s, p) {
      const fs = UI.small * s, rh = Math.round(fs * 1.65);
      b.rows.forEach((r, i) => {
        const ry = y + i * rh;
        c.font = font(fs, 600); c.fillStyle = UI.ink;
        let label = r.label; while (label.length > 4 && c.measureText(label).width > w - 190) label = label.slice(0, -2);
        c.fillText(label === r.label ? label : label + '…', x, ry + fs * 1.0);
        for (let k = 0; k < 3; k++) drawStar(c, x + w - 140 + k * 52, ry + rh / 2, 20, k < r.stars, '#c9962e');
      });
    }
  },
  stars: {
    measure: (c, b) => (b.size || 34) * 2 + 8,
    draw(c, b, x, y, w, h) { const r = b.size || 34, n = b.max || 3, tw = n * r * 2.4; for (let k = 0; k < n; k++) drawStar(c, x + (b.align === 'left' ? r : (w - tw) / 2 + r * 1.2) + k * r * 2.4, y + r + 4, r, k < b.value, '#c9962e'); }
  },
  draw: { measure: (c, b) => b.h, draw(c, b, x, y, w, h, s, p) { b.draw(c, x, y, w, h, s, p); } }
};

// ---- the UI system ----------------------------------------------------------
export class UISystem {
  constructor(app) {
    this.app = app;
    this.accent = UI.accent;
    this.textScale = 1;
    this.root = new THREE.Group(); this.root.name = 'ui-root';
    this.anchor = new THREE.Group(); this.anchor.name = 'ui-anchor';
    this.labelRoot = new THREE.Group(); this.labelRoot.name = 'ui-labels';
    this.root.add(this.anchor, this.labelRoot);
    this._unitPlane = new THREE.PlaneGeometry(1, 1);
    const mc = document.createElement('canvas'); mc.width = 8; mc.height = 8;
    this._measure = mc.getContext('2d');
    this.stack = [];            // modal stack (top is interactive)
    this.extra = [];            // persistent interactive panels (hub dock, cards)
    this.labels = [];
    this.labelTex = new Map();
    this.hud = null; this.hudState = { day: 0, time: '', place: '', meters: null, show: false };
    this.promptPanel = null; this.promptText = null; this.promptOpts = null;
    this.toastPanel = null; this.toastUntil = 0;
    this.timePanel = null;
    this.progressBar = null;
    this.dockItems = [];        // [{ group, h }] stacked under the prompt strip (timing gauge, task widgets)
    this.awayTime = 0; this.targetYaw = 0; this.anchorYaw = 0; this.recentering = false;
    this.showDock = false;      // in-world Menu button on the HUD / prompt strips (VR, gaze, headless)
    this.onMenu = null;
    this.readingOpen = false;
    this.hit = null;
    this.onSkipTask = null;
  }

  setAccent(hex) { this.accent = /^#[0-9a-fA-F]{6}$/.test(hex || '') ? hex : UI.accent; }
  setTextScale(s) { this.textScale = [1, 1.15, 1.3].includes(s) ? s : 1; }
  _buttonSound() { this.app.audio.ui('select'); }

  // ---- placement ----
  /** Put the panel anchor at the user's head, facing `yaw` (default: where the head faces now). */
  place(yaw) {
    const cam = this.app.camera;
    cam.updateMatrixWorld(true);
    cam.getWorldPosition(_v);
    const floor = this.app.rig.position.y;
    this.anchor.position.set(_v.x, Math.max(floor + 1.0, Math.min(floor + 1.9, _v.y)), _v.z);
    this.anchorYaw = this.targetYaw = (yaw === undefined ? this.app.headYaw() : yaw);
    this.anchor.rotation.set(0, this.anchorYaw, 0);
    this.awayTime = 0; this.recentering = false; this.placed = true;
    this.anchor.updateMatrixWorld(true);
  }
  _ensurePlaced() { if (!this.placed) this.place(); }
  _seat(panel, yTop, dist = UI.dist, x = 0) {       // position a panel in the anchor: top edge at yTop
    if (panel.disposed) return;
    const y = yTop - panel.heightM / 2;
    panel.mesh.position.set(x, y, -dist);
    panel.mesh.rotation.set(Math.atan2(y, dist) * 0.85, x ? Math.atan2(-x, dist) : 0, 0);
    if (panel.mesh.parent !== this.anchor) this.anchor.add(panel.mesh);
    panel.mesh.updateMatrixWorld(true);
  }

  /** Where the bottom edge of a seated (tilted) panel appears, as a height at distance `dist` along the same view ray. */
  _bottomAt(panel, dist) {
    const y = panel.yTop - panel.heightM / 2, th = Math.atan2(y, panel.dist) * 0.85, h2 = panel.heightM / 2;
    const by = y - h2 * Math.cos(th), bz = panel.dist + h2 * Math.sin(th);     // sin(th) < 0 below eye: the bottom comes closer
    return by * dist / Math.max(0.3, bz);
  }

  // ---- generic panels ----
  /** Low-level: open a panel in front of the user. Returns the Panel (panel.redraw(blocks), ui.close(panel)). */
  open(opts) {
    const p = new Panel(this, opts);
    p.yTop = opts.yTop ?? UI.top; p.dist = opts.dist ?? UI.dist; p.x = opts.x || 0;
    p.onLayout = () => { this._seat(p, p.yTop, p.dist, p.x); this._refresh(); };
    this._seat(p, p.yTop, p.dist, p.x);
    if (opts.persistent) this.extra.push(p);
    return p;
  }
  /** A persistent interactive panel placed in the world by the caller (hub dock, signs). Set panel.mesh.position yourself. */
  worldPanel(opts, parent) {
    const p = new Panel(this, opts);
    this.extra.push(p);
    if (parent) parent.add(p.mesh);
    this._refresh();
    return p;
  }
  close(panel) {
    if (!panel) return;
    let i = this.extra.indexOf(panel); if (i >= 0) this.extra.splice(i, 1);
    i = this.stack.findIndex(m => m.panel === panel); if (i >= 0) this.stack.splice(i, 1);
    if (this.hit && this.hit.panel === panel) this.hit = null;
    panel.dispose();
    this._refresh();
  }

  /** Modal: resolves with the id of the button that closed it. spec: { type, blocks | build(), width, yTop, onButton?(id) -> false to stay open, primary, secondary } */
  modal(spec) {
    return new Promise(resolve => {
      const m = { spec, type: spec.type || 'card', resolve, panel: null, shownAt: this.app.time };
      m.finish = id => { if (m.done) return; m.done = true; this.close(m.panel); resolve(id); };
      const wire = blocks => {
        for (const b of blocks) {
          if (!b || !(b.t === 'buttons' || b.t === 'footer')) continue;
          for (const it of b.items) {
            if (it._wired) continue; it._wired = true;
            const user = it.onSelect;
            it.onSelect = () => {
              if (user && user(it.id ?? it.label, m) === false) return;
              if (it.stay) return;
              m.finish(it.id ?? it.label);
            };
          }
        }
        return blocks;
      };
      m.rebuild = () => m.panel.redraw(wire(spec.build ? spec.build(m) : spec.blocks));
      if (spec.yaw !== undefined) this.place(spec.yaw); else this._ensurePlaced();
      m.panel = this.open({ width: spec.width, blocks: wire(spec.build ? spec.build(m) : spec.blocks), accent: spec.accent, yTop: spec.yTop, order: 12 + this.stack.length * 2 });
      this.stack.push(m);
      this._refresh();
      if (spec.speak) this._speak(spec.speak);
    });
  }
  get top() { return this.stack.length ? this.stack[this.stack.length - 1] : null; }

  _refresh() {
    // only the top modal is visible; HUD sits under it; prompt hides while a modal is up
    const top = this.top;
    for (const m of this.stack) m.panel.mesh.visible = m === top;
    const reading = !!top;
    if (reading !== this.readingOpen) { this.readingOpen = reading; this.app.onReading?.(reading); }
    const hudOn = !!top && this.hudState.show && (top.type === 'say' || top.type === 'choice' || top.type === 'fact' || top.type === 'task');
    if (hudOn) { this._drawHud(); this._seat(this.hud, this._bottomAt(top.panel, top.panel.dist) - 0.025, top.panel.dist); }
    if (this.hud) this.hud.mesh.visible = hudOn;
    if (this.promptPanel) this.promptPanel.mesh.visible = !top;
    for (const p of this.extra) p.mesh.visible = !top;
    if (this.progressBar) this.progressBar.visible = !top && !!this.promptPanel && this.progressBar.userData.on;
    this._layoutDock();
  }

  /** Stack the task dock under eye level: prompt strip, progress bar, dock items, then the toast. */
  _layoutDock() {
    const top = this.top, D = UI.dockDist;
    let y = UI.dockTop;
    const tilt = yy => Math.atan2(yy, D) * 0.85;
    if (this.promptPanel) {
      this._seat(this.promptPanel, y, D);
      y -= this.promptPanel.heightM;
      if (this.progressBar) { this.progressBar.position.set(0, y - 0.03, -D); this.progressBar.rotation.set(tilt(y - 0.03), 0, 0); }
      y -= 0.06;
    }
    this.dockItems = this.dockItems.filter(d => d.group.parent === this.anchor);
    for (const d of this.dockItems) {
      d.group.position.set(0, y - d.h / 2, -D); d.group.rotation.set(tilt(y - d.h / 2), 0, 0);
      d.group.visible = !top;
      y -= d.h + 0.03;
    }
    if (this.toastPanel) {
      if (top) this._seat(this.toastPanel, Math.min(0, top.panel.yTop + 0.03 + this.toastPanel.heightM), top.panel.dist - 0.05);
      else if (this.promptPanel) this._seat(this.toastPanel, UI.dockTop + 0.03 + this.toastPanel.heightM, D);   // above the strip: keep the work area clear
      else this._seat(this.toastPanel, y - 0.01, D);
    }
  }
  /** A group stacked under the prompt strip (for task widgets such as the timing gauge). h = height in meters. */
  dockGroup(h = 0.1) {
    const g = new THREE.Group(); g.userData.dynamic = true;
    this._ensurePlaced(); this.anchor.add(g);
    this.dockItems.push({ group: g, h });
    this._layoutDock();
    return g;
  }

  // ---- dialog pieces ----
  /** Split text into dialog pages of at most UI.maxLines lines, breaking at sentence ends when possible. */
  paginate(text, widthPx, size = UI.body) {
    const c = this._measure, s = this.textScale; c.font = font(size * s, 500);
    const maxLines = s > 1.2 ? UI.maxLines - 1 : UI.maxLines;
    const all = wrapText(c, text, widthPx);
    if (all.length <= maxLines) return [all];
    const sentences = String(text).match(/[^.!?\n]+[.!?]+["')\]]*\s*|[^.!?\n]+$|\n/g) || [String(text)];
    const pages = []; let cur = '';
    const flush = () => { if (cur.trim()) { const l = wrapText(c, cur.trim(), widthPx); for (let i = 0; i < l.length; i += maxLines) pages.push(l.slice(i, i + maxLines)); } cur = ''; };
    for (const sen of sentences) {
      const test = cur + sen;
      if (cur && wrapText(c, test.trim(), widthPx).length > maxLines) { flush(); cur = sen; } else cur = test;
    }
    flush();
    return pages.length ? pages : [all.slice(0, maxLines)];
  }
  _innerW(width = UI.width) { return Math.round(Math.min(1.28, width) * UI.PX) - 90; }

  /** Spoken line. { who, text, style: 'me'|'narrator'|'other', button } -> Promise (resolved on Next / primary). */
  async say({ who, text, style, button, accent, type = 'say' } = {}) {
    const pages = this.paginate(text, this._innerW());
    for (let i = 0; i < pages.length; i++) {
      const last = i === pages.length - 1;
      const blocks = [];
      if (who && style !== 'narrator') blocks.push({ t: 'title', text: who, size: 40, color: shade(accent || this.accent, 0.72), gap: 8 });
      blocks.push({ t: 'text', lines: pages[i], italic: style === 'narrator', soft: style === 'narrator', gap: 18 });
      blocks.push({ t: 'footer', note: pages.length > 1 ? `${i + 1} of ${pages.length}` : '', items: [{ id: 'next', label: last ? (button || 'Next') : 'More', primary: true }] });
      const r = await this.modal({ type, blocks, accent, primary: 'next', speak: i === 0 ? text : null, keepAnchor: true });
      if (r === ABORT) return ABORT;
    }
  }

  /** Choice. { prompt, options: [{ label, hint }] } -> Promise<index>. */
  async choice({ prompt, options = [], accent } = {}) {
    const blocks = [];
    if (prompt) blocks.push({ t: 'text', text: prompt, weight: 650, size: 46, gap: 22 });
    blocks.push({ t: 'buttons', items: options.slice(0, 4).map((o, i) => ({ id: i, label: String(o.label ?? `Option ${i + 1}`), hint: o.hint ? String(o.hint) : '' })) });
    const m = this.modal({ type: 'choice', blocks, accent, yTop: -0.12, speak: prompt });
    this.top.choiceCount = Math.min(4, options.length);
    return m;
  }

  /** "Did you know?" card. { title, text, source } -> Promise. */
  async fact({ title, text, source, accent } = {}) {
    const pages = this.paginate(text, this._innerW(), 42);
    for (let i = 0; i < pages.length; i++) {
      const blocks = [{ t: 'tag', text: 'DID YOU KNOW?', gap: 12 }];
      if (title) blocks.push({ t: 'title', text: title, size: 46, gap: 8 });
      blocks.push({ t: 'text', lines: pages[i], size: 42, gap: 12 });
      if (source && i === pages.length - 1) blocks.push({ t: 'text', text: 'Source: ' + source, size: UI.small, soft: true, gap: 10 });
      blocks.push({ t: 'footer', note: pages.length > 1 ? `${i + 1} of ${pages.length}` : '', items: [{ id: 'next', label: i === pages.length - 1 ? 'Got it' : 'More', primary: true }] });
      const r = await this.modal({ type: 'fact', blocks, accent, primary: 'next', speak: i === 0 ? `${title || ''}. ${text}` : null });
      if (r === ABORT) return ABORT;
    }
  }

  /** Generic card. { tag, title, lines: [string], blocks, buttons: [{ id, label, primary, hint }], width, type } -> Promise<buttonId>. */
  card({ tag, title, lines = [], blocks = [], buttons = [{ id: 'ok', label: 'OK', primary: true }], width, type = 'card', accent, yTop, cols, footer = false } = {}) {
    const b = [];
    if (tag) b.push({ t: 'tag', text: tag, gap: 12 });
    if (title) b.push({ t: 'title', text: title, gap: 10 });
    for (const l of lines) b.push({ t: 'text', text: l, gap: 10 });
    for (const x of blocks) b.push(x);
    if (buttons.length) b.push(footer ? { t: 'footer', items: buttons } : { t: 'buttons', items: buttons, cols: cols || (buttons.length > 1 ? 2 : 1) });
    const prim = buttons.find(x => x.primary);
    return this.modal({ type, blocks: b, width, accent, yTop, primary: prim ? (prim.id ?? prim.label) : undefined });
  }

  // ---- HUD strip ----
  setHud(state) {
    Object.assign(this.hudState, state);
    this.hudDirty = true;
    if (this.hud && this.hud.mesh.visible) this._drawHud();
  }
  _hudBlocks() {
    const st = this.hudState, dock = this.showDock, ui = this;
    return [{ t: 'draw', h: 100, gap: 0, draw(c, x, y, w, h, s, p) {
      let cx = x;
      if (dock) { drawButton(c, p, { id: 'menu', label: 'Menu', size: 36, onSelect: () => ui.onMenu && ui.onMenu(), _lines: ['Menu'], _hint: [] }, x, y + 2, 150, h - 4, 1); cx += 172; }
      c.font = font(36, 700); c.fillStyle = UI.ink; c.fillText(st.day ? `Day ${st.day}` : 'Today', cx, y + 40);
      c.font = font(34, 500); c.fillStyle = UI.inkSoft; c.fillText(st.time || '', cx, y + 84);
      const mx0 = cx + 190, n = METER_INFO.length, gap = 22, cw = (x + w - mx0 - gap * (n - 1)) / n;
      METER_INFO.forEach((m, i) => {
        const mx = mx0 + i * (cw + gap), v = Math.max(0, Math.min(10, +(st.meters && st.meters[m.id]) || 0));
        c.font = font(34, 600); c.fillStyle = UI.ink; c.fillText(m.label, mx, y + 40);
        roundRect(c, mx, y + 60, cw, 22, 8); c.fillStyle = '#e2dccf'; c.fill();
        if (v > 0) { roundRect(c, mx, y + 60, Math.max(16, cw * v / 10), 22, 8); c.fillStyle = m.color; c.fill(); }
        c.lineWidth = 2; c.strokeStyle = '#b8b09f'; roundRect(c, mx, y + 60, cw, 22, 8); c.stroke();
      });
    } }];
  }
  _drawHud() {
    if (!this.hud) { this.hud = new Panel(this, { width: UI.width, blocks: this._hudBlocks(), pad: 14, bar: false, order: 11 }); this.hudDirty = false; this.hudDock = this.showDock; return; }
    if (this.hudDirty || this.hudDock !== this.showDock) { this.hud.redraw(this._hudBlocks()); this.hudDirty = false; this.hudDock = this.showDock; }
  }

  // ---- prompt strip, progress, toast, timecard ----
  /** One-line task instruction docked low. opts: { action: 'Strike', onAction(), instant } adds a selectable button that fires primary. */
  prompt(text, opts = null) {
    if (text == null) {
      if (this.promptPanel) { const p = this.promptPanel; this.promptPanel = null; this.close(p); }
      if (this.progressBar) { this.progressBar.visible = false; this.progressBar.userData.on = false; }
      this.promptText = null; this.promptOpts = null;
      return;
    }
    text = String(text);
    if (this.promptPanel && text === this.promptText && opts === this.promptOpts && this.promptDock === this.showDock) return;
    this.promptText = text; this.promptOpts = opts; this.promptDock = this.showDock;
    const ui = this, dock = this.showDock, s = this.textScale;
    const act = opts && opts.action ? opts : null;
    const blocks = [{ t: 'draw', gap: 0, h: 0, draw(c, x, y, w, h, s2, p) {
      let tx = x, tw = w;
      if (dock) { drawButton(c, p, { id: 'menu', label: 'Menu', size: 36, onSelect: () => ui.onMenu && ui.onMenu(), _lines: ['Menu'], _hint: [] }, x, y, 150, h, 1); tx += 172; tw -= 172; }
      if (act) {
        c.font = font(40, 650); const bw = Math.max(190, c.measureText(act.action).width + 70);
        drawButton(c, p, { id: 'action', label: act.action, primary: true, size: 40, instant: !!act.instant, onEnter: act.onEnter, onSelect: () => (act.onAction ? act.onAction() : ui.app.input.emit('primary', { source: 'button' })), _lines: [act.action], _hint: [] }, x + w - bw, y, bw, h, 1);
        tw -= bw + 22;
      }
      c.font = font(40 * s2, 600); c.fillStyle = UI.ink;
      const lines = this._lines;
      const lh = 40 * s2 * 1.25, y0 = y + (h - lines.length * lh) / 2 + 40 * s2 * 0.92;
      lines.forEach((l, i) => c.fillText(l, tx, y0 + i * lh));
    } }];
    // measure text first so the strip is as tall as it needs to be
    const W = Math.round(1.2 * UI.PX) - 52;
    let tw = W - (dock ? 172 : 0);
    this._measure.font = font(40, 650);
    if (act) tw -= Math.max(190, this._measure.measureText(act.action).width + 70) + 22;
    this._measure.font = font(40 * s, 600);
    const lines = wrapText(this._measure, text, tw).slice(0, 3);
    blocks[0]._lines = lines; blocks[0].h = Math.max(100, Math.round(lines.length * 40 * s * 1.25 + 24));
    if (!this.promptPanel) {
      this._ensurePlaced();
      this.promptPanel = new Panel(this, { width: 1.2, blocks, pad: 26, bar: false, order: 10 });
    } else this.promptPanel.redraw(blocks);
    this._refresh();
  }
  /** Progress bar on the prompt strip (0..1). Cheap: scales a quad, no canvas redraw. */
  progress(f) {
    if (!this.progressBar) {
      const g = new THREE.Group();
      const bg = new THREE.Mesh(this._unitPlane, new THREE.MeshBasicMaterial({ color: 0x2a323c, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false, toneMapped: false }));
      const fg = new THREE.Mesh(this._unitPlane, new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, depthWrite: false, toneMapped: false, transparent: true }));
      bg.renderOrder = 12; fg.renderOrder = 13; bg.scale.set(1.2, 0.03, 1); fg.scale.set(0.001, 0.03, 1);
      g.add(bg, fg); g.userData.fg = fg; g.userData.dynamic = true;
      this.anchor.add(g); this.progressBar = g;
    }
    const g = this.progressBar, fg = g.userData.fg;
    if (f == null) { g.visible = false; g.userData.on = false; return; }
    f = Math.max(0, Math.min(1, f));
    fg.material.color.set(this.accent);
    fg.scale.x = Math.max(0.001, 1.2 * f); fg.position.x = -0.6 + 0.6 * f;
    if (!g.userData.on) { g.userData.on = true; this._layoutDock(); } g.visible = !this.top && !!this.promptPanel;
  }
  /** Short message that goes away by itself. */
  toast(text, seconds = 3.5) {
    if (this.toastPanel) { this.toastPanel.dispose(); this.toastPanel = null; }
    if (!text) return;
    this._ensurePlaced();
    this.toastPanel = new Panel(this, { width: 1.1, dark: true, interactive: false, pad: 26, order: 20, blocks: [{ t: 'text', text: String(text), size: 40, align: 'center', gap: 0 }] });
    this._layoutDock();
    this.toastUntil = this.app.time + seconds;
  }
  /** Time card shown while the view is dark during a scene change. */
  timecard(info) {
    if (this.timePanel) { this.timePanel.dispose(); this.timePanel = null; }
    if (!info) return;
    const parts = [];
    if (info.day) parts.push('Day ' + info.day);
    if (info.time) parts.push(info.time);
    const blocks = [{ t: 'title', text: parts.join('  ·  ') || ' ', size: 64, align: 'center', gap: 6 }];
    if (info.place) blocks.push({ t: 'text', text: info.place, size: 44, align: 'center', gap: 0 });
    this.timePanel = new Panel(this, { width: 1.1, dark: true, interactive: false, pad: 40, order: 1002, bar: false, blocks });
    this._seat(this.timePanel, -0.05, 1.6);
  }

  // ---- world labels ----
  _labelTexture(text) {
    let rec = this.labelTex.get(text);
    if (rec) return rec;
    if (this.labelTex.size > 96) { const k = this.labelTex.keys().next().value; this.labelTex.get(k).tex.dispose(); this.labelTex.delete(k); }
    const c = document.createElement('canvas'); c.width = 512; c.height = 64;
    const x = c.getContext('2d');
    x.font = font(36, 650);
    let t = text; while (t.length > 3 && x.measureText(t).width > 470) t = t.slice(0, -2);
    if (t !== text) t += '…';
    const w = Math.min(508, Math.ceil(x.measureText(t).width) + 36);
    roundRect(x, 2, 2, w, 60, 12); x.fillStyle = 'rgba(247,244,238,0.96)'; x.fill();
    x.lineWidth = 3; x.strokeStyle = 'rgba(40,48,58,0.55)'; x.stroke();
    x.fillStyle = UI.ink; x.textBaseline = 'alphabetic'; x.fillText(t, 20, 45);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    rec = { tex, w: w + 4 };
    this.labelTex.set(text, rec);
    return rec;
  }
  /** World-space tag above an object. Returns { set(text), remove(), visible }. Keeps a constant apparent size. */
  label(object3D, text, { offset = null } = {}) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    mesh.renderOrder = 8; mesh.userData.dynamic = true;
    const L = { object: object3D, mesh, off: 0, visible: true, w: 0.3 };
    const ui = this;
    L.set = t => {
      const rec = ui._labelTexture(String(t));
      mesh.material.map = rec.tex; mesh.material.needsUpdate = true;
      const uv = mesh.geometry.attributes.uv, u1 = rec.w / 512;
      uv.setXY(0, 0, 1); uv.setXY(1, u1, 1); uv.setXY(2, 0, 0); uv.setXY(3, u1, 0); uv.needsUpdate = true;
      L.w = rec.w / UI.PX;
    };
    L.attach = obj => {
      L.object = obj;
      if (offset != null) L.off = offset;
      else { const box = new THREE.Box3().setFromObject(obj); obj.getWorldPosition(_v); L.off = box.isEmpty() ? 0.15 : Math.max(0.08, box.max.y - _v.y + 0.07); }
    };
    L.remove = () => { const i = ui.labels.indexOf(L); if (i >= 0) ui.labels.splice(i, 1); ui.labelRoot.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); };
    L.set(text); L.attach(object3D);
    this.labels.push(L); this.labelRoot.add(mesh);
    return L;
  }

  // ---- menu ----
  /** Pause / settings menu. */
  async menu() {
    if (this.menuOpen) return;
    this.menuOpen = true;
    const app = this.app; app.setPaused(true, 'menu');
    this.app.audio.ui('back');
    try {
      for (;;) {
        const inLife = app.inLife();
        const items = [{ id: 'resume', label: 'Resume', primary: true }, { id: 'settings', label: 'Settings', hint: 'Comfort, sound, text size' }];
        if (app.activeTask()) items.push({ id: 'skip', label: 'Skip this task', hint: 'Move on with one star' });
        if (inLife) items.push({ id: 'restart', label: 'Start this life over' }, { id: 'hub', label: 'Back to the Hall of Lives' });
        else items.push({ id: 'howto', label: 'How to play' });
        const r = await this.modal({ type: 'menu', blocks: [{ t: 'title', text: 'Paused', gap: 18 }, { t: 'buttons', items, cols: 2 }], yTop: -0.12, yaw: app.headYaw(), secondary: 'resume', primary: 'resume' });
        if (r === 'settings') { await this.settings(); continue; }
        if (r === 'howto') { await this.howTo(); continue; }
        if (r === 'skip') app.skipTask();
        else if (r === 'restart') app.restartLife();
        else if (r === 'hub') app.exitToHub();
        break;
      }
    } finally { this.menuOpen = false; app.setPaused(false, 'menu'); }
  }

  /** Settings panel (cycles values in place). */
  settings() {
    const app = this.app, save = app.save;
    const defs = [
      ['height', 'Height', ['auto', 'seated', 'standing'], v => ({ auto: 'Auto', seated: 'Seated', standing: 'Standing' })[v]],
      ['gaze', 'Hands-free gaze', [false, true], v => (v ? 'On' : 'Auto')],
      ['snap', 'Snap turn', [30, 45], v => v + '°'],
      ['vignette', 'Soft fade edges', [true, false], v => (v ? 'On' : 'Off')],
      ['sound', 'Sound', [0.7, 1, 0, 0.35], v => Math.round(v * 100) + '%'],
      ['readAloud', 'Read aloud', [false, true], v => (v ? 'On' : 'Off')],
      ['smooth90', 'Smoother motion', [false, true], v => (v ? '90 Hz' : '72 Hz')],
      ['textScale', 'Text size', [1, 1.15, 1.3], v => ({ 1: 'Normal', 1.15: 'Large', 1.3: 'Largest' })[v]]
    ];
    return this.modal({
      type: 'settings', yTop: -0.1, keepAnchor: true, secondary: 'back',
      build: m => [{ t: 'title', text: 'Settings', gap: 16 },
        { t: 'buttons', cols: 2, items: defs.map(([key, label, values, fmt]) => ({ id: key, label, hint: fmt(save.settings[key]), stay: true, align: 'left',
          onSelect: () => { const cur = values.indexOf(save.settings[key]); app.setSetting(key, values[(cur + 1) % values.length]); m.rebuild(); return false; } })) },
        { t: 'text', text: 'Settings and progress are saved on this device only.', size: UI.small, soft: true, gap: 10 },
        { t: 'footer', items: [{ id: 'clear', label: 'Clear my progress' }, { id: 'back', label: 'Back', primary: true }] }]
    }).then(r => (r === 'clear' ? this.clearProgress() : r));
  }

  /** Ask, then erase stamps, traits and the tutorial flag (settings stay). */
  async clearProgress() {
    const r = await this.card({ title: 'Clear my progress?', lines: ['This removes every passport stamp, star and trait from this device. Your comfort settings stay. It cannot be undone.'],
      buttons: [{ id: 'keep', label: 'Keep it', primary: true }, { id: 'clear', label: 'Clear it' }], yTop: -0.1 });
    if (r !== 'clear') return 'back';
    this.app.save.clearProgress();
    this.toast('Progress cleared.');
    return 'cleared';
  }

  /** How to play: the three actions, with small diagrams. */
  howTo() {
    const mode = this.app.input.describe();
    const cols = [
      { h: 'Point', d: mode.point, icon: 'point' },
      { h: 'Select', d: mode.select, icon: 'select' },
      { h: 'Do it / Next', d: mode.primary, icon: 'primary' }
    ];
    const s = this.textScale;
    return this.modal({ type: 'howto', yTop: -0.1, primary: 'ok', secondary: 'ok', blocks: [
      { t: 'title', text: 'How to play', gap: 12 },
      { t: 'draw', h: Math.round(330 * s), gap: 10, draw(c, x, y, w, h, sc, p) {
        const gap = 24, cw = (w - gap * 2) / 3;
        cols.forEach((col, i) => {
          const cx = x + i * (cw + gap);
          roundRect(c, cx, y, cw, h, 14); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 2; c.strokeStyle = UI.rule; c.stroke();
          drawHowIcon(c, col.icon, cx + cw / 2, y + 70, p.accent);
          c.font = font(40 * sc, 700); c.fillStyle = UI.ink; c.textAlign = 'center'; c.fillText(col.h, cx + cw / 2, y + 168);
          c.font = font(UI.small * sc, 500); c.fillStyle = UI.inkSoft;
          wrapText(c, col.d, cw - 28).slice(0, 3).forEach((l, k) => c.fillText(l, cx + cw / 2, y + 168 + (k + 1) * UI.small * sc * 1.25 + 8));
          c.textAlign = 'left';
        });
      } },
      { t: 'text', text: 'Menu: ' + mode.secondary + '. Everything can be done by pointing and selecting, so your hands can rest.', size: UI.small, soft: true, gap: 14 },
      { t: 'footer', items: [{ id: 'ok', label: 'Got it', primary: true }] }
    ] });
  }

  // ---- picking (called by input) ----
  /** Nearest panel hit along the ray. Returns distance or -1; target in this.hit. */
  pick(origin, dir) {
    let best = -1; this.hit = null;
    const test = p => { if (!p) return; const d = p.pick(origin, dir); if (d >= 0 && (best < 0 || d < best)) { best = d; this.hit = p.hit; } };
    const top = this.top;
    if (top) { test(top.panel); test(this.hud); return best; }       // a modal blocks everything else
    for (let i = 0; i < this.extra.length; i++) test(this.extra[i]);
    test(this.promptPanel);
    return best;
  }

  /** primary / secondary from the input system. Returns true when the UI used it. */
  handleAction(type) {
    const top = this.top;
    if (!top) return false;
    const id = type === 'primary' ? top.spec.primary : top.spec.secondary;
    if (id === undefined) return type === 'primary';      // a modal swallows primary; secondary falls through to the menu
    if (this.app.time - top.shownAt < 0.25 && !this.app.headless) return true;     // no accidental double advance
    this.app.audio.ui(type === 'primary' ? 'select' : 'back');
    top.finish(id);
    return true;
  }

  // ---- QA / autoplay ----
  waiting() { const t = this.top; return t ? { type: t.type, choices: t.choiceCount || 0 } : null; }
  /** Resolve the top modal: default button, or choice index. */
  advance(index = 0) {
    const t = this.top; if (!t) return false;
    if (t.type === 'choice') t.finish(Math.max(0, Math.min((t.choiceCount || 1) - 1, index | 0)));
    else if (t.spec.primary !== undefined) t.finish(t.spec.primary);
    else { const b = t.panel.buttons[0]; if (b) b.onSelect(); else t.finish('ok'); }
    return true;
  }
  /** Close every modal (their promises resolve with ABORT) and clear prompt/toast. */
  closeAll() {
    const list = this.stack.slice();
    for (const m of list) { m.done = true; this.close(m.panel); m.resolve(ABORT); }
    this.prompt(null); this.toast(null); this.timecard(null);
    this._refresh();
  }

  _speak(text) {
    try {
      const sy = globalThis.speechSynthesis;
      if (!sy || !this.app.save.settings.readAloud || !globalThis.SpeechSynthesisUtterance) return;
      sy.cancel(); const u = new globalThis.SpeechSynthesisUtterance(String(text).slice(0, 600)); u.rate = 1; u.volume = 0.9; sy.speak(u);
    } catch { /* optional feature */ }
  }

  // ---- per frame ----
  update(dt) {
    const app = this.app, cam = app.camera;
    // gentle re-centering: only when the user has looked away for a while
    if (this.anchor.children.length) {
      const hy = app.headYaw();
      let d = hy - this.anchorYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) > UI.recenterDeg * Math.PI / 180) { this.awayTime += dt; if (this.awayTime > UI.recenterSec) { this.recentering = true; this.targetYaw = hy; } }
      else { this.awayTime = 0; if (this.recentering) this.targetYaw = hy; }
      if (this.recentering) {
        let e = this.targetYaw - this.anchorYaw; e = Math.atan2(Math.sin(e), Math.cos(e));
        this.anchorYaw += e * Math.min(1, dt * 4);
        if (Math.abs(e) < 0.01) this.recentering = false;
        this.anchor.rotation.y = this.anchorYaw;
      }
    }
    if (this.toastPanel && app.time > this.toastUntil) { this.toastPanel.dispose(); this.toastPanel = null; }
    // labels: follow their object, face the camera, keep a constant apparent size
    if (this.labels.length) {
      cam.getWorldPosition(_v2); cam.getWorldQuaternion(_q); _e.setFromQuaternion(_q, 'YXZ');
      for (let i = 0; i < this.labels.length; i++) {
        const L = this.labels[i], m = L.mesh;
        const on = L.visible && app.isInWorld(L.object);
        m.visible = on; if (!on) continue;
        L.object.getWorldPosition(_v); _v.y += L.off;
        const dist = Math.max(0.5, _v.distanceTo(_v2)), k = Math.max(0.6, dist / UI.dist);
        m.position.copy(_v); m.rotation.set(_e.x * 0.6, _e.y, 0, 'YXZ');
        m.scale.set(L.w * k, 0.08 * k, 1);
      }
    }
  }
}

function drawHowIcon(c, kind, cx, cy, accent) {
  c.lineWidth = 5; c.lineCap = 'round'; c.strokeStyle = UI.ink; c.fillStyle = accent;
  if (kind === 'point') {          // a ray reaching a dot
    c.beginPath(); c.moveTo(cx - 62, cy + 34); c.lineTo(cx + 34, cy - 18); c.stroke();
    c.beginPath(); c.arc(cx + 46, cy - 25, 13, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(cx - 66, cy + 37, 9, 0, Math.PI * 2); c.fillStyle = UI.ink; c.fill();
  } else if (kind === 'select') {  // a ring that fills around a dot
    c.beginPath(); c.arc(cx, cy, 40, 0, Math.PI * 2); c.strokeStyle = '#cfc8ba'; c.lineWidth = 10; c.stroke();
    c.beginPath(); c.arc(cx, cy, 40, -Math.PI / 2, Math.PI * 0.9); c.strokeStyle = accent; c.stroke();
    c.beginPath(); c.arc(cx, cy, 12, 0, Math.PI * 2); c.fillStyle = UI.ink; c.fill();
  } else {                          // an arrow forward along a finger
    roundRect(c, cx - 70, cy + 8, 140, 30, 15); c.fillStyle = '#e4ded2'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#b9b1a2'; c.stroke();
    c.lineWidth = 7; c.strokeStyle = accent;
    c.beginPath(); c.moveTo(cx - 44, cy - 20); c.lineTo(cx + 40, cy - 20); c.stroke();
    c.beginPath(); c.moveTo(cx + 20, cy - 38); c.lineTo(cx + 44, cy - 20); c.lineTo(cx + 20, cy - 2); c.stroke();
  }
}

export const ABORT = Symbol('ui-abort');

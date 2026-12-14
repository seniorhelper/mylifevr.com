// The hospital: the scrub corridor with its scrub sink, operating room 4 (OR table, drapes, laparoscopic tower and
// monitor, anesthesia workstation, back table and Mayo stand), the surgical family waiting area, and a ward room.
// The operating room, corridor and waiting area have no windows, so one copy serves day and night.
import * as THREE from '../../three.js';
import { canvasTexture, mergeByMaterial, rng, blobShadow } from '../../kit/util.js';
import { look, faceTo, lam, pho, basic, steel, chrome, drapeMat, drapeFlat, box, cyl, sph, plane, grp, dyn, compact, rounded, capsuleBetween, signPlane, textLines, V, PI, clamp } from './common.js';

const HOSP_FONT = 'Arial, Helvetica, sans-serif';

// ============================================================ laparoscopic view textures
/** Soft, abstract tissue shapes (no blood, nothing realistic): 'gb' (gallbladder) or 'app' (appendix). 1024 x 512. */
function drawTissue(c, w, h, kind) {
  const r = rng(kind === 'gb' ? 5 : 9);
  const bg = c.createRadialGradient(w * 0.55, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.62);
  bg.addColorStop(0, kind === 'gb' ? '#dcab9c' : '#dfb1a2'); bg.addColorStop(1, '#b4827a');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  const blob = (x, y, rx, ry, rot, col, a) => { c.save(); c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); c.restore(); };
  for (let i = 0; i < 46; i++) blob(r() * w, r() * h, 60 + r() * 170, 40 + r() * 90, r() * 3, r() < 0.5 ? '#ecc7b8' : '#a87870', 0.1 + r() * 0.12);
  const gloss = (x, y, rx, ry, a = 0.35) => { const g = c.createRadialGradient(x, y, 0, x, y, rx); g.addColorStop(0, `rgba(255,250,244,${a})`); g.addColorStop(1, 'rgba(255,250,244,0)'); c.save(); c.translate(x, y); c.scale(1, ry / rx); c.translate(-x, -y); c.fillStyle = g; c.beginPath(); c.arc(x, y, rx, 0, 7); c.fill(); c.restore(); };
  const shade = (path, c0, c1, x0, y0, x1, y1) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, c0); g.addColorStop(1, c1); c.fillStyle = g; path(); c.fill(); };
  if (kind === 'gb') {
    // a broad smooth lobe across the top
    shade(() => { c.beginPath(); c.moveTo(-20, 0); c.lineTo(w + 20, 0); c.lineTo(w + 20, h * 0.2); c.bezierCurveTo(w * 0.75, h * 0.36, w * 0.4, h * 0.22, -20, h * 0.34); c.closePath(); }, '#a9746b', '#8f6059', 0, 0, 0, h * 0.34);
    gloss(w * 0.3, h * 0.12, 120, 22, 0.32); gloss(w * 0.72, h * 0.1, 90, 18, 0.28);
    // soft pale fatty tissue low on the right
    for (let i = 0; i < 9; i++) blob(w * (0.55 + r() * 0.45), h * (0.68 + r() * 0.3), 50 + r() * 60, 30 + r() * 40, r() * 3, '#e7d3a6', 0.32);
    // the target: a smooth pear shape, pale olive
    c.save(); c.translate(w * 0.58, h * 0.46); c.rotate(-0.35);
    const g = c.createRadialGradient(-20, -18, 10, 0, 0, 120); g.addColorStop(0, '#c9c79e'); g.addColorStop(1, '#8f936d');
    c.fillStyle = g; c.beginPath(); c.moveTo(-150, 0); c.bezierCurveTo(-150, -70, -30, -78, 40, -58); c.bezierCurveTo(110, -40, 130, -14, 120, 6); c.bezierCurveTo(110, 40, 40, 66, -40, 62); c.bezierCurveTo(-110, 56, -150, 40, -150, 0); c.fill();
    c.restore();
    gloss(w * 0.55, h * 0.4, 70, 22, 0.45); gloss(w * 0.64, h * 0.47, 26, 10, 0.5);
  } else {
    // soft looping folds and a small finger-like shape (the target)
    c.lineCap = 'round'; c.lineJoin = 'round';
    const tube = (pts, wd, col, edge) => { for (const [ww, cc] of [[wd + 10, edge], [wd, col]]) { c.strokeStyle = cc; c.lineWidth = ww; c.beginPath(); c.moveTo(pts[0][0] * w, pts[0][1] * h); for (let i = 1; i < pts.length - 2; i += 3) c.bezierCurveTo(pts[i][0] * w, pts[i][1] * h, pts[i + 1][0] * w, pts[i + 1][1] * h, pts[i + 2][0] * w, pts[i + 2][1] * h); c.stroke(); } };
    tube([[-0.05, 0.25], [0.15, 0.05], [0.35, 0.35], [0.5, 0.18], [0.62, 0.05], [0.85, 0.22], [1.05, 0.12]], 90, '#e2b8a8', '#b98a80');
    tube([[-0.05, 0.85], [0.15, 0.62], [0.3, 0.95], [0.45, 0.78], [0.55, 0.68], [0.62, 0.92], [0.78, 0.86]], 100, '#dfb3a3', '#b6877d');
    tube([[0.78, 0.86], [0.9, 0.8], [0.98, 0.6], [1.06, 0.55]], 100, '#dfb3a3', '#b6877d');
    // the appendix-like shape, slightly pinker
    tube([[0.5, 0.6], [0.54, 0.5], [0.6, 0.44], [0.67, 0.38]], 34, '#d69e90', '#b0786e');
    gloss(w * 0.3, h * 0.2, 90, 20, 0.34); gloss(w * 0.45, h * 0.8, 90, 22, 0.3); gloss(w * 0.58, h * 0.47, 30, 9, 0.45);
  }
  for (let i = 0; i < 26; i++) gloss(r() * w, r() * h, 10 + r() * 30, 4 + r() * 8, 0.18 + r() * 0.2);
}
/** Where each view's target sits, in texture UV (v up). */
export const LAP_TARGET = { gb: [0.58, 0.54], app: [0.59, 0.53] };
const lapTex = kind => {
  const t = canvasTexture('sg-lap-' + kind, (c, w, h) => drawTissue(c, w, h, kind), { w: 1024, h: 512, wrap: false, aniso: 4 });
  return t;
};
const vignetteTex = () => canvasTexture('sg-lap-vig', (c, w, h) => {
  c.clearRect(0, 0, w, h);
  const g = c.createRadialGradient(w / 2, h / 2, h * 0.32, w / 2, h / 2, w * 0.55);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.55, 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0.96)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.font = `bold ${Math.round(h * 0.06)}px ${HOSP_FONT}`; c.fillStyle = 'rgba(235,240,240,0.85)'; c.textBaseline = 'top';
  c.fillText('CAM 1', w * 0.03, h * 0.04); c.textAlign = 'right'; c.fillText('OR 4', w * 0.97, h * 0.04);
}, { w: 512, h: 256, wrap: false, srgb: true });
const toolTex = () => canvasTexture('sg-lap-tool', (c, w, h) => {
  c.clearRect(0, 0, w, h);
  // shaft (bottom 85%): dark metal with a highlight band; jaws at the top
  const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#2a2d30'); g.addColorStop(0.35, '#8d9398'); g.addColorStop(0.5, '#c9ced2'); g.addColorStop(0.7, '#5f6468'); g.addColorStop(1, '#25282b');
  c.fillStyle = g; c.fillRect(w * 0.18, h * 0.16, w * 0.64, h * 0.84);
  c.fillStyle = '#9aa0a5'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(w * 0.5 + s * w * 0.28, h * 0.17); c.lineTo(w * 0.5 + s * w * 0.06, h * 0.0); c.lineTo(w * 0.5 + s * w * 0.02, h * 0.02); c.lineTo(w * 0.5 + s * w * 0.12, h * 0.17); c.fill(); }
  c.fillStyle = 'rgba(20,20,20,0.5)'; c.fillRect(w * 0.18, h * 0.16, w * 0.64, h * 0.012);
}, { w: 64, h: 256, wrap: false });

/**
 * Laparoscopic monitor on a ceiling boom. Returns { group, frame (screen-local group, +X right, +Y up, +Z out of the screen),
 * W, H, setView(kind), center(sx, sy, kind) (pans the view so the target sits at screen point sx, sy), tool, marker }.
 */
function lapMonitor() {
  const g = dyn('lap-monitor');
  const W = 0.88, H = 0.5;
  g.add(rounded(W + 0.06, H + 0.07, 0.06, 0.012, pho(0x1b1c1e, 30, 0x333333), 0, 0, -0.035));
  g.add(box(0.12, 0.12, 0.06, pho(0x2a2c2e, 30), 0, 0, -0.09));
  const frame = new THREE.Group(); frame.name = 'lap-frame'; g.add(frame);
  const tex = { gb: lapTex('gb'), app: lapTex('app') };
  const view = new THREE.MeshBasicMaterial({ map: tex.gb, toneMapped: false });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(W, H), view); scr.position.z = 0.0; frame.add(scr);
  const vig = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: vignetteTex(), transparent: true, depthWrite: false, toneMapped: false }));
  vig.position.z = 0.003; vig.renderOrder = 2; frame.add(vig);
  // tool overlay: shaft from the lower right corner to the tip
  const tool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: toolTex(), transparent: true, depthWrite: false, toneMapped: false, alphaTest: 0.05 }));
  tool.renderOrder = 1; tool.position.z = 0.0015; tool.visible = false; frame.add(tool);
  const marker = new THREE.Object3D(); marker.name = 'lap-target'; frame.add(marker);
  let kind = 'gb';
  const rx = 0.55, ry = rx * 2 / (W / H);
  for (const t of Object.values(tex)) t.repeat.set(rx, ry);
  const api = {
    group: g, frame, W, H, tool, marker,
    setView(k) { kind = k; view.map = tex[k]; view.needsUpdate = true; },
    /** pan so the target texel lands on screen-local point (sx, sy) */
    center(sx, sy) {
      const [tu, tv] = LAP_TARGET[kind], t = tex[kind];
      t.offset.set(clamp(tu - (sx / W + 0.5) * rx, 0, 1 - rx), clamp(tv - (sy / H + 0.5) * ry, 0, 1 - ry));
    },
    /** point the tool from the lower right corner to (sx, sy) in screen-local meters */
    aimTool(sx, sy) {
      const x0 = W / 2 - 0.02, y0 = -H / 2 + 0.02, dx = sx - x0, dy = sy - y0, len = Math.max(0.05, Math.hypot(dx, dy));
      tool.visible = true; tool.scale.set(0.034, len, 1);
      tool.position.set((sx + x0) / 2, (sy + y0) / 2, 0.0015);
      tool.rotation.set(0, 0, Math.atan2(dy, dx) - PI / 2);
    },
  };
  api.center(0.12, -0.06);
  return api;
}

// ============================================================ OR equipment
/** OR table: column base, narrow padded top at 0.86 m, arm board on the patient's right (-X). Long axis along Z. */
function orTable() {
  const g = grp('or-table'), D = pho(0x2a2c2f, 25, 0x333333), S = steel();
  g.add(box(0.5, 0.08, 0.9, S, 0, 0.04, 0.1), box(0.3, 0.62, 0.36, pho(0xd9dcdc, 40), 0, 0.39, 0.05));
  g.add(box(0.56, 0.06, 2.02, S, 0, 0.74, -0.35), rounded(0.52, 0.06, 2.0, 0.02, D, 0, 0.8, -0.35).rotateX(PI / 2).rotateX(-PI / 2));
  // rails
  for (const s of [-1, 1]) g.add(box(0.012, 0.03, 1.9, chrome(), s * 0.285, 0.76, -0.35));
  // arm board (patient's right side)
  const ab = box(0.62, 0.05, 0.16, D, 0.55, 0.8, -0.85); g.add(ab);
  g.add(blobShadow(0.45, 0.7, 0.35));
  return g;
}
/** Drapes over the patient from the chest down, hanging to the sides, with a raised body form; plus the anesthesia screen. */
function drapes() {
  const g = grp('drapes'), M = drapeMat();
  // top surface: a displaced plane following a body form (head end at z = -0.95, feet at z = 0.75)
  const L = 1.8, Wd = 1.4, nx = 28, nz = 40;
  const geo = new THREE.PlaneGeometry(Wd, L, nx, nz); geo.rotateX(-PI / 2);
  const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3);
  const r = rng(4);
  const ph = []; for (let i = 0; i < 6; i++) ph.push([r() * 6, 3 + r() * 6, r() * 0.006]);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), u = (z + L / 2) / L;            // 0 at the head end
    const half = 0.24 + 0.05 * Math.sin(Math.min(1, u * 1.6) * PI * 0.9) - 0.08 * Math.max(0, u - 0.55);   // body half-width
    const body = Math.max(0, 1 - (x / half) ** 2);
    const ax = Math.abs(x);
    // a flat tent over the arms (to |x| 0.45), a raised body form in the middle, the feet lift the end
    let y = 0.86 + 0.15 + (u < 0.55 ? 0.11 : 0.07) * Math.sqrt(body) + (u > 0.72 && u < 0.95 ? 0.06 * Math.sin((u - 0.72) / 0.23 * PI) * Math.sqrt(body) : 0);
    if (u > 0.96) y += (u - 0.96) * 1.0;
    if (ax > 0.45) { const k = (ax - 0.45) / (Wd / 2 - 0.45); y = 0.86 + 0.15 * (1 - k) - Math.pow(k, 1.3) * 0.55; }
    for (const [a, f, amp] of ph) y += Math.sin(x * f + a + z * 3) * amp * (ax > 0.3 ? 4 : 1);
    pos.setY(i, y);
    const sh = clamp(0.72 + (y - 0.4) * 0.6 - (ax > 0.3 ? 0.08 : 0), 0.55, 1);
    cols[i * 3] = cols[i * 3 + 1] = cols[i * 3 + 2] = sh;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const top = new THREE.Mesh(geo, M); top.position.set(0, 0, -1.0 + L / 2); g.add(top);
  // foot end hanging sheet
  const foot = new THREE.Mesh(new THREE.PlaneGeometry(Wd, 0.55, 10, 4), drapeFlat()); foot.position.set(0, 0.62, 0.8); g.add(foot);
  // anesthesia screen: bar on two posts and a vertical drape
  const bar = cyl(0.012, 0.012, 1.0, chrome(), 0, 1.45, -0.98); bar.rotation.z = PI / 2; g.add(bar);
  for (const s of [-1, 1]) g.add(cyl(0.012, 0.012, 0.65, chrome(), s * 0.5, 1.12, -0.98));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.62, 8, 3), drapeFlat());
  const sp = scr.geometry.attributes.position; for (let i = 0; i < sp.count; i++) sp.setZ(i, Math.sin(sp.getX(i) * 9) * 0.01 + (sp.getY(i) < -0.2 ? 0.03 : 0));
  scr.geometry.computeVertexNormals(); scr.position.set(0, 1.14, -0.97); g.add(scr);
  // ports and instrument shafts at the abdomen (abstract, nothing open)
  const port = pho(0x3a3d40, 40, 0x444444), cap = pho(0x6a6e72, 50);
  const ports = [[0.0, -0.2], [0.02, -0.56], [-0.16, -0.46], [-0.24, -0.3]];
  for (const [x, z] of ports) { const y = 1.1; g.add(cyl(0.011, 0.011, 0.1, port, x, y + 0.03, z, 10), cyl(0.022, 0.022, 0.03, cap, x, y + 0.09, z, 12)); }
  // laparoscope from the navel port, angled up toward the surgeon's side, camera head and cable
  const scope = capsuleBetween(V(0, 1.2, -0.2), V(0.1, 1.42, 0.02), 0.006, chrome()); g.add(scope);
  const head = box(0.04, 0.04, 0.08, pho(0x4a4e52, 40), 0.105, 1.44, 0.03); head.rotation.x = -0.6; g.add(head);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.11, 1.45, 0.06), V(0.2, 1.35, 0.3), V(-0.5, 1.2, 0.2), V(-1.2, 0.9, -0.9)]), 20, 0.006, 5), lam(0x2b2d30)));
  return g;
}
/** Laparoscopic tower: cart with three stacked units (front panels lit softly). */
function lapTower() {
  const g = grp('lap-tower'), B = pho(0xd5d8d8, 40), D = pho(0x26282b, 30);
  g.add(box(0.62, 0.06, 0.6, D, 0, 0.12, 0), box(0.62, 0.04, 0.6, D, 0, 1.02, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { g.add(box(0.04, 0.92, 0.04, B, sx * 0.28, 0.58, sz * 0.27), cyl(0.035, 0.035, 0.03, D, sx * 0.27, 0.04, sz * 0.26, 10)); }
  const units = [[0.28, 0x2b2e31], [0.5, 0x2f3236], [0.72, 0x2b2e31]];
  for (const [y, c] of units) {
    g.add(box(0.5, 0.16, 0.45, pho(c, 30), 0, y + 0.08, 0));
    g.add(plane(0.12, 0.05, basic(0x5fb0c8), -0.14, y + 0.1, 0.226), plane(0.08, 0.02, basic(0xe8eef0), 0.12, y + 0.1, 0.226));
  }
  g.add(blobShadow(0.4, 0.4, 0.3));
  return g;
}
/** Anesthesia workstation: cabinet, work shelf, screen, vaporizers, breathing bag and hoses. Front faces +Z. */
function anesthesiaMachine() {
  const g = grp('anesthesia'), B = pho(0xdfe1df, 40), D = pho(0x2b2d30, 30);
  g.add(box(0.75, 0.82, 0.6, B, 0, 0.47, 0), box(0.8, 0.04, 0.66, pho(0xb9bdbd, 40), 0, 0.9, 0.03));
  for (let i = 0; i < 3; i++) g.add(box(0.68, 0.005, 0.01, D, 0, 0.3 + i * 0.2, 0.301));
  g.add(box(0.75, 0.55, 0.35, B, 0, 1.2, -0.12));
  g.add(box(0.42, 0.28, 0.04, D, 0.0, 1.62, -0.1));
  g.add(plane(0.38, 0.24, basic(0x0e1a20), 0.0, 1.62, -0.079));
  // waveform-ish lines on the screen (static, calm)
  const wv = signPlane('anes-screen', 0.37, 0.23, (c, w, h) => {
    c.fillStyle = '#0c171d'; c.fillRect(0, 0, w, h);
    const lines = [['#5fd08a', 0.25], ['#e0d25a', 0.5], ['#6fc4e6', 0.75]];
    for (const [col, y] of lines) { c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= w * 0.72; x += 4) c.lineTo(x, h * y + Math.sin(x * 0.09) * h * 0.04); c.stroke(); }
    c.font = `bold ${Math.round(h * 0.13)}px ${HOSP_FONT}`; c.fillStyle = '#5fd08a'; c.fillText('72', w * 0.78, h * 0.3); c.fillStyle = '#6fc4e6'; c.fillText('98', w * 0.78, h * 0.8);
  }, { px: 256 });
  wv.position.set(0, 1.62, -0.077); g.add(wv);
  for (const [x, c] of [[-0.22, 0xd9b84a], [-0.08, 0x6a4f8a]]) g.add(box(0.1, 0.16, 0.1, pho(c, 40), x, 1.02, 0.12));
  const bag = sph(0.07, lam(0x2c2e30), 0.3, 1.02, 0.25); bag.scale.set(1, 1.3, 1); g.add(bag);
  const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.25, 1.05, 0.2), V(0.4, 1.1, 0.5), V(0.4, 1.15, 0.85), V(0.2, 1.05, 1.1)]), 16, 0.012, 6), lam(0x3a6f9a));
  g.add(hose);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.035, 0.035, 0.05, D, sx * 0.32, 0.03, sz * 0.25, 10));
  g.add(blobShadow(0.5, 0.45, 0.35));
  return g;
}
/** Back table: a long steel table with a blue sterile cover, basins and folded towels. */
function backTable() {
  const g = grp('back-table'), S = steel();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.015, 0.015, 0.86, S, sx * 0.34, 0.43, sz * 0.66, 8));
  g.add(box(0.76, 0.03, 1.46, S, 0, 0.87, 0));
  g.add(box(0.82, 0.006, 1.52, drapeFlat(), 0, 0.888, 0));
  g.add(box(0.82, 0.3, 0.006, drapeFlat(), 0, 0.74, 0.76), box(0.82, 0.3, 0.006, drapeFlat(), 0, 0.74, -0.76), box(0.006, 0.3, 1.52, drapeFlat(), 0.41, 0.74, 0), box(0.006, 0.3, 1.52, drapeFlat(), -0.41, 0.74, 0));
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.07, 20, 1, true), chrome()); basin.position.set(0.12, 0.925, -0.45); g.add(basin);
  g.add(cyl(0.11, 0.11, 0.004, chrome(), 0.12, 0.893, -0.45, 20));
  for (let i = 0; i < 3; i++) g.add(box(0.2, 0.025, 0.14, lam(0xe9ecee), -0.18, 0.905 + i * 0.025, -0.5));
  g.add(blobShadow(0.5, 0.85, 0.3));
  return g;
}
// ---- instruments (simple steel shapes, real-world size; lie flat along +Z, origin at the middle)
const IN = () => chrome();
function scalpelX() { const g = dyn('scalpel'); g.add(box(0.012, 0.004, 0.11, pho(0x9da3a8, 60), 0, 0.002, 0.02), box(0.008, 0.002, 0.035, IN(), 0, 0.003, -0.055)); return compact(g); }
function forcepsX() { const g = dyn('forceps'); for (const s of [-1, 1]) { const b = box(0.006, 0.003, 0.14, IN(), s * 0.005, 0.002, 0); b.rotation.y = s * 0.04; g.add(b); } return compact(g); }
function ringed(name, len, jaw, curve = 0) {
  const g = dyn(name);
  for (const s of [-1, 1]) {
    const arm = box(0.005, 0.003, len, IN(), s * 0.007, 0.002, 0); arm.rotation.y = s * 0.05; g.add(arm);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0022, 6, 14), IN()); ring.rotation.x = PI / 2; ring.position.set(s * 0.016, 0.002, len / 2 + 0.008); g.add(ring);
  }
  const j = box(0.007, 0.004, jaw, IN(), 0, 0.002, -len / 2 - jaw / 2 + 0.01); j.rotation.y = curve; g.add(j);
  g.add(cyl(0.004, 0.004, 0.006, IN(), 0, 0.003, -len / 2 + 0.03, 8));
  return compact(g);
}
export const INSTR = {
  scalpel: scalpelX, forceps: forcepsX,
  scissors: () => ringed('scissors', 0.1, 0.05, 0.25),
  needle: () => ringed('needle-driver', 0.11, 0.03),
  hemostat: () => ringed('hemostat', 0.09, 0.035, 0.18),
};

/** The practice pad for the closure view: a rounded synthetic pad with a straight slit, on a tilted board. */
function practicePad() {
  const g = dyn('practice-pad');
  const board = rounded(0.3, 0.2, 0.012, 0.01, pho(0xdfe3e6, 50)); board.position.z = -0.006; g.add(board);
  const pad = rounded(0.24, 0.15, 0.022, 0.025, lam(0xe2bda4)); pad.position.z = 0.011; g.add(pad);
  const layer = rounded(0.244, 0.154, 0.006, 0.026, lam(0xe8d79a)); layer.position.z = 0.0; g.add(layer);
  const slit = signPlane('pad-slit', 0.14, 0.02, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#b98a78'; c.fillRect(0, 0, w, h); const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(120,70,60,0)'); gr.addColorStop(0.5, 'rgba(110,62,55,0.95)'); gr.addColorStop(1, 'rgba(120,70,60,0)'); c.fillStyle = gr; c.fillRect(w * 0.03, 0, w * 0.94, h); }, { px: 256, lit: false });
  slit.position.z = 0.0225; g.add(slit);
  // label strip
  const lab = signPlane('pad-label', 0.12, 0.022, (c, w, h) => textLines(c, w, h, ['CLOSURE VIEW'], { bg: '#f2f4f5', fg: '#2a3a44', border: null, align: 'center', pad: 0.12, head: 1 }), { px: 256 });
  lab.position.set(0, -0.087, 0.001); g.add(lab);
  // a stand: post and base behind it
  const post = cyl(0.012, 0.012, 0.5, steel(), 0, -0.3, -0.06); g.add(post);
  return g;
}

// ============================================================ corridor and scrub sink
/** Priya's forearms and hands held up over the sink (hands above the elbows). Returns parts for the scrub steps. */
function scrubArms() {
  const skin = lam(0xa36c4b), nail = lam(0xc99a86);
  const g = dyn('arms');
  const mkArm = s => {
    const elbow = V(0.0, 1.0, s * 0.2), wrist = V(-0.27, 1.27, s * 0.11);
    const fore = grp('fore' + s, capsuleBetween(elbow, wrist, 0.033, skin));
    const hand = new THREE.Group(); hand.name = 'hand' + s;
    const palm = rounded(0.075, 0.09, 0.03, 0.014, skin); palm.position.set(0, 0.045, 0); hand.add(palm);
    for (let i = 0; i < 4; i++) {
      const x = -0.027 + i * 0.018, len = [0.062, 0.072, 0.068, 0.054][i];
      const f = capsuleBetween(V(x, 0.09, 0), V(x * 1.08, 0.09 + len, 0.004), 0.0075, skin); hand.add(f);
      hand.add(sph(0.006, nail, x * 1.08, 0.09 + len, 0.009, 6, 4));
    }
    hand.add(capsuleBetween(V(s * 0.04, 0.03, 0.005), V(s * 0.07, 0.075, 0.02), 0.009, skin));
    hand.position.copy(wrist);
    hand.rotation.set(0, PI / 2 - s * 0.25, 0); hand.rotateX(-0.35);
    return { fore, hand, elbow, wrist };
  };
  const L = mkArm(1), Rr = mkArm(-1);
  const forearms = compact(grp('arms-skin', L.fore, Rr.fore, L.hand, Rr.hand)); const hands = forearms;
  g.add(forearms);
  // watch on the left wrist and a thin ring
  const watch = dyn('watch', box(0.03, 0.012, 0.036, pho(0x1d1f22, 40), 0, 0, 0), plane(0.024, 0.028, basic(0x26333b), 0, 0.0065, 0).rotateX(-PI / 2));
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.006, 6, 18), lam(0x2c2f33)); band.rotation.y = PI / 2; watch.add(band);
  watch.position.copy(L.wrist).add(V(0.03, 0.0, 0)); watch.position.y -= 0.035; watch.rotation.z = -0.8;
  g.add(watch);
  return { group: g, forearms, hands, watch };
}

export function buildCorridor(ctx) {
  const R = ctx.kit.room, F = ctx.kit.furniture, Pr = ctx.kit.props;
  const room = R.preset('scrub-corridor', { name: 'corridor' });
  const group = grp('corridor'); group.add(room.group);
  const st = new THREE.Group();
  const S = steel(), sx = -1.2;
  // ---- scrub sink on the west wall, centered at z = 0
  const sink = grp('sink');
  sink.add(box(0.55, 0.05, 1.6, S, sx + 0.275, 0.9, 0));
  sink.add(box(0.5, 0.26, 1.5, S, sx + 0.27, 0.76, 0));
  sink.add(box(0.012, 0.36, 1.6, S, sx + 0.545, 0.78, 0));
  sink.add(box(0.03, 0.45, 1.6, pho(0xcfd3d5, 70, 0x777777), sx + 0.015, 1.15, 0));      // splash back
  sink.add(plane(1.48, 0.46, pho(0x9aa0a4, 60), sx + 0.53, 0.86, 0).rotateY(PI / 2));
  // basin interior (darker steel) and drains
  const inner = plane(0.44, 1.46, pho(0x8f969b, 80, 0x666666), sx + 0.27, 0.64, 0); inner.rotation.x = -PI / 2; sink.add(inner);
  for (const z of [-0.38, 0.38]) { const d = cyl(0.03, 0.03, 0.004, pho(0x55595c, 60), sx + 0.3, 0.645, z, 14); sink.add(d); }
  // knee panels
  for (const z of [-0.38, 0.38]) sink.add(box(0.01, 0.16, 0.2, pho(0x6d7377, 60), sx + 0.552, 0.55, z));
  sink.add(blobShadow(0.4, 0.9, 0.3).translateX(sx + 0.3));
  st.add(sink);
  // faucets (gooseneck); the north one is the step target
  const faucet = z => { const f = dyn('faucet'); const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(sx + 0.03, 1.12, z), V(sx + 0.12, 1.3, z), V(sx + 0.26, 1.28, z), V(sx + 0.3, 1.14, z)]), 12, 0.012, 8), chrome()); f.add(t); f.add(cyl(0.016, 0.016, 0.03, chrome(), sx + 0.3, 1.12, z, 10)); return f; };
  const fN = faucet(-0.38), fS = faucet(0.38); group.add(fN, fS);
  const water = cyl(0.006, 0.01, 0.46, basic(0xcfe4ee, { transparent: true, opacity: 0.55 }), sx + 0.3, 0.88, -0.38, 8); water.visible = false; water.userData.dynamic = true; group.add(water);
  // alcohol rub dispenser (elbow lever) south of the sink, paper towels north of it, glove box and mask box shelf
  const disp = dyn('dispenser', box(0.12, 0.24, 0.1, pho(0xe9ebea, 40), 0, 0, 0), box(0.1, 0.012, 0.16, pho(0x8a9296, 50), 0, -0.13, 0.06), plane(0.08, 0.05, basic(0x3f7fa8), 0, 0.05, 0.051));
  disp.position.set(sx + 0.06, 1.3, 1.05); disp.rotation.y = PI / 2; group.add(disp);
  const towel = dyn('towels', box(0.28, 0.32, 0.11, pho(0xd9dcdb, 40), 0, 0, 0), box(0.18, 0.012, 0.03, lam(0xf2f2ee), 0, -0.165, 0.04));
  towel.position.set(sx + 0.06, 1.3, -1.12); towel.rotation.y = PI / 2; group.add(towel);
  // timer display above the sink: two faces (0:00 / 3:00), swapped when the scrub is done
  const timerFace = txt => signPlane('timer-' + txt, 0.3, 0.12, (c, w, h) => { c.fillStyle = '#101417'; c.fillRect(0, 0, w, h); c.font = `bold ${Math.round(h * 0.62)}px ${HOSP_FONT}`; c.fillStyle = '#7fe0a8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, w * 0.6, h * 0.55); c.font = `bold ${Math.round(h * 0.22)}px ${HOSP_FONT}`; c.fillStyle = '#c8d2d6'; c.fillText('SCRUB', w * 0.16, h * 0.5); }, { px: 256 });
  const timer = dyn('timer', box(0.34, 0.15, 0.04, pho(0x2a2d30, 30), 0, 0, -0.02));
  const t0 = timerFace('0:00'), t3 = timerFace('3:00'); t0.position.z = t3.position.z = 0.001; t3.visible = false; timer.add(t0, t3);
  timer.position.set(sx + 0.02, 1.72, 0); timer.rotation.y = PI / 2; group.add(timer);
  // small steel shelf with a dish for the watch, mask and cap boxes
  st.add(box(0.2, 0.02, 0.5, S, sx + 0.1, 1.42, -0.7));
  st.add(box(0.14, 0.09, 0.22, lam(0x9fc3d8), sx + 0.08, 1.475, -0.82), box(0.14, 0.09, 0.2, lam(0xc7b2d6), sx + 0.08, 1.475, -0.58));
  const dish = cyl(0.05, 0.04, 0.015, pho(0xd5d9dc, 70), sx + 0.12, 1.437, -0.42, 16); st.add(dish);
  // signs
  const sg = signPlane('scrub-sign', 0.7, 0.2, (c, w, h) => textLines(c, w, h, ['SCRUB AREA', 'Caps, masks and shoe covers beyond this point'], { bg: '#f3f4f2', fg: '#1d3b4f', border: '#7d8b92', head: 1.5 }));
  sg.position.set(sx + 0.006, 2.18, 0); sg.rotation.y = PI / 2; st.add(sg);
  const orSign = signPlane('or4', 0.5, 0.16, (c, w, h) => textLines(c, w, h, ['OR 4'], { bg: '#1f4f66', fg: '#ffffff', border: null, align: 'center', head: 1 }));
  orSign.position.set(0, 2.45, -4.49); st.add(orSign);
  const restr = signPlane('restricted', 0.5, 0.25, (c, w, h) => textLines(c, w, h, ['RESTRICTED AREA', 'Surgical attire required'], { bg: '#f6f1e2', fg: '#6a3a1a', border: '#b08a5a', head: 1.4, align: 'center' }));
  restr.position.set(1.194, 1.55, -3.4); restr.rotation.y = -PI / 2; st.add(restr);
  // a parked stretcher along the east wall, a linen cart, wall clock
  const bed = F.hospitalBed({ head: 0.25, rails: true, interactive: false }); bed.position.set(0.66, 0, -1.9); st.add(bed);
  const cart = F.rollingCart({ w: 0.8, d: 0.5 }); cart.position.set(0.85, 0, 2.3); cart.rotation.y = -PI / 2; st.add(cart);
  for (let i = 0; i < 3; i++) st.add(box(0.3, 0.06, 0.4, lam([0xe8ecee, 0x9fc3d8, 0xe8ecee][i]), 0.85, 0.93 + i * 0.065, 2.3));
  const clk = F.wallClock({ rim: 'steel', hour: 7, minute: 4 }); clk.position.set(1.19, 2.15, 0.6); clk.rotation.y = -PI / 2; st.add(clk);
  group.add(mergeByMaterial(st));
  const arms = scrubArms(); group.add(arms.group);
  const stations = {
    hall: { pos: [0.2, 0, 3.6], yaw: look(0.2, 3.6, -0.25, -2), pitch: -0.08 },
    sink: { pos: [0.1, 0, 0], yaw: PI / 2, pitch: -0.3 },
  };
  // arms belong to the sink station: hold them in front of the user there (station at x 0.1, eyes 1.6)
  arms.group.position.set(-0.1, 0.12, 0); arms.group.visible = false;
  return { group, stations, light: room.lightInfo.light, background: room.lightInfo.background,
    scrub: { faucet: fN, water, dispenser: disp, towel, timer, timerFaces: [t0, t3], dish, arms }, sx };
}

// ============================================================ operating room
export function buildOR(ctx) {
  const R = ctx.kit.room, F = ctx.kit.furniture, Pr = ctx.kit.props;
  const room = R.preset('operating-room', { name: 'or4' });
  const group = grp('or'); group.add(room.group);
  const st = new THREE.Group();
  const table = orTable(); table.position.set(0, 0, 0); st.add(table);
  const dr = drapes(); st.add(dr);
  // lap tower and its boom monitor (patient's right, near the head)
  const tower = lapTower(); tower.position.set(-1.45, 0, -1.2); tower.rotation.y = 0.5; st.add(tower);
  const boom = grp('boom', cyl(0.045, 0.045, 0.9, pho(0xe3e5e4, 40), -0.98, 2.62, -0.72), box(0.12, 0.1, 0.12, pho(0xe3e5e4, 40), -0.98, 2.2, -0.72), box(0.24, 0.06, 0.06, pho(0xe3e5e4, 40), -0.87, 2.2, -0.69));
  st.add(boom);
  const mon = lapMonitor();
  const MP = V(-0.72, 1.93, -0.64);
  mon.group.position.copy(MP); mon.group.rotation.order = 'YXZ'; mon.group.rotation.y = faceTo(MP.x, MP.z, 0.8, 0.15); mon.group.rotation.x = 0.1;
  group.add(mon.group);
  // anesthesia at the head
  const an = anesthesiaMachine(); an.position.set(0.95, 0, -2.45); an.rotation.y = -0.25; st.add(an);
  const pm = F.patientMonitor({ mount: 'cart' }); pm.position.set(-0.55, 0, -2.15); pm.rotation.y = 0.5; group.add(pm);
  const iv = F.ivPole({ bags: 2, pump: true }); iv.position.set(-0.75, 0, -1.55); st.add(iv);
  const stool = F.rollingStool({ color: 'black' }); stool.position.set(0.45, 0, -1.85); st.add(stool);
  // the antibiotic and the anesthesia record on the work shelf
  const abx = dyn('antibiotic', cyl(0.012, 0.012, 0.11, lam(0xf1f2f0), 0, 0.055, 0, 10), cyl(0.008, 0.008, 0.03, lam(0x3a7fb0), 0, 0.125, 0, 8));
  const abxBag = Pr.ivBag(); abxBag.position.set(-0.05, 0, 0.05); abx.add(abxBag);
  abx.position.set(0.72, 0.925, -2.05); group.add(abx);
  const chart = Pr.clipboard(); chart.position.set(1.12, 0.925, -2.1); chart.rotation.y = -0.4; chart.userData.dynamic = true; group.add(chart);
  // back table and Mayo stand (instrument tray) near the foot
  const bt = backTable(); bt.position.set(-1.05, 0, 1.75); st.add(bt);
  const mayo = F.instrumentTray({ h: 1.02, instruments: false }); mayo.position.set(-0.05, 0, 1.12); mayo.rotation.y = PI; group.add(mayo);
  // ceiling lights over the table
  for (const [x, z, ry] of [[0.45, -1.2, PI * 0.35], [-0.6, 0.3, 0.2]]) { const l = F.surgicalLight({ drop: 0.95, reach: 0.65 }); l.position.set(x, 3.05, z); l.rotation.y = ry; st.add(l); }
  // circulating nurse's counter with a computer (east wall)
  const ctr = F.officeDesk({ w: 1.3, monitor: true, pedestal: true, top: 'white' }); ctr.position.set(2.85, 0, -1.6); ctr.rotation.y = -PI / 2; st.add(ctr);
  const consent = Pr.clipboard(); consent.position.set(2.75, 0.745, -1.05); consent.rotation.y = -PI / 2 + 0.3; consent.userData.dynamic = true; group.add(consent);
  // wall: team whiteboard (east), imaging display (north), clock, sharps, gloves, warming cabinet
  const wb = signPlane('or-board', 1.6, 1.0, (c, w, h) => textLines(c, w, h, [
    'OR 4  -  TODAY', 'Surgeon: Dr. P. Nair', 'Resident: Dr. O. Price', 'Anesthesia: Dr. B. Adler', 'Scrub: R. Maldonado, RN', 'Circulator: K. Tran, RN', 'Case: laparoscopic gallbladder removal',
  ], { bg: '#f7f7f4', fg: '#1f2d3a', border: '#9aa3a6', head: 1.2, pad: 0.06 }), { px: 1024, lit: false });
  const wbG = grp('wb', wb); wbG.add(box(1.66, 1.06, 0.02, steel(), 0, 0, -0.012));
  wbG.position.set(3.28, 1.55, 0.6); wbG.rotation.y = -PI / 2; st.add(wbG);
  const img = signPlane('or-imaging', 0.9, 0.5, (c, w, h) => {
    c.fillStyle = '#07090b'; c.fillRect(0, 0, w, h);
    // an abstract ultrasound fan: gray speckle in a wedge
    const r = rng(31); c.save(); c.beginPath(); c.moveTo(w * 0.5, h * 0.12); c.arc(w * 0.5, h * 0.12, h * 0.8, PI * 0.28, PI * 0.72); c.closePath(); c.clip();
    c.fillStyle = '#2a2e31'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const v = 60 + r() * 120; c.fillStyle = `rgba(${v},${v},${v},${0.25 + r() * 0.3})`; c.fillRect(r() * w, r() * h, 2 + r() * 3, 1 + r() * 2); }
    c.fillStyle = 'rgba(10,10,10,0.85)'; c.beginPath(); c.ellipse(w * 0.52, h * 0.55, w * 0.07, h * 0.1, 0.4, 0, 7); c.fill();
    c.restore();
    c.font = `bold ${Math.round(h * 0.07)}px ${HOSP_FONT}`; c.fillStyle = '#cfd6da'; c.fillText('ULTRASOUND  ABDOMEN', w * 0.03, h * 0.09); c.fillText('M. ELLIS', w * 0.03, h * 0.95);
  }, { px: 512 });
  const imgG = grp('imaging', box(0.96, 0.56, 0.04, pho(0x1a1b1d, 30), 0, 0, -0.022), img);
  imgG.position.set(-1.6, 1.7, -3.27); group.add(imgG); imgG.userData.dynamic = true;
  const clk = F.wallClock({ rim: 'steel' }); clk.position.set(0.6, 2.35, -3.29); st.add(clk);
  const sh = F.sharpsUnit(); sh.position.set(3.29, 1.35, -0.5); sh.rotation.y = -PI / 2; st.add(sh);
  const gh = F.gloveHolder({ n: 3 }); gh.position.set(-3.29, 1.4, 0.9); gh.rotation.y = PI / 2; st.add(gh);
  const kick = F.bin({ kind: 'trash' }); kick.position.set(2.95, 0, 2.3); st.add(kick);
  const cab = F.shelvingUnit({ w: 1.2, kind: 'steel', bins: false, seed: 3 }); cab.position.set(-3.0, 0, -1.0); cab.rotation.y = PI / 2; st.add(cab);
  group.add(mergeByMaterial(st));
  // ---- the closure view (practice pad) over the abdomen, shown only for the closing tasks
  const pad = practicePad(); pad.position.set(0.32, 1.24, -0.28); pad.rotation.set(-0.85, 0, 0); pad.rotateOnWorldAxis(V(0, 1, 0), PI / 2 - 0.08); pad.scale.setScalar(1.6); pad.visible = false; group.add(pad);
  // stitches revealed along the closure path (one instanced draw call)
  const stitchN = 9;
  const stitches = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0016, 0.0016, 1, 5), lam(0x2a3e8a), stitchN);
  stitches.count = 0; stitches.userData.dynamic = true; stitches.frustumCulled = false; pad.add(stitches);
  const padPath = []; for (let i = 0; i <= stitchN; i++) padPath.push([-0.07 + i * (0.14 / stitchN), i % 2 ? 0.018 : -0.018, 0.026]);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = V(0, 1, 0);
  for (let i = 0; i < stitchN; i++) {
    _a.set(...padPath[i]); _b.set(...padPath[i + 1]);
    const mid = _a.clone().add(_b).multiplyScalar(0.5), dir = _b.clone().sub(_a); const len = dir.length();
    _q.setFromUnitVectors(_up, dir.normalize()); _s.set(1, len, 1); _m.compose(mid, _q, _s); stitches.setMatrixAt(i, _m);
  }
  const showStitches = n => { stitches.count = clamp(Math.floor(n), 0, stitchN); stitches.instanceMatrix.needsUpdate = true; };
  /** closure path in scene-group space */
  const closurePath = () => { group.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(); return padPath.map(p => pad.localToWorld(V(...p)).applyMatrix4(inv)); };
  // ---- instruments for the Mayo tray task (start on the back table)
  const items = {};
  const order = ['scalpel', 'forceps', 'scissors', 'needle', 'hemostat'];
  order.forEach((k, i) => { const o = INSTR[k](); o.position.set(-0.98 - 0.0, 0.9, 1.42 + i * 0.12); o.rotation.y = PI / 2; group.add(o); items[k] = o; });
  const itemHome = {}; for (const k of order) itemHome[k] = items[k].position.clone();
  const mayoTop = 1.011;   // tray cloth height
  const slots = order.map((k, i) => ({ id: k, pos: [-0.24 + i * 0.12, mayoTop, 1.12] }));
  // ---- time-out objects: a proxy for the team, the wristband on the arm board, consent, imaging, record, antibiotic
  const band = dyn('wristband', cyl(0.03, 0.03, 0.025, lam(0xf3f3ef), 0, 0, 0, 14)); band.rotation.z = PI / 2; band.position.set(0.66, 0.875, -0.85); group.add(band);
  const handRest = dyn('hand-rest', rounded(0.07, 0.09, 0.025, 0.012, lam(0xd9b9a0))); handRest.rotation.x = -PI / 2; handRest.position.set(0.79, 0.845, -0.85); group.add(handRest);
  const armSheet = box(0.5, 0.06, 0.17, drapeFlat(), 0.45, 0.855, -0.85); armSheet.userData.dynamic = true; group.add(armSheet);
  const teamProxy = new THREE.Object3D(); teamProxy.name = 'team'; teamProxy.position.set(-0.72, 1.45, 0.05); group.add(teamProxy);
  // ---- the lap tasks: path for the tool, target marker on the screen
  const toolPath = kind => {
    const pts = kind === 'gb' ? [[-0.16, -0.035], [-0.1, -0.075], [-0.03, -0.095], [0.05, -0.09], [0.12, -0.06], [0.17, -0.02]] : [[-0.13, -0.085], [-0.06, -0.05], [0, -0.005], [0.06, 0.04], [0.12, 0.08]];
    mon.group.updateMatrixWorld(true); group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
    return pts.map(([x, y]) => mon.frame.localToWorld(V(x, y, 0.006)).applyMatrix4(inv));
  };
  const stations = {
    door: { pos: [0.9, 0, 2.7], yaw: look(0.9, 2.7, -0.3, -0.6), pitch: -0.12 },
    timeout: { pos: [1.15, 0, 0.75], yaw: look(1.15, 0.75, -0.6, -0.9), pitch: -0.16 },
    table: { pos: [0.8, 0, 0.15], yaw: look(0.8, 0.15, MP.x, MP.z), pitch: 0.0 },
    tray: { pos: [0.3, 0, 2.05], yaw: look(0.3, 2.05, -0.35, 1.25), pitch: -0.5 },
    close: { pos: [1.05, 0, -0.22], yaw: look(1.05, -0.22, 0.0, -0.3), pitch: -0.48 },
  };
  return {
    group, stations, light: room.lightInfo.light, background: room.lightInfo.background,
    mon, pm, pad, showStitches, closurePath, toolPath, items, itemHome, slots, order,
    timeout: { team: teamProxy, band, consent, imaging: imgG, chart, abx },
    spots: { MP },
  };
}

// ============================================================ family waiting area
export function buildWaiting(ctx) {
  const R = ctx.kit.room, F = ctx.kit.furniture, Pr = ctx.kit.props;
  const room = R.buildRoom({ w: 6.0, d: 5.0, h: 2.75, floor: 'carpet-office', walls: 'paint:#e4ddcf', ceiling: 'drop', trim: 'wood', name: 'waiting',
    baseboard: { style: 'cove', color: '#6a6258' },
    openings: [{ wall: 's', type: 'door', x: -1.6, w: 1.0, door: { style: 'flush-lite', swing: 'in-right', open: 0 } }, { wall: 'w', type: 'opening', x: 0.8, w: 1.6, h: 2.2, beyond: 'hall' }],
    ceilingLights: [{ type: 'troffer', x: -1.2, z: -1, rot: true }, { type: 'troffer', x: 1.2, z: -1, rot: true }, { type: 'troffer', x: 0, z: 1.3, rot: true }] });
  const group = grp('waiting'); group.add(room.group);
  const st = new THREE.Group();
  const set = F.waitingRoomSet({ w: 5.6, d: 4.6, seed: 12, chairColor: 'teal', walls: true });
  set.group.position.set(0.1, 0, 0.1); st.add(set.group);
  const tvs = F.tv({ size: 50, on: false, wall: true }); tvs.position.set(2.99, 1.75, -0.2); tvs.rotation.y = -PI / 2; st.add(tvs);
  const sign = signPlane('waiting-sign', 1.1, 0.26, (c, w, h) => textLines(c, w, h, ['SURGICAL FAMILY WAITING'], { bg: '#24566b', fg: '#ffffff', border: null, align: 'center', head: 1 }));
  sign.position.set(-0.35, 2.32, -2.49); st.add(sign);
  const board = signPlane('waiting-status', 0.8, 0.5, (c, w, h) => textLines(c, w, h, ['Patient status', 'Check in at the desk', 'Ask us anything', 'Coffee and tea by the window'], { bg: '#f5f3ee', fg: '#263540', border: '#9a8f80', head: 1.3 }), { lit: false });
  board.position.set(-2.99, 1.55, -0.9); board.rotation.y = PI / 2; st.add(board);
  st.add(F.plant({ kind: 'fiddle', seed: 8 }).translateX(-2.6).translateZ(2.1));
  const mag = Pr.paperStack({ seed: 4 }); mag.position.set(1.4, 0.44, 0.4); st.add(mag);
  const cup = Pr.paperCup({ lid: true }); cup.position.set(1.2, 0.44, 0.25); st.add(cup);
  group.add(mergeByMaterial(st));
  const seats = set.group.userData.stations;
  const seatPos = i => { const s = seats['seat' + i]; return [s.pos[0] + 0.1, s.pos[2] + 0.1]; };
  const stations = {
    door: { pos: [-1.3, 0, 1.9], yaw: look(-1.3, 1.9, 1.0, -1.5), pitch: -0.15 },
    family: { pos: [1.0, 0, -0.35], yaw: look(1.0, -0.35, 1.0, -2.2), pitch: -0.22 },
  };
  return { group, stations, light: room.lightInfo.light, background: room.lightInfo.background, seatPos };
}

// ============================================================ ward room (Day 2 rounds, morning light)
export function buildWard(ctx) {
  const R = ctx.kit.room, F = ctx.kit.furniture, Pr = ctx.kit.props;
  const room = R.buildRoom({ w: 4.2, d: 4.6, h: 2.75, floor: 'vinyl-hospital', walls: { all: 'paint:#dde4e1', e: 'paint:#c9d6d2' }, ceiling: 'drop', trim: 'wood', name: 'ward', time: 'day',
    baseboard: { style: 'cove', color: '#7a807e' }, viewKind: 'city',
    openings: [{ wall: 'n', type: 'picture-window', x: -0.5, w: 2.2, h: 1.4, sill: 0.75, panes: 2, viewKind: 'city' }, { wall: 's', type: 'door', x: 1.2, w: 1.1, door: { style: 'flush', swing: 'in-right', open: 0.75 } }],
    ceilingLights: [{ type: 'troffer', x: 0, z: 0, rot: true }] });
  const group = grp('ward'); group.add(room.group);
  const st = new THREE.Group();
  const bed = F.hospitalBed({ head: 0.55, rails: true, interactive: false, blanket: 0x9cb8c8 }); bed.position.set(1.45, 0, -0.55); st.add(bed);
  const iv = F.ivPole({ bags: 1, pump: true }); iv.position.set(2.0, 0, -1.6); st.add(iv);
  const pm = F.patientMonitor({ mount: 'cart' }); pm.position.set(0.75, 0, -1.85); pm.rotation.y = 0.3; group.add(pm);
  const chair = F.recliner({ material: 'leather', color: 'blue', seed: 3 }); chair.position.set(-1.05, 0, -1.3); chair.rotation.y = 0.65; st.add(chair);
  const tbl = F.sideTable({ w: 0.45, h: 0.75, wood: 'oak' }); tbl.position.set(-0.25, 0, -1.6); st.add(tbl);
  st.add(Pr.waterBottle({ color: 0x8fb3c9 }).translateX(-0.3).translateY(0.75).translateZ(-1.6));
  const flowers = F.plant({ kind: 'pothos', seed: 6 }); flowers.position.set(-0.15, 0.75, -1.65); st.add(flowers);
  const care = signPlane('care-board', 1.2, 0.8, (c, w, h) => textLines(c, w, h, ['Your care team today', 'Surgeon: Dr. Nair', 'Resident: Dr. Price', 'Nurse: Jamie', 'Goal: walk the hall 3 times', 'Questions? Write them here.'], { bg: '#f8f8f5', fg: '#23384a', border: '#8fa0a8', head: 1.25 }), { px: 1024, lit: false });
  care.position.set(-2.09, 1.5, 0.4); care.rotation.y = PI / 2; st.add(care);
  const clk = F.wallClock({ rim: 'black', hour: 7, minute: 35 }); clk.position.set(-2.09, 2.25, 1.4); clk.rotation.y = PI / 2; st.add(clk);
  group.add(mergeByMaterial(st));
  const stations = {
    door: { pos: [-0.1, 0, 1.65], yaw: look(-0.1, 1.65, 0.2, -1.2), pitch: -0.14 },
  };
  return { group, stations, light: room.lightInfo.light, background: room.lightInfo.background, chair };
}

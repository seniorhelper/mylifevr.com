// Leisure furniture: pool table, bar, restaurant, games, exercise, music, sports.
import { THREE, Kit, legs4, mix, shade, TAU, PI } from './furn-core.js';
import { M, wood, fabric, leather, metal, chrome, paint, gloss, rough, stone, glow, glass, any, decalAtlas } from './fmats.js';
import { upholstery } from './furn-living.js';
import { finish, casework } from './furn-home.js';
import { canvasTexture } from './util.js';

const up = (o, d) => { const r = Object.assign({}, d); if (o) for (const k in o) if (o[k] !== undefined) r[k] = o[k]; return r; }; // undefined options keep their defaults

// ---------------------------------------------------------------- pool table
const BALL_COLORS = ['#f4f1e6', '#e3b51e', '#1f4fa0', '#c8302a', '#5b2d86', '#e2742a', '#1f7a44', '#7a2a24', '#141414'];
/** 4x4 atlas of equirectangular ball maps (cue ball, 1-15). Each cell 128x64. */
function ballAtlas() {
  return canvasTexture('f-balls', (c, w, h) => {
    c.fillStyle = '#f4f1e6'; c.fillRect(0, 0, w, h);
    for (let n = 0; n < 16; n++) {
      const cx = (n % 4) * 128, cy = (n / 4 | 0) * 64;
      c.save(); c.beginPath(); c.rect(cx, cy, 128, 64); c.clip();
      c.fillStyle = '#f4f1e6'; c.fillRect(cx, cy, 128, 64);
      if (n > 0) {
        const col = BALL_COLORS[n > 8 ? n - 8 : n];
        c.fillStyle = col;
        if (n <= 8) c.fillRect(cx, cy, 128, 64); else c.fillRect(cx, cy + 17, 128, 30);
        for (const u of [32, 96]) {
          c.fillStyle = '#f4f1e6'; c.beginPath(); c.ellipse(cx + u, cy + 32, 11, 10, 0, 0, TAU); c.fill();
          c.fillStyle = '#151515'; c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), cx + u, cy + 33);
        }
      }
      c.restore();
    }
  }, { w: 512, h: 256, wrap: false });
}
const _ballGeo = [];
function ballGeo(n, r) {
  if (_ballGeo[n]) return _ballGeo[n].clone();
  const g = new THREE.SphereGeometry(r, 10, 7), uv = g.attributes.uv, u0 = (n % 4) / 4, v1 = 1 - (n / 4 | 0) / 4;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) / 4, v1 - 0.25 + uv.getY(i) / 4);
  _ballGeo[n] = g; return g.clone();
}
function cueGeo(k, len = 1.47, sg = 10) {
  // tip at +x
  const W = wood('maple'), D = wood('espresso');
  k.cyl(rough(0x1c1c1e), 0.0155, 0.02, -len / 2, 0, 0, { rz: -PI / 2, seg: sg });
  k.cyl(D, 0.0155, 0.66, -len / 2 + 0.02, 0, 0, { rz: -PI / 2, r2: 0.012, seg: sg });
  k.cyl(rough(0x2a2a2c), 0.0125, 0.14, -len / 2 + 0.2, 0, 0, { rz: -PI / 2, r2: 0.012, seg: sg });
  k.cyl(W, 0.012, len - 0.71, -len / 2 + 0.68, 0, 0, { rz: -PI / 2, r2: 0.0065, seg: sg - 2 });
  k.cyl(paint(0xf2efe6), 0.0065, 0.022, len / 2 - 0.03, 0, 0, { rz: -PI / 2, seg: sg - 2, open: true });
  k.cyl(gloss(0x2f5f8f), 0.0065, 0.008, len / 2 - 0.008, 0, 0, { rz: -PI / 2, seg: sg - 2 });
}
/**
 * Regulation 8-ft pool table (44 x 88 in playing surface), long axis along X.
 * balls: 'racked' | 'scattered' | false; cue: true puts a cue on the table (dynamic part 'cue').
 * parts.ball0..ball15 (ball0 = cue ball) each a dynamic group; userData.balls is the array; userData.table = { feltY, halfW, halfD, ballR, pockets }.
 */
export function poolTable(o) {
  o = up(o, { felt: 0x1f6a4a, wood: 'walnut', balls: 'racked', cue: true, seed: 7 });
  const L = 2.235, Wd = 1.118, cush = 0.05, rail = 0.115, feltY = 0.755, H = 0.79;
  const W = L + 2 * (cush + rail), D = Wd + 2 * (cush + rail), k = new Kit('poolTable', [W, H, D], { seed: o.seed }), Wo = wood(o.wood), F = fabric(o.felt), R = k.R;
  const Fd = { ...F, c: shade(o.felt, 0.82) };
  // slate bed + felt
  k.box(F, L + cush * 2 + 0.01, 0.04, Wd + cush * 2 + 0.01, 0, feltY - 0.04, 0, { grad: [0.9, 1] });
  // cushions (rubber nose under felt), split at pockets
  const gapC = 0.065, gapS = 0.055, halfL = L / 2, halfW = Wd / 2;
  const segL = halfL - gapC - gapS; // each long side has two cushions
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) {
    const cx = sx * (gapS + segL / 2);
    k.tbox(Fd, segL, cush * 0.9, segL - 0.06, cush * 0.55, 0.035, cx, feltY, sz * (halfW + cush / 2) + sz * 0.003, {});
  }
  for (const sx of [-1, 1]) k.tbox(Fd, cush * 0.9, Wd - gapC * 2, cush * 0.55, Wd - gapC * 2 - 0.06, 0.035, sx * (halfL + cush / 2), feltY, 0, {});
  // rails (wood) with rounded outer edge
  const ry = feltY + 0.0, rh = H - ry;
  for (const sz of [-1, 1]) k.rbox(Wo, W, rh + 0.005, rail, 0.02, 0, ry - 0.005, sz * (D / 2 - rail / 2), { seg: 1 });
  for (const sx of [-1, 1]) k.rbox(Wo, rail, rh + 0.005, D - rail * 2 + 0.004, 0.02, sx * (W / 2 - rail / 2), ry - 0.005, 0, { seg: 1 });
  // felt-covered rail tops between cushion and wood
  for (const sz of [-1, 1]) k.box(Fd, L - 0.02, 0.006, cush * 0.2, 0, feltY + 0.03, sz * (halfW + cush * 0.9));
  // diamonds (sights)
  for (let i = 1; i < 8; i++) { if (i === 4) continue; for (const sz of [-1, 1]) k.cyl(gloss(0xf2ede0), 0.008, 0.002, -halfL + i * L / 8, H, sz * (D / 2 - rail / 2), { seg: 4, open: true, ry: PI / 4 }); }
  for (let i = 1; i < 4; i++) for (const sx of [-1, 1]) k.cyl(gloss(0xf2ede0), 0.008, 0.002, sx * (W / 2 - rail / 2), H, -halfW + i * Wd / 4, { seg: 4, open: true, ry: PI / 4 });
  // pockets: dark cups with leather liners on the rail
  const pockets = [];
  for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) {
    const px = sx * (halfL + (sx ? 0.03 : 0)), pz = sz * (halfW + (sx ? 0.03 : 0.045)); pockets.push([px, feltY, pz]);
    k.cyl(rough(0x0c0c0d), 0.062, 0.03, px, feltY - 0.025, pz, { seg: 16 });
    k.lathe(leather('black'), [[0.058, -0.2], [0.064, -0.02], [0.07, 0.0], [0.07, 0.006], [0.058, 0.007], [0.055, -0.03]], px, H, pz, { seg: 14 });
    k.cyl(rough(0x0b0b0c), 0.06, 0.01, px, H - 0.17, pz, { seg: 10 });
  }
  // apron + legs
  const ap = 0.17;
  for (const sz of [-1, 1]) k.box(Wo, W - 0.08, ap, 0.04, 0, feltY - 0.04 - ap, sz * (D / 2 - 0.06), { grain: 0 });
  for (const sx of [-1, 1]) k.box(Wo, 0.04, ap, D - 0.12, sx * (W / 2 - 0.06), feltY - 0.04 - ap, 0, { grain: 0 });
  k.box(Wo, W - 0.1, 0.02, D - 0.14, 0, feltY - 0.06, 0, { c: shade(Wo.c, 0.6) });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (W / 2 - 0.2), z = sz * (D / 2 - 0.17);
    k.tbox(Wo, 0.13, 0.13, 0.16, 0.16, feltY - 0.21 - 0.08, x, 0.08, z);
    k.rbox(Wo, 0.18, 0.08, 0.18, 0.02, x, 0, z, { seg: 1 });
  }
  // balls
  const br = 0.028575, balls = [];
  const mat = any(ballMat(ballAtlas()));
  if (o.balls) {
    const spots = [];
    if (o.balls === 'racked') {
      const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15]; let n = 0;
      const fx = halfL / 2, dx = br * 2 * 0.866 + 0.0005;
      for (let row = 0; row < 5; row++) for (let j = 0; j <= row; j++) spots[order[n++]] = [fx + row * dx, (j - row / 2) * (br * 2 + 0.0005)];
      spots[0] = [-halfL / 2, 0.05];
    } else {
      for (let n = 0; n < 16; n++) {
        let p, tries = 0;
        do { p = [(R() - 0.5) * (L - 0.2), (R() - 0.5) * (Wd - 0.2)]; tries++; } while (tries < 40 && spots.some(q => q && Math.hypot(q[0] - p[0], q[1] - p[1]) < br * 2.4));
        spots[n] = p;
      }
    }
    for (let n = 0; n < 16; n++) {
      const p = k.part('ball' + n, spots[n][0], feltY + br, spots[n][1], true);
      p.add(mat, ballGeo(n, br), 0, 0, 0, { keepUV: true });
      p.g.rotation.set(R() * TAU, R() * TAU, 0); p.g.userData.number = n; p.g.userData.radius = br; balls.push(p.g);
    }
  }
  if (o.cue) {
    const c = k.part('cue', -0.25, feltY + 0.016, halfW - 0.18, true); c.g.rotation.y = 0.12; cueGeo(c);
  }
  // keep ball/cue meshes out of floor AO (they are above it anyway)
  const g = k.done({ shadow: [W * 0.48, D * 0.5] });
  g.userData.balls = balls;
  g.userData.table = { feltY, halfW, halfD: halfW, halfL, ballR: br, pockets, rack: [halfL / 2, 0], headSpot: [-halfL / 2, 0] };
  g.userData.anchors = { head: [-W / 2 - 0.4, 0, 0], foot: [W / 2 + 0.4, 0, 0], sideN: [0, 0, -D / 2 - 0.4], sideS: [0, 0, D / 2 + 0.4] };
  return g;
}
let _ballMat = null;
function ballMat(tex) { return _ballMat || (_ballMat = new THREE.MeshPhongMaterial({ map: tex, shininess: 90, specular: 0x444444, vertexColors: true })); }

/** loose cue stick, lying along X. origin at its center */
export function cue(o) { const k = new Kit('cue', [1.47, 0.031, 0.031], { ao: 0 }); const p = k.part(null, 0, 0.0155, 0, false); cueGeo(p); return k.done({ shadow: false }); }
/** wall cue rack holding n cues. origin: wall plane at the rack's base, centered */
export function cueRack(o) {
  o = up(o, { n: 6, wood: 'walnut' });
  const n = o.n, w = 0.1 + n * 0.075, k = new Kit('cueRack', [w, 1.5, 0.1], { ao: 0 }), W = wood(o.wood);
  k.rbox(W, w, 0.08, 0.08, 0.01, 0, 0, 0.04); k.rbox(W, w, 0.06, 0.06, 0.01, 0, 1.3, 0.03); k.box(W, 0.03, 1.42, 0.02, -w / 2 + 0.015, 0, 0.01, { grain: 1 }); k.box(W, 0.03, 1.42, 0.02, w / 2 - 0.015, 0, 0.01, { grain: 1 });
  for (let i = 0; i < n; i++) { const x = -w / 2 + 0.05 + i * 0.075 + 0.0375; k.cyl(rough(0x101011), 0.017, 0.006, x, 0.08, 0.045, { seg: 8 }); const c = k.part(null, x, 0.08 + 1.47 / 2, 0.045, false); c.g.rotation.z = PI / 2; cueGeo(c, 1.47, 6); }
  return k.done({ shadow: false });
}

// ---------------------------------------------------------------- bar
/** unbranded bottle (stand on floor of its group). kind: wine|liquor|beer|square */
export function bottleInto(k, x, y, z, kind, c, h = 1) {
  const S = gloss(c);
  const seg = 7;
  if (kind === 'wine') k.lathe(S, [[0.037, 0], [0.038, 0.2], [0.03, 0.23], [0.014, 0.26], [0.013, 0.3]].map(([r, yy]) => [r, yy * h]), x, y, z, { seg });
  else if (kind === 'beer') k.lathe(S, [[0.031, 0], [0.031, 0.13], [0.012, 0.19], [0.012, 0.23]].map(([r, yy]) => [r, yy * h]), x, y, z, { seg });
  else if (kind === 'square') { k.box(S, 0.072, 0.2 * h, 0.072, x, y, z); k.cyl(S, 0.014, 0.05 * h, x, y + 0.2 * h, z, { seg: 5, open: true }); }
  else k.lathe(S, [[0.04, 0], [0.041, 0.19], [0.032, 0.22], [0.014, 0.24], [0.014, 0.28]].map(([r, yy]) => [r, yy * h]), x, y, z, { seg });
  // plain paper label band
  if (kind !== 'beer') k.cyl(paint(0xe9e2cf), kind === 'square' ? 0.0375 : 0.0405, 0.06 * h, x, y + 0.06 * h, z, { seg: kind === 'square' ? 4 : seg, open: true, ry: kind === 'square' ? PI / 4 : 0, sx: kind === 'square' ? 0.95 : 1 });
  k.cyl(kind === 'wine' ? gloss(0x5b1a1a) : metal('gold'), 0.015, 0.03 * h, x, y + (kind === 'beer' ? 0.215 : kind === 'square' ? 0.235 : 0.265) * h, z, { seg: 5 });
}
const BOTTLE_C = [0x3a4a24, 0x5a3014, 0x2a3a2a, 0x7a4a18, 0x1f2a3a, 0x6a5a3a, 0x2a1a10, 0xb8a988, 0x40281a];
/** bar counter with foot rail and a back bar (shelves of unbranded bottles, mirror). length along X; back bar sits at -Z */
export function barCounter(o) {
  o = up(o, { length: 3.0, wood: 'walnut', top: 'black', back: true, seed: 5 });
  const L = o.length, h = 1.07, d = 0.6, gap = 0.95, D = o.back ? d + gap + 0.45 : d;
  const k = new Kit('barCounter', [L, o.back ? 2.2 : h, D], { seed: o.seed }), W = finish(o.wood), T = stone(o.top), R = k.R, zf = D / 2 - d / 2;
  // front counter
  k.box(W, L, h - 0.05, d - 0.15, 0, 0, zf - 0.05);
  for (let i = 0; i < Math.round(L / 0.4); i++) k.box({ ...W, c: shade(W.c, 0.88) }, 0.02, h - 0.16, 0.006, -L / 2 + 0.2 + i * L / Math.round(L / 0.4), 0.1, zf + d / 2 - 0.122);
  k.box(rough(0x141210), L - 0.02, 0.1, 0.02, 0, 0, zf + d / 2 - 0.13);
  k.rbox(T, L + 0.06, 0.05, d, 0.01, 0, h - 0.05, zf);
  k.rbox(W, L + 0.08, 0.05, 0.1, 0.022, 0, h - 0.07, zf + d / 2, { seg: 2 }); // drink rail lip
  k.box(stone('black'), L - 0.1, 0.03, 0.3, 0, 0.82, zf - d / 2 + 0.05);     // back working shelf
  // foot rail
  const B = metal('brass');
  k.bar(B, 0.025, [-L / 2 + 0.05, 0.2, zf + d / 2 + 0.06], [L / 2 - 0.05, 0.2, zf + d / 2 + 0.06], { seg: 10 });
  for (let i = 0; i < 4; i++) { const x = -L / 2 + 0.2 + i * (L - 0.4) / 3; k.bar(B, 0.012, [x, 0.2, zf + d / 2 - 0.08], [x, 0.2, zf + d / 2 + 0.06], { seg: 6 }); }
  const anchors = { stools: [], pour: [0, h, zf - 0.1], back: null };
  for (let i = 0; i < Math.floor(L / 0.6); i++) anchors.stools.push([-L / 2 + 0.3 + i * 0.6 + (L - Math.floor(L / 0.6) * 0.6) / 2, 0, zf + d / 2 + 0.35]);
  if (o.back) {
    const zb = -D / 2 + 0.225;
    casework(k, W, L, 0.9, 0.45, 0, 0, zb, [{ h: 1, n: Math.max(2, Math.round(L / 0.5)), type: 'door', handle: 'knob' }], { toe: 0.08 });
    k.rbox(T, L + 0.02, 0.04, 0.47, 0.006, 0, 0.9, zb);
    k.box(W, L, 1.26, 0.03, 0, 0.94, -D / 2 + 0.015);
    k.box(gloss(0x9aa6ad), L - 0.16, 0.5, 0.004, 0, 1.0, -D / 2 + 0.032); // mirror strip (flat, no reflection)
    for (const sx of [-1, 1]) k.box(W, 0.06, 1.26, 0.3, sx * (L / 2 - 0.03), 0.94, -D / 2 + 0.15, { grain: 1 });
    const shelfY = [0.94, 1.56, 1.92];
    for (const y of shelfY.slice(1)) k.box(gloss(0xcfd6d8), L - 0.12, 0.012, 0.22, 0, y, -D / 2 + 0.14);
    k.box(W, L, 0.08, 0.32, 0, 2.12, -D / 2 + 0.16);
    for (const y of shelfY) {
      let x = -L / 2 + 0.12;
      while (x < L / 2 - 0.12) { const kinds = ['liquor', 'liquor', 'wine', 'square']; bottleInto(k, x, y + 0.012, -D / 2 + 0.12 + (R() - 0.5) * 0.04, kinds[R() * 4 | 0], BOTTLE_C[R() * BOTTLE_C.length | 0], y > 1.8 ? 0.85 : 1); x += 0.1 + R() * 0.06; if (R() < 0.15) x += 0.18; }
    }
    // glasses on the back counter
    for (let i = 0; i < 6; i++) k.lathe(glass(), [[0.001, 0], [0.032, 0], [0.036, 0.1], [0.034, 0.1], [0.03, 0.004], [0.001, 0.004]], L / 2 - 0.5 + (i % 3) * 0.08, 0.94, zb + 0.05 + (i / 3 | 0) * 0.08, { seg: 10 });
    anchors.back = [0, 0.94, zb]; anchors.bartender = [0, 0, zb + 0.6];
  }
  const g = k.done(); g.userData.anchors = anchors;
  return g;
}

// ---------------------------------------------------------------- restaurant
/** booth (two benches facing each other with a table). long axis along X; seats at +/-Z */
export function booth(o) {
  o = up(o, { w: 1.2, color: 'oxblood', material: 'leather', wood: 'walnut', table: true, settings: 4 });
  const w = o.w, seatD = 0.55, tD = 0.75, D = seatD * 2 + tD, h = 1.15, k = new Kit('booth', [w, h, D], { seed: o.seed }), U = upholstery(o.material, o.color), W = finish(o.wood);
  const seats = [];
  for (const sz of [-1, 1]) {
    const zc = sz * (D / 2 - seatD / 2);
    k.box(W, w, 0.4, seatD - 0.05, 0, 0, zc - sz * 0.02);
    k.rbox(U, w - 0.04, 0.1, seatD - 0.1, 0.04, 0, 0.4, zc - sz * 0.04, { seg: 2, mx: 3, mz: 2, bulge: { py: 0.012 }, edge: 0.22 });
    k.box(W, w, h, 0.1, 0, 0, sz * (D / 2 - 0.05));
    k.rbox(U, w - 0.04, 0.6, 0.1, 0.04, 0, 0.5, sz * (D / 2 - 0.14), { seg: 2, mx: 3, my: 3, bulge: { pz: 0.015, nz: 0.015 }, rx: sz * -0.1, edge: 0.22 });
    k.rbox(W, w + 0.02, 0.04, 0.14, 0.015, 0, h, sz * (D / 2 - 0.06));
    for (let i = 0; i < 2; i++) seats.push([(i - 0.5) * w / 2, 0.46, zc - sz * 0.04]);
  }
  if (o.table) {
    k.rbox(W, w - 0.08, 0.04, tD - 0.05, 0.01, 0, 0.72, 0);
    k.cyl(metal('black'), 0.04, 0.68, 0, 0.02, 0, { seg: 10 }); k.box(metal('black'), 0.55, 0.025, 0.1, 0, 0, 0); k.box(metal('black'), 0.1, 0.025, 0.5, 0, 0, 0);
    for (let i = 0; i < o.settings; i++) { const sz = i % 2 ? 1 : -1, x = ((i >> 1) - 0.5) * w / 2; placeSetting(k, x, 0.76, sz * (tD / 2 - 0.16), sz > 0 ? 0 : PI); }
  }
  const g = k.done(); g.userData.anchors = { seats, table: [0, 0.76, 0] };
  return g;
}
/** one place setting (plate, napkin, fork, knife, glass). ry turns it to face its diner */
export function placeSetting(k, x, y, z, ry = 0) {
  const p = k.part(null, x, y, z, false); p.g.rotation.y = ry;
  p.lathe(gloss(0xf5f3ee), [[0.001, 0], [0.07, 0], [0.085, 0.008], [0.13, 0.013], [0.132, 0.017], [0.09, 0.012], [0.001, 0.012]], 0, 0, 0, { seg: 14 });
  p.rbox(fabric('cream'), 0.05, 0.008, 0.18, 0.004, -0.17, 0, 0, { seg: 1 });
  p.box(chrome(), 0.012, 0.004, 0.18, -0.17, 0.008, 0); p.box(chrome(), 0.014, 0.003, 0.2, 0.16, 0, 0); p.box(chrome(), 0.012, 0.003, 0.15, 0.2, 0, 0.01);
  p.lathe(glass(), [[0.001, 0], [0.035, 0], [0.006, 0.01], [0.005, 0.08], [0.03, 0.1], [0.042, 0.15], [0.04, 0.2]], 0.15, 0, -0.17, { seg: 8 });
}
/** small two-seat restaurant table with two chairs and two place settings */
export function twoTop(o) {
  o = up(o, { wood: 'walnut', cloth: true, chairs: true });
  const t = 0.76, k = new Kit('twoTop', [0.76, 0.95, o.chairs ? 1.7 : 0.76], { seed: o.seed }), W = finish(o.wood);
  if (o.cloth) { k.rbox(fabric('white'), 0.78, 0.004, 0.78, 0.002, 0, t, 0); k.add(fabric('white'), new THREE.CylinderGeometry(0.39 * 1.414, 0.47, 0.22, 4, 1, true, PI / 4), 0, t - 0.11, 0, { edge: 0 }); }
  else k.rbox(W, 0.76, 0.035, 0.76, 0.008, 0, t - 0.035, 0);
  k.cyl(metal('black'), 0.035, t - 0.04, 0, 0.02, 0, { seg: 10 }); k.cyl(metal('black'), 0.25, 0.02, 0, 0, 0, { seg: 4, });
  placeSetting(k, 0, t + 0.004, 0.22, 0); placeSetting(k, 0, t + 0.004, -0.22, PI);
  k.cyl(glass(), 0.03, 0.08, 0.05, t, 0, { seg: 10 }); k.cyl(glow(0xffe2b0), 0.012, 0.02, 0.05, t + 0.01, 0, { seg: 8 });
  const seats = [];
  if (o.chairs) for (const sz of [-1, 1]) {
    const c = k.part(null, 0, 0, sz * 0.58, false); c.g.rotation.y = sz > 0 ? PI : 0;
    // chair faces -Z of its own frame toward the table
    legs4(c, W, 0.38, 0.38, 0.44, 0.032, 'sq');
    c.rbox(W, 0.44, 0.04, 0.42, 0.01, 0, 0.44, 0);
    for (const sx of [-1, 1]) c.box(W, 0.035, 0.48, 0.035, sx * 0.19, 0.44, 0.19, { rx: 0.08, grain: 1 });
    for (let i = 0; i < 3; i++) c.box(W, 0.38, 0.05, 0.02, 0, 0.62 + i * 0.1, 0.205 + i * 0.008);
    seats.push([0, 0.46, sz * 0.58]);
  }
  const g = k.done(); g.userData.anchors = { seats, table: [0, t, 0] };
  return g;
}

// ---------------------------------------------------------------- games
/** wall dartboard in a cabinet-less backer. origin: wall plane at the bull, centered (hang at 1.73 m) */
export function dartBoard(o) {
  o = up(o, { darts: 3 });
  const r = 0.2255, k = new Kit('dartBoard', [0.6, 0.6, 0.06], { ao: 0, seed: o.seed }), R = k.R;
  k.cyl(paint(0x1a1a1a), 0.3, 0.012, 0, 0, 0.006, { rx: PI / 2, seg: 24 });
  k.cyl(rough(0x161616), r, 0.038, 0, 0, 0.012, { rx: PI / 2, seg: 32 });
  const g0 = new THREE.CircleGeometry(r - 0.002, 40);
  k.add({ m: M.decal, c: 0xffffff }, (() => { const reg = decalAtlasRegion('dart'), uv = g0.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, reg[0] + (reg[2] - reg[0]) * uv.getX(i), reg[1] + (reg[3] - reg[1]) * uv.getY(i)); return g0; })(), 0, 0, 0.0505, { keepUV: true });
  k.torus(metal('steel'), r - 0.012, 0.0015, 0, 0, 0.051, { seg: 4, rseg: 40 });
  for (let i = 0; i < o.darts; i++) {
    const a = R() * TAU, rr = R() * 0.12, x = Math.cos(a) * rr, y = Math.sin(a) * rr, p = k.part('dart' + i, x, y, 0.05, true);
    p.cyl(metal('steel'), 0.001, 0.025, 0, 0, 0, { rx: PI / 2, seg: 4 }); p.cyl(metal('dark'), 0.0035, 0.05, 0, 0, 0.025, { rx: PI / 2, seg: 8 }); p.cyl(gloss(0x202020), 0.002, 0.035, 0, 0, 0.075, { rx: PI / 2, seg: 5 });
    for (let f = 0; f < 3; f++) p.plane({ ...paint([0xa3241f, 0x1f4fa0, 0x1f7a44][i % 3]), m: M.leaf }, 0.012, 0.03, 0, 0, 0.12, { rx: PI / 2, ry: f * PI / 3, rz: PI / 2 });
  }
  const g = k.done({ shadow: false }); g.userData.anchors = { bull: [0, 0, 0.051], throwLine: [0, 0, 2.37] };
  return g;
}
const decalAtlasRegion = n => decalAtlas.region(n);

/** round or oval poker table with felt, padded rail and chip trays. seats: 6|8 */
export function pokerTable(o) {
  o = up(o, { seats: 8, felt: 0x24533f, rail: 'black', chips: true, seed: 3 });
  const L = o.seats > 6 ? 2.1 : 1.5, Wd = 1.1, k = new Kit('pokerTable', [L, 0.8, Wd], { seed: o.seed }), F = fabric(o.felt), U = leather(o.rail), W = wood('walnut'), R = k.R;
  const oval = (w, d, seg = 40) => { const pts = []; for (let i = 0; i < seg; i++) { const a = i / seg * TAU, c = Math.cos(a), s = Math.sin(a); const rw = (w - d) / 2; pts.push([(Math.abs(c) > 0 ? Math.sign(c) * rw : 0) + c * d / 2, s * d / 2]); } return pts; };
  k.extrude(F, oval(L - 0.24, Wd - 0.24), 0.03, 0, 0.75, 0, { rx: PI / 2 });
  k.extrude(W, oval(L - 0.2, Wd - 0.2), 0.035, 0, 0.733, 0, { rx: PI / 2 });
  // padded rail as a tube around the oval
  const ring = oval(L - 0.12, Wd - 0.12, 32).map(([x, z]) => [x, 0.775, z]);
  k.tube(U, ring, 0.05, { closed: true, seg: 8, steps: 64, tension: 0.5 });
  k.extrude(W, oval(L - 0.5, Wd - 0.5, 24), 0.04, 0, 0.1, 0, { rx: PI / 2 });
  for (const sx of [-1, 1]) { k.cyl(W, 0.06, 0.6, sx * (L / 2 - 0.5), 0.12, 0, { seg: 10 }); }
  const chipC = [0xf0ece2, 0xa3241f, 0x1f4fa0, 0x1f7a44, 0x1b1b1b], seats = [];
  for (let i = 0; i < o.seats; i++) {
    const a = (i + 0.5) / o.seats * TAU, c = Math.cos(a), s = Math.sin(a), rw = (L - Wd) / 2;
    const x = Math.sign(c) * Math.min(Math.abs(c) * 3, 1) * rw + c * (Wd / 2 - 0.2), z = s * (Wd / 2 - 0.2);
    seats.push([x + c * 0.5, 0.46, z + s * 0.5]);
    if (o.chips) for (let j = 0; j < 3; j++) { const n = 3 + (R() * 8 | 0); k.cyl(paint(chipC[(i + j) % 5]), 0.02, n * 0.0033, x + (j - 1) * 0.045 * -s, 0.765, z + (j - 1) * 0.045 * c, { seg: 10 }); }
  }
  const g = k.done({ shadow: [L * 0.5, Wd * 0.55] }); g.userData.anchors = { seats, pot: [0, 0.765, 0] };
  return g;
}

// ---------------------------------------------------------------- exercise
export function treadmill(o) {
  o = up(o, {});
  const k = new Kit('treadmill', [0.85, 1.4, 1.9], { seed: o.seed }), B = gloss(0x232427), G = metal('gray'), Bt = rough(0x1a1a1b);
  k.rbox(B, 0.8, 0.2, 1.8, 0.04, 0, 0.02, 0.05);
  k.box(Bt, 0.52, 0.012, 1.55, 0, 0.215, 0.08);
  for (const sx of [-1, 1]) k.rbox(G, 0.12, 0.03, 1.55, 0.01, sx * 0.33, 0.2, 0.08);
  for (const sx of [-1, 1]) { k.beam(B, 0.07, 0.05, [sx * 0.34, 0.15, -0.72], [sx * 0.34, 1.2, -0.78]); k.tube(G, [[sx * 0.34, 1.0, -0.74], [sx * 0.36, 1.02, -0.45], [sx * 0.36, 1.0, -0.25]], 0.018, { seg: 6, steps: 8 }); }
  k.rbox(B, 0.76, 0.3, 0.12, 0.03, 0, 1.12, -0.8, { rx: 0.5 });
  k.decal('lcd', 0.34, 0.13, 0, 1.27, -0.75, { glow: true, rx: -1.07 + PI / 2 - 0.5 });
  k.box(G, 0.7, 0.04, 0.05, 0, 1.18, -0.74);
  const g = k.done(); g.userData.anchors = { stand: [0, 0.22, 0.2], console: [0, 1.27, -0.75] };
  return g;
}
export function yogaMat(o) {
  o = up(o, { color: 0x5f7f8f, rolled: false });
  if (o.rolled) { const k = new Kit('yogaMat', [0.61, 0.12, 0.12], { ao: 0 }); k.cyl(rough(o.color), 0.06, 0.61, -0.305, 0.06, 0, { rz: -PI / 2, seg: 14 }); k.cyl(rough(shade(o.color, 0.7)), 0.025, 0.612, -0.306, 0.06, 0, { rz: -PI / 2, seg: 10 }); return k.done({ shadow: [0.32, 0.08] }); }
  const k = new Kit('yogaMat', [0.61, 0.006, 1.83], { ao: 0 }); k.rbox(rough(o.color), 0.61, 0.006, 1.83, 0.003, 0, 0, 0, { seg: 1 });
  return k.done({ shadow: false });
}
export function exerciseBike(o) {
  o = up(o, {});
  const k = new Kit('exerciseBike', [0.55, 1.2, 1.15], { seed: o.seed }), B = gloss(0x232427), G = metal('gray'), C = chrome();
  for (const z of [-0.45, 0.48]) k.rbox(B, 0.55, 0.05, 0.08, 0.02, 0, 0, z);
  k.beam(B, 0.07, 0.07, [0, 0.04, 0.48], [0, 0.6, 0.05]); k.beam(B, 0.07, 0.07, [0, 0.04, -0.45], [0, 0.5, -0.1]); k.bar(B, 0.035, [0, 0.5, -0.1], [0, 0.6, 0.05]);
  k.beam(B, 0.06, 0.06, [0, 0.05, -0.45], [0, 1.0, -0.38]);
  k.cyl(B, 0.24, 0.05, -0.025, 0.35, -0.3, { rz: -PI / 2, seg: 24 }); k.cyl(C, 0.18, 0.052, -0.026, 0.35, -0.3, { rz: -PI / 2, seg: 20 });
  k.bar(C, 0.016, [0, 0.62, 0.1], [0, 0.95, 0.2]);
  k.lathe(leather('black'), [[0.001, 0], [0.11, 0], [0.13, 0.03], [0.1, 0.06], [0.001, 0.065]], 0, 0.95, 0.22, { seg: 12, sz: 1.5 });
  const crank = k.part('crank', 0, 0.36, -0.05, true);
  crank.cyl(C, 0.09, 0.012, -0.08, 0, 0, { rz: -PI / 2, seg: 18 });
  for (const sx of [-1, 1]) { crank.box(C, 0.012, 0.17, 0.03, sx * 0.09, sx > 0 ? -0.17 : 0, 0); crank.rbox(rough(0x1a1a1b), 0.1, 0.025, 0.12, 0.008, sx * 0.15, sx > 0 ? -0.18 : 0.16, 0); }
  k.tube(B, [[0, 1.0, -0.38], [-0.2, 1.03, -0.33], [-0.24, 1.02, -0.2]], 0.016, { seg: 6, steps: 8 }); k.tube(B, [[0, 1.0, -0.38], [0.2, 1.03, -0.33], [0.24, 1.02, -0.2]], 0.016, { seg: 6, steps: 8 });
  k.rbox(B, 0.18, 0.11, 0.05, 0.015, 0, 1.03, -0.42, { rx: -0.5 }); k.decal('lcd', 0.13, 0.065, 0, 1.11, -0.4, { glow: true, rx: -0.5 });
  const g = k.done(); g.userData.anchors = { seat: [0, 1.01, 0.22], bars: [0, 1.03, -0.25] };
  return g;
}

// ---------------------------------------------------------------- music
/** acoustic guitar (body faces +Z, neck up). onStand: guitar on an A-frame stand. part 'guitar' when onStand */
export function guitar(o) {
  o = up(o, { onStand: true, wood: 0xc98f4e, color: null });
  const k = new Kit('guitar', [0.4, 1.06, 0.35], { seed: o.seed, ao: 0.1 });
  const pivot = o.onStand ? k.part('guitar', 0, 0.12, 0.03, true) : k.part(null, 0, 0, 0, false);
  if (o.onStand) pivot.g.rotation.x = -0.25;
  const Top = gloss(o.color ?? o.wood), Back = gloss(0x5a3218), N = wood('walnut');
  const body = [];
  const hw = y => { const e = (c, ry, rx) => { const t = (y - c) / ry; return t * t < 1 ? rx * Math.sqrt(1 - t * t) : 0; }; return Math.max(e(0.15, 0.15, 0.19), e(0.375, 0.125, 0.145), 0.004); };
  for (let i = 0; i <= 24; i++) { const y = 0.25 * (1 - Math.cos(i / 24 * PI)); body.push([hw(y), y]); }
  for (let i = 23; i > 0; i--) { const y = 0.25 * (1 - Math.cos(i / 24 * PI)); body.push([-hw(y), y]); }
  pivot.extrude(Back, body, 0.1, 0, 0, 0, { bevel: 0.006, curve: 4 });
  pivot.extrude(Top, body, 0.004, 0, 0, 0.052);
  pivot.cyl(rough(0x1a120c), 0.045, 0.002, 0, 0.3, 0.054, { rx: PI / 2, seg: 18 });
  pivot.box(N, 0.1, 0.012, 0.025, 0, 0.12, 0.058);
  pivot.box(N, 0.05, 0.48, 0.022, 0, 0.47, 0.045, { grain: 1 }); pivot.box(rough(0x241810), 0.052, 0.46, 0.006, 0, 0.47, 0.058);
  pivot.rbox(N, 0.075, 0.18, 0.016, 0.01, 0, 0.93, 0.045);
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.008; pivot.bar(metal('steel'), 0.0006, [x, 0.125, 0.064], [x * 0.9, 0.93, 0.062], { seg: 3 }); }
  for (let i = 0; i < 6; i++) pivot.cyl(chrome(), 0.006, 0.015, (i < 3 ? -1 : 1) * 0.045, 0.96 + (i % 3) * 0.045, 0.045, { rz: (i < 3 ? 1 : -1) * PI / 2, seg: 6 });
  if (o.onStand) {
    const S = gloss(0x1c1c1e);
    for (const sx of [-1, 1]) { k.bar(S, 0.009, [sx * 0.16, 0, 0.18], [sx * 0.04, 0.6, -0.12]); k.bar(S, 0.009, [sx * 0.04, 0, -0.2], [sx * 0.03, 0.6, -0.12]); k.bar(S, 0.009, [sx * 0.16, 0.12, 0.13], [0, 0.12, 0.13], { seg: 6 }); }
    k.tube(S, [[-0.03, 0.62, -0.12], [-0.035, 0.7, -0.1], [0, 0.72, -0.09], [0.035, 0.7, -0.1], [0.03, 0.62, -0.12]], 0.007, { seg: 6, steps: 12 });
  }
  return k.done({ shadow: [0.2, 0.2] });
}
/** upright piano. part 'fallboard' (key cover); front faces +Z */
export function uprightPiano(o) {
  o = up(o, { wood: 'espresso', bench: true, open: true });
  const w = 1.5, h = 1.25, d = 0.62, k = new Kit('uprightPiano', [w, h, o.bench ? d + 0.55 : d], { seed: o.seed }), W = gloss(WOODHEX[o.wood] ?? o.wood);
  const zb = o.bench ? -0.27 : 0;
  k.box(W, w, h, 0.28, 0, 0, zb - d / 2 + 0.14);
  for (const sx of [-1, 1]) { k.box(W, 0.05, h - 0.02, d, sx * (w / 2 - 0.025), 0, zb, { grain: 1 }); k.box(W, 0.06, 0.7, 0.06, sx * (w / 2 - 0.08), 0, zb + d / 2 - 0.06); }
  k.box(W, w - 0.1, 0.06, 0.3, 0, 0.69, zb + d / 2 - 0.19);
  k.box(gloss(0xf4f1e6), w - 0.14, 0.022, 0.15, 0, 0.75, zb + d / 2 - 0.2);
  for (let i = 0; i < 52; i++) { const x = -w / 2 + 0.07 + (i + 0.5) * (w - 0.14) / 52; k.box(paint(0x2a2a2a), 0.0012, 0.023, 0.148, x, 0.75, zb + d / 2 - 0.2); }
  for (let i = 0; i < 52; i++) { const n = i % 7; if (n === 2 || n === 6) continue; const x = -w / 2 + 0.07 + (i + 1) * (w - 0.14) / 52; k.box(gloss(0x161616), 0.012, 0.016, 0.09, x, 0.772, zb + d / 2 - 0.23); }
  const fb = k.part('fallboard', 0, 0.86, zb + d / 2 - 0.27, true);
  fb.box(W, w - 0.1, 0.012, 0.16, 0, 0, -0.08 + (o.open ? 0 : 0.0));
  if (!o.open) fb.g.rotation.x = 1.2;
  k.box(W, w, 0.05, 0.36, 0, h - 0.05, zb - d / 2 + 0.18); k.box(W, w - 0.1, 0.34, 0.03, 0, 0.84, zb - d / 2 + 0.29);
  k.box(W, 0.5, 0.18, 0.012, 0, 0.92, zb - d / 2 + 0.315, { rx: -0.12 });
  for (const sx of [-0.15, 0, 0.15]) k.box(metal('brass'), 0.02, 0.05, 0.035, sx, 0.05, zb + d / 2 - 0.25);
  if (o.bench) { const bz = zb + d / 2 + 0.25; k.rbox(leather('black'), 0.76, 0.06, 0.36, 0.02, 0, 0.5, bz, { seg: 2 }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.cyl(W, 0.018, 0.5, sx * 0.33, 0, bz + sz * 0.14, { r2: 0.022, seg: 8 }); }
  const g = k.done(); g.userData.anchors = { seat: [0, 0.56, zb + d / 2 + 0.25], keys: [0, 0.77, zb + d / 2 - 0.2] };
  return g;
}
const WOODHEX = { espresso: 0x33231b, black: 0x1a1a1a, walnut: 0x5a3822, white: 0xefece6 };

// ---------------------------------------------------------------- sports
/** golf bag with clubs (part 'clubs' holds every club head for picking). stand: legs out */
export function golfBag(o) {
  o = up(o, { color: 0x1f3a5a, n: 9, stand: true, seed: 2 });
  const k = new Kit('golfBag', [0.35, 1.2, 0.35], { seed: o.seed, ao: 0.1 }), S = fabric(o.color), A = paint(0xe9e6de), R = k.R;
  const tilt = o.stand ? 0.22 : 0.08, root = k.part(null, 0, 0, 0, false); root.g.rotation.x = -tilt;
  root.cyl(S, 0.115, 0.86, 0, 0.0, 0, { seg: 14 }); root.cyl(gloss(0x1a1a1b), 0.12, 0.06, 0, 0, 0, { seg: 14 }); root.cyl(gloss(0x1a1a1b), 0.125, 0.07, 0, 0.82, 0, { seg: 14, open: true });
  root.rbox(fabric(shade(o.color, 0.8)), 0.14, 0.4, 0.05, 0.03, 0, 0.2, 0.11, { seg: 1 }); root.box(A, 0.02, 0.86, 0.004, 0.06, 0, 0.114, { ry: 0.5 });
  root.tube(rough(0x1a1a1b), [[-0.08, 0.66, -0.09], [0, 0.6, -0.17], [0.08, 0.42, -0.1]], 0.015, { seg: 5, steps: 8 });
  const clubs = root.part('clubs', 0, 0.86, 0, true);
  for (let i = 0; i < o.n; i++) {
    const a = i / o.n * TAU + R() * 0.3, rr = 0.03 + R() * 0.06, x = Math.cos(a) * rr, z = Math.sin(a) * rr, hgt = 0.2 + R() * 0.18;
    clubs.bar(chrome(), 0.006, [x, -0.3, z], [x * 1.2, hgt, z * 1.2], { seg: 5 });
    if (i < 3) { clubs.sphere(gloss(0x1a1a1b), 0.05, x * 1.2, hgt + 0.03, z * 1.2, { seg: 10, sx: 1.1, sy: 0.7 }); clubs.cyl(fabric([0xa3241f, 0xe9e6de, 0x1f3a5a][i]), 0.055, 0.1, x * 1.2, hgt + 0.01, z * 1.2, { seg: 10 }); }
    else clubs.box(chrome(), 0.08, 0.05, 0.016, x * 1.2 + 0.03, hgt, z * 1.2, { rz: -0.2, ry: a });
  }
  if (o.stand) for (const sx of [-1, 1]) k.bar(metal('black'), 0.007, [sx * 0.15, 0, -0.32], [sx * 0.05, 0.75, -0.17], { seg: 5 });
  return k.done({ shadow: [0.22, 0.28] });
}
const _bbTex = () => canvasTexture('f-basketball', (c, w, h) => {
  c.fillStyle = '#c4682f'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2000; i++) { c.fillStyle = `rgba(${i % 2 ? 80 : 255},${i % 2 ? 30 : 180},${i % 2 ? 10 : 120},0.15)`; c.fillRect((i * 97) % w, (i * 53) % h, 1, 1); }
  c.strokeStyle = '#1d1410'; c.lineWidth = 3;
  for (const x of [0, w / 4, w / 2, w * 3 / 4]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
  for (const cx of [w / 8, w * 5 / 8]) { c.beginPath(); for (let i = 0; i <= 32; i++) { const t = i / 32; const x = cx + Math.sin(t * TAU) * w / 9, y = t * h; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
}, { w: 256, h: 128 });
/** basketball (center at radius height). part 'ball' */
export function basketball(o) {
  const r = 0.1195, k = new Kit('basketball', [r * 2, r * 2, r * 2], { ao: 0 }), p = k.part('ball', 0, r, 0, true);
  p.add(any(bbMat()), new THREE.SphereGeometry(r, 18, 12), 0, 0, 0, { keepUV: true });
  return k.done({ round: true, shadow: [r * 0.9, r * 0.9] });
}
let _bbMat = null; const bbMat = () => _bbMat || (_bbMat = new THREE.MeshLambertMaterial({ map: _bbTex(), vertexColors: true }));

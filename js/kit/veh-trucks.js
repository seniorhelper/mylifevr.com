// Work trucks: ambulance (van cab + patient module), dump truck (tilting body, telescopic hoist), flatbed lumber truck.
import { THREE, Builder, atlas, skin, finishVehicle, V3, rawLathe, rawLoft, draw, label } from './veh-core.js';
import { heavyRegions, skinCab, HydRig } from './veh-heavy.js';
import { carDetails } from './veh-road.js';
import { canvasTexture, clamp, lerp, rng } from './util.js';

const { rrect, vgrad, speckle } = draw;
const HALF_PI = Math.PI / 2;

function truckRegions(a) {
  heavyRegions(a);
  a.add('lumberEnd', 128, 96, (c, w, h) => {   // end grain of a lumber pack: 8 x 2x6 across, 14 layers with a gap every few layers
    c.fillStyle = '#7a6444'; c.fillRect(0, 0, w, h);
    let s = 5; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const cols = 8, rows = 14, bw = w / cols, bh = h / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = i * bw + 0.6, y = j * bh + 0.5, k = 0.85 + r() * 0.3;
      c.fillStyle = `rgb(${Math.round(214 * k)},${Math.round(184 * k)},${Math.round(130 * k)})`; c.fillRect(x, y, bw - 1.2, bh - 1);
      c.strokeStyle = 'rgba(140,100,55,0.45)'; c.lineWidth = 0.7; c.beginPath(); c.arc(x + bw * (0.2 + r() * 0.6), y + bh * 1.6, bh * 1.3, 0, 7); c.stroke();
    }
  }, { spec: 0.05 });
  a.add('lumberSide', 128, 64, (c, w, h) => {   // side of a pack: board edges, one sticker gap
    vgrad(c, w, h, [[0, '#dcc08c'], [1, '#c9a874']]);
    const rows = 9; for (let j = 1; j < rows; j++) { c.fillStyle = 'rgba(90,64,35,0.55)'; c.fillRect(0, j * h / rows - 0.5, w, 1); }
    c.fillStyle = 'rgba(90,64,35,0.35)'; for (let x = 30; x < w; x += 47) c.fillRect(x, 0, 1, h);
    speckle(c, w, h, 90, ['#8a6a3c', '#e8d2a0'], 4, 1.2);
  }, { spec: 0.05 });
  a.add('lumberTop', 64, 128, (c, w, h) => {   // top of a pack: 8 boards side by side running along v
    vgrad(c, w, h, [[0, '#dbbf8b'], [1, '#d2b27e']]);
    for (let i = 1; i < 8; i++) { c.fillStyle = 'rgba(90,64,35,0.6)'; c.fillRect(i * w / 8 - 0.5, 0, 1, h); }
    speckle(c, w, h, 80, ['#8a6a3c', '#ecd8a8'], 9, 1.2);
  }, { spec: 0.05 });
  a.add('deckWood', 128, 128, (c, w, h) => {   // hardwood flatbed deck, planks along v
    c.fillStyle = '#6b4f33'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { const k = 0.8 + ((i * 37) % 10) / 30; c.fillStyle = `rgb(${Math.round(140 * k)},${Math.round(104 * k)},${Math.round(66 * k)})`; c.fillRect(i * 16 + 1, 0, 14, h); }
    speckle(c, w, h, 260, ['#3a2a1a', '#a08060', '#5a4a3a'], 8, 1.4);
  }, { spec: 0.08 });
  a.add('compDoor', 64, 96, (c, w, h) => {   // ambulance compartment door: outline, chrome paddle handle
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#8c9296'; c.lineWidth = 2; rrect(c, 2, 2, w - 4, h - 4, 6); c.stroke();
    c.fillStyle = '#c9cdd0'; rrect(c, w * 0.3, h * 0.42, w * 0.4, h * 0.12, 3); c.fill(); c.fillStyle = '#5c6266'; c.fillRect(w * 0.36, h * 0.47, w * 0.28, 2);
  }, { spec: 0.9, env: 0.22 });
  a.add('dirt', 64, 64, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); speckle(c, w, h, 700, ['#7a7a7a', '#c8c8c8', '#4a4a4a', '#ffffff'], 21, 2.4); }, { spec: 0.02 });
  a.add('cabinet', 64, 64, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.strokeStyle = '#9aa0a4'; c.lineWidth = 1.5;
    for (const y of [0, h / 2]) { c.strokeRect(2, y + 2, w / 2 - 3, h / 2 - 4); c.strokeRect(w / 2 + 1, y + 2, w / 2 - 3, h / 2 - 4); }
    c.globalAlpha = 0.35; c.fillStyle = '#b8d0e0'; c.fillRect(4, 4, w / 2 - 7, h / 2 - 8); c.fillRect(w / 2 + 3, 4, w / 2 - 7, h / 2 - 8); c.globalAlpha = 1;
  }, { spec: 0.6 });
}
const truckAtlas = () => atlas('truck', truckRegions);

/** Quads textured by one canvas (alpha-tested Lambert). q: { at:[x,y,z], face:'+x'|'-x'|'+z'|'-z', w, h, uv:[u0,v0,u1,v1] } */
function textMesh(tex, quads, name) {
  const P = [], N = [], T = [], I = [];
  for (const q of quads) {
    const [x, y, z] = q.at, hw = q.w / 2, hh = q.h / 2, b0 = P.length / 3, [u0, v0, u1, v1] = q.uv;
    let c;
    if (q.face === '+x') c = [[x, y - hh, z + hw], [x, y - hh, z - hw], [x, y + hh, z - hw], [x, y + hh, z + hw]];
    else if (q.face === '-x') c = [[x, y - hh, z - hw], [x, y - hh, z + hw], [x, y + hh, z + hw], [x, y + hh, z - hw]];
    else if (q.face === '+z') c = [[x - hw, y - hh, z], [x + hw, y - hh, z], [x + hw, y + hh, z], [x - hw, y + hh, z]];
    else c = [[x + hw, y - hh, z], [x - hw, y - hh, z], [x - hw, y + hh, z], [x + hw, y + hh, z]];
    const n = { '+x': [1, 0, 0], '-x': [-1, 0, 0], '+z': [0, 0, 1], '-z': [0, 0, -1] }[q.face];
    for (const p of c) { P.push(...p); N.push(...n); }
    T.push(u0, v0, u1, v0, u1, v1, u0, v1); I.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5 })); m.name = name; return m;
}

// ---------------------------------------------------------------------------------------------------------
// Ambulance (van-cab chassis with a box patient module). Front +Z, driver side +X, curb side -X.
// ---------------------------------------------------------------------------------------------------------
/**
 * ambulance(o) -> THREE.Group, about 2.36 x 2.95 x 6.65 m.
 * o: { stripe (hex, default red), lights (bool), seed }
 * userData: setLights(on) (slow 0.8 Hz breathing pulse, never a strobe), update(dt), setRearDoors(t 0..1), anchors, stands, parts
 */
export function ambulance(o = {}) {
  const grp = new THREE.Group(), b = new Builder(truckAtlas(), { dust: { c: 0x7d7566, h: 0.7, k: 0.15 } });
  const WHITE = 0xf3f4f2, RED = o.stripe ?? 0xc8242b, W = 1.01, ZF = 2.96, ZR = 0.8;
  // ---- van cab ----
  const sk = skin(b, {
    W, crown: 0.06, flat: true, shoulder: 0.012,
    top: [[ZF, 0.95], [2.9, 1.04], [2.7, 1.12], [2.3, 1.19], [1.95, 1.23], [ZR, 1.24]],
    bot: [[ZF, 0.36], [2.75, 0.33], [2.3, 0.33], [ZR, 0.36]],
    roof: { zc: 1.95, zf: 1.05, zr: ZR + 0.06, zd: ZR + 0.01, line: [[1.05, 1.98], [0.88, 2.05], [ZR + 0.06, 2.06]], wr: W - 0.03, crown: 0.04, drop: 0.03, edge: 0.06 },
    arches: [{ z: 2.0, y: 0.37, r: 0.43 }],
    plan: { noseLen: 0.6, noseTaper: 0.05, cornerF: 0.25, roundF: 0.14, cornerR: 0.05, roundR: 0.02 },
    zones: [{ z0: 1.15, z1: ZR - 0.1, kind: 'body' }], rearGlass: false,
    colors: { body: WHITE }, lower: { j: 1, c: 0x1b1c1d, all: true }, step: 0.5,
  });
  carDetails(b, sk, {
    body: WHITE, front: { grille: [0.62, 0.86, 0.22], lamp: [0.86, 0.3, 0.14], plate: 0.42 }, rear: {},
    seams: [1.95, 1.05], handles: [1.2], mirror: [1.85, 1.38, 0.3], handleS: 4.4, mirrorC: 0x1a1b1c,
    wheel: { R: 0.36, W: 0.23, rr: 0.62, rim: 'rimSteel' }, axles: [2.0],
  });
  b.extrude([[2.88, 0.24], [2.99, 0.27], [3.01, 0.38], [2.99, 0.5], [2.88, 0.52]], -W + 0.03, W - 0.03, { c: 0x1d1e1f, r: 'semi', bv: 0.02, crease: 50 });
  for (const s of [1, -1]) b.decal(s > 0 ? '+x' : '-x', s * (W + 0.006), 0.82, 1.5, 0.9, 0.1, { c: RED, r: 'paint' });   // cab door stripe
  // ---- patient module (open at the back) ----
  const BW = 1.18, BZ0 = 0.84, BZ1 = -3.62, BY0 = 0.84, BY1 = 2.84, T = 0.05, BL = BZ0 - BZ1, BZC = (BZ0 + BZ1) / 2;
  const P = { c: WHITE, r: 'paint' };
  for (const s of [1, -1]) b.box(s * (BW - T / 2), (BY0 + BY1) / 2, BZC, T, BY1 - BY0, BL, { ...P, bv: 0.02 });
  b.box(0, BY1 - T / 2, BZC, 2 * BW, T, BL, { ...P, bv: 0.02 });
  b.box(0, (BY0 + BY1) / 2, BZ0 - T / 2, 2 * BW, BY1 - BY0, T, { ...P, bv: 0.02 });
  b.box(0, BY0 + 0.03, BZC, 2 * BW - 0.02, 0.1, BL, { c: 0x2b2c2d, r: 'semi' });   // floor structure
  b.slab(0, BY0 + 0.08, BZC - 0.02, 2 * BW - 2 * T, 0.01, BL - 0.1, { c: 0x5a6066, r: 'semi', dust: 0 });   // floor covering
  // rounded corner posts
  for (const sx of [1, -1]) for (const z of [BZ0, BZ1]) b.cyl(sx * (BW - 0.03), (BY0 + BY1) / 2, z + (z > 0 ? -0.03 : 0.03), 0.045, BY1 - BY0, { ...P, seg: 8 });
  // rear frame around the opening
  const OX = 0.86, OY0 = 0.96, OY1 = 2.56;
  for (const s of [1, -1]) b.box(s * (OX + BW) / 2, (BY0 + BY1) / 2, BZ1 + 0.02, BW - OX, BY1 - BY0, 0.05, P);
  b.box(0, (OY1 + BY1) / 2, BZ1 + 0.02, 2 * OX, BY1 - OY1, 0.05, P);
  b.box(0, (BY0 + OY0) / 2, BZ1 + 0.02, 2 * OX, OY0 - BY0, 0.05, { c: 0x9a9ea2, r: 'diamond' });
  // skirts below the module with rear arches, step bumper
  const AR = -2.3, WR = 0.36;
  for (const s of [1, -1]) {
    const arch = []; const t0 = Math.asin(clamp((0.5 - 0.37) / 0.5, -1, 1)); for (let k = 0; k <= 8; k++) { const t = t0 + (Math.PI - 2 * t0) * k / 8; arch.push([AR - 0.5 * Math.cos(t), 0.37 + 0.5 * Math.sin(t)]); }
    b.extrude([[BZ0 - 0.05, 0.5], [BZ0 - 0.05, BY0 + 0.01], [BZ1 + 0.02, BY0 + 0.01], [BZ1 + 0.02, 0.5], ...arch], s * (BW - 0.04), s * (BW - 0.01), { ...P, bv: 0.005 });
  }
  b.box(0, 0.52, BZ1 - 0.16, 2 * OX + 0.1, 0.1, 0.32, { c: 0x9a9ea2, r: 'diamond', bv: 0.01 });   // rear step
  b.box(0, 0.62, BZ1 - 0.04, 2 * BW, 0.12, 0.08, { c: 0x1d1e1f, r: 'semi', bv: 0.02 });
  for (const s of [1, -1]) { b.wheel(s * 0.84, WR, AR, WR, 0.22, s, { rim: 'rimTruck', rr: 0.6, dish: 0.08, dual: true, seg: 16 }); }
  b.cyl(0, WR, AR, 0.06, 1.6, { axis: 'x', c: 0x1b1c1d, r: 'semi', seg: 8 });
  // stripes and compartment doors
  for (const s of [1, -1]) {
    const f = s > 0 ? '+x' : '-x', X = s * (BW + 0.004);
    b.decal(f, X, 1.24, BZC, BL - 0.02, 0.26, { c: RED, r: 'paint' });
    b.decal(f, X, 2.64, BZC, BL - 0.02, 0.06, { c: RED, r: 'paint' });
  }
  b.decal('-z', OX + (BW - OX) / 2, 1.24, BZ1 - 0.006, BW - OX - 0.01, 0.26, { c: RED, r: 'paint' });
  b.decal('-z', -OX - (BW - OX) / 2, 1.24, BZ1 - 0.006, BW - OX - 0.01, 0.26, { c: RED, r: 'paint' });
  for (const [z, w] of [[0.1, 0.7], [-0.75, 0.7], [-3.05, 0.62]]) b.decal('+x', BW + 0.006, 1.72, z, w, 1.1, { c: WHITE, r: 'compDoor' });   // driver-side compartments
  b.decal('-x', -BW - 0.006, 1.72, -3.05, 0.62, 1.1, { c: WHITE, r: 'compDoor' });
  // curb-side entry door with window
  b.decal('-x', -BW - 0.006, 1.7, 0.2, 0.82, 1.72, { c: WHITE, r: 'compDoor' });
  b.decal('-x', -BW - 0.008, 2.15, 0.2, 0.55, 0.42, { r: 'glass', uv: [0.1, 0.4, 0.9, 0.95] });
  b.box(-BW - 0.12, 0.62, 0.2, 0.22, 0.06, 0.6, { c: 0x9a9ea2, r: 'diamond' });   // side step
  // rear lights (static lenses) and reflectors
  for (const s of [1, -1]) { b.decal('-z', s * 1.02, 1.0, BZ1 - 0.006, 0.18, 0.28, { r: 'tail' }); b.decal('-z', s * 1.02, 0.78, BZ1 - 0.006, 0.18, 0.08, { r: 'reflect' }); }
  // ---- interior ----
  const IX = BW - T, IN = { c: 0xe9ebec, r: 'semi', dust: 0 };
  b.box(IX - 0.2, 1.75, -1.3, 0.4, 1.4, 2.6, { c: 0xffffff, r: 'cabinet', dust: 0 });   // cabinets, driver side
  b.box(IX - 0.25, 1.0, -1.3, 0.5, 0.25, 2.6, IN);   // counter
  b.slab(-IX + 0.25, BY0 + 0.09, -1.4, 0.5, 0.42, 2.0, { c: 0xd9dbdc, r: 'semi', dust: 0 });   // bench base
  b.slab(-IX + 0.25, BY0 + 0.51, -1.4, 0.5, 0.1, 2.0, { c: 0x23436b, r: 'semi', bv: 0.04, dust: 0 });   // bench cushion
  b.box(-IX + 0.04, 1.75, -1.4, 0.06, 0.55, 2.0, { c: 0x23436b, r: 'semi', bv: 0.03, dust: 0 });
  b.box(-IX + 0.25, 2.2, -1.4, 0.5, 0.6, 2.0, { c: 0xffffff, r: 'cabinet', dust: 0 });
  b.cyl(IX - 0.15, 1.5, 0.45, 0.1, 0.95, { c: 0x2f7d4a, r: 'paint', seg: 10 });   // oxygen cylinder
  // stretcher cot: wheeled frame, mattress, rails, raised backrest
  const CX = 0.12, CZ = -2.1;
  b.box(CX, 0.98, CZ, 0.56, 0.05, 1.9, { c: 0xb9bdc0, r: 'metal', dust: 0 });
  for (const z of [CZ + 0.8, CZ - 0.8]) for (const s of [1, -1]) { b.rod([CX + s * 0.22, 0.98, z], [CX + s * 0.22, BY0 + 0.15, z], 0.02, { c: 0xb9bdc0, r: 'metal', seg: 6 }); b.cyl(CX + s * 0.22, BY0 + 0.13, z, 0.05, 0.04, { axis: 'x', c: 0x1b1b1b, r: 'semi', seg: 8 }); }
  b.slab(CX, 1.0, CZ - 0.25, 0.54, 0.1, 1.35, { c: 0x2a4f80, r: 'semi', bv: 0.04, dust: 0 });
  b.box(CX, 1.28, CZ + 0.6, 0.54, 0.1, 0.62, { c: 0x2a4f80, r: 'semi', bv: 0.04, dust: 0, rot: [-0.7, 0, 0] });
  b.box(CX, 1.08, CZ - 0.25, 0.42, 0.02, 1.1, { c: 0xf2f2f0, r: 'matte', dust: 0 });   // sheet
  for (const s of [1, -1]) b.box(CX + s * 0.3, 1.16, CZ - 0.2, 0.025, 0.025, 1.2, { c: 0xb9bdc0, r: 'metal', dust: 0 });
  b.box(0, BY1 - T - 0.01, -1.4, 0.9, 0.02, 1.5, { c: 0xfafaf2, r: 'matte', dust: 0 });   // ceiling light panel
  for (const s of [1, -1]) b.quad([s * (IX - 0.001), BY0 + 0.1, BZ1 + 0.06], [s * (IX - 0.001), BY0 + 0.1, BZ0 - T], [s * (IX - 0.001), BY1 - T, BZ0 - T], [s * (IX - 0.001), BY1 - T, BZ1 + 0.06], { ...IN, flip: s > 0 });
  b.attach(grp, 'main');
  // ---- rear doors (hinged at the outer edges of the opening) ----
  const DW = OX, parts = {};
  for (const [name, s] of [['doorL', 1], ['doorR', -1]]) {
    b.part(name);
    b.box(-s * DW / 2, (OY0 + OY1) / 2, -0.03, DW - 0.01, OY1 - OY0, 0.05, { c: WHITE, r: 'paint', bv: 0.012 });
    b.box(-s * DW / 2, (OY0 + OY1) / 2, 0.005, DW - 0.12, OY1 - OY0 - 0.14, 0.02, { c: 0xd5d8da, r: 'semi', dust: 0 });
    b.decal('-z', -s * DW / 2, 2.15, -0.057, DW - 0.3, 0.42, { r: 'glass', uv: [0.1, 0.3, 0.9, 0.9] });
    b.decal('-z', -s * DW / 2, 1.24, -0.057, DW - 0.01, 0.26, { c: RED, r: 'paint' });
    if (s < 0) b.box(-s * 0.1, 1.55, -0.07, 0.04, 0.16, 0.03, { c: 0x111111, r: 'semi' });
    for (const y of [1.15, 2.3]) b.box(0, y, -0.03, 0.05, 0.1, 0.07, { c: 0x2a2a2a, r: 'semi' });
    parts[name] = b.attach(grp, name, [s * DW, 0, BZ1 - 0.005]);
  }
  // ---- warning lights (two groups that breathe in opposite phase) ----
  const lb = new Builder(truckAtlas()), LR = 0xe1272b, LW = 0xf2f4f6, LA = 0xffa21c, LO = { r: 'matte', dust: 0 };
  const lens = (ph, x, y, z, w, h, d, c) => lb.box(x, y, z, w, h, d, { ...LO, c, bv: Math.min(w, h, d) * 0.22, part: ph });
  for (const s of [1, -1]) {
    lens(s > 0 ? 'A' : 'B', s * 0.95, BY1 - 0.12, BZ0 + 0.02, 0.24, 0.13, 0.03, LR);      // module front corners
    lens(s > 0 ? 'A' : 'B', s * (BW + 0.01), BY1 - 0.12, BZ0 - 0.25, 0.03, 0.13, 0.24, LR);
    lens(s > 0 ? 'B' : 'A', s * (BW + 0.01), BY1 - 0.12, BZ1 + 0.25, 0.03, 0.13, 0.24, LR);   // rear corners, sides
    lens(s > 0 ? 'B' : 'A', s * 0.95, BY1 - 0.12, BZ1 - 0.02, 0.24, 0.13, 0.03, LR);
    lens(s > 0 ? 'A' : 'B', s * (BW + 0.01), 0.98, -0.5, 0.03, 0.1, 0.18, LR);              // low side
    lens(s > 0 ? 'B' : 'A', s * 0.55, 0.86, ZF + 0.03, 0.12, 0.06, 0.03, LR);                // grille lights
  }
  lens('B', 0, BY1 - 0.12, BZ0 + 0.02, 0.24, 0.13, 0.03, LW);
  lens('A', 0, BY1 - 0.12, BZ1 - 0.02, 0.3, 0.13, 0.03, LA);
  const mk = ph => { const m = lb.mesh(ph); m.material = new THREE.MeshBasicMaterial({ vertexColors: true }); m.material.color.setScalar(0.42); m.name = 'lights' + ph; m.userData.dynamic = true; grp.add(m); return m; };
  parts.lightsA = mk('A'); parts.lightsB = mk('B');
  // ---- lettering: AMBULANCE on the sides, mirrored on the front, emergency star of life ----
  const tex = canvasTexture('amb-sign-v1', (c, w, h) => {
    c.clearRect(0, 0, w, h);
    label(c, 'AMBULANCE', 256, h / 2, 92, '#c8242b', { maxW: 490, weight: 900 });
    c.save(); c.translate(640, 0); c.scale(-1, 1); label(c, 'AMBULANCE', 0, h / 2, 92, '#c8242b', { maxW: 244, weight: 900 }); c.restore();
    // star of life: three blue bars with a white edge, white staff in the middle
    c.save(); c.translate(1024 - 128, h / 2);
    for (const [col, ww] of [['#ffffff', 60], ['#1f56a8', 46]]) { c.fillStyle = col; for (let k = 0; k < 3; k++) { c.save(); c.rotate(k * Math.PI / 3); c.fillRect(-ww / 2, -112, ww, 224); c.restore(); } }
    c.fillStyle = '#ffffff'; c.fillRect(-4, -80, 8, 160); c.beginPath(); c.arc(0, -82, 8, 0, 7); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.beginPath(); for (let y = -60; y <= 60; y += 4) c.lineTo(Math.sin(y * 0.12) * 14, y); c.stroke();
    c.restore();
  }, { w: 1024, h: 256, wrap: false });
  const TXT = [0, 0, 0.5, 1], MIR = [0.5, 0, 0.75, 1], STAR = [0.75, 0, 1, 1];
  const qs = [{ at: [0, 2.35, BZ0 + 0.008], face: '+z', w: 1.6, h: 0.8, uv: MIR }, { at: [0.45, 2.15, BZ1 - 0.006], face: '-z', w: 0.0, h: 0.0, uv: STAR }].filter(q => q.w > 0);
  for (const s of [1, -1]) {
    const f = s > 0 ? '+x' : '-x', X = s * (BW + 0.008);
    qs.push({ at: [X, 2.15, -1.45], face: f, w: 2.4, h: 0.6, uv: TXT });
    qs.push({ at: [X, 1.95, s > 0 ? 0.5 : -0.75], face: f, w: 0.62, h: 0.62, uv: STAR });
  }
  grp.add(textMesh(tex, qs, 'lettering'));
  // the rear-door star rides on the left door
  const ds = textMesh(tex, [{ at: [-DW / 2, 1.78, -0.06], face: '-z', w: 0.42, h: 0.42, uv: STAR }], 'doorStar'); parts.doorL.add(ds);
  // ---- controls ----
  const ud = grp.userData; ud.parts = parts;
  let lightsOn = false, t = 0;
  const applyLights = () => {
    const a = lightsOn ? 0.8 + 0.2 * Math.sin(t * Math.PI * 2 * 0.8) : 0.42, c = lightsOn ? 0.8 - 0.2 * Math.sin(t * Math.PI * 2 * 0.8) : 0.42;
    parts.lightsA.material.color.setScalar(a); parts.lightsB.material.color.setScalar(c);
  };
  ud.setLights = on => { lightsOn = !!on; applyLights(); };
  ud.update = dt => { if (!lightsOn) return; t += dt; applyLights(); };
  ud.setRearDoors = k => { const a = clamp(k, 0, 1) * 1.9; parts.doorL.rotation.y = -a; parts.doorR.rotation.y = a; };
  ud.anchors = { rearDoors: V3(0, 1.6, BZ1 - 0.05), cot: V3(CX, 1.1, CZ), bench: V3(-IX + 0.25, BY0 + 0.6, -1.4), sideDoor: V3(-BW - 0.01, 1.5, 0.2), driverDoor: V3(W + 0.01, 1.2, 1.5), compartment: V3(BW + 0.01, 1.7, 0.1), rearStep: V3(0, 0.57, BZ1 - 0.16) };
  ud.stands = { rearDoors: V3(0, 0, BZ1 - 1.4), sideDoor: V3(-BW - 0.9, 0, 0.2), driverDoor: V3(W + 0.9, 0, 1.6), compartment: V3(BW + 0.9, 0, 0.1) };
  ud.setLights(!!o.lights);
  return finishVehicle(grp, 'ambulance', [2.4, 2.86, 6.66], { shadowW: 2.5, shadowL: 6.8, shadowAt: [0, -0.3], shadowOpacity: 0.45 });
}

// ---------------------------------------------------------------------------------------------------------
// Heavy truck chassis shared by the dump and flatbed trucks (cab-forward cab from the mixer, tandem rear)
// ---------------------------------------------------------------------------------------------------------
function heavyChassis(b, o) {
  const CH = { c: 0x1b1c1d, r: 'semi' }, GALV = { c: 0xa7abad, r: 'metal' }, WR = 0.52, HW = 1.22;
  const sk = skinCab(b, HW, o.cab);
  for (const s of [1, -1]) b.box(s * 0.44, 0.92, -0.2, 0.1, 0.28, 8.9, CH);
  for (const z of [0.3, -2.5, -4.2]) b.box(0, 0.86, z, 0.78, 0.12, 0.1, CH);
  for (const s of [1, -1]) {
    b.wheel(s * 1.04, WR, 3.85, WR, 0.3, s, { rim: 'rimTruck', rr: 0.56, dish: -0.04, hub: 0.1, seg: 16 });
    for (const z of [-1.85, -3.18]) b.wheel(s * 1.07, WR, z, WR, 0.28, s, { rim: 'rimTruck', rr: 0.56, dish: 0.1, hub: 0.05, dual: true, seg: 16, cheap: true });
    if (o.fenders !== false) {
      const fpts = []; for (let k = 0; k <= 10; k++) { const a2 = Math.PI * k / 10; fpts.push([-2.515 + Math.cos(a2) * 1.42, 0.52 + Math.sin(a2) * 0.68]); }
      const inner = fpts.map(([z, y]) => [z, y - 0.012]).reverse();
      b.extrude([...fpts, ...inner], s * 0.72, s * 1.3, { ...GALV, bv: 0.004, crease: 50 });
    }
    b.box(s * 1.05, 0.42, -4.05, 0.5, 0.5, 0.02, { c: 0x121213, r: 'matte' });
    b.box(s * 1.05, 0.48, 3.05, 0.45, 0.42, 0.02, { c: 0x121213, r: 'matte' });
  }
  for (const z of [3.85, -1.85, -3.18]) b.cyl(0, WR, z, 0.07, 1.9, { axis: 'x', ...CH, seg: 8 });
  b.cyl(0.88, 0.78, 1.95, 0.27, 1.1, { axis: 'z', c: 0xc2c5c7, r: 'chrome', seg: 14 });
  for (const z of [1.38, 2.52]) b.cyl(0.88, 0.78, z, 0.285, 0.05, { axis: 'z', c: 0x2a2a2a, r: 'semi', seg: 14 });
  b.slab(-0.86, 0.56, 1.95, 0.46, 0.46, 0.8, { c: 0x202122, r: 'semi', bv: 0.02 }); b.tile('+y', -0.86, 1.025, 1.95, 0.44, 0.78, 0.22, 0.26, { r: 'diamond' });
  b.cyl(-0.86, 0.75, 0.9, 0.2, 0.9, { axis: 'z', c: 0x8e9295, r: 'metal', seg: 12 });   // air tank
  // rear bumper and lights
  b.box(0, 0.6, -4.48, 2.3, 0.16, 0.12, { c: 0x2b2c2d, r: 'semi', bv: 0.02 });
  for (const s of [1, -1]) { b.decal('-z', s * 0.95, 0.6, -4.545, 0.14, 0.1, { r: 'lensRed' }); b.decal('-z', s * 0.75, 0.6, -4.545, 0.14, 0.1, { r: 'lensAmber' }); b.decal('-z', s * 0.45, 0.6, -4.545, 0.3, 0.06, { r: 'reflect' }); }
  // exhaust stack behind the cab
  b.cyl(-1.0, 2.2, 2.9, 0.07, 2.4, { c: 0xc2c5c7, r: 'chrome', seg: 10 });
  return { sk, HW, WR };
}

// ---------------------------------------------------------------------------------------------------------
// Dump truck: tri-axle with a steel body that tips about the rear hinge, telescopic front hoist, swinging tailgate.
// ---------------------------------------------------------------------------------------------------------
const DT = { hinge: [1.22, -3.95], bodyLen: 6.65, floor: 0.06, wall: 1.25, maxTilt: 0.72, base: [0.98, 2.88], bracket: [1.1, 6.84] };
/**
 * dumpTruck(o) -> THREE.Group, about 2.5 x 3.05 x 9.6 m.
 * o: { color (cab), bodyColor, load: 'gravel' | 'dirt' | 'sand' | null, seed }
 * userData: setBedTilt(t 0..1 = 0..41 deg), getBedTilt(), anchors, stands, parts { bed, tailgate, hoist, load }
 */
export function dumpTruck(o = {}) {
  const grp = new THREE.Group(), r2 = rng(o.seed ?? 4);
  const b = new Builder(truckAtlas(), { dust: { c: 0x8f8572, h: 1.3, k: 0.4 + r2() * 0.1 } });
  const CAB = o.color ?? 0xb8322a, BODY = o.bodyColor ?? 0x6f7477;
  heavyChassis(b, { cab: CAB });
  b.box(0, 1.1, -0.6, 1.0, 0.1, 6.6, { c: 0x2a2b2c, r: 'semi' });   // subframe
  for (const s of [1, -1]) b.box(s * 0.35, 1.17, -3.95, 0.12, 0.12, 0.22, { c: 0x3a3b3c, r: 'metal' });   // hinge brackets
  b.attach(grp, 'main');
  // ---- body (part 'bed', pivot at the rear hinge) ----
  const [hy, hz] = DT.hinge, L = DT.bodyLen, F = DT.floor, H = DT.wall, BW = 1.24, P = { c: BODY, r: 'paint' };
  b.part('bed', 1.2);
  b.box(0, F, L / 2 + 0.05, 2 * BW, 0.08, L, { ...P, bv: 0.02 });                       // floor
  for (const s of [1, -1]) {
    b.box(s * (BW - 0.03), F + H / 2, L / 2 + 0.05, 0.06, H, L, { ...P, bv: 0.015 });   // side walls
    b.box(s * (BW + 0.02), F + H - 0.05, L / 2 + 0.05, 0.12, 0.12, L, { ...P, bv: 0.02 });   // top rail
    for (let k = 0; k < 6; k++) { const z = 0.6 + k * (L - 1.0) / 5; b.box(s * (BW + 0.03), F + H / 2, z, 0.07, H - 0.1, 0.08, { ...P, bv: 0.01 }); }   // side posts
    b.box(s * (BW + 0.02), F + 0.12, L / 2 + 0.05, 0.1, 0.18, L, { ...P, bv: 0.02 });   // bottom rail
    b.decal(s > 0 ? '+x' : '-x', s * (BW + 0.075), F + 0.3, 0.45, 0.4, 0.08, { r: 'reflect' });
  }
  for (const s of [1, -1]) for (const z of [0.9, 2.6, 4.3, 5.9]) b.box(s * 0.36, -0.03, z, 0.1, 0.14, 0.1, { c: 0x2a2b2c, r: 'semi' });   // long sills
  b.box(0, F + (H + 0.35) / 2, L + 0.05, 2 * BW, H + 0.35, 0.08, { ...P, bv: 0.02 });   // front wall (taller)
  b.box(0, F + H + 0.33, L + 0.45, 2 * BW - 0.1, 0.05, 0.8, { ...P, bv: 0.015, rot: [0.08, 0, 0] });   // cab shield
  for (const s of [1, -1]) b.box(s * 0.6, F + H + 0.15, L + 0.45, 0.06, 0.35, 0.8, P);
  b.box(0, DT.bracket[0] - 0.05, DT.bracket[1], 0.36, 0.3, 0.16, { c: 0x2a2b2c, r: 'metal' });   // hoist bracket
  // load: a heap of material inside the body
  const LOADC = { gravel: 0x8f8a80, dirt: 0x6a5238, sand: 0xbca679 };
  if (o.load) {
    b.part('load', 1.2);
    const rings = [], n = 10;
    for (let k = 0; k <= n; k++) {
      const z = 0.25 + (L - 0.45) * k / n, mid = Math.sin(Math.PI * k / n), ring = [];
      for (let j = 0; j <= 10; j++) { const x = -BW + 0.08 + (2 * BW - 0.16) * j / 10, xs = 1 - Math.pow(Math.abs(x) / BW, 2); ring.push([x, F + H * 0.55 + 0.45 * mid * xs + (r2() - 0.5) * 0.06, z]); }
      rings.push(ring);
    }
    const R = rawLoft(rings, { out: [0, 1, 0] }); R.k = []; for (let k = 0; k < R.p.length / 3; k++) R.k.push(0.85 + r2() * 0.3);
    b.put(R, { c: LOADC[o.load] ?? LOADC.gravel, r: 'dirt', dust: 0 });
    b.part('bed');
  }
  // tailgate (part, hinged at the top rear)
  b.part('tailgate', 1.2);
  b.box(0, -H / 2, -0.04, 2 * BW, H, 0.08, { ...P, bv: 0.015 });
  for (const y of [-0.3, -0.75]) b.box(0, y, -0.1, 2 * BW - 0.1, 0.1, 0.06, P);
  b.decal('-z', 0, -H + 0.2, -0.081, 2 * BW - 0.2, 0.14, { r: 'reflect' });
  b.box(0, -H + 0.04, -0.1, 0.5, 0.08, 0.06, { c: 0x2a2b2c, r: 'metal' });   // latch bar
  // ---- hoist (telescopic, five stages, re-posed each tilt) ----
  const rig = new HydRig(b, 'hoist'), SL = 1.32, stages = [];
  for (let k = 0; k < 5; k++) { const rr = 0.13 - k * 0.016; stages.push(rig._add(rawLathe([[0.001, 0], [rr, 0], [rr, SL], [rr * 0.7, SL + 0.02], [0.001, SL + 0.02]], { seg: 10 }), k === 0 ? { c: 0x2a2b2c, r: 'semi' } : { c: 0xdfe2e4, r: 'chrome', dust: 0.2 })); }
  const parts = {};
  parts.bed = b.attach(grp, 'bed', [0, hy, hz]);
  parts.tailgate = b.attach(parts.bed, 'tailgate', [0, F + H, 0.0]);
  if (o.load) parts.load = b.attach(parts.bed, 'load', [0, 0, 0]);
  parts.hoist = rig.finish(grp);
  // ---- controls ----
  const ud = grp.userData; ud.parts = parts;
  let tilt = 0;
  const A = new THREE.Vector3(0, DT.base[0], DT.base[1]), B = new THREE.Vector3(), D = new THREE.Vector3(), Q = new THREE.Vector3();
  ud.setBedTilt = t => {
    tilt = clamp(t, 0, 1); const a = tilt * DT.maxTilt;
    parts.bed.rotation.x = -a;
    parts.tailgate.rotation.x = a * 0.95;   // hangs free as the body rises
    const [by, bz] = DT.bracket, ca = Math.cos(a), sa = Math.sin(a);
    B.set(0, hy + by * ca + bz * sa, hz + bz * ca - by * sa);
    D.subVectors(B, A); const d = D.length(); D.normalize(); const step = Math.max(0, (d - SL) / 4);
    for (let k = 0; k < 5; k++) { Q.copy(A).addScaledVector(D, step * k); rig.pose(stages[k], Q.x, Q.y, Q.z, B.x, B.y, B.z); }
    rig.commit();
  };
  ud.getBedTilt = () => tilt;
  ud.anchors = { cabDoor: V3(1.23, 1.3, 3.95), tailgate: V3(0, 1.4, -4.0), bed: V3(0, 1.8, -0.6), hoist: V3(0, 1.6, 2.88), controls: V3(-1.25, 1.2, 2.6) };
  ud.stands = { cabDoor: V3(2.3, 0, 3.9), rear: V3(0, 0, -7.0), side: V3(2.4, 0, -0.6) };
  ud.setBedTilt(0);
  return finishVehicle(grp, 'dumpTruck', [2.6, 3.05, 9.6], { shadowW: 2.6, shadowL: 9.6, shadowOpacity: 0.48 });
}

// ---------------------------------------------------------------------------------------------------------
// Flatbed truck loaded with lumber packs (each pack is its own dynamic part so it can be unloaded)
// ---------------------------------------------------------------------------------------------------------
function lumberPack(b, L, W, H, o = {}) {
  const S = { c: 0xffffff, dust: 0 };
  b.decal('+z', 0, H / 2, L / 2, W, H, { ...S, r: 'lumberEnd' });
  b.decal('-z', 0, H / 2, -L / 2, W, H, { ...S, r: 'lumberEnd' });
  b.tile('+x', W / 2, H / 2, 0, L, H, 2.44, H, { ...S, r: 'lumberSide' });
  b.tile('-x', -W / 2, H / 2, 0, L, H, 2.44, H, { ...S, r: 'lumberSide' });
  b.tile('+y', 0, H, 0, W, L, W, 2.44, { ...S, r: 'lumberTop' });
  b.decal('-y', 0, 0.001, 0, W, L, { c: 0x8a6a40, r: 'matte', dust: 0 });
  for (const z of [-L * 0.36, 0, L * 0.36]) if (o.bands !== false) {   // steel bands
    b.box(0, H + 0.002, z, W + 0.006, 0.004, 0.03, { c: 0x2b2d2f, r: 'metal', dust: 0 });
    for (const s of [1, -1]) b.box(s * (W / 2 + 0.002), H / 2, z, 0.004, H, 0.03, { c: 0x2b2d2f, r: 'metal', dust: 0 });
  }
  for (const z of [-L * 0.4, -L * 0.13, L * 0.13, L * 0.4]) b.box(0, -0.045, z, W - 0.05, 0.09, 0.09, { c: 0xc7a46e, r: 'woodSide', dust: 0 });   // dunnage under the pack
}
/**
 * flatbedLumberTruck(o) -> THREE.Group, about 2.5 x 3.05 x 10.0 m with a 7.3 m deck and lumber packs.
 * o: { color (cab), packs (0..6, default 6), straps (bool, default true), seed }
 * userData: packs (array of dynamic groups, local positions on the deck), deckY, anchors, stands, parts
 */
export function flatbedLumberTruck(o = {}) {
  const grp = new THREE.Group(), r2 = rng(o.seed ?? 6);
  const b = new Builder(truckAtlas(), { dust: { c: 0x8a8070, h: 1.1, k: 0.3 } });
  heavyChassis(b, { cab: o.color ?? 0x2f5d8a, fenders: false });
  const DY = 1.3, DZ0 = 2.85, DZ1 = -4.5, DW = 1.25, DL = DZ0 - DZ1, DZC = (DZ0 + DZ1) / 2;
  b.box(0, DY - 0.08, DZC, 2 * DW, 0.16, DL, { c: 0x2a2b2c, r: 'semi', bv: 0.01 });   // deck frame
  b.tile('+y', 0, DY + 0.001, DZC, 2 * DW - 0.1, DL - 0.06, 2 * DW - 0.1, 1.84, { r: 'deckWood', spin: HALF_PI });
  for (const s of [1, -1]) {
    b.box(s * DW, DY - 0.06, DZC, 0.06, 0.2, DL, { c: 0x3a3c3e, r: 'metal', bv: 0.01 });   // rub rail
    for (let k = 0; k < 9; k++) { const z = DZ0 - 0.4 - k * (DL - 0.8) / 8; b.box(s * (DW + 0.04), DY - 0.06, z, 0.06, 0.16, 0.1, { c: 0x1f2021, r: 'semi' }); }   // stake pockets
    for (let k = 0; k < 4; k++) b.cyl(s * (DW - 0.12), DY - 0.3, DZ0 - 1.4 - k * 1.6, 0.08, 0.26, { axis: 'x', c: 0x3a3c3e, r: 'metal', seg: 10 });   // strap winches
    b.box(s * 1.05, 0.9, -2.5, 0.5, 0.03, 2.4, { c: 0x2a2b2c, r: 'semi' });   // flat fenders
  }
  // headache rack
  const RY0 = DY, RY1 = DY + 1.45;
  for (const s of [1, -1]) b.box(s * (DW - 0.06), (RY0 + RY1) / 2, DZ0 - 0.05, 0.1, RY1 - RY0, 0.1, { c: 0x2a2b2c, r: 'semi' });
  b.box(0, RY1 - 0.05, DZ0 - 0.05, 2 * DW, 0.1, 0.12, { c: 0x2a2b2c, r: 'semi' });
  b.decal('-z', 0, (RY0 + RY1) / 2, DZ0 - 0.07, 2 * DW - 0.2, RY1 - RY0 - 0.12, { r: 'mesh', c: 0x9a9a9a });
  b.decal('+z', 0, (RY0 + RY1) / 2, DZ0 - 0.03, 2 * DW - 0.2, RY1 - RY0 - 0.12, { r: 'mesh', c: 0x9a9a9a });
  for (const s of [1, -1]) b.decal('-z', s * 1.0, DY - 0.08, DZ1 - 0.005, 0.4, 0.1, { r: 'reflect' });
  b.attach(grp, 'main');
  // ---- lumber packs: two side by side, two layers, 16 ft long; short 8 ft packs at the rear ----
  const PW = 1.17, PH = 0.66, slots = [[-0.6, 0, DZ0 - 0.2 - 2.44, 4.88], [0.6, 0, DZ0 - 0.2 - 2.44, 4.88], [-0.6, 1, DZ0 - 0.2 - 2.44, 4.88], [0.6, 1, DZ0 - 0.2 - 2.44, 4.88], [-0.6, 0, DZ1 + 0.1 + 1.22, 2.44], [0.6, 0, DZ1 + 0.1 + 1.22, 2.44]];
  const nPacks = clamp(o.packs ?? 6, 0, 6), packs = [];
  for (let i = 0; i < nPacks; i++) {
    const [x, layer, z, L] = slots[i], name = 'pack' + i;
    b.part(name); lumberPack(b, L, PW, PH);
    const g = b.attach(grp, name, [x, DY + 0.09 + layer * (PH + 0.09), z]); g.userData.length = L; g.userData.width = PW; g.userData.height = PH; packs.push(g);
  }
  // tie-down straps over the packs (static; hidden if their layer is gone)
  if (o.straps !== false && nPacks > 0) {
    b.part('straps');
    const top = nPacks > 2 ? DY + 0.09 + 2 * (PH + 0.09) - 0.09 : DY + 0.09 + PH;
    for (const z of [DZ0 - 0.9, DZ0 - 2.6, DZ0 - 4.2]) {
      const pts = [[DW - 0.12, DY - 0.3, z], [DW + 0.02, DY + 0.05, z], [1.2, top + 0.004, z], [-1.2, top + 0.004, z], [-DW - 0.02, DY + 0.05, z], [-DW + 0.12, DY - 0.3, z]];
      for (let k = 0; k < pts.length - 1; k++) {
        const a = pts[k], c = pts[k + 1], mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2, dx = c[0] - a[0], dy = c[1] - a[1], len = Math.hypot(dx, dy);
        b.box(mx, my, z, len, 0.006, 0.05, { c: 0xd8a31f, r: 'semi', dust: 0, rot: [0, 0, Math.atan2(dy, dx)] });
      }
    }
  }
  const parts = {};
  if (o.straps !== false && nPacks > 0) parts.straps = b.attach(grp, 'straps', [0, 0, 0]);
  const ud = grp.userData; ud.parts = parts; ud.packs = packs; ud.deckY = DY;
  ud.setStraps = on => { if (parts.straps) parts.straps.visible = !!on; };
  ud.anchors = { cabDoor: V3(1.23, 1.3, 3.95), deck: V3(0, DY, DZC), deckRear: V3(0, DY, DZ1), winchLeft: V3(DW, DY - 0.3, DZ0 - 1.4), winchRight: V3(-DW, DY - 0.3, DZ0 - 1.4) };
  ud.stands = { cabDoor: V3(2.3, 0, 3.9), rear: V3(0, 0, DZ1 - 1.6), sideLeft: V3(DW + 1.0, 0, DZC), sideRight: V3(-DW - 1.0, 0, DZC) };
  return finishVehicle(grp, 'flatbedLumberTruck', [2.52, 3.05, 9.9], { shadowW: 2.6, shadowL: 9.8, shadowOpacity: 0.48 });
}

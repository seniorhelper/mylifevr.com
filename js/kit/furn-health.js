// Health furniture: hospital, clinic, surgery and vet.
import { THREE, Kit, legs4, mix, shade, TAU, PI } from './furn-core.js';
import { M, wood, fabric, leather, metal, chrome, paint, gloss, rough, glow, glass, any } from './fmats.js';
import { casework } from './furn-home.js';
import { caster, prepTable } from './furn-work.js';

const up = (o, d) => { const r = Object.assign({}, d); if (o) for (const k in o) if (o[k] !== undefined) r[k] = o[k]; return r; }; // undefined options keep their defaults

/** hospital bed. head: backrest angle (rad). parts: 'head' (backrest pivot), 'railL','railR'. long axis along Z, head at -Z */
export function hospitalBed(o) {
  o = up(o, { head: 0.5, bedding: 0xdfe6ea, blanket: 0x8fb3c4, rails: true, interactive: true });
  const w = 0.98, L = 2.18, mh = 0.62, k = new Kit('hospitalBed', [w, 1.05, L], { seed: o.seed }), F = gloss(0xe8e8e4), S = metal('steel'), B = fabric(o.bedding), Bl = fabric(o.blanket);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) caster(k, sx * (w / 2 - 0.08), 0, sz * (L / 2 - 0.12), 0.06);
  k.box(metal('gray'), w - 0.2, 0.1, L - 0.3, 0, 0.14, 0); k.box(metal('gray'), 0.08, 0.32, 0.08, 0, 0.14, -0.4); k.box(metal('gray'), 0.08, 0.32, 0.08, 0, 0.14, 0.5);
  k.box(S, w - 0.06, 0.05, L - 0.2, 0, 0.44, 0);
  // foot and head boards
  for (const sz of [-1, 1]) { k.rbox(F, w, sz < 0 ? 0.55 : 0.38, 0.05, 0.03, 0, 0.4, sz * (L / 2 - 0.025), { seg: 2 }); k.box(paint(0xb8c4cc), w - 0.12, 0.05, 0.003, 0, (sz < 0 ? 0.78 : 0.66), sz * (L / 2 + 0.002)); }
  // mattress foot section + blanket
  const split = -L / 2 + 0.75;
  k.rbox(B, w - 0.1, 0.14, L / 2 + 0.75 - 0.12 - L / 2 + L / 2 - 0.0, 0.05, 0, 0.49, (split + L / 2 - 0.07) / 2, { seg: 2, mx: 2, mz: 3, bulge: { py: 0.01 } });
  k.rbox(Bl, w - 0.06, 0.05, L / 2 - split - 0.05, 0.03, 0, 0.6, (split + 0.1 + L / 2 - 0.07) / 2 + 0.05, { seg: 2, mx: 3, mz: 3, bulge: { py: 0.008, px: 0.01, nx: 0.01 } });
  // head section (pivot at split)
  const hd = k.part('head', 0, 0.49, split, true); hd.g.rotation.x = o.head;
  hd.rbox(B, w - 0.1, 0.14, 0.7, 0.05, 0, 0, -0.35, { seg: 2, mx: 2, mz: 2, bulge: { py: 0.01 } });
  hd.rbox(fabric('white'), 0.6, 0.12, 0.38, 0.05, 0, 0.12, -0.45, { seg: 2, mx: 3, mz: 2, bulge: { py: 0.03 } });
  hd.box(S, w - 0.08, 0.03, 0.7, 0, -0.03, -0.35);
  // side rails
  if (o.rails) for (const sx of [-1, 1]) {
    const r = k.part(sx < 0 ? 'railL' : 'railR', sx * (w / 2 - 0.01), 0.56, split - 0.2, !!o.interactive);
    r.rbox(F, 0.03, 0.28, 0.72, 0.03, 0, 0, 0, { seg: 2 }); r.box(paint(0x9aa8b0), 0.004, 0.16, 0.5, sx * 0.016, 0.06, 0);
    r.decal('lcd', 0.08, 0.04, sx * 0.0165, 0.2, 0.2, { glow: true, ry: sx * PI / 2 });
  }
  const g = k.done(); g.userData.anchors = { patient: [0, 0.6, -0.2], sideL: [-w / 2 - 0.4, 0, 0], sideR: [w / 2 + 0.4, 0, 0], foot: [0, 0, L / 2 + 0.4] };
  return g;
}
/** clinic exam table with paper roll and step. long axis along X, head at -X */
export function examTable(o) {
  o = up(o, { color: 'teal', cabinet: 'white' });
  const L = 1.9, w = 0.7, h = 0.82, k = new Kit('examTable', [L, 1.1, w], { seed: o.seed }), C = gloss(0xeeeeea), U = leather(o.color === 'teal' ? 'blue' : o.color);
  casework(k, C, L - 0.3, h - 0.1, w - 0.1, 0.1, 0, 0, [{ h: 1, n: 3, type: 'drawer', handle: 'cup' }, { h: 1.3, n: 3, type: 'door', handle: 'cup' }], { toe: 0.07 });
  k.rbox(U, L - 0.5, 0.08, w, 0.03, 0.2, h - 0.08, 0, { seg: 2, mx: 3, mz: 2, bulge: { py: 0.006 } });
  const hd = k.part('head', -L / 2 + 0.75, h - 0.08, 0, true); hd.g.rotation.z = -0.38;
  hd.rbox(U, 0.6, 0.08, w, 0.03, -0.3, 0, 0, { seg: 2, mx: 2, mz: 2, bulge: { py: 0.006 } });
  hd.box(paint(0xf6f4ec), 0.62, 0.002, 0.5, -0.3, 0.081, 0);
  k.box(paint(0xf6f4ec), L - 0.5, 0.002, 0.5, 0.2, h + 0.001, 0);
  k.cyl(paint(0xf6f4ec), 0.05, 0.52, L / 2 - 0.08, h + 0.0, -0.26, { rx: PI / 2, seg: 12 });
  k.box(C, 0.04, 0.06, 0.6, L / 2 - 0.06, h - 0.04, 0);
  k.rbox(C, 0.36, 0.2, 0.36, 0.02, L / 2 - 0.25, 0, w / 2 + 0.2); k.box(rough(0x2a2b2d), 0.34, 0.006, 0.3, L / 2 - 0.25, 0.2, w / 2 + 0.2);
  const g = k.done({ shadow: [L * 0.55, w * 0.8] }); g.userData.anchors = { patient: [0.1, h + 0.05, 0], step: [L / 2 - 0.25, 0.2, w / 2 + 0.2] };
  return g;
}
/** stainless vet exam table on a pedestal (with a scale plate) */
export function vetTable(o) {
  o = up(o, { w: 1.2, d: 0.6, h: 0.9 });
  const { w, d, h } = o, k = new Kit('vetTable', [w, h, d], { seed: o.seed }), S = metal('steel');
  k.rbox(S, w, 0.05, d, 0.02, 0, h - 0.05, 0, { seg: 2 }); k.box(S, w - 0.02, 0.02, d - 0.02, 0, h - 0.002, 0, { c: shade(S.c, 0.96) });
  k.box(rough(0x2a2b2d), w - 0.12, 0.004, d - 0.12, 0, h + 0.012, 0);
  k.box(S, 0.24, h - 0.12, 0.24, 0, 0.07, 0); k.rbox(S, 0.7, 0.07, 0.5, 0.02, 0, 0, 0, { seg: 1 });
  k.decal('lcd', 0.08, 0.04, w / 2 - 0.12, h - 0.03, d / 2 + 0.0005, { glow: true });
  const g = k.done(); g.userData.anchors = { top: [0, h + 0.016, 0] };
  return g;
}
/** IV pole on a five-caster base with one fluid bag and a pump */
export function ivPole(o) {
  o = up(o, { bags: 1, pump: true });
  const k = new Kit('ivPole', [0.56, 2.1, 0.56], { seed: o.seed, ao: 0.1 }), C = chrome();
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, s = Math.sin(a), c = Math.cos(a); k.beam(gloss(0xe5e5e1), 0.04, 0.025, [0, 0.07, 0], [s * 0.27, 0.06, c * 0.27], { twist: -a }); caster(k, s * 0.27, 0, c * 0.27, 0.03); }
  k.cyl(C, 0.013, 2.02, 0, 0.07, 0, { seg: 8 });
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + PI / 4; k.tube(C, [[0, 2.06, 0], [Math.cos(a) * 0.1, 2.08, Math.sin(a) * 0.1], [Math.cos(a) * 0.14, 2.03, Math.sin(a) * 0.14]], 0.004, { seg: 4, steps: 6 }); }
  for (let b = 0; b < o.bags; b++) {
    const a = PI / 4 + b * PI, x = Math.cos(a) * 0.13, z = Math.sin(a) * 0.13;
    k.rbox(glass(0xdfeef4), 0.12, 0.2, 0.035, 0.02, x, 1.8, z, { seg: 1, bulge: { pz: 0.01, nz: 0.01 } });
    k.rbox(paint(0xe7f0f2), 0.122, 0.12, 0.037, 0.02, x, 1.8, z, { seg: 1 });
    k.cyl(paint(0xdfe8ea), 0.006, 0.05, x, 1.75, z, { seg: 5 });
    k.tube(glass(0xeef6f8), [[x, 1.75, z], [x * 0.5, 1.45, z * 0.5 + 0.03], [0.02, 1.3, 0.06]], 0.0025, { seg: 3, steps: 12 });
  }
  if (o.pump) { k.rbox(gloss(0xeeeeea), 0.16, 0.2, 0.12, 0.015, 0, 1.18, 0.07); k.decal('lcd', 0.1, 0.05, 0, 1.33, 0.1305, { glow: true }); k.tube(glass(0xeef6f8), [[0.02, 1.18, 0.12], [0.1, 0.9, 0.3], [0.2, 0.75, 0.5]], 0.0025, { seg: 3, steps: 10 }); }
  return k.done({ round: true, shadow: [0.3, 0.3] });
}
/** patient monitor on a rolling stand. part 'sweep' (erase bar that crosses the traces slowly); call userData.update(t) */
export function patientMonitor(o) {
  o = up(o, { mount: 'cart' });
  const cart = o.mount === 'cart', y0 = cart ? 1.2 : 0, k = new Kit('patientMonitor', cart ? [0.56, 1.55, 0.56] : [0.36, 0.3, 0.12], { seed: o.seed, ao: cart ? 0.1 : 0 });
  const B = gloss(0xdcdedb), D = gloss(0x2a2c2e);
  if (cart) {
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, s = Math.sin(a), c = Math.cos(a); k.beam(D, 0.045, 0.028, [0, 0.07, 0], [s * 0.26, 0.06, c * 0.26], { twist: -a }); caster(k, s * 0.26, 0, c * 0.26, 0.03); }
    k.cyl(chrome(), 0.018, y0 - 0.06, 0, 0.07, 0, { seg: 8 }); k.rbox(D, 0.22, 0.04, 0.2, 0.01, 0, y0 - 0.04, 0);
    k.rbox(B, 0.24, 0.1, 0.16, 0.01, 0, 0.92, 0.0); k.tube(rough(0x3a6fa0), [[0.08, 0.97, 0.08], [0.2, 0.8, 0.2], [0.15, 0.6, 0.3]], 0.004, { seg: 4, steps: 8 });
  }
  const sw = 0.33, sh = 0.25;
  k.rbox(B, sw + 0.04, sh + 0.06, 0.1, 0.015, 0, y0, -0.02);
  k.decal('patmon', sw - 0.02, sh - 0.02, 0, y0 + 0.03 + (sh - 0.02) / 2 + 0.01, 0.0305, { glow: true });
  k.rbox(D, sw - 0.06, 0.02, 0.01, 0.004, -0.02, y0 + 0.005, 0.03);
  const trace = (sw - 0.02) * 176 / 256, x0 = -(sw - 0.02) / 2;
  const sp = k.part('sweep', x0, y0 + 0.04 + (sh - 0.02) / 2, 0.0312, true);
  sp.plane(any(M.glow, 0x05090c), 0.012, sh - 0.03, 0, 0, 0);
  const g = k.done({ round: cart, shadow: cart ? [0.3, 0.3] : false });
  const s = g.userData.parts.sweep;
  // calm: the erase bar crosses the trace area every 4 s; no brightness pulses
  g.userData.update = t => { s.position.x = x0 + 0.006 + ((t * 0.25) % 1) * (trace - 0.012); };
  g.userData.anchors = { screen: [0, y0 + 0.16, 0.04] };
  return g;
}
/** Mayo-style instrument tray on a stand. part 'tray'; userData.anchors.slots are instrument spots on the tray */
export function instrumentTray(o) {
  o = up(o, { h: 0.95, instruments: true, cloth: 0x4f8a9a });
  const h = o.h, k = new Kit('instrumentTray', [0.62, h + 0.03, 0.5], { seed: o.seed, ao: 0.1 }), S = metal('steel'), C = chrome();
  k.box(S, 0.06, 0.03, 0.48, 0.2, 0, 0); for (const sz of [-1, 1]) caster(k, 0.2, 0, sz * 0.21, 0.03);
  k.box(S, 0.5, 0.03, 0.06, -0.03, 0.02, 0);
  k.cyl(C, 0.016, h - 0.05, 0.2, 0.03, 0, { seg: 8 }); k.box(S, 0.03, 0.03, 0.03, 0.2, h - 0.04, 0);
  const t = k.part('tray', -0.05, h - 0.02, 0, true);
  t.box(S, 0.56, 0.006, 0.4, 0, 0, 0); for (const sz of [-1, 1]) t.box(S, 0.56, 0.018, 0.006, 0, 0, sz * 0.197); for (const sx of [-1, 1]) t.box(S, 0.006, 0.018, 0.4, sx * 0.277, 0, 0);
  t.box(fabric(o.cloth), 0.54, 0.003, 0.38, 0, 0.006, 0);
  const slots = [];
  for (let i = 0; i < 6; i++) slots.push([-0.2 + i * 0.08, h - 0.01, 0]);
  if (o.instruments) {
    // scalpel, forceps, scissors, hemostat, needle driver, retractor (simple steel shapes)
    t.box(C, 0.005, 0.004, 0.14, -0.2, 0.01, 0); t.box(C, 0.008, 0.002, 0.03, -0.2, 0.012, -0.08);
    for (const s2 of [-1, 1]) t.box(C, 0.004, 0.004, 0.14, -0.12 + s2 * 0.004, 0.01, 0, { ry: s2 * 0.04 });
    for (const [x, sp] of [[-0.04, 0.12], [0.04, 0.08], [0.12, 0.06]]) { for (const s2 of [-1, 1]) t.box(C, 0.004, 0.004, 0.12, x + s2 * 0.006, 0.01, -0.02, { ry: s2 * sp }); for (const s2 of [-1, 1]) t.torus(C, 0.011, 0.002, x + s2 * 0.016, 0.012, 0.06, { rx: PI / 2, seg: 4, rseg: 10 }); }
    t.box(C, 0.012, 0.003, 0.16, 0.2, 0.01, 0); t.box(C, 0.03, 0.003, 0.012, 0.2, 0.01, -0.08);
  }
  const g = k.done({ shadow: [0.3, 0.24] }); g.userData.anchors = { slots };
  return g;
}
/** surgical light head on an articulated arm. origin: ceiling mount point (the light hangs below y=0). lit: emissive face */
export function surgicalLight(o) {
  o = up(o, { drop: 0.9, reach: 0.7, lit: true });
  const k = new Kit('surgicalLight', [1.4, o.drop + 0.3, 1.4], { ao: 0 }), W = gloss(0xeeeeea), D = gloss(0xc9ccce);
  k.cyl(W, 0.12, 0.06, 0, -0.06, 0, { seg: 16 }); k.cyl(D, 0.04, 0.3, 0, -0.36, 0, { seg: 10 });
  const arm = k.part('arm', 0, -0.33, 0, true);
  arm.cyl(W, 0.035, o.reach, 0, 0, 0, { rz: -PI / 2, seg: 10 }); arm.sphere(W, 0.05, o.reach, 0, 0, { seg: 10 });
  arm.cyl(D, 0.025, o.drop - 0.45, o.reach, -(o.drop - 0.45), 0, { seg: 8 });
  const head = arm.part('head', o.reach, -(o.drop - 0.45), 0, true); head.g.rotation.x = 0.35;
  head.lathe(W, [[0.03, 0.05], [0.12, 0.04], [0.3, -0.02], [0.33, -0.08], [0.32, -0.1]], 0, -0.05, 0, { seg: 24 });
  head.lathe(D, [[0.32, -0.1], [0.3, -0.105], [0.001, -0.105]], 0, -0.05, 0, { seg: 24 });
  for (let i = 0; i < 7; i++) { const a = i / 6 * TAU, rr = i === 6 ? 0 : 0.18; head.cyl(o.lit ? glow(0xfdfcf6) : gloss(0xdde2e6), 0.06, 0.01, Math.cos(a) * rr, -0.175, Math.sin(a) * rr, { seg: 12 }); }
  head.cyl(D, 0.025, 0.12, 0, -0.27, 0, { seg: 8 });
  const g = k.done({ shadow: false }); g.userData.anchors = { beam: [o.reach, -o.drop - 0.1, 0.3] };
  return g;
}
export function rollingStool(o) {
  o = up(o, { color: 'black', h: 0.55, back: false });
  const h = o.h, k = new Kit('rollingStool', [0.56, h + (o.back ? 0.35 : 0.08), 0.56], { seed: o.seed, ao: 0.12 }), B = gloss(0x232427);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, s = Math.sin(a), c = Math.cos(a); k.beam(B, 0.04, 0.025, [0, 0.07, 0], [s * 0.25, 0.06, c * 0.25], { twist: -a }); caster(k, s * 0.25, 0, c * 0.25, 0.03); }
  k.cyl(B, 0.03, 0.15, 0, 0.07, 0, { seg: 10 }); k.cyl(chrome(), 0.02, h - 0.22, 0, 0.2, 0, { seg: 8 });
  k.lathe(leather(o.color), [[0.001, h - 0.03], [0.17, h - 0.03], [0.185, h - 0.01], [0.185, h + 0.04], [0.165, h + 0.06], [0.001, h + 0.065]], 0, 0, 0, { seg: 18 });
  if (o.back) { k.beam(B, 0.04, 0.015, [0, h, -0.15], [0, h + 0.2, -0.19]); k.rbox(leather(o.color), 0.3, 0.12, 0.05, 0.02, 0, h + 0.18, -0.2); }
  return k.done({ round: true });
}
/** wall-mounted sharps container. origin: wall plane, centered */
export function sharpsUnit(o) {
  const k = new Kit('sharpsUnit', [0.28, 0.34, 0.14], { ao: 0 }), Rd = gloss(0xa8302a);
  k.box(metal('gray'), 0.2, 0.3, 0.01, 0, -0.15, 0.005);
  k.rbox(Rd, 0.26, 0.28, 0.12, 0.02, 0, -0.16, 0.07, { seg: 1 });
  k.rbox(gloss(0xf2f0ea), 0.26, 0.05, 0.13, 0.02, 0, 0.1, 0.07, { seg: 1 });
  k.box(paint(0x1b1b1b), 0.12, 0.012, 0.04, 0, 0.14, 0.1); k.decal('sharps', 0.14, 0.14, 0, -0.04, 0.1305);
  return k.done({ shadow: false });
}
/** wall glove-box holder with n boxes (S/M/L). origin: wall plane, centered */
export function gloveHolder(o) {
  o = up(o, { n: 3 });
  const n = o.n, w = n * 0.135 + 0.02, k = new Kit('gloveHolder', [w, 0.27, 0.1], { ao: 0 }), A = metal('steel');
  k.box(A, w, 0.26, 0.006, 0, -0.13, 0.003); k.box(A, w, 0.01, 0.1, 0, -0.13, 0.05); for (let i = 0; i <= n; i++) k.box(A, 0.006, 0.26, 0.1, -w / 2 + 0.01 + i * 0.135 - 0.003 * (i === n ? 1 : 0), -0.13, 0.05);
  for (let i = 0; i < n; i++) { const x = -w / 2 + 0.01 + (i + 0.5) * 0.135; k.box(paint(0x5a8fc0), 0.125, 0.24, 0.085, x, -0.12, 0.046); k.decal('gloves', 0.12, 0.12, x, 0.0, 0.0895); k.rbox(paint([0x7fa6d4, 0x6c9ad0, 0x4d82c0][i % 3]), 0.05, 0.03, 0.02, 0.01, x, 0.11, 0.06); }
  return k.done({ shadow: false });
}
/** wall X-ray light box. film: true shows an X-ray film; lit: glow (steady, never flickers). origin: wall plane, centered */
export function xrayViewer(o) {
  o = up(o, { panels: 2, film: true, lit: true });
  const n = o.panels, w = n * 0.38 + 0.06, h = 0.52, k = new Kit('xrayViewer', [w, h, 0.1], { ao: 0 }), W = gloss(0xe4e4e0);
  k.rbox(W, w, h, 0.09, 0.012, 0, -h / 2, 0.045, { seg: 1 });
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.03 + (i + 0.5) * 0.38;
    k.plane(o.lit ? glow(0xeef4f6) : gloss(0xcfd6d8), 0.36, 0.44, x, 0.01, 0.0905);
    if (o.film && i === 0) k.decal('xray', 0.3, 0.38, x, 0.01, 0.0915, { glow: !!o.lit });
    k.box(chrome(), 0.3, 0.012, 0.01, x, 0.225, 0.092);
  }
  k.box(rough(0x2a2b2d), 0.04, 0.02, 0.01, w / 2 - 0.05, -0.24, 0.09);
  const g = k.done({ shadow: false }); g.userData.anchors = { film: [-w / 2 + 0.03 + 0.19, 0.01, 0.092] };
  return g;
}

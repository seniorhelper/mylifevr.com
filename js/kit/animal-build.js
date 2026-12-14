// Assembles an Animal (see animal-core.js) from a species spec: bones, lofted body, legs, tail, ears, eyes, jaw, extras, materials.
import * as THREE from '../three.js';
import { Builder, Animal, densify, st, addTube, addCap, chainWeights, surfAt, ringPt, sculptAt, uvA, uvG, legDef, sstep, poseVec } from './animal-core.js';
import { coatTexture, glossTexture } from './animal-coat.js';
import { clamp, lerp } from './util.js';

const PI = Math.PI, TAU = PI * 2;
const nrm3 = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const matCache = new Map();
const setRing = (V, r) => { V.b0 = r.wt[0]; V.w0 = r.wt[1]; V.b1 = r.wt[2]; V.w1 = r.wt[3]; V.b2 = r.wt[4]; V.w2 = r.wt[5]; };

/** Interpolated ring (with frame) at fractional index. */
export function ringAt(rings, jf) {
  const j = clamp(Math.floor(jf), 0, rings.length - 2), t = clamp(jf - j, 0, 1), a = rings[j], b = rings[j + 1], o = {};
  for (const k of ['x', 'y', 'z', 'up', 'dn', 'w', 'n', 'pear', 'tz', 'ty', 'pz', 'py', 'a']) o[k] = lerp(a[k], b[k], t);
  o.wt = t < 0.5 ? a.wt : b.wt;
  return o;
}

function addEar(B, ear, side, bone, head, rect) {
  const ctrl = ear.path.map(p => ({ x: p[0], y: p[1], z: p[2], w: p[3], up: p[4] ?? ear.th, dn: p[5] ?? 0 }));
  const R = densify(ctrl, 0, 0, ear.sub || 3), nj = R.length, ni = ear.ni || 8, face = nrm3(ear.face.slice());
  const fr = [];
  for (let j = 0; j < nj; j++) {
    const a = R[Math.max(j - 1, 0)], b = R[Math.min(j + 1, nj - 1)], t = nrm3([b.x - a.x, b.y - a.y, b.z - a.z]);
    const sd = nrm3(cross(t, face)), fn = nrm3(cross(sd, t)); fr.push({ sd, fn });
  }
  const mid = R[nj >> 1];
  B.grid(nj, ni, true, (j, i, V) => {
    const r = R[j], f = fr[j], ph = TAU * i / ni, c = Math.cos(ph), s = Math.sin(ph), th = Math.max(r.up, 0.0015), cup = (ear.cup || 0) * r.w * c * c + r.dn * (1 - c * c) * 0;
    const lat = r.w * c, out = th * s + cup;
    V.x = (r.x + f.sd[0] * lat + f.fn[0] * out) * side; V.y = r.y + f.sd[1] * lat + f.fn[1] * out; V.z = r.z + f.sd[2] * lat + f.fn[2] * out;
    uvA(rect, r.a, i / ni, V);
    const w = j === 0 ? 0 : j === 1 ? 0.5 : 1; V.b0 = bone; V.w0 = w; V.b1 = head; V.w1 = 1 - w; V.ao = 0.92 + 0.08 * r.a;
  }, { inside: [mid.x * side, mid.y, mid.z], capB: true });
}

/**
 * spec: see animal-specs.js. opt: { seed, coat, shadow, collar, tack, lod, ... }.
 */
export function assemble(sp, opt = {}) {
  const B = new Builder(), G = new Builder(), J = sp.J, lod = opt.lod || 0;
  const bones = [], bi = {}, TR = {}, mark = n => { TR[n] = (B.I.length + G.I.length) / 3 - Object.values(TR).reduce((x, y) => x + y, 0); };
  const add = (name, parent, p, leg) => { bi[name] = bones.length; bones.push({ name, parent: parent ? bi[parent] : -1, p: [p[2] || 0, p[1], p[0]], leg: !!leg }); return bi[name]; };
  add('hips', null, J.hips); add('spine1', 'hips', J.spine1); add('chest', 'spine1', J.chest); add('neck1', 'chest', J.neck1); add('neck2', 'neck1', J.neck2); add('head', 'neck2', J.head);
  add('jaw', 'head', J.jaw); if (sp.tongue) add('tongue', 'jaw', J.jaw);
  const er = sp.ear.root; add('earl', 'head', [er[2], er[1], er[0]]); add('earr', 'head', [er[2], er[1], -er[0]]);
  for (const n of ['lidul', 'lidll', 'lidur', 'lidlr']) add(n, 'head', J.head);
  const tailBones = []; for (let i = 0; i < J.tail.length - 1; i++) tailBones.push(add('tail' + i, i ? 'tail' + (i - 1) : 'hips', J.tail[i]));
  const legNames = { fl: ['scap', 'hum', 'rad', 'canf', 'pawf'], hl: ['fem', 'tib', 'canh', 'pawh'] };
  const legBones = {};
  for (const s of ['l', 'r']) {
    legBones['f' + s] = legNames.fl.map(n => add(n + s, 'chest', [0, 0, 0], true));
    legBones['h' + s] = legNames.hl.map(n => add(n + s, 'hips', [0, 0, 0], true));
  }

  // ---- trunk
  const k = (sp.k || 0.4) * (lod ? 2.3 : 1), M = lod ? 10 : sp.M || 20, LM = lod ? 5 : sp.legM || 10;
  const rings = densify(sp.trunk.map(st), k, sp.minSp || 0.012);
  const br = sp.blend || 0.06, endT = sp.trunk[sp.trunk.length - 1];
  chainWeights(rings, [{ b: bi.hips }, { b: bi.spine1, p: J.spine1, r: br }, { b: bi.chest, p: J.chest, r: br }, { b: bi.neck1, p: J.neck1, r: br * 0.9 }, { b: bi.neck2, p: J.neck2, r: br * 0.7 }, { b: bi.head, p: J.head, r: br * 0.5 }], [endT[0], endT[1]]);
  addTube(B, rings, { M, rect: 'trunk', sculpt: sp.sculpt, capA: true, capB: true });
  const tagA = {}; for (const t in rings.tags) tagA[t] = rings[rings.tags[t]].a;
  const o6 = [0, 0, 0, 0, 0, 0];
  const surf = (jf, th, off = 0, out = [0, 0, 0, 0, 0, 0]) => surfAt(rings, jf, th, off, sp.sculpt, out);

  mark('trunk');
  // ---- legs
  const stLeg = (a, x) => ({ z: a[0], y: a[1], up: a[2], dn: a[3], w: a[4], n: a[5] || 2, pear: 0, x: x + (a[6] || 0) });
  const legs = [];
  const mkLeg = (front, key) => {
    const x = front ? J.shX : J.hipX, R = densify((front ? sp.legF : sp.legH).map(a => stLeg(a, x)), (sp.legK || 0.62) * (lod ? 2.2 : 1), (sp.minSp || 0.012) * (lod ? 1.5 : 1));
    const jn = front ? [J.scap, J.shoulder, J.elbow, J.carpus, J.ffet, J.ffoot] : [J.hip, J.stifle, J.hock, J.hfet, J.hfoot];
    const lr = sp.legBlend || br * 0.5;
    for (const s of ['l', 'r']) {
      const bn = legBones[key + s], side = s === 'l' ? 1 : -1;
      const chain = [{ b: front ? bi.chest : bi.hips }];
      bn.forEach((b, i) => chain.push({ b, p: jn[i], r: i === 0 ? (front ? br * 1.2 : br * 0.9) : i === bn.length - 1 ? lr * 0.5 : lr }));
      chainWeights(R, chain, jn[jn.length - 1]);
      addTube(B, R, { M: LM, rect: key + s, mirror: side < 0, sculpt: sp.legSculpt, flag: 1, capA: true, capB: true });
      legs.push(legDef(front, side, jn.map(p => [x * side, p[1], p[0]]), bn, front ? bones[bi.chest].p : bones[bi.hips].p, front ? (sp.autoF ?? 1) : (sp.autoH ?? 0.55)));
    }
  };
  mkLeg(true, 'f'); mkLeg(false, 'h');

  mark('legs');
  // ---- tail
  if (sp.tail) {
    const R = densify(sp.tail.map(st), (sp.tailK || 0.7) * (lod ? 2.5 : 1), (sp.minSp || 0.012) * (lod ? 2 : 1)), chain = [{ b: bi.hips }];
    tailBones.forEach((b, i) => chain.push({ b, p: J.tail[i], r: i ? br * 0.4 : br * 0.5 }));
    chainWeights(R, chain, J.tail[J.tail.length - 1]);
    addTube(B, R, { M: lod ? 4 : sp.tailM || 8, rect: sp.tailRect || 'tail', capA: true, capB: true, uv: sp.tailUV });
  }
  mark('tail');
  // ---- ears
  if (!sp.ear.none) { const ea = lod ? { ...sp.ear, ni: 4, sub: 1 } : sp.ear; addEar(B, ea, 1, bi.earl, bi.head, 'earl'); addEar(B, ea, -1, bi.earr, bi.head, 'earr'); }

  mark('ears');
  // ---- eyes + lids
  const eyes = [], e = sp.eye, jEye = rings.tags[e.tag] + (e.dj || 0), eyeB = (e.th + PI) / TAU;
  for (const side of [1, -1]) {
    surf(jEye, e.th, 0, o6);
    const ns = [o6[3], o6[4], o6[5]], bias = e.bias || [0, 0, 0];
    const c = [(o6[0] - ns[0] * e.r * e.sink) * side, o6[1] - ns[1] * e.r * e.sink, o6[2] - ns[2] * e.r * e.sink];
    const N = nrm3([(ns[0] + bias[0]) * side, ns[1] + bias[1], ns[2] + bias[2]]), up = e.up || [0, 1, 0], d = up[0] * N[0] + up[1] * N[1] + up[2] * N[2];
    const U = nrm3([up[0] - N[0] * d, up[1] - N[1] * d, up[2] - N[2] * d]), R = cross(N, U);
    if (!lod) addCap(G, c, N, U, R, e.r, 1.75, 6, 10, (pf, az, V) => { uvG('eye', pf, side > 0 ? az : 1 - az, V); V.b0 = bi.head; }, {});
    else addCap(B, c, N, U, R, e.r * 1.1, 1.75, 3, 5, (pf, az, V) => { uvA('mouth', 0.5, 0.5, V); V.b0 = bi.head; }, {});
    const rl = e.r * (e.lidK || 1.13), up0 = e.open[0], lo0 = e.open[1], ub = side > 0 ? bi.lidul : bi.lidur, lb = side > 0 ? bi.lidll : bi.lidlr;
    if (!lod) for (const part of [0, 1]) {
      B.grid(5, 7, false, (j, i, V) => {
        const be = part ? -(lo0 + 1.25 * j / 4) : up0 + 1.5 * j / 4, s = -1.45 + 2.9 * i / 6, cs = Math.cos(s), sn = Math.sin(s), cb = Math.cos(be), sb = Math.sin(be);
        const rr = rl * (1 + 0.02 * j);
        V.x = c[0] + rr * (sn * R[0] + cs * (cb * N[0] + sb * U[0])); V.y = c[1] + rr * (sn * R[1] + cs * (cb * N[1] + sb * U[1])); V.z = c[2] + rr * (sn * R[2] + cs * (cb * N[2] + sb * U[2]));
        uvA('lid', j / 4, i / 6, V); V.b0 = part ? lb : ub; V.ao = 0.96;
      }, { inside: c });
    }
    eyes.push({ c, axis: R, upper: ub, lower: lb, closeU: up0 + lo0 * 0.55, closeL: lo0 * 0.4, sign: -1 });
  }
  // ---- nose leather
  if (sp.nose && !lod) {
    const n = sp.nose, last = rings[rings.length - 1], N = [0, last.ty, last.tz], U = [0, last.py, last.pz], R = [1, 0, 0];
    addCap(G, [0, n.c[1], n.c[0]], N, U, R, 1, 2.1, 6, 10, (pf, az, V) => { uvG('nose', pf, az, V); V.b0 = bi.head; }, { scale: [n.r[2], n.r[1], n.r[0]] });
  }
  // ---- lower jaw + tongue
  if (sp.jaw && !lod) {
    const R = densify(sp.jaw.map(st), 0.9, 0.01);
    addTube(B, R, { M: 8, rect: 'jaw', bone: bi.jaw, capA: true, capB: true });
    if (sp.tongue) addTube(B, densify(sp.tongue.map(st), 1.2, 0.012), { M: 6, rect: 'tongue', bone: bi.tongue, capA: true, capB: true });
  }

  mark('face');
  const ctx = { sp, opt, B, G, bi, rings, surf, tagA, bones, lod, legBones, tailBones, ringAt: jf => ringAt(rings, jf), anchors: {} };
  // ---- collar
  if (opt.collar && sp.collar && !lod) {
    const jf = rings.tags[sp.collar.tag] + (sp.collar.dj || 0), w = sp.collar.w || 0.6;
    const cr = [ringAt(rings, jf - w), ringAt(rings, jf - w), ringAt(rings, jf + w), ringAt(rings, jf + w)];
    cr.forEach((r, i) => { r.a = i / 3; });
    addTube(G, cr, { M: 16, off: sp.collar.off || 0.007, lip: true, lip0: -0.004, uv: (a, b, V) => uvG('collar', a, (b * 6) % 1, V) });
    const tg = surf(jf, PI * 0.97, 0.012), tr = sp.collar.tagR || 0.012;
    addCap(G, [0, tg[1] - tr * 0.9, tg[2]], [0, 0.25, 0.97], [0, 0.97, -0.25], [1, 0, 0], tr, 1.57, 3, 8, (pf, az, V) => { uvG('metal', pf, az, V); setRing(V, cr[1]); }, { scale: [0.25, 1, 1] });
  }
  if (sp.extra) sp.extra(ctx);

  // ---- ease limb rims onto the trunk surface so the join reads as one body
  { const P = B.P, FL = B.FL, H = sp.wrapH || 0.022 * (sp.u.L / 0.47);
    for (let v = 0; v < FL.length; v++) {
      if (FL[v] !== 1) continue;
      const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
      let best = 0, bd2 = 1e9;
      for (let j = 0; j < rings.length; j++) { const r = rings[j], d = Math.abs((z - r.z) * r.tz + (y - r.y) * r.ty); if (d < bd2) { bd2 = d; best = j; } }
      const r = rings[best], lat = Math.abs(x) - r.x, ver = (z - r.z) * r.pz + (y - r.y) * r.py, hh = ver >= 0 ? r.up : r.dn;
      const q = Math.pow(Math.pow(Math.abs(lat) / r.w, r.n) + Math.pow(Math.abs(ver) / hh, r.n), 1 / r.n), rho = Math.hypot(lat, ver), h = rho - rho / q;
      if (h > 0 && h < H && bd2 < 0.03) { const k = (rho / q + h * h / H) / rho - 1; P[v * 3] += Math.sign(x) * lat * k; P[v * 3 + 1] += ver * r.py * k; P[v * 3 + 2] += ver * r.pz * k; }
    }
  }
  mark('extra');
  // ---- freeze, junction shading
  const bd = B.freeze(), gd = G.count ? G.freeze() : null;
  for (let v = 0; v < bd.n; v++) {
    const v3 = v * 3; let ao = bd.ao[v] * (0.72 + 0.28 * sstep(-1, 0.2, bd.nrm[v3 + 1]));
    if (bd.fl[v] === 1) {
      const x = bd.pos[v3], y = bd.pos[v3 + 1], z = bd.pos[v3 + 2];
      let best = 0, bdist = 1e9;
      for (let j = 0; j < rings.length; j++) { const r = rings[j], d = Math.abs((z - r.z) * r.tz + (y - r.y) * r.ty) + 0.3 * Math.hypot(z - r.z, y - r.y); if (d < bdist) { bdist = d; best = j; } }
      const r = rings[best], lat = x - r.x, ver = (z - r.z) * r.pz + (y - r.y) * r.py, h = ver >= 0 ? r.up : r.dn, al = Math.abs((z - r.z) * r.tz + (y - r.y) * r.ty);
      const q = Math.pow(Math.pow(Math.abs(lat) / r.w, r.n) + Math.pow(Math.abs(ver) / h, r.n), 1 / r.n) + al / Math.max(r.w, 0.01);
      if (q < 1.45) {
        const kq = sstep(1.45, 1.0, q) * 0.85; let nl = Math.sign(lat) * Math.pow(Math.abs(lat) / r.w, r.n - 1) / r.w, nv = Math.sign(ver) * Math.pow(Math.abs(ver) / h, r.n - 1) / h;
        const l = Math.hypot(nl, nv) || 1; nl /= l; nv /= l;
        const n = nrm3([lerp(bd.nrm[v3], nl, kq), lerp(bd.nrm[v3 + 1], nv * r.py, kq), lerp(bd.nrm[v3 + 2], nv * r.pz, kq)]);
        bd.nrm[v3] = n[0]; bd.nrm[v3 + 1] = n[1]; bd.nrm[v3 + 2] = n[2];
      }
      ao *= 0.8 + 0.2 * sstep(-0.8, 0.1, bd.nrm[v3] * Math.sign(x));
    }
    bd.ao[v] = ao;
  }
  if (gd) for (let v = 0; v < gd.n; v++) gd.ao[v] = gd.ao[v] * (0.8 + 0.2 * sstep(-1, 0.3, gd.nrm[v * 3 + 1]));

  // ---- materials
  const lm = { ...tagA, eyeA: rings[Math.round(jEye)].a, eyeB, len: rings.len, headCirc: sp.headCirc || 0.4, pawA: sp.pawA ?? 0.94, hoofA: sp.hoofA ?? 0.9, seed: opt.seed || 1 };
  const ckey = sp.coatKey, tex = coatTexture('animal-coat:' + ckey, sp.coat, lm, sp);
  let bm = matCache.get('b:' + ckey); if (!bm) { bm = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true }); bm.name = 'coat:' + ckey; matCache.set('b:' + ckey, bm); }
  const meshes = [{ name: 'body', data: bd, material: bm }];
  if (gd) {
    const gkey = sp.glossKey, gt = glossTexture('animal-gloss:' + gkey, sp.gloss || {});
    let gm = matCache.get('g:' + gkey); if (!gm) { gm = new THREE.MeshPhongMaterial({ map: gt, vertexColors: true, shininess: 45, specular: 0x3a3a3a }); gm.name = 'gloss:' + gkey; matCache.set('g:' + gkey, gm); }
    meshes.push({ name: 'detail', data: gd, material: gm });
  }

  // ---- size + anchors
  let x1 = 0, y1 = 0, z0 = 1e9, z1 = -1e9;
  for (let v = 0; v < bd.n; v++) { x1 = Math.max(x1, Math.abs(bd.pos[v * 3])); y1 = Math.max(y1, bd.pos[v * 3 + 1]); z0 = Math.min(z0, bd.pos[v * 3 + 2]); z1 = Math.max(z1, bd.pos[v * 3 + 2]); }
  const wr = rings[rings.tags.withers] || rings[0];
  const size = { length: z1 - z0, height: y1, width: x1 * 2, withers: wr.y + wr.up, center: (z0 + z1) / 2, front: z1, back: z0 };
  const anchors = {
    head: { bone: bi.head, p: [0, lerp(rings[Math.round(jEye)].y, rings[Math.round(jEye)].y + rings[Math.round(jEye)].py * rings[Math.round(jEye)].up, 0.5), rings[Math.round(jEye)].z] },
    nose: { bone: bi.head, p: [0, endT[1], endT[0]] },
    ...ctx.anchors,
  };
  for (const kx in sp.anchors || {}) { const a = sp.anchors[kx]; anchors[kx] = { bone: bi[a.bone], p: [a.p[2] || 0, a.p[1], a.p[0]] }; }
  const poses = {}, base = sp.base || {};
  for (const kp in sp.poses) { const q = { ...sp.poses[kp] }; for (const kb in base) q[kb] = (q[kb] || 0) + base[kb]; poses[kp] = poseVec(q); }
  if (!sp.poses.stand) poses.stand = poseVec({ ...base });
  const def = { kind: sp.kind, bones, legs, tailBones, meshes, u: sp.u, poses, anchors, eyes, size, shadow: !!opt.shadow, seed: opt.seed || 1 };
  const a = new Animal(def);
  a.breed = sp.breed; a.coat = sp.coatName; a.triBreakdown = TR;
  return a;
}

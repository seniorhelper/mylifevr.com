// Electrician life: Lot 14 (Maya Torres's crew) at rough-in. Inside the framed shell: OSB subfloor, 2x4 walls at
// 16 in on center with OSB sheathing on the exterior walls, window rough openings with headers, ceiling joists and
// the roof deck above. The kitchen wall holds the panel can (rough-in, no cover) and the two counter boxes the cable
// task feeds; the east partition holds the Day 2 inspection walk (issues to find, a box to set flush).
// Lumber uses true sizes: a 2x4 is 1-1/2 x 3-1/2 in, studs 92-5/8 in with a single bottom and a double top plate.
import * as THREE from '../../three.js';
import { mergeByMaterial, canvasTexture, rng } from '../../kit/util.js';
import { mat, worldUV } from '../../kit/mats.js';
import * as OUT from '../../kit/outdoor.js';
import { PI, IN, V, st, box, cyl, grp, dyn, lam, pho, basic, compact, stat, pickMat, signPlane, polyTube, tube, FONT } from './common.js';
import { M, nailBox, loadCenter, looseBreaker, staple, cableMat } from './gear.js';

const T2 = 1.5 * IN, W4 = 3.5 * IN, STUD = 92.625 * IN, WALL_H = STUD + 3 * T2, OC = 16 * IN;

// ---------------------------------------------------------------- lumber
const grainTex = () => canvasTexture('el-spf', (c, w, h) => {
  const r = rng(31); c.fillStyle = '#dcc08f'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 80; i++) {
    const y = r() * h; c.strokeStyle = `rgba(${r() < 0.55 ? '110,78,40' : '240,214,160'},${0.05 + r() * 0.13})`; c.lineWidth = 0.6 + r() * 2.2;
    c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x * 0.011 + i * 1.7) * 3); c.stroke();
  }
  for (let k = 0; k < 3; k++) { c.fillStyle = 'rgba(110,72,36,0.55)'; c.beginPath(); c.ellipse(r() * w, r() * h, 9, 5, 0, 0, PI * 2); c.fill(); }
}, { w: 512, h: 128 });
let _lum = null;
const lumber = () => _lum || (_lum = new THREE.MeshLambertMaterial({ map: grainTex(), vertexColors: true }));
/** One board: sizes in m; grain runs along the longest axis; vertex colors vary each piece a little. */
function board(sx, sy, sz, x, y, z, seed = 1) {
  const g = new THREE.BoxGeometry(sx, sy, sz), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  const ax = sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2, r = rng(seed * 131 + 7), shade = 0.88 + r() * 0.16, uo = r() * 5;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const c = [p.getX(i), p.getY(i), p.getZ(i)], nn = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    const end = nn[ax] > 0.5, other = [0, 1, 2].find(k => k !== ax && nn[k] < 0.5);
    uv.setXY(i, uo + c[ax] / 1.2, 0.5 + (end ? c[(ax + 1) % 3] : c[other]) / 0.25);
    const s = end ? shade * 0.72 : shade; col[i * 3] = s; col[i * 3 + 1] = s * 0.98; col[i * 3 + 2] = s * 0.95;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, lumber()); m.position.set(x, y, z); return m;
}
// OSB: a calmer texture than the kit's (small flakes, low contrast), so walls read as sheathing from across the room
const osbTex = () => canvasTexture('el-osb', (c, w, h) => {
  const r = rng(53); c.fillStyle = '#c7a77a'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    const x = r() * w, y = r() * h, l = 6 + r() * 22, t = 2 + r() * 5, a = r() * PI;
    const v = r(); c.fillStyle = v < 0.45 ? `rgba(120,86,46,${0.12 + r() * 0.2})` : v < 0.85 ? `rgba(232,206,160,${0.12 + r() * 0.22})` : `rgba(90,62,34,${0.2 + r() * 0.2})`;
    c.save(); c.translate(x, y); c.rotate(a); c.fillRect(-l / 2, -t / 2, l, t); c.restore();
  }
}, { w: 512, h: 512 });
const OSB_M = [1.22, 1.22];
const _osbM = {};
const osb = (tint = 0xffffff) => _osbM[tint] || (_osbM[tint] = new THREE.MeshLambertMaterial({ map: osbTex(), color: tint }));

/**
 * A framed wall along local +X from x = 0 to len, studs at 16 in on center, its interior face at z = 0 and the
 * framing behind it (to -W4). openings: [{ x0, x1, sill, top }] (rough openings; sill 0 = a door). sheath: OSB on the back.
 */
function wallFrame({ len, openings = [], sheath = false, seed = 1 }) {
  const g = grp('wall'); let sd = seed;
  const zc = -W4 / 2;
  g.add(board(len, T2, W4, len / 2, T2 / 2, zc, sd++));
  g.add(board(len, T2, W4, len / 2, WALL_H - T2 / 2, zc, sd++), board(len, T2, W4, len / 2, WALL_H - T2 * 1.5, zc, sd++));
  const inOpen = x => openings.some(o => x > o.x0 - T2 * 2.2 && x < o.x1 + T2 * 2.2);
  const studAt = x => g.add(board(T2, STUD, W4, x, T2 + STUD / 2, zc, sd++));
  for (let x = T2 / 2; x < len; x += OC) if (!inOpen(x)) studAt(Math.min(x, len - T2 / 2));
  studAt(len - T2 / 2);
  for (const o of openings) {
    const hdrH = 9.25 * IN;
    studAt(o.x0 - T2 * 1.5); studAt(o.x1 + T2 * 1.5);                                   // king studs
    g.add(board(T2, o.top - T2, W4, o.x0 - T2 / 2, T2 + (o.top - T2) / 2, zc, sd++));   // jack studs
    g.add(board(T2, o.top - T2, W4, o.x1 + T2 / 2, T2 + (o.top - T2) / 2, zc, sd++));
    g.add(board(o.x1 - o.x0 + T2 * 2, hdrH, W4, (o.x0 + o.x1) / 2, o.top + hdrH / 2, zc, sd++));   // header
    for (let x = o.x0 + 0.1; x < o.x1 - 0.05; x += OC) {
      const ytop = WALL_H - 2 * T2, y0 = o.top + hdrH; if (ytop - y0 > 0.03) g.add(board(T2, ytop - y0, W4, x, y0 + (ytop - y0) / 2, zc, sd++));
      if (o.sill > 0.1) g.add(board(T2, o.sill - 2 * T2, W4, x, T2 + (o.sill - 2 * T2) / 2, zc, sd++));
    }
    if (o.sill > 0.1) g.add(board(o.x1 - o.x0, T2, W4, (o.x0 + o.x1) / 2, o.sill - T2 / 2, zc, sd++));
  }
  if (sheath) {
    // OSB on the outside, holes at the openings (built as panels around them)
    const t = 7 / 16 * IN, zb = -W4 - t / 2;
    const xs = [0, ...openings.flatMap(o => [o.x0, o.x1]), len];
    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs[i], b = xs[i + 1], op = openings.find(o => Math.abs(o.x0 - a) < 1e-6);
      if (op) { // above and below the opening
        const hT = WALL_H - op.top; const m1 = new THREE.Mesh(worldUV(new THREE.BoxGeometry(b - a, hT, t), OSB_M), osb()); m1.position.set((a + b) / 2, op.top + hT / 2, zb); g.add(m1);
        if (op.sill > 0.05) { const m2 = new THREE.Mesh(worldUV(new THREE.BoxGeometry(b - a, op.sill, t), OSB_M), osb()); m2.position.set((a + b) / 2, op.sill / 2, zb); g.add(m2); }
      } else { const m = new THREE.Mesh(worldUV(new THREE.BoxGeometry(b - a, WALL_H, t), OSB_M), osb()); m.position.set((a + b) / 2, WALL_H / 2, zb); g.add(m); }
    }
  }
  return g;
}
/** x positions of the studs a wall gets (for placing boxes on stud sides). */
const studXs = len => { const a = []; for (let x = T2 / 2; x < len; x += OC) a.push(x); return a; };

// ---------------------------------------------------------------- the scene
export function buildFrame(ctx) {
  const Pr = ctx.kit.props, F = ctx.kit.furniture, Vh = ctx.kit.vehicles;
  const time = 'morning';
  const sky = OUT.sky({ time, seed: 8 });
  const root = new THREE.Group(); root.name = 'frame'; root.add(sky.dome);
  const s = new THREE.Group();
  // footprint: interior x -3.0..6.4 (kitchen/dining open), z -2.6..3.2
  const X0 = -3.0, X1 = 6.4, Z0 = -2.6, Z1 = 3.2, W = X1 - X0, D = Z1 - Z0;
  const ZF = Z0 + W4;                 // interior face of the north (kitchen) wall
  // outside: lot dirt, a gravel drive, lumber stacks, the sky
  s.add(OUT.ground({ size: [80, 80], type: 'dirt', seed: 4, horizon: 400, y: -0.32 }));
  const bOut = new OUT.Builder('lot');
  OUT.lumberStackInto(bOut, 3, -9, { bundles: 2, seed: 3 });
  OUT.portaPottyInto(bOut, -9, -6, { ry: PI / 2 });
  OUT.tempPowerInto(bOut, -8, 7, {});
  OUT.treeInto(bOut, -14, -14, { species: 'oak', seed: 9 }); OUT.treeInto(bOut, 16, -12, { species: 'maple', seed: 2 }); OUT.treeInto(bOut, 18, 10, { species: 'oak', seed: 4 });
  s.add(bOut.build('lot'));
  s.add(OUT.backdrop({ type: 'suburb-treeline', time, seed: 3 }));
  // foundation edge + subfloor (OSB on joists; we stand on it at y = 0)
  s.add(box(W + 0.6, 0.3, D + 0.6, mat('concrete-raw', { color: '#cfcac0' }), (X0 + X1) / 2, -0.17, (Z0 + Z1) / 2));
  { const g = worldUV(new THREE.BoxGeometry(W + 0.4, 0.02, D + 0.4), OSB_M); const m = new THREE.Mesh(g, osb(0xe6d9c0)); m.position.set((X0 + X1) / 2, -0.01, (Z0 + Z1) / 2); s.add(m); }
  // walls: north (kitchen, exterior, window over the sink), west (exterior, window), south (exterior, front door), east (exterior)
  const north = wallFrame({ len: W + W4 * 2, sheath: true, seed: 10, openings: [{ x0: 4.15 - X0, x1: 5.25 - X0, sill: 1.07, top: 2.08 }, { x0: 1.05 - X0 + W4, x1: 2.05 - X0 + W4, sill: 1.07, top: 2.08 }] });
  north.position.set(X0 - W4, 0, ZF); s.add(north);
  const south = wallFrame({ len: W + W4 * 2, sheath: true, seed: 40, openings: [{ x0: 1.2, x1: 2.2, sill: 0, top: 2.08 }, { x0: 5.4, x1: 7.0, sill: 0.9, top: 2.08 }] });
  south.rotation.y = PI; south.position.set(X1 + W4, 0, Z1 - W4); s.add(south);
  const west = wallFrame({ len: D - W4 * 2, sheath: true, seed: 70, openings: [{ x0: 2.4, x1: 3.4, sill: 1.0, top: 2.08 }] });
  west.rotation.y = -PI / 2; west.position.set(X0, 0, ZF); s.add(west);
  const east = wallFrame({ len: D - W4 * 2, sheath: true, seed: 90, openings: [{ x0: 1.6, x1: 2.6, sill: 1.0, top: 2.08 }] });
  east.rotation.y = PI / 2; east.position.set(X1, 0, Z1 - W4); s.add(east);
  // interior partition between kitchen and the living room (runs along Z at x = PX, a doorway near the south)
  const PX = 2.7;
  const part = wallFrame({ len: D - W4 * 2 - 0.0, seed: 120, openings: [{ x0: 3.6, x1: 4.55, sill: 0, top: 2.08 }] });
  part.rotation.y = PI / 2; part.position.set(PX + W4 / 2, 0, Z1 - W4); s.add(part);
  // ceiling joists (2x8 along Z at 16 in o.c.) and the roof deck underside (gable, ridge along X)
  for (let x = X0 + 0.02; x < X1; x += OC) s.add(board(T2, 7.25 * IN, D + W4 * 2, x, WALL_H + 7.25 * IN / 2, (Z0 + Z1) / 2, 200 + Math.round(x * 10)));
  const rise = 1.35, rrun = D / 2 + 0.45, slope = Math.atan2(rise, rrun), rl = Math.hypot(rise, rrun);
  for (const sgn of [-1, 1]) {
    const g = worldUV(new THREE.BoxGeometry(W + 1.0, 0.015, rl), OSB_M);
    const m = new THREE.Mesh(g, osb()); m.position.set((X0 + X1) / 2, WALL_H + 0.25 + rise / 2, (Z0 + Z1) / 2 + sgn * rrun / 2); m.rotation.x = sgn * slope; s.add(m);
  }
  for (let x = X0 + 0.3; x < X1; x += 0.61) for (const sgn of [-1, 1]) { const r = board(T2, 3.5 * IN, rl, x, WALL_H + 0.2 + rise / 2, (Z0 + Z1) / 2 + sgn * rrun / 2, 300 + Math.round(x * 10)); r.rotation.x = sgn * slope; s.add(r); }
  // gable ends (sheathing triangles) so the sky only shows through windows and the door
  for (const x of [X0 - W4 - 0.01, X1 + W4 + 0.01]) {
    const sh = new THREE.Shape(); sh.moveTo(-rrun, 0); sh.lineTo(rrun, 0); sh.lineTo(0, rise + 0.25); sh.closePath();
    const g = worldUV(new THREE.ShapeGeometry(sh), OSB_M); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: osb().map, side: THREE.DoubleSide }));
    m.rotation.y = PI / 2; m.position.set(x, WALL_H, (Z0 + Z1) / 2); s.add(m);
  }
  // site clutter inside: sawhorses with a plank, a cord, a bucket of fittings, a cable spool, a lumber pile (lunch bench)
  const sh1 = F.sawhorse({}); sh1.position.set(4.6, 0, 1.9); s.add(sh1);
  const sh2 = F.sawhorse({}); sh2.position.set(4.6, 0, 0.6); s.add(sh2);
  s.add(board(0.3, 0.04, 1.9, 4.6, 0.78, 1.25, 5));
  const dr = Pr.drill({ color: 0x2f6a3a }); dr.position.set(4.55, 0.8, 1.0); s.add(dr);
  const tm = Pr.tapeMeasure(); tm.position.set(4.65, 0.8, 1.6); s.add(tm);
  const bk = Pr.bucket({ color: 0xd9822b }); bk.position.set(1.8, 0, -1.6); s.add(bk);
  const sp = grp('spool', cyl(0.16, 0.16, 0.14, cableMat('white'), 0, 0, 0, 18).rotateZ(PI / 2), cyl(0.2, 0.2, 0.012, lam(0x2c2a28), -0.075, 0, 0, 18).rotateZ(PI / 2), cyl(0.2, 0.2, 0.012, lam(0x2c2a28), 0.075, 0, 0, 18).rotateZ(PI / 2));
  sp.position.set(-1.6, 0.2, -1.55); s.add(sp);
  const sp2 = sp.clone(); sp2.position.set(-1.15, 0.2, -1.6); sp2.traverse(o => { if (o.isMesh && o.material === cableMat('white')) o.material = cableMat('yellow'); }); s.add(sp2);
  // the lunch bench: a short stack of 2x lumber on stickers (seat at 0.45 m)
  const LB = { x: 1.0, z: 1.9 };
  for (let i = 0; i < 30; i++) s.add(board(2.4, T2, W4, LB.x, 0.06 + T2 / 2 + Math.floor(i / 3) * T2, LB.z - W4 + (i % 3) * W4, 400 + i));
  for (const dx of [-1.0, 0, 1.0]) s.add(board(W4, 0.06, 0.4, LB.x + dx, 0.03, LB.z, 450));
  const cooler = grp('cooler', box(0.55, 0.36, 0.36, pho(0x2f6aa0, 40), 0, 0.18, 0), box(0.57, 0.06, 0.38, pho(0xf1f1ee, 40), 0, 0.39, 0)); cooler.position.set(LB.x - 1.75, 0, LB.z - 0.05); s.add(cooler);
  const hh = Pr.hardHat({ color: 0xf2f2ee }); hh.position.set(LB.x - 1.08, 0.06 + 10 * T2, LB.z + 0.02); hh.rotation.y = 0.6; s.add(hh);
  // home runs from the panel up through the top plate (pulled earlier), a cable bundle in the joists
  const studsN = studXs(W + W4 * 2).map(x => x + X0 - W4);
  const PNX = (studsN[1] + studsN[2]) / 2;      // panel center x: in the bay between the 2nd and 3rd studs
  const lc = loadCenter({ rows: 8, cover: false, directory: false, key: 'maya', live: [],
    slots: [{ amp: 20 }, { amp: 20 }, { amp: 20 }, { amp: 15 }, { empty: true }, { amp: 15 }, { empty: true }, { amp: 20 }, { empty: true }, { amp: 15 }, { empty: true }, { amp: 20 }, { empty: true }, { empty: true }, { empty: true }, { empty: true }] });
  const PY = 0.84;
  lc.group.position.set(PNX, PY, ZF - 0.07); s.add(lc.group);
  const [pw, ph] = lc.size;
  const runMat = { w: cableMat('white'), y: cableMat('yellow') };
  for (let i = 0; i < 6; i++) {
    const x = PNX - 0.13 + i * 0.052, k = i % 2 ? 'w' : 'y';
    s.add(polyTube([[x, PY + ph - 0.03, ZF - 0.04], [x, PY + ph + 0.05, ZF - 0.04], [x, WALL_H - 0.01, ZF - 0.045]], 0.0065, runMat[k], 6));
  }
  // conductors from the existing breakers to the neutral/ground bars (a few tidy loops)
  for (const i of [0, 1, 2, 3, 5, 7, 9]) {
    const p = lc.slotPos(i).add(lc.group.position), sx = i % 2 ? 1 : -1;
    s.add(tube([[p.x + sx * 0.05, p.y, p.z + 0.03], [p.x + sx * 0.11, p.y + 0.03, p.z + 0.02], [p.x + sx * 0.13, PY + ph - 0.06, ZF - 0.03]], 0.0022, M.blackIns()));
  }
  // the schedule card (taped to the studs right of the panel)
  const sched = signPlane('maya-sched', ['PANEL SCHEDULE - LOT 14', 'Slot 5   Kitchen ctr   12 AWG   20 A', 'Slot 9   Bedroom 2   14 AWG   15 A', 'Slot 11  Bath   12 AWG   20 A', 'Slot 13  Hall lights   14 AWG   15 A'],
    0.46, 0.34, { bg: '#f6f4ec', fg: '#1d2833', bar: '#9c7a12', px: 74, align: 'left', basicMat: false });
  sched.position.set(PNX + 0.47, 1.29, ZF + 0.004); s.add(sched);
  // a cleat between studs beside the panel to set the breakers on
  s.add(board(0.5, T2, W4, PNX + 0.43, 0.97, ZF + W4 / 2, 77));
  // other rough-in already done on the north wall: a switch box by the window, a box for the range hood
  const swBox = stat(nailBox()); swBox.position.set(1.06 - 0.02, 1.22, ZF + 0.0127); s.add(swBox);
  // tools on the floor by the wall
  const tb = Pr.toolbox({ color: 0xb3342b }); tb.position.set(-2.1, 0, -1.7); tb.rotation.y = 0.3; s.add(tb);
  root.add(mergeByMaterial(s));

  // ================================================================ dynamic: the kitchen counter run (Day 1 trace)
  const BX1 = studsN.find(x => x > -1.1) + T2 / 2 + 0.031, BX2 = studsN.find(x => x > 0.15) + T2 / 2 + 0.031;
  const BY = 1.12, RY = 1.32, CZ = ZF - 0.035;
  const boxes = dyn('counterBoxes');
  for (const x of [BX1, BX2]) { const b = stat(nailBox()); b.position.set(x, BY, ZF + 0.0127); boxes.add(b); }
  root.add(compact(boxes));
  const runPts = [
    [PNX + pw / 2 + 0.02, PY + ph * 0.55, CZ], [PNX + pw / 2 + 0.09, PY + ph * 0.55, CZ], [PNX + pw / 2 + 0.09, RY, CZ],
    [BX1 - 0.012, RY, CZ], [BX1 - 0.012, BY + 0.05, CZ], [BX1 + 0.012, BY + 0.05, CZ], [BX1 + 0.012, RY, CZ],
    [BX2 - 0.012, RY, CZ], [BX2 - 0.012, BY + 0.05, CZ],
  ];
  const run = polyTube(runPts, 0.0065, cableMat('yellow'), 6); run.userData.dynamic = true; root.add(run);
  const runIdx = run.geometry.index.count;
  const tracePath = runPts.map(p => [p[0], p[1], ZF + 0.03]);
  // staples that appear as the run passes them
  const stapleSpots = [[PNX + pw / 2 + 0.09, (PY + ph * 0.55 + RY) / 2], [BX1 - 0.012, BY + 0.12], [BX2 - 0.012, BY + 0.12]];
  const staples = stapleSpots.map(([x, y]) => { const sp = compact(staple()); sp.position.set(x, y, ZF + 0.005); sp.rotation.z = PI / 2; sp.visible = false; root.add(sp); return sp; });
  // u along the path where each staple sits (by arc length)
  const cum = [0]; for (let i = 1; i < runPts.length; i++) cum.push(cum[i - 1] + Math.hypot(runPts[i][0] - runPts[i - 1][0], runPts[i][1] - runPts[i - 1][1]));
  const total = cum[cum.length - 1];
  const stapleU = [ (cum[1] + (cum[2] - cum[1]) / 2) / total, (cum[3] + (RY - BY - 0.12) ) / total, (cum[7] + (RY - BY - 0.12)) / total ];
  const setRun = u => { const n = Math.floor(u * runIdx / 18) * 18; run.geometry.setDrawRange(0, u >= 1 ? Infinity : n); run.visible = u > 0.001; staples.forEach((sp, i) => { sp.visible = u >= stapleU[i] - 0.01; }); };
  setRun(0);

  // ================================================================ dynamic: breakers for the panel task (on the cleat) and the slots
  const openSlots = [4, 8, 10, 12];
  const runs = [{ label: 'Kitchen counter A, 12 AWG', amp: 20 }, { label: 'Bedroom 2, 14 AWG', amp: 15 }, { label: 'Bath, 12 AWG', amp: 20 }, { label: 'Hall lights, 14 AWG', amp: 15 }];
  // each open slot gets its home run's conductors hanging ready
  const slotCond = dyn('slotConductors');
  openSlots.forEach((si, k) => {
    const p = lc.slotPos(si).add(lc.group.position);
    const kind = runs[k].amp === 20 ? 'y' : 'w';
    slotCond.add(polyTube([[p.x - 0.14, PY + ph - 0.03, ZF - 0.04], [p.x - 0.15, p.y + 0.02, ZF - 0.03], [p.x - 0.09, p.y, p.z + 0.01]], 0.0055, runMat[kind], 6));
    slotCond.add(tube([[p.x - 0.09, p.y, p.z + 0.012], [p.x - 0.07, p.y - 0.005, p.z + 0.03], [p.x - 0.05, p.y, p.z + 0.035]], 0.0022, M.blackIns()));
  });
  root.add(compact(slotCond));
  const slotPicks = openSlots.map((si, k) => { const p = lc.slotPos(si).add(lc.group.position); const o = dyn('slot' + si, new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.044, 0.05), pickMat())); o.position.set(p.x, p.y, p.z + 0.04); root.add(o); return o; });
  const brks = [20, 15, 20, 15].map((a, i) => { const b = looseBreaker(a); b.position.set(PNX + 0.28 + i * 0.1, 0.97 + T2 / 2, ZF + W4 / 2); b.rotation.y = -PI / 2; root.add(b); return b; });
  // where each breaker sits once installed (in the slot: long side across the panel, handle out)
  const qIn = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), PI / 2).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), PI / 2));
  const installAt = (b, si) => { const p = lc.slotPos(si).add(lc.group.position); b.position.set(p.x, p.y, p.z - 0.03); b.quaternion.copy(qIn); };
  const breakerHome = brks.map(b => b.position.clone());
  const resetBreakers = () => brks.forEach((b, i) => { b.position.copy(breakerHome[i]); b.rotation.set(0, -PI / 2, 0); });

  // ================================================================ Day 2: the dining wall (partition) walk: issues, decoys, the box to set
  const day2 = dyn('day2');
  const PF = PX - W4 / 2;                     // partition face toward the kitchen (we look toward +X)
  const partStuds = studXs(D - W4 * 2).map(t => Z1 - W4 - t);   // z of partition studs
  const zA = partStuds[2] - T2 / 2 - 0.031, zB = partStuds[3] - T2 / 2 - 0.031, zC = partStuds[5] - T2 / 2 - 0.031;
  // A: a crooked box, proud of the stud (it gets set flush in the hold task)
  const crooked = stat(nailBox()); crooked.rotation.y = -PI / 2;
  const crookedG = dyn('crooked', crooked); crookedG.position.set(PF - 0.0127, 1.12, zA); root.add(crookedG);
  const setCrooked = on => { crookedG.position.x = on ? PF - 0.034 : PF - 0.0127; crookedG.rotation.x = on ? 0.16 : 0; };
  // B: a loose cable loop, not stapled near its box
  const boxB = stat(nailBox()); boxB.rotation.y = -PI / 2; boxB.position.set(PF - 0.0127, 1.12, zB); day2.add(boxB);
  const looseRun = polyTube([[PF + 0.035, WALL_H - 0.02, zB - 0.012], [PF + 0.035, 1.7, zB - 0.012]], 0.0065, cableMat('white'), 6); day2.add(looseRun);
  const loop = tube([[PF + 0.035, 1.7, zB - 0.012], [PF - 0.01, 1.56, zB - 0.11], [PF - 0.06, 1.4, zB - 0.17], [PF - 0.04, 1.26, zB - 0.08], [PF + 0.02, 1.17, zB - 0.01]], 0.0065, cableMat('white'));
  const loopG = dyn('loop', loop); day2.add(loopG);
  const fixedRun = polyTube([[PF + 0.035, 1.7, zB - 0.012], [PF + 0.035, 1.17, zB - 0.012]], 0.0065, cableMat('white'), 6);
  const fixedG = dyn('fixedRun', fixedRun); fixedG.visible = false; day2.add(fixedG);
  // C: a box whose grounds are not made up (bare copper ends sticking out)
  const boxC = stat(nailBox()); boxC.rotation.y = -PI / 2; boxC.position.set(PF - 0.0127, 1.12, zC); day2.add(boxC);
  const grounds = dyn('grounds');
  grounds.add(tube([[PF - 0.04, 1.12, zC - 0.01], [PF - 0.07, 1.1, zC - 0.03], [PF - 0.1, 1.06, zC - 0.05]], 0.0016, M.copper()));
  grounds.add(tube([[PF - 0.04, 1.13, zC + 0.01], [PF - 0.08, 1.15, zC + 0.03], [PF - 0.11, 1.12, zC + 0.05]], 0.0016, M.copper()));
  day2.add(grounds);
  const groundsDone = dyn('groundsDone', tube([[PF - 0.03, 1.12, zC], [PF - 0.05, 1.12, zC], [PF - 0.06, 1.115, zC]], 0.0026, M.copper()));
  groundsDone.visible = false; day2.add(groundsDone);
  // decoys: a properly stapled run into a good box, a nail plate where a cable passes close to the stud edge
  const zD = partStuds[6] - T2 / 2 - 0.031;
  const boxD = stat(nailBox()); boxD.rotation.y = -PI / 2; boxD.position.set(PF - 0.0127, 1.12, zD); day2.add(boxD);
  day2.add(polyTube([[PF + 0.035, WALL_H - 0.02, zD - 0.012], [PF + 0.035, 1.17, zD - 0.012]], 0.0065, cableMat('yellow'), 6));
  const stD = compact(staple()); stD.position.set(PF - 0.002, 1.3, zD - 0.012); stD.rotation.set(0, -PI / 2, PI / 2); day2.add(stD);
  const zN = partStuds[4];
  const plate = box(0.004, 0.06, 0.038, pho(0x9da1a4, 55, 0x555555), PF - 0.002, 1.55, zN); day2.add(plate);
  day2.add(polyTube([[PF + 0.03, 1.55, partStuds[3] + 0.05], [PF + 0.03, 1.55, partStuds[5] + 0.05]], 0.0065, cableMat('white'), 6));
  const staplesD2 = [stD];
  root.add(day2);
  const proxy = (name, r, x, y, z) => { const o = dyn(name, new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), pickMat())); o.position.set(x, y, z); root.add(o); return o; };
  const picks = {
    crooked: proxy('pCrooked', 0.07, PF - 0.03, 1.12, zA),
    loop: proxy('pLoop', 0.1, PF - 0.03, 1.4, zB - 0.1),
    grounds: proxy('pGrounds', 0.07, PF - 0.07, 1.1, zC),
    goodBox: proxy('pGood', 0.08, PF - 0.02, 1.2, zD),
    plate: proxy('pPlate', 0.06, PF - 0.01, 1.55, zN),
    swBox: proxy('pSw', 0.07, 1.04, 1.22, ZF + 0.02),
  };
  const holdTarget = dyn('holdTarget', new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), pickMat())); holdTarget.position.set(PF - 0.04, 1.12, zA); root.add(holdTarget);
  const inspTag = signPlane('rough-ok', ['ROUGH ELECTRICAL', 'APPROVED'], 0.14, 0.09, { bg: '#e6f0dc', fg: '#1f4a2a', bar: '#2f7a3a', px: 120, basicMat: false });
  inspTag.position.set(PNX - 0.26, 1.42, ZF + 0.004); inspTag.visible = false; inspTag.userData.dynamic = true; root.add(inspTag);

  const state = {
    day1Before() { setRun(0); day2.visible = false; setCrooked(false); crookedG.visible = false; resetBreakers(); inspTag.visible = false; for (const p of Object.values(picks)) p.visible = true; },
    day1AfterPull() { setRun(1); },
    day1AfterPanel() { setRun(1); brks.forEach((b, i) => installAt(b, openSlots[i])); },
    day2(fixed = false, approved = false) {
      setRun(1); day2.visible = true; crookedG.visible = true; setCrooked(!fixed);
      loopG.visible = !fixed; fixedG.visible = fixed; grounds.visible = !fixed; groundsDone.visible = fixed;
      // installed breakers (20 A in the 12 AWG slots, 15 A in the 14 AWG slots)
      installAt(brks[0], openSlots[0]); installAt(brks[1], openSlots[1]); installAt(brks[2], openSlots[2]); installAt(brks[3], openSlots[3]);
      inspTag.visible = approved;
    },
    setRun,
  };
  state.day1Before();
  const stations = {
    entry: st(0.9, 0, 2.3, -0.6, -1.6, -0.1),
    lunch: st(LB.x + 0.2, 0, LB.z - 2.1, LB.x + 0.2, LB.z, -0.2),
    kitchen: st((PNX + 0.2 + BX2) / 2, 0, ZF + 1.15, (PNX + 0.2 + BX2) / 2, ZF, -0.2),
    panel: st(PNX + 0.2, 0, ZF + 1.0, PNX + 0.15, ZF, -0.28),
    dining: st(PF - 1.05, 0, (zA + zD) / 2, PF, (zA + zD) / 2, -0.3),
  };
  return {
    group: root, stations, state, tracePath, setRun, brks, breakerHome, slotPicks, openSlots, runs, installAt, picks, holdTarget, crookedG, setCrooked, inspTag,
    lunchBench: LB, PNX, ZF, PF, zA, zB, zC, zD,
    light: Object.assign({}, sky.light, { hemiIntensity: (sky.light.hemiIntensity || 1) * 0.95 }), background: sky.background, fog: sky.fog,
    update: dt => sky.update(dt),
  };
}

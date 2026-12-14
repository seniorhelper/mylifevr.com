// Builder life: the jobsite. The site trailer, and Lot 14 at every stage of the build (one shared scene group),
// with the machines and the pieces the hands-on tasks move.
import * as THREE from '../../three.js';
import { mergeByMaterial, blobShadow } from '../../kit/util.js';
import { Builder } from '../../kit/out-core.js';
import { groundMat } from '../../kit/out-tex.js';
import * as OFX from '../../kit/out-fx.js';
import { buildLot, buildStaking, buildFoundationWalls, buildDeck, buildStandingWalls, flatWall, FOOT, FRONT, BACK, PIT_Y, FTG, FWALL, DECK_Y } from './lot.js';
import { IN, T2, W4, STUD, WALL_H, board, addBoard, wallFrame, bake, concreteMat, wetConcreteMat, smoothConcreteMat, rebarMat, lumberMat, solid, glossy, glow, worldUV, signPlane } from './kit.js';

const PI = Math.PI;
export const look = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

// ============================================================ the site trailer
export function buildTrailer(ctx, pb) {
  const R = ctx.kit.room, F = ctx.kit.furniture, Pr = ctx.kit.props;
  const room = R.buildRoom({
    w: 3.2, d: 6.6, h: 2.35, floor: 'vinyl-school', walls: 'paneling', ceiling: 'flat-white', time: 'day', seed: 41, name: 'trailer', trim: 'wood',
    openings: [{ wall: 'e', type: 'window', x: -1.2, w: 1.0, h: 0.9, sill: 1.0, style: 'slider' }, { wall: 'w', type: 'window', x: 1.4, w: 1.0, h: 0.9, sill: 1.0, style: 'slider' },
      { wall: 's', type: 'door', x: 0.6, door: { style: 'steel', open: 0.15 } }],
    ceilingLights: [{ type: 'tube', x: 0, z: -1.5 }, { type: 'tube', x: 0, z: 1.5 }], baseboard: { h: 0.1, color: '#5a4a3a', style: 'cove' },
  });
  const group = new THREE.Group(); group.name = 'trailer'; group.add(room.group);
  const st = new THREE.Group();
  // plan table: folding table with a set of plans and a hard hat
  const table = F.foldingTable({ w: 1.83, d: 0.76 }); table.position.set(0, 0, -0.6); st.add(table);
  const plans = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.62), new THREE.MeshLambertMaterial({ map: plansTex(ctx) }));
  plans.rotation.x = -PI / 2; plans.rotation.z = 0.06; plans.position.set(-0.35, 0.745, -0.6); st.add(plans);
  const hh = Pr.hardHat({ color: 0xf2f0ea }); hh.position.set(0.55, 0.74, -0.75); st.add(hh);
  const sg = Pr.safetyGlasses(); sg.position.set(0.7, 0.74, -0.45); st.add(sg);
  const tm = Pr.tapeMeasure(); tm.position.set(0.35, 0.74, -0.4); st.add(tm);
  const counter = F.prepTable({ w: 1.5, d: 0.6, h: 0.9 }); counter.position.set(1.25, 0, 2.2); counter.rotation.y = -PI / 2; st.add(counter);
  const cm = Pr.coffeeMaker(); cm.position.set(1.3, 0.9, 2.5); cm.rotation.y = -PI / 2; st.add(cm);
  const mug = Pr.mug({ color: 0xb8563c }); mug.position.set(1.3, 0.9, 2.0); st.add(mug);
  const fc = F.filingCabinet({ drawers: 4 }); fc.position.set(-1.35, 0, 2.6); fc.rotation.y = PI / 2; st.add(fc);
  const desk = F.desk({ w: 1.3, d: 0.62 }); desk.position.set(-1.25, 0, -2.4); desk.rotation.y = PI / 2; st.add(desk);
  const chair = F.deskChair({ color: 'charcoal' }); chair.position.set(-0.7, 0, -2.4); chair.rotation.y = -PI / 2; st.add(chair);
  const cooler = F.waterCooler(); cooler.position.set(1.35, 0, -2.9); st.add(cooler);
  const fe = F.fireExtinguisher({ wall: true }); fe.position.set(1.0, 0.9, 3.28); fe.rotation.y = PI; st.add(fe);
  const kit = F.firstAidBox(); kit.position.set(-0.3, 1.4, 3.28); kit.rotation.y = PI; st.add(kit);
  const cork = F.corkBoard({ w: 1.0, h: 0.7 }); cork.position.set(-1.58, 1.45, 0.9); cork.rotation.y = PI / 2; st.add(cork);
  for (let i = 0; i < 3; i++) { const h = Pr.hardHat({ color: [0xe6b437, 0xf2f0ea, 0xd2652d][i] }); h.position.set(-1.5, 1.62, -0.6 + i * 0.36); h.rotation.set(0, PI / 2, -0.25); st.add(h); }
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 1.2), solid(0x5a4a3a)); rack.position.set(-1.56, 1.6, -0.24); st.add(rack);
  group.add(mergeByMaterial(st));
  // the progress board on the north wall (dynamic: its texture is redrawn as stages complete)
  const bm = pb.mesh(1.5, 0.94); bm.position.set(0, 1.7, -3.27); group.add(bm);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.58, 1.02, 0.03), solid(0x5d5f62)); frame.position.set(0, 1.7, -3.29); group.add(frame);
  // build-order cards for the quiz: small boards laid on the table (each its own mesh so it can be picked)
  const cards = BUILD_ORDER.map((s, i) => {
    const m = signPlane('order-' + s.id, [s.short], 0.28, 0.12, { px: 92, bar: '#c8962e' });
    m.rotation.x = -PI / 2 + 0.5; m.userData.dynamic = true;
    m.position.set(-0.66 + (i % 4) * 0.31 + (i >= 4 ? 0.12 : 0), 0.78, -0.86 + (i >= 4 ? 0.25 : 0));
    m.visible = false; group.add(m); return m;
  });
  const S = (x, z, tx, tz, pitch = -0.2) => ({ pos: [x, 0, z], yaw: look(x, z, tx, tz), pitch });
  return {
    group, cards,
    stations: { door: S(0.4, 2.4, 0, -2.6, -0.1), board: S(0.1, -1.4, 0, -3.3, 0.12), table: S(0.05, 0.6, 0, -0.7, -0.55) },
    light: room.lightInfo.light, background: room.lightInfo.background,
  };
}
export const BUILD_ORDER = [
  { id: 'stake', short: 'Stake and square', label: 'Stake and square the corners' },
  { id: 'dig', short: 'Excavate', label: 'Excavate to undisturbed soil' },
  { id: 'footing', short: 'Pour footings', label: 'Pour the footings' },
  { id: 'walls', short: 'Foundation walls', label: 'Foundation walls, then let them cure' },
  { id: 'deck', short: 'Sills and deck', label: 'Treated sill plates and the floor deck' },
  { id: 'frame', short: 'Frame walls', label: 'Frame and raise the walls' },
  { id: 'roof', short: 'Roof, dry in', label: 'Roof framing and dry-in' },
  { id: 'rough', short: 'Rough-ins', label: 'Rough plumbing, electric, HVAC' },
];

function plansTex(ctx) {
  return ctx.kit.tex && ctx.kit.tex.signTexture ? planCanvas() : planCanvas();
}
let _plans = null;
function planCanvas() {
  if (_plans) return _plans;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 704;
  const x = c.getContext('2d');
  x.fillStyle = '#dfe7ee'; x.fillRect(0, 0, 1024, 704);
  x.strokeStyle = '#2b4a74'; x.lineWidth = 6; x.strokeRect(150, 140, 700, 480);
  x.lineWidth = 3; x.beginPath(); x.moveTo(500, 140); x.lineTo(500, 420); x.lineTo(850, 420); x.moveTo(150, 360); x.lineTo(500, 360); x.stroke();
  x.setLineDash([10, 8]); x.beginPath(); x.moveTo(110, 140); x.lineTo(110, 620); x.moveTo(150, 660); x.lineTo(850, 660); x.stroke(); x.setLineDash([]);
  x.fillStyle = '#2b4a74'; x.font = '600 34px system-ui, sans-serif'; x.fillText('LOT 14  FOUNDATION + FIRST FLOOR', 150, 90);
  x.font = '500 26px system-ui, sans-serif'; x.fillText('39\'-4"', 455, 690); x.save(); x.translate(80, 420); x.rotate(-PI / 2); x.fillText('29\'-6"', 0, 0); x.restore();
  x.fillText('STUDS 16" O.C.', 560, 520); x.fillText('DBL TOP PLATE', 560, 560);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; _plans = t; return t;
}

// ============================================================ Lot 14
/** Everything on the lot. Returns { group, parts, setStage(stage), skies, H (handles the tasks use), update(dt, t) }. */
export function buildSite(ctx, pb) {
  const V = ctx.kit.vehicles, Pr = ctx.kit.props;
  const lot = buildLot(3), group = lot.root, P = lot.parts, H = {};
  const add = (o, name) => { o.name = name || o.name; o.visible = false; group.add(o); return o; };

  // ---- staking (week 1): batter boards and strings; the left string swings to square
  const stk = buildStaking(); add(stk.group, 'staking'); H.stake = stk;
  // orange marking-paint outline of the dig (seen in the dig scene)
  {
    const pm = new THREE.MeshBasicMaterial({ color: 0xf0682a }), g = new THREE.Group(), w = FOOT.w + 1.2 + 1.7 * 1.1, d = FOOT.d + 1.2 + 1.7 * 1.1, y = 0.085;
    for (const [cx, cz, sx, sz] of [[0, FOOT.z + d / 2, w, 0.06], [0, FOOT.z - d / 2, w, 0.06], [-w / 2, FOOT.z, 0.06, d], [w / 2, FOOT.z, 0.06, d]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.012, sz * 1 + (sx > sz ? 0.04 : 0)), pm); m.position.set(cx, y, cz); g.add(m);
    }
    H.paint = add(bake(g, 'paint-line'), 'paint-line'); H.paintRect = { w, d };
  }
  // ---- dig: the earth still in the hole (lowers as you dig) and the excavator
  {
    const b = new Builder('dig-block'), W = lot.parts.pitInfo.rim.w, D = lot.parts.pitInfo.rim.d;
    b.box(groundMat('dirt'), W, 1.76, D, 0, 0, 0, { c: [0.86, 0.8, 0.74], ao: [0.7, 1] });
    const m = b.build('dig-block'); const g = new THREE.Group(); g.add(m); g.position.set(0, -1.75, FOOT.z); g.userData.dynamic = true;
    H.digBlock = add(g, 'dig-block');
    H.setDug = f => { const k = Math.max(0.002, 1 - f); g.scale.y = k; g.visible = k > 0.003; };
  }
  let ex = null;
  if (V && V.excavator) { ex = V.excavator({ cabView: true, seed: 2 }); }
  else ex = standInExcavator();
  ex.position.set(0, 0, 4.6); ex.rotation.y = PI; add(ex, 'excavator'); H.ex = ex;
  ex.userData.setArm && ex.userData.setArm(0.42, 0.82, 0.9);
  const eye = new THREE.Vector3(); group.updateMatrixWorld(true); ex.updateMatrixWorld(true);
  if (ex.userData.anchorWorld) ex.userData.anchorWorld('operatorEye', eye); else eye.set(-0.83, 2.55, 3.8);
  H.cabEye = eye.clone();

  // ---- pour (week 2): footings (back, sides and the far half of the front already poured), the front-left run in forms
  {
    const g = new THREE.Group(), cm = concreteMat(), y = PIT_Y + FTG.t / 2, hw = FOOT.w / 2 - FWALL.t / 2, fz = FRONT - FWALL.t / 2, bz = BACK + FWALL.t / 2, L = FOOT.w + FTG.w - FWALL.t;
    const box = (w, d, x, z) => { const m = new THREE.Mesh(worldUV(new THREE.BoxGeometry(w, FTG.t, d), 'concrete-raw'), cm); m.position.set(x, y, z); g.add(m); };
    box(L, FTG.w, 0, bz); box(FTG.w, FOOT.d - FWALL.t, -hw, FOOT.z); box(FTG.w, FOOT.d - FWALL.t, hw, FOOT.z);
    box(L / 2, FTG.w, L / 4, fz);
    H.footings = add(bake(g, 'footings'), 'footings');
    H.fz = fz; H.ftgY = PIT_Y + FTG.t;
    // forms for the front-left run: 2x10 on edge both sides, stakes, two #4 bars on chairs
    const fg = new THREE.Group(), x0 = -L / 2, x1 = 0;
    for (const s of [-1, 1]) { addBoard(fg, x1 - x0 + 0.1, 'x', 0.235, T2, (x0 + x1) / 2, PIT_Y + 0.118, fz + s * (FTG.w / 2 + T2 / 2), { seed: s + 9 }); for (let x = x0 + 0.3; x < x1; x += 1.2) addBoard(fg, 0.42, 'y', 0.038, 0.038, x, PIT_Y + 0.12, fz + s * (FTG.w / 2 + T2 + 0.02), { seed: x * 9 }); }
    const rb = new THREE.CylinderGeometry(0.0064, 0.0064, x1 - x0 + 0.3, 6).rotateZ(PI / 2);
    for (const s of [-1, 1]) { const m = new THREE.Mesh(rb, rebarMat()); m.position.set((x0 + x1) / 2, PIT_Y + 0.08, fz + s * 0.15); fg.add(m); }
    for (let x = x0 + 0.5; x < x1; x += 1.0) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 0.4), solid(0x8d8b86)); c.position.set(x, PIT_Y + 0.035, fz); fg.add(c); }
    H.forms = add(bake(fg, 'forms'), 'forms');
    // concrete fill segments (scaled up as each is poured), wet then struck smooth
    H.fill = [];
    const n = 4, seg = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(seg + 0.004, FTG.t, FTG.w).translate(0, FTG.t / 2, 0), wetConcreteMat());
      m.position.set(x0 + seg * (i + 0.5), PIT_Y, fz); m.scale.y = 0.001; m.visible = false; m.userData.dynamic = true; group.add(m); H.fill.push(m);
    }
    H.pourX = H.fill.map(m => m.position.x);
    // rough surface bumps shown before screeding (one mesh, hidden after)
    const bumps = new THREE.Group();
    for (let i = 0; i < 26; i++) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 5), wetConcreteMat()); k.scale.set(1.4, 0.45, 1); k.position.set(x0 + 0.2 + i * (x1 - x0 - 0.4) / 25, PIT_Y + FTG.t + 0.01, fz + ((i * 37) % 7 - 3) * 0.035); bumps.add(k); }
    H.bumps = add(bake(bumps, 'bumps'), 'bumps');
    H.smooth = smoothConcreteMat();
    // screed board and tools on a plank (on two blocks) between the user and the footing
    const tools = {}, ty = PIT_Y + 0.42, tz = -2.75;
    const plank = new THREE.Group();
    { const m = board(2.6, T2, 0.235, { seed: 31 }); m.position.set(-3.05, ty - T2 / 2, tz); plank.add(m);
      for (const bx of [-4.1, -2.0]) { const b = new THREE.Mesh(worldUV(new THREE.BoxGeometry(0.2, ty - T2 - PIT_Y, 0.4), 'concrete-raw'), concreteMat()); b.position.set(bx, PIT_Y + (ty - T2 - PIT_Y) / 2, tz); plank.add(b); } }
    H.plank = add(bake(plank, 'tool-plank'), 'tool-plank');
    tools.vib = vibrator(); tools.vib.position.set(-3.75, ty, tz - 0.02); tools.vib.scale.setScalar(0.55);
    tools.screed = Pr.lumber({ size: '2x4', length: 1.2 }); tools.screed.position.set(-3.15, ty + 0.01, tz + 0.06); tools.screed.rotation.y = 0.12;
    tools.shovel = Pr.shovel(); tools.shovel.position.set(-2.55, ty + 0.02, tz - 0.04); tools.shovel.rotation.set(0, -0.25, PI / 2 - 0.05);
    tools.float = magFloat(); tools.float.position.set(-2.25, ty, tz + 0.04);
    tools.blanket = curingBlanket(); tools.blanket.position.set(-4.75, PIT_Y, -2.45); tools.blanket.rotation.y = 0.3;
    for (const k in tools) { tools[k].userData.dynamic = true; tools[k].userData.home = { p: tools[k].position.clone(), s: tools[k].scale.clone() }; add(tools[k], 'tool-' + k); }
    H.pourTools = tools;
    // chute stream: a thin gray cylinder from the chute tip to the footing
    const sm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1, 10, 1, true).translate(0, -0.5, 0), wetConcreteMat());
    sm.userData.dynamic = true; H.stream = add(sm, 'stream');
  }
  let mx = null;
  if (V && V.concreteMixer) mx = V.concreteMixer({ seed: 4, stripeColor: 0xb8562b });
  else mx = standInMixer();
  mx.position.set(-3.1, 0, 5.0); add(mx, 'mixer'); H.mx = mx;
  mx.userData.setChute && mx.userData.setChute(0, 0.75, 1);

  // ---- foundation walls and floor deck (week 3 on)
  H.fwalls = add(bake(buildFoundationWalls(), 'foundation-walls'), 'foundation-walls');
  H.deck = add(bake(buildDeck(), 'deck'), 'deck');

  // ---- week 4: the right side wall, framed flat on the deck (layout, nailing, raising)
  {
    const lenS = (FOOT.d - 2 * W4) / IN, px = FOOT.w / 2 - W4, pz = FRONT - W4;
    H.right = { lenS, px, pz };
    // layout: the two plates tacked side by side, wide face up, along the deck edge
    const lay = new THREE.Group(), Lm = lenS * IN;
    for (let k = 0; k < 2; k++) { const m = board(W4, T2, Lm, { seed: 70 + k }); m.position.set(5.55 - k * W4, DECK_Y + T2 / 2, pz - Lm / 2); lay.add(m); }
    H.layPlates = add(bake(lay, 'layout-plates'), 'layout-plates');
    H.layX = 5.55 - W4 / 2; H.layY = DECK_Y + T2 + 0.002;
    // the tape: a thin yellow blade with inch marks, hooked on the front end of the plates
    H.tape = add(tapeBlade(2.9), 'tape'); H.tape.position.set(5.55 + W4 / 2 + 0.006, DECK_Y + T2 + 0.003, pz); H.tape.rotation.y = PI / 2;
    const tcase = Pr.tapeMeasure(); tcase.position.set(5.6, DECK_Y + T2, pz - 2.95); tcase.rotation.y = PI / 2; tcase.userData.dynamic = true; add(tcase, 'tape-case');
    H.tapeCase = tcase;
    // pencil marks (shown as each layout mark is made): a short line across both plates with an X on the stud side
    H.marks = [];
    for (let i = 0; i < 6; i++) { const m = pencilMark(); m.position.set(H.layX, H.layY, pz - (16 * (i + 1)) * IN); m.visible = false; group.add(m); H.marks.push(m); }
    // work wall: plates on edge plus the first studs, laid out flat (the rest appears when Dee and Tommy finish)
    const studXs = [0.75, 16, 32, 48, 64, 80, 96];
    H.studX = studXs;
    const pivot = new THREE.Group(); pivot.position.set(px, DECK_Y, pz); pivot.rotation.y = PI / 2; pivot.userData.dynamic = true;
    const holder = new THREE.Group(); holder.rotation.x = -PI / 2; pivot.add(holder);
    const frame = new THREE.Group(); frame.position.z = W4 / 2; holder.add(frame);
    const bp = board(Lm, T2, W4, { seed: 80 }); bp.position.set(Lm / 2, T2 / 2, 0); frame.add(bp);
    const tp = board(Lm, T2, W4, { seed: 81 }); tp.position.set(Lm / 2, T2 + STUD + T2 / 2, 0); frame.add(tp); H.topPlate = tp; H.bottomPlate = bp;
    const tp2 = board(Lm, T2, W4, { seed: 82 }); tp2.position.set(Lm / 2, T2 + STUD + T2 * 1.5, 0); tp2.visible = false; frame.add(tp2); H.topPlate2 = tp2;
    H.workStuds = studXs.map((sx, i) => { const s = board(T2, STUD, W4, { seed: 90 + i }); s.position.set(sx * IN, T2 + STUD / 2, 0); s.userData.home = s.position.clone(); frame.add(s); return s; });
    const rest = wallFrame({ len: lenS, seed: 33, openings: [{ x0: 170, x1: 206, head: 82, sill: 36 }] });
    const restG = new THREE.Group(); for (const c of [...rest.group.children]) { if (c.position.x > 104 * IN && Math.abs(c.position.x - (rest.len / 2)) > 0.01) restG.add(c); }
    // keep only studs and opening parts beyond the first 8 ft (plates come from the work wall)
    const restM = bake(restG, 'wall-rest'); restM.visible = false; frame.add(restM); H.wallRest = restM;
    H.workWall = add(pivot, 'work-wall'); H.workFrame = frame; H.workHolder = holder;
    H.setWorkRaise = u => { holder.rotation.x = -PI / 2 * (1 - u); };
    // nail heads (sink as they are driven): two per stud end, through the plate into the stud
    H.nails = [];
    const ng = new THREE.CylinderGeometry(0.0045, 0.0045, 0.012, 8), nm = glossy(0x8a8f94, 60);
    for (const end of [1, 0]) for (const sx of studXs) for (const k of [-1, 1]) {
      const n = new THREE.Mesh(ng, nm);
      n.position.set(sx * IN, end ? T2 + STUD + T2 + 0.004 : -0.004, k * 0.02); n.userData.out = end ? 1 : -1; n.userData.y0 = n.position.y;
      n.visible = false; n.userData.dynamic = true; frame.add(n); H.nails.push(n);
    }
    H.nailAt = (i, sink) => { const n = H.nails[i]; n.visible = true; n.position.y = n.userData.y0 - n.userData.out * 0.004 * sink; };
    // stud pile on the deck
    const pile = new THREE.Group();
    for (let i = 0; i < 9; i++) { const m = board(STUD, T2, W4, { seed: 120 + i }); m.position.set(2.4 + (i % 3) * 0.1, DECK_Y + T2 * (0.5 + Math.floor(i / 3)), -6.3 + (i % 3) * 0.095 + 0.0); m.rotation.y = PI / 2 + 0.02 * (i % 2); pile.add(m); }
    H.studPile = add(bake(pile, 'stud-pile'), 'stud-pile');
    // tools on a sawhorse on the deck, by the nailing spot
    const shX = 2.0, shZ = -3.05, sh = ctx.kit.furniture && ctx.kit.furniture.sawhorse ? ctx.kit.furniture.sawhorse({ w: 0.92 }) : board(0.92, 0.7, 0.1, { seed: 3 });
    sh.position.set(shX, DECK_Y, shZ); sh.rotation.y = PI / 2; sh.userData.dynamic = true; H.sawhorse = add(sh, 'sawhorse');
    const shY = DECK_Y + 0.71;
    const ham = Pr.hammer(); ham.userData.dynamic = true; H.hammer = add(ham, 'hammer');
    const gun = Pr.nailGun({ color: 0xd8642a }); gun.userData.dynamic = true; H.gun = add(gun, 'nail-gun');
    const gl = Pr.safetyGlasses(); gl.userData.dynamic = true; H.glasses = add(gl, 'glasses');
    const hose = airHose(); H.hose = add(hose, 'hose'); hose.scale.setScalar(0.6);
    H.toolRest = () => {
      ham.rotation.set(0, 0.3, 0); ham.position.set(shX - 0.02, shY, shZ + 0.33); if (ham.parent !== group) group.add(ham);
      gl.rotation.set(0, -0.5, 0); gl.position.set(shX + 0.0, shY, shZ + 0.1);
      gun.rotation.set(0, PI / 2, 0); gun.position.set(shX, shY + 0.02, shZ - 0.12);
      hose.position.set(shX + 0.05, shY, shZ - 0.38);
    };
    H.toolRest();
    // hammer swing pivot (the wrist), hidden until the hand-nailing task
    H.hamPivot = new THREE.Group(); H.hamPivot.userData.dynamic = true; group.add(H.hamPivot);
    const level = levelProp(); H.level = add(level.group, 'level'); H.bubble = level.bubble;
    level.group.position.set(px - 0.018, DECK_Y + 1.05, pz - 0.019);
    const brace = new THREE.Group(); { const m = board(3.2, T2, W4, { seed: 140 }); brace.add(m); } brace.userData.dynamic = true; H.brace = add(brace, 'brace');
    brace.position.set(px - 1.32, DECK_Y + 0.92, pz - 1.0); brace.rotation.z = 0.6;
  }
  // ---- week 5 (day 2): three walls standing, the back wall flat on the deck; tarps; rain
  {
    const sw = buildStandingWalls(['left', 'right'], { issues: false });
    const swM = bake(sw.group, 'walls-standing'); H.wallsLR = add(swM, 'walls-standing');
    const mkFront = issues => { const g = new THREE.Group(); const f = wallFrame({ len: FOOT.w / IN, seed: 11, openings: [{ x0: 132, x1: 168, head: 82 }, { x0: 40, x1: 76, head: 82, sill: 36 }, { x0: 300, x1: 372, head: 82, sill: 36 }], studs: issues ? frontStudsIssue() : undefined, notch: issues ? { at: 112, depth: 0.55 } : null }); f.group.position.set(-FOOT.w / 2, DECK_Y, FRONT - W4 / 2); g.add(f.group); return bake(g, 'front-wall'); };
    H.frontBad = add(mkFront(true), 'front-bad');
    H.frontNotchFixed = add((() => { const g = new THREE.Group(); const f = wallFrame({ len: FOOT.w / IN, seed: 11, openings: [{ x0: 132, x1: 168, head: 82 }, { x0: 40, x1: 76, head: 82, sill: 36 }, { x0: 300, x1: 372, head: 82, sill: 36 }], studs: frontStudsIssue() }); f.group.position.set(-FOOT.w / 2, DECK_Y, FRONT - W4 / 2); g.add(f.group); return bake(g, 'front-notch-fixed'); })(), 'front-notch-fixed');
    H.frontGood = add(mkFront(false), 'front-good');
    // back wall: built flat with one run of double top plate missing
    const bw = flatWall({ len: FOOT.w / IN, x: FOOT.w / 2, z: BACK + W4, ry: PI, seed: 44, doubleTop: [[0, 180], [228, FOOT.w / IN]], openings: undefined });
    H.back = bw; add(bw.pivot, 'back-wall');
    const fix = board(48 * IN, T2, W4, { seed: 150 }); fix.position.set(204 * IN, 2 * T2 + STUD + T2 / 2, 0); fix.visible = false;
    const fixHolder = new THREE.Group(); fixHolder.position.z = W4 / 2; fixHolder.add(fix); bw.holder.add(fixHolder); H.topFix = fix;
    // the raise target sits on the wall, half way up (moves with the wall)
    const tgt = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, depthWrite: false }));
    tgt.position.set(FOOT.w / 2, 1.25, W4 + 0.01); bw.holder.add(tgt); H.raiseTarget = tgt;
    // braces standing walls (diagonal 2x4s inside), and the tarp over the lumber stack on the deck
    const bg = new THREE.Group();
    const brace = (x, z, ry) => { const g = new THREE.Group(); g.position.set(x, DECK_Y + 1.0, z); g.rotation.y = ry; const m = board(2.9, T2, W4, { seed: Math.round(x * 13 + z) }); m.rotation.z = 0.75; g.add(m); bg.add(g); };
    brace(-3.9, FRONT - W4 - 1.06, -PI / 2); brace(3.7, FRONT - W4 - 1.06, -PI / 2);
    brace(-FOOT.w / 2 + W4 + 1.06, -6.4, PI); brace(FOOT.w / 2 - W4 - 1.06, -4.6, 0);
    H.braces = add(bake(bg, 'braces'), 'braces');
    const lumberPile = new THREE.Group();
    for (let i = 0; i < 12; i++) { const m = board(3.0, T2, W4, { seed: 160 + i }); m.position.set(-1.8 + (i % 6) * 0.095, DECK_Y + T2 * (0.5 + Math.floor(i / 6)), -6.0); m.rotation.y = PI / 2; lumberPile.add(m); }
    H.deckLumber = add(bake(lumberPile, 'deck-lumber'), 'deck-lumber');
    // invisible pick proxies for the inspection walk
    const pm = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const px2 = (x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), pm); m.position.set(x, y, z); m.userData.dynamic = true; m.visible = true; group.add(m); return m; };
    const fx = i => -FOOT.w / 2 + i * IN, fzW = FRONT - W4 / 2;
    H.inspectProxies = {
      stud: px2(fx(244.5), DECK_Y + 1.15, fzW, 0.12, 1.4, 0.12),
      notch: px2(fx(112), DECK_Y + 1.15, fzW, 0.12, 1.4, 0.12),
      header: px2(fx(150), DECK_Y + 82 * IN + 0.12, fzW, 0.9, 0.26, 0.12),
      sill: px2(fx(58), DECK_Y + 0.75, fzW, 0.9, 0.3, 0.12),
      corner: px2(fx(2), DECK_Y + 1.2, fzW, 0.14, 1.4, 0.14),
      gap: px2(FOOT.w / 2 - 204 * IN, DECK_Y + 0.06, BACK + W4 + STUD + 2.5 * T2, 1.2, 0.14, 0.14),
      ends: px2(-2.5, DECK_Y + 0.06, BACK + W4 + STUD + 0.5 * T2, 1.0, 0.12, 0.16),
      bottom: px2(-1.0, DECK_Y + 0.06, BACK + W4 + T2 / 2 + 0.0, 1.6, 0.12, 0.14),
    };
    H.proxyOn = on => { for (const k in H.inspectProxies) H.inspectProxies[k].visible = on; };
    const tarp = new THREE.Mesh(tarpGeo(1.3, 3.4, 0.16), new THREE.MeshLambertMaterial({ color: 0x2f5f9e, side: THREE.DoubleSide }));
    tarp.position.set(-1.55, DECK_Y + 0.02, -6.0); tarp.userData.dynamic = true; H.tarp = add(tarp, 'tarp');
    const r = OFX.rain({ area: [26, 26], count: 700, x: 0, z: -3, seed: 5 }); r.group.visible = false; group.add(r.group); H.rain = r; r.setIntensity(0);
  }
  // ---- Maya's pickup, parked inside the gate (lunch at the tailgate)
  if (V && V.pickup) { const t = V.pickup({ color: 'graphite', rack: true, bedLoad: 'tools', seed: 6 }); t.position.set(-6.4, 0, 8.2); t.rotation.y = 0.12; H.truck = add(t, 'pickup'); }
  // ---- progress board on the lot (by the gate)
  {
    const g = new THREE.Group();
    const bm = pb.mesh(1.6, 1.0); bm.position.set(0, 1.55, 0.03); g.add(bm);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.15, 0.04), mat('plywood')); back.position.set(0, 1.55, 0); g.add(back);
    for (const s of [-1, 1]) addBoard(g, 2.3, 'y', 0.089, 0.089, s * 0.75, 1.0, -0.06, { seed: s + 3 });
    g.position.set(-0.6, 0, 8.4); g.rotation.y = 0.35; g.userData.dynamic = true; group.add(g); H.lotBoard = g;
  }
  function mat(n) { return ctx.kit.mats.mat(n); }

  // ---- stage switching (what each week of the build shows)
  const show = (o, v) => { if (o) o.visible = v; };
  const ST = {
    stake: { lawnFull: 1, dirtFlat: 1, clutter: 1, staking: 1 },
    dig: { lawnHole: 1, pit: 1, clutter: 1, staking: 1, paint: 1, digBlock: 1, ex: 1 },
    pour: { lawnHole: 1, pit: 1, clutter: 1, footings: 1, forms: 1, mx: 1, tools: 1 },
    frame: { lawnFull: 1, dirtFlat: 1, clutter: 1, fwalls: 1, deck: 1, layPlates: 1, tape: 1, workWall: 1, studPile: 1, tools2: 1 },
    storm: { lawnFull: 1, dirtFlat: 1, clutter: 1, fwalls: 1, deck: 1, wallsLR: 1, front: 1, back: 1, braces: 1, deckLumber: 1 },
    done: { lawnFull: 1, finished: 1 },
  };
  const TIME = { stake: 'morning', dig: 'morning', pour: 'overcast', frame: 'morning', storm: 'storm', done: 'golden' };
  let cur = null;
  function setStage(stage, time = TIME[stage]) {
    cur = stage; const s = ST[stage];
    for (const k of ['lawnFull', 'lawnHole', 'dirtFlat', 'pit', 'clutter', 'finished']) show(P[k], !!s[k]);
    for (const [t, sk] of Object.entries(lot.skies)) { sk.sky.dome.visible = t === time; sk.back.visible = t === time; }
    show(stk.group, !!s.staking); show(H.paint, !!s.paint); show(H.digBlock, !!s.digBlock); show(ex, !!s.ex);
    show(H.footings, !!s.footings || stage === 'frame' || stage === 'storm'); show(H.forms, !!s.forms); show(H.bumps, false); show(mx, !!s.mx); show(H.stream, false);
    for (const m of H.fill) show(m, false);
    for (const k in H.pourTools) { const t = H.pourTools[k]; show(t, !!s.tools); t.position.copy(t.userData.home.p); t.scale.copy(t.userData.home.s); }
    show(H.plank, !!s.tools);
    show(H.fwalls, !!s.fwalls); show(H.deck, !!s.deck);
    show(H.layPlates, !!s.layPlates); show(H.tape, !!s.tape); show(H.tapeCase, !!s.tape); for (const m of H.marks) show(m, false);
    show(H.studPile, !!s.studPile);
    for (const k of ['hammer', 'gun', 'glasses', 'hose', 'sawhorse']) show(H[k], !!s.tools2);
    show(H.level, false); show(H.brace, false); if (s.tools2) { H.toolRest(); for (const n of H.nails) n.visible = false; H.setWorkRaise(0); H.workHolder.rotation.x = -PI / 2; show(H.wallRest, false); }
    show(H.workWall, false);
    show(H.wallsLR, !!s.wallsLR); show(H.frontBad, !!s.front); show(H.frontNotchFixed, false); show(H.frontGood, false);
    show(H.back.pivot, !!s.back); show(H.braces, !!s.braces); show(H.deckLumber, !!s.deckLumber); show(H.tarp, false);
    show(H.rain.group, false); H.rain.setIntensity(0);
    show(H.lotBoard, stage !== 'done'); H.proxyOn(stage === 'storm'); show(H.topFix, false); H.back.setRaise(0); show(H.topPlate2, false);
    show(H.truck, stage !== 'done');
    return lot.skies[time].sky;
  }
  H.setStage = setStage;
  H.stage = () => cur;
  const upd = [];
  for (const sk of Object.values(lot.skies)) upd.push(sk.sky.update);
  return {
    group, H, setStage, lot,
    skyFor: (stage, time) => lot.skies[time || TIME[stage]].sky,
    update(dt, t) {
      for (const sk of Object.values(lot.skies)) if (sk.sky.dome.visible) sk.sky.update(dt, t);
      if (mx.visible && mx.userData.update) mx.userData.update(dt);
      if (H.rain.group.visible) H.rain.update(dt, t);
    },
  };
}
function frontStudsIssue() {
  const len = FOOT.w / IN, xs = [0.75]; for (let s = 16; s < len - 1.5; s += 16) xs.push(s); xs.push(len - 0.75);
  const i = xs.indexOf(240); if (i > 0) xs[i] = 244.5; return xs;
}

// ============================================================ small props made here
function tapeBlade(len) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#f2cf3a'; x.fillRect(0, 0, 2048, 64);
  const inches = len / IN, px = 2048 / inches;
  for (let i = 0; i <= inches; i++) {
    const X = i * px, red = i > 0 && i % 16 === 0, ft = i > 0 && i % 12 === 0;
    x.fillStyle = '#1d1d1d'; x.fillRect(X, 0, 2, ft ? 40 : i % 6 === 0 ? 26 : 16);
    if (red) { x.fillStyle = '#c3281e'; x.fillRect(X - 9, 30, 18, 30); x.fillStyle = '#ffffff'; x.font = '700 18px sans-serif'; x.textAlign = 'center'; x.fillText(String(i), X, 52); }
    else if (i % 4 === 0 && i > 0) { x.fillStyle = '#1d1d1d'; x.font = '600 15px sans-serif'; x.textAlign = 'center'; x.fillText(String(i % 12 || 12), X, 56); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.025).rotateX(-PI / 2).translate(len / 2, 0, 0), new THREE.MeshLambertMaterial({ map: t }));
  m.userData.dynamic = true; return m;
}
function pencilMark() {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0x23272b });
  const a = new THREE.Mesh(new THREE.BoxGeometry(2 * W4 + 0.01, 0.001, 0.003), m); g.add(a);
  const x1 = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.001, 0.003), m); x1.position.set(0, 0, -0.019); x1.rotation.y = 0.8; g.add(x1);
  const x2 = x1.clone(); x2.rotation.y = -0.8; g.add(x2);
  g.userData.dynamic = true; return g;
}
function levelProp() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.2, 0.07), solid(0x3a6fb0)); g.add(body);
  const vial = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.11, 0.03), new THREE.MeshLambertMaterial({ color: 0xd8f07a, emissive: 0x2a3510 }));
  vial.position.set(-0.02, 0.0, 0); g.add(vial);
  const lines = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.004, 0.032), solid(0x222222));
  for (const s of [-1, 1]) { const l = lines.clone(); l.position.set(-0.027, s * 0.018, 0); g.add(l); }
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  bubble.position.set(-0.027, 0.03, 0); g.add(bubble);
  g.userData.dynamic = true; return { group: g, bubble };
}
function magFloat() {
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.015, 0.09), glossy(0xb9bec4, 50)); p.position.y = 0.008; g.add(p);
  const h = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.035), solid(0x2b2b2b)); h.position.y = 0.045; g.add(h);
  return g;
}
function vibrator() {
  const g = new THREE.Group();
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.35, 10).rotateZ(PI / 2), glossy(0x9a9fa4, 50)); head.position.set(0.18, 0.025, 0); g.add(head);
  const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.9, 8).rotateZ(PI / 2), solid(0x222222)); hose.position.set(-0.45, 0.015, 0); g.add(hose);
  const motor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.16), solid(0xc9502a)); motor.position.set(-0.98, 0.08, 0); g.add(motor);
  return g;
}
function curingBlanket() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.5), new THREE.MeshLambertMaterial({ color: 0xd8742a })); m.position.set(0, 0.025 + i * 0.05, 0); m.rotation.y = i * 0.05; g.add(m); }
  return g;
}
function airHose() {
  const pts = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * PI * 3.2; pts.push(new THREE.Vector3(Math.cos(a) * (0.18 + i * 0.006), 0.012, Math.sin(a) * (0.18 + i * 0.006))); }
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.009, 6), solid(0xd23a2a));
  const g = new THREE.Group(); g.add(m);
  const cpl = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 8).rotateZ(PI / 2), glossy(0xc9a24a, 60)); cpl.position.set(0.36, 0.012, 0.02); g.add(cpl);
  g.userData.dynamic = true; return g;
}
function tarpGeo(w, d, h) {
  const g = new THREE.PlaneGeometry(w, d, 8, 16).rotateX(-PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (w / 2), z = p.getZ(i) / (d / 2); p.setY(i, h * (1 - Math.pow(Math.abs(x), 3)) + 0.01 * Math.sin(z * 9) - 0.02 * Math.max(0, Math.abs(x) - 0.8)); }
  g.computeVertexNormals(); return g;
}

// ============================================================ stand-ins (used only if the vehicles kit lacks a machine)
function standInExcavator() {
  const g = new THREE.Group(), y = solid(0xcc9a22), d = solid(0x2b2b2b);
  const tracks = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.9, 4.4), d); tracks.position.y = 0.45; g.add(tracks);
  const house = new THREE.Group(); house.position.y = 1.0; g.add(house);
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.1, 3.2), y); body.position.set(0, 0.55, -0.4); house.add(body);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.6, 1.3), y); cab.position.set(0.85, 1.6, 0.6); house.add(cab);
  const boom = new THREE.Group(); boom.position.set(-0.2, 0.9, 1.0); house.add(boom);
  const bm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 5.2), y); bm.position.z = 2.6; bm.rotation.x = 0.35; boom.add(bm);
  const bucket = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.8, 0.8), d); bucket.position.set(-0.2, 0.4, 5.6); house.add(bucket);
  const v = new THREE.Vector3();
  g.userData = {
    size: [2.9, 3, 9.6], parts: { house, bucket },
    setSwing(a) { house.rotation.y = a; }, setArm() {}, getArm: () => ({ boom: 0.4, stick: 0.8, bucket: 0.9 }),
    bucketTipWorld(out = v) { return bucket.getWorldPosition(out); }, anchorWorld(n, out = v) { return out.set(0.83, 2.55, 0.8).applyMatrix4(g.matrixWorld); },
  };
  g.add(blobShadow(1.6, 2.4, 0.5));
  g.name = 'excavator-stand-in'; return g;
}
function standInMixer() {
  const g = new THREE.Group(), w = solid(0xf0f0ec);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.5, 2.0), w); cab.position.set(0, 1.5, 3.8); g.add(cab);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 8.0), solid(0x2b2b2b)); frame.position.set(0, 0.8, -0.6); g.add(frame);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.7, 4.8, 16).rotateX(PI / 2 - 0.2), w); drum.position.set(0, 2.3, -1.4); g.add(drum);
  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 2.6), solid(0x8a8a8a)); chute.position.set(0, 1.2, -5.6); g.add(chute);
  const v = new THREE.Vector3();
  g.userData = { size: [2.5, 3.9, 9.9], setDrumSpin() {}, update() {}, setChute() {}, chuteTipWorld(out = v) { return out.set(0, 0.5, -6.6).applyMatrix4(g.matrixWorld); } };
  g.name = 'mixer-stand-in'; return g;
}
export { FOOT, FRONT, BACK, PIT_Y, DECK_Y, FTG, FWALL, face };

// Room 12: Mr. Kim's third-grade classroom (morning and family-night versions) and the school playground.
import * as THREE from '../../three.js';
import { preset, buildRoom } from '../../kit/room.js';
import * as F from '../../kit/furniture.js';
import * as P from '../../kit/props.js';
import * as OUT from '../../kit/outdoor.js';
import { PI, V, st, box, cyl, plane, dyn, grp, at, lam, pho, basic, paperMat, compact, mergeByMaterial, blobShadow,
  fractionTile, slotTex, morningMessageTex, worksheetTex, posterTex, labelTex } from './common.js';

// Room layout (room centered on the origin, north = -Z): 9.0 x 7.6 x 3.0, windows on the west wall, door east at z = 2.6.
export const ROOM = { w: 9.0, d: 7.6, h: 3.0 };
export const RUG = { x: -2.55, z: -2.4, w: 3.4, d: 2.6 };
export const EASEL = { x: -1.5, z: -3.3, ry: 0 };                  // lesson spot: north edge of the rug, board facing south
export const EASEL_NIGHT = { x: -0.95, z: -3.05, ry: 0.45 };            // family night: angled toward the room
export const EASEL_PARK = { x: 0.2, z: -3.4, ry: 0 };               // parked by the front wall during morning meeting
export const WALL_LEN = 0.72;                                         // the fraction wall's "1 whole" length on the easel
export const ROWS = { 1: 1.31, 2: 1.17, 3: 1.03, 4: 0.89 };           // easel row heights (centers)
const ROW_X0 = -0.72;                                                 // left end of the fraction wall on the board (board space)
// desks: four pairs per row, three rows, facing north (the whiteboard)
const PAIR_X = [-3.12, -1.36, 0.4, 2.16], ROW_Z = [0.15, 1.3, 2.45];
export const DESKS = [];
/** Which kid sits at which desk (index into DESKS). Eight desks are empty today. */
export const DESK_OF = { mateo: 10, lily: 13, zoe: 2, theo: 4, amara: 11, jamal: 1, sofia: 6, ethan: 12, hana: 15, owen: 17, nia: 19, leo: 20, grace: 22, diego: 7, ruby: 5, kai: 9 };
const NAME_AT = {}; for (const [k, i] of Object.entries(DESK_OF)) NAME_AT[i] = k[0].toUpperCase() + k.slice(1);
ROW_Z.forEach((z, r) => PAIR_X.forEach((px, c) => { for (const s of [-1, 1]) DESKS.push({ x: px + s * 0.32, z, row: r, col: c * 2 + (s > 0 ? 1 : 0) }); }));

/** Rolling double-sided whiteboard easel with a fraction wall. Board faces +Z (local). */
function buildEasel() {
  const g = new THREE.Group(); g.name = 'easel';
  const steel = pho(0x9aa0a6, 50, 0x555555), dark = lam(0x2a2b2e), white = pho(0xf4f5f2, 30, 0x222222);
  const BW = 1.6, BH = 0.9, BY = 0.55;
  g.add(box(BW, BH, 0.025, white, 0, BY + BH / 2, 0));
  for (const [w, h, x, y] of [[BW + 0.04, 0.03, 0, BY + BH + 0.015], [BW + 0.04, 0.03, 0, BY - 0.015], [0.03, BH, -BW / 2 - 0.005, BY + BH / 2], [0.03, BH, BW / 2 + 0.005, BY + BH / 2]]) g.add(box(w, h, 0.035, steel, x, y, 0));
  for (const s of [-1, 1]) {
    g.add(box(0.035, BY + BH + 0.1, 0.035, steel, s * (BW / 2 + 0.03), (BY + BH + 0.1) / 2, 0));
    g.add(box(0.05, 0.03, 0.6, steel, s * (BW / 2 + 0.03), 0.07, 0));
    for (const z of [-0.27, 0.27]) g.add(cyl(0.03, 0.03, 0.025, dark, s * (BW / 2 + 0.03), 0.03, z, 12).rotateZ(PI / 2));
  }
  g.add(box(BW * 0.7, 0.012, 0.07, steel, 0, BY - 0.035, 0.04));          // marker tray
  for (let i = 0; i < 3; i++) g.add(cyl(0.008, 0.008, 0.12, lam([0x1f1f21, 0x24497a, 0xa3241f][i]), -0.2 + i * 0.16, BY - 0.02, 0.045, 6).rotateZ(PI / 2));
  // header label written on the board
  const hdr = plane(0.5, 0.0625, basic(0xffffff, { map: labelTex('fracwall', ['Fraction Wall'], { w: 512, h: 64, bg: '#f4f5f2', fg: '#24497a', hand: true }) }), ROW_X0 + WALL_LEN / 2, BY + BH - 0.035, 0.0135);
  g.add(hdr);
  const z = 0.02;
  // the whole and the halves are already up; thirds and fourths wait in the parking area on the right
  const whole = fractionTile(1, { len: WALL_LEN }); whole.position.set(ROW_X0 + WALL_LEN / 2, ROWS[1], z); g.add(whole);
  const halves = [0, 1].map(k => { const t = fractionTile(2, { len: WALL_LEN }); t.position.set(ROW_X0 + WALL_LEN * (k + 0.5) / 2, ROWS[2], z); g.add(t); return t; });
  const slots = { 3: [], 4: [] }, loose = { 3: [], 4: [] };
  const sm = new THREE.MeshBasicMaterial({ map: slotTex(), transparent: true, depthWrite: false, toneMapped: false });
  for (const n of [3, 4]) for (let k = 0; k < n; k++) {
    const w = WALL_LEN / n - 0.004;
    const s = dyn('slot-' + n + '-' + k, new THREE.Mesh(new THREE.PlaneGeometry(w, 0.11), sm)); s.position.set(ROW_X0 + WALL_LEN * (k + 0.5) / n, ROWS[n], z + 0.003); g.add(s);
    slots[n].push(s);
    const t = fractionTile(n, { len: WALL_LEN });
    const col = n === 3 ? 0.24 : 0.56, row = [1.31, 1.17, 1.03, 0.89][k];
    t.position.set(col, row, z); g.add(t); loose[n].push(t);
  }
  return { group: g, whole, halves, slots, loose, BY, BH };
}

/** Simple wall clock-free bulletin: the class "Jobs" chart as a corkboard with name cards. */
function jobsChart() {
  const g = F.corkBoard({ w: 1.2, h: 0.9, notes: false, seed: 4 });
  const t = plane(1.0, 0.25, paperMat(labelTex('jobs', ['Class Jobs'], { w: 512, h: 128, accent: '#357f4e', hand: true })), 0, 0.28, 0.02); g.add(t);
  const r = ['Line Leader', 'Plant Helper', 'Door Holder', 'Librarian', 'Board Eraser', 'Messenger'];
  r.forEach((s, i) => { const c = plane(0.48, 0.12, paperMat(labelTex('job' + i, [s], { w: 256, h: 64, bg: ['#f2e6a8', '#cfe0c0', '#bcd3e0', '#e6c9b8', '#f2efe4', '#d9cde6'][i] })), -0.26 + (i % 2) * 0.52, 0.08 - Math.floor(i / 2) * 0.15, 0.02); g.add(c); });
  return g;
}

/**
 * The classroom. mode: 'day' (setup and lessons) or 'night' (family night: posters, snack table, welcome board).
 * Returns { group, stations, light, background, props..., spots }.
 */
export function buildClassroom({ mode = 'day' } = {}) {
  const night = mode === 'night';
  const root = new THREE.Group(); root.name = 'classroom-' + mode;
  const room = preset('classroom', { time: night ? 'dusk' : 'day', seed: night ? 13 : 12 });
  root.add(room.group);
  const S = new THREE.Group();     // statics, merged at the end
  // ---- front wall: whiteboard with the morning message, alphabet strip above it
  const msg = night
    ? ['Welcome, Families!', 'Jobs in Our Town', 'by Room 12', 'Please find your child\'s page', 'and leave a kind note!']
    : ['Good morning, Room 12!', 'Today is Tuesday.', 'Morning meeting on the rug', 'Math: fraction tiles', 'Recess at 10:15'];
  const wb = F.whiteboard({ w: 2.6, h: 1.25, texture: morningMessageTex(msg, mode) });
  room.addOn('n', wb, 0.9, 1.55); S.add(wb);
  const abc = F.wallStrip({ kind: 'alphabet', w: 6.0 }); room.addOn('n', abc, -0.2, 2.62); S.add(abc);
  const nums = F.wallStrip({ kind: 'numbers', w: 4.2 }); room.addOn('e', nums, -1.2, 2.55); S.add(nums);
  const jobs = jobsChart(); room.addOn('e', jobs, -1.4, 1.45); S.add(jobs);
  const clock = F.wallClock({ hour: night ? 6 : 7, minute: night ? 0 : 35 }); room.addOn('n', clock, 3.3, 2.3); S.add(clock);
  // "Room 12" rules poster beside the board
  const rules = plane(0.6, 0.6, paperMat(labelTex('rules', ['Room 12 Promises', 'Be kind', 'Be safe', 'Do your best', 'Listen to learn'], { w: 512, h: 512, accent: '#357f4e' })));
  room.addOn('n', rules, -1.25, 1.5); S.add(rules);
  // ---- rug, easel, and a teacher stool by the rug
  const rug = F.classroomRug({ w: RUG.w, d: RUG.d }); at(rug, RUG.x, 0, RUG.z); S.add(rug);
  const easel = buildEasel();
  { const E = night ? EASEL_NIGHT : EASEL; easel.group.position.set(E.x, 0, E.z); easel.group.rotation.y = E.ry; }
  root.add(easel.group);                                   // kept separate: tiles move
  const bookbin = F.lowBookshelf({ w: 1.2, seed: 3 }); at(bookbin, -4.27 + 0.16, 0, 0.75, PI / 2); S.add(bookbin);
  const plant = F.plant({ kind: 'pothos', seed: 2 }); at(plant, -4.12, 0.92, 1.12); S.add(plant);
  // ---- teacher desk in the northeast corner, facing the room
  const td = F.teacherDesk({ w: 1.5 }); at(td, 3.35, 0, -2.55, PI); S.add(td);
  const tchair = F.officeChair({ color: 'charcoal' }); at(tchair, 3.35, 0, -3.25, 0); S.add(tchair);
  const tY = 0.74;
  const mug = P.mug({ color: 0x357f4e }); at(mug, 3.85, tY, -2.4); S.add(mug);
  const pc = P.pencilCup({ seed: 5 }); at(pc, 2.85, tY, -2.75); S.add(pc);
  const stack = P.paperStack({ seed: 3 }); at(stack, 3.2, tY, -2.4, 0.2); S.add(stack);
  const pic = F.wallArt({ kind: 'photo1', w: 0.32, seed: 9 }); pic.rotation.x = -0.2; at(pic, 3.95, tY + 0.12, -2.8, PI + 0.3); S.add(pic);
  // ---- student desks (24) with worksheets and pencil boxes
  const deskCol = [0x3f6a8f, 0x3f6a8f, 0x4f7a5a];
  DESKS.forEach((d, i) => { const s = F.studentDesk({ color: deskCol[d.row], seed: i }); at(s, d.x, 0, d.z); S.add(s); });
  const sheets = [];
  DESKS.forEach((d, i) => {
    if (night) return;
    const pb = box(0.2, 0.05, 0.08, lam([0x2c4a73, 0xa3241f, 0xd9a514, 0x35583f, 0x7a5a94][i % 5]), d.x + 0.19, 0.625, d.z - 0.37); S.add(pb);
  });
  // ---- back wall: cubbies, low bookshelves; reading corner sign
  for (const [x, seed] of [[-3.55, 4], [-2.3, 6], [-1.05, 8]]) { const c = F.cubbies({ cols: 4, rows: 3, seed }); at(c, x, 0, 3.8 - 0.17, PI); S.add(c); }
  for (const [x, seed] of [[0.45, 5], [1.7, 7]]) { const b = F.lowBookshelf({ w: 1.2, seed, fill: 1 }); at(b, x, 0, 3.8 - 0.16, PI); S.add(b); }
  const bin = F.bin({ kind: 'trash' }); at(bin, 2.75, 0, 3.4); S.add(bin);
  // window sill: plants and a class pet-free terrarium of bean sprouts in cups
  for (let i = 0; i < 6; i++) { const cup = cyl(0.035, 0.028, 0.08, lam(0xf2efe6), -4.36, 0.94, -3.2 + i * 0.22, 10); S.add(cup); S.add(cyl(0.004, 0.004, 0.06 + (i % 3) * 0.03, lam(0x5f8a45), -4.36, 1.0 + (i % 3) * 0.015, -3.2 + i * 0.22, 4)); }
  // posters: kids' "Jobs in Our Town" pages on the south wall above the cubbies (night) or the start of them (day)
  const nPost = night ? 12 : 4;
  for (let i = 0; i < nPost; i++) {
    const p = plane(0.42, 0.84, paperMat(posterTex(i)));
    const wall = i < 8 ? 's' : 'e';
    if (wall === 's') room.addOn('s', p, -3.6 + i * 0.95 * (night ? 1 : 1.9), 1.85);
    else room.addOn('e', p, -0.45 + (i - 8) * 0.5, 1.45);
    S.add(p);
  }
  const banner = plane(2.4, 0.3, paperMat(labelTex('banner', ['Jobs in Our Town'], { w: 1024, h: 128, bg: '#f2e6a8', fg: '#7a3a1f', hand: true })));
  room.addOn('s', banner, night ? -0.3 : -1.4, 2.5); S.add(banner);
  const spots = {};
  if (night) {
    // snack table by the door, chairs pulled into a row for families
    const ft = F.foldingTable({ w: 1.83 }); at(ft, 3.6, 0, 1.4, PI / 2); S.add(ft);
    const cloth = box(0.8, 0.005, 1.9, lam(0xe8e2d2), 3.6, 0.745, 1.4); S.add(cloth);
    for (let i = 0; i < 6; i++) { const pl = P.plate({ color: 0xf2efe6, r: 0.1 }); at(pl, 3.45 + (i % 2) * 0.32, 0.748, 0.75 + Math.floor(i / 2) * 0.55); S.add(pl); }
    for (let i = 0; i < 8; i++) { const c = P.paperCup({ lid: false }); at(c, 3.85, 0.748, 0.7 + i * 0.12); S.add(c); }
    const jug = P.milkJug(); at(jug, 3.8, 0.748, 2.05); S.add(jug);
    // a family-night sign-in clipboard and name tags
    const cb = P.clipboard(); at(cb, 3.35, 0.75, 2.0, 0.3); S.add(cb);
    // a music-stand lectern for your talking points (cards are separate: they get selected)
    const L = { x: 0.55, z: -2.05 }, steel = pho(0x2a2c30, 40, 0x333333);
    S.add(cyl(0.02, 0.02, 1.0, steel, L.x, 0.5, L.z, 8)); S.add(cyl(0.2, 0.22, 0.02, steel, L.x, 0.01, L.z, 16));
    const desk = box(0.56, 0.012, 0.36, steel); desk.position.set(L.x, 1.04, L.z); desk.rotation.x = -0.45; S.add(desk);
    const tp = ['Hook: a question for families', 'Goal: what we learned', 'Show: three kids\' pages', 'Wrap up: thank you!'];
    spots.talk = [];
    const order = [2, 0, 3, 1];
    order.forEach((idx, k) => {
      const c = dyn('talk-' + idx, plane(0.24, 0.12, paperMat(labelTex('talk' + idx, tp[idx].split(': '), { w: 256, h: 128, accent: '#357f4e', hand: true }))));
      const u = k < 2 ? 0.075 : -0.075;                    // along the slope (+ = far edge, higher)
      c.position.set(L.x - 0.13 + (k % 2) * 0.26, 1.04 + u * Math.sin(0.45) + 0.008 * Math.cos(0.45), L.z + u * Math.cos(0.45) - 0.008 * Math.sin(0.45));
      c.rotation.set(PI / 2 - 0.45, PI, 0); root.add(c); spots.talk[idx] = c;
    });
  } else {
    // morning: a supply cart with the things to set out
    const cartTop = 0.86;
    const cart = F.rollingCart({ w: 0.8, d: 0.5, h: cartTop }); at(cart, 1.2, 0, -1.3, 0.4); S.add(cart);
    spots.cart = [1.2, cartTop, -1.3, 0.4];
  }
  // ---- worksheets for the "you do" practice (dynamic: shown during practice only)
  const work = new THREE.Group(); work.name = 'worksheets'; work.userData.dynamic = true; work.visible = false;
  if (!night) DESKS.forEach((d, i) => {
    if (!NAME_AT[i]) return;
    const kind = i === 10 ? 'blank' : i === 13 ? 'back' : 'work';
    const m = plane(0.2, 0.4, paperMat(worksheetTex(kind, i, NAME_AT[i])), d.x - 0.05, 0.626, d.z - 0.12); m.rotation.x = -PI / 2; m.rotation.z = (i % 3 - 1) * 0.08; work.add(m);
    sheets.push(m);
  });
  root.add(work);
  root.add(mergeByMaterial(S));
  // stations (user's feet). Eyes at about 1.6 m.
  const stations = night ? {
    front: st(1.6, -2.15, 0.6, 1.4, -0.12),
    present: st(0.3, -2.75, 0.2, 1.0, -0.2),
    kids: st(1.7, -1.9, -1.6, -0.9, -0.15),
    easel: st(0.35, -1.55, -0.95, -2.95, -0.28),
    walk: st(2.6, -0.55, -0.6, 2.2, -0.15),
  } : {
    door: st(2.9, 1.6, -0.6, -1.2, -0.12),
    setup: st(1.95, -0.3, -0.2, -2.7, -0.22),
    rug: st(-0.45, -2.3, -2.6, -2.3, -0.42),
    easel: st(-0.35, -2.0, -1.75, -2.85, -0.3),
    desks: st(0.0, -1.05, -0.45, 2.0, -0.3),
    mateo: st(-2.3, 0.55, DESKS[10].x, DESKS[10].z + 0.27, -0.42),
    lily: st(1.32, 0.55, DESKS[13].x, DESKS[13].z + 0.27, -0.42),
    afterschool: st(1.2, 0.6, 3.6, 2.4, -0.1),
  };
  return { group: room ? root : root, room, stations, easel, work, sheets, spots, desks: DESKS,
    light: room.lightInfo.light, background: room.lightInfo.background };
}

/** The school playground at mid-morning recess. Four-square court center and a red playground ball. */
export function buildPlayground() {
  const env = OUT.playground({ time: 'morning', seed: 7 });
  const root = env.group;
  // four-square court (from the kit layout: court painted at (-2, 6), 8 x 4 m; four-square on its left half)
  const court = { x: -3.96, z: 6.0, s: 3.6 };
  const ballMat = pho(0xb83a30, 30, 0x332222);
  const ball = dyn('ball', new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 12), ballMat));
  ball.position.set(court.x + 0.35, 0.11, court.z + 0.25); root.add(ball);
  const shadow = blobShadow(0.12, 0.12, 0.3); shadow.position.set(court.x + 0.35, 0.02, court.z + 0.25); root.add(shadow);
  const stations = {
    court: st(-1.4, 3.3, -3.9, 5.6, -0.12),
    side: st(-1.0, 4.4, -3.6, 4.6, -0.15),
  };
  return { group: root, env, court, ball, stations, light: env.light, background: env.background, fog: env.fog, update: env.update };
}

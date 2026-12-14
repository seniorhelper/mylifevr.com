// Electrician life: the three evening places. A neighborhood basketball court at dusk, the trade school classroom
// for the master's prep class at night, and a small bistro for date night.
import * as THREE from '../../three.js';
import { mergeByMaterial } from '../../kit/util.js';
import * as OUT from '../../kit/outdoor.js';
import { PI, V, st, box, cyl, grp, dyn, lam, pho, compact, stat, signPlane, look } from './common.js';

// ======================================================================= court
export function buildCourt(ctx) {
  const F = ctx.kit.furniture, Vh = ctx.kit.vehicles;
  const time = 'dusk';
  const sky = OUT.sky({ time, seed: 12 });
  const root = new THREE.Group(); root.name = 'court'; root.add(sky.dome);
  const s = new THREE.Group();
  s.add(OUT.ground({ size: 120, type: 'lawn', seed: 3, horizon: 420, y: -0.01 }));
  s.add(OUT.ground({ size: [15.5, 15], type: 'asphalt', seed: 4, y: 0.0 }));
  const b = new OUT.Builder('court');
  OUT.hoopInto(b, 0, -6.4, { ry: 0 });
  OUT.courtPaintInto(b, 0, 3.5, {});
  OUT.benchInto(b, -6.6, -1, { ry: PI / 2 }); OUT.benchInto(b, -6.6, 2, { ry: PI / 2 });
  OUT.trashCanInto(b, -6.6, 4.3, { color: 0x2c4a3a });
  for (const [x, z] of [[-7.4, -7.2], [7.4, -7.2], [7.4, 6.8]]) OUT.streetlightInto(b, x, z, { lit: true, height: 6, arm: 0.8, ry: x > 0 ? -PI / 2 : PI / 2 });
  OUT.treeInto(b, -12, -10, { species: 'oak', seed: 2 }); OUT.treeInto(b, 11, -12, { species: 'maple', seed: 3 }); OUT.treeInto(b, 13, 4, { species: 'oak', seed: 5 }); OUT.treeInto(b, -12, 8, { species: 'maple', seed: 7 });
  s.add(b.build('court'));
  // free-throw line + key paint (simple painted quads)
  const paint = lam(0xe8e4da);
  s.add(box(3.66, 0.004, 0.05, paint, 0, 0.006, -6.4 + 1.22 + 4.57 - 1.22));
  for (const x of [-1.83, 1.83]) s.add(box(0.05, 0.004, 4.57, paint, x, 0.006, -6.4 + 0.0 + 4.57 / 2 + 0.0));
  s.add(OUT.fence({ type: 'chain-link', points: [[-7.8, -7.6], [7.8, -7.6], [7.8, 7.6]], height: 3.0, seed: 5 }));
  s.add(OUT.backdrop({ type: 'suburb-treeline', time, seed: 6 }));
  if (Vh && Vh.parkedCars) { const row = Vh.parkedCars({ count: 4, seed: 9, gaps: [1] }); row.position.set(-2, 0, 12.5); row.rotation.y = PI; s.add(row); }
  const gb = grp('gymbag', box(0.55, 0.26, 0.28, lam(0x2b3a55), 0, 0.13, 0)); gb.position.set(-6.3, 0.45, 1.3); s.add(gb);
  const wb = ctx.kit.props.waterBottle ? ctx.kit.props.waterBottle({}) : null; if (wb) { wb.position.set(-6.4, 0.45, 0.6); s.add(wb); }
  root.add(mergeByMaterial(s));
  // the ball (dynamic): held at chest height in front of you, arcs to the rim on a make
  const ball = F.basketball(); ball.userData.dynamic = true; root.add(ball);
  const ftZ = -6.4 + 4.57;                      // free-throw line (4.57 m from the backboard)
  const rim = V(0, 3.05, -6.4 + 0.3);
  const hand = V(0.26, 1.16, ftZ - 0.45);
  ball.position.copy(hand);
  const stations = { line: st(0, 0, ftZ + 0.55, 0, -6.1, -0.06), side: st(-4.2, 0, 2.6, -1.2, -1.5, -0.05) };
  return {
    group: root, stations, ball, rim, hand, ftZ,
    light: Object.assign({}, sky.light), background: sky.background, fog: sky.fog, update: dt => sky.update(dt),
  };
}

// ======================================================================= classroom (night)
const CARDS = [
  'Site walk with the builder',
  'Mark the box locations',
  'Drill studs, pull cable',
  'Make up the boxes',
  'Rough inspection',
  'Trim-out: devices and fixtures',
];
// two lines per card, so the letters stay big enough to read from the front row
const CARD_LINES = [['Site walk', 'with the builder'], ['Mark the', 'box locations'], ['Drill studs,', 'pull cable'], ['Make up', 'the boxes'], ['Rough', 'inspection'], ['Trim-out:', 'devices, fixtures']];
export function buildClassroom(ctx) {
  const R = ctx.kit.room, F = ctx.kit.furniture, Pr = ctx.kit.props;
  const room = R.preset('classroom', { time: 'night', seed: 61 });
  const root = new THREE.Group(); root.name = 'classroom'; root.add(room.group);
  const s = new THREE.Group();
  // rows of desks facing the whiteboard on the north wall (z = -3.8)
  const desks = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    const d = F.studentDesk({ chair: true, top: 'maple' }); const x = -2.4 + c * 1.6, z = -0.6 + r * 1.45;
    d.position.set(x, 0, z); d.rotation.y = 0; s.add(d); desks.push([x, z]);
  }
  const td = F.teacherDesk({ w: 1.5, monitor: false }); td.position.set(-2.7, 0, -2.6); td.rotation.y = PI * 0.08; s.add(td);
  const wbd = F.whiteboard({ w: 2.8, h: 1.2 }); wbd.position.set(0.3, 0.92, -3.8 + 0.002); s.add(wbd);
  // course banner and code books on the desks
  const ban = signPlane('class-banner', ['Master Electrician Exam Prep', 'Mondays 6:30 - 9:00 PM   Room 112'], 1.9, 0.32, { bg: '#f3efe2', fg: '#1d2833', bar: '#9c7a12', px: 92, basicMat: false });
  ban.position.set(0.3, 2.42, -3.8 + 0.01); s.add(ban);
  const CB = 0x2c5a8a;
  for (const [x, z] of desks.slice(0, 7)) { const bk = Pr.book({ color: CB, w: 0.21, d: 0.27, t: 0.05 }); bk.position.set(x + 0.05, 0.72, z - 0.15); bk.rotation.y = 0.2; s.add(bk); }
  const mug = Pr.mug({ color: 0x9c7a12 }); mug.position.set(-2.4, 0.75, -2.7); s.add(mug);
  root.add(mergeByMaterial(s));
  // the order-it cards stuck on the board (dynamic: they move when shuffled)
  const cards = CARDS.map((t, i) => {
    void t;
    const c = signPlane('class-card-' + i, CARD_LINES[i], 0.62, 0.23, { bg: '#fffdf4', fg: '#1d2833', bar: '#9c7a12', px: 120, basicMat: false });
    // the order number, shown once the card is picked in the right place
    const badge = signPlane('class-badge-' + i, [String(i + 1)], 0.1, 0.1, { bg: '#2f6a3a', fg: '#ffffff', bar: null, px: 700, basicMat: false });
    badge.position.set(-0.27, 0.08, 0.004); badge.visible = false; c.add(badge); c.userData.badge = badge;
    const g = dyn('card' + i, c); g.userData.badge = badge; root.add(g); return g;
  });
  // two rows of cards in the lower part of the board (12 to 35 degrees below eye level from the front of the room)
  const slots = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) slots.push(V(0.3 - 0.85 + c * 0.85, 1.1 - r * 0.29, -3.8 + 0.06));
  cards.forEach((g, i) => g.position.copy(slots[i]));
  const stations = { board: st(0.3, 0, -2.05, 0.3, -3.8, -0.14), seat: st(2.4, 0, 1.9, 0.1, -3.6, -0.1) };
  return { group: root, stations, cards, cardText: CARDS, slots, desks, light: room.lightInfo.light, background: room.lightInfo.background };
}

// ======================================================================= bistro (date night)
export function buildBistro(ctx) {
  const R = ctx.kit.room, F = ctx.kit.furniture, Pr = ctx.kit.props;
  const room = R.preset('dining-room', { time: 'dusk', seed: 71 });
  const root = new THREE.Group(); root.name = 'bistro'; root.add(room.group);
  const s = new THREE.Group();
  const tables = [];
  for (const [x, z, ry] of [[-1.2, -0.6, 0], [1.4, -1.4, 0], [-3.1, 1.3, 0], [2.6, 1.6, 0], [0.4, 2.2, 0], [-3.2, -2.2, 0]]) {
    const t = F.twoTop({ wood: 'walnut', cloth: true, chairs: true }); t.position.set(x, 0, z); t.rotation.y = ry; s.add(t); tables.push([x, z]);
  }
  for (const [x, z] of tables) { const g = Pr.wineGlass(); g.position.set(x + 0.18, 0.765, z - 0.12); s.add(g); const g2 = Pr.wineGlass(); g2.position.set(x - 0.16, 0.765, z + 0.14); s.add(g2); }
  const pl = F.plant ? F.plant({ kind: 'fiddle', seed: 4 }) : null; if (pl) { pl.position.set(4.3, 0, -3.2); s.add(pl); }
  const host = F.receptionDesk ? F.receptionDesk({ w: 1.2 }) : null; if (host) { host.position.set(3.6, 0, 3.0); host.rotation.y = PI; s.add(host); }
  root.add(mergeByMaterial(s));
  const T = tables[0];
  const stations = { table: st(T[0] + 0.78, 0, T[1] + 0.95, T[0] + 0.75, T[1] - 1.0, -0.22) };
  return { group: root, stations, T, tables, light: room.lightInfo.light, background: room.lightInfo.background };
}

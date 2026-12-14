// Cedar Hollow Animal Clinic (fictional): the lobby, an exam room and the treatment room.
import * as THREE from '../../three.js';
import { mergeByMaterial } from '../../kit/util.js';
import { buildRoom } from '../../kit/room.js';
import { signTexture } from '../../kit/tex.js';
import * as F from '../../kit/furniture.js';
import * as P from '../../kit/props.js';
import { PI, V, box, cyl, lam, pho, basic, st, dyn, compact, movable, canvasPlane, font, speckle, pickBox,
  vial, syringePack, sharpsBin, prepTray, scaler, ophthalmoscope, treatCup } from './common.js';
import { xrayTexture, XRAY_REGIONS } from './xray.js';

const signMesh = (text, wm, hm, opts) => {
  const t = signTexture(text, opts);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(wm, hm), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  return m;
};
/** Paper poster (Lambert, lit by the room). */
const poster = (key, wm, hm, draw) => canvasPlane(key, wm, hm, 256, 512, draw);

// =================================================================== lobby
export function buildLobby({ time = 'day' } = {}) {
  const root = new THREE.Group(); root.name = 'lobby-' + time;
  const W = 6.4, D = 5.6;
  const room = buildRoom({
    w: W, d: D, h: 2.8, floor: 'tile-floor', walls: { all: 'paint:#e4e6dc', n: { surface: 'paint:#c9d6cc' } },
    wainscot: { surface: 'beadboard-sage', h: 0.95, walls: ['e', 'w'] }, ceiling: 'drop', trim: 'wood', time, seed: 41, viewKind: 'suburb',
    baseboard: { style: 'cove', color: '#6a6c64' },
    openings: [
      { wall: 's', type: 'door', x: 1.9, w: 1.0, door: { style: 'glass', swing: 'in-right' } },
      { wall: 's', type: 'picture-window', x: -1.1, w: 2.8, h: 1.5, sill: 0.7, panes: 2 },
      { wall: 'n', type: 'door', x: 2.35, door: { style: 'flush-lite', swing: 'in-left', open: 0.25 } },
    ],
    ceilingLights: [{ type: 'troffer', x: -1.5, z: -1.2 }, { type: 'troffer', x: 1.5, z: -1.2 }, { type: 'troffer', x: -1.5, z: 1.2 }, { type: 'troffer', x: 1.5, z: 1.2 }],
  });
  root.add(room.group);
  const S = new THREE.Group();
  const set = F.waitingRoomSet({ w: 5.4, d: 4.8, seed: 5, walls: false, chairColor: 'blue' });
  set.group.position.set(-0.2, 0, -0.1); S.add(set.group);
  const items = set.group.userData.items;
  // clinic name over the reception desk, hours card, posters and a pet scale by the door
  const sign = signMesh('Cedar Hollow\nAnimal Clinic', 1.6, 0.4, { style: 'brass', w: 1024, h: 256, sub: null });
  sign.position.set(-1.6, 2.0, -D / 2 + 0.012); S.add(sign);
  const hours = poster('hours', 0.36, 0.5, (c, w, h) => { c.fillStyle = '#f4f1e8'; c.fillRect(0, 0, w, h); speckle(c, w, h, 3, 300, 0.08); c.fillStyle = '#3d5a4a'; c.fillRect(0, 0, w, 70); c.fillStyle = '#f4f1e8'; c.font = font(34); c.textAlign = 'center'; c.fillText('HOURS', w / 2, 48); c.fillStyle = '#2b3440'; c.font = font(24, 600); ['Mon-Fri', '8 AM - 6 PM', '', 'Saturday', '9 AM - 1 PM'].forEach((t, i) => c.fillText(t, w / 2, 130 + i * 50)); });
  hours.position.set(0.3, 1.55, -D / 2 + 0.012); S.add(hours);
  const vax = poster('vax-poster', 0.5, 0.7, (c, w, h) => { c.fillStyle = '#eef1ec'; c.fillRect(0, 0, w, h); c.fillStyle = '#7a68a8'; c.fillRect(0, 0, w, 90); c.fillStyle = '#fff'; c.font = font(30); c.textAlign = 'center'; c.fillText('Puppy and', w / 2, 40); c.fillText('kitten visits', w / 2, 76); c.fillStyle = '#2b3440'; c.font = font(22, 600); ['Wellness exam', 'Vaccines', 'Diet questions', 'Dental check'].forEach((t, i) => c.fillText(t, w / 2, 150 + i * 60)); c.fillStyle = '#c8b98f'; c.beginPath(); c.arc(w / 2, h - 70, 40, 0, 7); c.fill(); for (const [dx, dy] of [[-38, -52], [-14, -68], [14, -68], [38, -52]]) { c.beginPath(); c.arc(w / 2 + dx, h - 70 + dy, 14, 0, 7); c.fill(); } });
  vax.rotation.y = -PI / 2; vax.position.set(W / 2 - 0.012, 1.5, -1.4); S.add(vax);
  const art = F.wallArt({ kind: 'land3', w: 1.1, frame: 'wood' }); art.position.set(1.1, 1.65, -D / 2 + 0.01); S.add(art);
  const art2 = F.wallArt({ kind: 'photo2', w: 0.5, frame: 'white' }); art2.rotation.y = PI / 2; art2.position.set(-W / 2 + 0.01, 1.6, 0.8); S.add(art2);
  // floor scale for dogs: a low platform with a readout on a post
  const scale = new THREE.Group();
  scale.add(box(0.9, 0.06, 0.6, pho(0x4a4f55, 20, 0x333333), 0, 0.03, 0), box(0.86, 0.006, 0.56, lam(0x2c2f33), 0, 0.063, 0));
  scale.add(cyl(0.02, 0.02, 0.9, pho(0xc0c4c8, 60, 0x777777), 0.38, 0.5, -0.25, 8), box(0.16, 0.1, 0.05, pho(0xe6e6e2, 40, 0x666666), 0.38, 0.98, -0.25));
  scale.add(box(0.11, 0.04, 0.005, basic(0x9fd8a8), 0.38, 0.99, -0.222));
  scale.position.set(2.1, 0, -1.8); S.add(scale);
  // treat jar and pamphlets on the reception counter
  const rd = items.reception;
  const rdTop = rd.position.clone().add(set.group.position);
  const jar = cyl(0.07, 0.07, 0.18, pho(0xe9f0f2, 90, 0x888888, { transparent: true, opacity: 0.55 }), rdTop.x + 0.65, 1.08 + 0.09, rdTop.z + 0.22, 16); S.add(jar);
  S.add(cyl(0.06, 0.06, 0.1, lam(0x8a5a32), rdTop.x + 0.65, 1.08 + 0.05, rdTop.z + 0.22, 12));
  const pam = P.paperStack({ seed: 4 }); pam.position.set(rdTop.x - 0.55, 1.08, rdTop.z + 0.25); S.add(pam);
  // a water bowl for visiting dogs, a leash rack by the door
  const wb = P.petBowl({ food: false }); wb.position.set(1.2, 0, 1.9); S.add(wb);
  const rack = F.coatRack({ wood: 'oak' }); rack.position.set(W / 2 - 0.4, 0, D / 2 - 0.5); S.add(rack);
  root.add(mergeByMaterial(S));
  const seat = n => { const s = set.stations['seat' + n]; return [s.pos[0] + set.group.position.x, s.pos[2] + set.group.position.z]; };
  const recv = set.stations.receptionist;
  const chB = items.chairsB.position.clone().add(set.group.position);
  const stations = {
    door: st(1.3, 1.6, -0.9, -1.4, -0.12),
    desk: st(-0.69, 1.45, -1.9, -1.9, -0.12),
    waiting: st(0.3, 1.0, 2.4, -0.6, -0.15),
  };
  return { group: root, room, set, stations, seat, recv: [recv.pos[0] + set.group.position.x, recv.pos[2] + set.group.position.z, recv.yaw],
    recvStand: [rdTop.x + 1.05, rdTop.z + 0.5], techStand: [rdTop.x - 0.75, rdTop.z + 0.95],
    chairsB: chB, scalePos: [2.1, -1.8], light: room.lightInfo.light, background: room.lightInfo.background, W, D };
}

// =================================================================== exam room
export function buildExam() {
  const root = new THREE.Group(); root.name = 'exam';
  const room = buildRoom({
    w: 3.4, d: 3.2, h: 2.75, floor: 'vinyl-hospital', walls: { all: 'paint:#e5e2d8', n: { surface: 'paint:#d3dccf' } }, ceiling: 'drop', trim: 'wood', seed: 43,
    baseboard: { style: 'cove', color: '#6a6c6a' },
    openings: [{ wall: 's', type: 'door', x: 1.1, door: { style: 'flush', swing: 'in-right' } }, { wall: 'n', type: 'window', x: -0.7, w: 0.9, h: 1.1, sill: 1.1, style: 'slider' }],
    ceilingLights: [{ type: 'troffer', x: 0, z: 0, rot: true }],
  });
  root.add(room.group);
  const S = new THREE.Group();
  // the exam table: steel top with a built-in scale readout (vet table from the furniture kit)
  const table = F.vetTable({ w: 1.15, d: 0.6, h: 0.9 }); table.position.set(-0.15, 0, -0.25); S.add(table);
  const TOP = 0.9 + 0.016;
  // counter with sink along the east wall, wall cabinet, sharps on the wall, glove boxes
  const kr = F.kitchenRun({ length: 2.4, sink: false, stove: false, fridge: false, dishwasher: false, hood: false, cabinet: 0xe8e6df, counter: 'laminate', upper: true, microwave: false, seed: 44 });
  kr.rotation.y = -PI / 2; kr.position.set(1.7 - 0.33, 0, -0.2); S.add(kr);
  const gh = F.gloveHolder({ n: 3 }); gh.rotation.y = -PI / 2; gh.position.set(1.69, 1.3, 1.05); S.add(gh);
  const sh = F.sharpsUnit(); sh.rotation.y = -PI / 2; sh.position.set(1.69, 1.25, -1.35); S.add(sh);
  const stool = F.rollingStool({ color: 'black' }); stool.position.set(-1.25, 0, 0.6); S.add(stool);
  const chair = F.diningChair({ wood: 'maple' }); chair.position.set(-1.35, 0, -1.2); chair.rotation.y = PI / 2 + 0.3; S.add(chair);
  const poster1 = poster('teeth-poster', 0.5, 0.7, (c, w, h) => { c.fillStyle = '#f2f0ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#3d6a7a'; c.fillRect(0, 0, w, 80); c.fillStyle = '#fff'; c.font = font(30); c.textAlign = 'center'; c.fillText('A healthy', w / 2, 36); c.fillText('mouth', w / 2, 70); c.fillStyle = '#e8e2d6'; for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(40 + i * 23, 200); c.lineTo(51 + i * 23, 260 + (i === 1 || i === 6 ? 30 : 0)); c.lineTo(62 + i * 23, 200); c.fill(); } c.fillStyle = '#d6a0a0'; c.fillRect(30, 170, 196, 32); c.fillStyle = '#2b3440'; c.font = font(20, 600); ['Brush a little every day', 'Check gums each month', 'Yearly dental exam'].forEach((t, i) => c.fillText(t, w / 2, 340 + i * 44)); });
  poster1.rotation.y = PI / 2; poster1.position.set(-1.69, 1.5, -0.3); S.add(poster1);
  const art = F.wallArt({ kind: 'botan', w: 0.4, frame: 'wood' }); art.position.set(0.55, 1.6, -1.59); S.add(art);
  const pc = P.petCarrier(); pc.position.set(-1.25, 0, -0.55); pc.rotation.y = 0.5; S.add(pc);
  root.add(mergeByMaterial(S));
  // ---- the exam tools: a small tray on the table's near corner and things on the counter edge
  const tools = {};
  const cart = F.rollingCart({ w: 0.6, d: 0.42, h: 0.86 }); cart.position.set(0.72, 0, 0.05); cart.rotation.y = -PI / 2; root.add(mergeByMaterial(grpOf(cart)));
  const CT = V(0.72, 0.89, 0.05);
  tools.thermo = movable('thermometer', P.thermometer()); tools.thermo.position.set(CT.x - 0.08, CT.y, CT.z + 0.2); tools.thermo.rotation.y = 0.3;
  tools.ophth = ophthalmoscope(); tools.ophth.position.set(CT.x - 0.02, CT.y, CT.z + 0.07);
  tools.oto = movable('otoscope', P.otoscope()); tools.oto.position.set(CT.x - 0.06, CT.y, CT.z - 0.06);
  tools.steth = movable('stethoscope', P.stethoscope()); tools.steth.position.set(CT.x + 0.04, CT.y, CT.z - 0.2); tools.steth.rotation.y = -0.4;
  tools.treats = treatCup(); tools.treats.position.set(CT.x + 0.12, CT.y, CT.z + 0.2);
  for (const k in tools) root.add(tools[k]);
  // scale readout pick volume (on the table's front edge, where the kit draws its little LCD)
  const lcd = pickBox('scaleReadout', 0.16, 0.08, 0.05, -0.15 + 1.15 / 2 - 0.12, 0.87, -0.25 + 0.3 + 0.02); root.add(lcd);
  // vaccine prep along the counter (east wall): tray, vial, syringe, chart, sharps
  const CX = 1.7 - 0.33, CY = 0.91;
  const vac = {
    tray: prepTray(), vial: vial(0x4f7fb5), vial2: vial(0xb5584f), syringe: syringePack(), chart: movable('chart', P.medicalChart()), sharps: sharpsBin(),
  };
  vac.tray.position.set(CX - 0.05, CY, -0.12); vac.tray.rotation.y = PI / 2;
  vac.vial.position.set(CX - 0.02, CY, 0.22); vac.vial2.position.set(CX + 0.03, CY, 0.3);
  vac.syringe.position.set(CX - 0.05, CY, 0.46); vac.syringe.rotation.y = PI / 2 + 0.2;
  vac.chart.position.set(CX - 0.02, CY, -0.62); vac.chart.rotation.y = -PI / 2 + 0.15;
  vac.sharps.position.set(CX + 0.05, CY, -0.88); vac.sharps.rotation.y = -PI / 2;
  vac.bin = returnBin(); vac.bin.position.set(CX + 0.02, CY, 0.68); vac.bin.rotation.y = -PI / 2;
  for (const k in vac) root.add(vac[k]);
  const stations = {
    table: st(-0.15, 0.72, 0.25, -0.5, -0.42),
    counter: st(0.4, -0.1, 1.6, -0.1, -0.5),
    door: st(0.9, 1.15, -0.4, -0.6, -0.2),
  };
  const slots = { chart: [CX - 0.06, CY, -0.38], trayA: [CX - 0.05, CY + 0.016, -0.2], trayB: [CX - 0.05, CY + 0.016, -0.04] };
  return { group: root, room, table, TOP, tablePos: V(-0.15, 0, -0.25), tools, lcd, vac, slots, CX, CY, stations,
    light: room.lightInfo.light, background: room.lightInfo.background };
}
/** Small labeled plastic bin for vials that go back to the fridge. Origin at its base, label faces +Z. */
function returnBin() {
  const g = dyn('returnBin');
  g.add(box(0.22, 0.012, 0.12, lam(0x8fb0c8), 0, 0.006, 0), box(0.22, 0.07, 0.008, lam(0x8fb0c8), 0, 0.035, 0.056), box(0.22, 0.07, 0.008, lam(0x8fb0c8), 0, 0.035, -0.056));
  g.add(box(0.008, 0.07, 0.12, lam(0x8fb0c8), 0.106, 0.035, 0), box(0.008, 0.07, 0.12, lam(0x8fb0c8), -0.106, 0.035, 0));
  const lab = canvasPlane('return-lab', 0.2, 0.05, 256, 64, (c, w, h) => { c.fillStyle = '#f4f1e8'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b3440'; c.font = font(30); c.textAlign = 'center'; c.fillText('BACK TO FRIDGE', w / 2, 43); });
  lab.position.set(0, 0.037, 0.0615); g.add(lab);
  return compact(g);
}
const grpOf = o => { const g = new THREE.Group(); g.add(o); return g; };

// =================================================================== treatment room
export function buildTreat() {
  const root = new THREE.Group(); root.name = 'treat';
  const W = 5.8, D = 4.8;
  const room = buildRoom({
    w: W, d: D, h: 2.8, floor: 'vinyl-hospital', walls: { all: 'paint:#dfe4e0' }, ceiling: 'drop', trim: 'steel', seed: 45,
    baseboard: { style: 'cove', color: '#7d878a', h: 0.12 },
    openings: [{ wall: 's', type: 'door', x: -1.6, w: 1.6, door: { style: 'swing', leaves: 2 } }],
    ceilingLights: [{ type: 'troffer', x: -1.3, z: -0.6 }, { type: 'troffer', x: 1.3, z: -0.6 }, { type: 'troffer', x: -1.3, z: 1.4 }, { type: 'troffer', x: 1.3, z: 1.4 }],
  });
  root.add(room.group);
  const S = new THREE.Group();
  // treatment table in the middle, monitor on a cart at its head, a lamp overhead
  const TX = -0.4, TZ = -0.2;
  const table = F.vetTable({ w: 1.2, d: 0.62, h: 0.9 }); table.position.set(TX, 0, TZ); S.add(table);
  const mon = F.patientMonitor({ mount: 'cart' }); mon.position.set(TX + 0.95, 0, TZ - 0.45); mon.rotation.y = -0.6;
  const iv = F.ivPole({ bags: 1, pump: false }); iv.position.set(TX - 0.9, 0, TZ - 0.55); S.add(iv);
  const lamp = F.surgicalLight({ drop: 0.75, reach: 0.4, lit: true }); lamp.position.set(TX, 2.8, TZ); S.add(lamp);
  // counter with sink and supplies along the north wall
  const kr = F.kitchenRun({ length: 3.2, stove: false, fridge: false, dishwasher: false, hood: false, cabinet: 0xd9dedb, counter: 'laminate', upper: true, microwave: false, seed: 46 });
  kr.position.set(-0.6, 0, -D / 2 + 0.33); S.add(kr);
  // X-ray light box on the east wall over a small desk
  const desk = F.desk({ w: 1.1, wood: 'maple', drawers: false }); desk.rotation.y = -PI / 2; desk.position.set(W / 2 - 0.35, 0, 0.6); S.add(desk);
  const xv = F.xrayViewer({ panels: 2, film: false, lit: true }); xv.rotation.y = -PI / 2; xv.position.set(W / 2 - 0.005, 1.2, 0.6); S.add(xv);
  const lap = P.laptop(); lap.rotation.y = -PI / 2 - 0.35; lap.position.set(W / 2 - 0.4, 0.75, 1.0); S.add(lap);
  // kennel bank on the west wall: two rows of steel kennels with soft bedding
  const kennel = kennelBank(); kennel.position.set(-W / 2 + 0.38, 0, 0.9); kennel.rotation.y = PI / 2; S.add(kennel);
  const shelf = F.wireShelving({ w: 1.0, shelves: 4 }); shelf.position.set(1.95, 0, -D / 2 + 0.3); S.add(shelf);
  for (let i = 0; i < 6; i++) { const b = box(0.24, 0.14, 0.3, lam([0x8aa0b0, 0xd9d4c4, 0x9cb08f][i % 3]), 1.7 + (i % 3) * 0.26, 0.55 + Math.floor(i / 3) * 0.45, -D / 2 + 0.3); S.add(b); }
  const sharps = F.sharpsUnit(); sharps.position.set(0.6, 1.3, -D / 2 + 0.01); S.add(sharps);
  const clock = F.wallClock({ hour: 2, minute: 10 }); clock.position.set(-1.6, 2.2, -D / 2 + 0.01); S.add(clock);
  const board = F.whiteboard({ w: 1.2, h: 0.8, texture: whiteboardTex() }); board.rotation.y = -PI / 2; board.position.set(W / 2 - 0.01, 1.55, -1.3); S.add(board);
  const stool = F.rollingStool({ color: 'black' }); stool.position.set(TX + 0.85, 0, TZ + 0.5); S.add(stool);
  // padded recovery mat on the floor in front of the kennels, with a folded blanket
  const MX = -W / 2 + 1.25, MZ = 1.0;
  S.add(box(0.85, 0.06, 1.45, lam(0x5f86a8), MX, 0.03, MZ), box(0.8, 0.012, 1.4, lam(0x6d94b5), MX, 0.066, MZ));
  S.add(box(0.5, 0.05, 0.3, lam(0xd8c9a8), MX + 0.12, 0.095, MZ + 0.5));
  root.add(mergeByMaterial(S));
  root.add(mon);       // has a moving sweep; kept separate
  // the X-ray film over both lit panels (custom canvas, unlit so it reads like a light box)
  const film = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.38), new THREE.MeshBasicMaterial({ map: xrayTexture(), toneMapped: false }));
  film.rotation.y = -PI / 2; film.position.set(W / 2 - 0.005 - 0.094, 1.2 + 0.01, 0.6); film.name = 'film'; film.userData.dynamic = true;
  root.add(film);
  // pick volumes over film regions (film plane: x is fixed, horizontal axis runs along world -Z... u=0 at +Z)
  const filmPick = {};
  const fw = 0.72, fh = 0.38, fx = W / 2 - 0.12, fy = 1.21, fz = 0.6;
  for (const [k, r] of Object.entries(XRAY_REGIONS)) {
    const z = fz + fw / 2 - r.u * fw, y = fy + fh / 2 - r.v * fh;
    filmPick[k] = pickBox('film-' + k, 0.04, r.h * fh, r.w * fw, fx, y, z); root.add(filmPick[k]);
  }
  // vaccine counter items are in the exam room; here: dental tools on a tray beside the table
  const tray = F.instrumentTray({ h: 0.95, instruments: false }); tray.position.set(TX + 0.15, 0, TZ + 0.55); tray.rotation.y = PI;
  root.add(mergeByMaterial(grpOf(tray)));
  const sc = scaler(); sc.position.set(TX + 0.05, 0.97, TZ + 0.55); sc.rotation.y = 0.2; root.add(sc);
  const gauze = movable('gauze', P.gauzePad()); gauze.position.set(TX + 0.28, 0.955, TZ + 0.55); root.add(gauze);
  // dental camera screen on a slim arm behind the table (shown only during the dental cleaning)
  // a soft blanket for a sleeping patient (shown during the dental cleaning)
  const blanket = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10, 0, PI * 2, 0, PI / 2), lam(0x8fb3d6));
  blanket.scale.set(0.24, 0.03, 0.16); blanket.position.set(TX + 0.2, 0.918, TZ + 0.06); blanket.visible = false; blanket.userData.dynamic = true; root.add(blanket);
  const dental = dentalView(); dental.position.set(TX + 0.3, 1.2, TZ - 0.36); dental.rotation.set(0, -0.14, 0); dental.visible = false; root.add(dental);
  const stations = {
    table: st(TX + 0.15, TZ + 0.72, TX + 0.25, TZ - 0.2, -0.5),
    xray: st(W / 2 - 0.74, 0.6, W / 2, 0.6, -0.45),
    recover: st(-0.05, 1.9, -W / 2 + 1.1, 0.85, -0.45),
    door: st(-1.2, 1.7, -0.2, -0.6, -0.2),
  };
  return { group: root, room, TX, TZ, TOP: 0.916, mon, film, filmPick, scaler: sc, dental, blanket, stations, W, D,
    mat: [-W / 2 + 1.25, 1.0],
    light: room.lightInfo.light, background: room.lightInfo.background };
}

// gumline of the stylized tooth drawing, in canvas pixels (512 x 256), left to right
const GUM = t => [56 + t * 400, 118 + 20 * Math.sin(Math.PI * t)];
const TEETH = [[0.08, 18, 78], [0.25, 14, 26], [0.4, 20, 34], [0.58, 26, 42], [0.78, 34, 58], [0.95, 14, 22]];
export const TARTAR_T = [0.1, 0.27, 0.42, 0.6, 0.77, 0.93];
/** A calm, cartoon "dental camera" view: pink gum, white teeth, soft tan spots that clear as you clean. Origin at the screen's center. */
function dentalView() {
  const g = dyn('dentalView');
  const frame = box(0.7, 0.42, 0.03, pho(0x2a2e33, 30, 0x333333), 0, 0, -0.018); g.add(frame);
  g.add(box(0.03, 1.2, 0.03, pho(0xb8bcc0, 60, 0x777777), 0, -0.6, -0.05), box(0.36, 0.025, 0.36, pho(0x55595e, 30, 0x333333), 0, -1.19, -0.05));
  const scr = canvasPlane('dental-view', 0.64, 0.36, 512, 256, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1d2b3a'); gr.addColorStop(1, '#2a3f52'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#cfe0ea'; c.font = font(15, 600); c.fillText('DENTAL CAMERA   MISO   UPPER RIGHT', 14, 22);
    // gum band
    c.fillStyle = '#d98f98'; c.beginPath(); c.moveTo(30, 44);
    for (let i = 0; i <= 40; i++) { const [x, y] = GUM(i / 40); c.lineTo(x, y + 6); }
    c.lineTo(482, 44); c.closePath(); c.fill();
    // teeth (soft white, rounded points)
    c.fillStyle = '#f6f2e8'; c.strokeStyle = '#c9c2b2'; c.lineWidth = 2;
    for (const [t, hw, len] of TEETH) {
      const [x, y] = GUM(t); c.beginPath(); c.moveTo(x - hw, y + 2); c.quadraticCurveTo(x - hw * 0.7, y + len * 0.8, x, y + len); c.quadraticCurveTo(x + hw * 0.7, y + len * 0.8, x + hw, y + 2); c.closePath(); c.fill(); c.stroke();
    }
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.font = font(13, 500); c.fillText('Simplified drawing', w - 140, h - 12);
  }, { lit: true });
  g.add(scr);
  // tartar spots: soft tan ovals at the gumline; hidden one by one as the cleaning passes them
  const spotMat = new THREE.MeshBasicMaterial({ color: 0xc9a46a, toneMapped: false, transparent: true, opacity: 0.92 });
  const spotGeo = new THREE.CircleGeometry(0.018, 16);
  g.userData.spots = TARTAR_T.map(t => {
    const [px, py] = GUM(t); const m = new THREE.Mesh(spotGeo, spotMat); m.scale.set(1.3, 0.7, 1);
    m.position.set((px / 512 - 0.5) * 0.64, (0.5 - (py + 10) / 256) * 0.36, 0.003); g.add(m); return m;
  });
  g.userData.path = n => { const out = []; for (let i = 0; i <= n; i++) { const [px, py] = GUM(i / n); out.push(V((px / 512 - 0.5) * 0.64, (0.5 - (py + 8) / 256) * 0.36, 0.012)); } return out; };
  return g;
}

/** Two rows of three steel kennels with open-front bars and soft bedding. Origin: floor center, fronts face +Z. */
function kennelBank() {
  const g = new THREE.Group();
  const steel = pho(0xc3c8cc, 60, 0x777777), dark = lam(0x3a3e42), bed = lam(0x7d9bb5), bed2 = lam(0xc9a978);
  const cw = 0.8, chh = 0.72, d = 0.7;
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    const x = (c - 1) * cw, y = 0.1 + r * (chh + 0.04);
    g.add(box(cw - 0.02, 0.02, d, steel, x, y, 0), box(cw - 0.02, chh, 0.02, steel, x, y + chh / 2, -d / 2));
    g.add(box(0.02, chh, d, steel, x - cw / 2 + 0.01, y + chh / 2, 0));
    if (c === 2) g.add(box(0.02, chh, d, steel, x + cw / 2 - 0.01, y + chh / 2, 0));
    // door bars (open on two of them)
    const open = (r === 0 && c === 1) || (r === 0 && c === 0);
    if (!open) { for (let i = 0; i < 9; i++) g.add(box(0.008, chh - 0.04, 0.008, steel, x - cw / 2 + 0.06 + i * 0.085, y + chh / 2, d / 2)); g.add(box(cw - 0.04, 0.02, 0.02, steel, x, y + chh - 0.03, d / 2), box(cw - 0.04, 0.02, 0.02, steel, x, y + 0.04, d / 2)); }
    g.add(box(cw - 0.16, 0.05, d - 0.2, (r + c) % 2 ? bed : bed2, x, y + 0.035, -0.02));
    const card = box(0.1, 0.07, 0.004, lam(0xf3efe5), x + cw / 2 - 0.1, y + chh - 0.1, d / 2 + 0.01); g.add(card);
  }
  g.add(box(cw * 3 + 0.02, 0.02, d, steel, 0, 0.1 + 2 * (chh + 0.04), 0), box(cw * 3, 0.1, d - 0.05, dark, 0, 0.05, 0));
  return g;
}
function whiteboardTex() {
  return signTexture('TODAY\nPepper - puppy exam, vaccines\nRocket - x-ray\nMiso - dental\nBiscuit - nail trim', { style: 'whiteboard', w: 512, h: 512, align: 'left' });
}
void dyn; void compact; void basic;

// Electrician life: the trade's hero props, modeled at real size from code. Receptacles, boxes, a load center
// with breakers, the lockout kit, testers, NM cable and staples. Front faces +Z unless noted.
import * as THREE from '../../three.js';
import { canvasTexture, blobShadow } from '../../kit/util.js';
import { box, cyl, sph, dyn, grp, compact, lam, pho, basic, tube, polyTube, V, PI, FONT, noiseFill } from './common.js';

// ---------------------------------------------------------------- materials
export const M = {
  ivory: () => pho(0xece6d6, 40, 0x2a2a2a),
  white: () => pho(0xf1efe9, 40, 0x2a2a2a),
  brass: () => pho(0xc49a3c, 90, 0x806030),
  nickel: () => pho(0xb8bcc0, 90, 0x777777),
  green: () => pho(0x2f7a3a, 70, 0x335533),
  copper: () => pho(0xc46f3e, 90, 0x7a4a2a),
  black: () => pho(0x1d1e20, 30, 0x2a2a2a),
  blackIns: () => pho(0x1b1b1d, 50, 0x333333),
  whiteIns: () => pho(0xe9e7e1, 40, 0x2a2a2a),
  scorch: () => pho(0x6a5640, 20, 0x111111),
  steel: () => pho(0x9da1a4, 55, 0x555555),
  steelDark: () => pho(0x6e7276, 45, 0x444444),
  blueBox: () => pho(0x2e6aa6, 35, 0x223344),
  yellow: () => pho(0xd9a514, 45, 0x332a10),
  red: () => pho(0xb3342b, 50, 0x332222),
};
/** NM cable jacket: kind 'white' (smaller gauge) or 'yellow' (larger), with faint printing. */
export const cableMat = kind => {
  const base = kind === 'yellow' ? '#d9b84a' : kind === 'orange' ? '#d27a2e' : '#e9e5d8';
  return lam(0xffffff, { map: canvasTexture('el-nm-' + kind, (c, w, h) => {
    noiseFill(c, w, h, base, kind === 'yellow' ? 3 : 4, 800, 0.05);
    c.fillStyle = 'rgba(40,40,40,0.35)'; c.font = FONT(18, 600);
    for (let x = 6; x < w; x += 128) c.fillText('NM-B  600V', x, h / 2 + 6);
  }, { w: 256, h: 32, repeat: [20, 1] }) });
};

// ---------------------------------------------------------------- receptacle
const faceTex = () => canvasTexture('el-recept-face', (c, w, h) => {
  c.fillStyle = '#ece6d6'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#2a2724';
  for (const y of [h * 0.22, h * 0.62]) {
    c.fillRect(w * 0.3, y, w * 0.06, h * 0.13); c.fillRect(w * 0.62, y, w * 0.06, h * 0.17);
    c.beginPath(); c.arc(w * 0.5, y + h * 0.26, w * 0.07, PI, 0); c.lineTo(w * 0.57, y + h * 0.31); c.lineTo(w * 0.43, y + h * 0.31); c.fill();
  }
}, { w: 64, h: 128, wrap: false });
/**
 * A duplex receptacle: body, metal yoke strap, brass screws on the right (+X), silver on the left, green ground at the bottom.
 * Origin at the device center, face toward +Z. Returns a group with userData.screws { brass, silver, green } (local positions)
 * and userData.parts.heat (a darkened overlay, hidden) for the damaged device.
 */
export function receptacle({ damaged = false } = {}) {
  const g = grp('receptacle');
  const body = box(0.034, 0.07, 0.026, M.ivory(), 0, 0, -0.004); g.add(body);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.066), lam(0xffffff, { map: faceTex() })); face.position.z = 0.0092; g.add(face);
  g.add(box(0.036, 0.106, 0.0016, M.nickel(), 0, 0, 0.004));                 // yoke strap
  for (const y of [-0.047, 0.047]) g.add(cyl(0.0035, 0.0035, 0.003, M.nickel(), 0, y, 0.0055).rotateX(PI / 2));
  const screws = { brass: [], silver: [], green: null };
  for (const y of [-0.016, 0.016]) {
    g.add(cyl(0.0042, 0.0042, 0.004, M.brass(), 0.0185, y, -0.004, 10).rotateZ(PI / 2)); screws.brass.push(V(0.021, y, -0.004));
    g.add(cyl(0.0042, 0.0042, 0.004, M.nickel(), -0.0185, y, -0.004, 10).rotateZ(PI / 2)); screws.silver.push(V(-0.021, y, -0.004));
  }
  g.add(cyl(0.0042, 0.0042, 0.004, M.green(), 0.0, -0.041, 0.006, 10).rotateX(PI / 2)); screws.green = V(0, -0.041, 0.006);
  if (damaged) {
    const heat = box(0.035, 0.03, 0.027, lam(0x5a4b3a, { transparent: true, opacity: 0.55, depthWrite: false }), -0.003, -0.02, -0.004); g.add(heat);
  }
  const m = compact(g); m.userData.screws = screws; return m;
}

/** A plastic nail-on device box (single gang), open face +Z, origin at the box face center. */
export function nailBox({ color = 0x2e6aa6 } = {}) {
  const g = grp('box'), m = pho(color, 35, 0x223344), t = 0.003, W = 0.058, H = 0.095, D = 0.075;
  g.add(box(W, H, t, m, 0, 0, -D));
  for (const s of [-1, 1]) g.add(box(t, H, D, m, s * (W / 2 - t / 2), 0, -D / 2), box(W, t, D, m, 0, s * (H / 2 - t / 2), -D / 2));
  for (const s of [-1, 1]) g.add(box(0.008, 0.012, 0.008, m, 0, s * (H / 2 - 0.006), -0.004));   // screw ears
  // nailing bracket on the left side
  g.add(box(0.004, 0.05, 0.03, m, -W / 2 - 0.002, 0, -0.03));
  return compact(g);
}

// ---------------------------------------------------------------- testers
/** Two-lead voltage tester: yellow body with a window, red and black leads ending in probes. Origin at the body center (lies flat, length along X). */
export function voltageTester() {
  const g = dyn('tester'), b = grp('testerBody');
  b.add(box(0.05, 0.022, 0.13, M.yellow(), 0, 0.011, 0));
  b.add(box(0.034, 0.003, 0.05, lam(0x1c2024), 0, 0.0225, -0.02));
  const led = box(0.014, 0.004, 0.012, basic(0x3a3d40), 0, 0.023, 0.03); led.name = 'led'; g.add(led);
  for (const [x, c] of [[-0.015, M.red()], [0.015, M.black()]]) {
    b.add(tube([[x, 0.01, 0.065], [x * 1.6, 0.006, 0.12], [x * 2.6, 0.004, 0.16], [x * 3.2, 0.006, 0.2]], 0.0025, c));
    b.add(cyl(0.005, 0.004, 0.06, c, x * 3.4, 0.008, 0.23, 8).rotateX(PI / 2), cyl(0.0012, 0.0012, 0.02, M.nickel(), x * 3.4, 0.008, 0.27, 6).rotateX(PI / 2));
  }
  g.add(compact(b));
  g.userData.led = led;
  return g;
}
/** LED material swap: on = steady amber-red glow (no blinking), off = dark. */
export function setTesterLed(tester, on) { const led = tester.userData.led; if (led) led.material = on ? basic(0xff6a3a) : basic(0x3a3d40); }

const meterTex = txt => canvasTexture('el-meter-' + txt, (c, w, h) => {
  c.fillStyle = '#9fb59a'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#1d2a1c'; c.font = FONT(h * 0.62, 700); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, w / 2, h * 0.55);
}, { w: 128, h: 64, wrap: false });
/** Digital multimeter lying flat: yellow holster, display, dial, red and black leads. userData.setReading(text). */
export function multimeter() {
  const g = dyn('meter'), b = grp('meterBody');
  b.add(box(0.085, 0.04, 0.17, M.yellow(), 0, 0.02, 0));
  b.add(box(0.07, 0.004, 0.15, lam(0x26282b), 0, 0.041, 0));
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.03), new THREE.MeshBasicMaterial({ map: meterTex('0.L'), toneMapped: false }));
  disp.rotation.x = -PI / 2; disp.position.set(0, 0.0435, -0.045); g.add(disp);
  b.add(cyl(0.02, 0.02, 0.006, lam(0x3a3c40), 0, 0.045, 0.02, 16));
  b.add(box(0.004, 0.003, 0.018, lam(0xe0e0e0), 0.006, 0.049, 0.02));
  for (const [x, c] of [[-0.02, M.red()], [0.02, M.black()]]) {
    b.add(cyl(0.004, 0.004, 0.006, c, x, 0.045, 0.065, 8));
    b.add(tube([[x, 0.045, 0.066], [x * 1.4, 0.02, 0.1], [x * 2.6, 0.006, 0.14], [x * 3.5, 0.006, 0.2], [x * 3.2, 0.006, 0.26]], 0.0024, c));
  }
  g.add(compact(b));
  g.userData.setReading = t => { disp.material.map = meterTex(t); disp.material.needsUpdate = true; };
  return g;
}

// ---------------------------------------------------------------- lockout kit
const tagTex = () => canvasTexture('el-tag', (c, w, h) => {
  c.fillStyle = '#f2e9c8'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#b3342b'; c.fillRect(0, 0, w, h * 0.34);
  c.fillStyle = '#fff'; c.font = FONT(h * 0.17, 800); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('DANGER', w / 2, h * 0.18);
  c.fillStyle = '#1d1d1d'; c.font = FONT(h * 0.1, 800); c.fillText('DO NOT', w / 2, h * 0.47); c.fillText('OPERATE', w / 2, h * 0.6);
  c.font = FONT(h * 0.075, 600); c.fillText('Locked out by:', w / 2, h * 0.76); c.font = FONT(h * 0.085, 700); c.fillText('A. WILLIAMS', w / 2, h * 0.88);
  c.beginPath(); c.fillStyle = '#d8d4c8'; c.arc(w / 2, h * 0.06, w * 0.06, 0, PI * 2); c.fill();
}, { w: 128, h: 256, wrap: false });
/** Breaker lockout clamp + red padlock + danger tag. Origin at the clamp (which sits on a breaker handle). */
export function lockoutSet() {
  const g = dyn('lockout');
  g.add(box(0.03, 0.02, 0.018, M.red(), 0, 0, 0.012));
  g.add(cyl(0.004, 0.004, 0.012, M.steel(), 0, -0.012, 0.024, 8));
  const lock = grp('padlock', box(0.03, 0.036, 0.016, M.red(), 0, -0.046, 0.024));
  lock.add(new THREE.Mesh(new THREE.TorusGeometry(0.01, 0.0025, 6, 12, PI), M.steel()).translateY(-0.028).translateZ(0.024));
  g.add(lock);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.055, 0.11), lam(0xffffff, { map: tagTex() })); tag.position.set(0.0, -0.13, 0.034); tag.rotation.z = 0.06; g.add(tag);
  g.add(tube([[0, -0.064, 0.026], [0.004, -0.072, 0.03], [0, -0.076, 0.034]], 0.0012, lam(0x333333)));
  return compact(g);
}
/** The kit as it sits in its pouch on the bench (a red pouch with the lock and tag on top). */
export function lockoutPouch() {
  const g = dyn('lockoutPouch');
  g.add(box(0.16, 0.05, 0.1, lam(0x8e2a24), 0, 0.025, 0));
  g.add(box(0.03, 0.036, 0.016, M.red(), -0.03, 0.068, 0).rotateZ(0.3));
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.055, 0.11), lam(0xffffff, { map: tagTex() })); tag.rotation.x = -PI / 2; tag.rotation.z = 0.4; tag.position.set(0.04, 0.052, 0.0); g.add(tag);
  return compact(g);
}

// ---------------------------------------------------------------- load center (breaker panel)
const dirTex = (key, rows) => canvasTexture('el-dir-' + key, (c, w, h) => {
  c.fillStyle = '#f4f1e6'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#22313f'; c.font = FONT(40, 800); c.textAlign = 'center'; c.fillText('CIRCUIT DIRECTORY', w / 2, 40);
  c.strokeStyle = 'rgba(30,40,50,0.4)'; c.lineWidth = 2; c.beginPath(); c.moveTo(w / 2, 56); c.lineTo(w / 2, h - 10); c.stroke();
  const n = rows.length / 2, rh = (h - 66) / n;
  c.textAlign = 'left'; c.textBaseline = 'middle';
  rows.forEach((r, i) => {
    const col = i % 2, row = Math.floor(i / 2), x = col ? w / 2 + 10 : 10, y = 66 + row * rh + rh / 2;
    c.fillStyle = 'rgba(30,40,50,0.2)'; c.fillRect(col ? w / 2 : 0, 56 + row * rh, w / 2, 1);
    c.fillStyle = '#5d636a'; c.font = FONT(26, 700); c.fillText(String(i + 1), x, y);
    c.fillStyle = r.hi ? '#9c2a1e' : '#1f2a36'; c.font = FONT(32, r.hi ? 800 : 600); let fw = 32; while (c.measureText(r.label).width > w / 2 - 44 && fw > 20) { fw -= 2; c.font = FONT(fw, r.hi ? 800 : 600); } c.fillText(r.label, x + 32, y);
  });
}, { w: 512, h: 1024, wrap: false });
/**
 * A residential load center in a gray steel can. opts: { rows (breaker pairs), slots: [{ label, amp, hi, empty }] (index order:
 * left column odd circuits, right column even), directory: true, door: open angle, wires: show conductors (rough-in, no cover) }.
 * Origin: back center at the wall plane, bottom of the can at y = 0. Returns { group, handles: [Group] (index -> breaker
 * handle, rotate x to switch), slotPos(i) (local), dirCard (Mesh), ... }.
 */
export function loadCenter({ rows = 8, slots = [], directory = true, door = 1.9, cover = true, key = 'p', live = [] } = {}) {
  const W = 0.36, H = 0.16 + rows * 0.048, D = 0.1;
  const root = grp('loadCenter'), st = grp('panel-static');
  const can = M.steel(), dark = lam(0x2b2d30);
  st.add(box(W, H, 0.004, can, 0, H / 2, 0.002));
  for (const s of [-1, 1]) st.add(box(0.004, H, D, can, s * (W / 2 - 0.002), H / 2, D / 2), box(W, 0.004, D, can, 0, H / 2 + s * (H / 2 - 0.002), D / 2));
  if (cover) {
    // dead front with the breaker window
    st.add(box(W + 0.02, H + 0.02, 0.004, pho(0xb2b5b5, 50, 0x555555), 0, H / 2, D + 0.002));
    st.add(box(0.2, rows * 0.048 + 0.01, 0.002, dark, 0, H / 2, D + 0.0045));
  } else {
    // rough-in: bus bars, neutral and ground bars visible
    st.add(box(0.05, rows * 0.048, 0.01, pho(0xa86f44, 60, 0x553322), 0, H / 2, 0.03));
    for (const s of [-1, 1]) st.add(box(0.016, rows * 0.048 * 0.8, 0.012, M.nickel(), s * 0.15, H / 2, 0.025));
    st.add(box(0.12, 0.06, 0.03, M.black(), 0, H - 0.06, 0.03));     // main breaker
  }
  const handles = [], pos = [];
  const x0 = 0.052, top = H / 2 + (rows - 1) * 0.024;
  for (let i = 0; i < rows * 2; i++) {
    const col = i % 2, row = Math.floor(i / 2), sx = col ? 1 : -1;
    const y = top - row * 0.048, x = sx * x0, z = cover ? D + 0.004 : 0.04;
    pos.push(V(x, y, z));
    const sp = slots[i] || {};
    if (sp.empty) { if (cover) st.add(box(0.09, 0.04, 0.003, pho(0xb2b5b5, 50, 0x555555), x, y, z + 0.002)); continue; }
    // breaker body (static) + handle (dynamic)
    st.add(box(0.095, 0.042, cover ? 0.012 : 0.07, M.black(), x, y, cover ? z + 0.004 : 0.045));
    const isLive = live.includes(i);
    const h = (isLive ? dyn : grp)('handle' + i, box(0.016, 0.022, 0.02, pho(0x2a2a2c, 40, 0x333333), 0, 0, 0.01));
    h.position.set(x + sx * 0.012, y, cover ? z + 0.01 : 0.08); h.rotation.x = sp.off ? 0.35 : -0.35; (isLive ? root : st).add(h); handles[i] = h;
    if (sp.amp) { const lb = ampLabel(sp.amp); lb.position.set(x - sx * 0.026, y, (cover ? z + 0.0105 : 0.0805)); st.add(lb); }
  }
  root.add(compact(st));
  let dirCard = null;
  if (directory) {
    // the door, hinged on the left edge, swung open; the directory card is on its inside
    const d = dyn('door');
    d.add(box(W + 0.02, H + 0.02, 0.006, pho(0xb2b5b5, 50, 0x555555), (W + 0.02) / 2, 0, 0));
    dirCard = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.8, H * 0.8), lam(0xffffff, { map: dirTex(key, slots.map(s => ({ label: s.label || (s.empty ? 'SPACE' : ''), hi: s.hi }))) }));
    dirCard.position.set((W + 0.02) / 2, 0, 0.0045); d.add(dirCard);
    d.position.set(-W / 2 - 0.01, H / 2, D + 0.006); d.rotation.y = -door; root.add(d);
    // card faces the room once the door is open (door rotated about -Y by > 90 deg, card is on the outer face then)
    dirCard.rotation.y = PI; dirCard.position.z = -0.0045;
  }
  return { group: root, handles, slotPos: i => pos[i].clone(), dirCard, size: [W, H, D] };
}
const ampLabel = a => new THREE.Mesh(new THREE.PlaneGeometry(0.014, 0.012), lam(0xffffff, { map: canvasTexture('el-amp-' + a, (c, w, h) => { c.fillStyle = '#2a2a2c'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8e8e8'; c.font = FONT(h * 0.7, 800); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(a), w / 2, h * 0.55); }, { w: 64, h: 64, wrap: false }) }));

/** A loose single-pole breaker for the panel task (black body, handle, big readable amp number on its face). */
export function looseBreaker(amp) {
  const g = dyn('breaker' + amp);
  g.add(box(0.025, 0.07, 0.095, M.black(), 0, 0.035, 0));
  g.add(box(0.012, 0.02, 0.016, pho(0x2a2a2c, 40, 0x333333), 0, 0.075, 0.01));
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.04), basic(0xffffff, { map: canvasTexture('el-bk-' + amp, (c, w, h) => { c.fillStyle = amp >= 20 ? '#e6c84a' : '#e9e5d8'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d1d1d'; c.font = FONT(h * 0.62, 800); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`${amp} A`, w / 2, h * 0.54); }, { w: 128, h: 64, wrap: false }) }));
  lab.rotation.y = PI / 2; lab.position.set(0.0128, 0.04, 0); g.add(lab);
  const lab2 = lab.clone(); lab2.rotation.y = -PI / 2; lab2.position.x = -0.0128; g.add(lab2);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.04), lab.material); top.rotation.x = -PI / 2; top.rotation.z = PI / 2; top.position.set(0, 0.0705, -0.025); g.add(top);
  return g;
}

// ---------------------------------------------------------------- cable + staples
/** A cable staple straddling a run (local: across X, legs into the stud face behind -Z). */
export function staple() {
  const g = grp('staple'), m = M.steel();
  g.add(box(0.022, 0.003, 0.004, m, 0, 0.0055, 0), box(0.003, 0.008, 0.004, m, -0.0105, 0.002, 0), box(0.003, 0.008, 0.004, m, 0.0105, 0.002, 0));
  return g;
}
export { polyTube, tube, sph, cyl, box, dyn };

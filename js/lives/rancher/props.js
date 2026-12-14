// Ranch props made for this life: feed bunk, yard hydrant and hose, grain barrel, hitching rail, rubber feed tub,
// fence stretcher, livestock panels, heat lamp, books and receipts. Meters, front faces +Z, origin on the floor.
import * as THREE from '../../three.js';
import { canvasTexture, rng } from '../../kit/util.js';
import { shadow, lam, pho, basic, box, cyl, sph, grp, dyn, compact, wire, boardMat, strawMat, PI } from './common.js';

const GALV = () => pho(0xa7abae, 55, 0x666666);

/** Wooden fence-line feed bunk. Returns a static group with userData.hay (dynamic hay fill; hide it after the scene merge) and userData.slot (local point). */
export function feedBunk({ len = 2.6, seed = 1 } = {}) {
  const g = grp('feedBunk'), W = boardMat(0xd6c7b0), D = boardMat(0x9d8a72), r = rng(seed);
  const H = 0.62, w = 0.7;
  g.add(box(len, 0.05, w, D, 0, H - 0.26, 0));                       // floor
  for (const s of [-1, 1]) { const b = box(len, 0.26, 0.05, W, 0, H - 0.13, s * (w / 2)); b.rotation.x = s * 0.12; g.add(b); }
  for (const s of [-1, 1]) g.add(box(0.05, 0.26, w + 0.04, W, s * len / 2, H - 0.13, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.09, H - 0.24, 0.09, D, sx * (len / 2 - 0.12), (H - 0.24) / 2, sz * (w / 2 - 0.08)));
  void r;
  g.add(shadow(len * 0.55, 0.5, 0.35));
  const hay = new THREE.Mesh(new THREE.BoxGeometry(len - 0.25, 0.16, w - 0.18), strawMat());
  hay.position.set(0, H - 0.15, 0); hay.userData.dynamic = true;
  const out = compact(g); out.userData.dynamic = false;
  out.add(hay);
  out.userData.hay = hay; out.userData.slot = new THREE.Vector3(0, H, 0);
  return out;
}

/** Frost-free yard hydrant (green standpipe with a lever handle). Origin at its base. */
export function hydrant() {
  const g = grp('hydrant'), green = pho(0x2f5a36, 30, 0x333333), steel = GALV();
  g.add(cyl(0.03, 0.03, 0.95, green, 0, 0.475, 0, 10));
  g.add(box(0.07, 0.1, 0.07, green, 0, 0.98, 0));
  const lever = box(0.03, 0.03, 0.42, steel, 0, 1.04, -0.12); lever.rotation.x = 0.35; g.add(lever);
  g.add(cyl(0.018, 0.018, 0.12, steel, 0, 0.86, 0.07, 8).rotateX(PI / 2));
  g.add(box(0.3, 0.04, 0.3, lam(0x6b6156), 0, 0.02, 0));
  g.add(shadow(0.2, 0.2, 0.35));
  return compact(g);
}
/** Coiled garden hose with a brass nozzle, lying on the ground. Dynamic (carried in the chores task). */
export function hoseCoil() {
  const g = dyn('hoseCoil'), m = lam(0x2e6b3a);
  for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.2 + i * 0.02, 0.014, 6, 26), m); t.rotation.x = PI / 2; t.position.y = 0.015 + i * 0.026; g.add(t); }
  const nz = cyl(0.016, 0.022, 0.14, pho(0xb8923a, 70, 0x776633), 0.26, 0.11, 0.05, 10); nz.rotation.z = PI / 2 - 0.4; g.add(nz);
  return compact(g);
}
/** Blue poly feed barrel with lid. */
export function grainBarrel() {
  const g = grp('grainBarrel'), blue = pho(0x2f5f9a, 35, 0x333333);
  g.add(cyl(0.28, 0.26, 0.86, blue, 0, 0.43, 0, 20));
  for (const y of [0.25, 0.6]) g.add(cyl(0.287, 0.287, 0.03, blue, 0, y, 0, 20));
  g.add(cyl(0.29, 0.29, 0.04, pho(0x24486f, 35, 0x333333), 0, 0.88, 0, 20));
  g.add(shadow(0.3, 0.3, 0.35));
  return compact(g);
}
/** Hitching rail: two posts and a rail along X. */
export function hitchRail(len = 3) {
  const g = grp('hitchRail'), m = boardMat(0xc9b89f);
  for (const s of [-1, 1]) g.add(box(0.14, 1.15, 0.14, m, s * len / 2, 0.575, 0));
  const rail = cyl(0.06, 0.06, len + 0.3, m, 0, 1.05, 0, 10); rail.rotation.z = PI / 2; g.add(rail);
  g.add(shadow(len * 0.55, 0.25, 0.3));
  return compact(g);
}
/** Black rubber feed tub. userData.grain = dynamic grain surface (hide it after the scene merge). */
export function feedTub() {
  const g = grp('feedTub'), rub = pho(0x1d1d1f, 12, 0x222222);
  const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(new THREE.Vector2(0.2 + 0.08 * t, t * 0.24)); }
  const wall = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), rub); wall.material = rub; g.add(wall);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20), rub); bottom.rotation.x = -PI / 2; bottom.position.y = 0.01; g.add(bottom);
  g.add(shadow(0.32, 0.32, 0.3));
  const out = compact(g); out.userData.dynamic = false;
  const grain = new THREE.Mesh(new THREE.CircleGeometry(0.24, 20), lam(0xb08a4a)); grain.rotation.x = -PI / 2; grain.position.y = 0.1; grain.userData.dynamic = true;
  out.add(grain); out.userData.grain = grain;
  return out;
}
/** Grain scoop (metal) lying flat; dynamic. */
export function scoop() {
  const g = dyn('scoop'), m = GALV();
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.2, 14, 1, true, 0, PI * 1.3), m); bowl.material = pho(0xa7abae, 55, 0x666666, { side: THREE.DoubleSide }); bowl.rotation.z = PI / 2; bowl.position.y = 0.09; g.add(bowl);
  g.add(cyl(0.03, 0.03, 0.04, lam(0xb08a4a), 0.0, 0.05, 0, 10).rotateZ(PI / 2).translateY(0));
  const h = cyl(0.015, 0.015, 0.16, lam(0x2a2a2a), -0.17, 0.09, 0, 8); h.rotation.z = PI / 2; g.add(h);
  return compact(g);
}
/** Fence stretcher (come-along style bar with two grab hooks), lying along X. */
export function fenceStretcher() {
  const g = dyn('stretcher'), steel = pho(0x5d6266, 45, 0x555555), red = pho(0x8e2a22, 40, 0x443333);
  g.add(box(0.62, 0.04, 0.03, red, 0, 0.02, 0));
  g.add(box(0.18, 0.05, 0.05, steel, 0.12, 0.03, 0));
  for (const s of [-1, 1]) { const hk = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 5, 10, PI * 1.4), steel); hk.position.set(s * 0.36, 0.03, 0); hk.rotation.x = PI / 2; g.add(hk); }
  const ch = wire([[0.2, 0.03, 0], [0.32, 0.02, 0.05], [0.42, 0.03, 0.02]], 0.007, steel, 8, 4); g.add(ch);
  return compact(g);
}
/** A small paper sack of fence staples. */
export function stapleBag() {
  const g = dyn('staples');
  g.add(box(0.12, 0.14, 0.08, lam(0xa98760), 0, 0.07, 0));
  g.add(box(0.122, 0.03, 0.082, lam(0x8a6a48), 0, 0.15, 0));
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0025, 3, 8, PI), pho(0xb0b4b8, 60, 0x888888)); s.position.set(-0.05 + i * 0.022, 0.005, 0.07 + (i % 2) * 0.02); s.rotation.x = -PI / 2; g.add(s); }
  return compact(g);
}
/** Tube-steel livestock panel along X, length len, height h (1.5 m). Static. */
export function livestockPanel(len = 3, h = 1.5, color = 0x8a9095) {
  const g = grp('panel'), m = pho(color, 50, 0x555555);
  const n = 6;
  for (let i = 0; i < n; i++) { const y = 0.22 + i * (h - 0.32) / (n - 1); const t = cyl(0.02, 0.02, len, m, 0, y, 0, 6); t.rotation.z = PI / 2; g.add(t); }
  for (const s of [-1, 1]) g.add(cyl(0.03, 0.03, h, m, s * len / 2, h / 2, 0, 8));
  g.add(cyl(0.02, 0.02, h - 0.2, m, 0, h / 2, 0, 6));
  return g;
}
/** Heat lamp: aluminum reflector with a red bulb, hung on a cord from `drop` above. userData.bulb, userData.glow (dynamic). */
export function heatLamp({ drop = 1.1 } = {}) {
  const g = grp('heatLamp'), al = pho(0xc9ccd0, 80, 0xaaaaaa, { side: THREE.DoubleSide });
  const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.15, 0.16, 18, 1, true), al); refl.position.y = 0; g.add(refl);
  g.add(cyl(0.06, 0.06, 0.03, al, 0, 0.09, 0, 14));
  g.add(cyl(0.005, 0.005, drop, lam(0x1c1c1c), 0, 0.1 + drop / 2, 0, 4));
  const bulbOff = lam(0x5a1a14), bulbOn = basic(0xff7a3a);
  const bulb = sph(0.055, bulbOff, 0, -0.04, 0, 12, 8); bulb.userData.dynamic = true; g.add(bulb);
  g.userData.bulb = bulb; g.userData.mats = { off: bulbOff, on: bulbOn };
  g.userData.dynamic = true;
  return g;
}
/** Kitchen-table bookkeeping things: ledger, receipts, tally book, calculator, pen. Each returned as its own dynamic object. */
const ledgerTex = () => canvasTexture('rr-ledger', (c, w, h) => {
  c.fillStyle = '#f4efe0'; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(70,110,150,0.45)'; c.lineWidth = 1;
  for (let y = 40; y < h; y += 18) { c.beginPath(); c.moveTo(8, y); c.lineTo(w - 8, y); c.stroke(); }
  c.strokeStyle = 'rgba(170,60,50,0.5)'; for (const x of [70, w / 2 - 8, w / 2 + 8, w - 70]) { c.beginPath(); c.moveTo(x, 20); c.lineTo(x, h - 10); c.stroke(); }
  c.fillStyle = '#2b3a55'; c.font = 'bold 22px sans-serif'; c.fillText('APRIL', 18, 30); c.fillText('HERD', w / 2 + 20, 30);
  const r = rng(5); c.fillStyle = 'rgba(30,40,70,0.75)'; c.font = '15px sans-serif';
  for (let i = 0; i < 9; i++) { c.fillText(['hay', 'grain', 'vet', 'fuel', 'salt', 'wire', 'tags', 'parts', 'feed'][i], 16, 56 + i * 18); c.fillText(String(20 + (r() * 380 | 0)) + '.00', 150, 56 + i * 18); }
}, { w: 512, h: 256, wrap: false });
export function ledger() {
  const g = dyn('ledger');
  g.add(box(0.46, 0.025, 0.31, lam(0x3b4a3a), 0, 0.0125, 0));
  const page = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.29), new THREE.MeshLambertMaterial({ map: ledgerTex() })); page.rotation.x = -PI / 2; page.position.y = 0.027; g.add(page);
  g.add(box(0.012, 0.004, 0.29, lam(0x6b5a40), 0, 0.028, 0));
  return compact(g);
}
export function receipts() {
  const g = dyn('receipts'), r = rng(9);
  for (let i = 0; i < 7; i++) { const p = box(0.08 + r() * 0.04, 0.002, 0.16 + r() * 0.06, lam(i % 3 ? 0xf3f0e6 : 0xe9e2cf), (r() - 0.5) * 0.08, 0.002 + i * 0.0025, (r() - 0.5) * 0.06); p.rotation.y = (r() - 0.5) * 0.9; g.add(p); }
  const clip = box(0.04, 0.012, 0.03, pho(0x9a9ea2, 70, 0x888888), 0, 0.022, -0.07); g.add(clip);
  return compact(g);
}
export function tallyBook() {
  const g = dyn('tallyBook');
  g.add(box(0.1, 0.018, 0.17, lam(0x7a2e22), 0, 0.009, 0));
  g.add(box(0.096, 0.004, 0.166, lam(0xefe8d6), 0, 0.019, 0));
  return compact(g);
}
export function calculator() {
  const g = dyn('calculator');
  g.add(box(0.1, 0.022, 0.16, pho(0x2a2c30, 30, 0x333333), 0, 0.011, 0));
  g.add(box(0.08, 0.002, 0.03, lam(0x9fae8e), 0, 0.023, -0.05));
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) g.add(box(0.014, 0.004, 0.014, lam(0xd8d6d0), -0.03 + i * 0.02, 0.023, -0.005 + k * 0.022));
  return compact(g);
}
/** Coffee thermos. */
export function thermos() {
  const g = dyn('thermos'), green = pho(0x3d5a3a, 40, 0x444444);
  g.add(cyl(0.045, 0.045, 0.28, green, 0, 0.14, 0, 16), cyl(0.04, 0.045, 0.06, pho(0x9a9ea2, 70, 0x888888), 0, 0.31, 0, 16));
  return compact(g);
}
/** Saddle on a wooden rack (barn wall). */
export function saddleRack() {
  const g = grp('saddleRack'), m = boardMat(0xb9a58a);
  g.add(box(0.12, 0.12, 0.7, m, 0, 1.0, 0.35));
  const br = box(0.06, 0.5, 0.06, m, 0, 0.78, 0.62); br.rotation.x = 0.6; g.add(br);
  return g;
}
void sph;

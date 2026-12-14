// Builder life: life outside work. The morning street walk, the garage shop, the softball field, the crew's backyard.
import * as THREE from '../../three.js';
import { mergeByMaterial, blobShadow } from '../../kit/util.js';
import { Builder, paint, gloss, station } from '../../kit/out-core.js';
import { groundMat, surf, signMat } from '../../kit/out-tex.js';
import { sky, backdrop } from '../../kit/out-sky.js';
import { ground } from '../../kit/out-ground.js';
import { treeInstances, treeInto } from '../../kit/out-plants.js';
import * as OP from '../../kit/out-props.js';
import { board, solid, glossy, lumberMat } from './kit.js';

const PI = Math.PI;
const look = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));

/** The neighborhood street for the morning walk with Biscuit. */
export function buildStreet(ctx) {
  const s = ctx.kit.outdoor.suburbStreet({ time: 'morning', seed: 12 });
  const st = s.stations[0];
  return {
    group: s.group, update: s.update, light: s.light, background: s.background, fog: s.fog,
    stations: { walk: { pos: st.pos, yaw: st.yaw + 0.35, pitch: -0.18 } },
    walkPos: st.pos,
  };
}

/** Garage shop at dusk: workbench, pegboard, saw stand; a pine board with a pencil outline to cut. */
export function buildGarage(ctx) {
  const R = ctx.kit.room, F = ctx.kit.furniture, Pr = ctx.kit.props;
  const room = R.preset('garage', { time: 'dusk', seed: 8, name: 'garage' });
  const group = new THREE.Group(); group.name = 'garage'; group.add(room.group);
  const st = new THREE.Group(), d = room.size.d, w = room.size.w;
  const bench = F.workbench({ w: 2.0, h: 0.9, d: 0.7, vise: true, wood: 'pine' }); bench.position.set(0.4, 0, -d / 2 + 0.38); st.add(bench);
  const peg = F.pegboard({ w: 1.8, h: 0.8 }); peg.position.set(0.4, 1.45, -d / 2 + 0.02); st.add(peg);
  const saw = F.miterSawStand({ w: 2.2 }); saw.position.set(-w / 2 + 0.45, 0, -0.4); saw.rotation.y = PI / 2; st.add(saw);
  const shelf = F.shelvingUnit({ w: 1.2, kind: 'steel', seed: 3 }); shelf.position.set(w / 2 - 0.3, 0, -1.2); shelf.rotation.y = -PI / 2; st.add(shelf);
  const chest = F.toolChest({ color: 'red' }); chest.position.set(-1.3, 0, -d / 2 + 0.3); st.add(chest);
  for (const [x, z] of [[1.2, 0.6], [1.9, 0.9]]) { const h = F.sawhorse({ w: 0.92 }); h.position.set(x, 0, z); h.rotation.y = 0.3; st.add(h); }
  const ply = Pr.sheetGood({ kind: 'plywood' }); ply.position.set(1.6, 0.76, 0.75); ply.rotation.y = 0.3; ply.scale.set(0.5, 1, 0.6); st.add(ply);
  const lamp = Pr.deskLamp({ lit: true }); lamp.position.set(1.15, 0.9, -d / 2 + 0.25); st.add(lamp);
  const clamp1 = Pr.wrench(); clamp1.position.set(-0.2, 0.9, -d / 2 + 0.6); st.add(clamp1);
  const gl = Pr.safetyGlasses(); gl.position.set(-0.4, 0.9, -d / 2 + 0.5); st.add(gl);
  const bed = Pr.dogBed({ color: 'gray' }); bed.position.set(-1.6, 0, 0.6); st.add(bed);
  group.add(mergeByMaterial(st));
  // the work: a pine 1x8 clamped at the front of the bench with a bone outline in pencil
  const by = 0.9 + 0.019, bz = -d / 2 + 0.62, bx = 0.35;
  const wood = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.019, 0.184), lumberMat()); wood.position.set(bx, 0.9 + 0.0095, bz); group.add(wood);
  const path = bonePath(bx, by + 0.002, bz, 0.5, 0.14);
  const lineGeo = new THREE.BufferGeometry().setFromPoints(path.map(p => new THREE.Vector3(...p)));
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0x2a2a2a })); line.userData.dynamic = true; group.add(line);
  // the finished sign (shown after the cut)
  const sign = boneSign(); sign.position.set(bx, by + 0.004, bz); sign.visible = false; group.add(sign);
  const jig = jigsaw(); jig.position.set(...path[0]); group.add(jig);
  const S = { pos: [bx, 0, bz + 1.05], yaw: 0, pitch: -0.55 };
  return {
    group, light: room.lightInfo.light, background: room.lightInfo.background,
    stations: { bench: S, door: { pos: [0.2, 0, d / 2 - 1.2], yaw: look(0.2, d / 2 - 1.2, 0.4, -d / 2), pitch: -0.15 } },
    path, wood, line, sign, jig, dogSpot: [-1.6, 0.6],
  };
}
function bonePath(cx, y, cz, L, W) {
  // a dog-bone outline (lobes at each end), traced clockwise from the left lobe's top
  const pts = [], r = W * 0.36, hx = L / 2 - r, hw = W * 0.2;
  const lobe = (sx, a0, a1, oz) => { for (let i = 0; i <= 8; i++) { const a = a0 + (a1 - a0) * i / 8; pts.push([cx + sx * hx + Math.cos(a) * r, y, cz + oz + Math.sin(a) * r]); } };
  pts.push([cx - hx + r * 0.6, y, cz - hw]);
  pts.push([cx + hx - r * 0.6, y, cz - hw]);
  lobe(1, PI * 1.15, PI * 2.15, -r * 0.75); lobe(1, PI * 1.85, PI * 2.85, r * 0.75);
  pts.push([cx + hx - r * 0.6, y, cz + hw]); pts.push([cx - hx + r * 0.6, y, cz + hw]);
  lobe(-1, PI * 0.15, PI * 1.15, r * 0.75); lobe(-1, PI * 0.85, PI * 1.85, -r * 0.75);
  pts.push([cx - hx + r * 0.6, y, cz - hw]);
  return pts;
}
function boneSign() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const x = c.getContext('2d');
  x.fillStyle = '#e8cc98'; x.fillRect(0, 0, 512, 160);
  x.fillStyle = '#5a3a22'; x.font = '800 86px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BISCUIT', 256, 84);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.13).rotateX(-PI / 2), new THREE.MeshLambertMaterial({ map: t }));
  m.userData.dynamic = true; return m;
}
function jigsaw() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.2), solid(0x2f6db0)); body.position.y = 0.075; g.add(body);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.04, 0.14), solid(0x222222)); handle.position.set(0, 0.14, -0.02); g.add(handle);
  const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.006, 0.16), glossy(0xb9bec4, 60)); shoe.position.y = 0.025; g.add(shoe);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.07, 0.008), glossy(0xdddddd, 80)); blade.position.set(0, -0.005, 0.06); g.add(blade);
  g.userData.dynamic = true; g.rotation.y = 0; return g;
}

/** A town softball field at golden hour: grass, skinned infield, bases, backstop, dugout bench. */
export function buildBallfield(ctx) {
  const s = sky({ time: 'golden', seed: 31 });
  const root = new THREE.Group(); root.name = 'ballfield';
  const st = new THREE.Group(), b = new Builder('field');
  st.add(ground({ size: 160, type: 'lawn', seed: 33, horizon: 420, y: -0.01 }));
  // skinned infield: a fan of dirt around the diamond (home plate at the origin, second base toward -Z)
  const dirt = groundMat('dirt'), base = 18.3, R = 24;
  const fan = new THREE.Shape(); fan.moveTo(0, 2.5);
  for (let i = 0; i <= 24; i++) { const a = -PI / 4 - 0.12 + (PI / 2 + 0.24) * i / 24; fan.lineTo(Math.sin(a) * R, -Math.cos(a) * R); }
  fan.lineTo(0, 2.5);
  const fg = new THREE.ShapeGeometry(fan, 24).rotateX(PI / 2); // shape y -> -z after rotation
  const fm = new THREE.Mesh(fg, new THREE.MeshLambertMaterial({ color: 0xb98c62, map: dirtTex(), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }));
  fm.position.y = 0.005; st.add(fm);
  // grass inside the base paths
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(base * 0.74, base * 0.74).rotateX(-PI / 2).rotateY(PI / 4), groundMatLawn());
  inner.position.set(0, 0.01, -base / Math.SQRT2); st.add(inner);
  // bases, plate, pitcher's mound and rubber
  const white = paint();
  const plate = new THREE.Shape(); plate.moveTo(-0.216, 0); plate.lineTo(0.216, 0); plate.lineTo(0.216, -0.216); plate.lineTo(0, -0.432); plate.lineTo(-0.216, -0.216); plate.lineTo(-0.216, 0);
  const pm = new THREE.Mesh(new THREE.ShapeGeometry(plate).rotateX(-PI / 2), new THREE.MeshLambertMaterial({ color: 0xf2f0ea })); pm.position.set(0, 0.02, -0.25); pm.rotation.y = PI; st.add(pm);
  for (const [x, z] of [[base / Math.SQRT2, -base / Math.SQRT2], [0, -base * Math.SQRT2], [-base / Math.SQRT2, -base / Math.SQRT2]]) b.box(white, 0.38, 0.07, 0.38, x, 0, z, { c: [0.95, 0.95, 0.93], r: [0, PI / 4, 0] });
  b.cyl(dirt, 2.4, 2.6, 0.12, 0, 0, -15.24, { c: [0.72, 0.56, 0.42] }); b.box(white, 0.6, 0.03, 0.15, 0, 0.12, -15.24, { c: [0.95, 0.95, 0.93] });
  // chalk lines down the foul lines
  for (const s2 of [-1, 1]) b.box(white, 0.08, 0.012, 30, s2 * 10.6, 0, -10.6, { c: [0.96, 0.96, 0.94], r: [0, s2 * PI / 4, 0] });
  // backstop and dugout bench (first-base side), outfield fence far off
  b.box(gloss(), 4.2, 0.08, 0.5, 6.5, 0.42, 2.2, { c: [0.32, 0.4, 0.5], r: [0, -PI / 4, 0] });
  for (const k of [-1.8, 1.8]) b.box(paint(), 0.08, 0.42, 0.4, 6.5 + k * 0.707, 0, 2.2 + k * 0.707, { c: [0.3, 0.3, 0.3] });
  const fieldTrees = []; for (let i = 0; i < 30; i++) { const a = -PI * 0.45 + PI * 0.9 * i / 29; fieldTrees.push({ species: ['oak', 'maple', 'cottonwood'][i % 3], x: Math.sin(a) * (95 + (i % 4) * 6), z: -Math.cos(a) * (95 + (i % 4) * 6), scale: 1 + (i % 3) * 0.15 }); }
  st.add(treeInstances(fieldTrees, { lod: 1, seed: 7 }));
  for (const s2 of [-1, 1]) { b.cyl(paint(), 0.18, 0.22, 18, s2 * 40, 0, -40, { c: [0.6, 0.6, 0.6] }); b.box(gloss(), 3.2, 1.4, 0.5, s2 * 40, 18, -40, { c: [0.3, 0.3, 0.32] }); }
  st.add(b.build('field'));
  const fence = OP.fence({ type: 'chain-link', points: [[-5.5, 3.8], [-2.5, 5.6], [2.5, 5.6], [5.5, 3.8]], height: 3.6, seed: 4 });
  st.add(fence);
  const outfield = OP.fence({ type: 'chain-link', points: Array.from({ length: 13 }, (_, i) => { const a = -PI / 4 + PI / 2 * i / 12; return [Math.sin(a) * 72, -Math.cos(a) * 72]; }), height: 1.4, seed: 5 });
  st.add(outfield);
  st.add(backdrop({ type: 'suburb-treeline', time: 'golden', seed: 38 }));
  const merged = mergeByMaterial(st); root.add(s.dome); root.add(merged);
  // the ball (dynamic), a bat in the user's hands' reach (shown leaning on the fence before the at-bat)
  const ball = ctx.kit.props.softball(); ball.userData.dynamic = true; ball.position.set(0, 1.0, -14.6); root.add(ball);
  return {
    group: root, update: s.update, light: s.light, background: s.background, fog: s.fog,
    stations: { plate: { pos: [0.55, 0, 0.35], yaw: look(0.55, 0.35, 0, -15), pitch: -0.12 }, bench: { pos: [5.2, 0, 3.6], yaw: look(5.2, 3.6, 7, 1.8), pitch: -0.2 } },
    ball, mound: [0, 0.12, -15.24],
  };
}
function groundMatLawn() { return new THREE.MeshLambertMaterial({ color: 0x5f8a43, polygonOffset: true, polygonOffsetFactor: -2 }); }
let _dt = null;
function dirtTex() {
  if (_dt) return _dt;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#c9a07a'; x.fillRect(0, 0, 256, 256);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) { const v = 150 + r() * 80; x.fillStyle = `rgba(${v},${v * 0.78},${v * 0.6},0.35)`; x.fillRect(r() * 256, r() * 256, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 10); t.colorSpace = THREE.SRGBColorSpace; _dt = t; return t;
}

/** Dee's backyard after work: patio, picnic table, string lights at dusk. */
export function buildBackyard(ctx) {
  const s = ctx.kit.outdoor.backyard({ time: 'dusk', seed: 6, style: 'ranch' });
  const p = s.stations[0];
  return { group: s.group, update: s.update, light: s.light, background: s.background, fog: s.fog, stations: { patio: { pos: p.pos, yaw: p.yaw, pitch: -0.2 } }, patio: p.pos };
}
export { station };

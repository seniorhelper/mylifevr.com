// A generic narrow-body flight deck built from primitives and canvas-drawn screens.
// Origin: cockpit floor center between the seats. -Z is forward. Captain sits left (x < 0), first officer right.
// No real manufacturer layout, names or logos; the screen graphics are calm and steady.
import * as THREE from '../../three.js';
import { canvasTexture, mergeByMaterial } from '../../kit/util.js';
import { PI, V, lam, pho, basic, box, cyl, sph, grp, dyn, compact, rounded, quad, shadeY, speckle, clamp } from './common.js';
import { SLOT, slotUV, atlasFor, pfdTape } from './displays.js';

export const EYE = V(-0.52, 1.2, 0.0);          // captain's seated eye point
export const FO_EYE = V(0.52, 1.2, 0.0);

// ------------------------------------------------------------------ textures
const panelTex = () => canvasTexture('pl-panel', (c, w, h) => {
  c.fillStyle = '#6a7076'; c.fillRect(0, 0, w, h);
  speckle(c, w, h, 3, 4000, 0.05);
  c.strokeStyle = 'rgba(30,34,38,0.5)'; c.lineWidth = 2;
  for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo(i * w / 8, 0); c.lineTo(i * w / 8, h); c.stroke(); }
  c.fillStyle = 'rgba(25,28,30,0.55)';
  for (let i = 0; i < 8; i++) for (const yy of [6, h - 6]) { c.beginPath(); c.arc(i * w / 8 + 8, yy, 2.5, 0, 7); c.fill(); c.beginPath(); c.arc((i + 1) * w / 8 - 8, yy, 2.5, 0, 7); c.fill(); }
}, { w: 512, h: 128, repeat: [1, 1] });

/** Overhead panel: switch rows and push-button annunciators in labeled sections (generic). */
const overheadTex = () => canvasTexture('pl-overhead', (c, w, h) => {
  c.fillStyle = '#5c6268'; c.fillRect(0, 0, w, h);
  speckle(c, w, h, 8, 5000, 0.05);
  const secs = [
    [0.02, 0.04, 0.30, 0.30, 'ELEC'], [0.34, 0.04, 0.32, 0.30, 'FUEL'], [0.70, 0.04, 0.28, 0.30, 'HYD'],
    [0.02, 0.38, 0.30, 0.28, 'AIR'], [0.34, 0.38, 0.32, 0.28, 'ANTI-ICE'], [0.70, 0.38, 0.28, 0.28, 'APU'],
    [0.02, 0.70, 0.62, 0.26, 'EXTERIOR LIGHTS'], [0.68, 0.70, 0.30, 0.26, 'SIGNS'],
  ];
  c.font = 'bold 20px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const [x, y, sw, sh, name] of secs) {
    const X = x * w, Y = y * h, W = sw * w, H = sh * h;
    c.strokeStyle = 'rgba(235,238,240,0.75)'; c.lineWidth = 2; c.strokeRect(X, Y + 12, W, H - 12);
    c.fillStyle = '#5c6268'; c.fillRect(X + W / 2 - 70, Y + 2, 140, 22);
    c.fillStyle = '#eef0f0'; c.fillText(name, X + W / 2, Y + 13);
    // push buttons (dark squares with dim captions) and switch slots
    const n = Math.max(3, Math.round(W / 60));
    for (let i = 0; i < n; i++) {
      const bx = X + 14 + i * (W - 28) / n, by = Y + 36;
      c.fillStyle = '#1d2125'; c.fillRect(bx, by, 34, 30);
      c.fillStyle = 'rgba(200,205,210,0.35)'; c.fillRect(bx + 4, by + 19, 26, 3);
      c.fillStyle = '#1d2125'; c.fillRect(bx + 10, by + 46, 14, 26);
      c.fillStyle = '#d9dcde'; c.font = 'bold 12px sans-serif'; c.fillText(['ON', 'OFF', 'AUTO'][i % 3], bx + 17, by + 82);
    }
    c.font = 'bold 20px sans-serif';
  }
}, { w: 1024, h: 512, wrap: false });

/** Glareshield mode panel: generic windows for speed, heading, altitude, vertical speed. */
const mcpTex = () => canvasTexture('pl-mcp', (c, w, h) => {
  c.fillStyle = '#4e545a'; c.fillRect(0, 0, w, h);
  const wins = [['SPD', '250', 0.08], ['HDG', '270', 0.30], ['ALT', '5000', 0.52], ['V/S', '- - - -', 0.76]];
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const [lab, val, x] of wins) {
    c.fillStyle = '#e9ecee'; c.font = 'bold 26px sans-serif'; c.fillText(lab, x * w + 70, 22);
    c.fillStyle = '#0b0d0f'; c.fillRect(x * w + 10, 40, 120, 48);
    c.fillStyle = '#f0c36a'; c.font = 'bold 34px monospace'; c.fillText(val, x * w + 70, 65);
  }
  for (let i = 0; i < 6; i++) { c.fillStyle = '#2a2f34'; c.fillRect(30 + i * 165, 98, 80, 22); c.fillStyle = '#c8cdd0'; c.font = 'bold 14px sans-serif'; c.fillText(['A/P', 'A/T', 'LNAV', 'VNAV', 'LOC', 'APP'][i], 70 + i * 165, 109); }
}, { w: 1024, h: 128, wrap: false });
const efisTex = () => canvasTexture('pl-efis', (c, w, h) => {
  c.fillStyle = '#4e545a'; c.fillRect(0, 0, w, h);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#e9ecee'; c.font = 'bold 22px sans-serif'; c.fillText('BARO', w * 0.25, 20); c.fillText('RANGE', w * 0.75, 20);
  c.fillStyle = '#0b0d0f'; c.fillRect(w * 0.08, 36, w * 0.34, 40); c.fillStyle = '#f0c36a'; c.font = 'bold 28px monospace'; c.fillText('29.92', w * 0.25, 57);
  c.fillStyle = '#c8cdd0'; c.font = 'bold 16px sans-serif'; c.fillText('WXR', w * 0.62, 100); c.fillText('TERR', w * 0.86, 100);
}, { w: 256, h: 128, wrap: false });
const cduKeysTex = () => canvasTexture('pl-cdukeys', (c, w, h) => {
  c.fillStyle = '#3e4449'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#16191c';
  for (let r = 0; r < 6; r++) for (let k = 0; k < 6; k++) c.fillRect(10 + k * 41, 12 + r * 40, 34, 30);
  c.fillStyle = 'rgba(230,232,234,0.8)'; for (let r = 0; r < 6; r++) for (let k = 0; k < 6; k++) c.fillRect(18 + k * 41, 25 + r * 40, 18, 3);
}, { w: 256, h: 256, wrap: false });
const radioTex = () => canvasTexture('pl-radio', (c, w, h) => {
  c.fillStyle = '#4b5157'; c.fillRect(0, 0, w, h);
  for (let r = 0; r < 3; r++) {
    const y = 10 + r * 82;
    c.strokeStyle = 'rgba(220,224,226,0.5)'; c.lineWidth = 2; c.strokeRect(6, y, w - 12, 72);
    c.fillStyle = '#0b0d0f'; c.fillRect(20, y + 14, 90, 30); c.fillRect(w - 110, y + 14, 90, 30);
    c.fillStyle = '#f0c36a'; c.font = 'bold 22px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(['121.80', '118.30', '7000'][r], 65, y + 30); c.fillText(['124.35', '119.10', 'TA/RA'][r], w - 65, y + 30);
  }
}, { w: 256, h: 256, wrap: false });

// ------------------------------------------------------------------ helpers
/** A box from point a to point b (centerline), w wide, d deep. */
function bar(m, a, b, w, d) {
  const len = a.distanceTo(b), o = new THREE.Mesh(new THREE.BoxGeometry(w, d, len), m);
  o.position.copy(a).add(b).multiplyScalar(0.5); o.lookAt(b); return o;
}
/** A screen quad mapped to one atlas slot. */
function screen(slot, w, h) {
  const g = new THREE.PlaneGeometry(w, h), [u0, v0, u1, v1] = slotUV(slot), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) { uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0); }
  return g;
}

/**
 * Build the flight deck. Returns { group, parts, targets, screens, setPhase(name), setTape(...), update(dt) }.
 */
export function buildCockpit() {
  const root = grp('cockpit');
  const S = grp('cockpit-static');
  // ---- materials
  const shell = lam(0x9aa1a8, { vertexColors: true }), shellDark = lam(0x6c737a);
  const panelM = lam(0xffffff, { map: panelTex(), emissive: 0x15181b });
  const darkTrim = lam(0x3e4449), bezel = pho(0x1b1e21, 30, 0x2a2a2a), black = lam(0x1c1f22);
  const carpet = lam(0x4a4e54, { vertexColors: true }), seatM = lam(0x3a3e43), sheep = lam(0xa89e8e), metal = pho(0x9ea4a9, 60, 0x666666);
  const glareM = lam(0x34383c), knob = pho(0x1c1e20, 40, 0x444444);
  const frameM = lam(0x8a9096);

  // ---- floor and lower shell
  { const g = shadeY(new THREE.BoxGeometry(2.0, 0.06, 2.3).translate(0, -0.03, -0.1), -0.06, 0, 0.85, 1); S.add(new THREE.Mesh(g, carpet)); }
  // side walls (below the windows) and side consoles
  for (const sx of [-1, 1]) {
    const wall = new THREE.Mesh(shadeY(new THREE.BoxGeometry(0.06, 0.95, 1.9).translate(sx * 1.02, 0.475, 0.0), 0, 0.95, 0.65, 1.0), shell); S.add(wall);
    S.add(box(0.22, 0.07, 1.3, shellDark, sx * 0.9, 0.6, -0.15));                     // console top
    S.add(box(0.2, 0.6, 1.3, shell, sx * 0.9, 0.29, -0.15));                          // console body
    // upper side wall above the windows, curving into the ceiling
    S.add(new THREE.Mesh(shadeY(new THREE.BoxGeometry(0.06, 0.45, 1.6).translate(sx * 1.0, 1.66, 0.15), 1.4, 1.9, 0.85, 1.0), shell));
  }
  // ceiling (behind the overhead panel)
  S.add(new THREE.Mesh(shadeY(new THREE.BoxGeometry(2.06, 0.06, 1.4).translate(0, 1.92, 0.35), 1.89, 1.95, 0.9, 1.0), shell));
  // back bulkhead with the flight deck door and a folded jumpseat
  S.add(new THREE.Mesh(shadeY(new THREE.BoxGeometry(2.06, 1.95, 0.06).translate(0, 0.975, 1.05), 0, 1.95, 0.6, 1.0), shell));
  S.add(box(0.8, 1.9, 0.03, lam(0x4c5258), 0.25, 0.96, 1.015));
  S.add(box(0.05, 0.2, 0.05, metal, 0.6, 1.0, 1.0));
  S.add(box(0.45, 0.06, 0.4, seatM, -0.55, 0.95, 0.98));                               // folded jumpseat
  // under-panel knee well and rudder pedals
  S.add(box(1.96, 0.5, 0.3, black, 0, 0.25, -1.0));
  for (const sx of [-1, 1]) for (const px of [-0.09, 0.09]) { const p = box(0.08, 0.2, 0.03, darkTrim, sx * 0.52 + px, 0.15, -0.8); p.rotation.x = -0.4; S.add(p); }

  // ---- main instrument panel (tilted slightly back)
  const panelZ = -0.78;
  { const pg = new THREE.BoxGeometry(1.9, 0.42, 0.06); const pm = new THREE.Mesh(pg, panelM); pm.position.set(0, 0.76, panelZ - 0.03); pm.rotation.x = -0.12; S.add(pm); }
  { const cp = box(0.3, 0.2, 0.06, panelM, 0, 0.55, panelZ - 0.03); cp.rotation.x = -0.12; S.add(cp); }         // center column (lower screen)
  const scrW = 0.205, scrH = 0.205;
  const screenAt = { capPFD: [-0.70, 0.80], capND: [-0.44, 0.80], eicas: [0, 0.80], foND: [0.44, 0.80], foPFD: [0.70, 0.80], lower: [0, 0.6] };
  const scrGeos = [];
  const tilt = new THREE.Euler(-0.12, 0, 0);
  const onPanel = (x, y, out = 0.0) => { const z = panelZ - (y - 0.76) * Math.tan(0.12) + out; return V(x, y + out * Math.sin(0.12), z); };
  for (const [name, [x, y]] of Object.entries(screenAt)) {
    const p = onPanel(x, y, 0.004), k = name === 'lower' ? 0.72 : 1;
    const b = rounded(scrW * k + 0.03, scrH * k + 0.03, 0.025, 0.012, bezel, p.x, p.y, p.z); b.rotation.copy(tilt); S.add(b);
    const g = screen(SLOT[name], scrW * k, scrH * k); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(tilt)); g.translate(p.x, p.y, p.z + 0.0135);
    scrGeos.push(g);
  }
  // gear lever on the center panel, standby instrument, clock
  const gearPivot = onPanel(0.2, 0.6, 0.02);
  const gearLever = (() => { const g = dyn('gearLever'); g.add(box(0.016, 0.11, 0.016, metal, 0, 0.055, 0)); const wheel = cyl(0.03, 0.03, 0.022, lam(0xe8e6e0), 0, 0.115, 0, 18); wheel.rotation.z = PI / 2; g.add(wheel); return compact(g); })();
  gearLever.position.copy(gearPivot); gearLever.rotation.x = -0.25; root.add(gearLever);
  S.add(box(0.06, 0.12, 0.03, bezel, 0.2, 0.64, gearPivot.z - 0.01));
  { const p = onPanel(-0.2, 0.6, 0.005); const sb = rounded(0.1, 0.1, 0.02, 0.01, bezel, p.x, p.y, p.z); sb.rotation.copy(tilt); S.add(sb); }

  // ---- glareshield: a shaped hood under the windshield sill, with the mode panel on its face
  { const sh = new THREE.Shape([new THREE.Vector2(-0.95, 0.72), new THREE.Vector2(0.95, 0.72), new THREE.Vector2(0.95, 0.86), new THREE.Vector2(0.86, 0.9), new THREE.Vector2(0, 1.1), new THREE.Vector2(-0.86, 0.9), new THREE.Vector2(-0.95, 0.86)]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false }); g.rotateX(-PI / 2); g.translate(0, 1.02, 0); S.add(new THREE.Mesh(g, glareM)); }
  S.add(box(1.9, 0.095, 0.04, glareM, 0, 1.0, -0.74));
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.085), basic(0xd8d8d8, { map: mcpTex() })); m.position.set(0, 1.0, -0.718); S.add(m); }
  const baro = {};
  for (const sx of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.085), basic(0xd8d8d8, { map: efisTex() })); m.position.set(sx * 0.7, 1.0, -0.718); S.add(m);
    const k = cyl(0.015, 0.017, 0.02, knob, sx * 0.7 - 0.05, 0.984, -0.706, 16); k.rotation.x = PI / 2;
    const kb = k; kb.userData.dynamic = true; kb.name = 'baro' + (sx < 0 ? 'L' : 'R'); root.add(kb); baro[sx < 0 ? 'L' : 'R'] = kb;
  }
  for (const x of [-0.31, -0.09, 0.13, 0.36]) { const k = cyl(0.013, 0.015, 0.018, knob, x, 0.982, -0.708, 14); k.rotation.x = PI / 2; S.add(k); }

  // ---- windshield and side windows: frames (posts) and faint glass
  const sill = 1.065, top = 1.5;
  const W = {
    c0: V(0, sill, -1.1), c1: V(0, top, -0.8),
    l0: V(-0.86, sill, -0.9), l1: V(-0.78, top, -0.6), r0: V(0.86, sill, -0.9), r1: V(0.78, top, -0.6),
    lc0: V(-1.0, sill - 0.05, -0.42), lc1: V(-0.92, top - 0.06, -0.3), rc0: V(1.0, sill - 0.05, -0.42), rc1: V(0.92, top - 0.06, -0.3),
    ls0: V(-1.02, 0.98, 0.2), ls1: V(-0.96, 1.4, 0.2), rs0: V(1.02, 0.98, 0.2), rs1: V(0.96, 1.4, 0.2),
  };
  const post = (a, b, w = 0.07) => S.add(bar(frameM, a, b, w, 0.06));
  post(W.c0, W.c1, 0.06); post(W.l0, W.l1, 0.07); post(W.r0, W.r1, 0.07); post(W.lc0, W.lc1, 0.07); post(W.rc0, W.rc1, 0.07); post(W.ls0, W.ls1, 0.07); post(W.rs0, W.rs1, 0.07);
  for (const [a, b] of [[W.c0, W.l0], [W.c0, W.r0], [W.l0, W.lc0], [W.r0, W.rc0]]) S.add(bar(frameM, a, b, 0.05, 0.05));
  for (const [a, b] of [[W.c1, W.l1], [W.c1, W.r1], [W.l1, W.lc1], [W.r1, W.rc1], [W.lc1, W.ls1], [W.rc1, W.rs1]]) S.add(bar(frameM, a, b, 0.07, 0.06));
  S.add(bar(frameM, W.lc0, W.ls0, 0.05, 0.05)); S.add(bar(frameM, W.rc0, W.rs0, 0.05, 0.05));
  // header above the windshield up to the overhead panel
  S.add(new THREE.Mesh(shadeY(new THREE.BoxGeometry(1.9, 0.05, 0.45).translate(0, top + 0.03, -0.6), top, top + 0.05, 0.75, 0.9), shell));
  // faint glass
  const gl = new THREE.MeshPhongMaterial({ color: 0xbfd2dc, transparent: true, opacity: 0.07, depthWrite: false, shininess: 90, specular: 0x777777, side: THREE.DoubleSide });
  const glass = grp('glass',
    quad(gl, W.l0, W.c0, W.c1, W.l1), quad(gl, W.c0, W.r0, W.r1, W.c1),
    quad(gl, W.lc0, W.l0, W.l1, W.lc1), quad(gl, W.r0, W.rc0, W.rc1, W.r1));
  glass.userData.dynamic = true; root.add(compact(glass));

  // ---- overhead panel (slanted, facing down and back) with switch rows
  const ohA = V(0, 1.585, -0.62), ohB = V(0, 1.86, 0.36);
  const ohSlope = Math.atan2(ohB.y - ohA.y, ohB.z - ohA.z);
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.86, ohA.distanceTo(ohB)), basic(0xb4b8bc, { map: overheadTex() }));
    m.position.copy(ohA).add(ohB).multiplyScalar(0.5); m.rotation.x = PI / 2 - ohSlope; S.add(m); }
  // a frame around it and rows of 3D toggles
  const ohN = V(0, -Math.cos(ohSlope), Math.sin(ohSlope));      // panel normal, pointing down and aft toward the crew
  const ohPt = (x, f, out = 0) => ohA.clone().lerp(ohB, f).add(V(x, 0, 0)).addScaledVector(ohN, out);
  for (const sx of [-1, 1]) S.add(bar(darkTrim, ohPt(sx * 0.45, 0), ohPt(sx * 0.45, 1), 0.03, 0.04));
  const toggles = grp('toggles');
  for (const f of [0.17, 0.44, 0.76]) for (let i = 0; i < 12; i++) {
    const x = -0.38 + i * 0.069; const p = ohPt(x, f, 0.012);
    const t = box(0.008, 0.008, 0.03, metal, p.x, p.y, p.z); t.lookAt(p.clone().addScaledVector(ohN, 1)); toggles.add(t);
  }
  S.add(toggles);
  // the beacon switch (lights section, front left) and the power section, as separate selectable parts
  const beaconP = ohPt(-0.33, 0.9, 0.014);
  const beacon = compact(dyn('beacon', box(0.05, 0.04, 0.006, lam(0x1d2125), 0, 0, -0.012), box(0.03, 0.012, 0.012, lam(0xc9463c), 0, 0, 0.004)));
  beacon.position.copy(beaconP); beacon.lookAt(beaconP.clone().addScaledVector(ohN, 1)); root.add(beacon);
  const powerP = ohPt(-0.24, 0.14, 0.02);

  // ---- center pedestal: two flight computers (CDUs) on a sloped front, thrust levers, speed brake, flap lever, radios
  S.add(new THREE.Mesh(shadeY(new THREE.BoxGeometry(0.42, 0.55, 1.2).translate(0, 0.275, -0.14), 0, 0.55, 0.6, 1.0), shell));
  const CDU = { y: 0.64, z: -0.42, a: -1.0 };
  { const fw = box(0.42, 0.32, 0.03, shellDark, 0, CDU.y - 0.02 * Math.cos(1.0), CDU.z - 0.02 * Math.sin(1.0)); fw.rotation.x = CDU.a; S.add(fw); }
  S.add(box(0.42, 0.2, 0.3, shell, 0, 0.5, -0.6));
  const cduMat = basic(0xbcbcbc, { map: cduKeysTex() });
  const cduGeo = [];
  for (const sx of [-1, 1]) {
    const base = grp('cdu');
    base.add(box(0.17, 0.26, 0.02, darkTrim, 0, 0, 0));
    const keys = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.12), cduMat); keys.position.set(0, -0.055, 0.011); base.add(keys);
    base.position.set(sx * 0.1, CDU.y, CDU.z); base.rotation.x = CDU.a; S.add(base);
    const sg = screen(sx < 0 ? SLOT.cduL : SLOT.cduR, 0.13, 0.09); sg.translate(0, 0.06, 0.0115); sg.applyMatrix4(new THREE.Matrix4().makeRotationX(CDU.a)); sg.translate(sx * 0.1, CDU.y, CDU.z);
    cduGeo.push(sg);
  }
  // pedestal top plate and the radio panel
  S.add(box(0.42, 0.03, 0.72, darkTrim, 0, 0.555, 0.1));
  const radio = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), basic(0xc4c4c4, { map: radioTex() })); radio.rotation.x = -PI / 2; radio.position.set(0, 0.572, 0.27); S.add(radio);
  // thrust levers (pivot at the pedestal top; rotation.x: + = idle (pulled back), - = forward)
  const thrust = (() => { const g = dyn('thrust');
    for (const sx of [-1, 1]) { const lv = grp('lever'); lv.add(box(0.022, 0.2, 0.025, metal, 0, 0.1, 0)); lv.add(rounded(0.06, 0.035, 0.04, 0.015, lam(0x26292c), 0, 0.2, 0)); lv.position.x = sx * 0.045; g.add(lv); }
    g.add(box(0.12, 0.015, 0.02, lam(0x26292c), 0, 0.19, 0.02)); return compact(g); })();
  thrust.position.set(0, 0.57, -0.12); thrust.rotation.x = 0.45; root.add(thrust);
  S.add(box(0.14, 0.006, 0.26, black, 0, 0.571, -0.12));                                            // thrust lever slots
  const speedBrake = compact(dyn('speedBrake', box(0.016, 0.12, 0.016, metal, 0, 0.06, 0), box(0.05, 0.025, 0.035, lam(0x5a5e62), 0, 0.12, 0)));
  speedBrake.position.set(-0.165, 0.57, -0.08); speedBrake.rotation.x = 0.5; root.add(speedBrake);
  S.add(box(0.03, 0.006, 0.22, black, 0.165, 0.571, -0.08));                                        // flap gate slot
  const flap = compact(dyn('flap', box(0.016, 0.12, 0.016, metal, 0, 0.06, 0), rounded(0.06, 0.03, 0.045, 0.01, lam(0xd8d6d0), 0, 0.12, 0)));
  flap.position.set(0.165, 0.57, -0.08); flap.rotation.x = 0.35; root.add(flap);
  S.add(box(0.04, 0.03, 0.06, lam(0x8a2f2a), -0.15, 0.58, 0.07));                                   // parking brake handle

  // ---- control columns (yokes)
  for (const sx of [-1, 1]) {
    const c = grp('yoke');
    c.add(bar(darkTrim, V(0, 0.05, -0.66), V(0, 0.62, -0.5), 0.06, 0.05));
    c.add(box(0.08, 0.06, 0.06, darkTrim, 0, 0.66, -0.48));
    c.add(box(0.3, 0.03, 0.035, lam(0x2a2d30), 0, 0.68, -0.46));
    for (const hx of [-1, 1]) { const h = box(0.035, 0.11, 0.04, lam(0x2a2d30), hx * 0.15, 0.72, -0.46); h.rotation.z = hx * -0.15; c.add(h); }
    c.add(box(0.1, 0.07, 0.005, lam(0xe8e4d8), 0, 0.7, -0.476));                                  // checklist card clip
    c.position.x = sx * 0.52; S.add(c);
  }

  // ---- seats
  for (const sx of [-1, 1]) {
    const s = grp('seat'), x = sx * 0.52;
    s.add(cyl(0.06, 0.08, 0.3, metal, 0, 0.15, 0.1, 12), box(0.5, 0.05, 0.5, darkTrim, 0, 0.32, 0.12));
    s.add(rounded(0.48, 0.47, 0.11, 0.05, sheep, 0, 0.395, 0.12).rotateX(-PI / 2));
    const back = rounded(0.48, 0.78, 0.12, 0.06, sheep, 0, 0.82, 0.42); back.rotation.x = -0.17; s.add(back);
    const head = rounded(0.3, 0.18, 0.1, 0.04, seatM, 0, 1.25, 0.5); head.rotation.x = -0.17; s.add(head);
    for (const ax of [-1, 1]) s.add(rounded(0.06, 0.05, 0.36, 0.02, seatM, ax * 0.28, 0.62, 0.2));
    s.position.x = x; S.add(s);
  }
  // ---- crew things: a tablet on the left side window mount, a headset, a coffee, a flashlight, the captain's bag
  const efb = grp('efb', box(0.26, 0.18, 0.012, darkTrim, 0, 0, 0));
  { const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.16), basic(0xffffff, { map: efbTex() })); sc.position.z = 0.007; efb.add(sc); }
  efb.position.set(-0.86, 0.86, -0.32); efb.rotation.set(-0.35, 0.95, 0); S.add(efb);
  S.add(cyl(0.035, 0.03, 0.1, lam(0xf2efe8), 0.84, 0.69, -0.2, 14));                       // coffee cup on the FO's console
  S.add(cyl(0.032, 0.032, 0.005, lam(0x4a3020), 0.84, 0.74, -0.2, 14));
  S.add(cyl(0.018, 0.018, 0.2, lam(0x1c1c1c), -0.9, 0.68, 0.15, 10).rotateX(PI / 2));      // flashlight
  { const hs = grp('headset', new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.01, 6, 16, PI), darkTrim), box(0.05, 0.06, 0.03, darkTrim, -0.08, -0.02, 0), box(0.05, 0.06, 0.03, darkTrim, 0.08, -0.02, 0)); hs.position.set(-0.88, 0.67, -0.6); hs.rotation.set(-PI / 2, 0, 0.4); S.add(hs); }
  S.add(rounded(0.42, 0.3, 0.22, 0.03, lam(0x232527), -0.78, 0.15, 0.62));                 // flight bag behind the seat

  // merge the static deck (one mesh per material) and add the screens as one draw call
  root.add(mergeByMaterial(S));
  const screenGeo = new THREE.BufferGeometry();
  { const parts = [...scrGeos, ...cduGeo]; const pos = [], uv = [], idx = []; let off = 0; for (const g of parts) { const p = g.attributes.position, u = g.attributes.uv, ix = g.index; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); uv.push(u.getX(i), u.getY(i)); } for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + off); off += p.count; } screenGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); screenGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); screenGeo.setIndex(idx); screenGeo.computeVertexNormals(); }
  const screenMat = new THREE.MeshBasicMaterial({ map: atlasFor('gate'), toneMapped: false, color: 0xe8ece8 });
  const screens = new THREE.Mesh(screenGeo, screenMat); screens.name = 'screens'; screens.userData.dynamic = true; root.add(screens);

  // scrolling tapes over the captain's PFD (shown only while a callout task needs them)
  const ptrM = basic(0xffffff);
  const mkTape = (tape, dx, w) => {
    const t = tape.tex.clone(); t.needsUpdate = true; t.repeat.set(1, 0.25); t.wrapT = THREE.ClampToEdgeWrapping;
    const m = dyn('tape');
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, scrH * 0.62), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: 0xe8ece8 }));
    const ptr = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.06, 0.0035), ptrM); ptr.position.z = 0.0008;
    m.add(face, ptr);
    m.rotation.copy(tilt); m.position.copy(onPanel(screenAt.capPFD[0] + dx, screenAt.capPFD[1] + scrH * 0.03, 0.004 + 0.0155));
    m.visible = false; m.userData.range = tape; m.userData.face = face;
    root.add(m); return m;
  };
  const tapes = {
    speed: mkTape(pfdTape('spd', { min: 0, max: 200, minor: 5, major: 20, marks: [{ v: 80, text: '80' }, { v: 135, text: 'V1' }, { v: 145, text: 'VR' }] }), -scrW * 0.41, scrW * 0.13),
    ra: mkTape(pfdTape('ra', { min: 0, max: 700, minor: 10, major: 100, marks: [{ v: 500, text: '500' }, { v: 200, text: 'MIN' }, { v: 30, text: 'FLR' }], right: true }), scrW * 0.375, scrW * 0.15),
  };
  /** Show a PFD tape at value v (null hides it). The tape window spans `span` units around v. */
  const setTape = (name, v, span) => {
    const m = tapes[name]; if (!m) return; const map = m.userData.face.material.map;
    if (v === null || v === undefined) { m.visible = false; return; }
    const { min, max } = m.userData.range, f = span / (max - min);
    m.visible = true; map.repeat.set(1, f); map.offset.set(0, (v - min) / (max - min) - f / 2);
  };

  // ---- selectable proxies for steps that live on a printed panel (no separate mesh)
  const hidM = new THREE.MeshBasicMaterial({ visible: false });
  const proxy = (name, p, r) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r / 0.9, 8, 6), hidM); o.name = name; o.position.copy(p); o.userData.radius = r; o.userData.dynamic = true; root.add(o); return o; };
  const fuelPt = onPanel(screenAt.eicas[0], screenAt.eicas[1] - 0.05, 0.02);
  const targets = {
    power: proxy('power', powerP, 0.09),
    fuel: proxy('fuel', fuelPt, 0.07),
    cdu: proxy('cdu', V(-0.1, CDU.y + 0.03, CDU.z + 0.01), 0.08),
    baro: baro.L, baroR: baro.R,
    beacon,
    thrust, flap, gear: gearLever, speedBrake,
    pfd: proxy('pfd', onPanel(screenAt.capPFD[0], screenAt.capPFD[1], 0.02), 0.09),
    nd: proxy('nd', onPanel(screenAt.capND[0], screenAt.capND[1], 0.02), 0.09),
    ndPlane: { center: onPanel(screenAt.capND[0], screenAt.capND[1], 0.018), tilt: -0.12, size: scrW },
  };
  const phase = { name: 'gate' };
  return {
    group: root, targets, tapes, screens, thrust, flap, gearLever, beacon,
    setPhase(name) { phase.name = name; screenMat.map = atlasFor(name); screenMat.needsUpdate = true; },
    setTape,
    /** Lever poses: thrust 0 idle .. 1 takeoff; flap 0 up .. 1 full; gear 0 up .. 1 down. */
    setThrust(f) { thrust.rotation.x = 0.45 - clamp(f, 0, 1) * 0.75; },
    setFlap(f) { flap.rotation.x = 0.35 - clamp(f, 0, 1) * 0.8; },
    setGear(f) { gearLever.rotation.x = -0.25 + (1 - clamp(f, 0, 1)) * 0.7; },
    setBeacon(on) { const t = beacon.children[1] || beacon.children[0]; t.rotation.x = on ? -0.6 : 0.4; },
  };
}

/** The tablet screen: a calm checklist page (generic). */
const efbTex = () => canvasTexture('pl-efb', (c, w, h) => {
  c.fillStyle = '#f3f1ec'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#2f5f9a'; c.fillRect(0, 0, w, 30);
  c.fillStyle = '#fff'; c.font = 'bold 18px sans-serif'; c.textBaseline = 'middle'; c.fillText('FLIGHT FOLDER', 12, 16);
  c.fillStyle = '#26303a'; c.font = '15px sans-serif';
  ['Weather: VFR, light winds', 'Route: as filed', 'Fuel: plan + reserve', 'Notices: taxiway B closed'].forEach((t, i) => c.fillText(t, 14, 56 + i * 26));
}, { w: 256, h: 256, wrap: false });

export { V, PI };
void sph;

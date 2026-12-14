// Astronaut life: the cupola (robotics workstation, Earth below, arriving cargo ship) and the spacewalk worksite.
import * as THREE from '../../three.js';
import { mergeByMaterial, canvasTexture, rng } from '../../kit/util.js';
import { buildCupola as kitCupola } from '../../kit/room.js';
import { emissive, viewMat } from '../../kit/mats.js';
import { earthFromOrbit } from '../../kit/outdoor.js';
import { cargoSpacecraft, robotArm, stationExterior } from '../../kit/vehicles.js';
import { PI, V, lam, pho, basic, box, cyl, plane, grp, bar, labelTex } from './common.js';
import * as SP from './props.js';

const D2R = PI / 180;

// ---------------------------------------------------------------- helpers
/** A flat quad from four corners (counter-clockwise seen from the front), with UVs scaled in meters. */
function quad(a, b, c, d, mat, uvScale = 1) {
  const g = new THREE.BufferGeometry();
  const p = [...a, ...b, ...c, ...d];
  const e1 = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), e2 = new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
  const n = new THREE.Vector3().crossVectors(e1, e2).normalize();
  const lu = e1.length() / uvScale, lv = e2.length() / uvScale;
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([...n.toArray(), ...n.toArray(), ...n.toArray(), ...n.toArray()], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, lu, 0, lu, lv, 0, lv], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return new THREE.Mesh(g, mat);
}
/** Light station wall panels with seams and rivets (repeats every meter). */
const panelTex = () => canvasTexture('ast-cup-panel', (c, W, H) => {
  c.fillStyle = '#dcdcd6'; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#9a9c98'; c.lineWidth = 6; c.strokeRect(3, 3, W - 6, H - 6);
  c.strokeStyle = '#b9bab5'; c.lineWidth = 3; c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.stroke();
  c.fillStyle = '#8f918d'; for (const [x, y] of [[20, 20], [W - 20, 20], [20, H - 20], [W - 20, H - 20], [W / 2 + 14, H / 2], [W / 2 - 14, H / 2]]) { c.beginPath(); c.arc(x, y, 5, 0, PI * 2); c.fill(); }
  c.fillStyle = '#c9cac5'; c.fillRect(W * 0.62, H * 0.62, W * 0.26, H * 0.24);
}, { w: 256, h: 256 });

/** Point on the Earth sphere seen from `eye` along direction (azimuth right of -Z, elevation), or null. */
function hitSphere(eye, center, R, az, el, out = new THREE.Vector3()) {
  const d = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  const oc = new THREE.Vector3().subVectors(eye, center), b = oc.dot(d), c = oc.lengthSq() - R * R, disc = b * b - c;
  if (disc < 0) return null;
  return out.copy(eye).addScaledVector(d, -b - Math.sqrt(disc));
}

/** Painted Earth features for the photo game (transparent edges). */
const featureTex = (kind) => canvasTexture('ast-feat-' + kind, (c, W, H) => {
  const r = rng(kind.length * 31 + 7);
  c.clearRect(0, 0, W, H);
  const soft = (x, y, rad, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, rad, 0, PI * 2); c.fill(); };
  if (kind === 'storm') {
    soft(W / 2, H / 2, W * 0.48, 'rgba(250,252,255,A)', 0.85);
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineCap = 'round';
    for (let arm = 0; arm < 3; arm++) { c.lineWidth = W * 0.05; c.beginPath(); for (let i = 0; i < 70; i++) { const t = i / 70, a = arm * 2.09 + t * 7.5, rr = W * 0.04 + t * W * 0.42; const x = W / 2 + Math.cos(a) * rr, y = H / 2 + Math.sin(a) * rr; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
    c.fillStyle = 'rgba(40,70,110,0.9)'; c.beginPath(); c.arc(W / 2, H / 2, W * 0.035, 0, PI * 2); c.fill();
  } else if (kind === 'delta') {
    soft(W / 2, H * 0.6, W * 0.46, 'rgba(70,110,50,A)', 0.95);
    c.strokeStyle = 'rgba(30,80,130,1)'; c.lineCap = 'round';
    const branch = (x, y, a, w, n) => { if (n <= 0 || w < 1) return; const l = W * (0.09 + r() * 0.06), x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); branch(x2, y2, a - 0.35 - r() * 0.2, w * 0.7, n - 1); branch(x2, y2, a + 0.35 + r() * 0.2, w * 0.7, n - 1); };
    c.lineWidth = W * 0.035; c.beginPath(); c.moveTo(W * 0.5, 0); c.quadraticCurveTo(W * 0.42, H * 0.2, W * 0.5, H * 0.38); c.stroke();
    branch(W * 0.5, H * 0.38, PI / 2, W * 0.03, 5);
    soft(W / 2, H * 0.95, W * 0.5, 'rgba(60,110,150,A)', 0.6);
  } else if (kind === 'islands') {
    for (let i = 0; i < 7; i++) { const t = i / 6, x = W * (0.12 + t * 0.76), y = H * (0.5 + Math.sin(t * 3.2) * 0.22); soft(x, y, W * (0.1 + r() * 0.05), 'rgba(60,170,200,A)', 0.9); c.fillStyle = 'rgba(150,130,80,1)'; c.beginPath(); c.ellipse(x, y, W * (0.05 + r() * 0.03), H * (0.035 + r() * 0.025), r() * 3, 0, PI * 2); c.fill(); c.fillStyle = 'rgba(60,110,50,1)'; c.beginPath(); c.ellipse(x, y, W * 0.028, H * 0.02, 0, 0, PI * 2); c.fill(); }
  } else if (kind === 'reef') {
    soft(W / 2, H / 2, W * 0.45, 'rgba(90,200,210,A)', 0.75);
    c.strokeStyle = 'rgba(230,240,235,0.8)'; c.lineWidth = W * 0.02; c.beginPath(); c.ellipse(W / 2, H / 2, W * 0.3, H * 0.22, 0.3, 0, PI * 2); c.stroke();
    c.fillStyle = 'rgba(40,120,170,0.85)'; c.beginPath(); c.ellipse(W / 2, H / 2, W * 0.24, H * 0.16, 0.3, 0, PI * 2); c.fill();
  } else {   // a plain cloud bank (decoy)
    for (let i = 0; i < 14; i++) soft(W * (0.15 + r() * 0.7), H * (0.3 + r() * 0.4), W * (0.08 + r() * 0.1), 'rgba(245,247,250,A)', 0.7);
  }
}, { w: 256, h: 256, wrap: false });

/** Swap the kit Earth's lit materials for unlit ones that share the same (scrolling) maps, so a bright interior does not wash it out. */
function unlitEarth(earth, tint) {
  const meshes = [];
  earth.group.traverse(o => { if (o.isMesh && (o.renderOrder === -30 || o.renderOrder === -29)) meshes.push(o); });
  for (const m of meshes) {
    const old = m.material;
    m.material = new THREE.MeshBasicMaterial({ map: old.map, color: tint, transparent: old.transparent, depthWrite: old.depthWrite, fog: false });
  }
  return meshes;
}

// =========================================================================== cupola
const CUP_LIGHT = { sun: [-3, 5, 4], sunColor: 0xfff6e8, sunIntensity: 1.5, sky: 0xeef2fa, ground: 0x6a86b0, hemiIntensity: 1.7 };
const CUP_NIGHT = { sun: [-3, 5, 4], sunColor: 0x9fb0d8, sunIntensity: 0.35, sky: 0xaab6d4, ground: 0x2a3550, hemiIntensity: 0.9 };

export function buildCupola({ night = false } = {}) {
  const root = grp(night ? 'cupola-night' : 'cupola');
  const cup = kitCupola();
  // hide the kit's painted Earth disc and its haze ring: the real Earth below replaces them
  const haze = emissive('#ffffff', 1, { vc: true }), disc = viewMat('earth');
  cup.group.traverse(o => { if (o.isMesh && (o.material === disc || o.material === haze)) o.visible = false; });
  root.add(cup.group);

  // the module around the cupola: side walls, ceiling, back wall and deck (the kit gives only the cupola and its tilted base ring)
  const statics = new THREE.Group();
  const wallM = lam(0xffffff, { map: panelTex() }), ceilM = lam(0xe8e8e3, { map: panelTex() });
  const XW = 1.5, YC = 2.4, ZB = 2.0, zF = 0.235, zC = -1.44;
  statics.add(quad([-XW, 0, zF], [-XW, 0, ZB], [-XW, YC, ZB], [-XW, YC, zC], wallM));
  statics.add(quad([XW, 0, ZB], [XW, 0, zF], [XW, YC, zC], [XW, YC, ZB], wallM));
  statics.add(quad([-XW, YC, zC], [-XW, YC, ZB], [XW, YC, ZB], [XW, YC, zC], ceilM));
  statics.add(quad([XW, 0, ZB], [-XW, 0, ZB], [-XW, YC, ZB], [XW, YC, ZB], wallM));
  statics.add(quad([-XW, 0, ZB], [-XW, 0, zF], [XW, 0, zF], [XW, 0, ZB], lam(0xb9bbb8, { map: panelTex() })));
  // LED strips on the ceiling, handrails on the walls
  const led = night ? basic(0x5d6a86) : basic(0xf6f8ff);
  for (const sx of [-0.7, 0.7]) statics.add(box(0.12, 0.02, 2.6, led, sx, YC - 0.012, 0.6));
  const rail = pho(0x4a78b5, 60, 0x555555);
  for (const sx of [-1, 1]) {
    statics.add(bar([sx * 1.45, 1.25, -0.3], [sx * 1.45, 1.25, 1.7], 0.016, rail));
    for (const z of [-0.3, 1.7]) statics.add(bar([sx * 1.5, 1.25, z], [sx * 1.45, 1.25, z], 0.012, rail));
  }
  statics.add(bar([-0.9, 0.55, 0.6], [0.9, 0.55, 0.6], 0.016, rail));
  // robotics workstation: two laptops on arms at the sides and the hand controllers below the view
  const lapL = SP.laptop({ title: 'ARM CAMERA', kind: 'map', seed: 41, w: 0.36 }); lapL.position.set(-1.05, 1.32, -0.35); lapL.rotation.set(0, 1.0, 0); statics.add(lapL);
  const lapR = SP.laptop({ title: 'ARM JOINTS', kind: 'plot', seed: 42, w: 0.36 }); lapR.position.set(1.05, 1.32, -0.35); lapR.rotation.set(0, -1.0, 0); statics.add(lapR);
  for (const sx of [-1, 1]) statics.add(bar([sx * 1.5, 1.3, -0.35], [sx * 1.18, 1.3, -0.35], 0.012, pho(0x8d9399, 50, 0x666666)));
  const hc = SP.handControllers(); hc.position.set(0, 0.62, 0.15); statics.add(hc);
  for (let i = 0; i < 3; i++) { const b = SP.cargoBag({ w: 0.5, h: 0.24, d: 0.4, seed: 80 + i }); b.rotation.y = PI / 2; b.position.set(i % 2 ? 1.32 : -1.32, 0.45 + (i > 1 ? 0.3 : 0), 1.3 + (i > 1 ? 0.1 : 0)); statics.add(b); }
  statics.add(plane(0.3, 0.075, basic(0xffffff, { map: labelTex('rws', ['ROBOTICS WORKSTATION'], { w: 512, h: 128, border: null }) }), 0, 2.38, -0.6).rotateX(PI / 2));
  root.add(mergeByMaterial(statics));

  // Earth below (unlit copy of the kit's orbit view), centered on the eye
  const eye = V(0, 1.45, 0.07);
  const H = 20, earth = earthFromOrbit({ seed: 5, altitude: H, sunAz: 200, sunEl: 20, speed: 0.6 });
  unlitEarth(earth, night ? new THREE.Color(0x141a2a) : new THREE.Color(0xe6e6e6));
  if (night) earth.group.traverse(o => { if (o.isMesh && o.material.uniforms && o.material.uniforms.tint) o.material.uniforms.tint.value.set(0x1a2c55); });
  earth.group.position.copy(eye); root.add(earth.group);
  const R = H * 15.93, center = V(eye.x, eye.y - (R + H), eye.z);

  // outside: the station hull below the cupola, the arm on it, the arriving cargo ship (all at half scale: they read as farther away)
  const outside = grp('outside');
  const hullM = lam(0xd8d6cf), foil = lam(0xc9b27a);
  const hull = grp('hull');
  hull.add(cyl(1.3, 1.3, 16, hullM, 0, 0, 0, 28).rotateZ(PI / 2));
  for (let i = -3; i <= 3; i++) hull.add(cyl(1.34, 1.34, 0.12, lam(0xa9a7a0), i * 2.2, 0, 0, 28).rotateZ(PI / 2));
  hull.add(box(16, 0.2, 0.25, lam(0xd8b13a), 0, 1.34, 0.7), box(16, 0.2, 0.25, lam(0xd8b13a), 0, 1.34, -0.7));
  void foil;
  const hullM2 = mergeByMaterial(hull); hullM2.position.set(-2.0, -8.2, -6.0); hullM2.rotation.y = 0.25;
  outside.add(hullM2);
  const arm = robotArm({ boomLength: 7 }); arm.scale.setScalar(0.5);
  const armBase = V(-2.6, -6.9, -6.0); arm.position.copy(armBase); outside.add(arm);
  const ship = cargoSpacecraft({ seed: 9 }); ship.scale.setScalar(0.5); outside.add(ship);
  // ship pose: grapple fixture (local +Y) faces the cupola; long axis across the view
  const G = new THREE.Vector3().copy(eye).add(V(0.044, -0.545, -0.838).normalize().multiplyScalar(8));
  const yAxis = new THREE.Vector3().subVectors(eye, G).normalize(), zAxis = V(1, 0, 0.15).normalize();
  zAxis.addScaledVector(yAxis, -zAxis.dot(yAxis)).normalize();
  const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis);
  ship.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
  const gLocal = ship.userData.anchors.grapple.clone().multiplyScalar(0.5).applyQuaternion(ship.quaternion);
  const shipCapture = new THREE.Vector3().subVectors(G, gLocal);
  const shipFar = shipCapture.clone().addScaledVector(zAxis, -2.5).addScaledVector(yAxis, -11);
  ship.position.copy(shipCapture);
  root.add(outside);

  // arm poses: parked (tip up and left), capture (end effector on the grapple pin, pointing down the pin axis)
  const parkTip = V(-1.5, -3.7, -5.9), approachDir = yAxis.clone().negate();
  const _p = new THREE.Vector3();
  const armTo = (pt, dir) => arm.userData.reach(pt, dir || approachDir);
  armTo(parkTip, V(0.3, -1, -0.2).normalize());
  /** Project an outside point onto a near "guide" point 1.1 m from the eye (where the trace bead travels), and back. */
  const NEAR = 1.15;
  const toNear = (p, out = new THREE.Vector3()) => out.subVectors(p, eye).normalize().multiplyScalar(NEAR).add(eye);
  const fromNear = (q, depthFrom, depthTo, u, out = new THREE.Vector3()) => { const d = depthFrom + (depthTo - depthFrom) * u; return out.subVectors(q, eye).normalize().multiplyScalar(d).add(eye); };
  const preGrapple = G.clone().addScaledVector(yAxis, 0.9);

  // the photo game: painted features on the Earth (shown only for that beat) and a viewfinder frame
  const feats = grp('features'); feats.visible = false;
  const featDefs = [['storm', 'Storm spiral', -9, -32, 10], ['delta', 'River delta', 8, -41, 8], ['islands', 'Island chain', -7, -44, 8], ['reef', 'Atoll lagoon', 10, -31, 9], ['clouds', 'Cloud bank', -12, -38, 8], ['clouds', 'Cloud bank', 1, -36, 6]];
  const features = {};
  featDefs.forEach(([kind, label, az, el, size], i) => {
    const P = hitSphere(eye, center, R, az * D2R, el * D2R); if (!P) return;
    const n = new THREE.Vector3().subVectors(P, center).normalize();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: featureTex(kind), transparent: true, depthWrite: false, fog: false, color: night ? 0x202838 : 0xffffff }));
    m.position.copy(P).addScaledVector(n, 0.3); m.quaternion.setFromUnitVectors(V(0, 0, 1), n); m.renderOrder = -27;
    m.userData.label = label; feats.add(m); features[kind + (features[kind] ? '2' : '')] = m;
  });
  root.add(feats);
  const finder = grp('viewfinder'); finder.userData.dynamic = true;
  const fm = basic(0xffffff, { transparent: true, opacity: 0.85 });
  for (const [w, h, x, y] of [[0.24, 0.006, 0, 0.08], [0.24, 0.006, 0, -0.08], [0.006, 0.16, 0.12, 0], [0.006, 0.16, -0.12, 0]]) finder.add(plane(w, h, fm, x, y, 0));
  finder.add(plane(0.03, 0.004, fm, 0, 0, 0), plane(0.004, 0.03, fm, 0, 0, 0));
  finder.visible = false; root.add(finder);
  const cam = SP.camera(); cam.position.set(0.64, 0.92, -0.42); cam.rotation.set(-0.5, 0.6, 0.1); cam.scale.setScalar(0.75); cam.visible = false; root.add(cam);

  // the night copy: a sunrise that builds slowly on the horizon (a soft additive band; brightens over about 40 seconds, never flashes)
  let sunrise = null;
  if (night) {
    const tex = canvasTexture('ast-sunrise', (c, W, Hh) => {
      const g = c.createLinearGradient(0, Hh, 0, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.42, 'rgba(255,150,70,1)'); g.addColorStop(0.55, 'rgba(255,210,150,1)'); g.addColorStop(0.7, 'rgba(90,140,230,0.7)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, W, Hh);
      const s = c.createLinearGradient(0, 0, W, 0); s.addColorStop(0, 'rgba(0,0,0,1)'); s.addColorStop(0.3, 'rgba(0,0,0,0)'); s.addColorStop(0.7, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,1)');
      c.globalCompositeOperation = 'destination-out'; c.fillStyle = s; c.fillRect(0, 0, W, Hh);
    }, { w: 256, h: 64, wrap: false });
    const horizonEl = -Math.acos(R / (R + H)), dist = Math.sqrt((R + H) ** 2 - R * R) * 0.92;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(150, 26), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
    const SAZ = -36 * D2R;
    m.position.set(eye.x + Math.sin(SAZ) * dist * Math.cos(horizonEl), eye.y + Math.sin(horizonEl) * dist + 2, eye.z - Math.cos(SAZ) * dist * Math.cos(horizonEl));
    m.lookAt(eye); m.renderOrder = -26; m.userData.dynamic = true; root.add(m);
    sunrise = m;
    ship.visible = false;
  }

  const S = {
    scroll: true, arrive: 1, sunrise: 0,
    setArrive(t) { S.arrive = t; const k = t * t * (3 - 2 * t); ship.position.lerpVectors(shipFar, shipCapture, k); },
    setSunrise(t) { S.sunrise = t; if (sunrise) sunrise.material.opacity = Math.min(1, Math.max(0, t)); },
  };
  const update = (dt) => { if (S.scroll) earth.update(dt); };
  const stations = {
    arm: { pos: [eye.x, eye.y - 1.6, eye.z], yaw: 0, pitch: -0.52 },
    window: { pos: [eye.x, eye.y - 1.6, eye.z], yaw: 0, pitch: -0.38 },
    photo: { pos: [eye.x, eye.y - 1.6, eye.z], yaw: 0, pitch: -0.58 },
  };
  return {
    group: root, stations, light: night ? CUP_NIGHT : CUP_LIGHT, background: 0x000000, update,
    eye, earth, arm, ship, shipCapture, shipFar, G, preGrapple, approachDir, parkTip, armTo, toNear, fromNear, NEAR,
    features, feats, finder, cam, S, yAxis,
  };
}

// =========================================================================== spacewalk
const EVA_LIGHT = { sun: [55, 60, 35], sunColor: 0xfff6ea, sunIntensity: 2.1, sky: 0xa8bedf, ground: 0x3a5a8e, hemiIntensity: 0.95 };

export function buildEva() {
  const root = grp('eva');
  const ext = stationExterior({ seed: 3, arrayAngle: 0.2 });
  root.add(ext);
  const U = ext.userData, A = U.anchors, ST = U.stands;
  const v3 = a => (a.isVector3 ? a.clone() : V(...a));
  const ws = v3(ST.worksite), hatchStand = v3(ST.airlock);
  // Earth far below the station
  const H = 60, eyeW = V(ws.x, ws.y + 1.6, ws.z);
  const earth = earthFromOrbit({ seed: 5, altitude: H, sunAz: 200, sunEl: 30, speed: 0.6 });
  earth.group.position.set(ws.x - 2, eyeW.y, ws.z); root.add(earth.group);
  const wsYaw = Math.atan2(-(A.worksite.x - ws.x), -(A.worksite.z - ws.z)), viewYaw = wsYaw + 1.57;
  {   // a storm spiral below the view out over the Earth
    const R = H * 15.93, center = earth.group.position.clone().add(V(0, -(R + H), 0));
    const P = hitSphere(eyeW, center, R, -viewYaw + 0.12, -38 * D2R);
    if (P) {
      const n = new THREE.Vector3().subVectors(P, center).normalize();
      const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ map: featureTex('storm'), transparent: true, depthWrite: false, fog: false }));
      m.position.copy(P).addScaledVector(n, 0.6); m.quaternion.setFromUnitVectors(V(0, 0, 1), n); m.renderOrder = -27; root.add(m);
    }
  }
  // the arm on its base fixture, holding the new unit later
  const arm = robotArm({ boomLength: 7 }); arm.position.copy(v3(A.armBase)); root.add(arm);
  const newUnit = U.makeUnit(); newUnit.userData.dynamic = true; root.add(newUnit);
  const slot = v3(A.worksite);
  const unitHandleOff = v3(A.unitHandle).sub(slot);   // handle offset from the slot floor (unit seated)
  const unitHome = (U.parts.unit.position.clone());
  // the new unit starts up and away, carried in by the arm
  const newFrom = V(slot.x - 3.5, slot.y + 2.6, slot.z - 1.5), newAbove = V(slot.x, slot.y + 0.8, slot.z);
  const placeNew = (p) => { newUnit.position.copy(unitHome).add(p).sub(slot); };
  placeNew(newFrom);
  const _h = new THREE.Vector3(), DOWN = V(0, -1, 0);
  const armToUnit = () => { _h.copy(newUnit.position).sub(unitHome).add(slot).add(unitHandleOff); arm.userData.reach(_h, DOWN); };
  armToUnit();
  // tools and tethers at the worksite
  const statics = new THREE.Group();
  const tool = grp('pgt'); tool.userData.dynamic = true;
  tool.add(box(0.07, 0.16, 0.22, pho(0xe8e4d8, 40, 0x555555), 0, 0, 0), box(0.05, 0.14, 0.05, lam(0x2a2c30), 0, -0.13, 0.06), cyl(0.012, 0.012, 0.14, pho(0xb9bec3, 70, 0x888888), 0, 0, -0.18, 10).rotateX(PI / 2));
  const toolHome = V(ws.x - 0.75, ws.y + 0.55, ws.z + 0.55); tool.position.copy(toolHome); root.add(tool);
  const bolt = v3(A.unitBolt);
  const hook = grp('tether-hook'); hook.userData.dynamic = true;
  hook.add(box(0.05, 0.09, 0.02, pho(0xb9bec3, 70, 0x888888)), cyl(0.006, 0.006, 0.5, lam(0x2a4f8f), 0, -0.25, 0, 6));
  const hookHome = V(ws.x - 0.65, ws.y + 0.85, ws.z - 0.45); hook.position.copy(hookHome); root.add(hook);
  const railPt = V(ws.x - 0.9, ws.y + 0.35, ws.z - 0.6);
  statics.add(bar([railPt.x - 0.6, railPt.y, railPt.z], [railPt.x + 0.6, railPt.y, railPt.z], 0.02, lam(0xd8b13a)));
  for (const dx of [-0.55, 0.55]) statics.add(bar([railPt.x + dx, railPt.y, railPt.z], [railPt.x + dx, railPt.y - 0.3, railPt.z], 0.015, lam(0xd8b13a)));
  // the safety tether reel line from the airlock side up to the user's waist (always attached)
  statics.add(bar([ws.x + 0.4, ws.y + 0.95, ws.z + 0.1], [ws.x + 1.6, ws.y - 0.2, ws.z + 0.5], 0.006, lam(0x2a4f8f), 6));
  root.add(mergeByMaterial(statics));
  // connector caps on the unit (two small blue knobs; released = turned and lifted a little)
  const conn = grp('connectors'); conn.userData.dynamic = true;
  for (const dz of [-0.18, 0.18]) conn.add(cyl(0.035, 0.035, 0.06, lam(0x2f6db0), 0, 0, dz, 12).rotateZ(PI / 2));
  const unit = U.parts.unit;
  conn.position.set(0.32, 0.25, 0); unit.add(conn);

  const S = { scroll: true };
  const update = (dt) => { if (S.scroll) earth.update(dt); };
  const stations = {
    worksite: { pos: [ws.x, ws.y, ws.z], yaw: Math.atan2(-(slot.x - ws.x), -(slot.z - ws.z)), pitch: -0.58 },
    hatch: { pos: [hatchStand.x + 1.5, hatchStand.y, hatchStand.z + 1.6], yaw: Math.atan2(-(A.hatch.x - hatchStand.x - 1.5), -(A.hatch.z - hatchStand.z - 1.6)), pitch: -0.3 },
    view: { pos: [ws.x, ws.y, ws.z], yaw: viewYaw, pitch: -0.4 },
  };
  return {
    group: root, stations, light: EVA_LIGHT, background: 0x000000, update, S,
    ext, arm, newUnit, placeNew, armToUnit, newFrom, newAbove, slot, unitHome, unit, conn, tool, toolHome, bolt, hook, hookHome, railPt, ws, hatchStand,
  };
}

// What the flight deck windows show. The crew never moves: the outside sets change and slide instead.
// Sets: 'gate' (the ramp at the terminal), 'runway' (takeoff roll, approach, gusty approach: one world reused),
// 'cruise' (above a cloud deck, with an optional storm cell). All within the 600 m far plane.
import * as THREE from '../../three.js';
import * as OUT from '../../kit/outdoor.js';
import { V, PI, clamp, lerp, smooth, lam, basic, box, grp, puffTex, deckTex, fieldsTex, grassTex, runwayTex, thresholdTex, mergeByMaterial, rng } from './common.js';

const EYE_Y = 1.2;          // eye height above the flight deck floor
const DECK_AGL = 3.35;      // flight deck floor above the ground when parked
const K = 0.1;              // the runway world is modeled at real size and shown at 1/10 around the eye (looks identical)
const GS = Math.tan(3 * PI / 180);

function skySet(time, opts = {}) {
  const s = OUT.sky({ time, seed: 4, ...opts });
  return s;
}

/** Soft cloud puffs merged into one mesh. list: [{x,y,z,s,top,bottom}] in the parent's space; faces the origin. */
function puffs(list, mat) {
  const pos = [], col = [], uv = [], idx = [];
  const o = new THREE.Object3D(), c = new THREE.Vector3();
  // far first so the merged mesh draws back to front from the fixed eye
  list.sort((a, b) => Math.hypot(b.x, b.y, b.z) - Math.hypot(a.x, a.y, a.z));
  for (const p of list) {
    o.position.set(p.x, p.y, p.z); o.lookAt(0, EYE_Y, 0); o.rotateZ(p.rot || 0); o.updateMatrix();
    const n = pos.length / 3, h = p.s / 2, w = h * (p.wide || 1.3);
    for (const [x, y, u, v] of [[-w, -h, 0, 0], [w, -h, 1, 0], [w, h, 1, 1], [-w, h, 0, 1]]) {
      c.set(x, y, 0).applyMatrix4(o.matrix); pos.push(c.x, c.y, c.z); uv.push(u, v);
      const k = y < 0 ? p.bottom : p.top; col.push(k[0], k[1], k[2]);
    }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.userData.dynamic = true; return m;
}

/**
 * Build every outside set into `root` (the cockpit group). Returns controls.
 */
export function buildOutside(root) {
  const sets = {};
  const add = (name, g) => { g.name = 'out-' + name; g.userData.dynamic = true; g.visible = false; root.add(g); sets[name] = g; return g; };

  // ------------------------------------------------------------ gate: the ramp at the terminal, morning
  const ramp = OUT.airportRamp({ time: 'morning', seed: 6 });
  const gate = add('gate', grp('gate', ramp.group));
  ramp.group.position.set(0, -DECK_AGL, 12.6);       // terminal facade about 11 m ahead of the windshield
  const gateSky = ramp;

  // ------------------------------------------------------------ the runway world (real meters inside a 1/10 pivot at the eye)
  const pivot = add('runway', grp('pivot'));
  pivot.position.set(0, EYE_Y, 0); pivot.scale.setScalar(K);
  const ground = grp('ground');             // stays centered under the eye; its texture scrolls
  const fieldsM = new THREE.MeshLambertMaterial({ map: fieldsTex('pl-fields-rw'), color: 0xd8dccc });
  fieldsM.map = fieldsM.map.clone(); fieldsM.map.needsUpdate = true; fieldsM.map.repeat.set(10, 10);
  const gnd = new THREE.Mesh(new THREE.CircleGeometry(5700, 48).rotateX(-PI / 2), fieldsM); ground.add(gnd);
  pivot.add(ground);
  const world = grp('rw-world');            // runway 27: threshold at z = +300, far end at z = -2700, aiming point at z = 0
  const W = new THREE.Group();
  const grassM = new THREE.MeshLambertMaterial({ map: grassTex(), color: 0xe8ead8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  grassM.map = grassM.map.clone(); grassM.map.needsUpdate = true; grassM.map.repeat.set(4, 70);
  { const g = new THREE.Mesh(new THREE.PlaneGeometry(400, 4200).rotateX(-PI / 2), grassM); g.position.set(0, 0.05, -1000); W.add(g); }
  const rwM = new THREE.MeshLambertMaterial({ map: runwayTex(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  rwM.map = rwM.map.clone(); rwM.map.needsUpdate = true; rwM.map.repeat.set(1, 2850 / 60);
  { const g = new THREE.Mesh(new THREE.PlaneGeometry(45, 2850).rotateX(-PI / 2), rwM); g.position.set(0, 0.12, 150 - 2850 / 2); W.add(g); }
  const thM = new THREE.MeshLambertMaterial({ map: thresholdTex(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  { const g = new THREE.Mesh(new THREE.PlaneGeometry(45, 150).rotateX(-PI / 2), thM); g.position.set(0, 0.12, 225); W.add(g); }
  // approach light bars before the threshold and a light bar across it (steady, never flashing)
  const litW = basic(0xfff6e2), litG = basic(0x8fe0a0), litR = basic(0xff7a68);
  for (let i = 1; i <= 10; i++) W.add(box(i % 3 ? 3 : 24, 1.2, 1.2, litW, 0, 1, 300 + i * 30));
  for (let x = -22; x <= 22; x += 2.5) W.add(box(1.4, 0.8, 1.4, litG, x, 0.5, 300));
  for (let x = -22; x <= 22; x += 2.5) W.add(box(1.4, 0.8, 1.4, litR, x, 0.5, -2700));
  // a glide-slope light bar left of the aiming point: two white, two red (on path), steady
  for (let i = 0; i < 4; i++) W.add(box(3, 1.6, 1.6, i < 2 ? litW : litR, -32 - i * 9, 1, 0));
  // airport buildings and a tower along the north side, a few hangars on the south side (parallax on the roll)
  const bld = lam(0xb9b4aa), bldD = lam(0x8d939a), glass = lam(0x4f6274), roof = lam(0x6d7177);
  const r = rng(27);
  for (let i = 0; i < 9; i++) { const x = 230 + r() * 120, z = 200 - i * 330, w = 50 + r() * 60, d = 40 + r() * 70, h = 12 + r() * 16; W.add(box(d, h, w, i % 2 ? bld : bldD, x, h / 2, z)); W.add(box(d + 0.5, 1.2, w + 0.5, roof, x, h + 0.6, z)); }
  for (let i = 0; i < 5; i++) { const z = -100 - i * 420, w = 70, h = 22; W.add(box(60, h, w, bldD, -260, h / 2, z)); W.add(box(61, 2, 71, roof, -260, h + 1, z)); W.add(box(1, h * 0.8, w * 0.8, lam(0x5e646a), -229.5, h * 0.4, z)); }
  W.add(box(10, 46, 10, bld, 320, 23, -600)); W.add(box(16, 7, 16, glass, 320, 49, -600)); W.add(box(18, 1.5, 18, roof, 320, 53.2, -600));
  // tree lines past the airport fence
  const tree = lam(0x4f6236);
  for (let i = 0; i < 40; i++) { const side = i % 2 ? 1 : -1, x = side * (420 + r() * 200), z = 500 - i * 95; W.add(box(30 + r() * 40, 10 + r() * 8, 20 + r() * 30, tree, x, 6, z)); }
  world.add(mergeByMaterial(W));
  pivot.add(world);
  // The scaled runway world passes through the flight deck (its ground sits about 0.46 m below the eye), so the flat
  // ground layers write no depth and draw first, in painter's order; the flight deck always draws over them.
  const layers = new Map([[fieldsM, -30], [grassM, -29], [rwM, -28], [thM, -27]]);
  for (const m of layers.keys()) m.depthWrite = false;
  gnd.renderOrder = -30;
  world.traverse(o => { if (o.isMesh && layers.has(o.material)) o.renderOrder = layers.get(o.material); });
  const rwBackdrops = {
    roll: OUT.backdrop({ type: 'airport', time: 'morning', seed: 11 }),
    approach: OUT.backdrop({ type: 'hills', time: 'afternoon', seed: 12, scale: 0.6 }),
    gust: OUT.backdrop({ type: 'hills', time: 'overcast', seed: 13, scale: 0.6 }),
  };
  for (const b of Object.values(rwBackdrops)) { b.userData.dynamic = true; b.visible = false; b.position.y = EYE_Y - 4; root.add(b); }
  const rwSky = { roll: skySet('morning'), approach: skySet('afternoon'), gust: skySet('overcast') };
  for (const s of Object.values(rwSky)) { s.dome.visible = false; root.add(s.dome); }

  // ------------------------------------------------------------ cruise: above a cloud deck, with a storm cell ahead-right
  const cruise = add('cruise', grp('cruise'));
  const cruiseSky = skySet('noon', { clouds: false, sunEl: 52 });
  cruise.add(cruiseSky.dome);
  const deckM = new THREE.MeshLambertMaterial({ map: deckTex(), emissive: 0x2a3440 });
  deckM.map = deckM.map.clone(); deckM.map.needsUpdate = true; deckM.map.repeat.set(7, 7);
  const deck = new THREE.Mesh(new THREE.CircleGeometry(590, 48).rotateX(-PI / 2), deckM); deck.position.y = -42; deck.userData.dynamic = true; cruise.add(deck);
  const puffM = new THREE.MeshBasicMaterial({ map: puffTex(), vertexColors: true, transparent: true, depthWrite: false, toneMapped: false });
  const pr = rng(51), white = [0.98, 0.99, 1], under = [0.74, 0.78, 0.84], list = [];
  for (let i = 0; i < 46; i++) {
    const a = (pr() - 0.5) * 2.6, d = 220 + pr() * 320;
    if (Math.abs(a - 0.2) < 0.2 && d < 430) continue;       // keep the storm area clear
    list.push({ x: Math.sin(a) * d, y: -36 + pr() * 14, z: -Math.cos(a) * d, s: 24 + pr() * 40, wide: 1.8, top: white, bottom: under });
  }
  cruise.add(puffs(list, puffM));
  // the storm cell: a tall built-up tower with an anvil, 380 m ahead and to the right (shown in the storm scene)
  const storm = (() => {
    const L = [], hi = [0.93, 0.94, 0.96], mid = [0.66, 0.68, 0.73], lo = [0.36, 0.38, 0.43];
    const cx = 75, cz = -400, sr = rng(9);
    // broad tower: widest at the base, rising in billows
    for (let i = 0; i < 46; i++) { const t = i / 45, y = -38 + t * 140, rad = 62 - t * 22; const a = sr() * 6.28, rr = rad * (0.35 + 0.65 * sr());
      L.push({ x: cx + Math.cos(a) * rr, y, z: cz + Math.sin(a) * rr * 0.6, s: 62 + sr() * 34, wide: 1.25, rot: sr() * 6, top: t > 0.35 ? hi : mid, bottom: t > 0.45 ? mid : lo }); }
    // flat anvil spreading downwind (to the right) at the top
    for (let i = 0; i < 18; i++) { const a = i / 17; L.push({ x: cx - 40 + a * 190, y: 104 + a * 10 + sr() * 6, z: cz - 10 + sr() * 30, s: 40 + sr() * 16, wide: 2.8, top: hi, bottom: [0.7, 0.72, 0.77] }); }
    // smaller build-ups around the base
    for (let i = 0; i < 14; i++) { const a = (sr() - 0.5) * 2; L.push({ x: cx + a * 150, y: -30 + sr() * 26, z: cz + 40 + sr() * 60, s: 40 + sr() * 30, wide: 1.5, top: hi, bottom: mid }); }
    const m = puffs(L, puffM.clone()); m.name = 'storm'; m.visible = false; return m;
  })();
  cruise.add(storm);

  const state = { set: null, sky: null, rw: null, E: 300, h: 0, lat: 0, yaw: 0, pitch: 0, roll: 0, deckSpeed: 0.004, sway: 0 };
  const api = {
    sets, storm, gateSky,
    /** Light, background and fog for a set's scene definition. */
    lookFor(name) {
      if (name === 'gate') return { light: ramp.light, background: ramp.background, fog: ramp.fog };
      if (name === 'cruise') return { light: cruiseSky.light, background: 0x9ec3e6, fog: [0xc4d9ec, 260, 640] };
      const s = rwSky[name]; return { light: s.light, background: s.background, fog: name === 'gust' ? [0xbcc3c9, 150, 700] : [s.fog[0], 200, 700] };
    },
    /** Show one set: 'gate', 'cruise' or a runway look: 'roll', 'approach', 'gust'. */
    show(name) {
      for (const g of Object.values(sets)) g.visible = false;
      for (const b of Object.values(rwBackdrops)) b.visible = false;
      for (const s of Object.values(rwSky)) s.dome.visible = false;
      state.set = name; state.sky = null;
      if (name === 'gate' || name === 'cruise') { sets[name].visible = true; state.sky = name === 'gate' ? ramp : cruiseSky; return; }
      sets.runway.visible = true; rwBackdrops[name].visible = true; rwSky[name].dome.visible = true; state.sky = rwSky[name]; state.rw = name;
    },
    /**
     * Runway pose: E = distance along the runway axis from the aiming point (m, + toward the approach end),
     * h = wheel height above the runway (m), lat = lateral offset (m, + = aircraft right of centerline),
     * yaw (crab, rad, + = nose left of the runway), pitch (rad, + = nose up), roll (rad, + = right wing down).
     */
    pose(E, h = 0, lat = 0, yaw = 0, pitch = 0, roll = 0) { Object.assign(state, { E, h, lat, yaw, pitch, roll }); api.apply(); },
    apply() {
      const { E, h, lat, yaw, pitch, roll } = state, agl = DECK_AGL + EYE_Y + h;
      world.position.set(-lat, -agl, -E);
      ground.position.y = -agl - 0.4;
      fieldsM.map.offset.set(lat / 1140, -E / 1140);
      pivot.rotation.set(-pitch, yaw, roll + state.sway, 'YXZ');
    },
    /** Glide path helper: wheel height on a 3 degree path at distance E. */
    glide: E => Math.max(0, E * GS),
    setGate(dz) { ramp.group.position.z = 12.6 + dz; },
    setDeckSpeed(v) { state.deckSpeed = v; },
    setSway(rad) { state.sway = rad; if (state.set === 'roll' || state.set === 'approach' || state.set === 'gust') api.apply(); },
    update(dt, t) {
      if (state.sky && state.sky.update) state.sky.update(dt, t);
      if (state.set === 'cruise') { const o = deckM.map.offset; o.y = (o.y + dt * state.deckSpeed) % 1; }
    },
    K, DECK_AGL, EYE_Y,
  };
  return api;
}
void smooth; void lerp; void clamp; void V;

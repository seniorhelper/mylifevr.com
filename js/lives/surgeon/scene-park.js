// A riverside path a few blocks from the apartment: lawn, a concrete path with a railing along the water,
// streetlights, benches and trees, the city across the river. Built for one time of day ('dawn' or 'dusk').
import * as THREE from '../../three.js';
import { mergeByMaterial, canvasTexture, rng } from '../../kit/util.js';
import { look, lam, basic, box, grp, signPlane, textLines, PI } from './common.js';

export function buildPark(ctx, { time = 'dawn', seed = 23 } = {}) {
  const O = ctx.kit.outdoor;
  const lit = time === 'dusk' || time === 'night';
  const s = O.sky({ time, seed });
  const group = grp('park-' + time); group.add(s.dome);
  const st = new THREE.Group();
  st.add(O.backdrop({ type: 'city-skyline', time, seed: seed + 4 }));
  const lawn = O.ground({ size: [140, 60], type: 'lawn', seed, horizon: 0, y: -0.01 }); lawn.position.z = 27.8; st.add(lawn);
  // the path runs along X at z = 0 (1.8 m wide); the river is north of it (z < -2.2)
  const path = O.sidewalk({ length: 120, width: 2.0, height: 0.04, seed }); path.position.set(0, 0, 0); st.add(path);
  // river: a dark plane with soft baked reflections of the far bank
  const wt = canvasTexture('sg-river-' + time, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    if (lit) { g.addColorStop(0, '#1b2433'); g.addColorStop(1, '#0d131c'); } else { g.addColorStop(0, '#93a3b6'); g.addColorStop(1, '#4e6274'); }
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = rng(seed);
    for (let i = 0; i < 260; i++) {
      const x = r() * w, y = r() * h * 0.7, len = 10 + r() * 40;
      c.fillStyle = lit ? `rgba(255,${190 + (r() * 50) | 0},120,${0.12 + r() * 0.3})` : `rgba(240,225,210,${0.06 + r() * 0.12})`;
      c.fillRect(x, y, len, 1 + r() * 2);
    }
  }, { w: 512, h: 256, wrap: false });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(300, 160), new THREE.MeshBasicMaterial({ map: wt, toneMapped: false }));
  water.rotation.x = -PI / 2; water.position.set(0, -0.6, -82.5); st.add(water);
  // embankment wall face and a dark band at the water's edge
  st.add(box(140, 0.62, 0.4, lam(0x8e8a82), 0, -0.3, -2.4));
  // railing: posts and two rails along the water
  const B = new O.Builder('park');
  const post = lam(0x2b2e31);
  for (let x = -60; x <= 60; x += 2) st.add(box(0.05, 1.05, 0.05, post, x, 0.52, -2.2));
  for (const y of [1.02, 0.55]) st.add(box(120, 0.04, 0.05, post, 0, y, -2.2));
  // streetlights and benches on the lawn side, facing the river
  for (let i = 0; i < 7; i++) O.streetlightInto(B, -36 + i * 12, 1.6, { lit, ry: PI / 2, arm: 1.2, height: 5 });
  for (const x of [-10, 4, 18]) O.benchInto(B, x, 1.7, { ry: PI });
  O.trashCanInto(B, 6.2, 1.7, {});
  st.add(B.build('park-props'));
  // trees in a loose row behind the benches
  const r = rng(seed + 2), trees = [];
  for (let i = 0; i < 22; i++) trees.push({ species: ['oak', 'maple', 'birch'][i % 3], x: -55 + i * 5 + r() * 2, z: 6 + r() * 5, scale: 0.8 + r() * 0.35, rot: r() * 6 });
  st.add(O.treeInstances(trees, { seed }));
  // a small path sign
  const sign = signPlane('river-sign', 0.7, 0.35, (c, w, h) => textLines(c, w, h, ['RIVERWALK', 'Loop 3.2 mi  |  5.1 km'], { bg: '#2f4a3c', fg: '#f2efe4', border: '#c9c2ae', head: 1.4 }), { lit: false });
  const signG = grp('sign', sign, box(0.06, 1.3, 0.06, post, 0, -0.85, -0.04)); signG.position.set(2.0, 1.45, 1.25); signG.rotation.y = PI * 0.92; st.add(signG);
  group.add(mergeByMaterial(st));
  const stations = {
    start: { pos: [0.2, 0, 0.4], yaw: look(0.2, 0.4, -6, -3), pitch: -0.06 },
    overlook: { pos: [-1.0, 0, -0.5], yaw: look(-1.0, -0.5, -1.4, -8), pitch: -0.04 },
  };
  return { group, stations, light: s.light, background: s.background, fog: s.fog, update: s.update };
}

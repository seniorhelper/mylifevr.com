// Engine test life: a small workshop and yard built only from THREE primitives and kit/util.js.
// It uses every beat feature (scene + station moves, timecards, say from me / narrator / a cast member,
// facts, every task template, 2-, 3- and 4-option choices, effects, flags, function next, hooks, end)
// so the QA playthrough exercises the whole engine.
import * as THREE from '../../three.js';
import { canvasTexture, mergeByMaterial, blobShadow, rng } from '../../kit/util.js';

// ---- small texture set -------------------------------------------------------
const noiseFill = (c, w, h, base, seed, n = 4000, spread = 18) => {
  const r = rng(seed);
  c.fillStyle = base; c.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = (r() - 0.5) * spread; c.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 250 : 0},${v > 0 ? 240 : 0},${Math.abs(v) / 100})`; c.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 4); }
};
const T = {
  concrete: () => canvasTexture('demo-concrete', (c, w, h) => { noiseFill(c, w, h, '#9b978f', 11, 9000, 22); c.strokeStyle = 'rgba(60,58,52,0.35)'; c.lineWidth = 2; c.strokeRect(0, 0, w, h); }, { size: 512, repeat: [3, 3] }),
  wall: () => canvasTexture('demo-wall', (c, w, h) => { noiseFill(c, w, h, '#d6d0c4', 12, 3000, 10); c.fillStyle = 'rgba(0,0,0,0.06)'; for (let x = 0; x < w; x += 128) c.fillRect(x, 0, 3, h); }, { size: 512, repeat: [3, 1] }),
  plywood: () => canvasTexture('demo-ply', (c, w, h) => {
    const r = rng(5); c.fillStyle = '#c49a64'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { c.strokeStyle = `rgba(${r() < 0.5 ? '120,80,40' : '230,200,150'},${0.15 + r() * 0.2})`; c.lineWidth = 1 + r() * 3; const y = r() * h; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= w; x += 32) c.lineTo(x, y + Math.sin(x * 0.02 + i) * 6); c.stroke(); }
  }, { size: 512, repeat: [1, 1] }),
  pegboard: () => canvasTexture('demo-peg', (c, w, h) => { c.fillStyle = '#b99a72'; c.fillRect(0, 0, w, h); c.fillStyle = '#4d3c2a'; for (let y = 16; y < h; y += 32) for (let x = 16; x < w; x += 32) { c.beginPath(); c.arc(x, y, 4, 0, Math.PI * 2); c.fill(); } }, { size: 256, repeat: [4, 2] }),
  grass: () => canvasTexture('demo-grass', (c, w, h) => { const r = rng(9); c.fillStyle = '#5d7341'; c.fillRect(0, 0, w, h); for (let i = 0; i < 12000; i++) { c.fillStyle = r() < 0.5 ? 'rgba(40,60,25,0.35)' : 'rgba(150,170,90,0.25)'; c.fillRect(r() * w, r() * h, 1, 3 + r() * 5); } }, { size: 512, repeat: [12, 12] }),
  sign: () => canvasTexture('demo-sign', (c, w, h) => { c.fillStyle = '#f3efe5'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b3440'; c.font = '700 54px system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'; c.textAlign = 'center'; c.fillText('SAFETY FIRST', w / 2, h / 2 + 24); c.fillStyle = '#c8962e'; c.fillRect(0, 0, w, 18); c.fillRect(0, h - 18, w, 18); }, { w: 512, h: 128, wrap: false })
};

const L = (o) => new THREE.MeshLambertMaterial(o);
const box = (w, h, d, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
const cyl = (r1, r2, h, mat, x = 0, y = 0, z = 0, seg = 16) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat); m.position.set(x, y, z); return m; };
/** Group whose origin sits on the floor under the object (so placing it on a surface is just setting position). */
const tool = (name, ...parts) => { const g = new THREE.Group(); g.name = name; g.add(...parts); g.userData.dynamic = true; return g; };

// ---- a simple cast member (duck-typed: play / talk / lookAt / update) ----------
function makeCoworker(mats, { shirt = 0x4f6f8a } = {}) {
  const g = new THREE.Group(); g.name = 'lee'; g.userData.dynamic = true;
  const skin = L({ color: 0xa87a5a }), cloth = L({ color: shirt }), pants = L({ color: 0x3a3f46 }), boots = L({ color: 0x2a221c });
  const legs = new THREE.Group();
  for (const s of [-1, 1]) { legs.add(cyl(0.065, 0.055, 0.82, pants, s * 0.09, 0.45, 0), box(0.11, 0.08, 0.26, boots, s * 0.09, 0.04, 0.04)); }
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.42, 6, 14), cloth); torso.position.y = 1.15; torso.scale.set(1, 1, 0.68);
  for (const s of [-1, 1]) { const arm = cyl(0.05, 0.045, 0.62, cloth, s * 0.23, 1.12, 0); arm.rotation.z = s * 0.08; g.add(arm); g.add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), skin).translateX(s * 0.25).translateY(0.8)); }
  const head = new THREE.Group(); head.position.y = 1.58;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), skin); skull.scale.set(0.92, 1.12, 1);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 10, 0, Math.PI * 2, 0, 1.5), L({ color: 0x2b211b })); hair.position.y = 0.02;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 8, 0, Math.PI * 2, 0, 1.2), L({ color: 0xc8962e })); cap.position.y = 0.04;
  const mouth = box(0.04, 0.008, 0.01, L({ color: 0x5a3328 }), 0, -0.055, 0.1);
  head.add(skull, hair, cap, mouth);
  g.add(legs, torso, head, blobShadow(0.32, 0.26, 0.3));
  let talking = false, t = 0, targetYaw = 0;
  const wp = new THREE.Vector3();
  return {
    group: g,
    play(name) { talking = name === 'talk'; },
    talk(on) { talking = !!on; },
    lookAt(v) { g.getWorldPosition(wp); targetYaw = Math.atan2(v.x - wp.x, v.z - wp.z) - g.rotation.y; targetYaw = Math.max(-0.9, Math.min(0.9, Math.atan2(Math.sin(targetYaw), Math.cos(targetYaw)))); },
    update(dt) {
      t += dt;
      torso.scale.y = 1 + Math.sin(t * 1.6) * 0.012;                                   // breathing
      head.rotation.y += (targetYaw - head.rotation.y) * Math.min(1, dt * 3);
      mouth.scale.y = talking ? 1 + Math.abs(Math.sin(t * 9)) * 2.5 : 1;
    }
  };
}

// ---- scenes ---------------------------------------------------------------------
function buildWorkshop(ctx) {
  const root = new THREE.Group(); root.name = 'workshop';
  const W = 6, D = 5, H = 2.8;
  const wallMat = L({ map: T.wall() }), floorMat = L({ map: T.concrete() }), ply = L({ map: T.plywood() });
  const steel = new THREE.MeshPhongMaterial({ color: 0x8c949c, shininess: 50, specular: 0x444444 });
  const dark = L({ color: 0x2e3238 }), wood = L({ color: 0x8a6440 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat); floor.rotation.x = -Math.PI / 2; root.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ color: 0xd9d4ca })); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; root.add(ceil);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMat); back.position.set(0, H / 2, -D / 2); root.add(back);
  const left = new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallMat); left.position.set(-W / 2, H / 2, 0); left.rotation.y = Math.PI / 2; root.add(left);
  const right = left.clone(); right.position.x = W / 2; right.rotation.y = -Math.PI / 2; root.add(right);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMat); front.position.set(0, H / 2, D / 2); front.rotation.y = Math.PI; root.add(front);
  // window on the left wall (bright, unlit)
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), new THREE.MeshBasicMaterial({ color: 0xcfe2f2 })); win.position.set(-W / 2 + 0.01, 1.7, -0.6); win.rotation.y = Math.PI / 2; root.add(win);
  root.add(box(0.06, 1.02, 1.52, wood, -W / 2 + 0.02, 1.7, -0.6));
  // light fixtures (emissive)
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff6e6 });
  for (const x of [-1.2, 1.2]) root.add(box(1.2, 0.04, 0.14, lamp, x, H - 0.03, -0.6));
  // workbench along the back wall: top at 0.91 m
  const bz = -1.25;
  root.add(box(2.4, 0.05, 0.75, ply, 0, 0.885, bz));
  for (const x of [-1.12, 1.12]) for (const z of [bz - 0.32, bz + 0.32]) root.add(box(0.06, 0.86, 0.06, wood, x, 0.43, z));
  root.add(box(2.3, 0.03, 0.65, ply, 0, 0.18, bz));
  // pegboard + sign
  root.add(box(2.2, 0.9, 0.02, L({ map: T.pegboard() }), 0, 1.6, -D / 2 + 0.02));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.225), new THREE.MeshBasicMaterial({ map: T.sign() })); sign.position.set(1.7, 1.65, -D / 2 + 0.02); root.add(sign);
  // shelves on the right wall with boxes
  const r = rng(77);
  for (let s = 0; s < 3; s++) { root.add(box(0.4, 0.03, 1.6, wood, W / 2 - 0.22, 0.5 + s * 0.55, -0.4)); for (let k = 0; k < 4; k++) root.add(box(0.28, 0.18 + r() * 0.12, 0.25 + r() * 0.1, L({ color: [0x9b7b52, 0x7a8b6a, 0x8a6e5a, 0xa08a62][k] }), W / 2 - 0.22, 0.6 + s * 0.55 + 0.05, -1.0 + k * 0.4)); }
  // a stool
  root.add(cyl(0.18, 0.18, 0.04, wood, 0.7, 0.62, 0.1), cyl(0.02, 0.02, 0.6, steel, 0.7, 0.31, 0.1));
  root.add(blobShadow(0.25, 0.25, 0.3).translateX(0.7).translateZ(0.1));

  // ---- interactive props (dynamic: kept out of the merge) ----
  const y0 = 0.91;
  const goggles = tool('goggles', box(0.16, 0.05, 0.05, L({ color: 0x89a7b8 }), 0, 0.025, 0), box(0.18, 0.012, 0.012, dark, 0, 0.03, -0.03));
  goggles.position.set(-0.6, y0, bz + 0.12);
  const gloves = tool('gloves', box(0.1, 0.03, 0.2, L({ color: 0xc8a25c }), -0.03, 0.015, 0), box(0.1, 0.03, 0.2, L({ color: 0xbe9852 }), 0.08, 0.015, 0.02));
  gloves.position.set(-0.3, y0, bz + 0.16);
  const muffs = tool('earmuffs', new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 8, 20, Math.PI), dark).translateY(0.08), cyl(0.045, 0.045, 0.04, L({ color: 0xc23b2e }), -0.08, 0.05, 0).rotateZ(Math.PI / 2), cyl(0.045, 0.045, 0.04, L({ color: 0xc23b2e }), 0.08, 0.05, 0).rotateZ(Math.PI / 2));
  muffs.position.set(0.0, y0, bz + 0.1);
  const hammer = tool('hammer', box(0.03, 0.03, 0.3, wood, 0, 0.015, 0), box(0.11, 0.03, 0.035, steel, 0, 0.02, -0.15));
  hammer.position.set(0.35, y0, bz + 0.2);
  const tape = tool('tape', cyl(0.04, 0.04, 0.035, L({ color: 0xd8b02e }), 0, 0.04, 0, 20).rotateX(Math.PI / 2));
  tape.position.set(0.55, y0, bz + 0.12);
  const driver = tool('driver', cyl(0.016, 0.016, 0.11, L({ color: 0x2f6f8f }), 0, 0.016, 0.05).rotateX(Math.PI / 2), cyl(0.004, 0.004, 0.12, steel, 0, 0.016, -0.065).rotateX(Math.PI / 2));
  driver.position.set(0.75, y0, bz + 0.18);
  // plank for the saw cut (trace), with a pencil line
  const plank = tool('plank', box(0.9, 0.04, 0.2, ply, 0, 0.02, 0), box(0.9, 0.002, 0.006, L({ color: 0x333333 }), 0, 0.041, 0));
  plank.position.set(-0.55, y0, bz + 0.2); plank.rotation.y = 0.0;
  // glue joint target (hold)
  const joint = tool('joint', new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10), L({ color: 0xf1e9cf, emissive: 0x332a10 })));
  joint.position.set(-0.2, y0 + 0.08, bz + 0.05);
  // clamp (custom)
  const clamp = tool('clamp', box(0.04, 0.2, 0.04, L({ color: 0xd04a2a }), 0, 0.1, 0), box(0.16, 0.03, 0.04, steel, 0.06, 0.19, 0));
  clamp.position.set(0.15, y0, bz - 0.15);
  root.add(goggles, gloves, muffs, hammer, tape, driver, plank, joint, clamp);

  const lee = makeCoworker();
  lee.group.position.set(-1.7, 0, 0.3); lee.group.rotation.y = 1.0;
  root.add(lee.group);

  const group = mergeByMaterial(root);
  return {
    scene: {
      group, ambience: 'workshop', background: 0xd6d0c4,
      light: { sun: [-3, 5, 2], sunColor: 0xfff0dc, sunIntensity: 1.6, sky: 0xf3efe6, ground: 0x6d665c, hemiIntensity: 1.15 },
      stations: {
        door: { pos: [0, 0, 1.6], yaw: 0 },
        bench: { pos: [0, 0, 0.3], yaw: 0 },
        side: { pos: [-0.2, 0, 0.6], yaw: 0.35 }
      }
    },
    props: { goggles, gloves, muffs, hammer, tape, driver, plank, joint, clamp, bz, y0 },
    lee
  };
}

function buildYard() {
  const root = new THREE.Group(); root.name = 'yard';
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), L({ map: T.grass() })); grass.rotation.x = -Math.PI / 2; root.add(grass);
  const wood = L({ color: 0x8d7151 }), dark = L({ color: 0x3a3a36 }), path = L({ color: 0xa79b86 });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 9), path); p.rotation.x = -Math.PI / 2; p.position.set(0, 0.004, -1.5); root.add(p);
  // fence
  for (let i = -8; i <= 8; i++) root.add(box(0.09, 1.2, 0.09, wood, i * 1.2, 0.6, -7));
  for (const y of [0.4, 1.0]) root.add(box(19.4, 0.09, 0.04, wood, 0, y, -6.96));
  // a shed in the distance
  root.add(box(3, 2.4, 2.4, L({ color: 0x9a6b4d }), 4.5, 1.2, -5.2), box(3.3, 0.12, 2.8, L({ color: 0x6a6f76 }), 4.5, 2.46, -5.2));
  // trees (cones and trunks)
  const leaf = L({ color: 0x3f5a35 }), trunk = L({ color: 0x5b4330 }), r = rng(4);
  for (let i = 0; i < 7; i++) { const x = -9 + i * 3 + r() * 1.2, z = -9 - r() * 3, s = 0.8 + r() * 0.5; root.add(cyl(0.12, 0.16, 1.4, trunk, x, 0.7, z), new THREE.Mesh(new THREE.ConeGeometry(1.1 * s, 3 * s, 10), leaf).translateX(x).translateY(1.2 + 1.5 * s).translateZ(z)); }
  // sawhorses + a board for nailing (timing)
  for (const x of [-0.5, 0.5]) { const sh = new THREE.Group(); sh.add(box(0.06, 0.06, 0.9, wood, 0, 0.72, 0)); for (const s of [-1, 1]) for (const z of [-0.35, 0.35]) { const l = box(0.05, 0.78, 0.05, wood, s * 0.16, 0.36, z); l.rotation.z = s * 0.22; sh.add(l); } sh.position.set(x, 0, -1.1); sh.rotation.y = Math.PI / 2; root.add(sh); }
  root.add(box(1.6, 0.04, 0.3, L({ color: 0xc8a272 }), 0, 0.77, -1.1));
  // hazards and decoys (find)
  const cord = tool('cord', new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.012, 6, 30, 2.4), L({ color: 0xd66a22 })).rotateX(-Math.PI / 2).translateY(0.0));
  cord.position.set(-0.3, 0.015, -2.6);
  const can = tool('paint-can', cyl(0.09, 0.09, 0.18, L({ color: 0xcfd3d6 }), 0, 0.09, 0), new THREE.Mesh(new THREE.CircleGeometry(0.085, 20), L({ color: 0x2f74a6 })).rotateX(-Math.PI / 2).translateZ(0.181));
  can.position.set(1.1, 0, -2.2);
  const nailBoard = tool('nail-board', box(0.6, 0.03, 0.12, L({ color: 0xa88a62 }), 0, 0.015, 0), ...[-0.2, 0, 0.2].map(x => cyl(0.004, 0.004, 0.06, L({ color: 0x777777 }), x, 0.055, 0, 6)));
  nailBoard.position.set(-1.3, 0, -1.9); nailBoard.rotation.y = 0.4;
  const crate = tool('crate', box(0.45, 0.4, 0.45, wood, 0, 0.2, 0)); crate.position.set(1.6, 0, -3.3);
  const bucket = tool('bucket', cyl(0.13, 0.11, 0.28, L({ color: 0x4d6c8c }), 0, 0.14, 0)); bucket.position.set(-1.4, 0, -3.4);
  // timing target: the nail and the hammer that swings over it
  const nail = tool('nail', cyl(0.004, 0.004, 0.07, L({ color: 0x888888 }), 0, 0.035, 0, 6), cyl(0.009, 0.009, 0.004, L({ color: 0x888888 }), 0, 0.072, 0, 10));
  nail.position.set(0, 0.79, -1.1);
  const hammerPivot = new THREE.Group(); hammerPivot.userData.dynamic = true; hammerPivot.position.set(0.32, 0.86, -1.02);
  const hm = new THREE.Group(); hm.add(box(0.3, 0.028, 0.028, L({ color: 0x8a6440 }), -0.15, 0, 0), box(0.035, 0.11, 0.035, new THREE.MeshPhongMaterial({ color: 0x8c949c, shininess: 50 }), -0.31, 0, 0));
  hammerPivot.add(hm);
  root.add(cord, can, nailBoard, crate, bucket, nail, hammerPivot);
  const group = mergeByMaterial(root);
  return {
    scene: {
      group, ambience: 'outdoors-day', background: 0xbcd3e8, fog: [0xbcd3e8, 12, 40],
      light: { sun: [4, 8, 3], sunColor: 0xfff2dc, sunIntensity: 2.4, sky: 0xd7e6f5, ground: 0x6b7a4a, hemiIntensity: 1.0 },
      stations: { gate: { pos: [0, 0, 0.6], yaw: 0 }, board: { pos: [0, 0, 0.55], yaw: 0 } }
    },
    props: { cord, can, nailBoard, crate, bucket, nail, hammerPivot }
  };
}

export default {
  id: '_demo',
  async build(ctx) {
    ctx.progress(0.1);
    const ws = buildWorkshop(ctx);
    ctx.progress(0.5); await ctx.tick();
    const yd = buildYard();
    ctx.progress(0.9);
    const P = ws.props, Y = yd.props;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    let clampTurns = 0;
    let leaveCount = 0;

    const beats = {
      arrive: {
        scene: 'workshop', station: 'door', day: 1, time: '7:30 AM', place: 'The Workshop',
        say: [
          { who: 'narrator', text: 'This is a short test life. It walks through every part of the engine in a small workshop.' },
          { who: 'Lee', actor: 'lee', text: 'Morning, Sam. Coffee is on the shelf. We have a bench to build before lunch.' },
          { who: 'me', text: 'Morning. Let me get my gear on first.' }
        ],
        onEnter(c, st) { c.ui.toast('Welcome to the workshop', 2.5); },
        next: 'gear'
      },
      gear: {
        station: 'bench',
        fact: { id: 'demo-eyes', title: 'Eyes first', text: 'Safety glasses go on before any tool is picked up. Flying chips and dust are the most common shop hazard for eyes.', source: 'Common shop safety practice' },
        task: c => c.tasks.sequence({
          title: 'Gear up', intro: 'Put your gear on in a safe order: eyes, ears, then hands.', traits: { focus: 1, calm: 0.5 },
          steps: [
            { object: P.goggles, label: 'Safety glasses', why: 'Eyes first: they are the easiest thing to hurt.' },
            { object: P.muffs, label: 'Ear muffs', why: 'Ears next, before the loud tools start.' },
            { object: P.gloves, label: 'Work gloves', why: 'Gloves go on last so your fingers can still adjust the rest.' }
          ],
          onStep: i => { [P.goggles, P.muffs, P.gloves][i].visible = false; }
        }),
        onLeave() { for (const o of [P.goggles, P.muffs, P.gloves]) o.visible = true; },
        effects: { skill: 0.5 },
        next: 'tools'
      },
      tools: {
        task: c => c.tasks.place({
          title: 'Set out your tools', intro: 'Put each tool on its marked spot so you can find it without looking.', traits: { hands: 1, focus: 0.5 },
          items: [
            { object: P.hammer, label: 'Hammer', slot: 'hammer', offset: [0, -0.02, -0.05] },
            { object: P.tape, label: 'Tape measure', slot: 'tape' },
            { object: P.driver, label: 'Screwdriver', slot: 'driver', why: 'The screwdriver lives on the far right spot.' }
          ],
          slots: [
            { id: 'hammer', label: 'Hammer spot', pos: [-0.75, P.y0 + 0.002, P.bz - 0.12] },
            { id: 'tape', label: 'Tape spot', pos: [-0.4, P.y0 + 0.002, P.bz - 0.12] },
            { id: 'driver', label: 'Screwdriver spot', pos: [0.75, P.y0 + 0.002, P.bz - 0.12] }
          ]
        }),
        next: 'cut'
      },
      cut: {
        say: [{ who: 'Lee', actor: 'lee', text: 'Follow the pencil line. Let the saw do the work.' }],
        task: c => c.tasks.trace({
          title: 'Saw along the line', intro: 'Keep your pointer on the bead and follow the pencil line at a steady pace.', traits: { hands: 1, focus: 1 },
          path: [V(-0.97, P.y0 + 0.045, P.bz + 0.2), V(-0.55, P.y0 + 0.045, P.bz + 0.2), V(-0.13, P.y0 + 0.045, P.bz + 0.2)], tolerance: 0.07, speed: 0.15,
          onProgress: u => { if (u >= 1) c.audio.sfx('saw'); }
        }),
        next: 'glue'
      },
      glue: {
        task: c => c.tasks.hold({
          title: 'Hold the joint', intro: 'Keep your pointer on the glued joint while it sets.', traits: { calm: 1, hands: 0.5 },
          target: { object: P.joint, radius: 0.09, seconds: 2.5 }, wander: 0.03
        }),
        next: 'lunch'
      },
      lunch: {
        time: '12:00 PM',
        say: [{ who: 'Lee', actor: 'lee', text: 'Lunch? There is a picnic table out back.' }],
        choice: { prompt: 'It is noon. What do you do?', options: [
          { label: 'Eat with Lee', hint: 'Good company', effects: { bonds: 2, energy: 1 }, set: { ateWithLee: true }, traits: { people: 1 }, next: 'yard' },
          { label: 'Work through lunch', hint: 'More done, less fuel', effects: { skill: 1, energy: -2 }, set: { ateWithLee: false }, traits: { focus: 1 }, next: 'yard' }
        ] }
      },
      yard: {
        scene: 'yard', station: 'gate', time: '1:00 PM', place: 'The Yard',
        say: [{ who: 'narrator', text: 'Before you set up outside, check the work area.' }],
        task: c => c.tasks.find({
          title: 'Check the yard', intro: 'Find the two hazards before anyone trips.', traits: { focus: 1, calm: 0.5 }, time: 25,
          targets: [
            { object: Y.cord, label: 'Cord across the path', why: 'A cord across a walkway is a trip hazard. Route it along the edge.' },
            { object: Y.nailBoard, label: 'Board with nails up', why: 'Nails pointing up go in a bin, never on the ground.' }
          ],
          decoys: [{ object: Y.crate, label: 'Crate', why: 'The crate is off the path. That is fine.' }, { object: Y.bucket, label: 'Bucket', why: 'An empty bucket by the fence is fine.' }, { object: Y.can, label: 'Paint can', why: 'The lid is on and it sits off the path. Fine.' }]
        }),
        next: st => (st.flags.ateWithLee ? 'leeHelps' : 'solo')
      },
      leeHelps: { say: [{ who: 'Lee', text: 'I will hold the board steady. You nail.' }], effects: { joy: 1 }, next: 'nail' },
      solo: { say: [{ who: 'me', text: 'Lee is still at lunch. I will clamp the board and do it myself.' }], next: 'nail' },
      nail: {
        station: 'board',
        task: c => c.tasks.timing({
          title: 'Drive the nail', intro: 'Strike when the marker reaches the bright zone. Smooth swings beat hard ones.', traits: { hands: 1 },
          beats: 4, period: 1.6, window: 0.42, action: 'Strike',
          cue: phase => { Y.hammerPivot.rotation.z = 1.2 - phase * 1.2; },
          onHit: (i, q) => { c.audio.sfx('hammer'); Y.nail.position.y = 0.79 - (i + 1) * 0.015; }
        }),
        next: 'night'
      },
      night: {
        scene: 'workshop', station: 'side', time: '9:00 PM', place: 'Home, later',
        choice: { prompt: 'It is 9 PM. Tomorrow is the big day.', options: [
          { label: 'Stay up and sketch ideas', hint: 'Fun, but a short night', effects: { joy: 1, energy: -3 }, set: { lateNight: true }, next: 'day2' },
          { label: 'Early night', hint: 'Rested tomorrow', effects: { energy: 3 }, next: 'day2' },
          { label: 'Read about joinery', hint: 'Learn a little', effects: { skill: 1, energy: -1 }, next: 'day2' }
        ] },
        onLeave() { leaveCount++; }
      },
      day2: {
        scene: 'workshop', station: 'bench', day: 2, time: '8:00 AM', place: 'The Workshop',
        say: [{ who: 'narrator', text: 'Day two. How you slept shows in your hands today.' }],
        task: c => c.tasks.custom({
          title: 'Tighten the clamp', intro: 'Three firm turns. Use Do it, or select the button.', traits: { hands: 0.5, calm: 0.5 },
          start(api, done) {
            clampTurns = 0; this.api = api;
            this.onTurn = () => { clampTurns++; P.clamp.rotation.y += 0.5; api.audio.ui('tick'); api.ui.progress(clampTurns / 3); if (clampTurns >= 3) done({ score: 1, notes: ['Snug, not crushed'] }); };
            api.input.on('primary', this.onTurn);
            api.ui.prompt('Turn the clamp handle three times.', { action: 'Turn' });
          },
          dispose() { if (this.onTurn) this.api.input.off('primary', this.onTurn); },
          autoplay(skill, done) { P.clamp.rotation.y += 1.5; done({ score: skill }); }
        }),
        next: 'big'
      },
      big: {
        say: [{ who: 'Lee', actor: 'lee', text: 'The client is here early. How do you want to finish?' }],
        choice: { prompt: 'The bench is almost done.', options: [
          { label: 'Sand it smooth', effects: { skill: 1, joy: 1 }, next: 'end' },
          { label: 'Show the client now', effects: { bonds: 1 }, next: 'end' },
          { label: 'Ask Lee to check it', effects: { bonds: 1, skill: 0.5 }, next: 'end' },
          { label: 'Take a break first', effects: { energy: 1 }, next: 'end' }
        ] }
      },
      end: {
        time: '11:00 AM',
        fact: { id: 'demo-measure', title: 'Measure twice', text: 'Carpenters say "measure twice, cut once" because a wrong cut wastes material that cannot be put back.', source: 'Common woodworking saying' },
        say: [{ who: 'me', text: 'Done. That is a good bench.' }],
        end: true
      }
    };
    void leaveCount;
    ctx.progress(1);
    return {
      scenes: { workshop: ws.scene, yard: yd.scene },
      cast: { lee: ws.lee },
      start: 'arrive',
      beats,
      report: { title: "Sam's test days", closing: st => (st.flags.lateNight ? 'A late night made day two harder, but the bench got built.' : 'Rested and steady, you finished the bench in good time.') }
    };
  }
};

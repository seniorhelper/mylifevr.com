// Builder life: the hands-on tasks. Every one works with select only (point or gaze and select),
// teaches with a one-line "why" on a wrong move, and has an autoplay for QA.
import * as THREE from '../../three.js';
import { IN, T2, W4, STUD } from './kit.js';
import { FOOT, FRONT, PIT_Y, DECK_Y, FTG } from './lot.js';

const PI = Math.PI;
const CAVEAT = 'Simplified for learning. Real work requires certified training and supervision.';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, u) => a + (b - a) * u;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, -1, 0);
const intro = t => `${t}\n\n${CAVEAT}`;

/** Invisible pick proxy (a small box) at a point in the parent's space. */
export function proxy(parent, x, y, z, s = 0.14) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  m.position.set(x, y, z); m.userData.dynamic = true; parent.add(m); return m;
}
/** A small orange tape flag on a string line (a pick target). */
function flag(parent, x, y, z) {
  const g = new THREE.Group();
  const f = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.1), new THREE.MeshLambertMaterial({ color: 0xf26a2a, side: THREE.DoubleSide }));
  f.position.set(0, -0.05, 0); g.add(f);
  g.position.set(x, y, z); g.userData.dynamic = true; parent.add(g); return g;
}
const ftIn = m => { const inch = Math.round(m / IN * 8) / 8, ft = Math.floor(inch / 12 + 1e-6), r = inch - ft * 12, whole = Math.floor(r + 1e-6), fr = Math.round((r - whole) * 8); const f = fr ? ` ${[0, '1/8', '1/4', '3/8', '1/2', '5/8', '3/4', '7/8'][fr]}` : ''; return `${ft}' ${whole}${f}"`; };

export function makeTasks(S) {
  const { H, crowd, garage, field, trailer } = S;
  const T = {};

  // ---------------------------------------------------------------- 1. square the corner with 6-8-10
  T.stake = ctx => {
    const stk = H.stake, y = stk.lineY, cx = FOOT.x - FOOT.w / 2, cz = FRONT, A = 6 * 12 * IN, B = 8 * 12 * IN;
    const objs = [], P = ctx.THREE;
    void P;
    return ctx.tasks.custom({
      title: 'Square the corner', traits: { hands: 1, focus: 1 },
      intro: intro('Measure 6 feet along the front string and 8 feet along the side string. When the corner is square, the diagonal between those marks is exactly 10 feet. Select each mark, then nudge the side string until the tape reads 10 feet.'),
      start(api, done) {
        let phase = 0, wrong = 0, presses = 0, delta = 0.042;
        stk.leftLine.rotation.y = delta;
        const g = new THREE.Group(); g.userData.dynamic = true; api.group.add(g); objs.push(g);
        const sideDir = d => _v.set(-Math.sin(d), 0, -Math.cos(d));
        const front = [5, 6, 7].map(ft => ({ ft, o: flag(g, cx + ft * 12 * IN, y, cz) }));
        let side = [];
        const tapeMat = new THREE.MeshBasicMaterial({ color: 0xf2cf3a });
        const tape = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.003, 1).translate(0, 0, 0.5), tapeMat); tape.visible = false; g.add(tape);
        const tagObj = new THREE.Object3D(); g.add(tagObj); let tag = null;
        const mA = new THREE.Vector3(cx + A, y, cz), mB = new THREE.Vector3();
        const diag = () => { sideDir(delta); mB.set(cx + _v.x * B, y, cz + _v.z * B); return mA.distanceTo(mB); };
        const updTape = () => {
          const d = diag(); tape.position.copy(mA); tape.scale.z = d; tape.lookAt(mB); tape.visible = true;
          tagObj.position.copy(mA).lerp(mB, 0.5); tagObj.position.y += 0.12;
          if (!tag) tag = api.ui.label(tagObj, ftIn(d)); else tag.set(ftIn(d));
        };
        const hs = [];
        const clear = () => { while (hs.length) hs.pop().remove(); };
        const askFront = () => {
          api.ui.prompt('Select the 6-foot mark on the front string.');
          for (const f of front) hs.push(api.interact.add(f.o, { label: `${f.ft} ft`, radius: 0.09, onSelect: () => pickFront(f) }));
        };
        const pickFront = f => {
          if (phase !== 0) return;
          if (f.ft !== 6) { wrong++; api.audio.softError(); api.ui.toast('The short leg of a 6-8-10 triangle is 6 feet.', 4); return; }
          api.audio.ui('select'); phase = 1; clear(); for (const o of front) o.o.visible = o === f; api.ui.progress(0.33);
          side = [7, 8, 9].map(ft => { sideDir(delta); return { ft, o: flag(g, cx + _v.x * ft * 12 * IN, y, cz + _v.z * ft * 12 * IN) }; });
          api.ui.prompt('Now select the 8-foot mark on the side string.');
          for (const s of side) hs.push(api.interact.add(s.o, { label: `${s.ft} ft`, radius: 0.09, onSelect: () => pickSide(s) }));
        };
        const pickSide = s => {
          if (phase !== 1) return;
          if (s.ft !== 8) { wrong++; api.audio.softError(); api.ui.toast('The long leg is 8 feet. 6, 8 and 10 are the 3-4-5 triangle, doubled.', 4); return; }
          api.audio.ui('select'); phase = 2; clear(); for (const o of side) o.o.visible = o === s; this.sideFlag = s.o; api.ui.progress(0.66);
          updTape(); this.adjust();
        };
        this.adjust = () => {
          // two arrow buttons by the far end of the side string
          sideDir(delta);
          const far = new THREE.Vector3(cx + _v.x * 3.4, y, cz + _v.z * 3.4);
          const mk = (dx, txt, dir) => { const a = arrow(dx > 0 ? 0 : PI); a.position.set(far.x + dx, y - 0.02, far.z); g.add(a); hs.push(api.interact.add(a, { label: txt, radius: 0.12, onSelect: () => nudge(dir) })); return a; };
          this.inBtn = mk(0.32, 'Swing in', -1); this.outBtn = mk(-0.32, 'Swing out', 1);
          api.ui.prompt('The diagonal reads long. Nudge the side string until the tape reads 10 feet exactly.');
        };
        const nudge = dir => {
          if (phase !== 2) return;
          presses++;
          if (dir > 0) { wrong++; api.audio.softError(); api.ui.toast('Longer. A long diagonal means the corner is open past square. Swing the string in.', 4.5); }
          else api.audio.ui('tick');
          delta = clamp(delta + dir * 0.0105, -0.06, 0.08);
          if (Math.abs(delta) < 0.001) delta = 0;
          stk.leftLine.rotation.y = delta; sideDir(delta);
          if (this.sideFlag) this.sideFlag.position.set(cx + _v.x * B, y, cz + _v.z * B);
          updTape();
          if (delta === 0) {
            phase = 3; api.audio.ui('select'); api.ui.progress(1); clear();
            api.ui.toast('10 feet even. That corner is square.', 3);
            setTimeout(() => done({ score: clamp(1 - wrong * 0.12 - Math.max(0, presses - 4) * 0.05, 0.3, 1), notes: [wrong ? `${wrong} wrong pick${wrong > 1 ? 's' : ''}` : 'Square on the first try'] }), 900);
          }
        };
        this.finishAll = () => { delta = 0; stk.leftLine.rotation.y = 0; if (tag) tag.remove(); tag = null; };
        this._tag = () => tag;
        askFront();
      },
      dispose() { if (this._tag && this._tag()) this._tag().remove(); for (const o of objs) if (o.parent) o.parent.remove(o); stk.leftLine.rotation.y = 0; },
      autoplay(skill, done) { stk.leftLine.rotation.y = 0; done({ score: skill }); },
    });
  };
  function arrow(ry) {
    const s = new THREE.Shape(); s.moveTo(0, 0.06); s.lineTo(0.1, 0); s.lineTo(0, -0.06); s.lineTo(0, -0.025); s.lineTo(-0.08, -0.025); s.lineTo(-0.08, 0.025); s.lineTo(0, 0.025); s.lineTo(0, 0.06);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x2f6f8f, side: THREE.DoubleSide }));
    m.rotation.y = ry; m.userData.dynamic = true; return m;
  }

  // ---------------------------------------------------------------- 2. call the dig: trace the paint line while Earl digs
  const KEYS = [[0, 0.15, 0.45, 0.25, 0], [0.28, 0.04, 0.85, 0.95, 0], [0.42, 0.7, 0.75, 1, 0], [0.58, 0.7, 0.75, 1, -1.35], [0.7, 0.72, 0.45, 0.05, -1.35], [0.88, 0.6, 0.5, 0.3, 0], [1, 0.15, 0.45, 0.25, 0]];
  function digPose(p) {
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= p) i++;
    const a = KEYS[i], b = KEYS[i + 1], u = clamp((p - a[0]) / (b[0] - a[0]), 0, 1), s = u * u * (3 - 2 * u);
    const ex = H.ex.userData;
    ex.setArm && ex.setArm(lerp(a[1], b[1], s), lerp(a[2], b[2], s), lerp(a[3], b[3], s));
    ex.setSwing && ex.setSwing(lerp(a[4], b[4], s));
  }
  H.digPose = digPose;
  T.dig = ctx => {
    const w = H.paintRect.w, d = H.paintRect.d, zf = FOOT.z + d / 2, xl = -w / 2;
    let lastCycle = -1;
    return ctx.tasks.trace({
      title: 'Call the dig', traits: { hands: 1, people: 1 },
      intro: intro('Earl runs the machine. You are the spotter: keep your pointer on the bead and walk it along the orange paint line, so Earl knows exactly where to cut. When you drift off the line, Earl stops.'),
      path: [[xl + 4.9, 0.1, zf], [xl, 0.1, zf], [xl, 0.1, zf - 3.2]], tolerance: 0.14, speed: 0.75,
      prompt: 'Keep your pointer on the bead and follow the paint line.',
      onProgress(u) {
        H.setDug(u * 0.9);
        const c = u * 4.2, k = Math.floor(c);
        digPose(c - k);
        if (k !== lastCycle) { lastCycle = k; ctx.audio.sfx('engine', { gain: 0.5 }); }
        if (u >= 1) digPose(0);
      },
    });
  };
  // ---------------------------------------------------------------- 3. the cleanup pass from the cab
  T.cab = ctx => {
    const ex = H.ex.userData, tip = new THREE.Vector3();
    const tgt = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, depthWrite: false }));
    const place = f => { ex.setSwing && ex.setSwing(0); ex.setArm && ex.setArm(0.05 + 0.07 * f, 0.4 + 0.2 * f, 0.3 + 0.1 * f); H.ex.updateMatrixWorld(true); if (ex.bucketTipWorld) ex.bucketTipWorld(tip); else tip.set(0, -1.7, -2 + f); tgt.position.copy(tip); tgt.position.y += 0.1; };
    return ctx.tasks.hold({
      title: 'Smooth the floor', traits: { hands: 1, focus: 1, calm: 1 },
      intro: intro('Earl lets you take the seat for the cleanup pass. Keep your pointer on the bucket teeth and draw it back toward you, slow and flat, so the footings sit on firm, undisturbed soil.'),
      prompt: 'Keep your pointer on the bucket teeth as it draws back.',
      get targets() { if (!tgt.parent) H.ex.parent.add(tgt); place(0); return [{ object: tgt, radius: 0.32, seconds: 5 }]; },
      onProgress(f) { place(f); H.setDug(0.9 + 0.1 * f); },
    });
  };

  // ---------------------------------------------------------------- 4. pour the front footing from the chute
  T.pour = ctx => {
    const mx = H.mx.userData, tip = new THREE.Vector3(), aim = new THREE.Vector3();
    const top = PIT_Y + FTG.t;
    const tg = H.pourX.map(x => { const m = proxy(H.mx.parent, x, top + 0.04, H.fz, 0.1); return { object: m, radius: 0.2, seconds: 2.6 }; });
    let yaw = 0, lastK = -1; S.pouring = true; S.pourLive = 0;
    const setStream = k => {
      H.mx.updateMatrixWorld(true); mx.chuteTipWorld ? mx.chuteTipWorld(tip) : tip.set(H.pourX[k], 0.4, -1.2);
      aim.set(H.pourX[k], top, H.fz); _w.subVectors(aim, tip); const L = _w.length();
      H.stream.position.copy(tip); H.stream.scale.set(1, L, 1); _q.setFromUnitVectors(_up, _w.normalize()); H.stream.quaternion.copy(_q); H.stream.visible = true;
    };
    return ctx.tasks.hold({
      title: 'Direct the pour', traits: { hands: 1, people: 1 },
      intro: intro('Rosa runs the truck. You guide the chute: hold your pointer on each section of the form until it fills to the top. Fill from this end toward the far one.'),
      prompt: 'Hold on the form section to fill it.',
      targets: tg,
      onTick(dt, k) {
        S.pourLive = 3;
        const want = clamp(Math.atan2(H.pourX[k] - H.mx.position.x, 2.1), -1.2, 1.2);
        yaw += (want - yaw) * Math.min(1, dt * 3); mx.setChute && mx.setChute(yaw, 0.75, 1);
        setStream(k); if (k !== lastK) { lastK = k; ctx.audio.sfx('pour', { gain: 0.6 }); mx.setDrumSpin && mx.setDrumSpin(-6); }
      },
      onProgress(f, k) {
        H.fill.forEach((m, i) => { const v = clamp(f * H.fill.length - i, 0, 1); m.visible = v > 0.01; m.scale.y = Math.max(0.001, v); });
        if (f >= 1) { S.pouring = false; H.stream.visible = false; H.bumps.visible = true; mx.setDrumSpin && mx.setDrumSpin(2); }
      },
    });
  };
  // ---------------------------------------------------------------- 5. finish the footing: consolidate, strike off, float, cure
  T.screed = ctx => {
    const t = H.pourTools;
    return ctx.tasks.sequence({
      title: 'Finish the footing', traits: { hands: 1, focus: 1 },
      intro: intro('Concrete has an order to it. Select the tools in the order you would use them on this fresh footing.'),
      steps: [
        { object: t.vib, label: 'Vibrator: consolidate', why: 'First work the air pockets out, while the concrete is still fluid.' },
        { object: t.screed, label: 'Screed board: strike off', why: 'Strike off once it is consolidated, sawing the board along the top of the forms.' },
        { object: t.shovel, label: 'Shovel: fill low spots', why: 'After the first strike-off you can see the low spots. Fill them, then strike again.' },
        { object: t.float, label: 'Float: smooth the top', why: 'Floating comes after the surface is struck flat.' },
        { object: t.blanket, label: 'Blanket: cover to cure', why: 'Covering it to cure comes last, once the surface is finished.' },
      ],
      onStep(i) {
        if (i === 1) { H.bumps.visible = false; for (const m of H.fill) m.material = H.smooth; ctx.audio.sfx('saw', { gain: 0.2 }); }
        if (i === 4) { t.blanket.position.set(-3.3, PIT_Y + FTG.t, H.fz); t.blanket.scale.set(3.6, 0.4, 1.1); }
      },
    });
  };

  // ---------------------------------------------------------------- 6. lay out studs 16 in on center
  T.layout = ctx => {
    const objs = [];
    return ctx.tasks.custom({
      title: 'Lay out the plates', traits: { hands: 1, focus: 1 },
      intro: intro('The top and bottom plates are tacked side by side so one mark serves both. The tape is hooked on the end. Select every spot where a stud goes, 16 inches on center, through the first 8 feet. (The red boxes on a tape mark every 16 inches.)'),
      start(api, done) {
        const pz = H.right.pz, cands = [];
        let found = 0, wrong = 0;
        for (let inch = 8; inch <= 104; inch += 8) {
          const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 16), new THREE.MeshBasicMaterial({ color: 0x2f6f8f, transparent: true, opacity: 0.55 }));
          m.position.set(H.layX - 0.012, H.layY + 0.002, pz - inch * IN); m.userData.dynamic = true; api.group.add(m); objs.push(m);
          const ok = inch % 16 === 0 && inch <= 96;
          const h = api.interact.add(m, { label: `${inch} in`, radius: 0.07, onSelect: () => {
            if (!h.enabled) return;
            if (!ok) { wrong++; api.audio.softError(); api.ui.toast(inch === 104 ? 'Through 8 feet only: the last mark here is 96 inches.' : `${inch} inches is between layout marks. Studs land every 16 inches: 16, 32, 48...`, 4); return; }
            h.enabled = false; m.visible = false; const mk = H.marks[inch / 16 - 1]; if (mk) mk.visible = true;
            found++; api.audio.ui('tick'); api.ui.progress(found / 6);
            api.ui.prompt(`Mark every 16 inches on center.  (${found} of 6)`);
            if (found >= 6) done({ score: clamp(1 - wrong * 0.12, 0.3, 1), notes: [wrong ? `${wrong} off-layout pick${wrong > 1 ? 's' : ''}` : 'Every mark on layout'] });
          } });
          cands.push(h);
        }
        api.ui.prompt('Mark every 16 inches on center.  (0 of 6)'); api.ui.progress(0);
      },
      dispose() { for (const o of objs) if (o.parent) o.parent.remove(o); },
      autoplay(skill, done) { for (const m of H.marks) m.visible = true; done({ score: skill }); },
    });
  };

  // ---------------------------------------------------------------- 7. nail with a hammer (timing)
  function nailWorld(i, out) { H.workFrame.updateMatrixWorld(true); return H.nails[i].getWorldPosition(out); }
  T.hammer = ctx => {
    const pivot = H.hamPivot, hm = H.hammer; let cur = -1;
    const aimAt = i => {
      nailWorld(i, _v); pivot.position.set(_v.x - 0.06, _v.y, _v.z + 0.29);
      if (hm.parent !== pivot) { pivot.add(hm); hm.position.set(0, 0, -0.15); hm.rotation.set(0, PI / 2, 0); }
      H.nailAt(i, 0);
    };
    return ctx.tasks.timing({
      title: 'Nail it by hand', traits: { hands: 1, calm: 1 },
      intro: intro('Two 16d nails through the plate into the end of each stud. Swing from the elbow and let the hammer do the work: select right as the hammer comes down to the nail.'),
      beats: 4, period: 1.7, window: 0.42, action: 'Swing',
      prompt: 'Select as the hammer comes down to the nail.',
      cue(phase, i) {
        if (i !== cur && i < 4) { cur = i; aimAt(i); }
        pivot.rotation.y = 1.0 * (1 - phase);
      },
      onHit(i, q) { H.nailAt(i, q >= 1 ? 1 : 0.85); ctx.audio.sfx('hammer'); },
    });
  };
  T.hammerCleanup = () => { H.hamPivot.rotation.set(0, 0, 0); H.toolRest(); };

  // ---------------------------------------------------------------- 8. nail gun safety (sequence)
  T.gunSafety = ctx => ctx.tasks.sequence({
    title: 'Nail gun safety check', traits: { focus: 1, calm: 1 },
    intro: intro('Before Dee hands you the framing nailer, run the checks in order. A nail gun drives a nail in a blink, so the order matters.'),
    steps: [
      { object: H.glasses, label: 'Safety glasses on', why: 'Eyes first. Glasses go on before you touch the tool.' },
      { object: H.gun, label: 'Check: full sequential trigger', why: 'Check the trigger mode before the air is connected.' },
      { object: H.hose, label: 'Connect the air', why: 'Air goes on last, once you are protected and the trigger is checked.' },
    ],
  });
  // ---------------------------------------------------------------- 9. the nail gun (fast timing)
  T.gun = ctx => {
    const g = H.gun; let cur = -1;
    // held on its side: nose (local -Y) pointing +X into the plate, body back toward the user, thin side down
    const held = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, -1, 0)));
    const aimAt = i => { nailWorld(i, _v); g.position.set(_v.x - 0.025, _v.y, _v.z - 0.15); g.quaternion.copy(held); H.nailAt(i, 0); };
    return ctx.tasks.timing({
      title: 'Nail it with the gun', traits: { hands: 1, focus: 1 },
      intro: intro('Nose firmly on the plate, then squeeze. Two nails per stud end, finger off the trigger between nails. Select as the marker hits the zone.'),
      beats: 10, period: 1.05, window: 0.36, action: 'Fire',
      prompt: 'Select as the marker reaches the zone. Two nails per stud end.',
      cue(phase, i) { const n = 4 + Math.min(i, 9); if (n !== cur) { cur = n; aimAt(n); } g.position.x = (_v.x - 0.025) - 0.012 * (1 - phase); },
      onHit(i) { H.nailAt(4 + i, 1); ctx.audio.sfx('nailgun'); },
    });
  };

  // ---------------------------------------------------------------- 10. raise the wall (sequence with the crew)
  T.raise = ctx => {
    const stop = proxy(H.workWall.parent, FOOT.w / 2 - 0.02, DECK_Y + 0.05, -4.0, 0.16);
    const bot = proxy(H.workWall.parent, FOOT.w / 2 - W4, DECK_Y + 0.08, -2.6, 0.18);
    const topP = proxy(H.workWall.parent, FOOT.w / 2 - 2.47, DECK_Y + 0.08, -4.2, 0.22);
    const nailP = proxy(H.workWall.parent, FOOT.w / 2 - 0.05, DECK_Y + 0.1, -5.6, 0.18);
    const D = S.crowd.people.dee, Tm = S.crowd.people.tommy;
    return ctx.tasks.sequence({
      title: 'Raise the wall', traits: { people: 1, calm: 1 },
      intro: intro('An 8-foot wall is heavy and awkward, so raising it is a team move. Select the steps in order, and call it for the crew.'),
      steps: [
        { object: bot, label: 'Check the bottom plate is on the line', why: 'Before anyone lifts, the bottom plate has to be lined up with the edge of the deck.' },
        { object: stop, label: 'Tack the bottom plate so it cannot kick out', why: 'Secure the bottom plate before lifting, or it can slide right off the deck.' },
        { object: topP, label: 'Lift together on the count', why: 'Lift only once the plate is secured, and everyone lifts on the same count.' },
        { object: nailP, label: 'Nail the bottom plate down', why: 'The wall goes up first, then the bottom plate gets nailed to the deck.' },
      ],
      onStep(i) {
        if (i === 2) {
          try { D.play('lift'); Tm.play('lift'); } catch { /* clip */ }
          S.tw.add(3.2, u => H.setWorkRaise(u), () => { try { D.play('idle'); Tm.play('idle'); } catch { /* clip */ } });
          ctx.audio.sfx('footsteps', { gain: 0.5 });
        }
        if (i === 3) { H.setWorkRaise(1); ctx.audio.sfx('nailgun'); }
      },
    });
  };
  // ---------------------------------------------------------------- 11. plumb it (hold the bubble)
  T.plumb = ctx => {
    const lv = H.level, bub = H.bubble;
    return ctx.tasks.hold({
      title: 'Plumb and brace', traits: { hands: 1, focus: 1, calm: 1 },
      intro: intro('The level is on the end stud. The wall leans a hair. Keep your pointer on the bubble while Tommy eases the wall, and hold it there until the bubble settles between the lines. Then the brace gets nailed.'),
      prompt: 'Keep your pointer on the bubble until it settles.',
      get targets() { lv.visible = true; bub.position.y = 0; return [{ object: bub, radius: 0.07, seconds: 4.5 }]; },
      wander: 0.012,
      onProgress(f) { H.workHolder.rotation.x = 0.035 * (1 - f); if (f >= 1) { bub.position.y = 0; H.brace.visible = true; } },
    });
  };

  // ---------------------------------------------------------------- 12. build order quiz (trailer)
  T.order = ctx => {
    const B = S.BUILD_ORDER;
    return ctx.tasks.sequence({
      title: 'Build order', traits: { focus: 1 },
      intro: 'Each crew needs the one before it to finish. Select the cards in the order the house gets built.',
      steps: trailer.cards.map((c, i) => ({ object: c, label: B[i].short, why: `Next comes: ${B[i].label.toLowerCase()}.` })),
      shuffle: true,
      prompt: 'Select the cards in build order.',
      onStep(i) { trailer.cards[i].position.y -= 0.01; trailer.cards[i].material.color.setHex(0x9fd09f); },
    });
  };

  // ---------------------------------------------------------------- 13-14. framing inspection (find)
  T.inspectFront = (ctx, fixedNotch) => {
    const p = H.inspectProxies;
    const targets = [{ object: p.stud, label: 'Stud off layout', why: 'This stud sits 20-1/2 inches from its neighbor. Layout is 16 on center, so drywall and sheathing edges can land on it.' }];
    if (!fixedNotch) targets.push({ object: p.notch, label: 'Over-notched stud', why: 'This notch takes more than a quarter of the stud. A bearing stud can only be notched 25 percent.' });
    return ctx.tasks.find({
      title: 'Walk the front wall', traits: { focus: 1 },
      intro: intro('Ruth starts on the front wall. Look it over the way an inspector would and select anything that does not meet code.'),
      targets,
      decoys: [
        { object: p.header, label: 'Door header', why: 'Header is fine: doubled 2x10 on jack studs, with king studs on both sides.' },
        { object: p.sill, label: 'Window sill', why: 'Fine. The sill and cripples keep the 16-inch layout under the window.' },
        { object: p.corner, label: 'Corner', why: 'Corner is fine: it ties into the side wall and gives backing for drywall.' },
      ],
      time: 25,
    });
  };
  T.inspectBack = ctx => {
    const p = H.inspectProxies;
    return ctx.tasks.find({
      title: 'Check the last wall', traits: { focus: 1 },
      intro: intro('The back wall is still flat on the deck. Ruth asks to see it before it goes up. Find what is missing.'),
      targets: [{ object: p.gap, label: 'Double top plate missing', why: 'A bearing wall needs a double top plate. Here the second plate has a 4-foot gap.' }],
      decoys: [
        { object: p.ends, label: 'Stud ends', why: 'Two nails through the plate into each stud end. Good.' },
        { object: p.bottom, label: 'Bottom plate', why: 'Bottom plate is straight and on layout.' },
      ],
      time: 20,
    });
  };
  // ---------------------------------------------------------------- 15. raise the last wall in the wind (hold, wobble from energy and choices)
  T.raiseLast = (ctx, { wander, seconds }) => ctx.tasks.hold({
    title: 'Raise the last wall', traits: { people: 1, calm: 1, hands: 1 },
    intro: intro('Wind is picking up. Keep your pointer on the wall as the crew lifts and walks it up, steady, until it stands. If it gets away from you, it gets away from everyone.'),
    prompt: 'Keep your pointer on the wall while it goes up.',
    targets: [{ object: H.raiseTarget, radius: 0.22, seconds }],
    wander,
    onProgress(f) { H.back.setRaise(clamp(f * 1.02, 0, 1)); },
  });

  // ---------------------------------------------------------------- 16. garage: cut the bone sign (trace)
  T.cut = ctx => {
    const p = garage.path, j = garage.jig;
    let started = false;
    return ctx.tasks.trace({
      title: 'Cut the bone', traits: { hands: 1, calm: 1 },
      intro: intro('A sign for Biscuit\'s bed, from a scrap of pine. Glasses on, board clamped, cord behind you. Keep your pointer on the bead and guide the jigsaw around the pencil line.'),
      path: p, tolerance: 0.035, speed: 0.11,
      onProgress(u, pt) {
        if (!started && u > 0) { started = true; ctx.audio.sfx('saw', { gain: 0.35 }); }
        _w.copy(j.position); j.position.set(pt.x, pt.y, pt.z);
        const dx = pt.x - _w.x, dz = pt.z - _w.z; if (dx * dx + dz * dz > 1e-7) j.rotation.y = Math.atan2(dx, dz);
        if (u >= 1) { garage.wood.visible = false; garage.line.visible = false; garage.sign.visible = true; j.position.set(p[0][0] + 0.35, p[0][1], p[0][2] - 0.1); }
      },
    });
  };
  // ---------------------------------------------------------------- 17. softball at-bat (timing)
  T.bat = ctx => {
    const ball = field.ball, m = field.mound;
    let prev = 0, inc = true, flying = -1, fx = 0, fz = 0, cycle = 0;
    const cheer = () => { for (const id of ['jo', 'luis', 'dee']) { const p = S.crowd.people[id]; try { p.play('cheer'); } catch { /* clip */ } } };
    return ctx.tasks.timing({
      title: 'Your at-bat', traits: { hands: 1, joy: 1 },
      intro: 'Slow pitch, big arc. Wait on it, then swing as the ball drops into the zone over the plate.',
      beats: 4, period: 2.3, window: 0.44, action: 'Swing',
      prompt: 'Swing as the ball drops over the plate.',
      cue(phase, i, dt) {
        inc = phase >= prev; if (inc && prev < 0.02 && phase >= prev) cycle++; prev = phase;
        if (flying >= 0) {
          flying += dt; const u = flying / 2.2;
          ball.position.set(fx * u * 40, 1.05 + 18 * u * (1 - u) * 1.6, -0.3 - fz * u * 55);
          if (flying > 2.2 || (inc && phase < 0.05)) flying = -1;
          return;
        }
        const s = inc ? phase * 0.5 : 1 - phase * 0.5;   // 0 at the pitcher, 0.5 over the plate, then it drops in the dirt
        if (s <= 0.5) { const u = s / 0.5; ball.position.set(lerp(m[0], 0, u), lerp(1.2, 1.05, u) + 3.4 * Math.sin(PI * u), lerp(m[2] + 0.6, -0.3, u)); }
        else { const u = (s - 0.5) / 0.5; ball.position.set(0, Math.max(0.05, 1.05 - 2.2 * u), -0.3 + 0.9 * u); }
      },
      onHit(i, q) { ctx.audio.sfx('bat-hit'); flying = 0; fx = [-0.3, 0.25, 0.05, -0.1][i % 4]; fz = q >= 1 ? 1 : 0.6; if (q >= 1) cheer(); },
    });
  };
  return T;
}
export { CAVEAT };

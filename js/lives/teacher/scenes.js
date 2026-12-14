// Builds every scene of the teacher life, everyone in it, and where people are for each beat.
import * as THREE from '../../three.js';
import { makeRegistry, tweens, faceTo, PI, V, dyn } from './common.js';
import { buildPeople } from './people.js';
import { buildClassroom, buildPlayground, DESKS, DESK_OF, RUG, EASEL, EASEL_PARK } from './scene-school.js';
import { buildHome, buildGarage, buildGig } from './scene-home.js';

export async function buildAll(ctx, { only = null } = {}) {
  const R = makeRegistry(ctx), tw = tweens();
  const want = n => !only || only.includes(n);
  const scenes = {}, refs = {};
  const tick = async f => { if (ctx.progress) ctx.progress(f); if (ctx.tick) await ctx.tick(); };
  let staged = {};                                   // sceneName -> beat id staged there
  const def = (name, b, extra = {}) => {
    refs[name] = b;
    scenes[name] = {
      group: b.group, stations: b.stations, light: b.light, background: b.background, fog: b.fog, ambience: extra.ambience,
      update(dt, t) {
        // restage while the screen is dark (a beat that moves the user fades first)
        const beat = ctx.state && ctx.state.beat;
        if (beat && staged[name] !== beat && ctx.app && ctx.app.comfort && ctx.app.comfort.alpha > 0.97) stage(beat, name);
        R.tick(name, dt, t); tw.update(dt);
        if (b.update) b.update(dt, t);
        if (extra.update) extra.update(dt, t);
      },
      onEnter() { const beat = ctx.state && ctx.state.beat; if (beat) stage(beat, name); if (extra.onEnter) extra.onEnter(); },
    };
  };
  if (want('home')) { def('home', buildHome({ time: 'day' }), { ambience: 'house-morning' }); await tick(0.04); }
  if (want('homeN')) { def('homeN', buildHome({ time: 'night' }), { ambience: 'house-evening' }); await tick(0.08); }
  if (want('classroom')) { def('classroom', buildClassroom({ mode: 'day' }), { ambience: 'classroom' }); await tick(0.14); }
  if (want('classroomN')) { def('classroomN', buildClassroom({ mode: 'night' }), { ambience: 'crowd-murmur' }); await tick(0.2); }
  if (want('playground')) { def('playground', buildPlayground(), { ambience: 'outdoors-day' }); await tick(0.24); }
  if (want('garage')) {
    const g = buildGarage();
    def('garage', g, { ambience: 'house-evening', update: dt => cymbals(g, dt) });
    await tick(0.28);
  }
  if (want('gig')) { const g = buildGig(); def('gig', g, { ambience: 'crowd-murmur', update: dt => cymbals(g, dt) }); await tick(0.32); }
  await buildPeople(ctx, R, { from: 0.34, to: 0.92 });

  // ---------------------------------------------------------------- pick proxies for people (people are not highlighted)
  const pickMat = new THREE.MeshBasicMaterial({ visible: false });
  const proxies = {};
  /** An invisible box around a person, placed where they are now. kind: 'stand' | 'floor' | 'desk'. */
  function proxy(key) {
    const e = R.people[key]; if (!e || !e.p.group.parent) return null;
    let px = proxies[key];
    const kind = e.seatedFloor ? 'floor' : e.seated ? 'desk' : 'stand';
    const h = e.p.height || 1.3;
    const dims = kind === 'floor' ? [0.5, h * 0.55, 0.5, h * 0.275] : kind === 'desk' ? [0.5, h * 0.75, 0.5, h * 0.37 - 0.05] : [0.5, h, 0.4, h / 2];
    if (!px) { px = proxies[key] = dyn('pick-' + key, new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), pickMat)); }
    const m = px.children[0]; m.scale.set(dims[0], dims[1], dims[2]); m.position.set(0, dims[3], 0);
    e.p.group.parent.add(px);
    px.position.copy(e.p.group.position); px.position.y += 0; px.rotation.y = e.p.group.rotation.y;
    if (kind === 'desk') px.position.y = 0;
    return px;
  }

  // ---------------------------------------------------------------- staging per beat
  const C = refs.classroom, CN = refs.classroomN, H = refs.home, HN = refs.homeN, PG = refs.playground, GA = refs.garage, GI = refs.gig;
  const touched = new Set();
  const put = (key, sc, x, z, yaw, base, y, expr) => { const g = refs[sc] && refs[sc].group; if (!g) return null; touched.add(key); return R.put(key, sc, g, x, z, yaw, base, y, expr); };
  const toward = (x, z, tx, tz) => faceTo(x, z, tx, tz);
  const userAt = (sc, stn) => { const s = refs[sc] && refs[sc].stations[stn]; return s ? [s.pos[0], s.pos[2]] : [0, 0]; };
  const faceUser = (sc, stn, x, z) => { const [ux, uz] = userAt(sc, stn); return toward(x, z, ux, uz); };
  /** A floor point `fwd` m ahead of a station and `side` m to its right (negative = left). */
  const ahead = (sc, stn, fwd, side = 0) => {
    const s = refs[sc].stations[stn], fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    return [s.pos[0] + fx * fwd - fz * side, s.pos[2] + fz * fwd + fx * side];
  };
  /** Put someone ahead of a station, facing the user there. */
  const putAhead = (key, sc, stn, fwd, side, base = 'idle', expr = null, y = 0) => {
    const [x, z] = ahead(sc, stn, fwd, side); return put(key, sc, x, z, faceUser(sc, stn, x, z), base, y, expr);
  };

  // ---- the class on the rug. Meeting: an oval facing its middle, with a gap on the east side where you sit in.
  // Lesson: three short arcs facing the easel at the north edge of the rug.
  const rugOrder = ['zoe', 'theo', 'amara', 'mateo', 'lily', 'jamal', 'sofia', 'ethan', 'hana', 'owen', 'nia', 'leo', 'grace', 'diego', 'ruby', 'kai'];
  const meetOrder = ['theo', 'ruby', 'ethan', 'amara', 'leo', 'grace', 'mateo', 'kai', 'diego', 'lily', 'owen', 'nia', 'hana', 'sofia', 'jamal', 'zoe'];
  const MEET = { x: RUG.x + 0.05, z: RUG.z, rx: 1.5, rz: 1.12 };
  const meetSpots = meetOrder.map((k, i) => {
    const a = 0.5 + (i / (meetOrder.length - 1)) * (2 * PI - 1.0);   // gap of 1 rad around +X (east)
    return [k, MEET.x + Math.cos(a) * MEET.rx, MEET.z + Math.sin(a) * MEET.rz];
  });
  const lessonSpots = (() => {
    const out = [], ex = EASEL.x, ez = EASEL.z + 0.1;
    for (const [r, n, a0, a1] of [[1.15, 4, 1.8, 2.75], [1.7, 6, 1.75, 2.95], [2.25, 6, 1.72, 2.92]]) for (let i = 0; i < n; i++) {
      const a = a0 + (a1 - a0) * (n === 1 ? 0.5 : i / (n - 1)) + (r > 2 ? 0.05 : 0);
      out.push([ex + Math.cos(a) * r, ez + Math.sin(a) * r]);
    }
    return out;
  })();
  function rugClass(sc, mode, exprs = {}) {
    const g = refs[sc]; const E = mode === 'lesson' ? EASEL : EASEL_PARK;
    if (g.easel) { g.easel.group.position.set(E.x, 0, E.z); g.easel.group.rotation.y = E.ry; }
    const spots = mode === 'lesson' ? rugOrder.map((k, i) => [k, ...lessonSpots[i]]) : meetSpots;
    for (const [k, x, z] of spots) {
      const tx = mode === 'lesson' ? EASEL.x : MEET.x, tz = mode === 'lesson' ? EASEL.z : MEET.z;
      put(k, sc, x, z, toward(x, z, tx, tz), { pose: 'sit-floor' }, 0, exprs[k]);
    }
  }
  // ---- the class at their desks (seat height 0.36 m: lower the 0.45 m sit pose)
  const deskOf = DESK_OF;
  function deskClass(sc = 'classroom', bases = {}) {
    for (const [k, i] of Object.entries(deskOf)) {
      const d = DESKS[i];
      const base = bases[k] || { pose: 'sit', clip: 'type' };
      const e = put(k, sc, d.x, d.z + 0.27, PI, base, -0.085, bases[k] && bases[k].expr);
    }
  }
  const L = {
    // ------------------------------------------------ home
    home(beat) {
      const s = H.spots;
      if (beat === 'breakfast') { put('jordan', 'home', H.T.x, H.T.z - 0.62, 0, { pose: 'sit' }); return; }
      if (beat === 'riff') { putAhead('jordan', 'home', 'living', 1.9, 0.95); return; }
      if (beat === 'morning2') { putAhead('jordan', 'home', 'kitchen', 1.7, 0.85, 'idle', 'smile'); return; }
      put('jordan', 'home', s.stove[0], s.stove[1] - 0.1, PI, 'cook-stir');
    },
    homeN(beat) {
      const s = HN.spots;
      if (beat === 'dinner') { put('jordan', 'homeN', HN.T.x, HN.T.z - 0.62, 0, { pose: 'sit' }); return; }
      if (beat === 'night' || beat === 'sleep') { put('jordan', 'homeN', s.sofa[0] - 0.55, s.sofa[1] + 0.05, 0, { pose: 'sit' }); return; }
      if (beat === 'grade') { put('jordan', 'homeN', s.counter[0] + 0.3, s.counter[1] + 0.2, PI, 'work-counter'); return; }
      putAhead('jordan', 'homeN', 'living', 1.9, 0.9, 'idle', 'smile');
    },
    // ------------------------------------------------ classroom (day)
    classroom(beat) {
      C.work.visible = false;
      if (beat === 'early') return;
      if (beat === 'setup') return;
      if (beat === 'arrive') { putAhead('haddad', 'classroom', 'door', 1.9, -0.95, 'idle', 'smile'); return; }
      if (['afterSchool', 'askFN', 'carryBins', 'headHome'].includes(beat)) { putAhead('haddad', 'classroom', 'afterschool', 2.0, -0.9, 'idle', 'smile'); return; }
      if (['youdo', 'mateoFirst', 'lilyFirst', 'pairUp'].includes(beat)) {
        C.work.visible = true;
        const b = { mateo: { pose: 'sit', clip: 'sit-idle', expr: 'concern' }, lily: { pose: 'sit', clip: 'read', expr: 'smile' } };
        if (beat === 'mateoFirst') b.mateo = { pose: 'sit', clip: 'type', expr: 'focus' };
        if (beat === 'lilyFirst') b.lily = { pose: 'sit', clip: 'type', expr: 'focus' };
        b.owen = { pose: 'sit', clip: 'raise-hand', expr: 'neutral' };                   // a question waiting its turn
        deskClass('classroom', b);
        if (beat === 'pairUp') {
          const d = DESKS[10], x = d.x + 0.5, z = d.z + 0.55;
          put('lily', 'classroom', x, z, toward(x, z, d.x, d.z), 'point', 0, 'smile');
          R.people.mateo.p.setExpression('focus');
        }
        return;
      }
      rugClass('classroom', beat === 'meeting' ? 'meet' : 'lesson', { mateo: beat === 'meeting' ? 'neutral' : 'focus', theo: ['cfuWall', 'cfuTalk'].includes(beat) ? 'smile' : beat === 'cfu' ? 'focus' : null });
    },
    // ------------------------------------------------ playground
    playground(beat) {
      const c = PG.court, q = c.s / 4;
      const [ux, uz] = userAt('playground', 'court');
      const stn = beat === 'recess' ? 'court' : 'side';
      putAhead('haddad', 'playground', stn, 3.0, 2.1, 'idle', 'smile');
      // two kids still in the court, the rest waiting in line or playing nearby
      put('owen', 'playground', c.x - q, c.z - q, toward(c.x - q, c.z - q, c.x, c.z), 'idle');
      put('zoe', 'playground', c.x - q, c.z + q, toward(c.x - q, c.z + q, ux, uz), 'idle');
      put('kai', 'playground', c.x - c.s / 2 - 0.9, c.z + 1.4, toward(c.x - c.s / 2 - 0.9, c.z + 1.4, c.x, c.z), beat === 'rsListen' || beat === 'rsRPS' ? 'cheer' : 'idle');
      put('nia', 'playground', c.x - c.s / 2 - 1.3, c.z + 0.6, toward(c.x - c.s / 2 - 1.3, c.z + 0.6, c.x, c.z), 'idle');
      put('leo', 'playground', -1.3, -5.6, 0.4, 'idle');
      put('hana', 'playground', -7.6, -3.4, 0.2, 'idle');
      // Jamal and Sofia: the disagreement comes to you
      const ex = beat === 'rsCall' ? 'concern' : beat === 'recess' ? 'focus' : 'smile';
      putAhead('jamal', 'playground', stn, 1.6, -0.9, beat === 'recess' ? 'talk' : 'idle', beat === 'rsCall' ? 'smile' : ex);
      putAhead('sofia', 'playground', stn, 1.65, 0.9, beat === 'recess' ? 'talk' : 'idle', ex);
    },
    // ------------------------------------------------ garage and gig
    garage() {
      GA.heldWrap.visible = true;
      const k = GA.kit.group.position, th = GA.kit.throne;
      put('rae', 'garage', k.x + th.x, k.z + th.z, 0, { pose: 'sit', clip: 'sit-idle' }, 0.03);
      put('marco', 'garage', 1.45, -1.05, toward(1.45, -1.05, 0, 0.6), 'idle');
    },
    gig() {
      const k = GI.kit.group, th = GI.kit.throne.clone().applyAxisAngle(V(0, 1, 0), k.rotation.y).multiplyScalar(0.95);
      put('rae', 'gig', k.position.x + th.x, k.position.z + th.z, k.rotation.y, { pose: 'sit', clip: 'sit-idle' }, 0.3 + 0.03);
      putAhead('marco', 'gig', 'stage', 0.7, 1.05, 'idle', 'smile', 0.3);
      const fans = [['fan1', 0.2, -0.2, 'cheer'], ['fan2', 1.0, 0.5, 'idle'], ['fan3', 2.0, -0.6, 'nod'], ['fan4', -0.2, 0.9, 'cheer'], ['jordan', 0.9, 1.35, 'cheer']];
      for (const [k2, x, z, a] of fans) put(k2, 'gig', x, z, toward(x, z, -2.4, 2.2), a);
    },
    // ------------------------------------------------ family night
    classroomN(beat) {
      const fam = [
        ['dana', 'zoe', -2.6, 1.0], ['grandpa', 'mateo', -0.9, 1.45], ['lilyDad', 'lily', 1.2, 1.1],
        ['theoMom', 'theo', -3.3, -0.3], ['amaraDad', 'amara', 0.6, -0.15], ['jamalMom', 'jamal', 2.5, 0.2], ['sofiaMom', 'sofia', -1.7, -0.55],
      ];
      const [ux, uz] = userAt('classroomN', 'present');
      const watch = (x, z) => toward(x, z, ux, uz - 0.3);
      if (beat === 'kidsLead') {
        const readers = ['zoe', 'theo', 'amara', 'jamal'];
        readers.forEach((k, i) => { const x = -1.9 + i * 0.6, z = -2.35; put(k, 'classroomN', x, z, toward(x, z, -1.0, 1.0), 'idle', 0, 'smile'); });
        fam.forEach(([a, k, x, z]) => { put(a, 'classroomN', x, z, toward(x, z, -1.0, -2.3), 'idle'); if (!readers.includes(k)) put(k, 'classroomN', x + 0.45, z - 0.2, toward(x + 0.45, z - 0.2, -1.0, -2.3), 'idle'); });
      } else if (beat === 'handsOn') {
        const near = [['zoe', 1.25, -0.85], ['dana', 1.8, -1.3], ['amara', 2.3, -1.05], ['amaraDad', 2.7, -1.5]];
        for (const [k, f, sd] of near) { const [x, z] = ahead('classroomN', 'easel', f, sd); put(k, 'classroomN', x, z, toward(x, z, -0.95, -3.05), 'idle', 0, 'smile'); }
        fam.forEach(([a, k, x, z]) => { if (a !== 'dana' && a !== 'amaraDad') put(a, 'classroomN', x, z, toward(x, z, -0.9, -2.6), 'idle'); if (k !== 'zoe' && k !== 'amara') put(k, 'classroomN', x + 0.45, z - 0.2, toward(x + 0.45, z - 0.2, -0.9, -2.6), 'idle'); });
      } else if (['fnTalk', 'talkShow', 'talkGame', 'talkMeet'].includes(beat)) {
        fam.forEach(([a, k, x, z]) => { if (a === 'grandpa') return; put(a, 'classroomN', x, z + 0.3, toward(x, z + 0.3, x + 0.5, z - 0.1), 'talk'); put(k, 'classroomN', x + 0.5, z - 0.1, toward(x + 0.5, z - 0.1, x, z + 0.3), 'idle'); });
        putAhead('grandpa', 'classroomN', 'present', 1.5, -0.8, 'idle', beat === 'fnTalk' || beat === 'talkMeet' ? 'concern' : 'smile');
        putAhead('mateo', 'classroomN', 'present', 1.4, -1.35, 'idle', beat === 'fnTalk' ? 'neutral' : 'smile');
      } else {
        const mingle = beat === 'fnMeet' || beat === 'ending';
        fam.forEach(([a, k, x, z]) => {
          put(a, 'classroomN', x, z, mingle ? toward(x, z, x + 0.5, z - 0.35) : watch(x, z), mingle ? 'talk' : 'idle');
          put(k, 'classroomN', x + 0.5, z - 0.35, mingle ? toward(x + 0.5, z - 0.35, x, z) : watch(x + 0.5, z - 0.35), 'idle');
        });
      }
      const near = beat === 'fnArrive' || beat === 'ending';
      const [fx, fz] = userAt('classroomN', 'front');
      if (near) putAhead('haddad', 'classroomN', 'front', 1.7, -0.9, 'idle', 'smile');
      else put('haddad', 'classroomN', 3.2, 2.4, toward(3.2, 2.4, 0, 0), 'idle');
    },
  };
  function stage(beat, sceneName) {
    staged[sceneName] = beat;
    for (const k of Object.keys(proxies)) { const p = proxies[k]; if (p.parent && p.parent === (refs[sceneName] && refs[sceneName].group)) p.parent.remove(p); }
    // people moved here this time stay; anyone else in this scene leaves
    const before = R.list.filter(e => e.scene === sceneName);
    touched.clear();
    try { if (L[sceneName]) L[sceneName](beat || ''); } catch (err) { if (ctx.app && ctx.app.reportError) ctx.app.reportError(err, 'stage ' + sceneName); else throw err; }
    for (const e of before) if (!touched.has(e.key) && e.scene === sceneName) R.hide(e.key);
  }
  /** Re-stage the current scene for a beat now (used by beat onEnter when the user did not move). */
  function restage(beat) {
    const name = Object.keys(staged).find(n => scenes[n] && ctx.app && ctx.app.activeScene === scenes[n]);
    if (name && staged[name] !== beat) stage(beat, name);
  }
  const views = {
    classroom: { top: { pos: [0, 11, 0.01], look: [0, 0, 0], fov: 50 } }, classroomN: { top: { pos: [0, 11, 0.01], look: [0, 0, 0], fov: 50 } },
    home: { top: { pos: [0, 13, 0.01], look: [0, 0, 0], fov: 55 } }, playground: { top: { pos: [-3, 14, 4.01], look: [-3, 0, 4], fov: 55 } },
    garage: { top: { pos: [0, 9, 0.01], look: [0, 0, 0], fov: 55 } }, gig: { top: { pos: [0, 10, 0.01], look: [0, 0, 0], fov: 55 } },
  };
  return { scenes, refs, R, tw, stage, restage, proxy, cast: R.cast(), rugOrder, deskOf, views };
}

// soft cymbal wobble after a hit (driven by the timing task)
function cymbals(g, dt) {
  for (const c of [g.kit.crash, g.kit.ride]) {
    const u = c.userData; if (!u.amp) continue;
    u.ph = (u.ph || 0) + dt * 14; u.amp *= Math.exp(-dt * 3.5);
    c.rotation.x = u.baseRx + Math.sin(u.ph) * u.amp;
    if (u.amp < 0.002) { u.amp = 0; c.rotation.x = u.baseRx; }
  }
}

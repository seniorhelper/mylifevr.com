// Electrician life: builds every scene, the people who appear in them, and where everyone stands for each beat
// (stage(beatId, sceneName) also sets the props to the state that beat needs, so any beat can be entered cold).
import * as THREE from '../../three.js';
import { makeRegistry, V, PI, faceTo } from './common.js';
import { buildHome } from './scene-home.js';
import { buildStreet } from './scene-street.js';
import { buildGarage, X as GX, GZ } from './scene-garage.js';
import { buildFrame } from './scene-frame.js';
import { buildCourt, buildClassroom, buildBistro } from './scene-evening.js';

export async function buildAll(ctx, { only = null } = {}) {
  const R = makeRegistry(ctx);
  const want = n => !only || !only.length || only.includes(n);
  const scenes = {}, refs = {}, views = {};
  const tick = async f => { if (ctx.progress) ctx.progress(f); if (ctx.tick) await ctx.tick(); };
  const def = (name, b, extra = {}) => {
    refs[name] = b;
    scenes[name] = {
      group: b.group, stations: b.stations, light: b.light, background: b.background, fog: b.fog, ambience: extra.ambience,
      update(dt, t) { R.update(dt, t); if (b.update) b.update(dt, t); if (extra.update) extra.update(dt, t); },
      onEnter() { stage(ctx.state && ctx.state.beat, name); },
    };
  };
  if (want('aptAM')) { def('aptAM', buildHome(ctx, { time: 'day' }), { ambience: 'house-morning' }); await tick(0.06); }
  if (want('aptPM')) { def('aptPM', buildHome(ctx, { time: 'night' }), { ambience: 'house-evening' }); await tick(0.12); }
  if (want('street')) { def('street', buildStreet(ctx), { ambience: 'street' }); await tick(0.18); }
  if (want('garage')) {
    def('garage', buildGarage(ctx), { ambience: 'workshop' });
    views.garage = { panelClose: { pos: [-0.85, 1.5, -2.6], look: [-0.85, 1.4, -3.4] }, g1: { pos: [0.55, 1.35, -2.95], look: [0.55, 1.15, -3.4], fov: 40 } };
    await tick(0.24);
  }
  if (want('frame')) {
    const b = buildFrame(ctx); def('frame', b, { ambience: 'construction' });
    views.frame = { panel: { pos: [b.PNX + 0.2, 1.5, b.ZF + 0.6], look: [b.PNX + 0.2, 1.3, b.ZF], fov: 55 }, top: { pos: [1.5, 6.5, 6], look: [1.5, 0, 0], fov: 60 } };
    await tick(0.34);
  }
  if (want('court')) { def('court', buildCourt(ctx), { ambience: 'outdoors-night' }); await tick(0.4); }
  if (want('classroom')) { def('classroom', buildClassroom(ctx), { ambience: 'classroom' }); await tick(0.45); }
  if (want('bistro')) { def('bistro', buildBistro(ctx), { ambience: 'restaurant' }); await tick(0.5); }

  // ---------------------------------------------------------------- people (all built during loading)
  const ELEC = { preset: 'electrician', colors: { top: '#4b5a6b' } };
  const P = [
    ['tasha', { seed: 3105, name: 'Tasha Green', sex: 'f', age: 27, skin: 6, eyes: 'dark-brown', hair: { style: 'long-curls', color: 'black' }, outfit: { preset: 'sweater-slacks', colors: { top: '#a8505e' } } }, 'Tasha'],
    ['tashaDate', { seed: 3105, name: 'Tasha Green', sex: 'f', age: 27, skin: 6, eyes: 'dark-brown', hair: { style: 'long-curls', color: 'black' }, outfit: { preset: 'casual-dress', colors: { top: '#2d4a6b' } }, expression: 'smile' }, 'Tasha'],
    ['jalen', { seed: 4410, name: 'Jalen Williams', sex: 'm', age: 14, skin: 7, eyes: 'dark-brown', hair: { style: 'afro-short', color: 'black' }, outfit: { preset: 'casual-hoodie', colors: { top: '#c46a2b' } } }, 'Jalen'],
    ['ray', { seed: 2211, name: 'Ray Kowalski', sex: 'm', age: 56, skin: 2, build: 'sturdy', hair: { style: 'balding', color: 'gray' }, facialHair: 'beard', outfit: ELEC }, 'Ray'],
    ['gene', { seed: 6802, name: 'Gene Porter', sex: 'm', age: 68, skin: 3, hair: { style: 'crew', color: 'white' }, glasses: true, facialHair: 'mustache', outfit: { preset: 'casual-shirt-chinos', colors: { top: '#5b6e4a' } }, expression: 'smile' }, 'Gene'],
    ['maya', { seed: 3434, name: 'Maya Torres', sex: 'f', age: 34, skin: 4, eyes: 'brown', hair: { style: 'ponytail', color: 'dark-brown' }, outfit: { preset: 'construction', colors: { top: '#3b4f6b' } } }, 'Maya'],
    ['ruth', { seed: 7777, name: 'Ruth Abernathy', sex: 'f', age: 62, build: 'slim', skin: 1, eyes: 'gray', hair: { style: 'bob', color: 'gray' }, glasses: true, outfit: 'inspector' }, 'Ruth'],
    ['dee', { seed: 5150, name: 'Dee', sex: 'f', age: 41, skin: 6, hair: { style: 'braids', color: 'black' }, outfit: { preset: 'construction', colors: { top: '#7a3f34' }, extras: ['safety-glasses'] }, detail: 'extra' }, 'Dee'],
    ['tommy', { seed: 2024, name: 'Tommy', sex: 'm', age: 20, build: 'slim', skin: 4, hair: { style: 'short', color: 'black' }, outfit: { preset: 'construction', colors: { top: '#41604a' } }, detail: 'extra' }, 'Tommy'],
    ['deeH', { seed: 5150, name: 'Dee', sex: 'f', age: 41, skin: 6, hair: { style: 'braids', color: 'black' }, outfit: { preset: 'construction', colors: { top: '#7a3f34' }, extras: ['safety-glasses', 'no-hardhat'] } }, 'Dee'],
    ['tommyH', { seed: 2024, name: 'Tommy', sex: 'm', age: 20, build: 'slim', skin: 4, hair: { style: 'short', color: 'black' }, outfit: { preset: 'construction', colors: { top: '#41604a' }, extras: ['no-hardhat'] } }, 'Tommy'],
    ['kev', { seed: 811, name: 'Kev', sex: 'm', age: 29, skin: 4, hair: { style: 'buzz', color: 'black' }, outfit: { preset: 'athletic', colors: { top: '#e8c547' } }, detail: 'extra' }, 'Kev'],
    ['omar', { seed: 812, name: 'Omar', sex: 'm', age: 30, skin: 4, hair: { style: 'short', color: 'black' }, facialHair: 'beard', outfit: { preset: 'athletic', colors: { top: '#2c6e9b' } }, detail: 'extra' }, 'Omar'],
    ['benny', { seed: 813, name: 'Benny', sex: 'm', age: 26, skin: 2, hair: { style: 'crew', color: 'light-brown' }, outfit: { preset: 'athletic', colors: { top: '#e3ded2' } }, detail: 'extra' }, 'Benny'],
    ['okafor', { seed: 920, name: 'Denise Okafor', sex: 'f', age: 52, skin: 8, hair: { style: 'short-curls', color: 'salt-pepper' }, glasses: true, outfit: { preset: 'business-casual', colors: { top: '#6a4a72' } } }, 'Ms. Okafor'],
    ['stu1', { seed: 931, name: 'Student', sex: 'm', age: 33, skin: 5, hair: { style: 'crew', color: 'brown' }, outfit: { preset: 'casual-hoodie', colors: { top: '#59606b' } }, detail: 'extra' }, 'stu1'],
    ['stu2', { seed: 932, name: 'Student', sex: 'f', age: 29, skin: 3, hair: { style: 'ponytail', color: 'auburn' }, outfit: { preset: 'casual-tee-jeans', colors: { top: '#41747a' } }, detail: 'extra' }, 'stu2'],
    ['stu3', { seed: 933, name: 'Student', sex: 'm', age: 45, skin: 7, hair: { style: 'bald', color: 'black' }, facialHair: 'goatee', outfit: ELEC, detail: 'extra' }, 'stu3'],
    ['server', { seed: 941, name: 'Server', sex: 'm', age: 24, skin: 3, hair: { style: 'side-part', color: 'brown' }, outfit: 'server-apron', detail: 'extra' }, 'Server'],
    ['din1', { seed: 951, name: 'Diner', sex: 'f', age: 60, skin: 2, hair: { style: 'bob', color: 'white' }, outfit: { preset: 'sweater-slacks', colors: { top: '#5d7a9a' } }, detail: 'extra' }, 'din1'],
    ['din2', { seed: 952, name: 'Diner', sex: 'm', age: 63, skin: 2, hair: { style: 'balding', color: 'gray' }, outfit: { preset: 'casual-shirt-chinos', colors: { top: '#7a6a52' } }, detail: 'extra' }, 'din2'],
  ];
  const needed = new Set(['tasha', 'jalen']);
  for (let i = 0; i < P.length; i++) { R.add(P[i][0], P[i][1], P[i][2]); R.castFor(P[i][2]); if (i % 3 === 2) await tick(0.55 + 0.4 * i / P.length); }
  void needed;

  // ---------------------------------------------------------------- staging
  const g = n => refs[n] && refs[n].group;
  const put = (key, scene, x, z, ry, base = 'idle', y = 0, expr = null) => { if (g(scene)) R.put(key, g(scene), x, z, ry, base, y, expr); };
  const lookP = (key, x, y, z) => { const e = R.people[key]; if (e) try { e.p.lookAt(V(x, y, z)); } catch { /* */ } };
  const lookCam = (key, sceneName, stationName) => { const b = refs[sceneName]; const s = b && b.stations[stationName]; if (s) lookP(key, s.pos[0], 1.6, s.pos[2]); };
  const L = {
    aptAM(beat) {
      const H = refs.aptAM, sp = H.spots;
      if (beat === 'breakfast') {
        put('tasha', 'aptAM', sp.kidChair[0], sp.kidChair[1], PI, { pose: 'sit' }); lookCam('tasha', 'aptAM', 'table');
        return;   // Jalen has already left for the bus
      }
      put('tasha', 'aptAM', sp.counter[0], sp.counter[1], PI, 'work-counter');
      put('jalen', 'aptAM', sp.kidChair[0], sp.kidChair[1], PI, { pose: 'sit' });
      if (beat === 'homework') { lookP('jalen', H.T.x, 0.76, H.T.z + 0.2); put('tasha', 'aptAM', H.T.x - 0.3, H.T.z - 1.1, faceTo(H.T.x - 0.3, H.T.z - 1.1, H.T.x - 1.3, H.T.z + 0.55), 'idle', 0, 'smile'); }
    },
    aptPM(beat) {
      const H = refs.aptPM, sp = H.spots, sofa = sp.sofa, [rx, rz] = sp.sofaRight;
      // seat k meters along the sofa (positive = the sofa's right, which is the viewer's left)
      const seat = (key, k, expr = null) => put(key, 'aptPM', sofa[0] + rx * k, sofa[1] + rz * k, sofa[2], { pose: 'sit' }, 0, expr);
      if (beat === 'codeBook') { seat('tasha', 0.72); return; }
      const smile = beat === 'home2' ? 'smile' : null;
      seat('tasha', 0.72, smile);
      seat('jalen', -0.72, smile);
      if (beat === 'gameNight') lookP('jalen', 0, 1.0, 1.95);
    },
    street(beat) {
      const S = refs.street;
      if (beat === 'earlyVan') return;
      const tg = beat === 'van' ? S.stations.drive.pos : S.stations.van.pos;
      put('ray', 'street', S.spots.ray[0], S.spots.ray[1], faceTo(S.spots.ray[0], S.spots.ray[1], tg[0], tg[2]));
    },
    garage(beat) {
      const G = refs.garage, t = G.tasks;
      const order = ['gene', 'loto', 'trouble', 'wire', 'powerup'];
      const k = Math.max(0, order.indexOf(beat));
      t.setBreaker(k <= 1 || k >= 4); t.setLock(k >= 2 && k <= 3); t.resetTester();
      t.setState(k <= 1 ? 'closed' : k === 2 ? 'open' : k === 3 ? 'wire' : 'done');
      if (beat === 'gene') { put('gene', 'garage', 1.95, -2.75, faceTo(1.95, -2.75, 1.9, -1.6), 'idle', 0, 'smile'); put('ray', 'garage', 0.55, -2.1, faceTo(0.55, -2.1, 1.9, -1.6)); return; }
      if (beat === 'powerup') put('gene', 'garage', 1.25, -2.25, faceTo(1.25, -2.25, 0.6, -0.9), 'idle', 0, 'smile');
      else put('gene', 'garage', 2.45, -2.6, faceTo(2.45, -2.6, 1.6, -1.4), 'idle', 0, 'smile');
      put('ray', 'garage', -0.95, -2.1, faceTo(-0.95, -2.1, 0.4, -3.0));
    },
    frame(beat) {
      const Fr = refs.frame, LB = Fr.lunchBench;
      const day2 = ['d2site', 'd2coffee', 'd2ready', 'prewalk', 'fixbox', 'ruthArrive', 'ruthQ', 'ruthRight', 'ruthWrong1', 'ruthWrong2', 'ruthDone'].includes(beat);
      if (day2) Fr.state.day2(['ruthArrive', 'ruthQ', 'ruthRight', 'ruthWrong1', 'ruthWrong2', 'ruthDone'].includes(beat), beat === 'ruthDone');
      else { Fr.state.day1Before(); if (['panelTask', 'wrap'].includes(beat)) Fr.state.day1AfterPull(); if (beat === 'wrap') Fr.state.day1AfterPanel(); }
      if (['lunch', 'lunchRay', 'lunchCrew'].includes(beat)) {
        put('maya', 'frame', LB.x - 0.75, LB.z, PI, { pose: 'sit' });
        put('tommyH', 'frame', LB.x + 1.15, LB.z, PI + 0.15, { pose: 'sit' });
        put('deeH', 'frame', LB.x + 1.45, LB.z - 0.8, faceTo(LB.x + 1.45, LB.z - 0.8, LB.x + 0.2, LB.z - 2.1));
        if (beat !== 'lunchCrew') put('ray', 'frame', LB.x - 1.75, LB.z - 0.05, PI + 0.4, { pose: 'sit' });
        return;
      }
      if (beat === 'lunchRest') return;
      const st = Fr.stations;
      const e = st.entry.pos, A = ahead(st.entry);
      const atE = (key, f, r, clip = 'idle') => { const [x, z] = A(f, r); put(key, 'frame', x, z, faceTo(x, z, e[0], e[2]), clip); };
      if (['ruthArrive', 'ruthQ', 'ruthRight', 'ruthWrong1', 'ruthWrong2', 'ruthDone'].includes(beat)) {
        atE('ruth', 2.2, -1.15); atE('ray', 2.0, 1.05); atE('maya', 2.7, -2.3);
        return;
      }
      if (beat === 'site' || beat === 'wrap' || beat === 'd2site' || beat === 'd2coffee' || beat === 'd2ready') {
        atE('maya', 2.1, -1.0); atE('ray', 1.9, 1.0);
        if (beat === 'site') { put('tommy', 'frame', 4.9, 1.0, -PI / 2, 'hammer'); put('dee', 'frame', 5.3, -1.7, PI * 0.8, 'carry'); }
        return;
      }
      if (beat === 'pull' || beat === 'panelTask') {
        const k = st.kitchen.pos;
        put('ray', 'frame', k[0] + 1.35, k[2] - 0.2, faceTo(k[0] + 1.35, k[2] - 0.2, k[0], k[2] - 0.8));
        put('tommy', 'frame', 4.9, 1.0, -PI / 2, 'hammer');
        return;
      }
      if (beat === 'prewalk' || beat === 'fixbox') {
        const d = st.dining.pos;
        put('ray', 'frame', d[0] - 0.25, d[2] - 1.05, faceTo(d[0] - 0.25, d[2] - 1.05, Fr.PF, d[2]));
      }
    },
    court(beat) {
      const C = refs.court;
      if (beat !== 'hoopsDone') { C.ball.position.copy(C.hand); C.ball.rotation.set(0, 0, 0); }
      put('kev', 'court', -2.2, -4.6, faceTo(-2.2, -4.6, 0, C.ftZ + 0.5));
      put('omar', 'court', 2.4, -4.2, faceTo(2.4, -4.2, 0, C.ftZ + 0.5));
      put('benny', 'court', 3.0, C.ftZ + 1.9, faceTo(3.0, C.ftZ + 1.9, 0, C.ftZ));
    },
    classroom(beat) {
      const Cl = refs.classroom, d = Cl.desks;
      if (beat !== 'classDone') Cl.cards.forEach((c, i) => { c.position.copy(Cl.slots[i]); if (c.userData.badge) c.userData.badge.visible = false; });
      if (beat === 'classDone') put('okafor', 'classroom', -2.0, -2.2, faceTo(-2.0, -2.2, 2.4, 1.9));
      else put('okafor', 'classroom', -1.95, -3.0, faceTo(-1.95, -3.0, 0.3, -2.05));
      // students in their seats (chair seat sits behind each desk, facing the board)
      for (const [k, i] of [['stu1', 1], ['stu2', 6], ['stu3', 8]]) put(k, 'classroom', d[i][0], d[i][1] + 0.38, PI, { pose: 'sit' });
    },
    bistro() {
      const Bi = refs.bistro, T = Bi.T, t2 = Bi.tables[1];
      put('tashaDate', 'bistro', T[0], T[1] - 0.58, 0, { pose: 'sit' }, 0, 'smile');
      put('server', 'bistro', T[0] + 1.6, T[1] - 0.6, faceTo(T[0] + 1.6, T[1] - 0.6, T[0] + 0.4, T[1]));
      put('din1', 'bistro', t2[0], t2[1] - 0.58, 0, { pose: 'sit' });
      put('din2', 'bistro', t2[0], t2[1] + 0.58, PI, { pose: 'sit' });
    },
  };
  // a point f meters ahead of a station and r meters to its right (scene space)
  function ahead(stn) { const y = stn.yaw, fx = -Math.sin(y), fz = -Math.cos(y), rx = Math.cos(y), rz = -Math.sin(y); return (f, r) => [stn.pos[0] + fx * f + rx * r, stn.pos[2] + fz * f + rz * r]; }
  function stage(beat, sceneName) {
    const sg = g(sceneName); if (!sg) return;
    R.clear(sg);
    if (L[sceneName]) L[sceneName](beat || '');
  }
  const stageBeat = (beat, sceneName) => stage(beat, sceneName);
  return { scenes, refs, views, R, cast: R.cast, stage, stageBeat };
}

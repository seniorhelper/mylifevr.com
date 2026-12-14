// Builds every scene of the vet life, the people and animals in it, and where everyone is for each beat.
import * as THREE from '../../three.js';
import { dog as makeDog, cat as makeCat } from '../../kit/animals.js';
import { makeRegistry, V, PI } from './common.js';
import { buildHome } from './scene-home.js';
import { buildLobby, buildExam, buildTreat } from './scene-clinic.js';
import { buildTrail, buildShelter } from './scene-out.js';

const SCRUBS = top => ({ preset: 'vet-scrubs', colors: { top } });

export async function buildAll(ctx, { only = null } = {}) {
  const R = makeRegistry(ctx);
  const want = n => !only || only.includes(n);
  const scenes = {}, refs = {};
  const tick = async f => { if (ctx.progress) ctx.progress(f); if (ctx.tick) await ctx.tick(); };
  const def = (name, b, extra = {}) => {
    scenes[name] = { group: b.group, stations: b.stations, light: b.light, background: b.background, fog: b.fog, ambience: extra.ambience,
      update(dt, t) { R.tick(name, dt, t); if (extra.update) extra.update(dt, t); },
      onEnter() { stage(ctx.state && ctx.state.beat, name); if (extra.onEnter) extra.onEnter(); } };
    refs[name] = b;
  };

  // ------------------------------------------------------------ places
  if (want('home')) { def('home', buildHome({ time: 'day' }), { ambience: 'house-morning' }); await tick(0.05); }
  if (want('homeN')) { def('homeN', buildHome({ time: 'night' }), { ambience: 'house-evening' }); await tick(0.1); }
  if (want('lobby')) { def('lobby', buildLobby({ time: 'day' }), { ambience: 'clinic' }); await tick(0.16); }
  if (want('lobbyN')) { def('lobbyN', buildLobby({ time: 'dusk' }), { ambience: 'clinic' }); await tick(0.22); }
  if (want('exam')) { def('exam', buildExam(), { ambience: 'clinic' }); await tick(0.27); }
  if (want('treat')) { const b = buildTreat(); def('treat', b, { ambience: 'hospital', update: (dt, t) => { if (b.mon.userData.update) b.mon.userData.update(t); } }); await tick(0.33); }
  if (want('trail')) { const b = buildTrail(); def('trail', b, { ambience: 'outdoors-day', update: b.update }); await tick(0.4); }
  if (want('shelter')) { def('shelter', buildShelter(), { ambience: 'barn' }); await tick(0.45); }
  if (scenes.shelter) scenes.shelter.ambience = 'clinic';

  // ------------------------------------------------------------ people (all fictional; built now, never during play)
  const PEOPLE = [
    ['theo', { seed: 301, name: 'Theo Park', sex: 'm', age: 29, skin: 4, eyes: 'dark-brown', hair: { style: 'short', color: 'black' }, outfit: SCRUBS('#3f6f7a'), expression: 'smile' }],
    ['rosa', { seed: 302, name: 'Rosa Medina', sex: 'f', age: 54, skin: 5, eyes: 'brown', hair: { style: 'bob', color: 'salt-pepper' }, glasses: true, outfit: { preset: 'sweater-slacks', colors: { top: '#8a5a6a' } }, expression: 'smile' }],
    ['jamie', { seed: 303, name: 'Jamie Cole', sex: 'f', age: 26, skin: 2, hair: { style: 'ponytail', color: 'light-brown' }, outfit: { preset: 'casual-hoodie', colors: { top: '#c48a4a' } } }],
    ['frank', { seed: 304, name: 'Frank Ellis', sex: 'm', age: 67, skin: 2, hair: { style: 'balding', color: 'gray' }, facialHair: 'mustache', glasses: true, outfit: { preset: 'casual-shirt-chinos', colors: { top: '#6f7f5a' } } }],
    ['grace', { seed: 305, name: 'Grace Okafor', sex: 'f', age: 71, skin: 7, hair: { style: 'short-curls', color: 'gray' }, outfit: { preset: 'sweater-slacks', colors: { top: '#5a6f8f' }, extras: ['cardigan'] }, expression: 'concern' }],
    ['sam', { seed: 306, name: 'Sam Rivera', sex: 'm', age: 36, skin: 4, hair: { style: 'short-curls', color: 'dark-brown' }, facialHair: 'beard', outfit: { preset: 'casual-tee-jeans', colors: { top: '#4f6a8a' } }, expression: 'concern' }],
    ['dee', { seed: 307, name: 'Dee Harlan', sex: 'f', age: 44, skin: 6, hair: { style: 'braids', color: 'black' }, outfit: { preset: 'casual-tee-jeans', colors: { top: '#3e6b4a' } } }],
    ['lobbyMan', { seed: 308, name: 'Ray', sex: 'm', age: 47, skin: 3, hair: { style: 'crew', color: 'brown' }, outfit: { preset: 'casual-shirt-chinos', colors: { top: '#7a4f3a' } }, detail: 'extra' }],
    ['lobbyWoman', { seed: 309, name: 'Lena', sex: 'f', age: 33, skin: 1, hair: { style: 'long-wavy', color: 'auburn' }, outfit: { preset: 'casual-dress', colors: { top: '#4a6a5a' } }, detail: 'extra' }],
  ];
  for (let i = 0; i < PEOPLE.length; i++) { R.add(PEOPLE[i][0], PEOPLE[i][1]); if (i % 2) await tick(0.5 + 0.3 * i / PEOPLE.length); }
  // ------------------------------------------------------------ animals (calm, friendly, every one of them)
  const ANIMALS = [
    ['juniper', () => makeDog({ breed: 'collie', coat: 'tricolor', seed: 21, collarColor: 'blue' })],
    ['pepper', () => makeDog({ breed: 'puppy', coat: 'black', seed: 22, collarColor: 'red' })],
    ['rocket', () => makeDog({ breed: 'beagle', seed: 23, collarColor: 'green' })],
    ['maple', () => makeDog({ breed: 'lab', coat: 'chocolate', seed: 24, collarColor: 'red' })],
    ['bandit', () => makeDog({ breed: 'lab', coat: 'yellow', seed: 25, collarColor: 'blue' })],
    ['clover', () => makeDog({ breed: 'terrier', seed: 26, collarColor: 'red' })],
    ['duke', () => makeDog({ breed: 'shepherd', seed: 27, collar: true, collarColor: 'green' })],
    ['miso', () => makeCat({ coat: 'orange', seed: 28 })],
  ];
  for (let i = 0; i < ANIMALS.length; i++) { R.addAnimal(ANIMALS[i][0], ANIMALS[i][1]()); if (i % 2) await tick(0.8 + 0.15 * i / ANIMALS.length); }
  const cast = R.cast();

  // ------------------------------------------------------------ staging: who is where, per beat
  const g = n => refs[n] && refs[n].group;
  const put = (key, scene, x, z, yaw, base = 'idle', y = 0) => (g(scene) ? R.put(key, scene, g(scene), x, z, yaw, base, y) : null);
  const look = (key, x, y, z) => { const e = R.people[key] || R.animals[key]; if (!e) return; if (e.p) e.p.lookAt(V(x, y, z)); else try { e.a.lookAt(V(x, y, z)); } catch (err) { /* optional */ } };
  const eyeOf = (scene, station) => { const s = refs[scene] && refs[scene].stations[station]; return s ? V(s.pos[0], (s.pos[1] || 0) + 1.6, s.pos[2]) : V(0, 1.6, 0); };
  const ANIM = { sit: { pose: 'sit' }, lie: { pose: 'lie' }, sphinx: { pose: 'sphinx' }, table: { pose: 'on-table' } };
  const L = {
    home(beat) {
      const H = refs.home, k = H.spots;
      if (beat === 'walkMorning') { put('juniper', 'home', H.spots.door[0] - 0.3, H.spots.door[1] - 0.35, PI * 0.85, { pose: 'stand', clip: 'wag' }); return; }
      put('juniper', 'home', k.bowls[0] + 0.1, k.bowls[1] + 0.15, PI * 0.8, { pose: 'sit', clip: 'pant' });
      look('juniper', ...eyeOf('home', 'kitchen').toArray());
    },
    homeN(beat) {
      const H = refs.homeN, k = H.spots;
      if (beat === 'movie' || beat === 'stayUp') { put('juniper', 'homeN', 1.1, 0.35, -0.3, { pose: 'sphinx', clip: 'lie-idle' }); return; }
      if (['night', 'sleepEarly'].includes(beat)) { put('juniper', 'homeN', k.dogBed[0], k.dogBed[1], 0.6, { pose: 'lie', clip: 'sleep' }); return; }
      put('juniper', 'homeN', -0.75, 0.5, 1.08, { pose: 'stand', clip: 'wag' });
    },
    lobby(beat) {
      const B = refs.lobby;
      const talky = ['arrive', 'lunch', 'lunchTeam', 'lunchCall', 'lunchRecords', 'day2'].includes(beat);
      if (talky) put('rosa', 'lobby', B.recvStand[0], B.recvStand[1], 0.35, 'idle');
      else put('rosa', 'lobby', B.recv[0], B.recv[1], B.recv[2] + PI, { pose: 'sit' });
      const s1 = B.seat(0), s2 = B.seat(2);
      put('lobbyMan', 'lobby', s1[0], s1[1] + 0.02, 0, { pose: 'sit' });
      put('bandit', 'lobby', s1[0] + 0.3, s1[1] + 0.55, -0.5, { pose: 'sit', clip: 'pant' });
      put('lobbyWoman', 'lobby', s2[0], s2[1] + 0.02, 0, { pose: 'sit' });
      if (talky && beat !== 'day2') put('theo', 'lobby', B.techStand[0], B.techStand[1], 0.75);
      if (beat === 'day2') {
        put('frank', 'lobby', -1.86, -0.04, 0.67); put('rocket', 'lobby', -2.4, -0.3, 0.9, { pose: 'stand', clip: 'wag' });
      }
    },
    lobbyN(beat) {
      const B = refs.lobbyN;
      put('rosa', 'lobbyN', B.recvStand[0], B.recvStand[1], 0.35, 'idle');
      if (beat === 'evening') { put('theo', 'lobbyN', B.techStand[0], B.techStand[1], 0.75); return; }
      if (['closing', 'askWhat', 'askWhen', 'askCalm'].includes(beat)) {
        put('sam', 'lobbyN', -0.7, 0.55, 1.0); put('maple', 'lobbyN', -0.55, 1.05, 1.1, { pose: 'stand', clip: 'wag' });
        put('theo', 'lobbyN', 1.8, -1.6, -PI * 0.75);
      }
    },
    exam(beat) {
      const E = refs.exam, tp = E.tablePos;
      const worried = ['worried', 'explain', 'promisePhoto', 'reassure'].includes(beat);
      if (worried) {
        put('miso', 'exam', tp.x, tp.z, PI / 2, { pose: 'on-table', clip: 'idle' }, E.TOP);
        put('grace', 'exam', tp.x + 0.95, tp.z - 0.82, -0.6, 'idle');
        put('theo', 'exam', tp.x - 0.62, tp.z - 0.78, 0.45);
        look('miso', ...eyeOf('exam', 'table').toArray());
        return;
      }
      if (beat === 'puppyIntro') {
        put('pepper', 'exam', -0.75, 0.15, PI * 0.6, { pose: 'stand', clip: 'sniff' });
        put('jamie', 'exam', -1.1, -0.05, 1.2, 'idle');
        put('theo', 'exam', 0.3, -1.15, 0.35);
        return;
      }
      put('pepper', 'exam', tp.x + 0.05, tp.z, PI / 2, { pose: 'on-table', clip: 'idle' }, E.TOP);
      put('jamie', 'exam', tp.x + 0.95, tp.z - 0.82, -0.6, 'idle');
      put('theo', 'exam', tp.x - 0.62, tp.z - 0.78, 0.45);
      look('pepper', ...eyeOf('exam', 'table').toArray());
    },
    treat(beat) {
      const T = refs.treat;
      T.dental.visible = beat === 'dental';
      T.blanket.visible = ['dentalIntro', 'dental', 'dentalDone'].includes(beat);
      if (beat === 'xray' || beat === 'xrayDone') {
        put('rocket', 'treat', T.mat[0], T.mat[1] - 0.1, PI, { pose: 'sphinx', clip: 'lie-idle' }, 0.07);
        if (beat === 'xrayDone') put('theo', 'treat', -1.31, 0.11, 0.61);
        else put('theo', 'treat', T.W / 2 - 1.1, -0.75, 0.9);
        return;
      }
      if (beat === 'dental' || beat === 'dentalDone' || beat === 'dentalIntro') {
        // asleep on her side: the 'lie' pose rolled onto its flank (the kit has no side-lying pose)
        const m = put('miso', 'treat', T.TX + 0.15, T.TZ - 0.02, PI / 2, { pose: 'lie', clip: 'sleep' }, T.TOP + 0.05);
        if (m) { m.a.group.rotation.set(0, PI / 2, 1.4); if (m.a.shadowMesh) m.a.shadowMesh.visible = false; }
        put('theo', 'treat', T.TX - 0.55, T.TZ - 0.6, 0.5);
        return;
      }
      if (beat === 'recovery') {
        put('maple', 'treat', T.mat[0], T.mat[1] + 0.05, PI, { pose: 'sphinx', clip: 'lie-idle' }, 0.07);
        put('theo', 'treat', -1.31, 0.11, 0.61);
        put('sam', 'treat', -1.5, 2.05, 1.67, 'idle');
        return;
      }
      if (beat === 'triage') {
        // big dogs are easier to examine on the floor: Maple stands on the padded mat
        put('maple', 'treat', T.mat[0], T.mat[1] + 0.05, PI, { pose: 'stand', clip: 'idle' }, 0.07);
        put('theo', 'treat', -1.31, 0.11, 0.61);
      }
    },
    trail(beat) {
      const T = refs.trail; const s0 = T.stones[0];
      const ju = R.animals.juniper; if (ju) ju.a.group.scale.set(1, 1, 1);
      if (beat === 'trailDone') {
        const s4 = T.stones[T.stones.length - 1], fx = s4.x + 0.1, fz = s4.z - 0.85;
        put('juniper', 'trail', fx, fz, 0.1, { pose: 'sit', clip: 'pant' }, T.env.heightAt(fx, fz));
        return;
      }
      const jx = s0.x - 0.45, jz = s0.z + 0.8;
      put('juniper', 'trail', jx, jz, PI * 0.95, { pose: 'stand', clip: 'idle' }, T.env.heightAt(jx, jz));
    },
    shelter(beat) {
      const S = refs.shelter;
      if (beat === 'shelterDone') put('clover', 'shelter', S.shy.x - 0.1, S.shy.gateZ, 0.15, { pose: 'sit', clip: 'wag' });
      else put('clover', 'shelter', S.shy.x - 0.3, S.shy.bedZ, 0.4, { pose: 'sphinx', clip: 'lie-idle' });
      put('duke', 'shelter', S.runs[1].x + 0.2, S.runs[1].z - 0.6, 0.3, { pose: 'sit', clip: 'pant' });
      put('dee', 'shelter', 1.25, -0.7, -0.05);
    },
  };
  function stage(beat, sceneName) {
    for (const e of R.list) if (e.scene === sceneName) R.hide(e.key);
    if (L[sceneName]) L[sceneName](beat || '');
    // snap animals so they never pop on arrival
    for (const e of R.list) if (e.scene === sceneName && e.kind === 'animal') { try { e.a.update(0.05, 0); e.a.refresh(); } catch (err) { /* optional */ } }
  }
  return { scenes, refs, R, cast, stage, look, put };
}
void THREE;

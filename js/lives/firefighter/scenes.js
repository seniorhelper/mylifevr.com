// Builds every scene of the firefighter life, the people who appear in them, and where they stand for each beat.
import * as THREE from '../../three.js';
import { dog as makeDog } from '../../kit/animals.js';
import { makeRegistry, V } from './common.js';
import { buildBay, buildDayroom, buildBunks } from './scene-station.js';
import { buildHome, buildInside } from './scene-home.js';
import { buildStreet, buildCarfire, buildGolf, buildBackyard } from './scene-out.js';

const PI = Math.PI;
const TURN = { preset: 'firefighter-turnout' };

export async function buildAll(ctx, { only = null } = {}) {
  const R = makeRegistry(ctx);
  const want = n => !only || only.includes(n);
  const scenes = {}, refs = {}, layout = {};
  const tick = async f => { if (ctx.progress) ctx.progress(f); if (ctx.tick) await ctx.tick(); };
  const extras = {};   // per-scene extra updaters (dog, fx)
  const def = (name, b, extra = {}) => {
    extras[name] = extra;
    scenes[name] = { group: b.group, stations: b.stations, light: b.light, background: b.background, fog: b.fog, ambience: extra.ambience,
      update(dt, t) { R.tick(name, dt, t); if (extra.update) extra.update(dt, t); },
      onEnter() { stage(ctx.state && ctx.state.beat, name); if (extra.onEnter) extra.onEnter(); } };
    refs[name] = b;
  };

  // ---------------------------------------------------------------- scenes
  if (want('homeN')) { const b = buildHome({ time: 'night' }); def('homeN', b, { ambience: 'house-morning' }); await tick(0.05); }
  if (want('home')) { const b = buildHome({ time: 'day' }); def('home', b, { ambience: 'house-evening' }); await tick(0.08); }
  for (const [name, time] of [['bay', 'day'], ['bayN', 'night']]) {
    if (!want(name)) continue;
    const b = buildBay({ time });
    def(name, b, { ambience: 'firehouse', update: dt => { if (b.engine.userData.update) b.engine.userData.update(dt); } });
    await tick(name === 'bay' ? 0.13 : 0.18);
  }
  if (want('dayroom')) { def('dayroom', buildDayroom({ time: 'day' }), { ambience: 'firehouse' }); await tick(0.22); }
  if (want('dayroomN')) { def('dayroomN', buildDayroom({ time: 'night' }), { ambience: 'house-evening' }); await tick(0.25); }
  if (want('bunks')) { def('bunks', buildBunks(), { ambience: 'outdoors-night' }); await tick(0.26); }
  let dog = null;
  if (want('street')) {
    const b = buildStreet();
    dog = makeDog({ breed: 'lab', coat: 'yellow', seed: 5, collarColor: 'blue' });
    dog.group.position.set(...b.dog.pos); dog.group.rotation.y = -PI / 2; dog.pose('sit', { snap: true }); b.group.add(dog.group);
    def('street', b, { ambience: 'street', update: (dt, t) => { b.env.update(dt, t); b.fire.update(dt, t); b.smoke.update(dt, t); if (b.engine.userData.update) b.engine.userData.update(dt); dog.update(dt, t); },
      onEnter: () => { b.engine.userData.setLights(true); } });
    await tick(0.34);
  }
  if (want('inside')) {
    const b = buildInside();
    def('inside', b, { ambience: 'fire', update: (dt, t) => { b.fire.update(dt, t); b.smoke.update(dt, t); b.steam.update(dt, t); b.spray.update(dt, t); } });
    await tick(0.42);
  }
  if (want('carfire')) {
    const b = buildCarfire();
    def('carfire', b, { ambience: 'outdoors-night', update: (dt, t) => { b.env.update(dt, t); b.fire.update(dt, t); b.steam.update(dt, t); b.spray.update(dt, t); if (b.engine.userData.update) b.engine.userData.update(dt); },
      onEnter: () => { b.engine.userData.setLights(true); } });
    await tick(0.5);
  }
  if (want('golf')) { const b = buildGolf(); def('golf', b, { ambience: 'golf', update: (dt, t) => b.env.update(dt, t) }); await tick(0.56); }
  if (want('backyard')) { const b = buildBackyard(); def('backyard', b, { ambience: 'outdoors-day', update: (dt, t) => b.env.update(dt, t) }); await tick(0.6); }

  // ---------------------------------------------------------------- people (all built now, never during play)
  const P = [
    ['dana', { seed: 11, name: 'Dana Reed', sex: 'f', age: 37, skin: 3, hair: { style: 'ponytail', color: 'auburn' }, outfit: { preset: 'casual-shirt-chinos', colors: { top: '#5f7f9c' } } }],
    ['zoeP', { seed: 12, name: 'Zoe Reed', sex: 'f', age: 9, skin: 3, hair: { style: 'pigtails', color: 'auburn' }, outfit: 'pajamas', expression: 'smile' }],
    ['zoe', { seed: 12, name: 'Zoe Reed', sex: 'f', age: 9, skin: 3, hair: { style: 'pigtails', color: 'auburn' }, outfit: { preset: 'casual-tee-jeans', colors: { top: '#d9667a' } }, expression: 'smile' }],
    ['ruiz', { seed: 21, name: 'Ana Ruiz', sex: 'f', age: 47, skin: 5, hair: { style: 'bun', color: 'dark-brown' }, outfit: 'fire-station-uniform' }],
    ['walt', { seed: 31, name: 'Walt Becker', sex: 'm', age: 56, skin: 2, hair: { style: 'balding', color: 'salt-pepper' }, facialHair: 'mustache', build: 'sturdy', outfit: 'fire-station-uniform' }],
    ['tess', { seed: 41, name: 'Tess Morgan', sex: 'f', age: 29, skin: 7, hair: { style: 'braids', color: 'black' }, outfit: 'fire-station-uniform' }],
    ['ruizT', { seed: 21, name: 'Ana Ruiz', sex: 'f', age: 47, skin: 5, hair: { style: 'bun', color: 'dark-brown' }, outfit: TURN }],
    ['waltT', { seed: 31, name: 'Walt Becker', sex: 'm', age: 56, skin: 2, hair: { style: 'balding', color: 'salt-pepper' }, facialHair: 'mustache', build: 'sturdy', outfit: TURN }],
    ['tessT', { seed: 41, name: 'Tess Morgan', sex: 'f', age: 29, skin: 7, hair: { style: 'braids', color: 'black' }, outfit: { preset: 'firefighter-turnout', extras: ['air-pack'] } }],
    ['luis', { seed: 51, name: 'Luis Ortega', sex: 'm', age: 34, skin: 4, hair: { style: 'short', color: 'black' }, outfit: 'fire-station-uniform', detail: 'extra' }],
    ['joan', { seed: 61, name: 'Joan Larson', sex: 'f', age: 44, skin: 1, hair: { style: 'bob', color: 'blonde' }, outfit: { preset: 'casual-hoodie', colors: { top: '#6c7a5a' } }, expression: 'concern' }],
    ['eli', { seed: 62, name: 'Eli Larson', sex: 'm', age: 12, skin: 1, hair: { style: 'child-mop', color: 'light-brown' }, outfit: { preset: 'casual-tee-jeans', colors: { top: '#3d5f8a' } } }],
    ['owner', { seed: 71, name: 'Dale Pruitt', sex: 'm', age: 61, skin: 6, hair: { style: 'crew', color: 'gray' }, outfit: { preset: 'casual-hoodie', colors: { top: '#7a2f2a' } }, detail: 'extra' }],
    ['derek', { seed: 81, name: 'Derek Shaw', sex: 'm', age: 40, skin: 6, hair: { style: 'buzz', color: 'black' }, facialHair: 'goatee', outfit: 'golf-polo', expression: 'smile' }],
  ];
  for (let i = 0; i < P.length; i++) { R.add(P[i][0], P[i][1]); if (i % 3 === 2) await tick(0.6 + 0.35 * i / P.length); }
  const cast = R.cast();
  cast.biscuit = { lookAt() {}, talk() {}, play(n) { if (dog && n === 'talk') dog.play('wag'); } };

  // ---------------------------------------------------------------- staging: who stands where, per beat
  const g = n => refs[n] && refs[n].group;
  const put = (key, scene, x, z, yaw, base = 'idle', y = 0) => { if (g(scene)) R.put(key, scene, g(scene), x, z, yaw, base, y); };
  const face = (key, x, y, z) => { const e = R.people[key]; if (e) e.p.lookAt(V(x, y, z)); };
  const hideAll = keep => { for (const e of R.list) if (!keep.includes(e.key)) R.hide(e.key); };
  const D = refs.dayroom, DN = refs.dayroomN, H = refs.home, HN = refs.homeN, S = refs.street, C = refs.carfire, G = refs.golf, B = refs.backyard;
  const sitChair = (key, chair, yawOff = 0) => { const c = chair.position; put(key, 'dayroomN', c.x, c.z, chair.rotation.y + yawOff, { pose: 'sit' }); };
  const L = {
    homeN() {
      const sp = HN.spots;
      put('dana', 'homeN', sp.momCounter[0], sp.momCounter[1], PI, 'work-counter');
      put('zoeP', 'homeN', sp.kidChair[0], sp.kidChair[1], PI, { pose: 'sit' });
    },
    home(beat) {
      {
        put('dana', 'home', -1.3, -0.6, 0.5, { pose: 'sit' }, 0); put('zoe', 'home', 0.75, -0.6, -0.86);
        const e = R.people.dana; if (e && H) { const s = H.liv.group.userData.stations && H.liv.group.userData.stations.sofa; if (s) { e.p.group.position.set(s.pos[0] + H.liv.group.position.x + 0.4, 0, s.pos[2] + H.liv.group.position.z); e.p.group.rotation.y = s.yaw + PI; } }
      }
      void beat;
    },
    bay(beat) {
      if (beat === 'gearup') {
        put('waltT', 'bay', -0.75, 3.7, -PI / 2); put('tessT', 'bay', 2.9, 2.4, -PI / 2 - 0.4); put('ruizT', 'bay', -0.6, 5.9, PI * 0.75, 'phone-call');
        return;
      }
      // arrive / shiftchange: crew in front of the engine, B-shift heading home
      put('ruiz', 'bay', 0.15, 4.55, PI * 0.35); put('walt', 'bay', -0.95, 4.05, PI * 0.45); put('tess', 'bay', 0.95, 4.0, PI * 0.15);
      put('luis', 'bay', -1.8, 6.1, PI * 0.6, beat === 'shiftchange' ? 'nod' : 'idle');
    },
    bayN() { put('walt', 'bayN', -1.25, -4.4, PI * 0.5); put('tess', 'bayN', 4.7, -5.6, PI, 'work-counter'); put('ruiz', 'bayN', 2.6, -2.2, -PI * 0.75); },
    dayroomN(beat) {
      const it = DN.items, atTable = ['dinner', 'dishes', 'callHome', 'mentor'].includes(beat) || !beat;
      DN.dinner.visible = atTable;
      if (atTable) { sitChair('walt', it.chair0); sitChair('ruiz', it.chair2); sitChair('tess', it.chair4); return; }
      // late evening: Tess on the couch with the game on, Walt reading, the captain at the table with paperwork
      const ca = it.couchA; put('tess', 'dayroomN', ca.position.x - 0.6, ca.position.z + 0.1, ca.rotation.y, { pose: 'sit' });
      const cb = it.couchB; put('walt', 'dayroomN', cb.position.x + 0.1, cb.position.z + 0.5, cb.rotation.y, 'read');
      sitChair('ruiz', it.chair2);
    },
    dayroom(beat) {
      const it = D.items;
      // late morning: Tess at the pool table, Walt in the kitchen, the captain reading on the couch
      put('tess', 'dayroom', D.poolPos.x + D.T.halfL + 0.55, D.poolPos.z - 0.35, -PI / 2 - 0.35);
      put('walt', 'dayroom', D.cook.stove.x - 0.75, D.cook.stove.z + 1.0, PI / 2 + 0.4, 'work-counter');
      const cs = D.set.stations.couch, ca = it.couchA;
      if (beat === 'captain' && it.couchB) { const cb = it.couchB; put('ruiz', 'dayroom', cb.position.x + 0.1, cb.position.z + 0.6, cb.rotation.y, { pose: 'sit' }); }
      else if (ca) put('ruiz', 'dayroom', ca.position.x + 0.55, ca.position.z + 0.1, ca.rotation.y, 'read');
      else put('ruiz', 'dayroom', cs.pos[0], cs.pos[2], cs.yaw + PI, 'read');
    },
    bunks() { put('walt', 'bunks', -2.0, -1.15, 0, 'sleep', 0.42); put('tess', 'bunks', 2.0, -1.15, 0, 'sleep', 0.42); },
    street(beat) {
      put('waltT', 'street', S.pp.x + 0.2, S.pp.z - 0.75, PI, 'work-counter');
      put('ruizT', 'street', 0.6, -5.8, PI * 0.85, 'phone-call');
      put('joan', 'street', 4.6, -6.0, -0.75); put('eli', 'street', 5.3, -6.35, -0.75);
      const out = beat === 'allclear';
      S.fire.setIntensity(out ? 0 : 1); S.smoke.setIntensity(out ? 0.3 : 1); S.hose.userData.reveal(out ? 1 : 0);
      if (out) put('tessT', 'street', 1.6, -5.6, 1.7);
      else put('tessT', 'street', -3.0, -4.3, PI * 0.9);
    },
    inside() { const n = refs.inside.stations.nozzle.pos; put('tessT', 'inside', n[0] - 1.0, n[2] - 0.35, PI * 0.82); },
    carfire() {
      const sp = C.stations.car.pos;
      put('tessT', 'carfire', sp[0] - 1.0, sp[2] - 0.6, PI / 2 + 0.3); put('ruizT', 'carfire', C.CX - 3.3, -0.6, PI / 2, 'phone-call');
      put('owner', 'carfire', C.CX + 5.2, 6.4, -PI * 0.72);
    },
    golf(beat) {
      const who = beat === 'puttDerek' ? 'derek' : 'zoe';
      put(who, 'golf', G.buddy.x, G.buddy.z, Math.atan2(G.ballSpot.x - G.buddy.x, G.ballSpot.z - G.buddy.z), 'idle', 0.025);
    },
    backyard() {
      put('dana', 'backyard', -1.2, -8 + 1.75, 0, { pose: 'sit' });
      put('zoe', 'backyard', 1.9, -6.0, -0.55);
    },
  };
  function stage(beat, sceneName) {
    // hide anyone standing in this scene, then place this scene's people for the beat
    for (const e of R.list) if (e.scene === sceneName) R.hide(e.key);
    if (L[sceneName]) L[sceneName](beat || '');
  }
  void face; void hideAll; void B;
  return { scenes, refs, layout, R, cast, stage, dog };
}

// Builds every scene of the rancher life, the cast (people and animals), and the per-beat staging: who stands,
// sits or rides where. Staging runs while the view is dark (scene enter, or a beat change seen during the fade).
import * as THREE from '../../three.js';
import { dog as makeDog, horse as makeHorse } from '../../kit/animals.js';
import { makeRegistry, PI, V, faceYaw } from './common.js';
import { buildYard } from './scene-yard.js';
import { buildRange, seatHorse, SEAT } from './scene-range.js';
import { buildBarn } from './scene-barn.js';
import { buildHouse, buildPorch, buildDiner } from './scene-home.js';

export async function buildAll(ctx, { only = null } = {}) {
  const R = makeRegistry(ctx);
  const want = n => !only || only.includes(n);
  const scenes = {}, refs = {};
  const tick = async f => { if (ctx.progress) ctx.progress(f); if (ctx.tick) await ctx.tick(); };
  const beatScene = {};                 // beat id -> scene name (filled by life.js through setBeats)
  let staged = '';
  const def = (name, b, extra = {}) => {
    refs[name] = b;
    scenes[name] = {
      group: b.group, stations: b.stations, light: b.light, background: b.background, fog: b.fog, ambience: extra.ambience,
      update(dt, t) {
        if (b.update) b.update(dt, t);
        R.tick(name, dt, t);
        // a beat change inside this scene (new station) is staged while the view is dark
        const s = ctx.state, beat = s && s.beat;
        if (beat && ctx.app && ctx.app.comfort && ctx.app.comfort.alpha > 0.5 && (beatScene[beat] || name) === name && staged !== name + ':' + beat) stage(beat, name);
      },
      onEnter() { const s = ctx.state; stage(s && s.beat, name); },
    };
  };

  // ---------------------------------------------------------------- scenes
  if (want('house')) { def('house', buildHouse(), { ambience: 'house-evening' }); await tick(0.06); }
  if (want('yard')) { def('yard', buildYard({ time: 'dawn' }), { ambience: 'barn' }); await tick(0.14); }
  if (want('range')) { def('range', buildRange({ time: 'morning' }), { ambience: 'outdoors-day' }); await tick(0.26); }
  if (want('porch')) { def('porch', buildPorch(), { ambience: 'outdoors-night' }); await tick(0.32); }
  if (want('diner')) { def('diner', buildDiner(), { ambience: 'restaurant' }); await tick(0.36); }
  if (want('barnNight') || want('barnStorm')) {
    const b = buildBarn({});
    if (want('barnNight')) def('barnNight', b, { ambience: 'barn' });
    if (want('barnStorm')) def('barnStorm', b, { ambience: 'rain' });
    await tick(0.44);
  }
  if (want('yardStorm')) { def('yardStorm', buildYard({ time: 'storm' }), { ambience: 'rain' }); await tick(0.52); }
  if (want('rangeStorm')) { def('rangeStorm', buildRange({ time: 'storm' }), { ambience: 'rain' }); await tick(0.6); }

  // ---------------------------------------------------------------- cast
  const P = [
    ['carol', { seed: 34, name: 'Carol Lawson', sex: 'f', age: 51, skin: 2, eyes: 'hazel', hair: { style: 'bob', color: 'salt-pepper' }, outfit: { preset: 'casual-shirt-chinos', colors: { top: '#6a7d8f', bottom: '#4a4038' } } }],
    ['emma', { seed: 33, name: 'Emma Lawson', sex: 'f', age: 24, skin: 2, eyes: 'hazel', hair: { style: 'ponytail', color: 'light-brown' }, outfit: { preset: 'rancher', colors: { top: '#8a4a3a' } } }],
    ['hank', { seed: 71, name: 'Hank Ritter', sex: 'm', age: 68, skin: 3, hair: { style: 'balding', color: 'gray' }, facialHair: 'mustache', outfit: { preset: 'rancher', colors: { top: '#5e6f58' } }, expression: 'smile' }],
    ['marlene', { seed: 72, name: 'Marlene', sex: 'f', age: 58, skin: 5, hair: { style: 'bun', color: 'gray' }, outfit: 'server-apron', detail: 'extra', expression: 'smile' }],
  ];
  for (let i = 0; i < P.length; i++) { R.add(P[i][0], P[i][1]); await tick(0.64 + 0.2 * i / P.length); }
  const scout = makeDog({ breed: 'collie', coat: 'tricolor', seed: 6, collarColor: 'red' });
  const dusty = makeHorse({ coat: 'chestnut', tack: true, seed: 2 });
  const rio = makeHorse({ coat: 'bay', tack: true, seed: 5 });
  R.addAnimal('scout', scout); R.addAnimal('dusty', dusty); R.addAnimal('rio', rio);
  await tick(0.9);
  const cast = R.cast();
  cast.scout = { lookAt() {}, talk() {}, play(n) { if (n === 'talk') scout.play('wag'); else if (n === 'idle') scout.play('pant'); } };

  // ---------------------------------------------------------------- staging helpers
  const g = n => refs[n] && refs[n].group;
  const put = (key, scene, x, z, yaw, base = 'idle', y = 0) => { if (g(scene)) R.put(key, scene, g(scene), x, z, yaw, base, y); };
  const putA = (key, scene, x, z, yaw, o) => { if (g(scene)) R.putAnimal(key, scene, g(scene), x, z, yaw, o); };
  const facing = (key, scene, x, z, tx, tz, base, y) => put(key, scene, x, z, faceYaw(x, z, tx, tz), base, y);
  const sitOn = (key, scene, chair, base = { pose: 'sit' }) => put(key, scene, chair.position.x, chair.position.z, chair.rotation.y, base, chair.position.y);
  const flags = () => (ctx.state && ctx.state.flags) || {};
  /** Emma on Rio at (x, z) facing yaw (+Z front). */
  const emmaRides = (scene, x, z, yaw) => {
    putA('rio', scene, x, z, yaw, { clip: 'idle' });
    const s = rio.anchors.saddle;
    R.put('emma', scene, rio.group, s.x, s.z, 0, { clip: 'ride', opts: { saddle: SEAT } });
  };
  /** Dusty under you at a riding station. */
  const ridingDusty = (scene, stationName) => {
    const sd = refs[scene].stations[stationName];
    putA('dusty', scene, 0, 0, 0, { clip: 'idle' });
    seatHorse(dusty, sd);
  };
  const hideAll = (scene, keep = []) => {
    for (const e of R.list) if (e.scene === scene && !keep.includes(e.key)) R.hide(e.key);
    for (const e of R.alist) if (e.scene === scene && !keep.includes(e.key)) R.hideAnimal(e.key);
  };

  const L = {
    house(beat) {
      const H = refs.house, sp = H.spots, T = H.T, K = H.stations.kitchen.pos;
      H.breakfast.visible = beat === 'breakfast';
      H.books.visible = ['evening', 'books', 'night', 'sleep', 'radar'].includes(beat);
      const cnt = sp.counter;
      // the kitchen station looks between the counter (left of the panel) and the east chair (right of it)
      const atCounter = (key, base = 'work-counter') => put(key, 'house', cnt[0], cnt[1], base === 'work-counter' ? PI : faceYaw(cnt[0], cnt[1], K[0], K[2]), base);
      const dogNear = clip => putA('scout', 'house', T.x - 1.07, T.z - 1.15, faceYaw(T.x - 1.07, T.z - 1.15, K[0], K[2]), clip === 'sit-idle' ? { pose: 'sit', clip } : { pose: 'lie', clip });
      if (beat === 'wake' || beat === 'radio' || beat === 'd2wake') {
        atCounter('carol');
        if (beat !== 'radio') sitOn('emma', 'house', sp.chairE);
        dogNear(beat === 'd2wake' ? 'sit-idle' : 'lie-idle');
      } else if (beat === 'breakfast') {
        sitOn('carol', 'house', sp.chairS); sitOn('emma', 'house', sp.chairN);
        putA('scout', 'house', T.x - 0.9, T.z - 1.2, faceYaw(T.x - 0.9, T.z - 1.2, T.x, T.z), { pose: 'sit', clip: 'sit-idle' });
      } else if (beat === 'evening') {
        sitOn('carol', 'house', sp.chairE);
        dogNear('lie-idle');
      } else if (beat === 'books') {
        sitOn('carol', 'house', sp.chairE, 'read');
      } else if (beat === 'night') {
        facing('carol', 'house', 0.55, -0.35, -0.5, 1.4);
        putA('scout', 'house', sp.dogBed[0], sp.dogBed[1], -0.4, { pose: 'lie', clip: 'lie-idle' });
      } else if (beat === 'sleep' || beat === 'radar') {
        putA('scout', 'house', sp.dogBed[0], sp.dogBed[1], -0.4, { pose: 'lie', clip: 'sleep' });
      } else if (beat === 'ending') {
        sitOn('carol', 'house', sp.chairE); atCounter('emma', { pose: 'lean' });
        dogNear('sleep');
      }
    },
    yard(beat) {
      const Y = refs.yard, sp = Y.spots;
      putA('dusty', 'yard', sp.dusty[0], sp.dusty[1], sp.dusty[2], { clip: 'idle' });
      putA('rio', 'yard', sp.rio[0], sp.rio[1], sp.rio[2], { clip: 'idle' });
      if (beat === 'early') { putA('scout', 'yard', 4.28, -2.4, faceYaw(4.28, -2.4, 2.2, -2.2), { pose: 'sit', clip: 'sit-idle' }); return; }
      putA('scout', 'yard', -0.95, -0.85, 0.6, { pose: 'sit', clip: 'sit-idle' });
      if (beat === 'saddleUp') facing('emma', 'yard', 4.75, -0.38, 2.2, -2.2, 'idle');
      else if (beat === 'chores') facing('emma', 'yard', 4.0, -2.55, 5.45, -1.15, 'work-counter');
      else facing('emma', 'yard', -1.05, 0.25, 0, 2.0, 'idle');
    },
    yardStorm(beat) {
      const Y = refs.yardStorm, sp = Y.spots;
      putA('dusty', 'yardStorm', sp.dusty[0], sp.dusty[1], sp.dusty[2], { clip: 'head-toss' });
      putA('rio', 'yardStorm', sp.rio[0], sp.rio[1], sp.rio[2], { clip: 'idle' });
      putA('scout', 'yardStorm', sp.scoutStorm[0], sp.scoutStorm[1], sp.scoutStorm[2], { clip: 'pant' });
      facing('emma', 'yardStorm', sp.emmaStorm[0], sp.emmaStorm[1], 0.4, 1.4, 'idle');
    },
    range(beat) {
      const Rg = refs.range, C = Rg.parts.count;
      C.group.visible = ['count', 'calfBack'].includes(beat);
      Rg.parts.gate.group.visible = ['gate', 'lunch', 'emmaPlan', 'numbers', 'jokes'].includes(beat);
      if (beat === 'count' || beat === 'calfBack') {
        ridingDusty('range', 'ride'); emmaRides('range', 2.7, 0.5, PI);
        putA('scout', 'range', -1.3, -2.5, PI + 0.3, { pose: 'sit', clip: 'sit-idle' });
        if (beat === 'count') { C.stray.group.position.set(-8.6, 0, -9.4); C.stray.group.rotation.y = 0.9; C.stray.play('idle'); }
      } else if (beat === 'fence' || beat === 'staples') {
        putA('dusty', 'range', -26.6, 11.9, -PI / 2 - 0.3, { clip: 'graze' });
        putA('rio', 'range', -25.6, 13.4, -PI / 2 + 0.2, { clip: 'idle' });
        facing('emma', 'range', -28.05, 9.75, -29.8, 8.95, 'idle');
        putA('scout', 'range', -31.3, 10.9, 0.6, { pose: 'lie', clip: 'lie-idle' });
      } else if (beat === 'gate') {
        ridingDusty('range', 'gate'); emmaRides('range', 22.4, 5.0, PI + 0.15);
        putA('scout', 'range', 29.7, 3.4, PI - 0.4, { clip: 'pant' });
      } else {
        // lunch on the grass by the south fence
        putA('dusty', 'range', 5.2, 10.6, PI / 2 + 0.3, { clip: 'graze' });
        putA('rio', 'range', 12.2, 11.4, -PI / 2 + 0.4, { clip: 'graze' });
        put('emma', 'range', 7.65, 11.5, faceYaw(7.65, 11.5, 8.0, 13.3), { pose: 'sit-floor' });
        putA('scout', 'range', 9.3, 12.1, faceYaw(9.3, 12.1, 8.0, 13.3) + 0.6, { pose: 'lie', clip: 'lie-idle' });
      }
    },
    rangeStorm(beat) {
      ridingDusty('rangeStorm', 'storm');
      if (!flags().split) emmaRides('rangeStorm', -2.9, 0.7, PI - 0.1);
      putA('scout', 'rangeStorm', -2.3, -2.8, PI + 0.6, { clip: 'pant' });
      const S = refs.rangeStorm.parts.storm;
      for (const c of S.bunch) { c.a.group.position.copy(c.from); c.a.play('idle'); }
      void beat;
    },
    porch() {
      const Pc = refs.porch, ch = Pc.chairs[1];
      sitOn('carol', 'porch', ch);
      putA('scout', 'porch', -0.1, 0.2, 2.6, { pose: 'lie', clip: 'lie-idle', y: Pc.D });
    },
    diner() {
      const D = refs.diner;
      put('carol', 'diner', D.seats.carol[0], D.seats.carol[1], PI / 2, { pose: 'sit' });
      facing('hank', 'diner', D.booth.x - 0.31, D.booth.z + 1.24, D.booth.x + 0.1, D.booth.z, 'idle');
      facing('marlene', 'diner', -1.78, 0.73, D.booth.x + 0.6, D.booth.z + 0.3, 'idle');
    },
    barnNight(beat) { barn('barnNight', beat); },
    barnStorm(beat) { barn('barnStorm', beat); },
  };
  function barn(scene, beat) {
    const B = refs[scene];
    const night = scene === 'barnNight';
    B.baby.group.visible = !night;
    B.mother.play(night ? 'nervous' : 'idle');
    B.setLamp(['calfNurse', 'emmaBack'].includes(beat));
    B.rub.visible = !['calfNurse', 'emmaBack'].includes(beat);
    if (!night) {
      if (beat === 'calving' || beat === 'calfWarm') {
        B.baby.group.position.set(3.05, 0, 0.55); B.baby.group.rotation.y = -PI / 2 - 0.5; B.baby.pose('lie', { snap: true }); B.baby.play('idle');
        B.rub.position.set(2.0, 0.03, 1.35); B.rub.rotation.set(0, 0, 0);
      } else {
        B.baby.group.position.set(B.nurse.x, 0, B.nurse.z); B.baby.group.rotation.y = B.nurse.yaw; B.baby.pose('stand', { snap: true }); B.baby.play('eat');
      }
    }
    const f = flags();
    if (!night && beat === 'emmaBack') facing('emma', scene, 0.6, 2.9, -0.4, 3.6, 'idle');
    else if (!night && !f.split && (beat === 'calving' || beat === 'calfWarm')) facing('emma', scene, 1.1, 1.7, 2.4, 0.6, 'idle');
  }
  function stage(beat, sceneName) {
    staged = sceneName + ':' + beat;
    hideAll(sceneName);
    if (L[sceneName]) L[sceneName](beat || '');
  }
  const setBeats = beats => { for (const [id, b] of Object.entries(beats)) if (b && b.scene) beatScene[id] = b.scene; };
  // beats without a scene inherit the previous one; the life lists every beat's scene, so this stays simple
  return { scenes, refs, R, cast, stage, setBeats, animals: { scout, dusty, rio }, put, putA, facing };
}
void THREE; void V;

// Builds every scene of the chef life, the people in them, and where everyone stands for each beat.
import * as THREE from '../../three.js';
import { cat as makeCat } from '../../kit/animals.js';
import * as P from '../../kit/props.js';
import { makeRegistry, V, PI } from './common.js';
import { buildApt, buildMarket, buildKitchen, buildDining, buildRoof } from './places.js';

const WHITES = (apron, extras = []) => ({ preset: 'chef-whites', colors: { apron, bottom: '#2b2b2e' }, extras });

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

  // ---------------------------------------------------------------- the cat (moves between the two apartment copies)
  const cat = makeCat({ coat: 'orange', seed: 4 });
  const catTick = (name, dt, t) => { if (cat.group.parent === (refs[name] && refs[name].group)) cat.update(dt, t); };

  // ---------------------------------------------------------------- scenes
  if (want('aptDawn')) { const b = buildApt({ time: 'dusk' }); def('aptDawn', b, { ambience: 'house-morning', update: (dt, t) => catTick('aptDawn', dt, t) }); await tick(0.06); }
  if (want('aptNight')) { const b = buildApt({ time: 'night' }); def('aptNight', b, { ambience: 'house-evening', update: (dt, t) => { catTick('aptNight', dt, t); danceTick(dt, t); } }); await tick(0.12); }
  if (want('market')) { const b = buildMarket(); def('market', b, { ambience: 'street', update: (dt, t) => b.env.update && b.env.update(dt, t) }); await tick(0.2); }
  if (want('kitchen')) { const b = buildKitchen(); def('kitchen', b, { ambience: 'kitchen' }); await tick(0.3); }
  if (want('diningDay')) { const b = buildDining({ mode: 'meal' }); def('diningDay', b, { ambience: 'restaurant' }); await tick(0.36); }
  if (want('diningNight')) { const b = buildDining({ mode: 'service' }); def('diningNight', b, { ambience: 'crowd-murmur' }); await tick(0.42); }
  if (want('roof')) { const b = buildRoof(); def('roof', b, { ambience: 'outdoors-night', update: (dt, t) => b.sky.update && b.sky.update(dt) }); await tick(0.48); }

  // ---------------------------------------------------------------- people (built now, never during play)
  const X = 'extra';
  const L = [
    ['mateo', { seed: 201, name: 'Mateo', sex: 'm', age: 38, skin: 4, hair: { style: 'short-curls', color: 'black' }, facialHair: 'stubble', outfit: { preset: 'casual-tee-jeans', colors: { top: '#3e5a6e' } } }],
    ['ruth', { seed: 211, name: 'Ruth', sex: 'f', age: 62, skin: 2, hair: { style: 'bob', color: 'gray' }, outfit: { preset: 'casual-shirt-chinos', colors: { top: '#5d6b4a', bottom: '#5a4a3a' }, extras: ['cap'] }, expression: 'smile' }],
    ['shopper1', { seed: 212, sex: 'm', age: 45, skin: 6, hair: { style: 'crew', color: 'black' }, outfit: { preset: 'casual-hoodie', colors: { top: '#7a3a2a' } }, detail: X }],
    ['shopper2', { seed: 213, sex: 'f', age: 29, skin: 3, hair: { style: 'ponytail', color: 'auburn' }, outfit: { preset: 'athletic', colors: { top: '#4a6a8a' } }, detail: X }],
    ['priya', { seed: 221, name: 'Priya', sex: 'f', age: 31, skin: 5, hair: { style: 'bun', color: 'black' }, outfit: WHITES('#2c3138') }],
    ['tomas', { seed: 231, name: 'Tomas', sex: 'm', age: 24, skin: 4, hair: { style: 'short', color: 'dark-brown' }, outfit: WHITES('#f2f1ed', ['skull-cap']) }],
    ['gus', { seed: 241, name: 'Gus', sex: 'm', age: 58, skin: 7, hair: { style: 'crew', color: 'salt-pepper' }, facialHair: 'mustache', build: 'sturdy', outfit: WHITES('#5a4a3a') }],
    ['jade', { seed: 251, name: 'Jade', sex: 'f', age: 27, skin: 8, hair: { style: 'ponytail', color: 'black' }, outfit: { preset: 'server-apron', colors: { top: '#2b2b2e', apron: '#6b4a32' } } }],
    ['critic', { seed: 261, name: 'Guest', sex: 'f', age: 54, skin: 2, hair: { style: 'bob', color: 'salt-pepper' }, glasses: true, outfit: { preset: 'sweater-slacks', colors: { top: '#4a5560' } }, expression: 'neutral' }],
  ];
  const DINERS = [
    { seed: 301, sex: 'm', age: 41, skin: 3, hair: { style: 'side-part', color: 'brown' }, outfit: 'business-casual' },
    { seed: 302, sex: 'f', age: 38, skin: 4, hair: { style: 'long-wavy', color: 'dark-brown' }, outfit: 'casual-dress' },
    { seed: 303, sex: 'f', age: 66, skin: 1, hair: { style: 'pixie', color: 'white' }, outfit: 'sweater-slacks' },
    { seed: 304, sex: 'm', age: 69, skin: 1, hair: { style: 'balding', color: 'gray' }, outfit: 'casual-shirt-chinos' },
    { seed: 305, sex: 'm', age: 30, skin: 7, hair: { style: 'afro-short', color: 'black' }, outfit: 'casual-shirt-chinos' },
    { seed: 306, sex: 'f', age: 29, skin: 6, hair: { style: 'braids', color: 'black' }, outfit: 'casual-dress' },
    { seed: 307, sex: 'f', age: 47, skin: 5, hair: { style: 'shoulder', color: 'black' }, outfit: 'business-casual' },
    { seed: 308, sex: 'm', age: 52, skin: 2, hair: { style: 'short', color: 'salt-pepper' }, outfit: 'sweater-slacks' },
    { seed: 309, sex: 'm', age: 35, skin: 4, hair: { style: 'crew', color: 'dark-brown' }, facialHair: 'beard', outfit: 'casual-tee-jeans' },
    { seed: 310, sex: 'f', age: 33, skin: 3, hair: { style: 'long-straight', color: 'blonde' }, outfit: 'casual-dress' },
  ];
  DINERS.forEach((d, i) => L.push(['diner' + i, { ...d, detail: X }]));
  for (let i = 0; i < L.length; i++) { R.add(L[i][0], L[i][1]); if (i % 3 === 2) await tick(0.5 + 0.45 * i / L.length); }
  const cast = R.cast();
  cast.pepper = { lookAt() {}, talk() {}, play(n) { if (n === 'talk') cat.play('happy'); } };

  // props people hold
  const mug = P.mug({ color: 0x3f6a7a }); mug.userData.dynamic = true;
  const notebook = P.notebook({ color: 0x2a2a2a }); notebook.userData.dynamic = true;
  if (refs.diningNight) { const T = refs.diningNight.tops.six; notebook.position.set(T.x + 0.12, 0.765, T.z - 0.12); notebook.rotation.y = 0.3; refs.diningNight.group.add(notebook); }

  // ---------------------------------------------------------------- dance (salsa night): step in place with a little hip sway
  let dance = null;
  function danceTick(dt, t) {
    if (!dance) return;
    const e = R.people.mateo; if (!e || e.scene !== 'aptNight') return;
    dance.t += dt;
    e.p.group.rotation.y = dance.yaw + Math.sin(dance.t * Math.PI * 2 / 1.6) * 0.22;
  }
  const startDance = on => { const e = R.people.mateo; if (!e) return; if (on) { dance = { t: 0, yaw: e.p.group.rotation.y }; e.p.play('walk', { speed: 0.8 }); } else { if (dance) e.p.group.rotation.y = dance.yaw; dance = null; } };

  // ---------------------------------------------------------------- staging
  const g = n => refs[n] && refs[n].group;
  const put = (key, scene, x, z, yaw, base = 'idle', y = 0) => (g(scene) ? R.put(key, scene, g(scene), x, z, yaw, base, y) : null);
  const face = (key, x, y, z) => { const e = R.people[key]; if (e) e.p.lookAt(V(x, y, z)); };
  const yawTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);   // person faces +Z at yaw 0
  const toStation = (scene, sn, x, z) => { const s = refs[scene].stations[sn].pos; return yawTo(x, z, s[0], s[2]); };
  const seat = (key, scene, x, z, yaw) => put(key, scene, x, z, yaw, { pose: 'sit' });
  const putCat = (scene, x, z, yaw, pose, y = 0) => { if (!g(scene)) return; g(scene).add(cat.group); cat.group.position.set(x, y, z); cat.group.rotation.y = yaw; cat.pose(pose, { snap: true }); cat.play(pose === 'lie' ? 'lie-idle' : pose === 'sit' ? 'sit-idle' : 'idle'); };
  const stagers = {
    aptDawn(beat) {
      const A = refs.aptDawn, [mx, mz] = A.spots.mateoCounter;
      const e = put('mateo', 'aptDawn', mx, mz, toStation('aptDawn', 'kitchen', mx, mz));
      if (e) e.p.hold(mug, 'right');
      if (beat === 'cat') putCat('aptDawn', A.KX - 1.75 + 0.22, A.KZ - 0.9, -PI / 2, 'stand');
      else putCat('aptDawn', A.spots.cat[0], A.spots.cat[1], 0.6, 'sit');
      if (beat === 'cat') cat.play('eat');
      if (beat === 'early') { const d = A.stations.door.pos; const m = R.people.mateo; if (m) { m.p.group.position.set(-0.6, 0, 0.2); m.p.group.rotation.y = yawTo(-0.6, 0.2, d[0], d[2]); } putCat('aptDawn', -1.0, 0.8, 0.8, 'sit'); }
    },
    aptNight(beat) {
      const A = refs.aptNight; startDance(false);
      const m = R.people.mateo; if (m) m.p.hold(null, 'right');
      if (beat === 'salsa') { const [x, z] = A.spots.rug; put('mateo', 'aptNight', x, z, toStation('aptNight', 'living', x, z)); putCat('aptNight', 2.0, 1.75, -PI / 2, 'lie'); startDance(true); return; }
      if (beat === 'books') { seat('mateo', 'aptNight', 1.15, 1.62, PI); putCat('aptNight', -0.6, -0.55, PI * 0.9, 'lie'); return; }
      // late evening / ending: Mateo on the sofa, the cat beside him
      seat('mateo', 'aptNight', 1.15, 1.62, PI); putCat('aptNight', 0.5, 1.68, PI * 0.6, 'lie', 0.44);
    },
    market() {
      const M = refs.market;
      put('ruth', 'market', M.SX + 0.55, M.SZ - 0.25, toStation('market', 'stall', M.SX + 0.55, M.SZ - 0.25));
      put('shopper1', 'market', M.SX + 3.1, M.SZ + 1.7, -PI * 0.15);
      put('shopper2', 'market', M.SX - 3.1, M.SZ + 1.5, PI * 0.95);
    },
    kitchen(beat) {
      const K = refs.kitchen, PS = K.PS, PT = K.PT;
      const prep = ['arrive', 'mise', 'onion', 'carrot', 'temps'].includes(beat);
      put('gus', 'kitchen', 3.0, 0.75, PI / 2, 'work-counter');
      if (beat === 'arrive') {
        put('priya', 'kitchen', -0.2, 0.9, toStation('kitchen', 'door', -0.2, 0.9));
        put('tomas', 'kitchen', -1.1, -1.65, PI, 'cook-stir');
        put('gus', 'kitchen', 2.35, 1.4, toStation('kitchen', 'door', 2.35, 1.4));
        return;
      }
      if (beat === 'onion' || beat === 'carrot' || beat === 'mise') {
        put('priya', 'kitchen', PT.x + 1.6, PT.z - 0.75, yawTo(PT.x + 1.6, PT.z - 0.75, PT.x + 0.1, PT.z + 1.0));
        put('tomas', 'kitchen', -1.1, -1.65, PI, 'cook-stir');
        return;
      }
      if (beat === 'probe6') {
        put('tomas', 'kitchen', -0.7, -2.05, yawTo(-0.7, -2.05, -0.95, -2.9), 'cook-stir');
        put('priya', 'kitchen', PS.x + 0.55, PS.z - 0.75, yawTo(PS.x + 0.55, PS.z - 0.75, PS.x + 0.2, PS.z + 1.2), 'work-counter');
        return;
      }
      if (beat === 'temps') {
        put('tomas', 'kitchen', -1.0, -1.6, yawTo(-1.0, -1.6, -2.0, -1.0));
        put('priya', 'kitchen', PS.x + 0.4, PS.z - 0.7, 0, 'work-counter');
        return;
      }
      if (beat === 'brief' || beat === 'saturday') {
        const s = 'huddle';
        put('priya', 'kitchen', 0.55, 0.15, toStation('kitchen', s, 0.55, 0.15));
        put('tomas', 'kitchen', 1.25, 0.75, toStation('kitchen', s, 1.25, 0.75));
        put('gus', 'kitchen', 1.55, 1.5, toStation('kitchen', s, 1.55, 1.5));
        put('jade', 'kitchen', -0.25, -0.15, toStation('kitchen', s, -0.25, -0.15));
        return;
      }
      // service at the pass: Priya plates across the pass, Tomas works the range, Jade waits for plates
      void prep;
      put('priya', 'kitchen', PS.x + 0.55, PS.z - 0.75, yawTo(PS.x + 0.55, PS.z - 0.75, PS.x + 0.2, PS.z + 1.2), 'work-counter');
      put('tomas', 'kitchen', -1.9, -1.55, PI, 'cook-stir');
      if (!['plate', 'plate6', 'probe6'].includes(beat)) put('jade', 'kitchen', PS.x + 1.25, PS.z + 1.3, yawTo(PS.x + 1.25, PS.z + 1.3, PS.x + 0.4, PS.z));
    },
    diningDay(beat) {
      const T = { x: 0.3, z: 0.4 };
      seat('priya', 'diningDay', T.x - 0.55, T.z - 0.5, PI / 2);
      seat('tomas', 'diningDay', T.x + 0.55, T.z - 0.5, -PI / 2);
      seat('gus', 'diningDay', T.x + 0.55, T.z + 0.5, -PI / 2);
      seat('jade', 'diningDay', T.x - 0.55, T.z + 0.0, PI / 2);
      void beat;
    },
    diningNight(beat) {
      const D = refs.diningNight, six = D.tops.six;
      seat('critic', 'diningNight', six.x, six.z - 0.58, 0);
      // diners: two per booth (facing each other), one or two at the other tables
      let n = 0; const dn = () => 'diner' + (n++ % 10);
      D.booths.forEach((b, i) => { if (i === 1) { seat(dn(), 'diningNight', b.x - 0.2, b.z - 0.62, 0); seat(dn(), 'diningNight', b.x + 0.2, b.z + 0.62, PI); } else { seat(dn(), 'diningNight', b.x, b.z - 0.62, 0); seat(dn(), 'diningNight', b.x, b.z + 0.62, PI); } });
      for (const k of ['t0', 't2', 't4']) { const t = D.tops[k]; seat(dn(), 'diningNight', t.x, t.z - 0.58, 0); seat(dn(), 'diningNight', t.x, t.z + 0.58, PI); }
      if (D.tops.t3) seat(dn(), 'diningNight', D.tops.t3.x, D.tops.t3.z + 0.58, PI);
      if (beat === 'sendJade') put('jade', 'diningNight', six.x + 0.75, six.z + 0.35, yawTo(six.x + 0.75, six.z + 0.35, six.x, six.z - 0.5));
      else put('jade', 'diningNight', 3.1, -0.9, yawTo(3.1, -0.9, 0.5, 1.5));
      face('critic', six.x, 0.8, six.z + 0.1);
    },
    roof() {},
  };
  const ALIAS = { briefCalm: 'brief', briefPush: 'brief', briefTrust: 'brief' };
  let last = '';
  function stage(beat, sceneName) {
    beat = ALIAS[beat] || beat || '';
    if (last === beat + '@' + sceneName) return;
    last = beat + '@' + sceneName;
    for (const e of R.list) if (e.scene === sceneName) R.hide(e.key);
    const f = stagers[sceneName]; if (f) f(beat || '');
  }
  // an extra kitchen station for the pre-shift huddle
  if (refs.kitchen) refs.kitchen.stations.huddle = (() => { const x = -0.45, z = 1.85, tx = 1.0, tz = 0.3; return { pos: [x, 0, z], yaw: Math.atan2(-(tx - x), -(tz - z)) }; })();
  return { scenes, refs, R, cast, stage, cat, startDance, mug, notebook };
}

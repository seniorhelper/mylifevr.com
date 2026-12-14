// Builds every scene of the surgeon life and the people in it, and stages people for each beat.
import * as THREE from '../../three.js';
import { makeRegistry, faceTo, PI } from './common.js';
import { buildHome } from './scene-home.js';
import { buildPark } from './scene-park.js';
import { buildCorridor, buildOR, buildWaiting, buildWard } from './scene-hosp.js';

const SCRUB = (top, cap, extras = []) => ({ preset: 'surgical-scrubs', colors: { top, cap }, extras });
const PEOPLE = [
  ['arun', { seed: 51, name: 'Arun Nair', sex: 'm', age: 43, skin: 5, hair: { style: 'side-part', color: 'black' }, glasses: true, outfit: { preset: 'casual-shirt-chinos', colors: { top: '#8a5a44' } }, expression: 'smile' }],
  ['arunP', { seed: 51, name: 'Arun Nair', sex: 'm', age: 43, skin: 5, hair: { style: 'side-part', color: 'black' }, outfit: 'pajamas' }],
  ['adler', { seed: 61, name: 'Dr. Ben Adler', sex: 'm', age: 54, skin: 2, hair: { style: 'short', color: 'gray' }, glasses: true, outfit: SCRUB('#3e6f9a', '#5a7a5a', ['mask']) }],
  ['rosaM', { seed: 62, name: 'Rosa Maldonado', sex: 'f', age: 46, skin: 4, hair: { style: 'bun', color: 'dark-brown' }, outfit: SCRUB('#3e6f9a', '#7a5a8a', ['mask', 'gown', 'gloves']) }],
  ['rosa', { seed: 62, name: 'Rosa Maldonado', sex: 'f', age: 46, skin: 4, hair: { style: 'bun', color: 'dark-brown' }, outfit: SCRUB('#3e6f9a', '#7a5a8a'), expression: 'smile' }],
  ['kevin', { seed: 63, name: 'Kevin Tran', sex: 'm', age: 33, skin: 3, hair: { style: 'short', color: 'black' }, outfit: SCRUB('#3a7a7a', '#3e6f9a', ['mask']) }],
  ['owenM', { seed: 64, name: 'Dr. Owen Price', sex: 'm', age: 29, skin: 7, hair: { style: 'short-curls', color: 'black' }, outfit: SCRUB('#466e8f', '#3e6f9a', ['mask', 'gown', 'gloves']) }],
  ['owen', { seed: 64, name: 'Dr. Owen Price', sex: 'm', age: 29, skin: 7, hair: { style: 'short-curls', color: 'black' }, outfit: SCRUB('#466e8f', '#3e6f9a') }],
  ['haddad', { seed: 65, name: 'Dr. Leila Haddad', sex: 'f', age: 44, skin: 4, hair: { style: 'bun', color: 'black' }, outfit: SCRUB('#3e6f9a', '#5a7a5a', ['mask']) }],
  ['theo', { seed: 66, name: 'Theo Brandt', sex: 'm', age: 38, skin: 1, hair: { style: 'crew', color: 'light-brown' }, outfit: SCRUB('#3a7a7a', '#3a7a7a', ['mask', 'gown', 'gloves']) }],
  ['margaret', { seed: 71, name: 'Margaret Ellis', sex: 'f', age: 67, skin: 2, hair: { style: 'bob', color: 'gray' }, outfit: { preset: 'pajamas', colors: { top: '#a9c4d6', bottom: '#a9c4d6' } }, expression: 'smile' }],
  ['frank', { seed: 72, name: 'Frank Ellis', sex: 'm', age: 70, skin: 2, hair: { style: 'balding', color: 'white' }, outfit: { preset: 'sweater-slacks', colors: { top: '#6b5a48' } } }],
  ['julie', { seed: 73, name: 'Julie Ellis', sex: 'f', age: 40, skin: 2, hair: { style: 'shoulder', color: 'brown' }, outfit: { preset: 'casual-hoodie', colors: { top: '#5a7a9a' } } }],
  ['marisol', { seed: 82, name: 'Marisol Reyes', sex: 'f', age: 47, skin: 4, hair: { style: 'long-straight', color: 'black' }, outfit: { preset: 'casual-hoodie', colors: { top: '#7a4a5a' } } }],
];

export async function buildAll(ctx, { only = null } = {}) {
  const R = makeRegistry(ctx);
  const want = n => !only || only.includes(n);
  const scenes = {}, refs = {};
  const def = (name, b, extra = {}) => {
    scenes[name] = { group: b.group, stations: b.stations, light: b.light, background: b.background, fog: b.fog, ambience: extra.ambience,
      update(dt, t) { R.tick(name, dt, t); if (b.update) b.update(dt, t); if (extra.update) extra.update(dt, t); } };
    refs[name] = b;
  };
  const step = async f => { ctx.progress && ctx.progress(f); if (ctx.tick) await ctx.tick(); };
  if (want('home')) def('home', buildHome(ctx, { time: 'night' }), { ambience: 'house-evening' });
  await step(0.15);
  if (want('park')) def('park', buildPark(ctx, { time: 'dawn' }), { ambience: 'outdoors-day' });
  if (want('parkEve')) def('parkEve', buildPark(ctx, { time: 'dusk', seed: 29 }), { ambience: 'outdoors-night' });
  await step(0.3);
  if (want('corridor')) def('corridor', buildCorridor(ctx), { ambience: 'hospital' });
  await step(0.4);
  if (want('or')) {
    const b = buildOR(ctx);
    def('or', b, { ambience: 'hospital', update: (dt, t) => { b.pm.userData.update && b.pm.userData.update(t); const m = b.mon.marker.position; b.mon.center(m.x, m.y); } });
  }
  await step(0.55);
  if (want('waiting')) def('waiting', buildWaiting(ctx), { ambience: 'hospital' });
  if (want('ward')) def('ward', buildWard(ctx), { ambience: 'hospital' });
  await step(0.65);
  let i = 0;
  for (const [key, o] of PEOPLE) { R.add(key, { detail: 'hero', ...o }); if (++i % 4 === 0) await step(0.65 + 0.3 * i / PEOPLE.length); }
  const P = R.people;

  // ---------------------------------------------------------------- staging
  const put = (key, scene, x, z, yaw, base = 'idle', y = 0, expr = null) => refs[scene] ? R.put(key, scene, refs[scene].group, x, z, yaw, base, y, expr) : null;
  const clear = scene => { for (const e of R.list) if (e.scene === scene) R.hide(e.key); };
  const face = (key, tx, tz) => { const e = P[key]; if (!e) return; const g = e.p.group.position; e.p.group.rotation.y = faceTo(g.x, g.z, tx, tz); };
  const lookAt = (key, x, y, z, scene) => { const e = P[key]; if (e && refs[scene]) { const v = new THREE.Vector3(x, y, z); refs[scene].group.localToWorld(v); e.p.lookAt(v); } };
  let tabletHeld = false;
  const stage = (beat, sceneName) => {
    const H = refs.home && refs.home.spots;
    switch (sceneName) {
      case 'home': {
        clear('home');
        if (!H) break;
        refs.home.props.blanket.visible = (beat === 'page' || beat === 'nightRead' || beat === 'nightSleep');
        const { kx, kz, bx, bz } = H;
        if (beat === 'page' || beat === 'nightRead' || beat === 'nightSleep') {
          // Arun asleep on the far side of the bed
          put('arunP', 'home', bx - 0.35, bz - 0.72, 0, { pose: 'lie' }, 0.46);
          P.arunP.p.play('sleep');
        } else if (beat === 'cook') {
          put('arun', 'home', kx + 0.25, kz - 0.85, faceTo(kx + 0.25, kz - 0.85, kx - 0.95, kz + 1.05), 'cook-stir');
        } else if (beat === 'callMom') {
          put('arun', 'home', kx + 0.35, kz - 0.8, faceTo(kx + 0.35, kz - 0.8, kx + 0.35, kz - 1.6), 'work-counter');
        } else if (beat === 'evening') {
          put('arun', 'home', 1.6, -0.3, faceTo(1.6, -0.3, 1.3, 1.55), 'idle', 0, 'smile');
        } else if (beat === 'night') {
          put('arun', 'home', -2.6, 0.6, faceTo(-2.6, 0.6, -1.45, 1.55), 'idle', 0, 'smile');
        } else {
          put('arun', 'home', kx + 0.55, kz - 0.4, faceTo(kx + 0.55, kz - 0.4, kx - 0.95, kz + 1.05), 'idle', 0, 'smile');
        }
        break;
      }
      case 'corridor': {
        clear('corridor');
        { const sc = refs.corridor.scrub; sc.arms.group.visible = beat === 'scrub'; }
        if (beat === 'arrive') { put('rosa', 'corridor', -0.35, -3.2, faceTo(-0.35, -3.2, 0.35, 3.4), 'idle', 0, 'smile'); }
        else if (beat && beat.startsWith('social')) { put('owen', 'corridor', -0.3, 1.8, faceTo(-0.3, 1.8, 0.35, 3.4)); put('rosa', 'corridor', 0.75, 1.55, faceTo(0.75, 1.55, 0.35, 3.4), 'idle', 0, 'smile'); }
        else if (beat === 'nightArrive') { put('owen', 'corridor', -0.25, 1.9, faceTo(-0.25, 1.9, 0.35, 3.4)); }
        break;
      }
      case 'or': {
        clear('or');
        const night = ['nightOR', 'appCamera', 'appTool', 'appClose', 'appDone'].includes(beat);
        const ref = refs.or;
        // the patient is fully covered by the drapes (the head is beyond the anesthesia screen); no figure is shown
        if (night) {
          put('haddad', 'or', 0.45, -1.85, faceTo(0.45, -1.85, 0, -1.2), { pose: 'sit' });
          put('theo', 'or', -0.6, 0.6, faceTo(-0.6, 0.6, 0.2, -0.3));
          put('owenM', 'or', 0.9, -1.3, faceTo(0.9, -1.3, ref.spots.MP.x, ref.spots.MP.z));
        } else {
          put('adler', 'or', 0.45, -1.85, faceTo(0.45, -1.85, 0, -1.2), { pose: 'sit' });
          put('rosaM', 'or', -0.6, 0.6, faceTo(-0.6, 0.6, 0.2, -0.3));
          put('owenM', 'or', 0.9, -1.3, faceTo(0.9, -1.3, ref.spots.MP.x, ref.spots.MP.z));
          put('kevin', 'or', 2.55, -1.55, faceTo(2.55, -1.55, 0.5, -0.4));
          if (beat === 'timeout') { for (const k of ['adler', 'rosaM', 'owenM', 'kevin']) lookAt(k, 1.15, 1.6, 0.75, 'or'); face('rosaM', 1.15, 0.75); }
          if (beat === 'tray') { face('rosaM', 0.3, 2.05); lookAt('rosaM', 0.3, 1.6, 2.05, 'or'); }
        }
        if (beat === 'lapCamera' || beat === 'lapTool' || beat === 'appCamera' || beat === 'appTool') { lookAt('owenM', ref.spots.MP.x, ref.spots.MP.y, ref.spots.MP.z, 'or'); lookAt(night ? 'theo' : 'rosaM', ref.spots.MP.x, ref.spots.MP.y, ref.spots.MP.z, 'or'); }
        break;
      }
      case 'waiting': {
        clear('waiting');
                if (['mother', 'motherWarm', 'motherQuick'].includes(beat)) {
          put('marisol', 'waiting', 0.6, -1.55, faceTo(0.6, -1.55, 1.0, -0.35), 'idle', 0, beat === 'mother' ? 'concern' : null);
          lookAt('marisol', 1.0, 1.55, -0.35, 'waiting');
        } else {
          put('frank', 'waiting', 0.5, -1.55, faceTo(0.5, -1.55, 1.0, -0.35), 'idle', 0, beat === 'family' ? 'concern' : null);
          put('julie', 'waiting', 1.5, -1.6, faceTo(1.5, -1.6, 1.0, -0.35), 'idle', 0, beat === 'family' ? 'concern' : null);
          for (const k of ['frank', 'julie']) lookAt(k, 1.0, 1.55, -0.35, 'waiting');
          if (beat === 'familyWarm') { P.frank.p.setExpression('smile'); P.julie.p.setExpression('smile'); }
        }
        break;
      }
      case 'ward': {
        clear('ward');
        const ch = refs.ward.chair.position;
        put('margaret', 'ward', ch.x + 0.05, ch.z + 0.05, refs.ward.chair.rotation.y, { pose: 'sit' }, 0, 'smile');
        put('frank', 'ward', -1.55, -1.0, faceTo(-1.55, -1.0, -0.1, 1.65), 'idle', 0, 'smile');
        put('owen', 'ward', 0.6, 0.25, faceTo(0.6, 0.25, -0.7, -0.6));
        if (!tabletHeld && ctx.kit.props && ctx.kit.props.tablet) { const tb = ctx.kit.props.tablet({ on: true }); tb.userData.dynamic = true; P.owen.p.hold(tb, 'left'); tabletHeld = true; }
        for (const k of ['margaret', 'frank']) lookAt(k, -0.1, 1.6, 1.65, 'ward');
        break;
      }
      default: break;
    }
  };
  return { scenes, refs, R, cast: R.cast(), stage, people: P };
}

// Builds every scene of the pilot life, the people in them, and where they stand for each beat.
import * as THREE from '../../three.js';
import { makeRegistry, V, PI, faceTo } from './common.js';
import { buildCockpit } from './cockpit.js';
import { buildOutside } from './outside.js';
import { buildRamp } from './scene-ramp.js';
import { buildHome } from './scene-home.js';
import { buildHotel, buildGym, buildCity, buildBistro } from './scene-hotel.js';

export async function buildAll(ctx, { only = null } = {}) {
  const R = makeRegistry(ctx);
  const want = n => !only || only.includes(n);
  const scenes = {}, refs = {};
  const tick = async f => { if (ctx.progress) ctx.progress(f); if (ctx.tick) await ctx.tick(); };
  let stage = () => {};
  const def = (name, b, extra = {}) => {
    scenes[name] = { group: b.group, stations: b.stations, light: extra.light || b.light, background: extra.background ?? b.background, fog: extra.fog || b.fog, ambience: extra.ambience,
      update(dt, t) { R.tick(name, dt, t); if (extra.update) extra.update(dt, t); },
      onEnter() { stage(ctx.state && ctx.state.beat, name); if (extra.onEnter) extra.onEnter(); },
      onLeave() { if (extra.onLeave) extra.onLeave(); } };
    refs[name] = b;
  };

  // ---------------------------------------------------------------- homes
  if (want('homeD')) { def('homeD', buildHome({ time: 'day' }), { ambience: 'house-morning' }); await tick(0.06); }
  if (want('homeN')) { def('homeN', buildHome({ time: 'night' }), { ambience: 'house-evening' }); await tick(0.1); }
  // ---------------------------------------------------------------- the ramp
  if (want('ramp')) { const b = buildRamp(); def('ramp', b, { ambience: 'outdoors-day', update: (dt, t) => b.update(dt, t) }); await tick(0.18); }
  // ---------------------------------------------------------------- the flight deck: one group, five looks out the windows
  const wantCk = ['ckGate', 'ckRoll', 'ckCruise', 'ckApproach', 'ckGust'].some(want);
  let ck = null, out = null;
  if (wantCk) {
    ck = buildCockpit(); out = buildOutside(ck.group);
    // Captain's seat (eye 1.2 m above the flight deck floor) and a turned view toward the first officer and the jumpseat side.
    const st = {
      // the view turns a little right so the text panel sits over the center of the panel and the runway stays clear on the left
      seat: { pos: [-0.52, -0.4, 0.02], yaw: -0.33, pitch: -0.08 },
      panel: { pos: [-0.52, -0.4, 0.02], yaw: 0, pitch: -0.42 },
      chat: { pos: [-0.45, -0.4, -0.1], yaw: -1.9, pitch: -0.1 },
    };
    const B = { group: ck.group, stations: st };
    const sets = { ckGate: 'gate', ckRoll: 'roll', ckCruise: 'cruise', ckApproach: 'approach', ckGust: 'gust' };
    const phase = { ckGate: 'gate', ckRoll: 'roll', ckCruise: 'cruise', ckApproach: 'approach', ckGust: 'gust' };
    for (const [name, set] of Object.entries(sets)) {
      if (!want(name)) continue;
      const look = out.lookFor(set);
      def(name, B, { ...look, ambience: 'cockpit', update: (dt, t) => { out.update(dt, t); if (B.tick) B.tick(dt, t); },
        onEnter: () => { out.show(set); ck.setPhase(phase[name]); ck.setTape('speed', null); ck.setTape('ra', null); if (B.enter) B.enter(name); } });
    }
    refs.ck = ck; refs.out = out;
    await tick(0.3);
  }
  // ---------------------------------------------------------------- the layover
  if (want('hotel')) { def('hotel', buildHotel({ time: 'dusk' }), { ambience: 'house-evening' }); await tick(0.36); }
  if (want('hotelN')) { def('hotelN', buildHotel({ time: 'night' }), { ambience: 'house-evening' }); await tick(0.4); }
  if (want('gym')) { def('gym', buildGym(), { ambience: 'house-evening' }); await tick(0.44); }
  if (want('city')) { const b = buildCity(); def('city', b, { ambience: 'crowd-murmur', update: (dt, t) => b.update(dt, t) }); await tick(0.5); }
  if (want('bistro')) { def('bistro', buildBistro(), { ambience: 'restaurant' }); await tick(0.54); }

  // ---------------------------------------------------------------- people (all built now, never during play)
  const PILOT = { preset: 'pilot-uniform', extras: ['no-cap'] };
  const P = [
    ['nora', { seed: 101, name: 'Nora Okafor', sex: 'f', age: 43, skin: 6, hair: { style: 'shoulder', color: 'black' }, outfit: { preset: 'casual-shirt-chinos', colors: { top: '#8a5a7a' } } }],
    ['ada', { seed: 102, name: 'Ada Okafor', sex: 'f', age: 16, skin: 6, hair: { style: 'braids', color: 'black' }, outfit: { preset: 'casual-hoodie', colors: { top: '#3f6f8f' } } }],
    ['theo', { seed: 103, name: 'Theo Okafor', sex: 'm', age: 14, skin: 7, hair: { style: 'short-curls', color: 'black' }, outfit: { preset: 'casual-tee-jeans', colors: { top: '#c46a3a' } } }],
    ['grace', { seed: 201, name: 'Grace Lin', sex: 'f', age: 34, skin: 2, hair: { style: 'bun', color: 'black' }, outfit: PILOT }],
    ['graceOff', { seed: 201, name: 'Grace Lin', sex: 'f', age: 34, skin: 2, hair: { style: 'ponytail', color: 'black' }, outfit: { preset: 'casual-tee-jeans', colors: { top: '#5d7f5a' } } }],
    ['denise', { seed: 301, name: 'Denise Carter', sex: 'f', age: 52, skin: 5, hair: { style: 'bob', color: 'salt-pepper' }, outfit: 'flight-attendant' }],
    ['deniseOff', { seed: 301, name: 'Denise Carter', sex: 'f', age: 52, skin: 5, hair: { style: 'bob', color: 'salt-pepper' }, outfit: { preset: 'sweater-slacks', colors: { top: '#9a4b3c' } } }],
    ['marco', { seed: 401, name: 'Marco Reyes', sex: 'm', age: 41, skin: 4, hair: { style: 'buzz', color: 'dark-brown' }, facialHair: 'stubble', outfit: { preset: 'construction', colors: { top: '#30465f' }, extras: ['no-hardhat', 'vest'] } }],
    ['agent', { seed: 402, name: 'Ramp agent', sex: 'm', age: 27, skin: 3, hair: { style: 'crew', color: 'brown' }, outfit: { preset: 'construction', colors: { top: '#3a3f46' }, extras: ['vest'] }, detail: 'extra' }],
    ['gymmer', { seed: 501, name: 'Hotel guest', sex: 'f', age: 38, skin: 4, hair: { style: 'ponytail-high', color: 'brown' }, outfit: 'athletic', detail: 'extra' }],
    ['server', { seed: 502, name: 'Server', sex: 'm', age: 30, skin: 5, hair: { style: 'short', color: 'black' }, outfit: 'server-apron', detail: 'extra' }],
    ['walker', { seed: 503, name: 'Passerby', sex: 'f', age: 55, skin: 2, hair: { style: 'bob', color: 'gray' }, outfit: { preset: 'casual-dress', colors: { top: '#5b6f8c' } }, detail: 'extra' }],
  ];
  for (let i = 0; i < P.length; i++) { R.add(P[i][0], P[i][1]); if (i % 3 === 2) await tick(0.6 + 0.35 * i / P.length); }
  const cast = R.cast();

  // ---------------------------------------------------------------- staging: who stands where, per beat
  const g = n => scenes[n] && scenes[n].group;
  const put = (key, scene, x, z, yaw, base = 'idle', y = 0) => { if (g(scene)) return R.put(key, scene, g(scene), x, z, yaw, base, y); return null; };
  const look = (key, x, y, z) => { const e = R.people[key]; if (e) e.p.lookAt(V(x, y, z)); };
  const sitIn = (key, scene, chair, base = { pose: 'sit' }) => put(key, scene, chair[0], chair[1], chair[2], base);
  const L = {
    homeD(beat) {
      const H = refs.homeD, sp = H.spots, st = H.stations.kitchen.pos;
      if (beat === 'homecoming' || beat === 'ending') {
        const sp0 = H.stations.living.pos, at = (x, z) => faceTo(x, z, sp0[0], sp0[2]);
        put('nora', 'homeD', 0.62, 0.26, at(0.62, 0.26)); put('theo', 'homeD', -1.28, -0.7, at(-1.28, -0.7), 'wave'); put('ada', 'homeD', -1.79, -0.83, at(-1.79, -0.83));
        for (const k of ['nora', 'ada', 'theo']) look(k, sp0[0], 1.6, sp0[2]);
        return;
      }
      put('nora', 'homeD', sp.momCounter[0], sp.momCounter[1], 0.4, 'work-counter');
      sitIn('theo', 'homeD', sp.chairS, beat === 'theo' ? 'read' : { pose: 'sit' });
      sitIn('ada', 'homeD', sp.chairE);
      if (beat === 'early') { put('nora', 'homeD', 1.78, -0.51, faceTo(1.78, -0.51, 1.2, 1.4)); look('nora', 1.2, 1.6, 1.4); }
      look('ada', st[0], 1.5, st[2]);
    },
    homeN() {
      const H = refs.homeN, s = H.spots.sofa, lp = V(0, 0.55, 0.25);
      const sx = s ? s.pos[0] : 0, sz = s ? s.pos[2] : -1.5;
      put('nora', 'homeN', sx - 0.05, sz + 0.05, 0, { pose: 'sit' }); put('ada', 'homeN', sx + 0.6, sz + 0.05, -0.1, { pose: 'sit' }); put('theo', 'homeN', sx - 0.68, sz + 0.1, 0.15, { pose: 'sit' });
      for (const k of ['nora', 'ada', 'theo']) look(k, lp.x, lp.y + 0.2, lp.z);
    },
    ramp(beat) {
      const b = refs.ramp, L0 = b.latch.position;
      put('grace', 'ramp', -6.1, -14.0, faceTo(-6.1, -14.0, -8.2, -14.6));
      put('agent', 'ramp', -11.4, 3.6, faceTo(-11.4, 3.6, -13.2, 1.4), 'lift');
      b.setLatch(beat === 'boarding');
      if (beat === 'mx') put('marco', 'ramp', L0.x - 0.62, L0.z + 0.05, faceTo(L0.x - 0.62, L0.z + 0.05, L0.x, L0.z), 'work-counter');
      else put('marco', 'ramp', -4.4, 1.6, faceTo(-4.4, 1.6, -5.75, -0.25));
      if (beat === 'walkWing') put('grace', 'ramp', -9.8, -3.75, faceTo(-9.8, -3.75, -8.6, -5.6));
      if (beat === 'mx') put('grace', 'ramp', -9.83, -1.41, faceTo(-9.83, -1.41, -8.9, -3.4));
    },
    ckGate(beat) { cockpitCrew(beat, 'ckGate'); },
    ckRoll(beat) { cockpitCrew(beat, 'ckRoll'); },
    ckCruise(beat) { cockpitCrew(beat, 'ckCruise'); put('denise', 'ckCruise', 0.55, 1.0, faceTo(0.55, 1.0, -0.45, -0.1)); look('denise', -0.52, 1.2, 0.0); },
    ckApproach(beat) { cockpitCrew(beat, 'ckApproach'); },
    ckGust(beat) { cockpitCrew(beat, 'ckGust'); },
    hotel() { },
    hotelN() { },
    gym() { put('gymmer', 'gym', 0.75, -1.0, PI, 'walk', 0.215); },
    city() {
      put('graceOff', 'city', -4.85, -7.35, PI / 2, { pose: 'sit' }); put('deniseOff', 'city', -3.15, -7.35, -PI / 2, { pose: 'sit' });
      look('graceOff', -4.0, 1.5, -5.75); look('deniseOff', -4.0, 1.5, -5.75);
      put('server', 'city', -2.6, -6.4, -2.4); put('walker', 'city', 2.5, -5.0, -1.4, 'walk');
    },
    bistro() {
      const T = refs.bistro.T;
      put('graceOff', 'bistro', T.x - 0.38, T.z - 0.62, 0, { pose: 'sit' }); put('deniseOff', 'bistro', T.x + 0.38, T.z - 0.62, 0, { pose: 'sit' });
      look('graceOff', T.x, 1.15, T.z + 0.62); look('deniseOff', T.x, 1.15, T.z + 0.62);
      put('server', 'bistro', 0.6, 0.3, -2.0);
    },
  };
  function cockpitCrew(beat, scene) {
    // the first officer in the right seat; hands near the yoke while flying
    const flying = ['takeoff', 'approach', 'flare', 'gust', 'gustCheck', 'goAround', 'secondTry', 'flare2', 'pressOn'].includes(beat);
    put('grace', scene, 0.52, 0.12, PI, flying ? 'steer' : 'sit-idle', 0.0);
    look('grace', -0.52, 1.2, 0.0);
  }
  stage = (beat, sceneName) => {
    for (const e of R.list) if (e.scene === sceneName) R.hide(e.key);
    if (L[sceneName]) L[sceneName](beat || '');
  };
  return { scenes, refs, R, cast, stage: (b, s) => stage(b, s), ck, out };
}
void THREE;

// Maya Torres, 34, lead carpenter on Lot 14: from an empty lot to a framed house, and the life around it.
// Facts come from research/D-careers.md section 3 (BLS, OSHA, JLC, InterNACHI, IRC, NPCA, NAHB).
import * as THREE from '../../three.js';
import { progressBoard, tweens, faceTo, IN, T2, W4 } from './kit.js';
import { buildPeople } from './people.js';
import { buildHome } from './home.js';
import { buildStreet, buildGarage, buildBallfield, buildBackyard } from './leisure.js';
import { buildTrailer, buildSite, BUILD_ORDER, look, FOOT, FRONT, BACK, PIT_Y, DECK_Y } from './site.js';
import { makeTasks } from './tasks.js';
import { makeBeats } from './beats.js';

const PI = Math.PI;

export default {
  async build(ctx) {
    const prog = async f => { if (ctx.progress) ctx.progress(f); if (ctx.tick) await ctx.tick(); };
    const board = progressBoard(), tw = tweens();
    await prog(0.02);
    const homeAM = buildHome(ctx, { time: 'day', seed: 5 }); await prog(0.08);
    const homePM = buildHome(ctx, { time: 'dusk', seed: 5 }); await prog(0.14);
    const street = buildStreet(ctx); await prog(0.18);
    const trailer = buildTrailer(ctx, board); await prog(0.22);
    const site = buildSite(ctx, board); await prog(0.32);
    const garage = buildGarage(ctx); await prog(0.36);
    const field = buildBallfield(ctx); await prog(0.42);
    const yard = buildBackyard(ctx); await prog(0.46);
    const crowd = await buildPeople(ctx); await prog(0.88);
    const H = site.H;

    const S = { H, crowd, garage, field, trailer, tw, BUILD_ORDER, site, board, pouring: false, pourLive: 0 };
    const T = makeTasks(S);

    // ------------------------------------------------------------ where people stand, per beat
    const P = crowd.people, lot = site.group;
    const ex = H.ex, exU = ex.userData, house = exU.parts && exU.parts.house;
    const cabDoor = new THREE.Vector3(1.9, 0, 1.4);
    if (exU.stands && exU.stands.cabDoor) cabDoor.copy(exU.stands.cabDoor);
    lot.updateMatrixWorld(true); ex.updateMatrixWorld(true);
    const cabDoorW = ex.localToWorld(cabDoor.clone());
    const D = DECK_Y;
    const at = (x, z, tx, tz) => faceTo(x, z, tx, tz);
    const U = {   // user positions per station (for facing people toward the user)
      kitchen: [4.0, 0.75], table: [4.25, 0.95], bed: [-3.6, 0.55], living: [-1.0, 1.25],
      board: [0.1, -1.4], quiz: [0.05, 0.6], stake: [-6.6, 0.6], spot: [-5.0, 2.9], lunch: [-4.2, 3.6],
      pit: [-3.1, -4.6], deck: [2.6, -3.6], layout: [3.0, -3.0], hammer: [1.0, -1.9], raise: [1.2, -4.0], plumb: [4.3, -3.0],
      sDeck: [0.6, -3.2], front: [-2.6, -4.9], back: [0.8, -5.6], last: [0.5, -4.6], lawn: [3.2, 11.0],
    };
    const tu = (x, z, u) => at(x, z, U[u][0], U[u][1]);
    const PL = {
      wake: () => [['sam', homeAM.group, 5.4, -1.12, PI, 'cook-stir'], ['biscuit', homeAM.group, 3.55, -0.2, tu(3.55, -0.2, 'kitchen'), 'wag']],
      breakfast: () => [['sam', homeAM.group, 5.2, -1.05, tu(5.2, -1.05, 'table'), 'idle'], ['biscuit', homeAM.group, 3.5, 0.35, tu(3.5, 0.35, 'table'), 'sit-idle']],
      walk: () => { const q = ahead(street.stations.walk); const [bx, bz] = q(1.6, 0.35), [px, pz] = q(3.6, 1.3); return [['biscuit', street.group, bx, bz, faceTo(bx, bz, ...q(4, -2)), 'sniff'], ['pat', street.group, px, pz, faceTo(px, pz, ...q(0, 0)), 'wave']]; },
      sleepIn: () => [['sam', homeAM.group, -3.1, -1.15, tu(-3.1, -1.15, 'bed'), 'idle'], ['biscuit', homeAM.group, -4.35, 0.35, 1.4, 'lie-idle', 0.0]],
      trailer: () => [['dee', trailer.group, -0.8, -2.4, tu(-0.8, -2.4, 'board')], ['tommy', trailer.group, 1.05, -2.35, tu(1.05, -2.35, 'board')], ['earl', trailer.group, 1.2, -1.2, tu(1.2, -1.2, 'board')]],
      stake: () => [['tommy', lot, -6.75, -3.75, at(-6.75, -3.75, -6, -1.5), 'crouch-work'], ['dee', lot, -4.6, -0.2, tu(-4.6, -0.2, 'stake'), 'idle']],
      dig: () => [['earl', house || lot, 0.83, 0.62, 0, 'sit-idle', 0.32], ['tommy', lot, -2.4, 0.7, tu(-2.4, 0.7, 'spot'), 'idle']],
      cab: () => [['earl', lot, cabDoorW.x, cabDoorW.z, faceTo(cabDoorW.x, cabDoorW.z, H.cabEye.x, H.cabEye.z), 'idle']],
      lunch: () => [['dee', lot, -5.7, 5.7, tu(-5.7, 5.7, 'lunch'), 'idle'], ['tommy', lot, -6.9, 5.4, tu(-6.9, 5.4, 'lunch'), 'idle'], ['earl', lot, -4.5, 6.3, tu(-4.5, 6.3, 'lunch'), 'idle']],
      pour: () => [['rosa', lot, -1.2, -3.6, tu(-1.2, -3.6, 'pit'), 'idle', PIT_Y], ['tommy', lot, -5.4, -3.2, tu(-5.4, -3.2, 'pit'), 'idle', PIT_Y]],
      frame: () => [['dee', lot, 3.7, -5.6, tu(3.7, -5.6, 'deck'), 'idle', D], ['tommy', lot, 1.8, -5.9, tu(1.8, -5.9, 'deck'), 'idle', D]],
      layout: () => [['tommy', lot, 4.9, -1.85, tu(4.9, -1.85, 'layout'), 'crouch-work', D], ['dee', lot, 4.0, -5.6, tu(4.0, -5.6, 'layout'), 'idle', D]],
      hammer: () => [['dee', lot, 2.9, -3.45, tu(2.9, -3.45, 'hammer'), 'idle', D], ['tommy', lot, 4.3, -5.4, at(4.3, -5.4, 3.5, -5.4), 'crouch-work', D]],
      raise: () => [['dee', lot, 3.15, -2.85, at(3.15, -2.85, 6, -2.85), 'crouch-work', D], ['tommy', lot, 3.15, -5.3, at(3.15, -5.3, 6, -5.3), 'crouch-work', D]],
      plumb: () => [['tommy', lot, 5.35, -4.6, at(5.35, -4.6, 5.9, -4.6), 'idle', D], ['dee', lot, 4.6, -1.95, tu(4.6, -1.95, 'plumb'), 'idle', D]],
      quiz: () => [['tommy', trailer.group, 0.35, -1.35, tu(0.35, -1.35, 'quiz'), 'idle'], ['dee', trailer.group, -1.25, -0.45, tu(-1.25, -0.45, 'quiz'), 'idle']],
      garage: () => [['biscuit', garage.group, garage.dogSpot[0], garage.dogSpot[1], 0.6, 'lie-idle']],
      softball: () => [['pat', field.group, 0, -14.6, 0, 'idle', 0.12], ['jo', field.group, 4.6, 2.9, tu2(4.6, 2.9), 'cheer'], ['luis', field.group, 5.6, 2.3, tu2(5.6, 2.3), 'idle'], ['dee~off', field.group, 3.8, 3.6, tu2(3.8, 3.6), 'idle']],
      softball2: () => [['jo', -1.15, 'sit-idle'], ['luis', -0.38, 'sit-idle'], ['dee~off', 0.4, 'sit-idle'], ['pat', 1.17, 'sit-idle']].map(([id, t, clip]) => [id, field.group, 6.5 + t * 0.707, 2.2 + t * 0.707, -PI / 4, clip, 0.06]),
      dinner: () => [['sam', homePM.group, 5.2, -1.05, tu(5.2, -1.05, 'table'), 'idle'], ['biscuit', homePM.group, 3.45, 0.3, 1.2, 'lie-idle']],
      night: () => [['sam', homePM.group, 0.9, -0.15, tu(0.9, -0.15, 'living'), 'idle'], ['biscuit', homePM.group, 0.95, 1.45, -1.9, 'lie-idle']],
      crewNight: () => {
        const p = yard.patio, q = ahead(yard.stations.patio);
        const who = [['dee~off', 2.0, -1.0, 'wave'], ['tommy~off', 2.3, 0.3, 'idle'], ['earl~off', 2.0, 1.3, 'idle']];
        return who.map(([id, f, r, clip]) => { const [x, z] = q(f, r); return [id, yard.group, x, z, faceTo(x, z, p[0], p[2]), clip]; });
      },
      sleep: () => [['biscuit', homePM.group, -4.35, 0.35, 1.4, 'sleep']],
      day2: () => [['sam', homeAM.group, 5.2, -1.05, tu(5.2, -1.05, 'kitchen'), 'idle'], ['biscuit', homeAM.group, 3.55, -0.2, tu(3.55, -0.2, 'kitchen'), 'sit-idle']],
      brief: () => [['dee', lot, -0.6, -5.2, tu(-0.6, -5.2, 'sDeck'), 'idle', D], ['tommy', lot, 1.7, -5.4, tu(1.7, -5.4, 'sDeck'), 'idle', D], ['earl', lot, 2.6, -4.2, tu(2.6, -4.2, 'sDeck'), 'idle', D]],
      prewalk: () => [['tommy', lot, -3.6, -2.2, at(-3.6, -2.2, -3.155, -1.5), 'work-counter', D], ['dee', lot, -1.0, -3.6, tu(-1.0, -3.6, 'front'), 'idle', D]],
      stage: () => [['dee', lot, -2.2, -7.4, tu(-2.2, -7.4, 'last'), 'crouch-work', D], ['tommy', lot, 2.8, -7.4, tu(2.8, -7.4, 'last'), 'crouch-work', D], ['earl', lot, 1.9, -6.6, tu(1.9, -6.6, 'last'), 'idle', D]],
      tarp: () => [['tommy', lot, -2.4, -5.3, at(-2.4, -5.3, -1.6, -6.0), 'crouch-work', D], ['earl', lot, -0.6, -5.4, at(-0.6, -5.4, -1.6, -6.0), 'idle', D]],
      ruth: () => [['ruth', lot, -1.85, -3.3, tu(-1.85, -3.3, 'front'), 'write-board', D], ['dee', lot, -4.6, -4.2, tu(-4.6, -4.2, 'front'), 'idle', D]],
      ruthBack: () => [['ruth', lot, -0.3, -6.9, tu(-0.3, -6.9, 'back'), 'write-board', D], ['dee', lot, 2.4, -6.6, tu(2.4, -6.6, 'back'), 'idle', D]],
      last: () => [['dee', lot, -2.7, -7.55, PI, 'lift', D], ['tommy', lot, 1.4, -7.55, PI, 'lift', D], ['earl', lot, -1.3, -7.55, PI, 'lift', D], ['ruth', lot, -3.9, -4.2, tu(-3.9, -4.2, 'last'), 'idle', D]],
      weather: () => [['dee', lot, -1.8, -6.0, tu(-1.8, -6.0, 'sDeck'), 'idle', D], ['tommy', lot, 2.0, -5.0, tu(2.0, -5.0, 'sDeck'), 'idle', D], ['earl', lot, 0.8, -6.6, tu(0.8, -6.6, 'sDeck'), 'idle', D]],
      andre: () => [['andre', lot, 0.9, -5.2, tu(0.9, -5.2, 'sDeck'), 'wave', D], ['dee', lot, -1.8, -6.0, tu(-1.8, -6.0, 'sDeck'), 'idle', D], ['tommy', lot, 2.3, -6.5, tu(2.3, -6.5, 'sDeck'), 'idle', D]],
      home2: () => [['sam', homePM.group, 0.9, -0.15, tu(0.9, -0.15, 'living'), 'idle'], ['biscuit', homePM.group, 0.1, 0.55, tu(0.1, 0.55, 'living'), 'wag']],
      epilogue: () => [['kim', lot, 1.2, 5.6, tu(1.2, 5.6, 'lawn'), 'wave'], ['ben', lot, 2.0, 5.9, tu(2.0, 5.9, 'lawn'), 'idle'], ['dee~off', lot, 5.0, 8.2, tu(5.0, 8.2, 'lawn'), 'idle'], ['tommy~off', lot, 5.8, 8.9, tu(5.8, 8.9, 'lawn'), 'idle'], ['earl~off', lot, 1.2, 8.4, tu(1.2, 8.4, 'lawn'), 'idle'], ['sam', lot, 4.3, 12.0, tu(4.3, 12.0, 'lawn'), 'idle'], ['biscuit', lot, 3.6, 12.3, -2.0, 'sit-idle']],
    };
    // a point f meters ahead of a station and r meters to its right (scene space)
    function ahead(stn) { const y = stn.yaw, fx = -Math.sin(y), fz = -Math.cos(y), rx = Math.cos(y), rz = -Math.sin(y); return (f, r) => [stn.pos[0] + fx * f + rx * r, stn.pos[2] + fz * f + rz * r]; }
    function tu2(x, z) { return faceTo(x, z, 0.55, 0.35); }
    let placed = null;
    const place = key => { const f = PL[key]; if (!f || placed === key) return; placed = key; crowd.stage(f()); };

    // ------------------------------------------------------------ scenes
    const scenes = {};
    const def = (name, b, o = {}) => {
      scenes[name] = {
        group: b.group, stations: o.stations || b.stations, light: o.light || b.light, background: o.background || b.background, fog: o.fog || b.fog, ambience: o.ambience,
        update(dt, t) { tw.update(dt); crowd.update(dt, t); if (b.update) b.update(dt, t); if (o.update) o.update(dt, t); },
        onEnter() { placed = null; if (o.onEnter) o.onEnter(); const id = ctx.state && ctx.state.beat; if (id && B[id] && B[id].crew) place(B[id].crew); },
      };
    };
    const st = (x, y, z, tx, tz, pitch = -0.2) => ({ pos: [x, y, z], yaw: look(x, z, tx, tz), pitch });
    def('homeAM', homeAM, { ambience: 'house-morning', stations: { kitchen: homeAM.stations.kitchen, table: homeAM.stations.table, bed: homeAM.stations.bed, living: homeAM.stations.living } });
    def('homePM', homePM, { ambience: 'house-evening', stations: { table: homePM.stations.table, living: homePM.stations.living, bed: homePM.stations.bed, kitchen: homePM.stations.kitchen } });
    def('street', street, { ambience: 'outdoors-day' });
    def('trailer', trailer, { ambience: 'construction', stations: { board: trailer.stations.board, table: trailer.stations.table } });
    def('garage', garage, { ambience: 'workshop' });
    def('ballfield', field, { ambience: 'crowd-murmur' });
    def('backyard', yard, { ambience: 'outdoors-night' });
    const lotDef = (name, stage, stations, o = {}) => {
      const sky = site.skyFor(stage, o.time);
      def(name, { group: lot, update: site.update }, {
        stations, light: sky.light, background: sky.background, fog: sky.fog, ambience: o.ambience || 'construction',
        onEnter() { site.setStage(stage, o.time); if (o.onEnter) o.onEnter(); },
        update: o.update,
      });
    };
    const eye = H.cabEye;
    lotDef('lotStake', 'stake', { stake: st(-6.6, 0, 0.6, -5.0, -2.6, -0.3) });
    lotDef('lotDig', 'dig', {
      spot: st(-5.0, 0, 2.9, -5.0, -1.0, -0.42), cab: { pos: [eye.x, eye.y - 1.6, eye.z], yaw: 0, pitch: -0.55 }, lunch: st(-4.2, 0, 3.6, -5.9, 5.8, -0.08),
    }, { onEnter() { exU.setSwing && exU.setSwing(0); H.digPose(0); H.setDug(0); } });
    lotDef('lotPour', 'pour', { pit: st(-3.1, PIT_Y, -4.6, -3.1, -1.6, -0.35) }, {
      onEnter() { exU.setSwing && exU.setSwing(0); H.mx.userData.setDrumSpin && H.mx.userData.setDrumSpin(3); H.mx.userData.setChute && H.mx.userData.setChute(0, 0.75, 1); },
      update() { if (S.pouring) { H.stream.visible = S.pourLive > 0; if (S.pourLive > 0) S.pourLive--; } },
    });
    lotDef('lotFrame', 'frame', {
      deck: st(2.6, D, -3.6, 2.8, -6.8, -0.18), layout: st(3.0, D, -3.0, 6.0, -3.0, -0.5), hammer: st(1.0, D, -1.9, 3.44, -2.4, -0.5),
      raise: st(1.2, D, -4.0, 5.9, -4.0, -0.22), plumb: st(4.3, D, -3.0, 5.89, -1.61, -0.25),
    });
    lotDef('lotStorm', 'storm', {
      sDeck: st(0.6, D, -3.2, -0.2, -6.5, -0.15), front: st(-2.6, D, -4.9, -2.6, -1.5, -0.12), back: st(0.8, D, -5.6, 0.5, -8.4, -0.45), last: st(0.5, D, -4.6, 0.0, -9.5, -0.2),
    }, { time: 'overcast', ambience: 'wind' });
    lotDef('lotRain', 'storm', { sDeck: st(0.6, D, -3.2, -0.2, -6.5, -0.15) }, {
      time: 'storm', ambience: 'rain',
      onEnter() { H.rain.group.visible = true; H.rain.setIntensity(0.8); H.back.setRaise(1); H.topFix.visible = true; H.frontBad.visible = false; H.frontGood.visible = true; H.proxyOn(false); },
    });
    lotDef('lotDone', 'done', { lawn: st(3.2, 0, 11.0, 0.0, -4.0, -0.05) }, { time: 'golden', ambience: 'outdoors-day' });

    // ------------------------------------------------------------ beats
    const env = { ctx, S, T, H, board, tw, crowd, place, trailer, garage, field, site };
    const B = makeBeats(env);
    for (const [id, b] of Object.entries(B)) {
      const inner = b.onEnter;
      b.onEnter = (c, s) => { if (b.crew) place(b.crew); if (inner) inner(c, s); };
      void id;
    }
    await prog(1);

    return {
      scenes, start: 'wake', beats: B, cast: crowd.cast,
      report: {
        title: s => (s && s.flags && s.flags.lateNight ? 'Lead carpenter, crew first' : 'Lead carpenter, Lot 14'),
        closing: s => closing(s),
      },
    };
  },
};

function closing(s) {
  const f = (s && s.flags) || {}, m = (s && s.meters) || {}, sc = (s && s.scores) || {};
  const raised = (sc.last ?? 0.7) >= 0.55;
  const work = raised ? 'The last wall went up straight before the rain, and Ruth signed the framing.' : 'The last wall fought you in the wind, but it stood, and Ruth signed the framing.';
  const life = f.dinner ? 'You kept your Monday dinner with Sam, and you carried that calm into the storm.'
    : f.softball ? 'You found time to swing a bat with friends, and the crew still talks about that hit.'
      : f.garage ? 'A pine bone sign now hangs over Biscuit\'s bed, cut the same evening you framed your first wall of the job.'
        : 'You gave the week everything you had.';
  const crew = f.lateNight ? ' Late nights with the crew cost you some sleep, and bought a crew that shows up for each other.'
    : (m.energy ?? 5) >= 6 ? ' You slept, you showed up sharp, and it showed in your work.' : '';
  return `${work} ${life}${crew}`;
}
export { IN, T2, W4, FOOT, FRONT, BACK };

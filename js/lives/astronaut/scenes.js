// Builds every scene of the astronaut life, the crew and family, and where they float for each beat.
import * as THREE from '../../three.js';
import { earthFromOrbit } from '../../kit/outdoor.js';
import { makeRegistry, V } from './common.js';
import { buildNode, buildLab, buildAirlock } from './scene-inside.js';
import { buildCupola, buildEva } from './scene-outside.js';

const PI = Math.PI;

export async function buildAll(ctx) {
  const R = makeRegistry(ctx);
  const scenes = {}, refs = {};
  const tick = async f => { if (ctx.progress) ctx.progress(f); if (ctx.tick) await ctx.tick(); };
  const def = (name, b, extra = {}) => {
    scenes[name] = {
      group: b.group, stations: b.stations, light: b.light, background: b.background, fog: null, ambience: extra.ambience || 'space-hum',
      update(dt, t) { R.tick(name, dt, t); if (b.update) b.update(dt, t); if (extra.update) extra.update(dt, t); },
      onEnter() { stage(ctx.state && ctx.state.beat, name); },
    };
    refs[name] = b;
  };

  // ---------------------------------------------------------------- scenes
  def('node', buildNode()); await tick(0.08);
  def('nodeN', buildNode({ night: true })); await tick(0.15);
  def('lab', buildLab()); await tick(0.24);
  const air = buildAirlock();
  // what shows through the outer hatch once it opens: the Earth below and the stars
  const view = earthFromOrbit({ seed: 5, altitude: 40, sunAz: 200, sunEl: 25, speed: 0.4 });
  view.group.position.set(0, 1.6, 0.3); view.group.rotation.x = -0.5; air.group.add(view.group);
  air.update = dt => { if (air.outer.open > 0.01) view.update(dt); };
  def('airlock', air); await tick(0.3);
  def('cupola', buildCupola()); await tick(0.42);
  def('cupolaN', buildCupola({ night: true })); await tick(0.52);
  def('eva', buildEva(), { ambience: 'space-hum' }); await tick(0.62);

  // ---------------------------------------------------------------- people (all built now, never during play)
  const IVA = 'astronaut-iva', EVA = 'astronaut-eva';
  const P = [
    ['ben', { seed: 201, name: 'Ben Kowalski', sex: 'm', age: 39, skin: 2, hair: { style: 'crew', color: 'light-brown' }, outfit: IVA }],
    ['benE', { seed: 201, name: 'Ben Kowalski', sex: 'm', age: 39, skin: 2, hair: { style: 'crew', color: 'light-brown' }, outfit: EVA }],
    ['priya', { seed: 202, name: 'Priya Raman', sex: 'f', age: 36, skin: 5, hair: { style: 'bun', color: 'black' }, outfit: IVA }],
    ['kofi', { seed: 203, name: 'Kofi Mensah', sex: 'm', age: 46, skin: 7, hair: { style: 'buzz', color: 'black' }, facialHair: 'beard', outfit: IVA }],
    ['mateo', { seed: 101, name: 'Mateo Alvarez', sex: 'm', age: 45, skin: 4, hair: { style: 'short', color: 'black' }, outfit: { preset: 'sweater-slacks', colors: { top: '#6a4a3a' } }, detail: 'extra', expression: 'smile' }],
    ['lucia', { seed: 102, name: 'Lucía Alvarez', sex: 'f', age: 12, skin: 4, hair: { style: 'ponytail', color: 'dark-brown' }, outfit: { preset: 'casual-hoodie', colors: { top: '#5a7aa8' } }, detail: 'extra', expression: 'smile' }],
    ['gabe', { seed: 103, name: 'Gabe Alvarez', sex: 'm', age: 8, skin: 4, hair: { style: 'child-mop', color: 'black' }, outfit: { preset: 'casual-tee-jeans', colors: { top: '#d9a03a' } }, detail: 'extra', expression: 'smile' }],
  ];
  for (let i = 0; i < P.length; i++) { R.add(P[i][0], P[i][1]); if (i % 2 === 1) await tick(0.66 + 0.3 * i / P.length); }
  for (const k of ['mateo', 'lucia', 'gabe']) R.people[k].p.group.scale.setScalar(0.4);
  const cast = R.cast();

  // ---------------------------------------------------------------- staging: who floats where, per beat
  const put = (key, scene, x, y, z, yaw, base = 'float', tilt = 0) => { const b = refs[scene]; if (b) R.put(key, scene, b.group, x, y, z, yaw, base, tilt); };
  const face = (key, x, y, z) => { const e = R.people[key]; if (e) e.p.lookAt(V(x, y, z)); };
  const family = (scene, on, poses = {}) => {
    const sc = refs[scene].screen, sp = sc.userData.spots;
    sc.userData.off.visible = !on; sc.userData.overlay.visible = on;
    for (const k of ['mateo', 'lucia', 'gabe']) {
      if (!on) { R.hide(k); continue; }
      const e = R.people[k]; sc.add(e.p.group); e.scene = scene; e.p.group.visible = true;
      e.p.group.position.set(...sp[k]); e.p.group.rotation.set(0, 0, 0); e.base = poses[k] || (k === 'mateo' ? { pose: 'sit' } : 'idle'); e.p.lookAt(null); R.restore(e);
    }
  };
  const FY = -0.12;   // float height in a 2.2 m module: heads stay clear of the ceiling
  const L = {
    node(beat) {
      const N = refs.node;
      family('node', beat === 'wake' || beat === 'callMorning' || beat === 'day2');
      if (beat === 'breakfast' || beat === 'fruit' || beat === 'social' || beat === 'evening' || beat === 'ending') {
        put('priya', 'node', -0.78, FY, 2.3, PI - 0.45);
        put('kofi', 'node', 0.8, FY + 0.05, 2.4, PI + 0.5);
        put('ben', 'node', 0.08, FY + 0.06, 3.05, PI + 0.05);
      } else if (beat === 'wake') {
        put('ben', 'node', 0.15, FY, -0.9, 3.0);
        face('ben', 0.3, 1.6, -2.0);
      }
      void N;
    },
    nodeN(beat) {
      if (beat === 'movie') {
        put('priya', 'nodeN', -0.78, FY, 2.25, PI - 0.5);
        put('kofi', 'nodeN', 0.8, FY + 0.06, 2.35, PI + 0.5);
        put('ben', 'nodeN', 0.1, FY + 0.1, 3.05, PI);
      }
      refs.nodeN.screen.userData.off.visible = true; refs.nodeN.screen.userData.overlay.visible = false;
    },
    lab(beat) {
      const B = refs.lab;
      B.marks.position.z = 1.55;
      if (beat === 'dpc' || beat === 'review') {
        if (beat === 'dpc') {
          put('priya', 'lab', -0.5, FY, -0.35, PI * 0.12);
          put('kofi', 'lab', 0.45, FY + 0.05, -0.95, -PI * 0.15);
          put('ben', 'lab', -0.5, FY - 0.03, -1.55, PI * 0.05);
        }
      } else if (beat === 'exercise') {
        put('priya', 'lab', -0.25, FY, -1.75, -PI / 2 - 0.3);
        put('ben', 'lab', 0.3, FY + 0.05, -2.6, PI * 0.1);
      } else if (beat === 'plants' || beat === 'helpPriya') {
        put('priya', 'lab', -0.92, FY, -2.25, 0.62);
      }
    },
    airlock(beat) {
      const A = refs.airlock;
      const worn = beat === 'checks' || beat === 'ingress';
      for (const k in A.P) A.P[k].visible = !worn;
      if (beat !== 'checks') A.outer.setOpen(0);
      if (beat === 'rehearse') {
        put('ben', 'airlock', -0.5, FY - 0.15, -0.1, 0.35);
      } else if (beat === 'suitup') {
        put('priya', 'airlock', 0.72, FY, -0.1, -0.47);
      } else if (beat === 'checks') {
        put('benE', 'airlock', 0.6, FY - 0.05, -1.4, -0.3);
      } else if (beat === 'ingress') {
        put('benE', 'airlock', 0.62, FY - 0.05, -1.45, -0.3);
      }
    },
    cupola(beat) {
      const C = refs.cupola;
      const evening = beat === 'photo1' || beat === 'photo2';
      C.ship.visible = !evening; C.feats.visible = evening; C.finder.visible = beat === 'photo2'; C.cam.visible = evening;
      C.S.scroll = !evening;
      if (beat === 'arrival') { C.S.setArrive(0); C.armTo(C.parkTip, V(0.3, -1, -0.2).normalize()); }
      else if (beat === 'capture') { C.S.setArrive(1); C.armTo(C.parkTip, V(0.3, -1, -0.2).normalize()); }
      else if (beat === 'grapple') { C.S.setArrive(1); C.armTo(C.preGrapple); }
      else if (evening) C.armTo(C.parkTip, V(0.3, -1, -0.2).normalize());
      if (!evening) put('kofi', 'cupola', -1.02, FY - 0.05, 0.75, PI * 0.78);
    },
    cupolaN(beat) {
      refs.cupolaN.S.setSunrise(0);
      refs.cupolaN.armTo(refs.cupolaN.parkTip, V(0.3, -1, -0.2).normalize());
      void beat;
    },
    eva(beat) {
      const E = refs.eva;
      if (beat === 'exit') {
        E.ext.userData.setUnit(0); E.placeNew(E.newFrom); E.armToUnit();
        E.tool.position.copy(E.toolHome); E.hook.position.copy(E.hookHome); E.conn.position.y = 0.25; E.conn.rotation.set(0, 0, 0);
        const h = E.hatchStand; put('benE', 'eva', h.x + 0.2, h.y - 0.25, h.z - 0.9, 0.48, 'float', 0.1);
      } else if (beat === 'remove' || beat === 'swap') {
        const w = E.ws; put('benE', 'eva', w.x - 2.0, w.y - 1.0, w.z + 1.0, PI * 0.62, 'float', 0.12);
      } else if (beat === 'earth') {
        const w = E.ws; put('benE', 'eva', w.x + 1.0, w.y - 0.45, w.z + 2.1, -2.68, 'float', 0.1);
      }
    },
  };
  function stage(beat, sceneName) {
    for (const e of R.list) if (e.scene === sceneName) R.hide(e.key);
    if (L[sceneName]) L[sceneName](beat || '');
  }
  void THREE;
  return { scenes, refs, R, cast, stage };
}

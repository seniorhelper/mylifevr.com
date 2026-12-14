// Andre Williams, 27, journeyman electrician: a dead circuit in a customer's garage, rough-in on a new house,
// and the rough inspection, with the life around it (Tasha, his brother Jalen, the guys at the court, night class).
// Facts come from research/D-careers.md section 11 (BLS, OSHA, Fine Homebuilding).
import { buildAll } from './scenes.js';
import { makeTasks } from './tasks.js';
import { makeBeats, closing } from './beats.js';

export default {
  async build(ctx) {
    const W = await buildAll(ctx);
    const getState = () => ctx.state;
    const T = makeTasks(W.refs, getState);
    const B = makeBeats({ ctx, T, refs: W.refs });

    // every beat restages its scene (people and the props' state), so any beat can be entered cold
    let scene = null;
    for (const [id, b] of Object.entries(B)) {
      if (b.scene) scene = b.scene;
      const sceneName = b.scene || scene;
      b._scene = sceneName;
    }
    // scene follows the story's flow, not the insertion order: resolve each beat's scene by walking from start
    const sceneOf = {};
    const walk = (id, sc, seen) => {
      const b = B[id]; if (!b || seen.has(id)) return; seen.add(id);
      const here = b.scene || sc; if (!sceneOf[id]) sceneOf[id] = here;
      const nexts = [];
      if (typeof b.next === 'string') nexts.push(b.next);
      if (b.choice) for (const o of b.choice.options) if (o.next) nexts.push(o.next);
      if (typeof b.next === 'function') for (const f of [{ lateNight: true }, {}]) for (const e of [2, 8]) { try { nexts.push(b.next({ flags: f, meters: { energy: e, skill: 3, bonds: 5, joy: 5 } })); } catch { /* */ } }
      for (const n of nexts) walk(n, here, seen);
    };
    walk('wake', 'aptAM', new Set());
    for (const [id, b] of Object.entries(B)) {
      const sn = sceneOf[id] || b._scene;
      delete b._scene;
      const inner = b.onEnter;
      b.onEnter = (c, s) => { W.stage(id, sn); if (inner) inner(c, s); };
    }
    if (ctx.progress) ctx.progress(1);

    return {
      scenes: W.scenes, start: 'wake', beats: B, cast: W.cast,
      report: {
        title: s => (s && s.flags && s.flags.nightClass ? 'Journeyman, on the way to master' : 'Journeyman electrician, Brightline Electric'),
        closing: s => closing(s),
      },
    };
  },
};

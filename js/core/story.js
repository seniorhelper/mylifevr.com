// Story runner: executes a life's beats one at a time, keeps the run state (meters, flags, scores, traits),
// and ends gracefully (to the Life Report) when a beat points at something that does not exist.
import * as THREE from '../three.js';
import { ABORT } from './ui.js';
import { starsFor } from './tasks.js';

export const METERS = ['energy', 'skill', 'bonds', 'joy'];
export const TRAITS = ['hands', 'people', 'focus', 'calm'];
export const START_METERS = { energy: 6, skill: 3, bonds: 5, joy: 5 };
const STOP = Symbol('story-stop');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const _head = new THREE.Vector3();

export class StoryError extends Error { constructor(msg) { super(msg); this.name = 'StoryError'; } }

export function newState() {
  return {
    meters: Object.assign({}, START_METERS), flags: {}, learned: [], facts: [], scores: {}, tasks: [],
    traits: { hands: 0, people: 0, focus: 0, calm: 0 }, choices: [], path: [],
    day: 0, time: '', place: '', beat: null, error: null
  };
}

/** Static checks on a built life. Returns { errors: [string], warnings: [string], targets: Map(beatId -> [nextIds]) }. */
export function validateLife(built) {
  const errors = [], warnings = [], targets = new Map();
  if (!built || typeof built !== 'object') return { errors: ['build() did not return an object'], warnings, targets };
  const { scenes, beats, start } = built;
  if (!scenes || typeof scenes !== 'object' || !Object.keys(scenes).length) errors.push('no scenes');
  if (!beats || typeof beats !== 'object' || !Object.keys(beats).length) errors.push('no beats');
  if (errors.length) return { errors, warnings, targets };
  if (!start || !beats[start]) errors.push(`start beat "${start}" does not exist`);
  for (const [name, s] of Object.entries(scenes)) {
    if (!s || !s.group || !s.group.isObject3D) errors.push(`scene "${name}" has no group (Object3D)`);
    if (!s || !s.stations || !Object.keys(s.stations).length) warnings.push(`scene "${name}" has no stations`);
    else for (const [sn, st] of Object.entries(s.stations)) if (!st || !Array.isArray(st.pos) || st.pos.length !== 3 || !st.pos.every(Number.isFinite)) errors.push(`scene "${name}" station "${sn}" needs pos: [x, y, z]`);
  }
  // collect flags that can ever be set, to probe function-valued `next`
  const flagNames = new Set();
  for (const b of Object.values(beats)) {
    if (!b) continue;
    for (const k of Object.keys(b.set || {})) flagNames.add(k);
    for (const o of (b.choice && b.choice.options) || []) for (const k of Object.keys((o && o.set) || {})) flagNames.add(k);
  }
  const flags = [...flagNames].slice(0, 10);
  const probe = fn => {
    const out = new Set();
    const combos = Math.min(1 << flags.length, 256);
    for (let m = 0; m < combos; m++) for (const lv of [0, 5, 10]) {
      const st = newState();
      flags.forEach((f, i) => { st.flags[f] = !!(m & (1 << i)); });
      for (const k of METERS) st.meters[k] = lv;
      try { const r = fn(st); if (typeof r === 'string') out.add(r); } catch { /* reported at run time */ }
    }
    return [...out];
  };
  for (const [id, b] of Object.entries(beats)) {
    const t = [];
    if (!b || typeof b !== 'object') { errors.push(`beat "${id}" is not an object`); targets.set(id, t); continue; }
    if (b.scene && !scenes[b.scene]) errors.push(`beat "${id}": scene "${b.scene}" does not exist`);
    if (b.station) {
      const inScene = b.scene ? scenes[b.scene] && scenes[b.scene].stations && scenes[b.scene].stations[b.station]
        : Object.values(scenes).some(s => s && s.stations && s.stations[b.station]);
      if (!inScene) errors.push(`beat "${id}": station "${b.station}" does not exist${b.scene ? ` in scene "${b.scene}"` : ''}`);
    }
    if (b.task !== undefined && typeof b.task !== 'function') errors.push(`beat "${id}": task must be a function (ctx) => Task`);
    for (const line of b.say || []) if (!line || typeof line.text !== 'string') errors.push(`beat "${id}": every say line needs text`);
    if (b.fact && (!b.fact.id || !b.fact.text)) errors.push(`beat "${id}": fact needs id and text`);
    const add = (n, what) => {
      if (typeof n === 'string') { t.push(n); if (!beats[n]) errors.push(`beat "${id}": ${what} "${n}" does not exist`); }
      else if (typeof n === 'function') for (const r of probe(n)) { t.push(r); if (!beats[r]) errors.push(`beat "${id}": ${what} function can return "${r}", which does not exist`); }
    };
    let optionsAllHaveNext = false;
    if (b.choice) {
      const opts = b.choice.options;
      if (!Array.isArray(opts) || opts.length < 2 || opts.length > 4) errors.push(`beat "${id}": a choice needs 2 to 4 options`);
      else { optionsAllHaveNext = opts.every(o => o && o.next !== undefined); opts.forEach((o, i) => { if (!o || !o.label) errors.push(`beat "${id}": choice option ${i} needs a label`); else add(o.next, `choice option ${i} next`); }); }
    }
    add(b.next, 'next');
    if (!b.end && b.next === undefined && !optionsAllHaveNext) errors.push(`beat "${id}": no way forward (no next, not an end, and not every choice option has a next)`);
    targets.set(id, t);
  }
  // reachability from start
  if (start && beats[start]) {
    const seen = new Set([start]), q = [start];
    while (q.length) for (const n of targets.get(q.pop()) || []) if (beats[n] && !seen.has(n)) { seen.add(n); q.push(n); }
    for (const id of Object.keys(beats)) if (!seen.has(id)) errors.push(`beat "${id}" can never be reached from "${start}"`);
    if (![...seen].some(id => beats[id] && beats[id].end)) errors.push('no reachable beat has end: true');
  }
  for (const [name, a] of Object.entries(built.cast || {})) if (!a) warnings.push(`cast member "${name}" is empty`);
  return { errors, warnings, targets };
}

export class Story {
  constructor(app) {
    this.app = app;
    this.state = newState();
    this.built = null; this.meta = null;
    this.running = false; this.token = 0; this.jump = null;
    this.sceneName = null; this.stationName = null;
    this.task = null;          // { task, resolve, id }
    this.phase = '';           // what the current beat is waiting on (QA)
  }

  firstName() {
    const p = (this.meta && (this.meta.first || this.meta.person)) || '';
    return String(p).replace(/^(Dr\.|Captain|Commander|Mr\.|Ms\.|Mrs\.)\s+/i, '').split(' ')[0] || 'You';
  }

  _guard(token) { if (token !== this.token || !this.running) throw STOP; }
  _fail(msg) { throw new StoryError(msg); }

  applyEffects(effects) {
    if (!effects) return null;
    const m = this.state.meters, d = {};
    for (const k of METERS) if (Number.isFinite(effects[k]) && effects[k] !== 0) { const before = m[k]; m[k] = clamp(m[k] + effects[k], 0, 10); d[k] = Math.round((m[k] - before) * 10) / 10; }
    this.pushHud();
    return d;
  }
  applyTraits(traits, scale = 1) { if (traits) for (const k of TRAITS) if (Number.isFinite(traits[k])) this.state.traits[k] = Math.max(0, this.state.traits[k] + traits[k] * scale); }
  pushHud() { const s = this.state; this.app.ui.setHud({ day: s.day, time: s.time, place: s.place, meters: s.meters, show: true }); }

  /** Run a built life from its start beat (or `from`). Resolves with { state, score, stars, error }. */
  async run(meta, built, { from } = {}) {
    const app = this.app;
    this.meta = meta; this.built = built; this.state = newState();
    this.running = true; this.sceneName = null; this.stationName = null; this.jump = null;
    let token = ++this.token;
    let id = from || built.start;
    this.pushHud();
    while (id) {
      try {
        id = await this.runBeat(id, token);
      } catch (e) {
        this._cleanupBeat();
        if (e === STOP) {
          if (this.jump && this.running) { id = this.jump; this.jump = null; token = this.token; continue; }
          break;
        }
        const msg = e instanceof StoryError ? e.message : `Beat "${this.state.beat}" failed: ${e && e.message}`;
        app.reportError(e instanceof StoryError ? e : new Error(msg, { cause: e }), 'story');
        this.state.error = msg;
        break;
      }
    }
    const stopped = !this.running;
    this.running = false; this.phase = '';
    app.ui.setHud({ show: false });
    const scores = Object.values(this.state.scores);
    const score = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0.6;
    return { lifeId: meta.id, state: this.state, score, stars: starsFor(score), error: this.state.error, stopped };
  }

  /** Stop the current run (the pending run() promise resolves with stopped: true). */
  stop() { if (!this.running) return; this.running = false; this.token++; this._abortWaits(); }
  /** Jump to a beat (QA and "start over"). */
  goBeat(id) {
    if (!this.running) return false;
    this.jump = id; this.token++; this._abortWaits();
    return true;
  }
  _abortWaits() {
    this.app.ui.closeAll();
    if (this.task) { const t = this.task; this.task = null; t.resolve(null); }
  }
  _cleanupBeat() {
    const app = this.app;
    if (this.task) { const t = this.task; this.task = null; try { t.task.dispose(); } catch (e) { app.reportError(e, 'task dispose'); } }
    app.interact.clear(this._scope); app.interact.scope = 'global';
    app.ui.prompt(null); app.ui.progress(null);
    if (app.carry.holding) app.carry.drop();
  }

  async runBeat(id, token) {
    const app = this.app, ui = app.ui, built = this.built, st = this.state, ctx = app.lifeCtx;
    const beat = built.beats[id];
    if (!beat) this._fail(`Beat "${id}" does not exist (reached from "${st.beat || 'start'}").`);
    const prevBeat = st.beat;
    st.beat = id; st.path.push(id);
    if (st.path.length > 400) this._fail(`Story loop: more than 400 beats in one run (last "${id}").`);
    this._scope = 'beat:' + id; app.interact.scope = this._scope;
    this.phase = 'move';

    // ---- move ----
    const sceneName = beat.scene || this.sceneName;
    if (!sceneName) this._fail(`Beat "${id}" has no scene and no scene is active yet.`);
    const sceneDef = built.scenes[sceneName];
    if (!sceneDef) this._fail(`Beat "${id}": scene "${sceneName}" does not exist.`);
    const sceneChanged = sceneName !== this.sceneName;
    let stationName = beat.station || (sceneChanged ? Object.keys(sceneDef.stations || {})[0] : this.stationName);
    let station = stationName ? (sceneDef.stations || {})[stationName] : null;
    if (beat.station && !station) this._fail(`Beat "${id}": station "${beat.station}" does not exist in scene "${sceneName}".`);
    if (!station) { station = { pos: [0, 0, 0], yaw: 0 }; stationName = null; }
    const dayChanged = beat.day != null && beat.day !== st.day;
    if (beat.day != null) st.day = beat.day;
    if (beat.time != null) st.time = String(beat.time);
    if (beat.place != null) st.place = String(beat.place);
    this.pushHud();
    if (sceneChanged || stationName !== this.stationName || dayChanged) {
      const card = (sceneChanged || dayChanged) && (beat.day != null || beat.time != null || beat.place != null) ? { day: st.day, time: st.time, place: st.place } : null;
      await app.moveTo(sceneName, sceneDef, station, card);
      this.sceneName = sceneName; this.stationName = stationName;
      this._guard(token);
    }
    this._hook(beat.onEnter, id, 'onEnter');
    if (typeof app.onBeatShown === 'function') app.onBeatShown(id, sceneName, stationName);

    // ---- say ----
    this.phase = 'say';
    for (const line of beat.say || []) {
      const actor = line.actor && built.cast ? built.cast[line.actor] : null;
      if (line.actor && !actor) app.warnOnce(`Beat "${id}": actor "${line.actor}" is not in cast.`);
      const style = line.who === 'me' ? 'me' : (!line.who || line.who === 'narrator') ? 'narrator' : 'other';
      const who = style === 'me' ? `You (${this.firstName()})` : style === 'narrator' ? '' : String(line.who);
      this._actor(actor, true, line.anim);
      const r = await ui.say({ who, text: String(line.text ?? ''), style });
      this._actor(actor, false);
      if (r === ABORT) throw STOP;
      this._guard(token);
    }

    // ---- fact ----
    if (beat.fact) {
      this.phase = 'fact';
      const f = beat.fact;
      const r = await ui.fact({ title: f.title, text: String(f.text ?? ''), source: f.source });
      if (r === ABORT) throw STOP;
      this._guard(token);
      if (f.id && !st.learned.includes(f.id)) { st.learned.push(String(f.id)); st.facts.push({ id: String(f.id), title: f.title || String(f.id) }); }
    }

    // ---- task ----
    if (typeof beat.task === 'function') {
      this.phase = 'task';
      let task = null;
      try { task = beat.task(ctx); } catch (e) { app.reportError(new Error(`Beat "${id}": task() threw: ${e && e.message}`, { cause: e }), 'story'); }
      if (task && typeof task.start === 'function') {
        if (task.title || task.intro) {
          const r = await ui.say({ who: task.title || 'Your turn', text: task.intro || 'Give it a try.', style: 'other', button: 'Start', type: 'task' });
          if (r === ABORT) throw STOP;
          this._guard(token);
        }
        const result = await this.runTask(task, id);
        this._guard(token);
        if (result) {
          const score = clamp(+result.score || 0, 0, 1), stars = clamp(Math.round(result.stars ?? starsFor(score)), 0, 3);
          st.scores[id] = score;
          st.tasks.push({ id, title: task.title || id, score, stars });
          this.applyTraits(task.traits, 0.5 + score * 0.5);
          const d = this.applyEffects({ skill: stars === 3 ? 1 : stars === 2 ? 0.5 : 0 });
          app.audio.success();
          this.phase = 'result';
          const notes = (result.notes || []).slice(0, 2).map(n => ({ t: 'text', text: String(n), size: 38, soft: true, align: 'center', gap: 6 }));
          const r = await ui.modal({ type: 'task', primary: 'next', blocks: [
            { t: 'title', text: stars === 3 ? 'Nicely done' : stars === 2 ? 'Good work' : 'Done', align: 'center', gap: 6 },
            { t: 'stars', value: stars, gap: 10 }, ...notes,
            ...(d && d.skill ? [{ t: 'text', text: `Skill +${d.skill}`, size: 36, align: 'center', color: '#3d6f9f', weight: 650, gap: 10 }] : []),
            { t: 'footer', items: [{ id: 'next', label: 'Continue', primary: true }] }] });
          if (r === ABORT) throw STOP;
          this._guard(token);
        }
      } else if (task !== null) app.reportError(new Error(`Beat "${id}": task() did not return a Task.`), 'story');
    }

    // ---- choice ----
    let picked = null;
    if (beat.choice && Array.isArray(beat.choice.options) && beat.choice.options.length) {
      this.phase = 'choice';
      const opts = beat.choice.options;
      const idx = await ui.choice({ prompt: beat.choice.prompt, options: opts });
      if (idx === ABORT) throw STOP;
      this._guard(token);
      picked = opts[clamp(idx | 0, 0, opts.length - 1)];
      st.choices.push(`${id}:${clamp(idx | 0, 0, opts.length - 1)}`);
      const d = this.applyEffects(picked.effects);
      if (picked.set) Object.assign(st.flags, picked.set);
      this.applyTraits(picked.traits);
      if (d && Object.keys(d).length) ui.toast(METERS.filter(k => d[k]).map(k => `${k[0].toUpperCase() + k.slice(1)} ${d[k] > 0 ? '+' : ''}${d[k]}`).join('   '), 3);
    }

    // ---- effects, leave, next ----
    this.phase = 'leave';
    this.applyEffects(beat.effects);
    if (beat.set) Object.assign(st.flags, beat.set);
    this.applyTraits(beat.traits);
    this._hook(beat.onLeave, id, 'onLeave');
    this._cleanupBeat();
    if (beat.end) return null;
    let next = picked && picked.next !== undefined ? picked.next : beat.next;
    if (typeof next === 'function') { try { next = next(st); } catch (e) { this._fail(`Beat "${id}": next() threw: ${e && e.message}`); } }
    if (typeof next !== 'string' || !next) this._fail(`Beat "${id}" has no way forward (no next and not an end).`);
    if (!built.beats[next]) this._fail(`Beat "${id}": next "${next}" does not exist.`);
    void prevBeat;
    return next;
  }

  _hook(fn, id, name) {
    if (typeof fn !== 'function') return;
    try { fn(this.app.lifeCtx, this.state); } catch (e) { this.app.reportError(new Error(`Beat "${id}": ${name} threw: ${e && e.message}`, { cause: e }), 'story'); }
  }

  // Cast members are duck-typed: call only what they have.
  _actor(actor, on, anim) {
    if (!actor) return;
    try {
      if (on) {
        this.app.camera.getWorldPosition(_head);
        if (typeof actor.lookAt === 'function' && actor.lookAt !== THREE.Object3D.prototype.lookAt) actor.lookAt(_head);
        if (typeof actor.play === 'function') actor.play(anim || 'talk');
        if (typeof actor.talk === 'function') actor.talk(true);
      } else {
        if (typeof actor.talk === 'function') actor.talk(false);
        if (typeof actor.play === 'function') actor.play('idle');
      }
    } catch (e) { this.app.warnOnce(`Cast member call failed: ${e && e.message}`); }
  }

  /** How steady the user's hands are, from energy (0.4 tired .. 1 rested). */
  steady() { return clamp(0.4 + this.state.meters.energy / 10 * 0.6, 0.4, 1); }

  runTask(task, id) {
    const app = this.app;
    const scope = 'task:' + id; app.interact.scope = scope;
    const sceneDef = this.built.scenes[this.sceneName];
    const api = { app, THREE, input: app.input, interact: app.interact, ui: app.ui, carry: app.carry, audio: app.audio, rng: app.lifeCtx ? app.lifeCtx.rng : Math.random,
      steady: this.steady(), state: this.state, scene: sceneDef, group: sceneDef.group, station: (sceneDef.stations || {})[this.stationName] || null, wait: s => app.wait(s) };
    return new Promise(resolve => {
      const rec = { task, id, resolve: null };
      rec.resolve = r => {
        if (this.task === rec) this.task = null;
        try { task.dispose(); } catch (e) { app.reportError(e, 'task dispose'); }
        app.interact.clear(scope); app.interact.scope = this._scope;
        app.ui.prompt(null); app.ui.progress(null);
        if (app.carry.holding) app.carry.drop();
        resolve(r);
      };
      this.task = rec;
      try { task.start(api, r => rec.resolve(r || { score: 1, stars: 3 })); }
      catch (e) { app.reportError(new Error(`Task in beat "${id}" failed to start: ${e && e.message}`, { cause: e }), 'task'); rec.resolve({ score: 0.34, stars: 1, notes: ['This task had a problem, so we moved on.'] }); }
    });
  }
  /** Finish the running task now with one star (menu "Skip this task"). */
  skipTask() { if (this.task) this.task.resolve({ score: 0.34, stars: 1, notes: ['Skipped'] }); }
  /** QA: let the running task complete itself. */
  autoplayTask(skill = 1) { if (this.task) this.task.task.autoplay(skill); }

  update(dt, t) {
    const rec = this.task;
    if (!rec) return;
    try { rec.task.update(dt, t); }
    catch (e) { this.app.reportError(new Error(`Task in beat "${rec.id}" failed: ${e && e.message}`, { cause: e }), 'task'); rec.resolve({ score: 0.34, stars: 1, notes: ['This task had a problem, so we moved on.'] }); }
  }
}

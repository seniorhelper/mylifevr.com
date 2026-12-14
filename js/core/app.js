// MyLifeVR App: renderer, scene graph, camera rig, main loop, XR session, scene switching, life loading,
// pause, and the headless stepping + QA hooks used by tools/playthrough.mjs.
import * as THREE from '../three.js';
import * as util from '../kit/util.js';
import { Input } from './input.js';
import { UISystem, UI } from './ui.js';
import { Interact, Carry } from './interact.js';
import { Story, validateLife } from './story.js';
import { createTasks } from './tasks.js';
import { Audio } from './audio.js';
import { Save } from './save.js';
import { Comfort } from './comfort.js';
import { Hub } from './hub.js';
import { Report } from './report.js';
import { LIVES, DEMO, getLife, lifeIds } from '../lives/registry.js';

export const BUDGET = { calls: 150, triangles: 300000 };
const KIT_MODULES = ['tex', 'mats', 'room', 'furniture', 'props', 'outdoor', 'vehicles', 'animals'];
const DEFAULT_LIGHT = { sun: [3, 6, 4], sunColor: 0xfff1dd, sunIntensity: 2.2, sky: 0xdfe9f5, ground: 0x8a8170, hemiIntensity: 1.0 };
const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3();

async function optionalImport(path, label, app) {
  try { return await import(path); }
  catch (e) { app.notes.push(`${label} not loaded (${String(e && e.message).split('\n')[0].slice(0, 120)})`); return undefined; }
}

export class App {
  /**
   * opts: { canvas, headless: { renderer, width, height }, onLoading(f, text), onStats(text), onXRChange(presenting), debug }
   */
  constructor(opts = {}) {
    this.opts = opts;
    this.headless = !!opts.headless;
    this.errors = []; this.notes = []; this._warned = new Set();
    this.time = 0; this.sceneTime = 0; this.paused = false; this._pauses = new Set(); this._timers = [];
    this.kit = { util }; this.people = undefined;
    this.life = null; this.lifeCtx = null; this.busy = false; this._after = null;
    this.activeScene = null; this.activeName = ''; this.sceneActors = [];
    this.look = { yaw: 0, pitch: 0 };
    this.lastInfo = { calls: 0, triangles: 0 };
    this.auto = null;
    this.quality = { tier: 'desktop', pixelRatio: 1 };

    this.save = new Save({ knownIds: lifeIds(true) });
    this.audio = new Audio({ volume: this.save.settings.sound });

    // renderer
    let w, h;
    if (this.headless) { this.renderer = opts.headless.renderer; w = opts.headless.width || 1280; h = opts.headless.height || 720; }
    else {
      this.renderer = new THREE.WebGLRenderer({ canvas: opts.canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
      w = window.innerWidth; h = window.innerHeight;
      const touch = (navigator.maxTouchPoints || 0) > 0;
      this.quality = { tier: /OculusBrowser|Quest/i.test(navigator.userAgent || '') ? 'quest' : touch ? 'phone' : 'desktop', pixelRatio: Math.min(window.devicePixelRatio || 1, 2) };
      this.renderer.setPixelRatio(this.quality.pixelRatio);
      this.renderer.setSize(w, h, false);
      this.renderer.xr.enabled = true;
    }
    const r = this.renderer;
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1;

    // scene graph: rig (camera, hands) + world (the one active scene group) + UI
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x0c0f13);
    this.rig = new THREE.Group(); this.rig.name = 'rig';
    this.camera = new THREE.PerspectiveCamera(w / h < 1 ? 80 : 62, w / h, 0.05, 600);
    this.camera.rotation.order = 'YXZ'; this.camera.position.set(0, 1.6, 0);
    this.rig.add(this.camera);
    this.world = new THREE.Group(); this.world.name = 'world';
    this.hemi = new THREE.HemisphereLight(DEFAULT_LIGHT.sky, DEFAULT_LIGHT.ground, DEFAULT_LIGHT.hemiIntensity);
    this.sun = new THREE.DirectionalLight(DEFAULT_LIGHT.sunColor, DEFAULT_LIGHT.sunIntensity);
    this.sun.position.set(3, 6, 4);
    this.scene.add(this.rig, this.world, this.hemi, this.sun, this.sun.target);
    this._bg = new THREE.Color(); this._fog = new THREE.Fog(0xffffff, 10, 100);

    // systems
    this.ui = new UISystem(this);
    this.ui.setTextScale(this.save.settings.textScale);
    this.ui.onMenu = () => this.ui.menu();
    this.interact = new Interact(this);
    this.carry = new Carry(this);
    this.comfort = new Comfort(this);
    this.input = new Input(this);
    this.story = new Story(this);
    this.tasks = createTasks(this);
    this.hub = new Hub(this);
    this.report = new Report(this);
    this.scene.add(this.ui.root, this.interact.markers, this.input.visuals);
    this.ui.showDock = this.headless;

    if (!this.headless) {
      this.input.attachDOM(opts.canvas);
      this.input.attachXR(r, this.rig);
      window.addEventListener('resize', () => this._resize());
      document.addEventListener('visibilitychange', () => this._visibility());
    }
    this.save.onChange((k, v) => this._applySetting(k, v));

    const app = this;
    /** QA facade, also on window.__mylife. */
    this.qa = {
      app,
      goBeat: id => app.story.goBeat(id),
      state: () => app.story.state,
      info: () => app.lastInfo,
      autoplay: (on, o) => app.autoplay(on, o),
      setView: (pos, look) => app.setView(pos, look),
      waiting: () => app.waiting(),
      advance: o => app.advance(o),
      errors: () => app.errors
    };
    try { globalThis.__mylife = this.qa; } catch { /* read-only global */ }
  }

  /** Load the optional kit and people modules (each guarded: a missing module is just undefined). */
  async init() {
    const loads = KIT_MODULES.map(n => optionalImport(`../kit/${n}.js`, `kit/${n}.js`, this).then(m => { if (m) this.kit[n] = m; }));
    loads.push(optionalImport('../people/people.js', 'people/people.js', this).then(m => { this.people = m; }));
    await Promise.all(loads);
    return this;
  }

  // ---- errors ----
  reportError(e, where = 'app') {
    const message = e && e.message ? e.message : String(e);
    this.errors.push({ where, message, stack: e && e.stack ? String(e.stack).split('\n').slice(0, 6).join('\n') : '' });
    console.error(`[MyLifeVR] ${where}: ${message}`);
  }
  warnOnce(msg) { if (this._warned.has(msg)) return; this._warned.add(msg); this.notes.push(msg); console.warn(`[MyLifeVR] ${msg}`); }

  // ---- time ----
  /** Promise resolved after `seconds` of app time (works with headless stepping). */
  wait(seconds) { return new Promise(resolve => { this._timers.push({ due: this.time + Math.max(0, seconds), resolve }); }); }
  /** Yield to the browser (lets the loading bar paint during a long build). */
  tick() { return this.headless ? Promise.resolve() : new Promise(resolve => setTimeout(resolve, 0)); }
  setPaused(on, reason = 'user') { if (on) this._pauses.add(reason); else this._pauses.delete(reason); this.paused = this._pauses.size > 0; }

  // ---- view helpers ----
  xrPresenting() { return !this.headless && this.renderer.xr.isPresenting === true; }
  /** Yaw of the head in world space (0 = facing -Z, positive = turned left). */
  headYaw() { this.camera.getWorldQuaternion(_q); _e.setFromQuaternion(_q, 'YXZ'); return _e.y; }
  applyLook() { if (!this.xrPresenting()) { this.camera.rotation.set(this.look.pitch, this.look.yaw, 0, 'YXZ'); this.camera.updateMatrixWorld(true); } }
  isInWorld(o) { for (let n = o; n; n = n.parent) if (n === this.scene) return true; return false; }
  inLife() { return this.story.running; }
  activeTask() { return this.story.task ? this.story.task.task : null; }

  // ---- scenes ----
  _attachScene(name, def) {
    const old = this.activeScene;
    if (old) { this._safe(old.onLeave, `scene "${this.activeName}" onLeave`); if (old.group) this.world.remove(old.group); }
    this.activeScene = def; this.activeName = name; this.sceneTime = 0;
    if (def.group) this.world.add(def.group);
    const bg = def.background;
    if (bg && bg.isTexture) this.scene.background = bg;
    else { this._bg.set(bg !== undefined && bg !== null ? bg : 0xcfe3f5); this.scene.background = this._bg; }
    if (Array.isArray(def.fog)) { this._fog.color.set(def.fog[0]); this._fog.near = def.fog[1]; this._fog.far = def.fog[2]; this.scene.fog = this._fog; } else this.scene.fog = null;
    const L = Object.assign({}, DEFAULT_LIGHT, def.light || {});
    this.sun.position.set(L.sun[0], L.sun[1], L.sun[2]); this.sun.color.set(L.sunColor); this.sun.intensity = L.sunIntensity;
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiIntensity;
    this.audio.ambience(def.ambience || null);
    // cast members that live in this scene and can update
    this.sceneActors.length = 0;
    const cast = this.life && this.life.built && this.life.built.cast;
    if (cast && def.group) for (const a of Object.values(cast)) {
      if (!a || typeof a.update !== 'function') continue;
      const obj = a.isObject3D ? a : (a.group || a.root || a.object || a.mesh || null);
      let inside = !obj;
      for (let n = obj; n; n = n.parent) if (n === def.group) { inside = true; break; }
      if (inside) this.sceneActors.push(a);
    }
    this._safe(def.onEnter, `scene "${name}" onEnter`);
  }
  _safe(fn, where, ...args) { if (typeof fn !== 'function') return; try { fn(...args); } catch (e) { this.reportError(e, where); } }

  /** Fade out, switch scene and/or station, optional time card, fade in. The only way the user is ever moved. */
  async moveTo(name, def, station, card = null) {
    const changing = def !== this.activeScene;
    await this.comfort.fadeTo(1, 0.25);
    if (changing) this._attachScene(name, def);
    this.station = station;
    this.comfort.teleport(station);
    this.ui.place(station.yaw || 0);
    if (changing) { try { this.renderer.compile(this.scene, this.camera); } catch { /* compile is an optimization only */ } }
    this.audio.whoosh();
    if (card) { this.ui.timecard(card); await this.wait(1.5); this.ui.timecard(null); }
    await this.comfort.fadeTo(0, 0.3);
  }
  /** Re-apply the current station (after a height setting change). */
  async reseat() { if (!this.station || this._reseating) return; this._reseating = true; await this.comfort.fadeTo(1, 0.25); this.comfort.teleport(this.station); await this.comfort.fadeTo(0, 0.3); this._reseating = false; }

  // ---- lives ----
  _makeCtx(meta) {
    const app = this;
    return {
      THREE, kit: this.kit, people: this.people, tasks: this.tasks, ui: this.ui, audio: this.audio, interact: this.interact, carry: this.carry,
      rng: util.rng(util.hash('life:' + meta.id)), quality: this.quality, life: meta, app,
      progress(f) { app._loading(Math.max(0, Math.min(1, +f || 0))); },
      tick: () => app.tick(),
      get state() { return app.story.state; }
    };
  }
  _loading(f, text) { if (this.opts.onLoading) { try { this.opts.onLoading(f, text); } catch { /* ui only */ } } if (this.ui.promptPanel) this.ui.progress(f); }

  /** Load and build a life. Returns the built life or throws. */
  async loadLife(meta) {
    const mod = await meta.load();
    const life = mod && (mod.default || mod.life);
    if (!life || typeof life.build !== 'function') throw new Error(`life "${meta.id}" has no build(ctx)`);
    const ctx = this._makeCtx(meta);
    const built = await life.build(ctx);
    const check = validateLife(built);
    for (const w of check.warnings) this.warnOnce(`life "${meta.id}": ${w}`);
    for (const er of check.errors) this.reportError(new Error(er), `life "${meta.id}"`);
    if (!built || !built.scenes || !built.beats || !built.beats[built.start]) throw new Error(`life "${meta.id}" cannot start`);
    return { meta, built, ctx, check };
  }

  /** Play a life (and replays), then return to the hub. Resolves when the user is back in the hub. */
  async play(id) {
    if (this.busy) return false;
    this.busy = true;
    let next = id;
    try { while (next) next = await this._playOnce(next); }
    catch (e) { this.reportError(e, 'play'); }
    this.busy = false;
    await this.openHub();
    return true;
  }

  async _playOnce(id) {
    const meta = getLife(id);
    if (!meta) { this.reportError(new Error(`unknown life "${id}"`), 'play'); return null; }
    this.ui.closeAll(); this.hub.leave(); this.interact.clear();
    this.ui.setAccent(meta.accent);
    await this.comfort.fadeTo(1, 0.25);
    this._loading(0, `Getting ${meta.person}'s day ready`);
    let loaded = null;
    try { loaded = await this.loadLife(meta); }
    catch (e) {
      this.reportError(e, `life "${id}"`);
      this._loading(1, '');
      this.hub.unavailable = meta;          // the hub shows a calm "still being built" card
      return null;
    }
    this._loading(1, '');
    this.life = loaded; this.lifeCtx = loaded.ctx; this._after = null;
    const result = await this.story.run(meta, loaded.built);
    this.lastResult = result;
    let again = null;
    if (result.stopped) again = this._after === 'restart' ? id : null;
    else {
      try { again = (await this.report.show(meta, loaded.built, result)) === 'again' ? id : null; }
      catch (e) { this.reportError(e, 'report'); }
    }
    this.ui.closeAll(); this.interact.clear();
    await this.comfort.fadeTo(1, 0.25);
    this._disposeLife(loaded);
    return again;
  }

  _disposeLife(loaded) {
    if (this.activeScene && Object.values(loaded.built.scenes).includes(this.activeScene)) { this._safe(this.activeScene.onLeave, 'scene onLeave'); this.world.remove(this.activeScene.group); this.activeScene = null; this.activeName = ''; }
    this.sceneActors.length = 0;
    for (const s of Object.values(loaded.built.scenes)) {
      if (!s || !s.group) continue;
      s.group.traverse(o => {
        if (o.geometry && o.geometry.dispose) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of mats) { if (m.map && m.map.dispose) m.map.dispose(); if (m.dispose) m.dispose(); }
      });
    }
    if (this.life === loaded) { this.life = null; this.lifeCtx = null; }
    this.audio.ambience(null);
  }

  /** Leave the running life and go back to the Hall of Lives (menu). */
  exitToHub() { this._after = 'hub'; this.story.stop(); }
  /** Start the running life over (menu). */
  restartLife() { this._after = 'restart'; this.story.stop(); }
  skipTask() { this.story.skipTask(); }
  onSecondary() { if (!this.ui.menuOpen) this.ui.menu(); }

  async openHub() {
    try { await this.hub.enter(); } catch (e) { this.reportError(e, 'hub'); }
  }

  // ---- settings ----
  setSetting(key, value) { return this.save.setSetting(key, value); }
  _applySetting(key, v) {
    if (key === 'sound') this.audio.setVolume(v);
    else if (key === 'textScale') { this.ui.setTextScale(v); this.ui.hudDirty = true; }
    else if (key === 'height') this.reseat();
    else if (key === 'smooth90') this._frameRate();
    else if (key === 'gaze') this._dock();
  }
  _dock() {
    const on = this.headless || this.xrPresenting() || this.input.forceGaze || this.save.settings.gaze;
    if (on !== this.ui.showDock) { this.ui.showDock = on; this.ui.hudDirty = true; this.ui._refresh(); }
  }
  onReading(reading) { if (this.xrPresenting()) { try { this.renderer.xr.setFoveation(reading ? 0.25 : 0.5); } catch { /* optional */ } } }

  // ---- XR ----
  static async vrSupported() {
    try { return !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-vr')); } catch { return false; }
  }
  async enterVR() {
    if (this.headless || !navigator.xr || this.xrPresenting()) return false;
    const xr = this.renderer.xr;
    let session;
    try { session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] }); }
    catch (e) { this.warnOnce('VR session was not started: ' + (e && e.message)); return false; }
    let space = 'local-floor';
    try { await session.requestReferenceSpace('local-floor'); } catch { space = 'local'; }
    this._floorOffset = space === 'local' ? 1.5 : 0;
    xr.setReferenceSpaceType(space);
    xr.setFoveation(0.5);
    session.addEventListener('end', () => this._xrEnded());
    session.addEventListener('visibilitychange', () => this.setPaused(session.visibilityState !== 'visible', 'xr-hidden'));
    await xr.setSession(session);
    this.session = session;
    this._frameRate();
    this._dock();
    if (this.opts.onXRChange) this.opts.onXRChange(true);
    // the first frames have no head pose yet: wait a moment, then seat the user properly
    await this.wait(0.3);
    if (this.station) { this.comfort.teleport(this.station); this.ui.place(this.station.yaw || 0); }
    return true;
  }
  _frameRate() {
    const s = this.session;
    try {
      if (!s || !s.updateTargetFrameRate || !s.supportedFrameRates) return;
      const want = this.save.settings.smooth90 ? 90 : 72, rates = Array.from(s.supportedFrameRates);
      if (rates.includes(want)) s.updateTargetFrameRate(want).catch(() => {});
      else if (rates.includes(72)) s.updateTargetFrameRate(72).catch(() => {});
    } catch { /* optional API */ }
  }
  _xrEnded() {
    this.session = null; this.setPaused(false, 'xr-hidden');
    this.camera.position.set(0, 1.6, 0); this.look.yaw = 0; this.look.pitch = 0;
    if (this.station) this.comfort.teleport(this.station);
    this._resize(); this._dock();
    if (this.opts.onXRChange) this.opts.onXRChange(false);
  }

  // ---- loop ----
  start() {
    if (this.headless || this._started) return;
    this._started = true; this._last = 0;
    this.renderer.setAnimationLoop(ms => {
      const dt = this._last ? Math.min(0.1, Math.max(0, (ms - this._last) / 1000)) : 1 / 72;
      this._last = ms;
      this._frame(dt); this.render();
      if (this.opts.onStats) this._stats(dt);
    });
  }
  _visibility() {
    const hidden = document.hidden;
    this.setPaused(hidden, 'tab-hidden');
    if (hidden) { this.audio.suspend(); if (!this.xrPresenting()) { this.renderer.setAnimationLoop(null); this._started = false; } }
    else { this.audio.resume(); this.start(); }
  }
  _resize() {
    if (this.headless || this.xrPresenting()) return;
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.fov = this.camera.aspect < 1 ? 80 : 62;        // phones held upright need a taller view to fit the panels
    this.camera.updateProjectionMatrix();
  }
  _stats(dt) {
    this._sT = (this._sT || 0) + dt; this._sN = (this._sN || 0) + 1;
    if (this._sT < 0.5) return;
    const fps = Math.round(this._sN / this._sT); this._sT = 0; this._sN = 0;
    this.opts.onStats(`${fps} fps  ·  ${this.lastInfo.calls} calls  ·  ${Math.round(this.lastInfo.triangles / 1000)}k tris`);
  }

  _frame(dt) {
    this.time += dt;
    const tm = this._timers;
    for (let i = tm.length - 1; i >= 0; i--) if (tm[i].due <= this.time) { const t = tm[i]; tm.splice(i, 1); t.resolve(); }
    this.rig.updateMatrixWorld(true);
    this.input.update(dt, this.time);
    const playing = !this.paused;
    this.comfort.update(dt, playing && this.story.running);
    this.ui.update(dt);
    if (playing) {
      this.sceneTime += dt;
      const sc = this.activeScene;
      if (sc && typeof sc.update === 'function') { try { sc.update(dt, this.sceneTime); } catch (e) { this.reportError(e, `scene "${this.activeName}" update`); sc.update = null; } }
      const actors = this.sceneActors;
      for (let i = 0; i < actors.length; i++) { try { actors[i].update(dt, this.sceneTime); } catch (e) { this.warnOnce('A cast member update failed: ' + (e && e.message)); actors.splice(i--, 1); } }
      this.story.update(dt, this.sceneTime);
    }
    this.interact.update(dt, this.time);
    this.carry.update();
    this.audio.update(dt);
    if (this.auto) this._autoTick();
  }

  render() {
    this.renderer.render(this.scene, this.camera);
    const i = this.renderer.info.render;
    this.lastInfo.calls = i.calls; this.lastInfo.triangles = i.triangles;
    return this.lastInfo;
  }

  // ---- headless / QA ----
  /** Advance the app by dt seconds without rendering (headless). */
  step(dt = 1 / 30) { this._frame(dt); }
  /** Place the camera freely (QA shots only). */
  setView(pos, look) {
    this.rig.position.set(0, 0, 0); this.rig.rotation.set(0, 0, 0); this.rig.updateMatrixWorld(true);
    this.camera.position.set(pos[0], pos[1], pos[2]);
    _v.set(look[0], look[1], look[2]); this.camera.lookAt(_v);
    _e.setFromQuaternion(this.camera.quaternion, 'YXZ'); this.look.yaw = _e.y; this.look.pitch = _e.x;
    this.camera.updateMatrixWorld(true);
  }
  /** What the story is waiting on right now: { type: 'say'|'fact'|'choice'|'task'|'play'|..., beat, choices } or null. */
  waiting() {
    const w = this.ui.waiting();
    if (w) return { type: w.type, choices: w.choices, beat: this.story.state.beat };
    if (this.story.task) return { type: 'play', choices: 0, beat: this.story.state.beat };
    return null;
  }
  /** Do one thing a player would do: press Next, pick a choice ({ choice: index }), or finish the task ({ skill }). */
  advance(o = {}) {
    const w = this.waiting();
    if (!w) return false;
    if (w.type === 'play') { this.story.autoplayTask(o.skill ?? 1); return true; }
    return this.ui.advance(w.type === 'choice' ? this._choiceIndex(w, o.choice) : 0);
  }
  _choiceIndex(w, policy) {
    const n = Math.max(1, w.choices);
    if (typeof policy === 'function') return policy(w.beat, n) | 0;
    if (typeof policy === 'number') return Math.min(n - 1, policy);
    if (policy === 'last') return n - 1;
    if (policy === 'random') { if (!this._qaRng) this._qaRng = util.rng((this.auto && this.auto.seed) || 1); return Math.min(n - 1, Math.floor(this._qaRng() * n)); }
    return 0;
  }
  /** autoplay(true, { choice: 'first'|'last'|'random'|n|fn(beat, count), seed, delay, skill }) plays by itself; autoplay(false) stops. */
  autoplay(on, o = {}) { this.auto = on ? { choice: o.choice ?? 'first', seed: o.seed || 1, delay: o.delay ?? 0.4, skill: o.skill ?? 1, since: this.time, key: null } : null; }
  _autoTick() {
    const a = this.auto, w = this.waiting();
    if (!w) { a.key = null; return; }
    const top = this.ui.top, key = top || this.story.task;
    if (a.key !== key) { a.key = key; a.since = this.time; return; }
    if (this.time - a.since < a.delay) return;
    a.key = null;
    this.advance({ choice: a.choice, skill: a.skill });
  }
}
export { LIVES, DEMO, UI };

// Mini-game templates. Every one works with select-only input (gaze dwell, mouse, touch) and with hands / controllers.
// A task never fails hard: wrong moves teach (a short "why") and cost score.
// Contract: { start(api, done), update(dt, t), dispose(), autoplay(skill = 1) }, done({ score 0..1, stars 0..3, notes? }).
import * as THREE from '../three.js';
import { createRing } from './ui.js';
import { rayPointDistance } from './interact.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(1, 1, 1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const starsFor = score => (score >= 0.85 ? 3 : score >= 0.55 ? 2 : 1);
const vec = p => (p && p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2]));

/** Shared plumbing: one-shot done, listener cleanup, safe user callbacks. */
function base(kind, o, impl) {
  const task = {
    kind, title: o.title || '', intro: o.intro || '', traits: o.traits || null, options: o,
    api: null, finished: false, _done: null, _offs: [], _objs: [],
    start(api, done) { this.api = api; this._done = done; impl.start.call(this, api); },
    update(dt, t) { if (!this.finished && impl.update) impl.update.call(this, dt, t); },
    autoplay(skill = 1) { if (!this.finished && this.api) impl.autoplay.call(this, clamp(skill, 0, 1)); },
    dispose() {
      for (const [type, fn] of this._offs) this.api && this.api.input.off(type, fn);
      this._offs.length = 0;
      for (const ob of this._objs) { if (ob.parent) ob.parent.remove(ob); ob.traverse(x => { if (x.geometry && !x.userData.sharedGeo) x.geometry.dispose(); if (x.material && x.material.dispose && !x.userData.sharedMat) x.material.dispose(); }); }
      this._objs.length = 0;
      if (impl.dispose) impl.dispose.call(this);
    },
    // helpers for implementations
    listen(type, fn) { this.api.input.on(type, fn); this._offs.push([type, fn]); },
    own(obj, parent) { (parent || this.api.group).add(obj); this._objs.push(obj); return obj; },
    call(fn, ...a) { return this.callWith(undefined, fn, ...a); },
    callWith(self, fn, ...a) { if (typeof fn !== 'function') return undefined; try { return fn.apply(self, a); } catch (e) { this.api.app.reportError(e, `task ${kind} callback`); return undefined; } },
    finish(score, notes) {
      if (this.finished) return;
      this.finished = true;
      const s = clamp(Number.isFinite(score) ? score : 0, 0, 1);
      const d = this._done; this._done = null;
      if (d) d({ score: s, stars: starsFor(s), notes: notes || [] });
    }
  };
  return task;
}

function slotMarker(accent) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(accent), transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.068, 28), mat);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.014, 14), mat);
  dot.userData.sharedMat = true;
  ring.rotation.x = dot.rotation.x = -Math.PI / 2; ring.position.y = dot.position.y = 0.004;
  g.add(ring, dot); g.userData.dynamic = true;
  return g;
}

export function createTasks(app) {
  const T = {};

  /**
   * sequence({ title, intro, traits, steps: [{ object, label, why }], shuffle?, onStep?(i), prompt?, showNext? })
   * Select the objects in the right order. A wrong pick shows the expected step's `why`; two misses on a step turn on a hint marker.
   * shuffle: swap the step objects' positions (seeded) so replays differ.
   */
  T.sequence = o => base('sequence', o, {
    start(api) {
      const steps = this.steps = (o.steps || []).filter(s => s && s.object);
      this.k = 0; this.wrong = 0; this.miss = 0;
      if (o.shuffle && steps.length > 1) {
        const pos = steps.map(s => s.object.position.clone());
        for (let i = pos.length - 1; i > 0; i--) { const j = Math.floor(api.rng() * (i + 1)); const t = pos[i]; pos[i] = pos[j]; pos[j] = t; }
        steps.forEach((s, i) => s.object.position.copy(pos[i]));
      }
      this.h = steps.map((s, i) => api.interact.add(s.object, { label: s.label, onSelect: () => this.pick(i) }));
      this.pick = i => {
        if (this.finished || i < this.k) return;
        if (i === this.k) {
          this.h[i].enabled = false; this.h[i].hint = false; this.miss = 0;
          api.audio.ui('tick');
          this.call(o.onStep, i, steps[i]);
          this.k++;
          api.ui.progress(this.k / steps.length);
          if (this.k >= steps.length) this.finish(Math.max(0.2, 1 - this.wrong / (steps.length * 1.5)), this.wrong ? [`${this.wrong} out of order`] : ['Every step in order']);
          else this.show();
        } else {
          this.wrong++; this.miss++;
          api.audio.softError();
          api.ui.toast('Not yet. ' + (steps[this.k].why || 'Something else comes first.'), 4.5);
          if (this.miss >= 2) this.h[this.k].hint = true;
        }
      };
      this.show = () => api.ui.prompt((o.showNext ? `Next: ${steps[this.k].label}.` : (o.prompt || 'Select each step in the right order.')) + `  (${this.k} of ${steps.length} done)`);
      if (!steps.length) { this.finish(1); return; }
      this.show(); api.ui.progress(0);
    },
    autoplay(skill) { this.wrong += Math.round((1 - skill) * this.steps.length); while (!this.finished && this.k < this.steps.length) this.pick(this.k); if (!this.finished) this.finish(1); }
  });

  /**
   * place({ title, intro, traits, items: [{ object, label, slot, why?, offset? }], slots: [{ id, object | pos, label, radius? }], snap?(item, slot, slotObject), onPlace?(item, slot), prompt? })
   * Select an item (it is carried), then select where it goes. item.slot matches slot.id (several slots may share an id).
   * slot.pos is in the scene group's space; the engine draws a small floor marker there.
   */
  T.place = o => base('place', o, {
    start(api) {
      const items = this.items = (o.items || []).filter(x => x && x.object), slots = this.slots = o.slots || [];
      this.held = -1; this.placed = 0; this.wrong = 0; this.used = slots.map(() => false); this.done = items.map(() => false);
      this.sObj = slots.map(s => {
        if (s.object) return s.object;
        const m = slotMarker(api.ui.accent); m.position.copy(vec(s.pos || [0, 0, 0])); return this.own(m);
      });
      this.sh = slots.map((s, j) => api.interact.add(this.sObj[j], { label: s.label || '', radius: s.radius || (s.object ? undefined : 0.09), enabled: false, highlight: !!s.object, onSelect: () => this.pickSlot(j) }));
      this.ih = items.map((it, i) => api.interact.add(it.object, { label: it.label, onSelect: () => this.pickItem(i) }));
      const enableSlots = on => this.sh.forEach((h, j) => { h.enabled = on && !this.used[j]; });
      this.pickItem = i => {
        if (this.finished || this.done[i]) return;
        if (this.held >= 0) { api.carry.drop(); this.ih[this.held].enabled = true; }
        if (this.held === i) { this.held = -1; enableSlots(false); this.show(); return; }
        this.held = i; this.ih[i].enabled = false;
        api.carry.take(items[i].object, { offset: items[i].offset });
        api.audio.ui('tick'); enableSlots(true); this.show();
      };
      this.pickSlot = j => {
        if (this.finished || this.used[j]) return;
        if (this.held < 0) { api.ui.toast('Pick something up first.', 3); return; }
        const it = items[this.held], sl = slots[j];
        const fits = Array.isArray(it.slot) ? it.slot.includes(sl.id) : it.slot === sl.id;
        if (!fits) { this.wrong++; api.audio.softError(); api.ui.toast(it.why || sl.why || 'That does not go there. Try another spot.', 4.5); return; }
        const obj = api.carry.drop();
        if (typeof o.snap === 'function') this.call(o.snap, it, sl, this.sObj[j]);
        else { this.sObj[j].getWorldPosition(_v); if (obj.parent) { obj.parent.updateWorldMatrix(true, false); obj.parent.worldToLocal(_v); } obj.position.copy(_v); }
        this.used[j] = true; this.done[this.held] = true; this.sh[j].enabled = false; this.held = -1; this.placed++;
        if (!sl.object) this.sObj[j].visible = false;
        api.audio.ui('select'); enableSlots(false);
        this.call(o.onPlace, it, sl);
        api.ui.progress(this.placed / items.length);
        if (this.placed >= items.length) this.finish(Math.max(0.2, 1 - this.wrong / (items.length * 1.5)), this.wrong ? [`${this.wrong} wrong spot${this.wrong > 1 ? 's' : ''}`] : ['Everything in its place']);
        else this.show();
      };
      this.show = () => api.ui.prompt(this.held >= 0 ? `Holding: ${items[this.held].label}. Select where it goes.` : (o.prompt || 'Select an item to pick it up.') + `  (${this.placed} of ${items.length} placed)`);
      if (!items.length) { this.finish(1); return; }
      this.show(); api.ui.progress(0);
    },
    autoplay(skill) {
      this.wrong += Math.round((1 - skill) * this.items.length);
      for (let i = 0; i < this.items.length && !this.finished; i++) {
        if (this.done[i]) continue;
        const it = this.items[i];
        const j = this.slots.findIndex((s, k) => !this.used[k] && (Array.isArray(it.slot) ? it.slot.includes(s.id) : it.slot === s.id));
        if (j < 0) { this.api.app.reportError(new Error(`place task: no free slot "${it.slot}" for item "${it.label}"`), 'task'); this.done[i] = true; this.placed++; continue; }
        if (this.held !== i) this.pickItem(i);
        this.pickSlot(j);
      }
      if (!this.finished) this.finish(Math.max(0.2, skill));
    },
    dispose() { if (this.api && this.api.carry.holding) this.api.carry.drop(); }
  });

  /**
   * hold({ title, intro, traits, target | targets: [{ object, radius = 0.15, seconds = 3, label? }], wander? (m), onProgress?(f, k), onTick?(dt, k), prompt? })
   * Keep the pointer on each target until its ring fills. Progress drains slowly when the pointer leaves.
   */
  T.hold = o => base('hold', o, {
    start(api) {
      this.targets = (o.targets || (o.target ? [o.target] : [])).filter(t => t && t.object);
      this.k = 0; this.fill = 0; this.off = 0; this.on = 0; this.acquired = false; this.wasOn = false;
      this.bases = this.targets.map(t => t.object.position.clone());
      this.ring = createRing(0.1, new THREE.Color(api.ui.accent).getHex(), 0.22);
      this.own(this.ring.group, api.app.scene);
      if (!this.targets.length) { this.finish(1); return; }
      api.ui.prompt(o.prompt || 'Keep your pointer on the target until the ring fills.'); api.ui.progress(0);
    },
    update(dt, t) {
      const api = this.api, tg = this.targets[this.k];
      if (!tg) return;
      const r = (tg.radius || 0.15), need = tg.seconds || 3;
      if (o.wander) { const b = this.bases[this.k], w = o.wander; tg.object.position.set(b.x + Math.sin(t * 0.55) * w, b.y + Math.sin(t * 0.43 + 1.3) * w * 0.45, b.z); }
      tg.object.getWorldPosition(_v);
      const p = api.input.pointer;
      const on = p.active && rayPointDistance(p.origin, p.dir, _v) <= r * (0.75 + 0.25 * api.steady);
      if (on) { this.fill += dt / need; this.on += dt; this.acquired = true; this.call(o.onTick, dt, this.k); }
      else { this.fill = Math.max(0, this.fill - dt / need * 0.3); if (this.acquired) this.off += dt; }
      if (on !== this.wasOn) { this.wasOn = on; if (on) api.audio.ui('hover'); }
      // ring around the target, facing the user
      api.app.camera.getWorldQuaternion(_q);
      this.ring.group.position.copy(_v); this.ring.group.quaternion.copy(_q); this.ring.group.scale.setScalar(r * 1.15);
      this.ring.set(clamp(this.fill, 0, 1));
      const f = (this.k + clamp(this.fill, 0, 1)) / this.targets.length;
      api.ui.progress(f); this.call(o.onProgress, f, this.k);
      if (this.fill >= 1) {
        if (o.wander) tg.object.position.copy(this.bases[this.k]);
        this.k++; this.fill = 0; this.acquired = false; api.audio.ui('select');
        if (this.k >= this.targets.length) this.finish(clamp(1 - this.off / Math.max(1, this.on) * 0.8, 0.25, 1), this.off > 1 ? ['Drifted off the target a few times'] : ['Steady']);
      }
    },
    autoplay(skill) {
      this.targets.forEach((t, i) => { if (o.wander) t.object.position.copy(this.bases[i]); });
      this.k = this.targets.length; this.call(o.onProgress, 1, this.targets.length - 1);
      this.finish(Math.max(0.25, skill));
    }
  });

  /**
   * timing({ title, intro, traits, beats = 5, period = 1.8 (s), window = 0.4 (s), cue?(phase 0..1, beatIndex, dt), onHit?(beatIndex, quality 0|0.6|1), prompt?, action = 'Now' })
   * A marker swings smoothly along a gauge; press primary / select (or look at the action button in gaze mode) when it is in the zone.
   * `cue` lets the life animate its own object with the same phase (1 = the perfect moment).
   */
  T.timing = o => base('timing', o, {
    start(api) {
      this.n = Math.max(1, o.beats || 5); this.period = Math.max(0.9, o.period || 1.8);
      this.win = clamp((o.window || 0.4) * (0.75 + 0.25 * api.steady), 0.12, this.period * 0.45);
      this.i = 0; this.sum = 0; this.attempts = 0; this.t0 = api.app.time; this.last = -9; this.phase = 0;
      // gauge: track, zone, marker (plain quads in the UI anchor, above the prompt strip)
      const g = new THREE.Group(), mk = (w, h, color, op, order) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthTest: false, depthWrite: false, toneMapped: false })); m.renderOrder = order; g.add(m); return m; };
      const W = this.W = 0.7;
      mk(W + 0.04, 0.1, 0xf7f4ee, 0.96, 14); mk(W, 0.05, 0x2a323c, 0.85, 15);
      const zx = 0.5 - 0.5 * Math.cos(2 * Math.PI * (0.5 - this.win / (2 * this.period)));
      const zone = mk(W * (1 - zx), 0.05, new THREE.Color(api.ui.accent).getHex(), 1, 16); zone.position.x = W / 2 - W * (1 - zx) / 2;
      this.marker = mk(0.022, 0.085, 0xffffff, 1, 17);
      const dock = this.own(api.ui.dockGroup(0.1), api.ui.anchor);
      dock.add(g);
      this.press = () => {
        if (this.finished || api.app.paused) return;
        const now = api.app.time;
        if (now - this.last < 0.18) return;
        this.last = now; this.attempts++;
        const tau = (now - this.t0) % this.period, err = tau - this.period / 2;
        const q = Math.abs(err) <= this.win / 4 ? 1 : Math.abs(err) <= this.win / 2 ? 0.6 : 0;
        this.hit(q, err);
      };
      this.hit = (q, err) => {
        if (q > 0) { this.sum += q; api.audio.ui(q === 1 ? 'select' : 'tick'); this.call(o.onHit, this.i, q); this.i++; api.ui.progress(this.i / this.n); }
        else { api.audio.softError(); api.ui.toast(err < 0 ? 'A little early. Wait for the zone.' : 'A little late. Go a touch sooner.', 2.2); }
        if (this.i >= this.n || this.attempts >= this.n * 2 + 2) this.finish(Math.max(0.2, this.sum / this.n), [`${this.i} of ${this.n} on time`]);
      };
      this.listen('primary', this.press);
      this.listen('select', e => { if (!e.target) this.press(); });
      api.ui.prompt(o.prompt || 'Press when the marker reaches the bright zone.', { action: o.action || 'Now', instant: true, onEnter: this.press, onAction: this.press });
      api.ui.progress(0);
    },
    update(dt) {
      const tau = (this.api.app.time - this.t0) % this.period;
      this.phase = 0.5 - 0.5 * Math.cos(2 * Math.PI * tau / this.period);
      this.marker.position.x = -this.W / 2 + this.W * this.phase;
      this.call(o.cue, this.phase, this.i, dt);
    },
    autoplay(skill) { while (!this.finished && this.i < this.n) { this.attempts++; this.hit(skill >= 0.8 ? 1 : 0.6, 0); } if (!this.finished) this.finish(skill); }
  });

  /**
   * find({ title, intro, traits, targets: [{ object, label, why }], decoys?: [{ object, label, why }], count?, time? (s), prompt?, showLabels? })
   * Spot and select the right things. Decoys explain why they are fine. After `time` seconds the rest get calm hint markers.
   */
  T.find = o => base('find', o, {
    start(api) {
      const targets = this.targets = (o.targets || []).filter(x => x && x.object);
      this.count = clamp(o.count || targets.length, 1, Math.max(1, targets.length));
      this.found = 0; this.wrong = 0; this.helped = 0; this.elapsed = 0; this.revealed = false; this.tags = [];
      this.th = targets.map((t, i) => api.interact.add(t.object, { label: o.showLabels ? t.label : '', onSelect: () => this.pickTarget(i) }));
      this.dh = (o.decoys || []).filter(x => x && x.object).map(d => api.interact.add(d.object, { label: o.showLabels ? d.label : '', onSelect: () => { if (this.finished) return; this.wrong++; api.audio.softError(); api.ui.toast(d.why || `${d.label || 'That'} is fine.`, 4); } }));
      this.pickTarget = i => {
        if (this.finished || !this.th[i].enabled) return;
        const t = targets[i];
        if (this.th[i].hint) this.helped++;
        this.th[i].enabled = false; this.th[i].hint = false; this.found++;
        if (t.label) this.tags.push(api.ui.label(t.object, t.label));
        api.audio.ui('select');
        if (t.why && this.found < this.count) api.ui.toast(t.why, 4.5);
        api.ui.progress(this.found / this.count);
        if (this.found >= this.count) this.finish(clamp(1 - (this.wrong * 0.5 + this.helped * 0.6) / this.count, 0.2, 1), [`Found ${this.found} of ${this.count}`]);
        else this.show();
      };
      this.show = () => api.ui.prompt((o.prompt || 'Look around and select what you find.') + `  (${this.found} of ${this.count})`);
      if (!targets.length) { this.finish(1); return; }
      this.show(); api.ui.progress(0);
    },
    update(dt) {
      this.elapsed += dt;
      if (o.time && !this.revealed && this.elapsed > o.time) {
        this.revealed = true;
        this.th.forEach(h => { if (h.enabled) h.hint = true; });
        this.api.ui.toast('Take your time. The markers show what is left.', 4);
      }
    },
    autoplay(skill) { this.wrong += Math.round((1 - skill) * this.count); for (let i = 0; i < this.targets.length && !this.finished; i++) this.pickTarget(i); if (!this.finished) this.finish(skill); },
    dispose() { for (const t of this.tags || []) t.remove(); }
  });

  /**
   * trace({ title, intro, traits, path: [Vector3 | [x,y,z]] (scene space), tolerance = 0.08 (m), speed? (m/s), onProgress?(u, point), prompt? })
   * Guide the pointer along the path at a steady pace: the bead moves while the pointer stays on it.
   */
  T.trace = o => base('trace', o, {
    start(api) {
      const pts = this.pts = (o.path || []).map(vec);
      if (pts.length < 2) { this.finish(1); return; }
      this.cum = [0]; for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
      this.len = Math.max(0.01, this.cum[this.cum.length - 1]);
      this.speed = o.speed || this.len / 6; this.tol = (o.tolerance || 0.08);
      this.u = 0; this.onT = 0; this.offT = 0; this.started = false; this.lit = 0;
      const n = this.nDots = clamp(Math.round(this.len / 0.04), 12, 90);
      const dots = this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(Math.min(0.012, this.tol * 0.25), 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
      const todo = new THREE.Color(0xe9e4d8); this.doneColor = new THREE.Color(api.ui.accent);
      for (let i = 0; i < n; i++) { this.at(i / (n - 1), _v); _m.compose(_v, _q.identity(), _s); dots.setMatrixAt(i, _m); dots.setColorAt(i, todo); }
      dots.frustumCulled = false; dots.userData.dynamic = true;
      this.own(dots);
      this.bead = this.own(new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.018, this.tol * 0.45), 16, 12), new THREE.MeshLambertMaterial({ color: this.doneColor, emissive: this.doneColor.clone().multiplyScalar(0.35) })));
      this.bead.userData.dynamic = true;
      this.at(0, this.bead.position);
      api.ui.prompt(o.prompt || 'Keep your pointer on the bead and follow the line.'); api.ui.progress(0);
    },
    update(dt) {
      const api = this.api, p = api.input.pointer;
      this.bead.getWorldPosition(_v2);
      const on = p.active && rayPointDistance(p.origin, p.dir, _v2) <= this.tol * (0.75 + 0.25 * api.steady) + 0.02;
      if (on) { this.u = Math.min(1, this.u + this.speed * dt / this.len); this.onT += dt; this.started = true; }
      else if (this.started) this.offT += dt;
      this.at(this.u, this.bead.position);
      const lit = Math.floor(this.u * (this.nDots - 1));
      if (lit > this.lit) { for (let i = this.lit; i <= lit; i++) this.dots.setColorAt(i, this.doneColor); this.dots.instanceColor.needsUpdate = true; this.lit = lit; }
      api.ui.progress(this.u); this.call(o.onProgress, this.u, this.bead.position);
      if (this.u >= 1) this.finish(clamp(this.onT / Math.max(0.001, this.onT + this.offT * 0.7), 0.25, 1), this.offT > 1 ? ['Wandered off the line a little'] : ['Smooth and steady']);
    },
    autoplay(skill) { this.u = 1; if (this.bead) { this.at(1, this.bead.position); this.call(o.onProgress, 1, this.bead.position); } this.finish(Math.max(0.25, skill)); }
  });
  // point on the path at u (0..1) by arc length
  const at = function (u, out) {
    const d = clamp(u, 0, 1) * this.len, c = this.cum; let i = 1;
    while (i < c.length - 1 && c[i] < d) i++;
    const seg = Math.max(1e-6, c[i] - c[i - 1]);
    return out.lerpVectors(this.pts[i - 1], this.pts[i], clamp((d - c[i - 1]) / seg, 0, 1));
  };
  const _trace = T.trace; T.trace = o => { const t = _trace(o); t.at = at; return t; };

  /**
   * custom({ title, intro, traits, start(api, done), update?(dt, t), dispose?(), autoplay(skill, done) }); the options object is `this` inside them.
   * Anything else. Use api.input / api.interact / api.ui / api.carry / api.audio. Call done({ score }) once.
   * If the task listens for 'primary', show a button for it: api.ui.prompt(text, { action: 'Do it' }).
   */
  T.custom = o => base('custom', o, {
    start(api) { const self = this; this.callWith(o, o.start, api, r => self.finish(r && Number.isFinite(r.score) ? r.score : 1, r && r.notes)); },
    update(dt, t) { this.callWith(o, o.update, dt, t); },
    autoplay(skill) { const self = this; this.callWith(o, o.autoplay, skill, r => self.finish(r && Number.isFinite(r.score) ? r.score : skill, r && r.notes)); if (!this.finished) this.finish(skill); },
    dispose() { this.callWith(o, o.dispose); }
  });

  return T;
}

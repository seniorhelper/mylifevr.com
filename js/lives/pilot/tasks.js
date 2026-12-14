// Pilot-life task: callouts against a smoothly moving value (airspeed on the takeoff roll, radio altitude in the flare).
// A horizontal tape in the task dock scrolls under a fixed pointer (texture offset only: no per-frame drawing).
import * as THREE from '../../three.js';
import { clamp } from './common.js';

/**
 * callout({ title, intro, traits, dur (s), curve(k 0..1) -> value, tape: { tex, min, max }, span (value units shown),
 *           marks: [{ v, call, why, missed }], tol, okTol (value units), onValue(v, k, dt), onMark(i, q), prompt, action })
 * Press Call (primary / select) when the value reaches each mark. Early presses are not counted as the call and cost a little;
 * a missed mark is called by the first officer (partial credit).
 */
export function callout(c, o) {
  const T = {
    title: o.title, intro: o.intro, traits: o.traits,
    start(api, done) {
      const S = this.S = { api, done, k: 0, i: 0, sum: 0, early: 0, last: -9, finished: false, objs: [] };
      const st = 0.75 + 0.25 * api.steady;
      S.tol = o.tol * st; S.ok = o.okTol * st;
      S.dir = Math.sign(o.curve(1) - o.curve(0)) || 1;
      // the dock gauge
      const g = new THREE.Group(), W = 0.72, H = 0.11;
      const mk = (w, h, mat, order) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.renderOrder = order; g.add(m); return m; };
      const flat = (color, op) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthTest: false, depthWrite: false, toneMapped: false });
      mk(W + 0.04, H + 0.04, flat(0xf7f4ee, 0.96), 14);
      const tex = o.tape.tex.clone(); tex.needsUpdate = true; tex.wrapS = THREE.ClampToEdgeWrapping;
      const range = o.tape.max - o.tape.min; S.rep = o.span / range; tex.repeat.set(S.rep, 1);
      S.tex = tex; S.range = range;
      const tm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 1, depthTest: false, depthWrite: false, toneMapped: false });
      mk(W, H, tm, 15);
      const ptr = mk(0.012, H + 0.03, flat(0xffffff, 1), 17);
      const ptrDark = mk(0.022, H + 0.034, flat(0x1a2026, 1), 16); void ptr; void ptrDark;
      const dock = api.ui.dockGroup(0.14); dock.add(g); api.ui.anchor.add(dock); S.objs.push(dock);
      S.press = () => {
        if (S.finished || api.app.paused) return;
        const now = api.app.time; if (now - S.last < 0.2) return; S.last = now;
        const m = o.marks[S.i]; if (!m) return;
        const v = S.v, d = (v - m.v) * S.dir;      // < 0 before the mark
        if (d < -S.ok) { S.early++; api.audio.softError(); api.ui.toast(`Not yet: wait for ${m.call}.`, 2); return; }
        const q = Math.abs(d) <= S.tol ? 1 : 0.6;
        this.hit(q);
      };
      this.hit = q => {
        const m = o.marks[S.i]; if (!m) return;
        S.sum += q; S.i++;
        api.audio.ui(q >= 1 ? 'select' : 'tick');
        if (q < 0.5) api.ui.toast(m.missed || `Your first officer calls it: "${m.call}."`, 3.2);
        else if (q < 1 && m.late) api.ui.toast(m.late, 2.6);
        if (o.onMark) try { o.onMark(S.i - 1, q); } catch (e) { api.app.reportError(e, 'callout onMark'); }
        api.ui.progress(S.i / o.marks.length);
        this.show();
      };
      this.show = () => {
        const m = o.marks[S.i];
        api.ui.prompt(m ? `${o.prompt || 'Press Call at each mark.'}  Next: ${m.call}.` : 'Calls done.', { action: o.action || 'Call', instant: true, onEnter: S.press, onAction: S.press });
      };
      S.onPrimary = () => S.press();
      S.onSelect = e => { if (!e || !e.target) S.press(); };
      api.input.on('primary', S.onPrimary); api.input.on('select', S.onSelect);
      S.v = o.curve(0); this.place();
      this.show(); api.ui.progress(0);
    },
    place() {
      const S = this.S; S.tex.offset.x = (S.v - o.tape.min) / S.range - S.rep / 2;
    },
    update(dt) {
      const S = this.S; if (!S || S.finished || S.api.app.paused) return;
      S.k = Math.min(1, S.k + dt / o.dur);
      S.v = o.curve(S.k); this.place();
      // a mark that slid past the window is called by the first officer
      const m = o.marks[S.i];
      if (m && (S.v - m.v) * S.dir > S.ok) this.hit(0.25);
      if (o.onValue) try { o.onValue(S.v, S.k, dt); } catch (e) { S.api.app.reportError(e, 'callout onValue'); }
      if (S.k >= 1) {
        while (S.i < o.marks.length) this.hit(0.25);
        this.end();
      }
    },
    end() {
      const S = this.S; if (S.finished) return; S.finished = true;
      const n = Math.max(1, o.marks.length), score = clamp(S.sum / n - S.early * 0.08, 0.2, 1);
      const notes = [`${o.marks.length} calls`, S.early ? `${S.early} early` : 'none early'];
      S.done({ score, notes });
    },
    dispose() {
      const S = this.S; if (!S) return;
      S.api.input.off('primary', S.onPrimary); S.api.input.off('select', S.onSelect);
      for (const ob of S.objs) { if (ob.parent) ob.parent.remove(ob); ob.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material) { if (x.material.map && x.material.map !== o.tape.tex) x.material.map.dispose(); x.material.dispose(); } }); }
      S.objs.length = 0;
    },
    autoplay(skill, done) {
      const q = skill >= 0.8 ? 1 : 0.6;
      if (this.S && !this.S.finished) {
        this.S.finished = true;
        if (o.onValue) for (const k of [0.5, 1]) try { o.onValue(o.curve(k), k, 0.016); } catch (e) { /* ignore */ }
        if (o.onMark) for (let i = 0; i < o.marks.length; i++) try { o.onMark(i, q); } catch (e) { /* ignore */ }
      }
      done({ score: skill });
    },
  };
  return c.tasks.custom(T);
}

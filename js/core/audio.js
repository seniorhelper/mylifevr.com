// MyLifeVR audio: everything is synthesized with WebAudio. No files, no network.
// Quiet by design: modest master level, soft attacks, a limiter on the output.
// When AudioContext is missing (Node, old browsers) every call is a silent no-op.

const AC = () => globalThis.AudioContext || globalThis.webkitAudioContext || null;

// Ambience beds. n = filtered noise layer, o = oscillator layer, ev = random soft events.
//   n: [filterType, freq, Q, gain, lfoRateHz?, lfoDepth 0..1?]   o: [wave, freq, gain]   ev: [sfxName, minSec, maxSec, gain]
const BEDS = {
  'house-morning': { n: [['lowpass', 320, 0.5, 0.020]], o: [['sine', 100, 0.004]], ev: [['bird', 3, 8, 0.05]] },
  'house-evening': { n: [['lowpass', 260, 0.5, 0.018]], o: [['sine', 100, 0.004]], ev: [['cricket', 2, 5, 0.025]] },
  'street': { n: [['lowpass', 520, 0.4, 0.035, 0.07, 0.4]], ev: [['car-pass', 6, 14, 0.06], ['bird', 7, 15, 0.03]] },
  'workshop': { n: [['lowpass', 380, 0.5, 0.022]], o: [['sine', 120, 0.006]], ev: [['hammer', 6, 13, 0.03], ['clink', 9, 20, 0.02]] },
  'construction': { n: [['lowpass', 600, 0.4, 0.035, 0.1, 0.3]], o: [['sawtooth', 48, 0.004]], ev: [['hammer', 2.5, 7, 0.045], ['saw', 11, 22, 0.035], ['bird', 9, 18, 0.03]] },
  'hospital': { n: [['bandpass', 1800, 0.3, 0.010]], o: [['sine', 180, 0.003]], ev: [['beep', 1.3, 1.3, 0.02], ['footsteps', 9, 20, 0.03]] },
  'kitchen': { n: [['bandpass', 420, 0.5, 0.035]], ev: [['sizzle', 4, 9, 0.03], ['clink', 3, 8, 0.03], ['chop', 6, 14, 0.03]] },
  'classroom': { n: [['lowpass', 340, 0.5, 0.020]], ev: [['murmur', 2, 5, 0.035], ['page', 5, 12, 0.03]] },
  'clinic': { n: [['lowpass', 320, 0.5, 0.018]], o: [['sine', 120, 0.003]], ev: [['bark', 9, 22, 0.025], ['beep', 8, 17, 0.015]] },
  'outdoors-day': { n: [['bandpass', 500, 0.3, 0.022, 0.09, 0.5]], ev: [['bird', 2, 6, 0.05]] },
  'outdoors-night': { n: [['bandpass', 380, 0.3, 0.016, 0.07, 0.5]], ev: [['cricket', 0.9, 2.2, 0.03]] },
  'firehouse': { n: [['lowpass', 300, 0.5, 0.022]], o: [['sine', 60, 0.006]], ev: [['radio', 9, 20, 0.03], ['clink', 8, 18, 0.02]] },
  'fire': { n: [['lowpass', 700, 0.4, 0.07, 0.31, 0.25], ['bandpass', 2400, 0.6, 0.012, 0.47, 0.3]], ev: [['crackle', 0.15, 0.6, 0.05]] },
  'cockpit': { n: [['bandpass', 900, 0.4, 0.035], ['lowpass', 140, 0.5, 0.05]], ev: [['beep', 14, 30, 0.015]] },
  'cabin': { n: [['lowpass', 760, 0.4, 0.05], ['lowpass', 120, 0.5, 0.04]], ev: [['murmur', 5, 11, 0.02]] },
  'space-hum': { n: [['bandpass', 1400, 0.3, 0.012]], o: [['sine', 60, 0.010], ['sine', 120, 0.005], ['sine', 181, 0.002]], ev: [['beep', 16, 35, 0.012]] },
  'wind': { n: [['bandpass', 420, 0.8, 0.05, 0.11, 0.6], ['lowpass', 180, 0.5, 0.03, 0.07, 0.5]], ev: [] },
  'rain': { n: [['highpass', 2600, 0.3, 0.035], ['lowpass', 420, 0.5, 0.03, 0.1, 0.25]], ev: [['thunder-soft', 22, 45, 0.05]] },
  'barn': { n: [['lowpass', 300, 0.5, 0.022, 0.08, 0.4]], ev: [['moo', 12, 26, 0.035], ['horse', 18, 40, 0.03], ['bird', 6, 14, 0.035]] },
  'restaurant': { n: [['bandpass', 520, 0.5, 0.03, 0.13, 0.3]], ev: [['murmur', 0.8, 2.2, 0.04], ['clink', 2, 6, 0.03]] },
  'crowd-murmur': { n: [['bandpass', 480, 0.6, 0.035, 0.17, 0.35]], ev: [['murmur', 0.6, 1.8, 0.045]] },
  'golf': { n: [['bandpass', 520, 0.3, 0.018, 0.08, 0.5]], ev: [['bird', 3, 8, 0.045]] }
};
export const AMBIENCE_NAMES = Object.keys(BEDS);

export class Audio {
  constructor({ volume = 0.7 } = {}) {
    this.ok = !!AC();
    this.ctx = null;
    this.volume = volume;
    this.muted = false;
    this.bed = null;        // { name, gain, nodes, events }
    this.bedName = null;
    this._seed = 12345;
    this._last = Object.create(null);   // rate limit per sfx name
  }

  _rand() { this._seed = (Math.imul(this._seed, 1664525) + 1013904223) >>> 0; return this._seed / 4294967296; }

  /** Create/resume the context. Call from a user gesture (the Start button). */
  unlock() {
    if (!this.ok) return false;
    try {
      if (!this.ctx) {
        const C = AC();
        this.ctx = new C();
        const c = this.ctx;
        this.master = c.createGain();
        this.master.gain.value = this._level();
        this.limiter = c.createDynamicsCompressor();
        this.limiter.threshold.value = -18; this.limiter.knee.value = 12; this.limiter.ratio.value = 8;
        this.limiter.attack.value = 0.004; this.limiter.release.value = 0.25;
        this.master.connect(this.limiter); this.limiter.connect(c.destination);
        // 2 s of white noise, shared by every noise voice
        const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = this._rand() * 2 - 1;
        this.noiseBuf = buf;
        if (this.bedName) { const n = this.bedName; this.bedName = null; this.ambience(n); }
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    } catch (e) { this.ok = false; this.ctx = null; return false; }
  }

  _level() { return this.muted ? 0 : 0.55 * Math.max(0, Math.min(1, this.volume)); }
  setVolume(v) { this.volume = Math.max(0, Math.min(1, +v || 0)); if (this.ctx) this.master.gain.setTargetAtTime(this._level(), this.ctx.currentTime, 0.05); }
  setMuted(m) { this.muted = !!m; if (this.ctx) this.master.gain.setTargetAtTime(this._level(), this.ctx.currentTime, 0.05); }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  // ---- voices -------------------------------------------------------------
  _env(peak, t0, attack, dur, release) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.min(0.3, peak), t0 + Math.max(0.004, attack));
    g.gain.setValueAtTime(Math.min(0.3, peak), t0 + Math.max(attack, dur - release));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(attack + 0.01, dur));
    return g;
  }

  /** Custom tone. { freq, type='sine', dur=0.2, gain=0.08, attack=0.01, release=dur*0.6, slideTo, delay=0, vibrato:[rateHz, depthHz] } */
  tone(p = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const c = this.ctx, t0 = c.currentTime + (p.delay || 0), dur = Math.min(6, p.dur || 0.2);
    const o = c.createOscillator();
    o.type = p.type || 'sine';
    const f = Math.max(20, Math.min(8000, p.freq || 440));
    o.frequency.setValueAtTime(f, t0);
    if (p.slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, Math.min(8000, p.slideTo)), t0 + dur);
    if (p.vibrato) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = p.vibrato[0]; lg.gain.value = p.vibrato[1]; l.connect(lg); lg.connect(o.frequency); l.start(t0); l.stop(t0 + dur + 0.05); }
    const g = this._env(p.gain ?? 0.08, t0, p.attack ?? 0.01, dur, p.release ?? dur * 0.6);
    let out = o;
    if (p.lowpass) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = p.lowpass; o.connect(fl); out = fl; }
    out.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  /** Filtered noise burst. { dur, type='bandpass', f, f2 (sweep to), q=1, gain, attack, release, delay, am:[rateHz, depth] } */
  noise(p = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const c = this.ctx, t0 = c.currentTime + (p.delay || 0), dur = Math.min(6, p.dur || 0.2);
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const fl = c.createBiquadFilter(); fl.type = p.type || 'bandpass'; fl.Q.value = p.q ?? 1;
    fl.frequency.setValueAtTime(p.f || 1000, t0);
    if (p.f2) fl.frequency.exponentialRampToValueAtTime(p.f2, t0 + dur);
    const g = this._env(p.gain ?? 0.06, t0, p.attack ?? 0.005, dur, p.release ?? dur * 0.6);
    s.connect(fl);
    if (p.am) {
      const a = c.createGain(); a.gain.value = 1 - p.am[1] / 2;
      const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = p.am[0]; lg.gain.value = p.am[1] / 2;
      l.connect(lg); lg.connect(a.gain); l.start(t0); l.stop(t0 + dur + 0.05);
      fl.connect(a); a.connect(g);
    } else fl.connect(g);
    g.connect(this.master);
    s.start(t0, this._rand() * 1.5); s.stop(t0 + dur + 0.05);
  }

  // ---- UI sounds ----------------------------------------------------------
  ui(name) {
    if (!this.ctx) return;
    if (name === 'hover') this.tone({ freq: 660, dur: 0.05, gain: 0.02 });
    else if (name === 'select') { this.tone({ freq: 520, dur: 0.07, gain: 0.05 }); this.tone({ freq: 780, dur: 0.09, gain: 0.04, delay: 0.05 }); }
    else if (name === 'back') { this.tone({ freq: 520, dur: 0.07, gain: 0.045 }); this.tone({ freq: 390, dur: 0.1, gain: 0.04, delay: 0.05 }); }
    else if (name === 'tick') this.tone({ freq: 880, dur: 0.04, gain: 0.03 });
    else if (name === 'page') this.sfx('page');
  }
  whoosh() { this.noise({ type: 'bandpass', f: 300, f2: 1100, q: 0.8, dur: 0.45, gain: 0.05, attack: 0.12, release: 0.3 }); }
  success() { this.tone({ freq: 523, dur: 0.16, gain: 0.05 }); this.tone({ freq: 659, dur: 0.16, gain: 0.05, delay: 0.1 }); this.tone({ freq: 784, dur: 0.3, gain: 0.05, delay: 0.2 }); }
  softError() { this.tone({ freq: 300, dur: 0.16, gain: 0.045, type: 'triangle' }); this.tone({ freq: 250, dur: 0.22, gain: 0.04, type: 'triangle', delay: 0.12 }); }

  // ---- named effects ------------------------------------------------------
  /** Play a named effect. Unknown names do nothing. opts: { gain: multiplier (<= 2), delay } */
  sfx(name, opts = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const fn = SFX[name];
    if (!fn) return;
    const now = this.ctx.currentTime;
    if (now - (this._last[name] || -9) < 0.05) return;    // no stacking of the same sound in one instant
    this._last[name] = now;
    fn(this, Math.max(0, Math.min(2, opts.gain ?? 1)), opts.delay || 0);
  }

  // ---- ambience -----------------------------------------------------------
  /** Cross-fade to a named bed (or null for silence). Unknown names fade to silence. */
  ambience(name, fade = 1.2) {
    const def = name && BEDS[name] ? name : null;
    if (def === this.bedName && (this.bed || !def)) return;
    this.bedName = def;
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    if (this.bed) {
      const old = this.bed;
      old.gain.gain.cancelScheduledValues(t);
      old.gain.gain.setTargetAtTime(0, t, fade / 3);
      for (const n of old.nodes) { try { n.stop(t + fade * 2); } catch { /* already stopped */ } }
      this.bed = null;
    }
    if (!def) return;
    const b = BEDS[def], gain = c.createGain(), nodes = [];
    gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(1, t + fade);
    gain.connect(this.master);
    for (const [type, f, q, g, lr, ld] of b.n || []) {
      const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      const lg = c.createGain(); lg.gain.value = g;
      s.connect(fl); fl.connect(lg); lg.connect(gain);
      if (lr) { const l = c.createOscillator(), d = c.createGain(); l.frequency.value = lr; d.gain.value = g * (ld || 0.3); l.connect(d); d.connect(lg.gain); l.start(); nodes.push(l); }
      s.start(t, this._rand() * 1.5); nodes.push(s);
    }
    for (const [wave, f, g] of b.o || []) {
      const o = c.createOscillator(); o.type = wave; o.frequency.value = f;
      const og = c.createGain(); og.gain.value = g; o.connect(og); og.connect(gain); o.start(); nodes.push(o);
    }
    this.bed = { name: def, gain, nodes, events: (b.ev || []).map(e => ({ e, next: e[1] + this._rand() * (e[2] - e[1]) })) };
  }

  /** Called by the app each frame (game time). Schedules the bed's occasional soft events. */
  update(dt) {
    const bed = this.bed;
    if (!bed || !this.ctx || this.ctx.state !== 'running') return;
    for (let i = 0; i < bed.events.length; i++) {
      const ev = bed.events[i];
      ev.next -= dt;
      if (ev.next <= 0) {
        const e = ev.e;
        ev.next = e[1] + this._rand() * (e[2] - e[1]);
        const fn = SFX[e[0]];
        if (fn) fn(this, e[3] / 0.05, 0);
      }
    }
  }
}

// Each effect: (audio, gainMultiplier, delay). Peak gains stay small; nothing has a hard attack.
const SFX = {
  hammer: (a, g, d) => { a.noise({ f: 1900, q: 1.2, dur: 0.06, gain: 0.07 * g, attack: 0.004, delay: d }); a.tone({ freq: 150, slideTo: 90, dur: 0.11, gain: 0.07 * g, attack: 0.004, delay: d }); },
  nailgun: (a, g, d) => { a.noise({ type: 'highpass', f: 1800, dur: 0.04, gain: 0.07 * g, attack: 0.004, delay: d }); a.tone({ freq: 120, slideTo: 70, dur: 0.09, gain: 0.07 * g, attack: 0.004, delay: d }); a.noise({ type: 'highpass', f: 3000, dur: 0.2, gain: 0.02 * g, attack: 0.03, delay: d + 0.03 }); },
  saw: (a, g, d) => a.noise({ f: 1300, q: 1.6, dur: 0.8, gain: 0.05 * g, attack: 0.08, release: 0.25, am: [26, 0.7], delay: d }),
  pour: (a, g, d) => a.noise({ type: 'lowpass', f: 500, f2: 900, q: 0.6, dur: 1.4, gain: 0.05 * g, attack: 0.25, release: 0.5, am: [7, 0.25], delay: d }),
  beep: (a, g, d) => a.tone({ freq: 880, dur: 0.13, gain: 0.045 * g, attack: 0.012, delay: d }),
  engine: (a, g, d) => { a.tone({ freq: 46, slideTo: 62, type: 'sawtooth', lowpass: 240, dur: 1.6, gain: 0.07 * g, attack: 0.3, release: 0.6, delay: d }); a.noise({ type: 'lowpass', f: 160, dur: 1.6, gain: 0.04 * g, attack: 0.3, release: 0.6, am: [14, 0.5], delay: d }); },
  'water-spray': (a, g, d) => a.noise({ type: 'highpass', f: 1500, q: 0.4, dur: 1.2, gain: 0.045 * g, attack: 0.15, release: 0.4, delay: d }),
  door: (a, g, d) => { a.tone({ freq: 95, slideTo: 60, dur: 0.16, gain: 0.07 * g, attack: 0.006, delay: d + 0.05 }); a.noise({ f: 2200, q: 2, dur: 0.03, gain: 0.03 * g, attack: 0.004, delay: d }); },
  footsteps: (a, g, d) => { for (let i = 0; i < 3; i++) a.noise({ type: 'lowpass', f: 260, dur: 0.09, gain: 0.05 * g, attack: 0.008, delay: d + i * 0.42 }); },
  page: (a, g, d) => a.noise({ type: 'highpass', f: 1800, f2: 4200, q: 0.5, dur: 0.18, gain: 0.03 * g, attack: 0.03, delay: d }),
  clink: (a, g, d) => { a.tone({ freq: 2100, dur: 0.28, gain: 0.03 * g, attack: 0.004, release: 0.26, delay: d }); a.tone({ freq: 3170, dur: 0.2, gain: 0.015 * g, attack: 0.004, release: 0.18, delay: d }); },
  chop: (a, g, d) => { a.noise({ f: 900, q: 1, dur: 0.05, gain: 0.05 * g, attack: 0.004, delay: d }); a.tone({ freq: 190, slideTo: 120, dur: 0.07, gain: 0.05 * g, attack: 0.004, delay: d }); },
  sizzle: (a, g, d) => a.noise({ type: 'highpass', f: 4500, q: 0.4, dur: 1.1, gain: 0.03 * g, attack: 0.12, release: 0.5, am: [17, 0.4], delay: d }),
  whistle: (a, g, d) => a.tone({ freq: 1750, slideTo: 2150, dur: 0.42, gain: 0.03 * g, attack: 0.05, release: 0.2, vibrato: [22, 30], delay: d }),
  bell: (a, g, d) => { a.tone({ freq: 660, dur: 1.5, gain: 0.04 * g, attack: 0.006, release: 1.45, delay: d }); a.tone({ freq: 1322, dur: 1.0, gain: 0.02 * g, attack: 0.006, release: 0.95, delay: d }); a.tone({ freq: 1985, dur: 0.6, gain: 0.01 * g, attack: 0.006, release: 0.55, delay: d }); },
  moo: (a, g, d) => { a.tone({ freq: 118, slideTo: 92, type: 'sawtooth', lowpass: 520, dur: 1.3, gain: 0.06 * g, attack: 0.2, release: 0.5, vibrato: [5, 3], delay: d }); },
  bark: (a, g, d) => { for (let i = 0; i < 2; i++) { a.tone({ freq: 330, slideTo: 170, type: 'sawtooth', lowpass: 1100, dur: 0.14, gain: 0.05 * g, attack: 0.012, delay: d + i * 0.26 }); a.noise({ f: 900, q: 0.8, dur: 0.1, gain: 0.02 * g, attack: 0.012, delay: d + i * 0.26 }); } },
  meow: (a, g, d) => { a.tone({ freq: 560, slideTo: 880, type: 'triangle', dur: 0.22, gain: 0.04 * g, attack: 0.05, release: 0.05, delay: d }); a.tone({ freq: 880, slideTo: 480, type: 'triangle', dur: 0.4, gain: 0.04 * g, attack: 0.02, release: 0.3, delay: d + 0.2 }); },
  horse: (a, g, d) => { a.tone({ freq: 950, slideTo: 430, type: 'triangle', dur: 0.9, gain: 0.04 * g, attack: 0.06, release: 0.4, vibrato: [13, 60], delay: d }); a.noise({ f: 1400, f2: 700, q: 0.9, dur: 0.9, gain: 0.012 * g, attack: 0.06, delay: d }); },
  radio: (a, g, d) => { a.noise({ f: 1900, q: 0.7, dur: 0.28, gain: 0.03 * g, attack: 0.02, delay: d }); a.tone({ freq: 1250, dur: 0.09, gain: 0.02 * g, attack: 0.012, delay: d + 0.3 }); },
  'thunder-soft': (a, g, d) => a.noise({ type: 'lowpass', f: 150, f2: 70, q: 0.5, dur: 3, gain: 0.07 * g, attack: 0.6, release: 2, am: [3, 0.3], delay: d }),
  'bat-hit': (a, g, d) => { a.noise({ f: 2400, q: 1, dur: 0.035, gain: 0.06 * g, attack: 0.004, delay: d }); a.tone({ freq: 920, slideTo: 620, dur: 0.06, gain: 0.05 * g, attack: 0.004, delay: d }); },
  'ball-roll': (a, g, d) => a.noise({ type: 'lowpass', f: 320, f2: 180, q: 0.7, dur: 1.1, gain: 0.04 * g, attack: 0.1, release: 0.6, am: [11, 0.3], delay: d }),
  'guitar-strum': (a, g, d) => { const f = [82.4, 123.5, 164.8, 207.7, 246.9, 329.6]; for (let i = 0; i < f.length; i++) a.tone({ freq: f[i], type: 'triangle', dur: 1.3, gain: 0.03 * g, attack: 0.006, release: 1.25, delay: d + i * 0.028 }); },
  // soft, slow emergency tones (never harsh, never fast)
  'siren-soft': (a, g, d) => { a.tone({ freq: 520, slideTo: 660, dur: 1.4, gain: 0.025 * g, attack: 0.3, release: 0.4, delay: d }); a.tone({ freq: 660, slideTo: 520, dur: 1.4, gain: 0.025 * g, attack: 0.3, release: 0.5, delay: d + 1.3 }); },
  'alarm-soft': (a, g, d) => { for (let i = 0; i < 2; i++) a.tone({ freq: i ? 587 : 698, dur: 0.6, gain: 0.03 * g, attack: 0.12, release: 0.3, delay: d + i * 0.75 }); },
  // small helpers used by the beds
  bird: (a, g, d) => { const base = 2300 + a._rand() * 1500, n = 2 + Math.floor(a._rand() * 3); for (let i = 0; i < n; i++) a.tone({ freq: base, slideTo: base * (0.82 + a._rand() * 0.4), dur: 0.09, gain: 0.02 * g, attack: 0.015, delay: d + i * 0.13 }); },
  cricket: (a, g, d) => { for (let i = 0; i < 3; i++) a.tone({ freq: 4300, dur: 0.045, gain: 0.012 * g, attack: 0.01, delay: d + i * 0.075 }); },
  'car-pass': (a, g, d) => a.noise({ type: 'lowpass', f: 300, f2: 700, q: 0.5, dur: 3.2, gain: 0.05 * g, attack: 1.4, release: 1.6, delay: d }),
  crackle: (a, g, d) => a.noise({ f: 1500 + a._rand() * 2500, q: 2, dur: 0.03, gain: 0.03 * g, attack: 0.004, delay: d }),
  murmur: (a, g, d) => a.noise({ f: 350 + a._rand() * 450, q: 2.5, dur: 0.5 + a._rand() * 0.5, gain: 0.03 * g, attack: 0.15, release: 0.3, am: [4 + a._rand() * 3, 0.6], delay: d })
};
export const SFX_NAMES = Object.keys(SFX);

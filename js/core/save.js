// Validated localStorage for MyLifeVR. One key, versioned, read defensively.
// Nothing personal is stored: settings, passport stamps, trait totals, tutorial flag.

export const SAVE_KEY = 'mylifevr.v1';
const MAX_RAW = 200000;          // characters; anything bigger is ignored
const MAX_LIVES = 32;
const ID_RE = /^[a-z_][a-z0-9_-]{0,31}$/;
const BAD_KEYS = new Set(['__proto__', 'prototype', 'constructor', 'hasOwnProperty', 'toString', 'valueOf']);
const TRAITS = ['hands', 'people', 'focus', 'calm'];

export const DEFAULT_SETTINGS = Object.freeze({
  height: 'auto',     // 'auto' | 'seated' | 'standing'
  gaze: false,        // force gaze + dwell selection
  snap: 30,           // snap turn degrees: 30 | 45
  vignette: true,     // soft vignette during fades
  sound: 0.7,         // master volume 0..1
  readAloud: false,   // speech synthesis for captions, when the browser has it
  smooth90: false,    // ask for 90 Hz instead of 72 Hz
  textScale: 1        // 1 | 1.15 | 1.3
});

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const num = (v, lo, hi, def) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def);
const int = (v, lo, hi, def) => Math.round(num(v, lo, hi, def));
const bool = (v, def) => (typeof v === 'boolean' ? v : def);
const oneOf = (v, list, def) => (list.includes(v) ? v : def);
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max).replace(/[\u0000-\u001f\u007f<>]/g, '') : '');
export const validId = v => typeof v === 'string' && ID_RE.test(v) && !BAD_KEYS.has(v);

function strList(v, maxItems, maxLen, idsOnly) {
  const out = [];
  if (!Array.isArray(v)) return out;
  for (let i = 0; i < v.length && out.length < maxItems; i++) {
    const s = str(v[i], maxLen);
    if (!s || out.includes(s)) continue;
    if (idsOnly && !/^[A-Za-z0-9_.:-]+$/.test(s)) continue;
    out.push(s);
  }
  return out;
}

function sanitizeSettings(v) {
  const d = DEFAULT_SETTINGS, s = isObj(v) ? v : {};
  return {
    height: oneOf(own(s, 'height') ? s.height : d.height, ['auto', 'seated', 'standing'], d.height),
    gaze: bool(own(s, 'gaze') ? s.gaze : d.gaze, d.gaze),
    snap: oneOf(own(s, 'snap') ? s.snap : d.snap, [30, 45], d.snap),
    vignette: bool(own(s, 'vignette') ? s.vignette : d.vignette, d.vignette),
    sound: num(own(s, 'sound') ? s.sound : d.sound, 0, 1, d.sound),
    readAloud: bool(own(s, 'readAloud') ? s.readAloud : d.readAloud, d.readAloud),
    smooth90: bool(own(s, 'smooth90') ? s.smooth90 : d.smooth90, d.smooth90),
    textScale: oneOf(own(s, 'textScale') ? s.textScale : d.textScale, [1, 1.15, 1.3], d.textScale)
  };
}

function sanitizeStamp(v) {
  const s = isObj(v) ? v : {};
  return {
    runs: int(own(s, 'runs') ? s.runs : 0, 0, 9999, 0),
    best: num(own(s, 'best') ? s.best : 0, 0, 1, 0),
    stars: int(own(s, 'stars') ? s.stars : 0, 0, 3, 0),
    choices: strList(own(s, 'choices') ? s.choices : null, 64, 48, true),
    learned: strList(own(s, 'learned') ? s.learned : null, 200, 48, true)
  };
}

function sanitizeTraits(v) {
  const s = isObj(v) ? v : {}, out = {};
  for (const k of TRAITS) out[k] = num(own(s, k) ? s[k] : 0, 0, 100000, 0);
  return out;
}

/** Turn anything (parsed JSON, garbage, hostile input) into a clean save object. Never throws. */
export function sanitize(input, knownIds = null) {
  const src = isObj(input) && input.v === 1 ? input : {};
  const passport = Object.create(null);
  const p = own(src, 'passport') && isObj(src.passport) ? src.passport : {};
  let n = 0;
  for (const k of Object.keys(p)) {
    if (n >= MAX_LIVES) break;
    if (!validId(k)) continue;
    if (knownIds && !knownIds.includes(k)) continue;
    passport[k] = sanitizeStamp(p[k]);
    n++;
  }
  return {
    v: 1,
    settings: sanitizeSettings(own(src, 'settings') ? src.settings : null),
    passport,
    traits: sanitizeTraits(own(src, 'traits') ? src.traits : null),
    tutorialDone: bool(own(src, 'tutorialDone') ? src.tutorialDone : false, false)
  };
}

/** Parse a raw string from storage into a clean save object. Never throws. */
export function parse(raw, knownIds = null) {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_RAW) return sanitize(null, knownIds);
  let obj = null;
  try { obj = JSON.parse(raw); } catch { obj = null; }
  return sanitize(obj, knownIds);
}

export class Save {
  /** storage: a Storage-like object (defaults to localStorage when present). knownIds: valid life ids. */
  constructor({ storage, knownIds = null } = {}) {
    this.knownIds = knownIds;
    this.storage = storage !== undefined ? storage : Save.findStorage();
    this.data = sanitize(null, knownIds);
    this.listeners = [];
    this.load();
  }

  static findStorage() {
    try { const s = globalThis.localStorage; if (s && typeof s.getItem === 'function') return s; } catch { /* blocked */ }
    return null;
  }

  load() {
    let raw = null;
    try { raw = this.storage ? this.storage.getItem(SAVE_KEY) : null; } catch { raw = null; }
    this.data = parse(raw, this.knownIds);
    return this.data;
  }

  write() {
    if (!this.storage) return false;
    try { this.storage.setItem(SAVE_KEY, JSON.stringify(this.data)); return true; } catch { return false; }
  }

  get settings() { return this.data.settings; }

  onChange(fn) { this.listeners.push(fn); }

  /** Set one setting (validated). Returns the value actually stored. */
  setSetting(key, value) {
    if (!own(DEFAULT_SETTINGS, key)) return undefined;
    const next = sanitizeSettings(Object.assign({}, this.data.settings, { [key]: value }));
    this.data.settings = next;
    this.write();
    for (const fn of this.listeners) { try { fn(key, next[key]); } catch (e) { console.error(e); } }
    return next[key];
  }

  setTutorialDone(v = true) { this.data.tutorialDone = !!v; this.write(); }

  stampOf(lifeId) { return validId(lifeId) && this.data.passport[lifeId] ? this.data.passport[lifeId] : null; }

  /** Record a finished run. result: { score 0..1, stars 0..3, choices: [ids], learned: [ids], traits: {..} } */
  stamp(lifeId, result = {}) {
    if (!validId(lifeId)) return null;
    if (this.knownIds && !this.knownIds.includes(lifeId)) return null;
    const prev = this.data.passport[lifeId] || sanitizeStamp(null);
    const merged = sanitizeStamp({
      runs: prev.runs + 1,
      best: Math.max(prev.best, num(result.score, 0, 1, 0)),
      stars: Math.max(prev.stars, int(result.stars, 0, 3, 0)),
      choices: prev.choices.concat(Array.isArray(result.choices) ? result.choices : []),
      learned: prev.learned.concat(Array.isArray(result.learned) ? result.learned : [])
    });
    this.data.passport[lifeId] = merged;
    const t = isObj(result.traits) ? result.traits : {};
    for (const k of TRAITS) this.data.traits[k] = num(this.data.traits[k] + num(own(t, k) ? t[k] : 0, 0, 1000, 0), 0, 100000, 0);
    this.write();
    return merged;
  }

  reset() { this.data = sanitize(null, this.knownIds); this.write(); }
  /** Clear passport stamps, traits and the tutorial flag; keep comfort settings. */
  clearProgress() {
    const keep = this.data.settings;
    this.data = sanitize(null, this.knownIds);
    this.data.settings = sanitizeSettings(keep);
    this.write();
  }
}

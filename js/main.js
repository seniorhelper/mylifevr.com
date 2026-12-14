// Boot for /play/. No inline script anywhere: this module wires the start overlay to the App.
import { App } from './core/app.js';
import { getLife } from './lives/registry.js';

const $ = id => document.getElementById(id);
const show = (el, on) => { if (el) el.hidden = !on; };

function readParams() {
  let q;
  try { q = new URLSearchParams(location.search); } catch { q = new URLSearchParams(''); }
  const raw = q.get('life');
  const life = raw && /^[a-z_][a-z0-9_-]{0,31}$/.test(raw) && getLife(raw) ? raw : null;   // only exact registry ids
  return { life, fps: q.get('fps') === '1', gaze: q.get('gaze') === '1' };
}

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

async function boot() {
  if (window.top !== window.self) { try { window.top.location = window.self.location.href; } catch { /* cannot break out */ } }
  const params = readParams();
  const overlay = $('start'), bar = $('load-bar'), barFill = $('load-fill'), loadText = $('load-text');
  const startBtn = $('btn-start'), vrBtn = $('btn-vr'), menuBtn = $('btn-menu'), stats = $('stats');
  const turnL = $('btn-turn-left'), turnR = $('btn-turn-right'), noGL = $('no-webgl'), canvas = $('scene');

  if (!webglOK()) { show(noGL, true); show(startBtn, false); return; }

  const setLoading = (f, text) => {
    const on = f > 0 && f < 1;
    show(bar, on);
    if (barFill) barFill.style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%';
    if (loadText) loadText.textContent = on && text ? text : '';
  };

  let app;
  try {
    app = new App({
      canvas,
      onLoading: setLoading,
      onStats: params.fps ? t => { stats.textContent = t; } : null,
      onXRChange: on => { show(menuBtn, !on); }
    });
    setLoading(0.3, 'Loading');
    await app.init();
  } catch (e) {
    console.error(e);
    show(noGL, true); show(startBtn, false);
    return;
  }
  setLoading(1, '');
  if (params.gaze) app.input.forceGaze = true;
  if (params.fps) show(stats, true);
  if ((navigator.maxTouchPoints || 0) > 0) { show(turnL, true); show(turnR, true); }

  startBtn.disabled = false;
  startBtn.textContent = 'Start';
  if (await App.vrSupported()) show(vrBtn, true);

  let started = false;
  const begin = async vr => {
    if (started) { if (vr) app.enterVR(); return; }
    started = true;
    app.audio.unlock();
    overlay.classList.add('hidden');
    show(menuBtn, true);
    app.start();
    if (vr) await app.enterVR();
    if (params.life) app.play(params.life); else app.openHub();
  };
  startBtn.addEventListener('click', () => begin(false));
  vrBtn.addEventListener('click', () => begin(true));
  menuBtn.addEventListener('click', () => { app.audio.unlock(); app.ui.menu(); });
  turnL.addEventListener('click', () => app.comfort.snapTurn(-1));
  turnR.addEventListener('click', () => app.comfort.snapTurn(1));
}

boot();

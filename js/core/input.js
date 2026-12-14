// Unified input. Every device produces the same three actions:
//   select (on the pointed thing), primary ("do it / next"), secondary ("menu / back").
// Sources: XR hands (pinch + thumb flick), XR controllers, gaze + dwell, mouse, touch, keyboard.
import * as THREE from '../three.js';
import { createFlickDetector, isPalmUp } from './flick.js';
import { createRing } from './ui.js';

export const INPUT = {
  dwellArm: 0.2,        // s on a target before the ring starts
  dwellFill: 0.8,       // s to fill the ring
  dragPx: 7,            // pointer travel that turns a click into a look-drag
  doubleTap: 0.35,      // s
  lookSpeed: 0.0042,    // rad per px
  stickOn: 0.6, stickOff: 0.3
};

const JOINTS = ['wrist',
  'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip',
  'index-finger-metacarpal', 'index-finger-phalanx-proximal', 'index-finger-phalanx-intermediate', 'index-finger-phalanx-distal', 'index-finger-tip',
  'middle-finger-metacarpal', 'middle-finger-phalanx-proximal', 'middle-finger-phalanx-intermediate', 'middle-finger-phalanx-distal', 'middle-finger-tip',
  'ring-finger-metacarpal', 'ring-finger-phalanx-proximal', 'ring-finger-phalanx-intermediate', 'ring-finger-phalanx-distal', 'ring-finger-tip',
  'pinky-finger-metacarpal', 'pinky-finger-phalanx-proximal', 'pinky-finger-phalanx-intermediate', 'pinky-finger-phalanx-distal', 'pinky-finger-tip'];
// bones as index pairs into JOINTS (wrist to each finger base, then down each finger)
const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [8, 9], [0, 10], [10, 11], [11, 12], [12, 13], [13, 14],
  [0, 15], [15, 16], [16, 17], [17, 18], [18, 19], [0, 20], [20, 21], [21, 22], [22, 23], [23, 24], [5, 10], [10, 15], [15, 20]];

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0), _e = new THREE.Euler(0, 0, 0, 'YXZ');

/** Our own simple hand visual: instanced joint spheres and bone capsules. */
class HandVisual {
  constructor() {
    const mat = new THREE.MeshLambertMaterial({ color: 0xcfc6ba });
    this.joints = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), mat, JOINTS.length);
    this.bones = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true), mat, BONES.length);
    this.group = new THREE.Group(); this.group.add(this.joints, this.bones);
    this.joints.frustumCulled = this.bones.frustumCulled = false;
    this.group.visible = false; this.group.userData.dynamic = true;
  }
  update(hand) {
    const j = hand && hand.joints;
    if (!j || !j.wrist || !j.wrist.visible) { this.group.visible = false; return; }
    this.group.visible = true;
    for (let i = 0; i < JOINTS.length; i++) {
      const o = j[JOINTS[i]];
      if (!o) { _m.makeScale(0, 0, 0); this.joints.setMatrixAt(i, _m); continue; }
      const r = Math.max(0.004, Math.min(0.02, o.jointRadius || 0.008));
      _m.compose(o.position, o.quaternion, _s.set(r, r, r));
      this.joints.setMatrixAt(i, _m);
    }
    for (let i = 0; i < BONES.length; i++) {
      const a = j[JOINTS[BONES[i][0]]], b = j[JOINTS[BONES[i][1]]];
      if (!a || !b) { _m.makeScale(0, 0, 0); this.bones.setMatrixAt(i, _m); continue; }
      _v.subVectors(b.position, a.position);
      const len = _v.length();
      const r = Math.max(0.004, Math.min(0.018, ((a.jointRadius || 0.008) + (b.jointRadius || 0.008)) * 0.45));
      _q.setFromUnitVectors(_up, _v.multiplyScalar(len > 1e-6 ? 1 / len : 0));
      _v2.addVectors(a.position, b.position).multiplyScalar(0.5);
      _m.compose(_v2, _q, _s.set(r, Math.max(len, 1e-4), r));
      this.bones.setMatrixAt(i, _m);
    }
    this.joints.instanceMatrix.needsUpdate = true; this.bones.instanceMatrix.needsUpdate = true;
  }
}

/** Our own simple controller visual: a neutral handle with a tracking ring. */
function controllerVisual() {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0x3c4148 }), light = new THREE.MeshLambertMaterial({ color: 0xd8d3ca });
  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, 0.085, 4, 12), mat);
  handle.rotation.x = -1.0; handle.position.set(0, -0.035, 0.05);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 10), mat); head.position.set(0, 0, 0.012);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 8, 28), light); ring.position.set(0, 0.012, -0.01); ring.rotation.x = 0.5;
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.004, 14), light); pad.position.set(0, 0.026, 0.012);
  g.add(handle, head, ring, pad); g.visible = false; g.userData.dynamic = true;
  return g;
}

export class Input {
  constructor(app) {
    this.app = app;
    this.listeners = { select: [], primary: [], secondary: [], hover: [] };
    this.pointer = { origin: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), active: false, source: 'mouse' };
    this.hands = [0, 1].map(() => ({ tracked: false, grip: new THREE.Vector3(), pinch: false, joints: null }));
    this.hover = null; this.hoverDist = 2;
    this.forceGaze = false;
    this.dwell = { t: 0, target: null, blocked: false };
    this.mouse = { x: 0, y: 0, has: false, touch: false };
    this.ptrs = new Map();
    this.drag = { id: -1, x: 0, y: 0, moved: 0, look: false, t: 0 };
    this.lastEmptySelect = -9; this.lastWheel = -9; this.touchPeak = 0;
    this.slots = [];
    this.activeSlot = -1;
    this.qaPointer = null;
    this.dom = null;
    // visuals
    this.visuals = new THREE.Group(); this.visuals.name = 'input-visuals';
    const dot = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, depthWrite: false, transparent: true, opacity: 0.95, toneMapped: false }));
    const rim = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.5, 24), new THREE.MeshBasicMaterial({ color: 0x1c2530, depthTest: false, depthWrite: false, transparent: true, opacity: 0.7, toneMapped: false }));
    dot.renderOrder = 31; rim.renderOrder = 30;
    this.reticle = new THREE.Group(); this.reticle.add(dot, rim); this.reticle.visible = false;
    this.ring = createRing(1, 0xffffff, 0.3); this.ring.group.visible = false;
    this.ring.fill.renderOrder = 33; this.ring.track.renderOrder = 32;
    const rg = new THREE.CylinderGeometry(0.0012, 0.0035, 1, 6, 1, true); rg.translate(0, 0.5, 0); rg.rotateX(-Math.PI / 2);
    this.ray = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, toneMapped: false, depthWrite: false }));
    this.ray.visible = false; this.ray.frustumCulled = false;
    this.visuals.add(this.reticle, this.ring.group, this.ray);
    this.visuals.traverse(o => { o.userData.dynamic = true; });
  }

  // ---- events ----
  /** on(type, fn, { always }) types: select, primary, secondary, hover. Listeners are skipped while paused unless always. */
  on(type, fn, opts) { if (this.listeners[type]) this.listeners[type].push({ fn, always: !!(opts && opts.always) }); return fn; }
  off(type, fn) { const l = this.listeners[type]; if (!l) return; const i = l.findIndex(x => x.fn === fn); if (i >= 0) l.splice(i, 1); }
  emit(type, info) {
    const l = this.listeners[type]; if (!l) return;
    const paused = this.app.paused;
    for (let i = 0; i < l.length; i++) { const x = l[i]; if (paused && !x.always) continue; try { x.fn(info || {}); } catch (e) { this.app.reportError(e, 'input listener'); } }
  }

  // ---- DOM (mouse, touch, keyboard) ----
  attachDOM(el) {
    this.dom = el;
    const ndc = e => { const r = el.getBoundingClientRect(); this.mouse.x = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1; this.mouse.y = -(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1); this.mouse.has = true; };
    el.addEventListener('pointerdown', e => {
      this.app.audio.unlock();
      ndc(e); this.mouse.touch = e.pointerType === 'touch';
      this.ptrs.set(e.pointerId, 1); this.touchPeak = Math.max(this.touchPeak, this.ptrs.size);
      if (this.ptrs.size === 1) { this.touchPeak = 1; this.drag.id = e.pointerId; this.drag.x = e.clientX; this.drag.y = e.clientY; this.drag.moved = 0; this.drag.look = false; this.drag.t = performance.now(); this.drag.button = e.button; }
      try { el.setPointerCapture(e.pointerId); } catch { /* not supported */ }
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId === this.drag.id && this.ptrs.size === 1) {
        const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
        this.drag.moved += Math.abs(dx) + Math.abs(dy); this.drag.x = e.clientX; this.drag.y = e.clientY;
        if (this.drag.moved > INPUT.dragPx) this.drag.look = true;
        if (this.drag.look && !this.app.xrPresenting()) { this.app.look.yaw += dx * INPUT.lookSpeed; this.app.look.pitch = Math.max(-1.1, Math.min(1.1, this.app.look.pitch + dy * INPUT.lookSpeed)); this.app.applyLook(); }
      }
      if (!this.drag.look || e.pointerType !== 'touch') ndc(e);
    });
    const up = e => {
      const had = this.ptrs.delete(e.pointerId);
      if (!had || this.ptrs.size > 0) return;
      const quick = performance.now() - this.drag.t < 500;
      if (this.touchPeak >= 2) { if (quick) this._action('secondary', 'touch'); }
      else if (!this.drag.look && this.drag.button === 0) { ndc(e); this._refreshPointer(); this._pick(); this._select(e.pointerType === 'touch' ? 'touch' : 'mouse'); }
      this.drag.id = -1; this.touchPeak = 0;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', e => { this.ptrs.delete(e.pointerId); this.drag.id = -1; });
    el.addEventListener('contextmenu', e => { e.preventDefault(); this._action('primary', 'mouse'); });
    el.addEventListener('wheel', e => { if (e.deltaY > 0 && this.app.time - this.lastWheel > 0.4) { this.lastWheel = this.app.time; this._action('primary', 'mouse'); } }, { passive: true });
    window.addEventListener('keydown', e => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t && t.closest && t.closest('button, a, input, select, textarea')) return;
      const k = e.code;
      if (k === 'Enter') { this._refreshPointer(); this._pick(); this._select('keyboard'); }
      else if (k === 'Space' || k === 'KeyF') { e.preventDefault(); this._action('primary', 'keyboard'); }
      else if (k === 'Escape' || k === 'KeyM') this._action('secondary', 'keyboard');
      else if (k === 'KeyQ' || k === 'ArrowLeft') this.app.comfort.snapTurn(-1);
      else if (k === 'KeyE' || k === 'ArrowRight') this.app.comfort.snapTurn(1);
      else return;
      this.app.audio.unlock();
    });
  }

  // ---- XR (hands and controllers) ----
  attachXR(renderer, rig) {
    for (let i = 0; i < 2; i++) {
      const ray = renderer.xr.getController(i), hand = renderer.xr.getHand(i);
      const slot = { i, ray, hand, connected: false, isHand: false, handed: 'none', gamepad: null, selecting: false,
        flick: createFlickDetector(), prevA: false, prevB: false, stick: 0, handVis: new HandVisual(), ctrlVis: controllerVisual() };
      ray.addEventListener('connected', e => { const src = e.data || {}; slot.connected = true; slot.isHand = !!src.hand; slot.handed = src.handedness || 'none'; slot.gamepad = src.gamepad || null; slot.flick.reset(); });
      ray.addEventListener('disconnected', () => { slot.connected = false; slot.gamepad = null; slot.selecting = false; if (this.activeSlot === i) this.activeSlot = -1; });
      ray.addEventListener('selectstart', () => {
        slot.selecting = true; this.activeSlot = i; this.app.audio.unlock();
        if (slot.isHand && isPalmUp(hand.joints, slot.handed)) { this._action('secondary', 'hand'); return; }
        this._refreshPointer(); this._pick(); this._select(slot.isHand ? 'hand' : 'controller');
      });
      ray.addEventListener('selectend', () => { slot.selecting = false; });
      ray.add(slot.ctrlVis);
      rig.add(ray, hand, slot.handVis.group);
      this.slots.push(slot);
    }
  }
  _tracked(slot) { return slot.connected && slot.ray.visible; }
  /** The Object3D of the pointer the user is aiming with (for carrying tools), or null for gaze / desktop. */
  activeRayObject() {
    if (!this.app.xrPresenting() || this.pointer.source === 'gaze') return null;
    const s = this.slots[this.activeSlot];
    return s && this._tracked(s) ? s.ray : null;
  }

  _pollXR(time) {
    let any = false;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i], h = this.hands[i], tracked = this._tracked(s);
      h.tracked = tracked; h.pinch = s.selecting; h.joints = s.isHand ? s.hand.joints : null;
      s.ctrlVis.visible = tracked && !s.isHand;
      s.handVis.update(tracked && s.isHand ? s.hand : null);
      if (!tracked) continue;
      any = true;
      s.ray.getWorldPosition(h.grip);
      if (s.isHand) {
        if (!s.selecting) { const f = s.flick.update(s.hand.joints, time); if (f) { this.activeSlot = i; this._action(f, 'hand'); } }
      } else if (s.gamepad) {
        const b = s.gamepad.buttons, ax = s.gamepad.axes;
        const A = !!(b[4] && b[4].pressed), B = !!(b[5] && b[5].pressed);
        if (A && !s.prevA) { this.activeSlot = i; this._action('primary', 'controller'); }
        if (B && !s.prevB) { this.activeSlot = i; this._action('secondary', 'controller'); }
        s.prevA = A; s.prevB = B;
        const x = ax.length >= 4 ? ax[2] : (ax[0] || 0);
        if (s.stick === 0 && Math.abs(x) > INPUT.stickOn) { s.stick = Math.sign(x); this.app.comfort.snapTurn(s.stick); }
        else if (s.stick !== 0 && Math.abs(x) < INPUT.stickOff) s.stick = 0;
      }
    }
    if (any && (this.activeSlot < 0 || !this._tracked(this.slots[this.activeSlot]))) {
      this.activeSlot = this._tracked(this.slots[1]) && this.slots[1].handed === 'right' ? 1 : this._tracked(this.slots[0]) ? 0 : 1;
    }
    return any;
  }

  // ---- pointer ----
  mode() {
    if (this.qaPointer) return 'mouse';
    if (this.app.xrPresenting()) {
      if (this.forceGaze || this.app.save.settings.gaze) return 'gaze';
      const s = this.slots[this.activeSlot];
      if (s && this._tracked(s)) return s.isHand ? 'hand' : 'controller';
      return 'gaze';
    }
    if (this.forceGaze || this.app.save.settings.gaze) return 'gaze';
    return this.mouse.touch ? 'touch' : 'mouse';
  }
  /** Words for the how-to-play card, for the device in use right now. */
  describe() {
    const m = this.mode();
    if (m === 'hand') return { point: 'Aim with your hand. It can rest in your lap.', select: 'Pinch thumb and index finger.', primary: 'Flick your thumb forward along your index finger.', secondary: 'flick your thumb backward' };
    if (m === 'controller') return { point: 'Aim the controller.', select: 'Pull the trigger.', primary: 'Press A or X.', secondary: 'press B or Y' };
    if (m === 'gaze') return { point: 'Look at something.', select: 'Keep looking until the ring fills.', primary: 'Look at the Next or Do button.', secondary: 'look at the Menu button' };
    if (m === 'touch') return { point: 'Drag to look around.', select: 'Tap it.', primary: 'Double tap an empty spot.', secondary: 'tap the Menu button' };
    return { point: 'Move the mouse. Drag to look around.', select: 'Click it.', primary: 'Press Space or right-click.', secondary: 'press Esc' };
  }

  _refreshPointer() {
    const p = this.pointer, cam = this.app.camera;
    if (this.qaPointer) { p.origin.copy(this.qaPointer.origin); p.dir.copy(this.qaPointer.dir).normalize(); p.active = true; p.source = 'mouse'; return; }
    const m = this.mode();
    p.source = m;
    if (m === 'hand' || m === 'controller') {
      const s = this.slots[this.activeSlot];
      s.ray.getWorldPosition(p.origin); s.ray.getWorldQuaternion(_q);
      p.dir.set(0, 0, -1).applyQuaternion(_q).normalize(); p.active = true;
    } else if (m === 'gaze' || !this.mouse.has) {
      cam.getWorldPosition(p.origin); cam.getWorldDirection(p.dir); p.active = true;
    } else {
      cam.updateMatrixWorld(true);
      cam.getWorldPosition(p.origin);
      p.dir.set(this.mouse.x, this.mouse.y, 0.5).unproject(cam).sub(p.origin).normalize(); p.active = true;
    }
  }

  _pick() {
    const p = this.pointer, ui = this.app.ui, it = this.app.interact;
    let target = null, dist = -1;
    const du = ui.pick(p.origin, p.dir);
    if (du >= 0) { target = ui.hit; dist = du; }
    if (!ui.top) {
      const dw = it.pick(p.origin, p.dir);
      if (dw >= 0 && (dist < 0 || dw < dist)) { target = it.hit; dist = dw; }
    }
    this.hoverDist = dist >= 0 ? dist : 2.5;
    if (target !== this.hover) {
      const old = this.hover; this.hover = target;
      if (old && old.onHover) old.onHover(false);
      if (target && target.onHover) target.onHover(true);
      if (target && target.selectable) {
        if (p.source === 'gaze' && target.instant && target.onEnter) target.onEnter();      // look-to-strike for timing games
      }
      this.dwell.t = 0; this.dwell.target = target;
      if (!target || !target.selectable) this.dwell.blocked = false;
      this.emit('hover', { target });
    }
    return target;
  }

  _select(source) {
    const t = this.hover;
    if (t && t.selectable && t.enabled !== false) {
      t.onSelect({ source });
      this.emit('select', { target: t, source });
      this.lastEmptySelect = -9;
      return;
    }
    this.emit('select', { target: null, source });
    if (t && t.isPanel) return;                      // clicking a panel background does nothing
    if (source === 'hand' || source === 'controller') this._action('primary', source);
    else if (source === 'mouse' || source === 'touch') {
      const now = performance.now() / 1000;
      if (now - this.lastEmptySelect < INPUT.doubleTap) { this.lastEmptySelect = -9; this._action('primary', source); } else this.lastEmptySelect = now;
    }
  }

  _action(type, source) {
    if (this.app.ui.handleAction(type)) return;
    if (type === 'secondary') { this.emit('secondary', { source }); this.app.onSecondary(); return; }
    this.emit('primary', { source });
  }

  // ---- QA / tests ----
  /** Aim the QA pointer from the camera at a world point (or pass null to release it). */
  aimAt(point) {
    if (!point) { this.qaPointer = null; return; }
    if (!this.qaPointer) this.qaPointer = { origin: new THREE.Vector3(), dir: new THREE.Vector3() };
    this.app.camera.updateMatrixWorld(true);
    this.app.camera.getWorldPosition(this.qaPointer.origin);
    this.qaPointer.dir.copy(point).sub(this.qaPointer.origin).normalize();
    this._refreshPointer(); this._pick();
  }
  /** Fire an action as if the user did it: 'select' | 'primary' | 'secondary'. */
  simulate(type) { if (type === 'select') { this._refreshPointer(); this._pick(); this._select('mouse'); } else this._action(type, 'keyboard'); }

  // ---- per frame ----
  update(dt, time) {
    const app = this.app, xr = app.xrPresenting();
    if (xr) this._pollXR(time);
    this._refreshPointer();
    this._pick();
    const p = this.pointer, mode = p.source, gaze = mode === 'gaze' && !this.qaPointer;
    // dwell selection (gaze only)
    const d = this.dwell;
    let fill = 0;
    if (gaze && this.hover && this.hover.selectable && this.hover.enabled !== false && !d.blocked && !this.hover.instant) {
      d.t += dt;
      fill = Math.max(0, (d.t - INPUT.dwellArm) / INPUT.dwellFill);
      if (fill >= 1) { d.blocked = true; d.t = 0; fill = 0; this._select('gaze'); }
    } else if (!this.hover || !this.hover.selectable) { d.t = 0; d.blocked = false; }
    // visuals
    const showRet = (xr || gaze) && p.active;
    this.reticle.visible = showRet;
    this.ring.group.visible = showRet && fill > 0;
    if (showRet) {
      const dist = Math.max(0.3, this.hoverDist);
      _v.copy(p.dir).multiplyScalar(dist).add(p.origin);
      app.camera.getWorldQuaternion(_q);
      const k = dist * 0.0075;
      this.reticle.position.copy(_v); this.reticle.quaternion.copy(_q); this.reticle.scale.setScalar(k);
      if (fill > 0) { this.ring.group.position.copy(_v); this.ring.group.quaternion.copy(_q); this.ring.group.scale.setScalar(dist * 0.03); this.ring.set(fill); }
    }
    const showRay = xr && (mode === 'hand' || mode === 'controller');
    this.ray.visible = showRay;
    if (showRay) {
      this.ray.position.copy(p.origin);
      _m.lookAt(p.origin, _v.copy(p.origin).add(p.dir), _up); this.ray.quaternion.setFromRotationMatrix(_m);
      this.ray.scale.set(1, 1, Math.min(1.4, Math.max(0.2, this.hoverDist - 0.05)));
    }
  }
}

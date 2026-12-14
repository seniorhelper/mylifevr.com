// Comfort: fade-teleport (the only way the engine ever moves the user), soft vignette during fades,
// seated height, snap turn (always user initiated) and the break reminder.
import * as THREE from '../three.js';
import { canvasTexture } from '../kit/util.js';

const _h = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const FADE_COLOR = 0x0c0f13;       // never white
export const DESK_PITCH = -0.15;   // desktop / phone: look slightly down on arrival (the resting gaze angle)

export class Comfort {
  constructor(app) {
    this.app = app;
    this.alpha = 0; this.from = 0; this.to = 0; this.t = 0; this.dur = 0; this.waiters = [];
    this.fade = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 12),
      new THREE.MeshBasicMaterial({ color: FADE_COLOR, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
    this.fade.renderOrder = 1000; this.fade.visible = false; this.fade.frustumCulled = false;
    const vt = canvasTexture('comfort-vignette', (c, w, h) => {
      const g = c.createRadialGradient(w / 2, h / 2, w * 0.18, w / 2, h / 2, w * 0.5);
      g.addColorStop(0, 'rgba(12,15,19,0)'); g.addColorStop(0.7, 'rgba(12,15,19,0.75)'); g.addColorStop(1, 'rgba(12,15,19,1)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    }, { size: 256, wrap: false });
    this.vignette = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9),
      new THREE.MeshBasicMaterial({ map: vt, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
    this.vignette.position.z = -0.25; this.vignette.renderOrder = 999; this.vignette.visible = false; this.vignette.frustumCulled = false;
    app.camera.add(this.fade, this.vignette);
    this.playTime = 0; this.nextBreak = 30 * 60;
    this.lift = 0;
  }

  /** Fade the view to `alpha` (1 = dark) over `seconds`. Resolves when done. */
  fadeTo(alpha, seconds = 0.25) {
    return new Promise(resolve => {
      this.from = this.alpha; this.to = alpha; this.t = 0; this.dur = Math.max(0, seconds);
      this.waiters.push(resolve);
      if (this.dur === 0) this._apply(1);
    });
  }
  _apply(k) {
    const e = k * k * (3 - 2 * k);
    this.alpha = this.from + (this.to - this.from) * e;
    this.fade.material.opacity = this.alpha; this.fade.visible = this.alpha > 0.002;
    const vig = this.app.save.settings.vignette && this.alpha < 0.999;
    this.vignette.material.opacity = Math.min(1, this.alpha * 1.8); this.vignette.visible = vig && this.alpha > 0.002;
    if (k >= 1) { const w = this.waiters; this.waiters = []; for (const fn of w) fn(); }
  }

  /** Seated support: how far to raise the rig so a seated user sees from a standing eye height. */
  computeLift() {
    const app = this.app, mode = app.save.settings.height;
    if (!app.xrPresenting()) { this.lift = 0; return 0; }
    const y = app.camera.position.y;      // head height above the real floor (local-floor space)
    if (mode === 'standing' && !app._floorOffset) this.lift = 0;
    else if (mode === 'seated' || y < 1.25) this.lift = Math.max(0, Math.min(1.2, 1.55 - y));
    else this.lift = 0;
    return this.lift;
  }

  /**
   * Place the user on a station { pos: [x,y,z], yaw }. Rotates the rig so the direction the head faces now
   * becomes the station yaw, and puts the head above the station point. Call only while the view is dark.
   */
  teleport(station) {
    const app = this.app, rig = app.rig, cam = app.camera;
    const pos = station.pos || [0, 0, 0], yaw = station.yaw || 0;
    if (app.xrPresenting()) {
      _e.setFromQuaternion(cam.quaternion, 'YXZ');          // head pose inside the rig
      const ry = yaw - _e.y;
      rig.rotation.set(0, ry, 0);
      const s = Math.sin(ry), c = Math.cos(ry), lx = cam.position.x, lz = cam.position.z;
      rig.position.set(pos[0] - (lx * c + lz * s), pos[1] + this.computeLift(), pos[2] - (-lx * s + lz * c));
    } else {
      rig.rotation.set(0, yaw, 0);
      rig.position.set(pos[0], pos[1], pos[2]);
      app.camera.position.set(0, 1.6, 0);
      app.look.yaw = 0; app.look.pitch = Number.isFinite(station.pitch) ? station.pitch : DESK_PITCH;
      app.applyLook();
    }
    rig.updateMatrixWorld(true);
  }

  /** User-initiated snap turn around the head. dir: -1 = left, +1 = right. */
  snapTurn(dir) {
    const app = this.app, rig = app.rig;
    const a = -dir * (app.save.settings.snap || 30) * Math.PI / 180;
    app.camera.getWorldPosition(_h);
    const dx = rig.position.x - _h.x, dz = rig.position.z - _h.z, s = Math.sin(a), c = Math.cos(a);
    rig.position.x = _h.x + dx * c + dz * s;
    rig.position.z = _h.z - dx * s + dz * c;
    rig.rotation.y += a;
    rig.updateMatrixWorld(true);
    app.audio.ui('tick');
  }

  update(dt, playing) {
    if (this.waiters.length || this.alpha !== this.to) {
      this.t += dt;
      this._apply(this.dur > 0 ? Math.min(1, this.t / this.dur) : 1);
    }
    if (playing) {
      this.playTime += dt;
      if (this.playTime >= this.nextBreak) {
        this.nextBreak += 30 * 60;
        this.app.ui.toast('You have been playing for a while. This is a good moment for a short break.', 9);
      }
    }
  }
}

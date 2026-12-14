// World interaction: selectable objects picked through cheap sphere / box proxies, a steady hover highlight,
// name tags, calm hint markers, and the "carry" helper that holds a tool for the user.
import * as THREE from '../three.js';

const _c = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3();
const _inv = new THREE.Matrix4(), _box = new THREE.Box3(), _sph = new THREE.Sphere();
const hiCache = new WeakMap();

function highlightMaterial(m) {
  let h = hiCache.get(m);
  if (h) return h;
  h = m.clone();
  if (h.emissive) { h.emissive = h.emissive.clone().add(new THREE.Color(0.2, 0.17, 0.1)); }
  else if (h.color) h.color = h.color.clone().lerp(new THREE.Color(1, 1, 1), 0.3);
  hiCache.set(m, h);
  return h;
}

export class Interact {
  constructor(app) {
    this.app = app;
    this.handles = [];
    this.scope = 'global';      // every handle remembers the scope it was added in; clear(scope) removes them
    this.hit = null;
    this.tag = null;            // one shared name tag
    this.hovered = null;
    this.markerGeo = new THREE.ConeGeometry(0.035, 0.08, 12).rotateX(Math.PI);
    this.markerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, depthTest: false, transparent: true, opacity: 0.95 });
    this.markers = new THREE.Group(); this.markers.name = 'hint-markers';
  }

  /**
   * add(object3D, { label, radius?, box?, onSelect(h), onHover?(on, h), enabled=true, hint=false, highlight=true })
   * radius: pick sphere radius in meters (default: bounding sphere * 0.9, min 0.06). box: THREE.Box3 in the object's local space.
   */
  add(object3D, opts = {}) {
    const it = this;
    const h = {
      selectable: true, object: object3D, label: opts.label || '', enabled: opts.enabled !== false,
      radius: 0.06, center: new THREE.Vector3(), box: opts.box || null, scope: this.scope,
      highlight: opts.highlight !== false, _hint: false, marker: null, swapped: null, data: opts.data,
      userSelect: opts.onSelect || null, userHover: opts.onHover || null,
      onSelect(info) { if (h.enabled && h.userSelect) h.userSelect(h, info); },
      onHover(on) { it._hover(h, on); if (h.userHover) h.userHover(on, h); },
      remove() { it.remove(h); }
    };
    Object.defineProperty(h, 'hint', { get: () => h._hint, set: v => it._setHint(h, !!v) });
    // proxy sphere from the object's bounds, expressed in the object's local frame
    object3D.updateWorldMatrix(true, true);
    _box.setFromObject(object3D);
    if (!_box.isEmpty()) {
      _box.getBoundingSphere(_sph);
      h.center.copy(_sph.center); object3D.worldToLocal(h.center);
      h.radius = Math.max(0.06, _sph.radius * 0.9);
      h.top = _box.max.y - object3D.getWorldPosition(_p).y;
    } else h.top = 0.1;
    if (typeof opts.radius === 'number') h.radius = Math.max(0.02, opts.radius);
    this.handles.push(h);
    if (opts.hint) h.hint = true;
    return h;
  }

  remove(h) {
    const i = this.handles.indexOf(h);
    if (i < 0) return;
    this.handles.splice(i, 1);
    if (this.hovered === h) this._hover(h, false);
    this._setHint(h, false);
    if (this.app.input && this.app.input.hover === h) this.app.input.hover = null;
  }

  /** Remove every handle (or only those added in `scope`). */
  clear(scope) {
    for (let i = this.handles.length - 1; i >= 0; i--) if (!scope || this.handles[i].scope === scope) this.remove(this.handles[i]);
  }

  _hover(h, on) {
    if (on && this.hovered && this.hovered !== h) this._hover(this.hovered, false);
    if (on) {
      this.hovered = h;
      if (h.highlight && !h.swapped) {
        h.swapped = [];
        h.object.traverse(o => { if (o.isMesh && o.material && !Array.isArray(o.material) && !o.userData.noHighlight) { h.swapped.push(o, o.material); o.material = highlightMaterial(o.material); } });
      }
      if (h.label) {
        if (!this.tag) this.tag = this.app.ui.label(h.object, h.label);
        else { this.tag.set(h.label); this.tag.attach(h.object); }
        this.tag.visible = true;
      }
    } else {
      if (this.hovered === h) this.hovered = null;
      if (h.swapped) { for (let i = 0; i < h.swapped.length; i += 2) h.swapped[i].material = h.swapped[i + 1]; h.swapped = null; }
      if (this.tag && this.tag.object === h.object) this.tag.visible = false;
    }
  }

  _setHint(h, on) {
    h._hint = on;
    if (on && !h.marker) { h.marker = new THREE.Mesh(this.markerGeo, this.markerMat); h.marker.renderOrder = 9; this.markers.add(h.marker); }
    else if (!on && h.marker) { this.markers.remove(h.marker); h.marker = null; }
  }

  /** Nearest enabled handle along the ray. Returns distance or -1; the handle is left in this.hit. */
  pick(origin, dir) {
    let best = -1; this.hit = null;
    for (let i = 0; i < this.handles.length; i++) {
      const h = this.handles[i];
      if (!h.enabled || !this.app.isInWorld(h.object)) continue;
      let t = -1;
      if (h.box) {
        _inv.copy(h.object.matrixWorld).invert();
        _o.copy(origin).applyMatrix4(_inv); _d.copy(dir).transformDirection(_inv);
        t = rayBox(_o, _d, h.box);
        if (t >= 0) { _p.copy(_d).multiplyScalar(t).add(_o).applyMatrix4(h.object.matrixWorld); t = _p.distanceTo(origin); }
      } else {
        _c.copy(h.center).applyMatrix4(h.object.matrixWorld);
        t = raySphere(origin, dir, _c, h.radius);
      }
      if (t >= 0 && (best < 0 || t < best)) { best = t; this.hit = h; }
    }
    return best;
  }

  /** World position of a handle's proxy center (for QA aiming and effects). */
  centerOf(h, out) { return out.copy(h.center).applyMatrix4(h.object.matrixWorld); }

  update(dt, t) {
    const m = this.markers.children;
    if (!m.length) return;
    const bob = Math.sin(t * Math.PI) * 0.015;       // 0.5 Hz, 1.5 cm: calm
    this.markerMat.color.set(this.app.ui.accent);
    for (let i = 0; i < this.handles.length; i++) {
      const h = this.handles[i];
      if (!h.marker) continue;
      const on = h.enabled && this.app.isInWorld(h.object);
      h.marker.visible = on; if (!on) continue;
      h.object.getWorldPosition(_p);
      h.marker.position.set(_p.x, _p.y + h.top + 0.12 + bob, _p.z);
    }
  }
}

function raySphere(o, d, c, r) {
  const ox = c.x - o.x, oy = c.y - o.y, oz = c.z - o.z;
  const tca = ox * d.x + oy * d.y + oz * d.z;
  const d2 = ox * ox + oy * oy + oz * oz - tca * tca, r2 = r * r;
  if (d2 > r2) return -1;
  const thc = Math.sqrt(r2 - d2);
  if (tca + thc < 0) return -1;
  return Math.max(0, tca - thc);
}
function rayBox(o, d, b) {
  let tmin = -Infinity, tmax = Infinity;
  for (let a = 0; a < 3; a++) {
    const k = a === 0 ? 'x' : a === 1 ? 'y' : 'z';
    if (Math.abs(d[k]) < 1e-8) { if (o[k] < b.min[k] || o[k] > b.max[k]) return -1; continue; }
    let t1 = (b.min[k] - o[k]) / d[k], t2 = (b.max[k] - o[k]) / d[k];
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  if (tmax < 0) return -1;
  return Math.max(0, tmin);
}
/** Distance from a point to a ray (for "is the pointer near this?" tests). */
export function rayPointDistance(origin, dir, point) {
  const ox = point.x - origin.x, oy = point.y - origin.y, oz = point.z - origin.z;
  const t = Math.max(0, ox * dir.x + oy * dir.y + oz * dir.z);
  return Math.hypot(ox - dir.x * t, oy - dir.y * t, oz - dir.z * t);
}

/**
 * Carry: holds one object for the user. With a tracked hand or controller it rides on that pointer;
 * otherwise it sits in a steady "tool slot" low and to the right of the view.
 */
export class Carry {
  constructor(app) {
    this.app = app;
    this.slot = new THREE.Group(); this.slot.name = 'carry-slot'; this.slot.userData.dynamic = true;
    this.item = null; this.home = null;
    this.parentKind = '';
  }
  get holding() { return this.item; }

  /** take(object3D, { offset: [x,y,z], rotation: [x,y,z], scale }) */
  take(object3D, opts = {}) {
    if (this.item) this.drop();
    this.home = { parent: object3D.parent, pos: object3D.position.clone(), quat: object3D.quaternion.clone(), scale: object3D.scale.clone() };
    this.item = object3D;
    this.slot.add(object3D);
    const o = opts.offset || [0, 0, 0];
    object3D.position.set(o[0], o[1], o[2]);
    if (opts.rotation) object3D.rotation.set(opts.rotation[0], opts.rotation[1], opts.rotation[2]); else object3D.quaternion.identity();
    if (opts.scale) object3D.scale.multiplyScalar(opts.scale);
    this.update();
    return object3D;
  }

  /** Put the carried object back where it came from (same parent and transform). Returns it. */
  drop() {
    const it = this.item, h = this.home;
    if (!it) return null;
    this.item = null; this.home = null;
    if (h.parent) h.parent.add(it); else this.slot.remove(it);
    it.position.copy(h.pos); it.quaternion.copy(h.quat); it.scale.copy(h.scale);
    return it;
  }

  update() {
    if (!this.item) { if (this.slot.parent) this.slot.parent.remove(this.slot); this.parentKind = ''; return; }
    const input = this.app.input;
    const ray = input ? input.activeRayObject() : null;
    const kind = ray ? 'ray' + ray.id : 'view';
    if (kind === this.parentKind && this.slot.parent) return;
    this.parentKind = kind;
    if (ray) { ray.add(this.slot); this.slot.position.set(0, -0.02, -0.1); this.slot.rotation.set(0, 0, 0); }
    else { this.app.camera.add(this.slot); this.slot.position.set(0.27, -0.25, -0.6); this.slot.rotation.set(0.15, -0.3, 0); }
  }
}

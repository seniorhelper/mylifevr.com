// MyLifeVR animals: dogs, cats, horses and cattle (plus a cheap instanced herd).
// Every animal is ONE continuous skinned body mesh (+ one glossy detail mesh for eyes, nose, collar, tack),
// posed on the CPU at ~30 Hz. See docs/API-animals.md for the full API.
import * as THREE from '../three.js';
import { assemble } from './animal-build.js';
import { PX } from './animal-core.js';
import { dogSpec, catSpec, horseSpec, cowSpec } from './animal-specs.js';
import { horseExtra, cowExtra, catExtra } from './animal-extra.js';
import { hash, rng, canvasTexture, mergeGeometries } from './util.js';

const seedOf = (o, k) => (o.seed ?? hash(k)) >>> 0;

/** dog({ breed: 'lab'|'shepherd'|'terrier'|'beagle'|'collie'|'puppy', coat, seed, collar = true, collarColor, shadow = true }) */
export function dog(o = {}) {
  const seed = seedOf(o, 'dog' + (o.breed || 'lab'));
  const sp = dogSpec({ ...o, seed });
  return assemble(sp, { seed, shadow: o.shadow !== false, collar: o.collar !== false });
}
/** cat({ coat: 'tabby'|'black'|'orange'|'calico'|'gray'|'tuxedo', seed, shadow = true }) */
export function cat(o = {}) {
  const seed = seedOf(o, 'cat' + (o.coat || 'tabby'));
  const sp = catSpec({ ...o, seed }); sp.extra = catExtra;
  return assemble(sp, { seed, shadow: o.shadow !== false });
}
/** horse({ coat: 'bay'|'chestnut'|'palomino'|'gray'|'black'|'paint', tack = false, seed, shadow = true }) */
export function horse(o = {}) {
  const seed = seedOf(o, 'horse' + (o.coat || 'bay'));
  const sp = horseSpec({ ...o, seed }); sp.extra = horseExtra;
  const a = assemble(sp, { seed, shadow: o.shadow !== false, tack: !!o.tack, lod: o.lod });
  if (!a.def.anchors.saddle) { // no tack: seat point on the back, still follows the spine
    a.def.anchors.saddle = { bone: a.bi.spine1, p: [0, a.size.withers - 0.04, 0.78] };
    a.anchors.saddle = new THREE.Vector3(0, a.size.withers - 0.04, 0.78);
  }
  return a;
}
/** cow({ breed: 'angus'|'hereford'|'longhorn-cross', seed, shadow = true }) */
export function cow(o = {}) {
  const seed = seedOf(o, 'cow' + (o.breed || 'angus'));
  const sp = cowSpec({ ...o, seed }); sp.extra = cowExtra;
  return assemble(sp, { seed, shadow: o.shadow !== false, lod: o.lod });
}
/** calf({ breed, seed, shadow = true }) */
export function calf(o = {}) {
  const seed = seedOf(o, 'calf' + (o.breed || 'angus'));
  const sp = cowSpec({ ...o, seed }, true); sp.extra = cowExtra;
  return assemble(sp, { seed, shadow: o.shadow !== false, lod: o.lod });
}

// ------------------------------------------------------------------ herd
const HERD_POSES = [['stand', 0, 0], ['graze', 0, 0], ['graze', 0.25, 0], ['stand', -0.35, 0], ['lie', 0.2, 0]];
const herdGeo = new Map();
/** Static low-poly geometry of one cattle pose (cached). */
function herdGeometry(breed, kind, pi) {
  const key = breed + ':' + kind + ':' + pi;
  if (herdGeo.has(key)) return herdGeo.get(key);
  const [pose, yaw, s] = HERD_POSES[pi];
  const a = (kind === 'calf' ? calf : cow)({ breed, lod: 1, seed: 12, shadow: false });
  a.pose(pose, { snap: true });
  a.X[PX.n1y] = yaw * 0.6; a.X[PX.hy] = yaw * 0.4; a.refresh();
  const m = a.meshes[0], g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(m.pa.array), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(m.na.array), 3));
  g.setAttribute('uv', m.mesh.geometry.attributes.uv);
  g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(m.mesh.geometry.attributes.color.array), 3));
  g.setIndex(m.mesh.geometry.index);
  g.computeBoundingSphere(); g.computeBoundingBox();
  const out = { geo: g, mat: m.mesh.material, size: a.size };
  a.dispose();
  herdGeo.set(key, out);
  return out;
}
/**
 * herd({ count = 30, area = [w, d] | radius, seed, breed = 'angus' | 'mixed', calves = 0.15, center = [0,0] })
 * Cheap static cattle (standing, grazing, lying), merged into one mesh per breed: 1 draw call per breed + 1 for shadows.
 * Returns { group, count, positions: [{x, z, rot, kind, pose}] }.
 */
export function herd(o = {}) {
  const count = o.count ?? 30, R = rng(o.seed ?? 7), group = new THREE.Group(); group.name = 'herd';
  const area = o.area ?? 30, W = Array.isArray(area) ? area[0] : area * 2, D = Array.isArray(area) ? area[1] : area * 2, round = !Array.isArray(area);
  const breeds = o.breed === 'mixed' ? ['angus', 'hereford', 'angus', 'longhorn-cross'] : [o.breed || 'angus'];
  const items = [], placed = [];
  for (let i = 0; i < count; i++) {
    let x = 0, z = 0;
    for (let t = 0; t < 30; t++) {
      x = (R() - 0.5) * W; z = (R() - 0.5) * D;
      if (round && Math.hypot(x / (W / 2), z / (D / 2)) > 1) continue;
      if (placed.every(p => Math.hypot(p[0] - x, p[1] - z) > 2.6)) break;
    }
    placed.push([x, z]);
    const kind = R() < (o.calves ?? 0.15) ? 'calf' : 'cow', breed = R.pick(breeds), pi = R() < 0.15 ? 4 : R.int(0, 3);
    items.push({ x: x + (o.center?.[0] || 0), z: z + (o.center?.[1] || 0), rot: R() * Math.PI * 2, kind, breed, pi, s: R.range(0.93, 1.07), tone: R.range(0.88, 1.06) });
  }
  // merge every animal of one breed (cows + calves share the breed's coat material) into ONE static mesh
  const byBreed = new Map();
  for (const it of items) { if (!byBreed.has(it.breed)) byBreed.set(it.breed, []); byBreed.get(it.breed).push(it); }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  for (const [breed, list] of byBreed) {
    const geos = []; let mat = null;
    for (const it of list) {
      const hg = herdGeometry(breed, it.kind, it.pi); mat = hg.mat;
      const g = hg.geo.clone(); e.set(0, it.rot, 0); q.setFromEuler(e); sc.setScalar(it.s); p.set(it.x, 0, it.z);
      g.applyMatrix4(m4.compose(p, q, sc));
      const c = g.attributes.color.array; for (let i = 0; i < c.length; i++) c[i] *= it.tone;
      geos.push(g);
    }
    const mesh = new THREE.Mesh(mergeGeometries(geos), mat); mesh.name = 'herd-' + breed;
    for (const g of geos) g.dispose();
    group.add(mesh);
  }
  // soft contact shadows, one instanced decal
  const st = canvasTexture('blob-shadow', (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }, { size: 128, wrap: false, srgb: false });
  const sg = new THREE.PlaneGeometry(1, 1); sg.rotateX(-Math.PI / 2);
  const sm = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ map: st, transparent: true, opacity: 0.3, depthWrite: false, color: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), items.length);
  items.forEach((it, i) => {
    const k = it.kind === 'calf' ? 0.62 : 1, lie = it.pi === 4 ? 1.15 : 1;
    e.set(0, it.rot, 0); q.setFromEuler(e); sc.set(0.95 * k * lie * it.s, 1, 2.3 * k * it.s); p.set(it.x + Math.sin(it.rot) * 0.75 * k, 0.015, it.z + Math.cos(it.rot) * 0.75 * k);
    m4.compose(p, q, sc); sm.setMatrixAt(i, m4);
  });
  sm.renderOrder = 1; sm.name = 'herd-shadows'; group.add(sm);
  return { group, count: items.length, positions: items.map(it => ({ x: it.x, z: it.z, rot: it.rot, kind: it.kind, breed: it.breed, pose: HERD_POSES[it.pi][0] })) };
}

export const DOG_BREEDS = ['lab', 'shepherd', 'terrier', 'beagle', 'collie', 'puppy'];
export const CAT_COATS = ['tabby', 'black', 'orange', 'calico', 'gray', 'tuxedo'];
export const HORSE_COATS = ['bay', 'chestnut', 'palomino', 'gray', 'black', 'paint'];
export const CATTLE_BREEDS = ['angus', 'hereford', 'longhorn-cross'];

// MyLifeVR kit: shared material library on top of tex.js. Every call is cached, so equal arguments
// return the SAME material object (merged scenery then collapses to one draw call per material).
import * as THREE from '../three.js';
import { tex, texSize, hasTex, glassTexture, lightPoolAtlas, viewTexture, earthTexture } from './tex.js';

const cache = new Map();
const memo = (key, make) => { let m = cache.get(key); if (!m) { m = make(); m.name = key; cache.set(key, m); } return m; };

// Glossy surfaces get MeshPhongMaterial; everything else is MeshLambertMaterial.
const FINISH = {
  'tile-subway': { shininess: 70, specular: 0x4a4a4a }, 'tile-wall': { shininess: 60, specular: 0x3a3a3a }, 'tile-floor': { shininess: 45, specular: 0x242424 },
  'tile-bath': { shininess: 50, specular: 0x2c2c2c }, 'tile-quarry': { shininess: 18, specular: 0x141414 }, 'vinyl-hospital': { shininess: 55, specular: 0x262626 },
  'vinyl-school': { shininess: 45, specular: 0x202020 }, 'concrete-polished': { shininess: 40, specular: 0x1e1e1e }, 'stainless': { shininess: 60, specular: 0x8a8a8a },
  'brushed-metal': { shininess: 45, specular: 0x6a6a6a }, 'corrugated': { shininess: 30, specular: 0x444444 }, 'frp': { shininess: 25, specular: 0x1c1c1c },
  'glass-block': { shininess: 80, specular: 0x666666 }, 'oak': { shininess: 30, specular: 0x161616 }, 'walnut': { shininess: 30, specular: 0x161616 },
  'maple': { shininess: 30, specular: 0x161616 }, 'laminate': { shininess: 30, specular: 0x161616 },
};
// Default tints (multiplied with the texture) for named variants that reuse a texture.
const VARIANT = {
  'flat-white': { tex: 'drywall', color: '#f1efea' }, 'ceiling-flat': { tex: 'drywall', color: '#f1efea' },
  'barn-red': { tex: 'barn-wood', color: '#b5665a' }, 'paneling-dark': { tex: 'paneling', color: '#9a8f86' },
  'cinder-block-cream': { tex: 'cinder-block', color: '#e4ddcc' }, 'cinder-block-gray': { tex: 'cinder-block', color: '#c4c6c4' },
  'beadboard-sage': { tex: 'beadboard', color: '#b9c4b0' },
};
/** Names accepted by mat(): every tex.js texture plus these tinted variants. */
export const MAT_VARIANTS = Object.keys(VARIANT);

const hexOf = c => '#' + new THREE.Color(c).getHexString();

/**
 * Shared textured material by surface name (a tex.js texture name or a MAT_VARIANTS name).
 * opts: { color (tint), vc=false (vertexColors, used by room.js baked lighting), phong (force true/false), shininess, specular,
 *         surface: [w, h] meters of a 0..1-UV surface -> texture repeat at real-world scale, repeat: [u, v] (explicit),
 *         side, transparent, opacity }
 */
export function mat(name, opts = {}) {
  const v = VARIANT[name], tname = v ? v.tex : name;
  if (!hasTex(tname)) throw new Error('mat: unknown surface "' + name + '"');
  const color = opts.color != null ? hexOf(opts.color) : v ? v.color : '#ffffff';
  let repeat = opts.repeat || null;
  if (opts.surface) { const s = texSize(tname); repeat = [opts.surface[0] / s[0], opts.surface[1] / s[1]]; }
  const fin = FINISH[tname], phong = opts.phong != null ? !!opts.phong : !!fin;
  const key = ['mat', tname, color, opts.vc ? 1 : 0, phong ? 1 : 0, opts.shininess ?? '', opts.specular ?? '', repeat ? repeat.map(n => +n.toFixed(3)).join('x') : '', opts.side ?? '', opts.transparent ? opts.opacity ?? 1 : ''].join('|');
  return memo(key, () => {
    let map = tex(tname);
    if (repeat) { map = map.clone(); map.repeat.set(repeat[0], repeat[1]); map.needsUpdate = true; }
    const p = { map, color: new THREE.Color(color), vertexColors: !!opts.vc, side: opts.side ?? THREE.FrontSide };
    if (opts.transparent) { p.transparent = true; p.opacity = opts.opacity ?? 1; }
    if (!phong) return new THREE.MeshLambertMaterial(p);
    return new THREE.MeshPhongMaterial({ ...p, shininess: opts.shininess ?? (fin ? fin.shininess : 30), specular: new THREE.Color(opts.specular ?? (fin ? fin.specular : 0x222222)) });
  });
}

/** Texture repeat [u, v] that maps `name` at real-world scale onto a w x h meter surface with 0..1 UVs. */
export function repeatFor(name, w, h) { const v = VARIANT[name], s = texSize(v ? v.tex : name); return [w / s[0], h / s[1]]; }

/**
 * Rewrite a geometry's UVs by box projection so a texture maps at real-world scale whatever the mesh size
 * (then ONE shared material from mat(name) fits every prop: no per-size clones, fewer draw calls).
 * size: texture name or [metersU, metersV]. Returns the geometry.
 */
export function worldUV(geometry, size = 1) {
  const s = typeof size === 'string' ? texSize(VARIANT[size] ? VARIANT[size].tex : size) : Array.isArray(size) ? size : [size, size];
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  const p = geometry.attributes.position, n = geometry.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = -p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u / s[0]; uv[i * 2 + 1] = v / s[1];
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

/** Painted surface. opts: { sheen: 0..1 (0 = flat wall paint, 0.3 eggshell, 0.6 semi-gloss trim, 1 enamel), flat: true = no roller texture, vc } */
export function paint(hex, opts = {}) {
  const sheen = Math.max(0, Math.min(1, opts.sheen || 0)), color = hexOf(hex);
  return memo(['paint', color, sheen.toFixed(2), opts.flat ? 1 : 0, opts.vc ? 1 : 0].join('|'), () => {
    const p = { color: new THREE.Color(color), vertexColors: !!opts.vc };
    if (!opts.flat) p.map = tex('drywall');
    if (sheen <= 0.05) return new THREE.MeshLambertMaterial(p);
    return new THREE.MeshPhongMaterial({ ...p, shininess: 12 + sheen * 70, specular: new THREE.Color(0xffffff).multiplyScalar(0.04 + sheen * 0.22) });
  });
}
/** Plain untextured color (Lambert). */
export function solid(hex) { return paint(hex, { flat: true }); }

/** Untextured vertex-colored Lambert material: one material for all trim / small parts whatever their colors. */
export function vcMat(kind = 'lambert') {
  return memo('vc|' + kind, () => kind === 'phong'
    ? new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: new THREE.Color(0x2a2a2a) })
    : new THREE.MeshLambertMaterial({ vertexColors: true }));
}

/**
 * Window / door glass (Phong, transparent, depthWrite off). opts: { tint='#dfeaf0', opacity=0.16, reflect=true (faint streak texture), frosted=false }
 * Use sparingly: transparent overdraw is expensive on Quest.
 */
export function glass(opts = {}) {
  const tint = hexOf(opts.tint ?? (opts.frosted ? '#e8eeee' : '#dfeaf0')), reflect = opts.reflect !== false && !opts.frosted, opacity = opts.opacity ?? (opts.frosted ? 0.86 : 0.16);
  return memo(['glass', tint, opacity, reflect ? 1 : 0, opts.frosted ? 1 : 0].join('|'), () => {
    const p = { color: new THREE.Color(tint), transparent: true, depthWrite: false, side: THREE.DoubleSide, shininess: 90, specular: new THREE.Color(0x777777) };
    if (reflect) { p.map = glassTexture(); p.opacity = Math.min(1, opacity / 0.16); } else p.opacity = opacity;
    return new THREE.MeshPhongMaterial(p);
  });
}

/** Unlit glowing surface for light fixtures, screens, lit windows at night. intensity scales the color (not tone mapped). vc: per-vertex colors. */
export function emissive(hex = '#fff3da', intensity = 1, opts = {}) {
  const color = hexOf(hex);
  return memo(['emissive', color, intensity, opts.vc ? 1 : 0].join('|'), () =>
    new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), vertexColors: !!opts.vc, toneMapped: false }));
}

const METALS = {
  stainless: { tex: 'stainless' }, brushed: { tex: 'brushed-metal' }, corrugated: { tex: 'corrugated' },
  chrome: { color: 0xc9cdd2, shininess: 120, specular: 0xffffff }, aluminum: { color: 0xb3b7bb, shininess: 50, specular: 0x777777 },
  galvanized: { color: 0xa6adb1, shininess: 30, specular: 0x444444 }, nickel: { color: 0xb2b0a8, shininess: 70, specular: 0x8a8a8a },
  brass: { color: 0xa98a4c, shininess: 70, specular: 0x8a7a50 }, copper: { color: 0xa9694a, shininess: 60, specular: 0x7a5a48 },
  iron: { color: 0x47474b, shininess: 20, specular: 0x2a2a2a }, black: { color: 0x26282b, shininess: 30, specular: 0x333333 },
  'gold-anodized': { color: 0xb1964e, shininess: 50, specular: 0x6a5a30 }, 'blue-anodized': { color: 0x3c5c98, shininess: 50, specular: 0x4a5a7a },
  'red-enamel': { color: 0x97302a, shininess: 80, specular: 0x666666 }, 'white-enamel': { color: 0xe6e5df, shininess: 80, specular: 0x555555 },
};
/** Names accepted by metal(). */
export const METAL_KINDS = Object.keys(METALS);
/** Shared Phong metal. kind: see METAL_KINDS. opts: { vc } */
export function metal(kind = 'stainless', opts = {}) {
  const m = METALS[kind]; if (!m) throw new Error('metal: unknown kind "' + kind + '"');
  if (m.tex) return mat(m.tex, { vc: opts.vc });
  return memo('metal|' + kind + (opts.vc ? '|vc' : ''), () => new THREE.MeshPhongMaterial({ color: m.color, shininess: m.shininess, specular: new THREE.Color(m.specular), vertexColors: !!opts.vc }));
}

/**
 * Fake-light decal material (multiplicative brightening: the surface underneath keeps its texture and gets lighter).
 * Geometry: quads a few mm off the surface, UVs from tex.POOL_UV, vertex colors = light color x strength (0..1).
 */
export function decalMat() {
  return memo('decal|pool', () => new THREE.MeshBasicMaterial({ map: lightPoolAtlas(), vertexColors: true, transparent: true, depthWrite: false, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
}
/** Unlit material showing the outside-view panorama (tex.viewTexture) or Earth from orbit (time = 'earth'). */
export function viewMat(time = 'day', kind = 'suburb') {
  return memo(['view', time, kind].join('|'), () => new THREE.MeshBasicMaterial({ map: time === 'earth' ? earthTexture() : viewTexture(time, kind), toneMapped: false }));
}

/**
 * Parse a surface spec used by room.js: 'paint:#e9e4da', 'paint:#e9e4da:0.4' (sheen), 'oak', 'brick-red', 'cinder-block:#e6dcc0' (tint), '#8899aa'.
 * Returns { material (vertex-colored, shared), size: [metersU, metersV], tint: THREE.Color (to multiply into vertex colors), key }.
 */
export function surface(spec) {
  const s = String(spec), parts = s.split(':');
  if (parts[0] === 'paint' || s[0] === '#') {
    const hex = s[0] === '#' ? s : parts[1] || '#e9e4da', sheen = +parts[2] || 0;
    return { material: sheen > 0.05 ? paint('#ffffff', { sheen, vc: true }) : mat('drywall', { vc: true }), size: texSize('drywall'), tint: new THREE.Color(hex), key: 'paint' + (sheen > 0.05 ? sheen : '') };
  }
  const name = parts[0], v = VARIANT[name], tname = v ? v.tex : name;
  const tint = new THREE.Color(parts[1] || (v ? v.color : '#ffffff'));
  return { material: mat(tname, { vc: true, color: '#ffffff' }), size: texSize(tname), tint, key: tname };
}

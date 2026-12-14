// MyLifeVR outdoor kit: soft particle effects (smoke, fire glow, water spray, dust, rain, steam).
// Each effect returns { group, update(dt, t), setIntensity(k) }. Particles are camera-facing quads drawn with one
// instanced draw call; update() writes into preallocated arrays only (no per-frame allocation). Nothing flashes:
// brightness changes are slow and small (fire glow swings < 15% at <= 1.5 Hz).
import { THREE, rng, cmat, dataTex, field, fbm, clamp, Builder, lin, mulc } from './out-core.js';

const VERT = `
attribute vec4 aPos;   // xyz center (local), w = size
attribute vec3 aMisc;  // x alpha, y rotation, z stretch (height / width)
varying vec2 vUv; varying float vA;
#include <fog_pars_vertex>
void main() {
  vUv = uv; vA = aMisc.x;
  vec4 mvPosition = modelViewMatrix * vec4(aPos.xyz, 1.0);
  float c = cos(aMisc.y), s = sin(aMisc.y);
  vec2 p = position.xy * aPos.w * vec2(1.0, aMisc.z);
  mvPosition.xy += vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = `
uniform sampler2D uMap; uniform vec3 uColor; uniform float uOpacity;
varying vec2 vUv; varying float vA;
#include <fog_pars_fragment>
void main() {
  vec4 t = texture2D(uMap, vUv);
  gl_FragColor = vec4(uColor * t.rgb, t.a * vA * uOpacity);
  #include <fog_fragment>
  #include <colorspace_fragment>
}`;
/** Soft puff texture (noisy radial falloff), linear, white RGB. */
function puffTex(kind) {
  return dataTex('o-fx-' + kind, 128, 128, (d, w, h) => {
    const f = fbm(w, 4, 4, kind === 'streak' ? 91 : 93);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, u = (x + 0.5) / w * 2 - 1, v = (y + 0.5) / h * 2 - 1;
      let a;
      if (kind === 'streak') a = clamp(1 - Math.abs(u) * 2.2, 0, 1) * clamp(1 - Math.abs(v), 0, 1);
      else if (kind === 'flame') { const r = Math.hypot(u, v * 0.8 + 0.15); a = Math.pow(clamp(1 - r, 0, 1), 1.4) * (0.7 + 0.6 * f[i]); }
      else if (kind === 'drop') { const r = Math.hypot(u, v); a = Math.pow(clamp(1 - r, 0, 1), 0.8); }
      else { const r = Math.hypot(u, v) * (0.82 + 0.36 * f[i]); a = Math.pow(clamp(1 - r, 0, 1), 1.6); }
      const o = i * 4; d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = clamp(a * 255, 0, 255);
    }
  }, { wrap: false });
}
function fxMat(kind, color, additive) {
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uMap: { value: null }, uColor: { value: new THREE.Color() }, uOpacity: { value: 1 } }]),
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: true,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  m.uniforms.uMap.value = puffTex(kind);
  const c = lin(color); m.uniforms.uColor.value.setRGB(c[0], c[1], c[2]);
  return m;
}
/**
 * Generic particle emitter. spec: { count, kind, color, additive, life: [min,max], size: [start,end], spawn(p, r) -> sets p.x,y,z,vx,vy,vz,
 * accel: [ax,ay,az], drag, alpha (peak), fadeIn (fraction), stretch, spin, seed, renderOrder }
 */
function emitter(spec) {
  const n = spec.count, r = rng(spec.seed || 7), geo = new THREE.InstancedBufferGeometry();
  const base = new THREE.PlaneGeometry(1, 1);
  geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv);
  const aPos = new Float32Array(n * 4), aMisc = new Float32Array(n * 3);
  const P = new THREE.InstancedBufferAttribute(aPos, 4), M = new THREE.InstancedBufferAttribute(aMisc, 3);
  P.setUsage(THREE.DynamicDrawUsage); M.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aPos', P); geo.setAttribute('aMisc', M); geo.instanceCount = n;
  const mat = fxMat(spec.kind || 'puff', spec.color ?? 0xffffff, !!spec.additive), mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = spec.renderOrder ?? 6; mesh.userData.dynamic = true;
  // particle state (struct of arrays)
  const px = new Float32Array(n), py = new Float32Array(n), pz = new Float32Array(n), vx = new Float32Array(n), vy = new Float32Array(n), vz = new Float32Array(n), age = new Float32Array(n), life = new Float32Array(n), rot = new Float32Array(n), spin = new Float32Array(n), sz = new Float32Array(n), on = new Uint8Array(n);
  const p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }, [l0, l1] = spec.life, [s0, s1] = spec.size, acc = spec.accel || [0, 0, 0], drag = spec.drag ?? 0, peak = spec.alpha ?? 1, fin = spec.fadeIn ?? 0.2, str = spec.stretch || 1;
  let k = 1, acc0 = 0;
  const spawn = i => {
    p.x = p.y = p.z = p.vx = p.vy = p.vz = 0; spec.spawn(p, r);
    px[i] = p.x; py[i] = p.y; pz[i] = p.z; vx[i] = p.vx; vy[i] = p.vy; vz[i] = p.vz;
    age[i] = 0; life[i] = l0 + (l1 - l0) * r(); rot[i] = r() * 6.283; spin[i] = (r() - 0.5) * (spec.spin ?? 0.4); sz[i] = 0.8 + r() * 0.4; on[i] = 1;
  };
  // prewarm: spread ages so the effect starts in steady state
  for (let i = 0; i < n; i++) { spawn(i); const a = r() * life[i]; for (let s = 0, st = a / 6; s < 6; s++) step(i, st); }
  function step(i, dt) {
    age[i] += dt; const dk = 1 - drag * dt;
    vx[i] = (vx[i] + acc[0] * dt) * dk; vy[i] = (vy[i] + acc[1] * dt) * dk; vz[i] = (vz[i] + acc[2] * dt) * dk;
    px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt; rot[i] += spin[i] * dt;
  }
  function write() {
    for (let i = 0; i < n; i++) {
      const t = clamp(age[i] / life[i], 0, 1), a = on[i] ? peak * k * (t < fin ? t / fin : 1 - (t - fin) / (1 - fin)) : 0;
      aPos[i * 4] = px[i]; aPos[i * 4 + 1] = py[i]; aPos[i * 4 + 2] = pz[i]; aPos[i * 4 + 3] = (s0 + (s1 - s0) * t) * sz[i];
      aMisc[i * 3] = Math.max(0, a); aMisc[i * 3 + 1] = rot[i]; aMisc[i * 3 + 2] = str;
    }
    P.needsUpdate = true; M.needsUpdate = true;
  }
  write();
  return {
    mesh, mat,
    update(dt) {
      dt = Math.min(dt, 0.1); acc0 += dt;
      for (let i = 0; i < n; i++) { step(i, dt); if (age[i] >= life[i]) { if (k > 0.001) spawn(i); else on[i] = 0; } }
      write();
    },
    setIntensity(v) { k = clamp(v, 0, 1); },
  };
}
function wrapFx(name, parts, extra = {}) {
  const group = new THREE.Group(); group.name = name; group.userData.dynamic = true;
  for (const p of parts) group.add(p.mesh);
  let k = 1;
  return {
    group,
    update(dt, t = 0) { for (const p of parts) p.update(dt); if (extra.update) extra.update(dt, t, k); },
    setIntensity(v) { k = clamp(v, 0, 1); for (const p of parts) p.setIntensity(k); if (extra.setIntensity) extra.setIntensity(k); },
  };
}

/** Rising smoke column. opts: { x, y, z, color = 0x6a6a6a, rate (unused, count drives density), count = 40, height = 8, spread = 1.2, wind = [0.6, 0], dark = false, seed } */
export function smoke(opts = {}) {
  const { x = 0, y = 0, z = 0, count = 40, height = 8, spread = 1.2, wind = [0.6, 0], seed = 3 } = opts, H = height;
  const e = emitter({
    count, seed, kind: 'puff', color: opts.color ?? (opts.dark ? 0x2e2c2a : 0x77746f), alpha: opts.alpha ?? 0.6, life: [H / 1.4, H / 1.0], size: [spread * 1.3, spread * 4.5], fadeIn: 0.12, spin: 0.25, drag: 0.15,
    accel: [wind[0] * 0.15, 0.05, wind[1] * 0.15],
    spawn(p, r) { p.x = x + (r() - 0.5) * spread; p.y = y + r() * 0.3; p.z = z + (r() - 0.5) * spread; p.vy = 1.0 + r() * 0.5; p.vx = (r() - 0.5) * 0.25 + wind[0] * 0.3; p.vz = (r() - 0.5) * 0.25 + wind[1] * 0.3; },
  });
  return wrapFx('smoke', [e]);
}
/** Steam / vapor: white, quick fade. opts: { x, y, z, count = 24, spread = 0.3, height = 2, seed } */
export function steam(opts = {}) {
  const { x = 0, y = 0, z = 0, count = 24, spread = 0.3, height = 2, seed = 5 } = opts;
  const e = emitter({
    count, seed, kind: 'puff', color: 0xf2f4f6, alpha: opts.alpha ?? 0.32, life: [height / 0.8, height / 0.55], size: [spread * 1.2, spread * 4], fadeIn: 0.15, drag: 0.4, accel: [0.05, 0.12, 0],
    spawn(p, r) { p.x = x + (r() - 0.5) * spread; p.y = y; p.z = z + (r() - 0.5) * spread; p.vy = 0.5 + r() * 0.3; p.vx = (r() - 0.5) * 0.15; p.vz = (r() - 0.5) * 0.15; },
  });
  return wrapFx('steam', [e]);
}
/**
 * Fire glow: layered soft additive flame shapes, a warm ground glow and an optional steady PointLight.
 * opts: { x, y, z, size = 1 (m across), light = false (adds one PointLight), smoke = true, seed }
 * Brightness swing stays < 15% at <= 1.5 Hz (two slow sines); individual flame puffs are many and small so the area never flashes.
 */
export function fireGlow(opts = {}) {
  const { x = 0, y = 0, z = 0, size = 1, seed = 9 } = opts, s = size;
  const core = emitter({
    count: Math.round(26 * Math.max(1, s)), seed, kind: 'flame', color: 0xff8a2a, additive: true, alpha: 0.55, life: [0.7, 1.2], size: [s * 0.55, s * 0.18], fadeIn: 0.25, spin: 0.6, drag: 0.5, accel: [0, 0.6, 0], stretch: 1.35, renderOrder: 7,
    spawn(p, r) { const a = r() * 6.283, d = Math.sqrt(r()) * s * 0.35; p.x = x + Math.cos(a) * d; p.y = y + 0.05; p.z = z + Math.sin(a) * d; p.vy = 0.6 + r() * 0.5; p.vx = (r() - 0.5) * 0.15; p.vz = (r() - 0.5) * 0.15; },
  });
  const hot = emitter({
    count: Math.round(14 * Math.max(1, s)), seed: seed + 1, kind: 'flame', color: 0xffd27a, additive: true, alpha: 0.45, life: [0.4, 0.7], size: [s * 0.3, s * 0.12], fadeIn: 0.3, spin: 0.5, drag: 0.5, accel: [0, 0.5, 0], stretch: 1.3, renderOrder: 8,
    spawn(p, r) { const a = r() * 6.283, d = Math.sqrt(r()) * s * 0.2; p.x = x + Math.cos(a) * d; p.y = y + 0.05; p.z = z + Math.sin(a) * d; p.vy = 0.5 + r() * 0.3; },
  });
  const parts = [core, hot];
  let sm = null;
  if (opts.smoke !== false) { sm = smoke({ x, y: y + s * 0.9, z, count: 26, height: 5 + s * 2, spread: s * 0.6, seed: seed + 2, dark: true, alpha: 0.38 }); }
  // ground glow disc + soft halo (one draw call, additive, opacity driven by a uniform-free scale)
  const gb = new Builder('fire-glow');
  gb.flat(glowDiscMat(), s * 3.2, s * 3.2, x, y + 0.03, z, { uv: false, c: [0.9, 0.42, 0.12] });
  const glowMesh = gb.build().children[0]; glowMesh.userData.dynamic = true;
  const group = new THREE.Group(); group.name = 'fire-glow'; group.userData.dynamic = true;
  for (const p of parts) group.add(p.mesh);
  if (sm) group.add(sm.group);
  group.add(glowMesh);
  let light = null;
  if (opts.light) { light = new THREE.PointLight(0xff8a3a, 2.2 * s, 6 + s * 4, 2); light.position.set(x, y + s * 0.7, z); group.add(light); }
  const baseI = light ? light.intensity : 0, gm = glowMesh.material;
  let k = 1;
  return {
    group,
    update(dt, t = 0) {
      for (const p of parts) p.update(dt); if (sm) sm.update(dt);
      const f = 1 + 0.06 * Math.sin(t * 2 * Math.PI * 1.1) + 0.04 * Math.sin(t * 2 * Math.PI * 0.43 + 1.7);   // < 15% total swing, <= 1.1 Hz
      if (light) light.intensity = baseI * f * k;
      glowMesh.scale.setScalar(0.97 + 0.03 * f); gm.opacity = 0.38 * k;
    },
    setIntensity(v) { k = clamp(v, 0, 1); for (const p of parts) p.setIntensity(k); if (sm) sm.setIntensity(k); },
  };
}
function glowDiscMat() {
  // own (uncached) material so one fire's intensity does not change another's
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  m.map = dataTex('o-fx-disc', 64, 64, (d, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const r = Math.hypot((x + 0.5) / w * 2 - 1, (y + 0.5) / h * 2 - 1), a = Math.pow(clamp(1 - r, 0, 1), 2); const o = (y * w + x) * 4; d[o] = d[o + 1] = d[o + 2] = 255 * a; d[o + 3] = 255; } }, { wrap: false });
  return m;
}
/**
 * Water spray (hose stream, sprinkler, fountain): drops on a ballistic arc plus mist.
 * opts: { from: [x,y,z], dir: [dx,dy,dz] (unit), speed = 9, spread = 0.06, count = 90, mist = true, seed }
 */
export function waterSpray(opts = {}) {
  const from = opts.from || [0, 1, 0], d0 = opts.dir || [0, 0.35, -1], dl = Math.hypot(...d0), dir = [d0[0] / dl, d0[1] / dl, d0[2] / dl], v = opts.speed || 9, sp = opts.spread ?? 0.06, seed = opts.seed || 11;
  const drops = emitter({
    count: opts.count || 140, seed, kind: 'drop', color: 0xdfe9f2, alpha: 0.85, life: [0.9, 1.3], size: [0.1, 0.32], fadeIn: 0.05, accel: [0, -9.8, 0], drag: 0.25, stretch: 1.6, spin: 0,
    spawn(p, r) { p.x = from[0]; p.y = from[1]; p.z = from[2]; const k = v * (0.9 + r() * 0.2); p.vx = (dir[0] + (r() - 0.5) * sp * 2) * k; p.vy = (dir[1] + (r() - 0.5) * sp * 2) * k; p.vz = (dir[2] + (r() - 0.5) * sp * 2) * k; },
  });
  const parts = [drops];
  if (opts.mist !== false) parts.push(emitter({
    count: 30, seed: seed + 1, kind: 'puff', color: 0xeef3f7, alpha: 0.3, life: [1.0, 1.6], size: [0.4, 1.6], fadeIn: 0.2, accel: [0, -3.5, 0], drag: 0.6,
    spawn(p, r) { p.x = from[0]; p.y = from[1]; p.z = from[2]; const k = v * (0.7 + r() * 0.3); p.vx = (dir[0] + (r() - 0.5) * sp * 4) * k; p.vy = (dir[1] + (r() - 0.5) * sp * 4) * k; p.vz = (dir[2] + (r() - 0.5) * sp * 4) * k; },
  }));
  return wrapFx('water-spray', parts);
}
/** Low drifting dust (wind over dirt, hooves, a passing truck). opts: { area: [w, d] | {x,z,w,d}, count = 30, color = 0xb59a78, height = 1.2, wind = [0.8, 0.2], seed } */
export function dust(opts = {}) {
  const A = Array.isArray(opts.area) ? { x: 0, z: 0, w: opts.area[0], d: opts.area[1] } : (opts.area || { x: 0, z: 0, w: 12, d: 12 }), w = opts.wind || [0.8, 0.2], h = opts.height || 1.2;
  const e = emitter({
    count: opts.count || 30, seed: opts.seed || 13, kind: 'puff', color: opts.color ?? 0xb59a78, alpha: opts.alpha ?? 0.38, life: [4, 7], size: [0.8, 3.2], fadeIn: 0.3, drag: 0.1, spin: 0.15,
    spawn(p, r) { p.x = A.x + (r() - 0.5) * A.w; p.y = r() * h * 0.4; p.z = A.z + (r() - 0.5) * A.d; p.vx = w[0] * (0.6 + r() * 0.6); p.vz = w[1] * (0.6 + r() * 0.6); p.vy = 0.1 + r() * 0.12; },
  });
  return wrapFx('dust', [e]);
}
/** Rain: thin soft streaks in a box around the viewer area. opts: { area: [w, d] = [24, 24], height = 12, count = 900, x = 0, z = 0, seed } */
export function rain(opts = {}) {
  const [w, d] = opts.area || [24, 24], H = opts.height || 12, x0 = opts.x || 0, z0 = opts.z || 0;
  const e = emitter({
    count: opts.count || 900, seed: opts.seed || 17, kind: 'streak', color: 0xc8d0d8, alpha: opts.alpha ?? 0.5, life: [H / 8.5, H / 8.5], size: [0.05, 0.05], fadeIn: 0.05, spin: 0, stretch: 13,
    spawn(p, r) { p.x = x0 + (r() - 0.5) * w; p.z = z0 + (r() - 0.5) * d; p.y = H * (0.9 + r() * 0.1); p.vy = -8.5; p.vx = 0.4; },
  });
  return wrapFx('rain', [e]);
}
export const FX = ['smoke', 'fireGlow', 'waterSpray', 'dust', 'rain', 'steam'];
void mulc; void field;

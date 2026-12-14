// MyLifeVR outdoor kit: sky dome + light rigs per time of day, distant backdrops, Earth from orbit.
import * as THREE from '../three.js';
import { rng, clamp, lerp, smooth, lin, mixc, mulc, hexOf, fbm, field, dataTex, cmat, noise2 } from './out-core.js';

// el/az: sun (or moon) elevation and azimuth in degrees (az 0 = -Z, 90 = +X). amb: tint for unlit distant things.
const SKY = {
  dawn:      { el: 5, az: 100, zen: 0x4b6c9f, mid: 0x9fb3cc, hor: 0xf0c8a4, glow: 0xff9d5c, glowK: 0.85, halo: 0.5, sunC: 0xffc59a, sunI: 1.5, disc: 0xffd2a0, hs: 0xa9bcd8, hg: 0x6e645a, hi: 0.85, fog: [0xe3c6ae, 40, 480], cloud: ['cumulus', 0xffd8c2, 0x9a8ea6, 0.75], amb: [0.78, 0.7, 0.7], stars: 0 },
  morning:   { el: 26, az: 110, zen: 0x3b79c2, mid: 0x86b3de, hor: 0xcfe1ee, glow: 0xfff0d0, glowK: 0.3, halo: 0.55, sunC: 0xfff0da, sunI: 2.5, disc: 0xfff6e0, hs: 0xc6dbf5, hg: 0x8a8170, hi: 0.95, fog: [0xcddfec, 55, 540], cloud: ['cumulus', 0xffffff, 0xb9c3d0, 0.85], amb: [0.96, 0.97, 1], stars: 0 },
  noon:      { el: 64, az: 160, zen: 0x2c6cbc, mid: 0x73a8dc, hor: 0xc6dcee, glow: 0xffffff, glowK: 0.15, halo: 0.6, sunC: 0xfffaf0, sunI: 2.9, disc: 0xffffff, hs: 0xc4dcf8, hg: 0x8d8574, hi: 1.0, fog: [0xc6dcee, 60, 560], cloud: ['cumulus', 0xffffff, 0xbcc6d2, 0.9], amb: [1, 1, 1], stars: 0 },
  afternoon: { el: 40, az: 235, zen: 0x3373be, mid: 0x7cadda, hor: 0xd0e0ea, glow: 0xfff2d6, glowK: 0.25, halo: 0.55, sunC: 0xfff1d8, sunI: 2.7, disc: 0xfff8e6, hs: 0xc8dbf2, hg: 0x8d8472, hi: 0.95, fog: [0xcfdfea, 55, 550], cloud: ['cumulus', 0xffffff, 0xbbc3cf, 0.85], amb: [1, 0.98, 0.95], stars: 0 },
  golden:    { el: 9, az: 262, zen: 0x4d76aa, mid: 0xa9b9c9, hor: 0xf4cf9c, glow: 0xffa24e, glowK: 0.9, halo: 0.6, sunC: 0xffbf7a, sunI: 2.3, disc: 0xffd9a0, hs: 0xc4c2cc, hg: 0x7d6a55, hi: 0.8, fog: [0xecc9a0, 45, 500], cloud: ['cumulus', 0xffd9a8, 0xa08a98, 0.8], amb: [1, 0.84, 0.66], stars: 0 },
  dusk:      { el: -5, az: 270, zen: 0x1f2c56, mid: 0x4a5082, hor: 0xd8875c, glow: 0xff7a3c, glowK: 0.95, halo: 0, sunC: 0x93a2dc, sunI: 0.85, disc: null, hs: 0x7482bc, hg: 0x3c3a4c, hi: 1.0, fog: [0x7f6f86, 35, 440], cloud: ['cumulus', 0xd98a78, 0x3c3c5e, 0.75], amb: [0.36, 0.38, 0.52], stars: 0.35, lightEl: 22 },
  night:     { el: 38, az: 215, zen: 0x060a17, mid: 0x0c1428, hor: 0x1b2540, glow: 0x30426e, glowK: 0.25, halo: 0.25, sunC: 0x9fb6ee, sunI: 0.95, disc: 'moon', hs: 0x4d62a0, hg: 0x1d2030, hi: 1.25, fog: [0x141c30, 30, 400], cloud: ['cumulus', 0x2c3858, 0x0e1322, 0.6], amb: [0.1, 0.12, 0.2], stars: 1 },
  overcast:  { el: 50, az: 180, zen: 0x98a3ad, mid: 0xb2bbc3, hor: 0xcad0d4, glow: 0xffffff, glowK: 0.12, halo: 0.25, sunC: 0xffffff, sunI: 1.0, disc: null, hs: 0xdfe6ee, hg: 0x8e8b85, hi: 1.5, fog: [0xc4cbd0, 30, 420], cloud: ['overcast', 0xd9dee2, 0x8d959d, 1], amb: [0.74, 0.76, 0.8], stars: 0 },
  storm:     { el: 45, az: 180, zen: 0x383f48, mid: 0x505963, hor: 0x717a83, glow: 0x9aa6b0, glowK: 0.2, halo: 0, sunC: 0xc9d4e2, sunI: 0.6, disc: null, hs: 0x94a0ae, hg: 0x4d4b48, hi: 1.25, fog: [0x666f78, 25, 340], cloud: ['overcast', 0x6d757e, 0x2c3138, 1], amb: [0.4, 0.42, 0.46], stars: 0 },
};
export const SKY_TIMES = Object.keys(SKY);
const dirOf = (el, az) => { const e = el * Math.PI / 180, a = az * Math.PI / 180, c = Math.cos(e); return [c * Math.sin(a), Math.sin(e), -c * Math.cos(a)]; };
/** Palette/light lookup shared by backdrops and composites. */
export function skyInfo(time = 'noon', o = {}) {
  const P = SKY[time] || SKY.noon, az = o.sunAz ?? P.az, el = o.sunEl ?? P.el;
  const sunDir = dirOf(el, az), ld = dirOf(P.lightEl ?? Math.max(el, 12), az);
  return { P, time, sunDir, az, el,
    light: { sun: [ld[0] * 100, ld[1] * 100, ld[2] * 100], sunColor: P.sunC, sunIntensity: P.sunI, sky: P.hs, ground: P.hg, hemiIntensity: P.hi },
    background: P.fog[0], fog: P.fog.slice() };
}

// ------------------------------------------------------------ sky textures (stored linear: exact soft alpha)
const glowTex = () => dataTex('o-sunglow', 128, 128, (d, w, h) => {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const r = Math.hypot(x - w / 2 + 0.5, y - h / 2 + 0.5) / (w / 2), i = (y * w + x) * 4;
    const core = clamp((0.05 - r) * 60, 0, 1), fade = clamp(1 - r, 0, 1), halo = Math.exp(-r * 11) * 0.7 + Math.exp(-r * 4) * 0.16, v = clamp(core + halo * fade * fade, 0, 1);
    d[i] = d[i + 1] = d[i + 2] = 255 * v; d[i + 3] = 255;
  }
}, { wrap: false });
const moonTex = () => dataTex('o-moon', 128, 128, (d, w, h) => {
  const f = fbm(w, 3, 4, 77);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const r = Math.hypot(x - w / 2 + 0.5, y - h / 2 + 0.5) / (w / 2 - 2), i = (y * w + x) * 4;
    const v = (0.5 + 0.38 * smooth(clamp((f[i >> 2] - 0.35) * 3, 0, 1))) * (1 - 0.25 * r * r);
    d[i] = 255 * v; d[i + 1] = 255 * v * 0.98; d[i + 2] = 255 * v * 0.93; d[i + 3] = 255 * clamp((1 - r) * 30, 0, 1);
  }
}, { wrap: false });
function cloudTex(kind) {
  return dataTex('o-cloud-' + kind, 1024, 1024, (d, w, h) => {
    const a = fbm(w, kind === 'overcast' ? 3 : 4, 6, 201), b = fbm(w, 9, 4, 207), wsp = kind === 'wispy';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let den = a[wsp ? ((y * 3) % h) * w + x : i] + (b[i] - 0.5) * 0.22;
      let alpha, lum;
      if (kind === 'overcast') { alpha = 1; lum = 0.66 + 0.34 * smooth(clamp((den - 0.3) * 2.2, 0, 1)); }
      else {
        const th = wsp ? 0.56 : 0.535;
        alpha = smooth(clamp((den - th) / (wsp ? 0.2 : 0.09), 0, 1)) * (wsp ? 0.6 : 0.96);
        const thick = clamp((den - th) / 0.24, 0, 1), up = a[((y + 10) % h) * w + ((x + 6) % w)];
        lum = clamp(1 - 0.36 * thick + (den - up) * 3.2, 0.5, 1);   // gray bellies, brighter sunward rims
      }
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255 * lum * lum; d[i * 4 + 3] = 255 * alpha;
    }
  });
}

// ------------------------------------------------------------ sky
/**
 * Sky dome + matching light rig.
 * opts: { time, seed, radius = 400, sunAz, sunEl, clouds = true }
 * returns { dome (Group), light, background, fog, update(dt, t), sunDir, time }
 */
export function sky(opts = {}) {
  const { time = 'noon', seed = 1, radius: R = 400 } = opts;
  const info = skyInfo(time, opts), P = info.P, sd = info.sunDir, r = rng(seed * 13 + 5);
  const dome = new THREE.Group(); dome.name = 'sky-' + time;
  const zen = lin(P.zen), mid = lin(P.mid), hor = lin(P.hor), glow = lin(P.glow), haze = lin(P.fog[0]);
  // --- gradient dome (vertex colors)
  const els = [-90, -30, -12, -5, -2, 0, 1.5, 3, 5, 8, 12, 17, 23, 30, 38, 48, 60, 74, 90], seg = 48;
  const pos = [], col = [], idx = [];
  const sal = Math.hypot(sd[0], sd[2]) || 1;
  for (let i = 0; i < els.length; i++) {
    const e = els[i] * Math.PI / 180, y = Math.sin(e), c = Math.cos(e);
    for (let j = 0; j <= seg; j++) {
      const a = j / seg * Math.PI * 2, dx = c * Math.sin(a), dz = -c * Math.cos(a);
      pos.push(dx * R, y * R, dz * R);
      let k;
      if (y >= 0) { k = y < 0.2 ? mixc(hor, mid, smooth(y / 0.2)) : mixc(mid, zen, Math.pow(smooth((y - 0.2) / 0.8), 0.75)); }
      else k = mixc(hor, haze, smooth(clamp(-y / 0.12, 0, 1)));
      const ca = (Math.sin(a) * sd[0] - Math.cos(a) * sd[2]) / sal, cs = Math.max(0, dx * sd[0] + y * sd[1] + dz * sd[2]);
      const g = Math.pow((ca + 1) / 2, 3.2) * Math.pow(1 - Math.abs(y), 7) * P.glowK * (y < 0 ? Math.max(0, 1 + y * 8) : 1) + Math.pow(cs, 7) * P.halo * 0.5;
      col.push(k[0] + (glow[0] - k[0] * 0.5) * g, k[1] + (glow[1] - k[1] * 0.5) * g, k[2] + (glow[2] - k[2] * 0.5) * g);
    }
  }
  for (let i = 0; i < els.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + 1, c = a + seg + 1, e = c + 1; idx.push(a, b, c, b, e, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const domeMesh = new THREE.Mesh(g, cmat('o-skydome', () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, side: THREE.DoubleSide })));
  domeMesh.renderOrder = -40; domeMesh.frustumCulled = false; dome.add(domeMesh);
  // --- stars
  if (P.stars > 0) {
    const n = Math.round(1100 * P.stars), sp = new Float32Array(n * 3), sc = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const y = 0.03 + r() * 0.97, a = r() * 6.283, c = Math.sqrt(1 - y * y), b = Math.pow(r(), 5) * 0.9 + 0.06, t = r();
      sp[i * 3] = c * Math.cos(a) * R * 0.985; sp[i * 3 + 1] = y * R * 0.985; sp[i * 3 + 2] = c * Math.sin(a) * R * 0.985;
      const f = b * P.stars * smooth(clamp(y * 6, 0, 1));
      sc[i * 3] = f * (0.85 + 0.15 * t); sc[i * 3 + 1] = f * 0.92; sc[i * 3 + 2] = f * (1 - 0.15 * t);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
    const stars = new THREE.Points(sg, cmat('o-stars', () => new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending })));
    stars.renderOrder = -39; stars.frustumCulled = false; dome.add(stars);
  }
  // --- sun glow / moon
  const disc = (tex, size, color, additive, dist, opacity = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    m.position.set(sd[0] * dist, sd[1] * dist, sd[2] * dist); m.lookAt(0, 0, 0); m.renderOrder = -38; m.frustumCulled = false; dome.add(m); return m;
  };
  if (P.disc === 'moon') { disc(glowTex(), R * 0.5, 0x40528a, true, R * 0.975, 0.6); disc(moonTex(), R * 0.052, 0xf4f2e6, false, R * 0.97); }
  else if (P.disc) disc(glowTex(), R * (0.75 + (1 - Math.min(1, info.el / 40)) * 0.45), P.disc, true, R * 0.975);
  // --- cloud layer (sphere cap just inside the dome, planar-projected so clouds compress toward the horizon)
  let cloudMat = null;
  if (opts.clouds !== false) {
    const [kind, cLight, cDark, cAlpha] = P.cloud, cl = lin(cLight), cdk = lin(cDark);
    const cpos = [], ccol = [], cuv = [], cidx = [], rings = [1.2, 3, 5, 8, 12, 17, 24, 33, 44, 57, 72, 90], cs2 = 40, Rc = R * 0.965, rot = r() * 6.283, ox = r(), oz = r();
    for (let i = 0; i < rings.length; i++) {
      const e = rings[i] * Math.PI / 180, y = Math.sin(e), c = Math.cos(e);
      for (let j = 0; j <= cs2; j++) {
        const a = j / cs2 * Math.PI * 2, dx = c * Math.sin(a), dz = -c * Math.cos(a);
        cpos.push(dx * Rc, y * Rc, dz * Rc);
        const pk = 0.42 / (y + 0.16), px = dx * pk, pz = dz * pk;
        cuv.push(px * Math.cos(rot) - pz * Math.sin(rot) + ox, px * Math.sin(rot) + pz * Math.cos(rot) + oz);
        const cs = Math.max(0, dx * sd[0] + y * sd[1] + dz * sd[2]), lit = clamp(0.45 + 0.55 * Math.pow(cs, 2) + y * 0.25, 0, 1);
        let k = mixc(cdk, cl, lit);
        k = mixc(k, haze, 0.75 * (1 - smooth(clamp(y / 0.22, 0, 1))));
        if (P.glowK > 0.5) { const gk = Math.pow(cs, 5) * 0.5; k = [k[0] + glow[0] * gk, k[1] + glow[1] * gk, k[2] + glow[2] * gk]; }
        ccol.push(k[0], k[1], k[2], cAlpha * smooth(clamp((rings[i] - 1.2) / 6, 0, 1)));
      }
    }
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < cs2; j++) { const a = i * (cs2 + 1) + j, b = a + 1, c = a + cs2 + 1, e = c + 1; cidx.push(a, b, c, b, e, c); }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(cpos, 3)); cg.setAttribute('color', new THREE.Float32BufferAttribute(ccol, 4)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(cuv, 2)); cg.setIndex(cidx);
    cloudMat = cmat('o-cloudmat-' + kind, () => new THREE.MeshBasicMaterial({ map: cloudTex(kind), vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    const cm = new THREE.Mesh(cg, cloudMat); cm.renderOrder = -37; cm.frustumCulled = false; dome.add(cm);
  }
  dome.userData.dynamic = true;   // keep the sky layers as they are when a scene is merged
  const drift = opts.drift ?? 0.0006;
  return {
    dome, light: info.light, background: info.background, fog: info.fog, sunDir: sd, time,
    /** Very slow cloud drift. No allocation. */
    update(dt) { if (cloudMat) { const o = cloudMat.map.offset; o.x = (o.x + dt * drift) % 1; o.y = (o.y + dt * drift * 0.35) % 1; } },
  };
}

// ------------------------------------------------------------ backdrops
const stripMat = () => cmat('o-backdrop', () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
const cityTex = night => dataTex('o-citywin-' + (night ? 'n' : 'd'), 256, 256, (d, w, h) => {
  const r = rng(night ? 301 : 302);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, cx = x % 8, cy = y % 16, win = cx >= 2 && cx < 6 && cy >= 4 && cy < 12;
    let v = night ? 16 : 112;
    if (win) v = night ? 22 : 70;
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  if (night) for (let gy = 0; gy < h / 16; gy++) for (let gx = 0; gx < w / 8; gx++) {
    if (r() > 0.3) continue;
    const k = 0.45 + r() * 0.55, warm = r();
    for (let y = 4; y < 12; y++) for (let x = 2; x < 6; x++) { const i = ((gy * 16 + y) * w + gx * 8 + x) * 4; d[i] = 255 * k; d[i + 1] = (176 + warm * 50) * k; d[i + 2] = (84 + warm * 90) * k; }
  }
}, { aniso: 4 });
/**
 * Distant ring of layered silhouettes with atmospheric fade.
 * opts: { type, time, seed, radius = 340, scale = 1 }
 */
export function backdrop(opts = {}) {
  const { type = 'hills', time = 'noon', seed = 1, radius = 340, scale = 1 } = opts;
  const P = (SKY[time] || SKY.noon), haze = lin(P.fog[0]), amb = P.amb, r = rng(seed * 31 + 7), nz = noise2(seed + 3);
  const group = new THREE.Group(); group.name = 'backdrop-' + type;
  const pos = [], col = [], idx = [], f0 = clamp((radius - P.fog[1]) / (P.fog[2] - P.fog[1]), 0, 1);
  const tint = (hex, fade, k = 1) => { const c = lin(hex); return mixc([c[0] * amb[0] * k, c[1] * amb[1] * k, c[2] * amb[2] * k], haze, fade); };
  // one silhouette layer: prof(a 0..1) -> height in m; rows of vertices for vertical color gradient
  const layer = (rad, N, prof, cBase, cTop, fade, snow) => {
    const base = pos.length / 3, rows = snow ? 4 : 3;
    for (let j = 0; j <= N; j++) {
      const a = j / N, an = a * Math.PI * 2, h = Math.max(0.5, prof(a)) * scale, cx = Math.sin(an) * rad, cz = -Math.cos(an) * rad;
      const shade = 0.72 + 0.56 * nz(a * 60, rad) * (0.6 + 0.8 * nz(a * 240, rad + 5));
      for (let k = 0; k < rows; k++) {
        const t = k / (rows - 1), y = k === 0 ? -8 : h * (rows === 4 ? [0, 0.45, 0.78, 1][k] : [0, 0.6, 1][k]);
        pos.push(cx, y, cz);
        let c = tint(k === rows - 1 ? cTop : cBase, k === 0 ? Math.max(0.9, f0, fade) : clamp(fade + (1 - t) * 0.2, 0, 1), shade);
        if (snow && k >= 2 && h > snow * scale) c = mixc(c, tint(0xf2f4f8, fade * 0.8), k === 3 ? 0.9 : 0.35 * clamp((h - snow * scale) / (20 * scale), 0, 1));
        col.push(c[0], c[1], c[2]);
      }
    }
    for (let j = 0; j < N; j++) for (let k = 0; k < rows - 1; k++) { const a = base + j * rows + k, b = a + rows; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  };
  const ridge = (f, sd2, oct = 4) => a => { let v = 0, am = 1, t = 0, x = a * f; for (let o = 0; o < oct; o++) { const n = nz(x + sd2 * 17.3, o * 7.7 + sd2); v += (1 - Math.abs(n * 2 - 1)) * am; t += am; am *= 0.5; x *= 2.1; } return v / t; };
  const soft = (f, sd2) => a => { let v = 0, am = 1, t = 0, x = a * f; for (let o = 0; o < 3; o++) { v += nz(x + sd2 * 11.1, o * 3.3 + sd2) * am; t += am; am *= 0.5; x *= 2; } return v / t; };
  const wrap = fn => a => { const b = fn(a), e = fn(a - 1), t = smooth(clamp((a - 0.9) / 0.1, 0, 1)); return b + (e - b) * t; };   // close the ring seamlessly
  const s0 = r() * 50;
  if (type === 'mountains') {
    const m1 = wrap(ridge(9, s0, 5)), m2 = wrap(ridge(12, s0 + 5, 4)), m3 = wrap(soft(16, s0 + 9));
    layer(radius + 30, 220, a => 26 + Math.pow(m1(a), 1.7) * 96, 0x5b6c86, 0x4e6080, 0.5, 78);
    layer(radius + 12, 200, a => 14 + Math.pow(m2(a), 1.5) * 50, 0x4f6352, 0x3f5546, 0.3);
    layer(radius, 180, a => 6 + m3(a) * 20, 0x47603a, 0x3a5230, 0.12);
  } else if (type === 'hills') {
    const h1 = wrap(soft(7, s0)), h2 = wrap(soft(10, s0 + 4)), h3 = wrap(soft(15, s0 + 8));
    layer(radius + 30, 160, a => 14 + h1(a) * 46, 0x6a8468, 0x5d7a60, 0.5);
    layer(radius + 14, 160, a => 8 + h2(a) * 28, 0x5a7c46, 0x4c6e3c, 0.3);
    layer(radius, 180, a => 4 + h3(a) * 14 + nz(a * 400, 3) * 2.2, 0x4f7036, 0x3c5a2a, 0.12);
  } else if (type === 'plains') {
    const h1 = wrap(soft(5, s0)), h2 = wrap(soft(9, s0 + 4));
    layer(radius + 30, 140, a => 5 + Math.pow(h1(a), 2.5) * 34, 0x7c8a8c, 0x6f8088, 0.55);
    layer(radius + 14, 140, a => 3 + h2(a) * 8, 0x8a8c5e, 0x7f8456, 0.34);
    layer(radius, 200, a => 2 + nz(a * 260, 5) * 2.6 + nz(a * 40, 9) * 2.5, 0x7d8850, 0x66763f, 0.16);
  } else if (type === 'forest') {
    const h1 = wrap(soft(8, s0)), h2 = wrap(soft(12, s0 + 4));
    layer(radius + 30, 200, a => 20 + h1(a) * 44, 0x4c6658, 0x425c50, 0.5);
    layer(radius + 14, 420, a => 12 + h2(a) * 16 + Math.pow(nz(a * 900, 2), 2) * 9, 0x2f4b32, 0x26422b, 0.28);
    layer(radius, 520, a => 9 + h2(a + 0.3) * 8 + Math.pow(nz(a * 1300, 6), 1.6) * 12, 0x27402a, 0x1d3521, 0.1);
  } else if (type === 'suburb-treeline') {
    const h1 = wrap(soft(8, s0)), bump = sd2 => a => Math.abs(Math.sin(a * 190 + nz(a * 30, sd2) * 9)) * 4 + nz(a * 120, sd2 + 2) * 7;
    layer(radius + 30, 160, a => 8 + h1(a) * 22, 0x6f8478, 0x667c72, 0.5);
    layer(radius + 12, 420, a => 6 + bump(4)(a), 0x47633c, 0x3d5a34, 0.28);
    layer(radius, 460, a => { const roof = nz(a * 70, 12) > 0.66 ? 6.5 + nz(a * 70, 12) * 2 : 0; return Math.max(4 + bump(8)(a) * 0.9, roof); }, 0x3f5a33, 0x35502c, 0.12);
  } else {   // city-skyline, airport: soft horizon layer + building quads
    const h1 = wrap(soft(8, s0));
    layer(radius + 34, 140, a => (type === 'airport' ? 4 : 8) + h1(a) * (type === 'airport' ? 10 : 18), 0x6c7c86, 0x66767f, 0.66);
    if (type === 'airport') layer(radius + 10, 300, a => 3 + nz(a * 200, 4) * 4, 0x4a6040, 0x405636, 0.4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, stripMat()); m.renderOrder = -20; m.frustumCulled = false; group.add(m);
  if (type === 'city-skyline' || type === 'airport') {
    const night = time === 'night' || time === 'dusk', bp = [], bc = [], bu = [], bi = [];
    const quad = (an, wAng, h, rad, k, fade) => {
      const b = bp.length / 3, a0 = an - wAng / 2, a1 = an + wAng / 2, wM = wAng * rad, u0 = Math.floor(r() * 32) / 32, v0 = Math.floor(r() * 16) / 16;
      bp.push(Math.sin(a0) * rad, -4, -Math.cos(a0) * rad, Math.sin(a1) * rad, -4, -Math.cos(a1) * rad, Math.sin(a1) * rad, h, -Math.cos(a1) * rad, Math.sin(a0) * rad, h, -Math.cos(a0) * rad);
      const uw = Math.round(wM / 3) / 32, vh = Math.round((h + 4) / 3.4) / 16;
      bu.push(u0, v0, u0 + uw, v0, u0 + uw, v0 + vh, u0, v0 + vh);
      const tw = night ? 0 : r() - 0.5, c = night ? mixc([k, k, k], haze, fade * 0.5) : mixc([k * amb[0] * (1 + tw * 0.25), k * amb[1], k * amb[2] * (1.06 - tw * 0.25)], haze, fade);
      for (let i = 0; i < 4; i++) bc.push(c[0] * (i > 1 && !night ? 1.06 : 1), c[1], c[2]);
      bi.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    if (type === 'city-skyline') {
      for (let L = 0; L < 2; L++) {
        const rad = radius + (L ? 0 : 20), n = L ? 70 : 90;
        for (let i = 0; i < n; i++) {
          const an = (i + r() * 0.8) / n * Math.PI * 2, dens = Math.pow(nz(an * 1.6 + 5, seed + 2), 1.6), wA = (10 + r() * 22) / rad;
          const h = (L ? 10 + r() * 26 + dens * 46 : 22 + r() * 40 + dens * dens * 190) * scale;
          quad(an, wA, h, rad, night ? 1.2 + r() * 0.6 : 0.36 + r() * 0.42, L ? 0.42 : 0.6);
        }
      }
    } else {
      for (let i = 0; i < 26; i++) { const an = (i + r() * 0.7) / 26 * Math.PI * 2, big = r() < 0.3; quad(an, (big ? 60 + r() * 60 : 18 + r() * 26) / radius, (big ? 14 + r() * 6 : 6 + r() * 7) * scale, radius, night ? 1.4 : 0.6 + r() * 0.35, 0.4); }
      const ta = r() * 6.28; quad(ta, 7 / radius, 46 * scale, radius - 4, night ? 1.2 : 0.8, 0.35); quad(ta, 14 / radius, 7 * scale, radius - 5, night ? 2.4 : 0.5, 0.35);
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2)); bg.setIndex(bi);
    const bm = new THREE.Mesh(bg, cmat('o-backdrop-city-' + (night ? 'n' : 'd'), () => new THREE.MeshBasicMaterial({ map: cityTex(night), vertexColors: true, fog: false, side: THREE.DoubleSide })));
    bm.renderOrder = -19; bm.frustumCulled = false; group.add(bm);
  }
  group.userData.dynamic = true;
  return group;
}

// ------------------------------------------------------------ Earth from orbit
const earthTex = seed => dataTex('o-earth-' + seed, 1024, 1024, (d, w, h) => {
  const land = fbm(w, 3, 7, seed + 400, 0.55), det = fbm(w, 12, 5, seed + 410), moist = fbm(w, 4, 4, seed + 420), r = rng(seed + 9);
  const put = (i, c) => { d[i] = c[0] * 255; d[i + 1] = c[1] * 255; d[i + 2] = c[2] * 255; d[i + 3] = 255; };
  const S = hx => [(hx >> 16 & 255) / 255, (hx >> 8 & 255) / 255, (hx & 255) / 255];
  const deep = S(0x0b2a52), sea = S(0x13497a), shelf = S(0x2a7f9a), sand = S(0xb7a67c), grass = S(0x486a36), forest = S(0x25492a), dry = S(0x9a8458), rock = S(0x6e6455), snow = S(0xe8edf0);
  for (let i = 0; i < w * h; i++) {
    const e = land[i] + (det[i] - 0.5) * 0.12, m = moist[i] + (det[(i * 7) % (w * h)] - 0.5) * 0.1;
    let c;
    if (e < 0.52) { const t = clamp((e - 0.3) / 0.22, 0, 1); c = t < 0.8 ? mixc(deep, sea, t / 0.8) : mixc(sea, shelf, Math.pow((t - 0.8) / 0.2, 2)); }
    else {
      const t = (e - 0.52) / 0.3;
      c = t < 0.03 ? sand : mixc(mixc(dry, grass, smooth(clamp((m - 0.38) * 5, 0, 1))), forest, smooth(clamp((m - 0.52) * 6, 0, 1)));
      if (t > 0.45) c = mixc(c, rock, clamp((t - 0.45) * 5, 0, 1));
      if (t > 0.72) c = mixc(c, snow, clamp((t - 0.72) * 9, 0, 1));
      const kk = 0.86 + det[i] * 0.3; c = [c[0] * kk, c[1] * kk, c[2] * kk];
    }
    void r; put(i * 4, c);
  }
}, { aniso: 8, srgb: true });
const earthCloudTex = seed => dataTex('o-earthcloud-' + seed, 1024, 1024, (d, w, h) => {
  const a = fbm(w, 4, 6, seed + 500, 0.56), b = fbm(w, 3, 3, seed + 510), c2 = fbm(w, 16, 3, seed + 520);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    // swirl: warp lookup by a second field
    const wx = (x + ((b[i] - 0.5) * 220 | 0) + w) % w, wy = (y + ((b[(i + 5000) % (w * h)] - 0.5) * 220 | 0) + h) % h;
    const den = a[wy * w + wx] + (c2[i] - 0.5) * 0.16, al = smooth(clamp((den - 0.5) / 0.16, 0, 1));
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255 * (0.82 + 0.18 * al); d[i * 4 + 3] = 255 * al * 0.94;
  }
}, { aniso: 8 });
/**
 * Earth seen from low orbit: curved limb around the viewer at the origin, slowly passing below.
 * opts: { seed, altitude = 20 (units above the surface), sunAz = 120, sunEl = 28, speed = 1 }
 * returns { group, update(dt, t), light, background, fog: null, sunDir }
 */
export function earthFromOrbit(opts = {}) {
  const { seed = 1, altitude: H = 20, sunAz = 120, sunEl = 28, speed = 1 } = opts;
  const R = H * 15.93, group = new THREE.Group(); group.name = 'earth-from-orbit';
  const sd = dirOf(sunEl, sunAz), r = rng(seed + 77);
  const cap = (rad, maxAng, rings, seg, tile) => {
    const p = [], n = [], u = [], ix = [];
    for (let i = 0; i <= rings; i++) {
      const th = Math.pow(i / rings, 0.8) * maxAng, st = Math.sin(th), ct = Math.cos(th);
      for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, x = st * Math.sin(a), z = -st * Math.cos(a); p.push(x * rad, ct * rad, z * rad); n.push(x, ct, z); u.push(th * Math.sin(a) / tile + 0.5, -th * Math.cos(a) / tile + 0.5); }
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + 1, c = a + seg + 1, e = c + 1; ix.push(a, b, c, b, e, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g;
  };
  const maxAng = 0.46, tile = 1.1;
  const surfMat = new THREE.MeshLambertMaterial({ map: earthTex(seed) });
  const surf = new THREE.Mesh(cap(R, maxAng, 40, 72, tile), surfMat); surf.position.y = -(R + H); surf.frustumCulled = false; surf.renderOrder = -30; group.add(surf);
  const cloudMat = new THREE.MeshLambertMaterial({ map: earthCloudTex(seed), transparent: true, depthWrite: false });
  const clouds = new THREE.Mesh(cap(R * 1.0016, maxAng, 40, 72, tile * 0.83), cloudMat); clouds.position.y = -(R + H); clouds.frustumCulled = false; clouds.renderOrder = -29; group.add(clouds);
  // thin atmosphere shell (GLSL1 rim shader: no stock material can do a view-dependent rim)
  const atmoMat = new THREE.ShaderMaterial({
    uniforms: { sun: { value: new THREE.Vector3(sd[0], sd[1], sd[2]) }, tint: { value: new THREE.Color(0x5aa6ff) } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vW = normalize(mat3(modelMatrix) * normal); vN = normalize(normalMatrix * normal); vec4 mv = viewMatrix * wp; vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 sun; uniform vec3 tint; varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ float ndv = abs(dot(normalize(vN), normalize(vV))); float rim = pow(1.0 - ndv, 3.0) * smoothstep(0.0, 0.14, ndv); float lit = smoothstep(-0.25, 0.35, dot(normalize(vW), sun)); gl_FragColor = vec4(tint * rim * lit * 1.35, 1.0); #include <colorspace_fragment>\n }'.replace('#include', '\n#include'),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const atmo = new THREE.Mesh(cap(R * 1.011, maxAng + 0.06, 40, 72, 1), atmoMat); atmo.position.y = -(R + H); atmo.frustumCulled = false; atmo.renderOrder = -28; group.add(atmo);
  // stars + calm sun glare
  const n = 1800, sp = new Float32Array(n * 3), sc = new Float32Array(n * 3), SR = 380;
  for (let i = 0; i < n; i++) { const y = r() * 2 - 1, a = r() * 6.283, c = Math.sqrt(1 - y * y), b = Math.pow(r(), 3.5) * 0.85 + 0.1; sp[i * 3] = c * Math.cos(a) * SR; sp[i * 3 + 1] = y * SR; sp[i * 3 + 2] = c * Math.sin(a) * SR; sc[i * 3] = b; sc[i * 3 + 1] = b * 0.95; sc[i * 3 + 2] = b * (0.9 + r() * 0.1); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const stars = new THREE.Points(sg, cmat('o-stars', () => new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending })));
  stars.renderOrder = -39; stars.frustumCulled = false; group.add(stars);
  const glare = new THREE.Mesh(new THREE.PlaneGeometry(SR * 0.8, SR * 0.8), new THREE.MeshBasicMaterial({ map: glowTex(), color: 0xfff6e8, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  glare.position.set(sd[0] * SR * 0.97, sd[1] * SR * 0.97, sd[2] * SR * 0.97); glare.lookAt(0, 0, 0); glare.renderOrder = -38; glare.frustumCulled = false; group.add(glare);
  group.userData.dynamic = true;
  return {
    group, background: 0x000000, fog: null, sunDir: sd,
    light: { sun: [sd[0] * 100, sd[1] * 100, sd[2] * 100], sunColor: 0xfff8ee, sunIntensity: 1.7, sky: 0x1a2a4a, ground: 0x2a4a80, hemiIntensity: 0.22 },
    /** The ground passes slowly beneath (texture scroll); clouds drift a little differently. No allocation. */
    update(dt) { const k = dt * 0.0016 * speed; surfMat.map.offset.y = (surfMat.map.offset.y + k) % 1; cloudMat.map.offset.y = (cloudMat.map.offset.y + k * 1.12) % 1; cloudMat.map.offset.x = (cloudMat.map.offset.x + k * 0.07) % 1; },
  };
}
void field; void hexOf; void mulc; void lerp;

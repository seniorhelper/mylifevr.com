// Procedural coat and detail textures for the animal kit (all drawn in code on canvases).
import { canvasTexture, makeCanvas, rng, clamp, lerp } from './util.js';
import { RECT, GRECT, sstep } from './animal-core.js';

const TAU = Math.PI * 2;
const vh = (x, y) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** 2D value noise 0..1. */
export function vn(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(vh(xi, yi), vh(xi + 1, yi), sx), lerp(vh(xi, yi + 1), vh(xi + 1, yi + 1), sx), sy);
}
export const fbm = (x, y) => 0.55 * vn(x, y) + 0.3 * vn(x * 2.1 + 7.3, y * 2.1 + 1.7) + 0.15 * vn(x * 4.3 + 3.1, y * 4.3 + 9.2);
const set = (o, c) => { o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; };
const mix = (o, c, t) => { t = clamp(t, 0, 1); o[0] += (c[0] - o[0]) * t; o[1] += (c[1] - o[1]) * t; o[2] += (c[2] - o[2]) * t; };
const mul = (o, k) => { o[0] *= k; o[1] *= k; o[2] *= k; };
const PINK = [196, 112, 118], MOUTH = [52, 24, 26], RIM = [26, 20, 18];
const isLeg = p => p === 'fl' || p === 'fr' || p === 'hl' || p === 'hr';

/** Shared small swatches. Returns true when the part was handled. */
function swatch(part, a, b, o, eyeCol, chin) {
  switch (part) {
    case 'tongue': set(o, PINK); mul(o, 0.85 + 0.25 * Math.sin(b * Math.PI)); return true;
    case 'mouth': set(o, MOUTH); return true;
    case 'white': set(o, [236, 232, 224]); return true;
    case 'tag': set(o, [226, 190, 52]); mul(o, 0.9 + 0.1 * a); return true;
    case 'horn': set(o, [214, 204, 180]); mix(o, [60, 52, 44], sstep(0.72, 1, a)); mul(o, 0.9 + 0.2 * vn(a * 30, b * 3)); return true;
    case 'udder': set(o, [214, 168, 160]); return true;
    case 'lid': set(o, RIM); mix(o, eyeCol, sstep(0.12, 0.5, a)); return true;
    case 'jaw': { const top = 1 - Math.abs(b - 0.5) * 2; set(o, chin); mix(o, [44, 32, 32], sstep(0.55, 0.8, top)); return true; }
    default: return false;
  }
}
/** Distance (m) from the nearest eye in trunk texture space. */
const eyeD = (a, b, lm) => Math.hypot((a - lm.eyeA) * lm.len, (Math.abs(b - 0.5) - Math.abs(lm.eyeB - 0.5)) * lm.headCirc);
/** Toe grooves and nails on a paw; a = along leg 0..1. */
function toes(o, a, b, lm, nail) {
  if (a < lm.pawA) return;
  const f = Math.abs(b - 0.5), t = (a - lm.pawA) / (1 - lm.pawA);
  const g = Math.min(Math.abs(f - 0.045), Math.abs(f - 0.15));
  if (f < 0.24 && t > 0.3) mul(o, 0.55 + 0.45 * sstep(0.004, 0.022, g));
  if (t > 0.86) mul(o, 0.6);
  if (nail && t > 0.62 && t < 0.86 && f < 0.2 && g > 0.025) mix(o, nail, 0.55);
}

// ------------------------------------------------------------------ shared pattern helpers
const V = (b) => Math.abs(b - 0.5) * 2;               // 0 = topline, 1 = belly midline
const side = (b) => (b < 0.5 ? -1 : 1);                 // trunk: animal right (-1) / left (+1)
/** Seeded blotch field 0..1 (patches for paint, calico, pinto). */
const blot = (a, b, sd, sc = 6) => fbm(a * sc + sd * 13.7, b * sc * 0.8 + sd * 5.1);
const muzzleA = (a, lm) => sstep(lm.stop - 0.01, lm.stop + 0.03, a);
const faceStrip = (a, b, lm, w) => (a > lm.eye - 0.03 && a < lm.nose && Math.abs(b - 0.5) < w ? 1 : 0);
function legLower(a, k0, k1) { return sstep(k0, k1, a); }

// ------------------------------------------------------------------ dogs
const DOGC = {
  yellow: [[208, 176, 124], [232, 212, 172], [180, 140, 92]], black: [[42, 38, 37], [58, 54, 52], [30, 27, 26]], chocolate: [[88, 56, 38], [110, 74, 50], [70, 44, 30]],
  tan: [[176, 116, 62], [214, 168, 116], [140, 86, 44]], sable: [[170, 112, 56], [214, 170, 112], [96, 62, 34]], red: [[150, 82, 44], [196, 140, 92], [112, 58, 30]],
};
function dogFace(o, a, b, lm, noseCol = [46, 38, 36]) {
  mix(o, RIM, sstep(0.017, 0.011, eyeD(a, b, lm)));
  mix(o, noseCol, sstep(lm.nose - 0.012, lm.nose + 0.004, a) * 0.85);
  if (a > lm.stop) { const lip = Math.abs(V(b) - 0.74); mix(o, [58, 44, 40], sstep(0.035, 0.008, lip) * sstep(lm.stop, lm.stop + 0.02, a) * 0.7); }
}
const DOG = {
  lab(c) {
    const [base, lite, dark] = DOGC[c] || DOGC.yellow;
    return (part, a, b, o, lm) => {
      set(o, base);
      if (part === 'trunk') {
        const v = V(b);
        mix(o, lite, sstep(0.55, 0.95, v) * 0.7); mix(o, dark, sstep(0.3, 0, v) * 0.3 * sstep(lm.occ, lm.neck, a));
        mix(o, dark, 0.22 * fbm(a * 14, b * 9) * (1 - v));
        if (a > lm.stop) mix(o, lite, 0.2);
        dogFace(o, a, b, lm);
      } else if (isLeg(part)) { mix(o, lite, sstep(0.15, 0.8, a) * 0.4); toes(o, a, b, lm, [50, 40, 34]); }
      else if (part === 'earl' || part === 'earr') mix(o, dark, 0.45);
      else if (part === 'tail') mix(o, dark, 0.2 * (1 - V(b)));
      else if (swatch(part, a, b, o, base, lite)) return 0;
      return 1;
    };
  },
  shepherd(c) {
    const tan = c === 'sable' ? [150, 110, 64] : [182, 124, 66], blk = [30, 26, 24];
    return (part, a, b, o, lm) => {
      set(o, tan);
      if (part === 'trunk') {
        const v = V(b), n = blot(a, b, 3, 4) - 0.5;
        const saddle = sstep(lm.croup - 0.09, lm.croup - 0.02, a) * sstep(lm.withers + 0.08, lm.withers - 0.01, a) * sstep(0.62 + n * 0.12, 0.42 + n * 0.12, v);
        mix(o, blk, saddle * 0.95); mix(o, [212, 170, 118], sstep(0.7, 1, v) * 0.6);
        if (c === 'sable') mix(o, blk, 0.35 * fbm(a * 30, b * 20) * (1 - v));
        mix(o, [52, 40, 32], sstep(lm.stop, lm.nose, a) * 0.8 * sstep(0.95, 0.55, v) + sstep(lm.skull, lm.stop, a) * 0.35 * sstep(0.25, 0, v));
        dogFace(o, a, b, lm, [24, 20, 20]);
      } else if (isLeg(part)) { mix(o, [200, 150, 92], sstep(0.4, 0.9, a) * 0.5); toes(o, a, b, lm, [40, 34, 30]); }
      else if (part === 'earl' || part === 'earr') { mix(o, blk, 0.85); }
      else if (part === 'tail') { mix(o, blk, sstep(0.3, 0.9, 1 - V(b)) * 0.85 + sstep(0.75, 0.95, a) * 0.6); }
      else if (swatch(part, a, b, o, tan, [60, 40, 30])) return 0;
      return 1;
    };
  },
  beagle() {
    const tan = [170, 104, 50], blk = [34, 30, 28], wht = [232, 226, 214];
    return (part, a, b, o, lm, sd) => {
      set(o, tan);
      if (part === 'trunk') {
        const v = V(b), n = blot(a, b, sd, 7) - 0.5;
        const saddle = sstep(lm.croup - 0.1, lm.croup - 0.03, a) * sstep(lm.withers + 0.02, lm.withers - 0.05, a) * sstep(0.56 + n * 0.15, 0.4 + n * 0.15, v);
        mix(o, blk, saddle);
        mix(o, wht, sstep(0.55 + n * 0.2, 0.68 + n * 0.2, v) * sstep(lm.croup - 0.08, lm.croup + 0.02, a));
        mix(o, wht, sstep(lm.neck, lm.collar, a) * sstep(lm.occ + 0.01, lm.occ - 0.01, a) * sstep(0.5, 0.7, v));
        mix(o, wht, muzzleA(a, lm) * sstep(0.2, 0.45, v + 0.25) + faceStrip(a, b, lm, 0.045) * sstep(lm.eye - 0.03, lm.eye, a));
        mix(o, wht, sstep(lm.stop + 0.01, lm.stop + 0.04, a));
        dogFace(o, a, b, lm);
      } else if (isLeg(part)) { mix(o, wht, sstep(0.25, 0.4, a)); toes(o, a, b, lm, [90, 80, 70]); }
      else if (part === 'earl' || part === 'earr') mix(o, [120, 70, 34], 0.5);
      else if (part === 'tail') { mix(o, blk, sstep(0.15, 0.25, a) * sstep(0.65, 0.55, a) * (1 - V(b))); mix(o, wht, sstep(0.62, 0.7, a) + sstep(0.6, 0.9, V(b)) * 0.8); }
      else if (swatch(part, a, b, o, tan, wht)) return 0;
      return 1;
    };
  },
  terrier() {
    const tan = [162, 104, 56], wht = [234, 228, 216];
    return (part, a, b, o, lm, sd) => {
      set(o, wht);
      if (part === 'trunk') {
        const n = blot(a, b, sd, 6);
        mix(o, tan, sstep(lm.collar - 0.01, lm.occ, a) * (1 - faceStrip(a, b, lm, 0.04)) * sstep(lm.stop + 0.04, lm.stop + 0.01, a));
        mix(o, tan, sstep(0.62, 0.66, n) * sstep(lm.croup + 0.04, lm.croup, a) * (1 - V(b)));
        mix(o, wht, sstep(0.6, 0.8, V(b)) * sstep(lm.occ, lm.skull, a));
        dogFace(o, a, b, lm);
      } else if (isLeg(part)) toes(o, a, b, lm, [120, 104, 90]);
      else if (part === 'earl' || part === 'earr') set(o, [140, 88, 46]);
      else if (part === 'tail') mix(o, tan, sstep(0.4, 0.2, a) * 0.7);
      else if (swatch(part, a, b, o, tan, wht)) return 0;
      return 1;
    };
  },
  collie(c) {
    const sab = c === 'tricolor' ? [34, 30, 28] : [176, 112, 52], dk = c === 'tricolor' ? [24, 20, 20] : [96, 58, 28], wht = [236, 230, 218];
    return (part, a, b, o, lm, sd) => {
      set(o, sab);
      if (part === 'trunk') {
        const v = V(b), n = blot(a, b, sd, 6) - 0.5;
        mix(o, dk, 0.45 * sstep(0.45, 0, v) * fbm(a * 24, b * 16));
        mix(o, wht, sstep(lm.withers + 0.02, lm.neck, a) * sstep(lm.occ + 0.005, lm.occ - 0.02, a) * sstep(0.05 + n * 0.3, 0.2 + n * 0.3, v + 0.25));
        mix(o, wht, sstep(0.66, 0.78, v) * sstep(lm.loin, lm.chest, a));
        mix(o, wht, faceStrip(a, b, lm, 0.03) * sstep(lm.eye - 0.02, lm.eye + 0.01, a) + muzzleA(a, lm) * sstep(0.25, 0.6, v));
        if (c === 'tricolor') mix(o, [168, 106, 54], sstep(0.04, 0.025, eyeD(a, b, lm) - 0.01) * 0.8);
        dogFace(o, a, b, lm, [26, 22, 22]);
      } else if (isLeg(part)) { mix(o, wht, part[0] === 'f' ? sstep(0.05, 0.25, a) : sstep(0.6, 0.72, a)); toes(o, a, b, lm, [110, 96, 84]); }
      else if (part === 'earl' || part === 'earr') mix(o, dk, 0.6);
      else if (part === 'tail') mix(o, wht, sstep(0.75, 0.85, a) + sstep(0.6, 0.95, V(b)) * 0.5);
      else if (swatch(part, a, b, o, sab, wht)) return 0;
      return 1;
    };
  },
};
DOG.puppy = DOG.lab;
export function dogCoat(breed, coat) { return (DOG[breed] || DOG.lab)(coat); }

// ------------------------------------------------------------------ cats
export function catCoat(coat) {
  const C = { tabby: [[128, 110, 88], [44, 36, 30], [214, 200, 180]], orange: [[196, 120, 56], [150, 78, 34], [236, 196, 150]], black: [[26, 24, 24], [16, 14, 14], [40, 36, 36]],
    gray: [[118, 120, 124], [96, 98, 102], [150, 152, 156]], tuxedo: [[22, 21, 22], [14, 14, 14], [236, 234, 228]], calico: [[236, 230, 218], [30, 26, 24], [200, 124, 58]] }[coat] || null;
  const [base, str, lite] = C || [[128, 110, 88], [44, 36, 30], [214, 200, 180]];
  if (coat === 'black') { base[0] = base[1] = 36; base[2] = 38; }
  const striped = coat === 'tabby' || coat === 'orange' || !C, stripeK = coat === 'orange' ? 0.55 : 0.85;
  const white = [236, 232, 224];
  const stripes = (u, k) => { const s = Math.sin(u * TAU); return sstep(0.25, 0.75, s) * k; };
  return (part, a, b, o, lm, sd) => {
    set(o, base);
    if (part === 'trunk') {
      const v = V(b), w = fbm(a * 20, b * 6) * 0.6;
      if (striped) {
        mix(o, str, sstep(0.18, 0.02, v) * 0.7 * sstep(lm.croup - 0.1, lm.croup, a));
        mix(o, str, stripes(a * 22 + w * 1.6 + v * 0.9 + 0.3 * Math.sin(v * 9 + a * 30), stripeK * 0.8) * sstep(0.85, 0.5, v) * sstep(lm.croup - 0.08, lm.croup, a) * sstep(lm.occ + 0.02, lm.neck, a));
        mix(o, lite, sstep(0.6, 0.95, v) * 0.8);
        const fa = (a - lm.skull) / Math.max(lm.eye - lm.skull, 0.01);
        if (a > lm.occ - 0.03 && a < lm.eye - 0.005) { const fb = Math.abs(b - 0.5); mix(o, str, sstep(0.007, 0.002, Math.min(fb, Math.abs(fb - 0.028 - 0.006 * fa))) * sstep(0.2, 0.08, v) * 0.75); }
        mix(o, str, sstep(0.006, 0.002, Math.abs(eyeD(a, b, lm) - 0.022)) * 0.45 * sstep(0.55, 0.7, v));
        mix(o, lite, muzzleA(a, lm) * sstep(0.4, 0.7, v) * 0.8);
      } else if (coat === 'calico') {
        const p1 = blot(a, b, sd, 5), p2 = blot(a, b, sd + 4, 5);
        if (V(b) < 0.62) { mix(o, str, sstep(0.55, 0.58, p1)); mix(o, lite, sstep(0.52, 0.55, p2) * (1 - sstep(0.55, 0.58, p1))); }
        mix(o, white, sstep(0.55, 0.7, V(b)));
      } else if (coat === 'tuxedo') {
        mix(o, lite, sstep(0.62, 0.7, v) * sstep(lm.loin, lm.chest, a) + muzzleA(a, lm) * sstep(0.35, 0.55, v + 0.2 * Math.abs(Math.sin(b * TAU))));
        mix(o, lite, faceStrip(a, b, lm, 0.03) * sstep(lm.eye, lm.stop, a));
      } else { mix(o, str, 0.25 * fbm(a * 18, b * 12)); mix(o, lite, sstep(0.75, 1, v) * 0.3); }
      mix(o, RIM, sstep(0.012, 0.0095, eyeD(a, b, lm)) * 0.9);
      mix(o, coat === 'black' || coat === 'tuxedo' ? [30, 26, 28] : [176, 112, 108], sstep(lm.nose - 0.004, lm.nose + 0.004, a) * sstep(0.45, 0.25, v));
    } else if (isLeg(part)) {
      if (striped) mix(o, str, stripes(a * 7 + 0.2, stripeK * 0.8) * sstep(0.85, 0.5, a));
      if (coat === 'calico' || coat === 'tuxedo') mix(o, coat === 'tuxedo' ? lite : white, coat === 'tuxedo' ? sstep(0.82, 0.88, a) : sstep(0.3, 0.5, a));
      toes(o, a, b, lm, null);
    } else if (part === 'tail') {
      if (striped) mix(o, str, stripes(a * 9, stripeK) * 0.9 + sstep(0.88, 0.95, a) * 0.8);
      if (coat === 'calico') mix(o, str, sstep(0.5, 0.53, blot(a, b, sd + 9, 3)));
    } else if (part === 'earl' || part === 'earr') { mix(o, str, 0.4); if (b > 0.25 && b < 0.75) mix(o, coat === 'black' || coat === 'tuxedo' ? [60, 50, 52] : [200, 150, 140], 0.55 * sstep(0.1, 0.4, a)); }
    else if (swatch(part, a, b, o, base, lite)) return 0;
    return 1;
  };
}

// ------------------------------------------------------------------ horses
export function horseCoat(coat, sd) {
  const C = { bay: [[120, 64, 34], [26, 20, 18]], chestnut: [[146, 76, 38], [128, 62, 30]], palomino: [[206, 164, 92], [232, 216, 180]], gray: [[150, 148, 144], [200, 198, 194]],
    black: [[40, 36, 35], [24, 21, 20]], paint: [[128, 70, 38], [30, 24, 22]] }[coat] || [[120, 64, 34], [26, 20, 18]];
  const [body, points] = C, wht = [234, 230, 220];
  const R = rng(sd * 7 + 3), sock = [R() < 0.35, R() < 0.25, R() < 0.5, R() < 0.4], face = R.pick(['none', 'star', 'blaze', 'strip']), sockH = [R.range(0.75, 0.86), R.range(0.75, 0.86), R.range(0.6, 0.85), R.range(0.6, 0.85)];
  const LI = { fl: 0, fr: 1, hl: 2, hr: 3 };
  const ptsLegs = coat === 'bay' || coat === 'paint';
  return (part, a, b, o, lm) => {
    set(o, body);
    if (part === 'trunk') {
      const v = V(b);
      if (coat === 'gray') { const dp = vn(a * 60 + 3, b * 40); mix(o, [210, 208, 204], sstep(0.45, 0.7, dp) * 0.7 * sstep(0.1, 0.5, v)); mix(o, [96, 94, 92], sstep(lm.stop, lm.nose, a) * 0.5); }
      mix(o, [body[0] * 1.15, body[1] * 1.12, body[2] * 1.1], sstep(0.65, 0.95, v) * 0.35);
      mix(o, [body[0] * 0.8, body[1] * 0.78, body[2] * 0.78], sstep(0.25, 0, v) * 0.35);
      if (coat === 'paint') { const n = blot(a, b, sd, 4); mix(o, wht, sstep(0.52, 0.55, n) * sstep(lm.occ, lm.occ - 0.05, a)); }
      mix(o, [36, 30, 30], sstep(lm.nose - 0.08, lm.nose - 0.01, a) * 0.75 * (coat === 'gray' ? 0.6 : 1));
      if (face === 'star' || face === 'blaze' || face === 'strip') {
        const fw = face === 'blaze' ? 0.05 : 0.022, s0 = face === 'star' ? lm.eye + 0.025 : lm.nose - 0.02;
        const fe = Math.abs(b - 0.5);
        mix(o, wht, sstep(fw + 0.006, fw, fe) * sstep(lm.eye - 0.01, lm.eye + 0.005, a) * sstep(s0 + 0.008, s0, a) + (face === 'star' ? sstep(0.04, 0.03, Math.hypot(fe * 2.2, (a - lm.eye - 0.015) * 6)) : 0));
      }
      mix(o, [24, 18, 16], sstep(0.026, 0.016, eyeD(a, b, lm)));
    } else if (isLeg(part)) {
      const li = LI[part];
      if (ptsLegs || coat === 'black') mix(o, points, sstep(0.45, 0.6, a));
      if (coat === 'gray') mix(o, [110, 108, 106], sstep(0.55, 0.7, a) * 0.6);
      if (sock[li]) mix(o, wht, sstep(sockH[li] - 0.02, sockH[li], a));
      if (a > lm.hoofA) { set(o, sock[li] ? [150, 136, 112] : [56, 50, 46]); mul(o, 0.85 + 0.25 * vn(b * 40, a * 4)); }
      else if (a > lm.hoofA - 0.02) mul(o, 0.85);
    } else if (part === 'tail' || part === 'mane') {
      set(o, points); const hv = vn(a * 3, b * 90); mul(o, 0.75 + 0.45 * hv);
      if (part === 'tail') mix(o, body, sstep(0.18, 0.08, a) * 0.85);
      if (coat === 'chestnut') mix(o, [168, 96, 52], 0.3 * hv);
    } else if (part === 'earl' || part === 'earr') { if (ptsLegs) mix(o, points, 0.5 * sstep(0.4, 1, a)); mix(o, [40, 32, 30], sstep(0.4, 0.5, Math.abs(b - 0.5)) * 0); }
    else if (part === 'extra') { set(o, points); mul(o, 0.75 + 0.45 * vn(a * 3, b * 90)); }
    else if (swatch(part, a, b, o, body, [40, 36, 34])) return 0;
    return 1;
  };
}

// ------------------------------------------------------------------ cattle
export function cowCoat(breed, sd, calf) {
  const blk = [60, 54, 50], red = [124, 56, 30], wht = [232, 226, 214];
  return (part, a, b, o, lm) => {
    if (breed === 'hereford') set(o, red); else if (breed === 'longhorn-cross') set(o, [150, 96, 58]); else set(o, blk);
    if (part === 'trunk') {
      const v = V(b);
      if (breed === 'hereford') {
        mix(o, wht, sstep(lm.occ - 0.01, lm.occ + 0.02, a) * (1 - sstep(0.035, 0.02, eyeD(a, b, lm) - 0.02) * 0.6));
        mix(o, wht, sstep(0.8, 0.9, v) + sstep(lm.withers + 0.02, lm.neck, a) * sstep(0.6, 0.75, v));
        mix(o, wht, sstep(0.12, 0.05, v) * sstep(lm.withers, lm.collar, a));
      } else if (breed === 'longhorn-cross') {
        const n = blot(a, b, sd, 5), n2 = blot(a, b, sd + 5, 9);
        mix(o, wht, sstep(0.5, 0.53, n)); mix(o, [76, 44, 30], sstep(0.55, 0.6, n2) * 0.8); mix(o, [190, 150, 110], sstep(0.4, 0, v) * 0.3);
      } else { mix(o, [74, 62, 56], 0.35 * fbm(a * 22, b * 16)); mix(o, [70, 64, 62], sstep(0.35, 0, v) * 0.4); }
      mix(o, [o[0] * 0.8, o[1] * 0.8, o[2] * 0.8], sstep(0.3, 0, v) * 0.25);
      const mz = sstep(lm.nose - 0.05, lm.nose - 0.01, a);
      mix(o, breed === 'angus' || !breed ? [36, 34, 36] : [150, 112, 104], mz * 0.85);
      mix(o, [22, 18, 18], sstep(0.024, 0.015, eyeD(a, b, lm)));
    } else if (isLeg(part)) {
      if (breed === 'hereford') mix(o, wht, sstep(0.55, 0.7, a) * 0.85);
      if (breed === 'longhorn-cross') mix(o, wht, sstep(0.52, 0.55, blot(a, b, sd + 2, 4)));
      if (a > lm.hoofA) { set(o, [44, 40, 38]); mul(o, 0.85 + 0.2 * vn(b * 30, a * 3)); const cl = Math.abs(b - 0.5); if (cl < 0.03) mul(o, 0.4); }
    } else if (part === 'tail') { if (a > 0.72) { if (breed === 'hereford') set(o, wht); mul(o, 0.8 + 0.4 * vn(a * 4, b * 70)); } }
    else if (part === 'earl' || part === 'earr') { if (b > 0.3 && b < 0.7) mix(o, breed === 'angus' || !breed ? [50, 44, 44] : [160, 110, 96], 0.4); }
    else if (part === 'udder') { if (breed === 'angus') set(o, [70, 58, 58]); else set(o, [200, 160, 150]); return 0; }
    else if (part === 'jaw') { mix(o, [40, 32, 32], sstep(0.6, 0.85, 1 - V(b))); return 0; }
    else if (swatch(part, a, b, o, blk, wht)) return 0;
    return 1;
  };
}

// ------------------------------------------------------------------ painter
export function coatTexture(key, fn, lm, sp) {
  return canvasTexture(key, (ctx, W, H) => {
    const s = 2, w = W / s, h = H / s, lc = makeCanvas(w, h), lx = lc.getContext('2d'), img = lx.createImageData(w, h), d = img.data, o = [0, 0, 0];
    const fur = sp.fur || {}, gk = fur.grain ?? 0.2;
    for (const part in RECT) {
      const r = RECT[part], x0 = r[0] / s, y0 = r[1] / s, rw = r[2] / s, rh = r[3] / s;
      for (let py = 0; py < rh; py++) for (let px = 0; px < rw; px++) {
        const fx = (px + 0.5) / rw, fy = (py + 0.5) / rh, a = r[4] ? fx : fy, b = r[4] ? fy : fx;
        o[0] = o[1] = o[2] = 128;
        const g = fn(part, a, b, o, lm, lm.seed % 97) ?? 1;
        if (g > 0) {
          const al = (r[4] ? px : py), ac = (r[4] ? py : px);
          const n = vn(al * 0.16 + 31, ac * 0.95 + 7) * 0.6 + vn(al * 0.45 + 3, ac * 1.9 + 11) * 0.4;
          mul(o, 1 - gk * g * 0.5 + gk * g * n);
        }
        const i = ((y0 + py) * w + x0 + px) * 4;
        d[i] = clamp(o[0], 0, 255); d[i + 1] = clamp(o[1], 0, 255); d[i + 2] = clamp(o[2], 0, 255); d[i + 3] = 255;
      }
    }
    lx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true; ctx.drawImage(lc, 0, 0, W, H);
    // strand strokes along the hair direction
    const R = rng(sp.furSeed || 7), L0 = (fur.len || [3, 9])[0], L1 = (fur.len || [3, 9])[1], al = fur.alpha ?? 0.04;
    ctx.lineWidth = 1; ctx.lineCap = 'round';
    const strokes = (name, n, k = 1) => {
      const r = RECT[name], ax = r[4];
      for (let i = 0; i < n; i++) {
        const x = r[0] + R() * r[2], y = r[1] + R() * r[3], len = R.range(L0, L1) * k, sl = R.range(-0.18, 0.18) * len;
        const ex = clamp(x + (ax ? len : sl), r[0], r[0] + r[2]), ey = clamp(y + (ax ? sl : len), r[1], r[1] + r[3]);
        ctx.strokeStyle = R() < 0.5 ? `rgba(255,250,240,${al * R.range(0.5, 1.2)})` : `rgba(10,6,4,${al * 1.25 * R.range(0.5, 1.2)})`;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
      }
    };
    const dens = fur.dens ?? 1;
    strokes('trunk', 11000 * dens); for (const l of ['fl', 'fr', 'hl', 'hr']) strokes(l, 1500 * dens);
    strokes('tail', 1800 * dens * (fur.tail || 1), fur.tailLen || 1.4); strokes('mane', 2600 * (fur.mane || 0), 2.4); strokes('earl', 350 * dens, 0.8); strokes('earr', 350 * dens, 0.8);
    if (sp.paintExtra) sp.paintExtra(ctx, W, H, R);
  }, { size: 1024, wrap: false });
}

// ------------------------------------------------------------------ gloss atlas (eyes, nose, collar, tack)
export function glossTexture(key, g) {
  return canvasTexture(key, (ctx, W, H) => {
    const img = ctx.createImageData(W, H), d = img.data, o = [0, 0, 0];
    const iris = g.iris || [92, 58, 30], scl = g.sclera || [206, 196, 186], noseC = g.nose || [28, 24, 24], pup = g.pupil || 'round', ri = g.irisR || 0.95, rp0 = g.pupilR || 0.33;
    const fill = (name, f) => {
      const r = GRECT[name];
      for (let py = 0; py < r[3]; py++) for (let px = 0; px < r[2]; px++) {
        f((px + 0.5) / r[2], (py + 0.5) / r[3], px, py);
        const i = ((r[1] + py) * W + r[0] + px) * 4; d[i] = clamp(o[0], 0, 255); d[i + 1] = clamp(o[1], 0, 255); d[i + 2] = clamp(o[2], 0, 255); d[i + 3] = 255;
      }
    };
    fill('eye', (fx, fy) => {
      const pol = fy * 1.75, az = fx * TAU, ca = Math.cos(az), sa = Math.sin(az);
      let rp = rp0; if (pup === 'slit') rp = rp0 / Math.sqrt(ca * ca / 9 + sa * sa); else if (pup === 'bar') rp = rp0 / Math.sqrt(sa * sa / 4.5 + ca * ca);
      rp = Math.min(rp, ri * 0.93);
      if (pol < rp) { set(o, [8, 7, 9]); }
      else if (pol < ri) {
        const t = (pol - rp) / (ri - rp); set(o, iris);
        mul(o, 0.72 + 0.5 * vn(fx * 46, t * 2.5) * (0.6 + 0.4 * t)); mul(o, 1 - 0.55 * sstep(0.72, 1, t)); mul(o, 0.75 + 0.25 * sstep(0, 0.2, t));
        if (g.iris2) mix(o, g.iris2, sstep(0.5, 0.05, t) * 0.6);
      } else { set(o, scl); mul(o, 1 - 0.45 * sstep(ri, 1.5, pol)); mix(o, [20, 14, 12], sstep(ri + 0.07, ri, pol) * 0.8); }
    });
    fill('nose', (fx, fy) => {
      const pol = fy * 2.1, az = fx * TAU; set(o, noseC);
      mul(o, 0.8 + 0.5 * vn(fx * 60, fy * 40));
      const nx = Math.sin(az) * pol, ny = Math.cos(az) * pol;
      const dn = Math.hypot((Math.abs(nx) - 0.62) / 0.3, (ny + 0.12) / 0.2);
      mul(o, 0.25 + 0.75 * sstep(0.75, 1.15, dn));
      if (Math.abs(nx) < 0.05 && ny < 0.1) mul(o, 0.55);
    });
    const col = g.collar || [150, 40, 36];
    fill('collar', (fx, fy, px, py) => { set(o, col); mul(o, 0.86 + 0.14 * ((px + py) % 4 < 2 ? 1 : 0.8) + 0.1 * vn(px * 0.7, py * 0.7)); if (fx < 0.12 || fx > 0.88) mul(o, 0.8); });
    fill('metal', (fx, fy, px, py) => { set(o, g.metal || [176, 172, 160]); mul(o, 0.85 + 0.2 * vn(px * 0.3, py * 2)); });
    fill('hoof', (fx, fy, px, py) => { set(o, [48, 42, 38]); mul(o, 0.8 + 0.3 * vn(px * 1.5, py * 0.2)); });
    fill('dark', () => { set(o, [22, 18, 16]); });
    const lea = g.leather || [104, 62, 34];
    fill('leather', (fx, fy, px, py) => {
      set(o, lea); mul(o, 0.8 + 0.3 * fbm(px * 0.06, py * 0.06) + 0.1 * vn(px * 0.9, py * 0.9));
      const e = Math.min(fx, 1 - fx, fy, 1 - fy); mul(o, 0.72 + 0.28 * sstep(0, 0.06, e));
      if (e > 0.03 && e < 0.045 && (px + py) % 6 < 3) mix(o, [210, 190, 150], 0.5);
    });
    const pad = g.pad || [[150, 44, 38], [222, 210, 184], [44, 58, 86]];
    fill('pad', (fx, fy, px, py) => {
      const band = Math.floor(fy * 9), c = pad[band % 3 === 0 ? 0 : band % 3 === 1 ? 1 : 2]; set(o, c);
      const zz = Math.abs(((fx * 14 + (band % 2) * 0.5) % 1) - 0.5) * 2, fb = (fy * 9) % 1; if (Math.abs(fb - 0.5) < 0.12 + zz * 0.2) mix(o, pad[(band + 1) % 3], 0.6);
      mul(o, 0.82 + 0.18 * ((px % 3 === 0 ? 0.7 : 1) * (py % 2 === 0 ? 0.85 : 1)) + 0.08 * vn(px * 0.5, py * 0.5));
    });
    fill('strap', (fx, fy, px, py) => { set(o, g.strap || [74, 44, 26]); mul(o, 0.8 + 0.25 * vn(px * 0.2, py * 0.5)); if (fy < 0.12 || fy > 0.88) mul(o, 0.7); });
    fill('rope', (fx, fy, px, py) => { set(o, g.rope || [196, 176, 138]); mul(o, 0.7 + 0.3 * (((px + py * 2) % 8) < 4 ? 1 : 0.6)); });
    fill('tagc', () => { set(o, [226, 190, 52]); });
    ctx.putImageData(img, 0, 0);
  }, { size: 512, wrap: false });
}

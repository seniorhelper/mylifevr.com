// Airport: generic narrow-body twinjet airliner and ramp equipment (pushback tug, baggage cart, wheel chocks).
// Original, brand-free designs. Front = +Z. Aircraft left side = +X (passenger doors), right side = -X (cargo doors).
import { THREE, Builder, atlas, finishVehicle, V3, rawLoft, rawLathe, draw, label } from './veh-core.js';
import { blobShadow, clamp, lerp, rng } from './util.js';

const { rrect, vgrad } = draw;
const D2R = Math.PI / 180;
export const LIVERY_BLUE = 0x1f4b8f;

function airRegions(a) {
  const white = c => { c.fillStyle = '#ffffff'; };
  // passenger window cell: white skin with one rounded window
  a.add('pax', 32, 64, (c, w, h) => {
    white(c); c.fillRect(0, 0, w, h);
    c.fillStyle = '#c9ccd0'; rrect(c, w * 0.22, h * 0.17, w * 0.56, h * 0.5, w * 0.24); c.fill();
    const g = c.createLinearGradient(0, h * 0.2, 0, h * 0.64); g.addColorStop(0, '#5b6f80'); g.addColorStop(0.5, '#2b3640'); g.addColorStop(1, '#161c21');
    c.fillStyle = g; rrect(c, w * 0.27, h * 0.2, w * 0.46, h * 0.44, w * 0.2); c.fill();
    c.globalAlpha = 0.3; c.fillStyle = '#e8f0f6'; c.fillRect(w * 0.33, h * 0.24, w * 0.08, h * 0.3); c.globalAlpha = 1;
  }, { spec: 1, env: 0.22 });
  // door: outline, small window, handle
  const door = (win, wr) => (c, w, h) => {
    white(c); c.fillRect(0, 0, w, h);
    c.strokeStyle = '#7d8388'; c.lineWidth = 2.2; rrect(c, 3, 3, w - 6, h - 6, w * 0.18); c.stroke();
    c.strokeStyle = '#b4b9bd'; c.lineWidth = 1; rrect(c, 6, 6, w - 12, h - 12, w * 0.15); c.stroke();
    if (win) {
      const ww = w * wr, wh = ww * 1.35, x = (w - ww) / 2, y = h * 0.2;
      c.fillStyle = '#c4c8cc'; rrect(c, x - 2, y - 2, ww + 4, wh + 4, ww * 0.45); c.fill();
      const g = c.createLinearGradient(0, y, 0, y + wh); g.addColorStop(0, '#5b6f80'); g.addColorStop(1, '#192026');
      c.fillStyle = g; rrect(c, x, y, ww, wh, ww * 0.42); c.fill();
    }
    c.fillStyle = '#80868b'; c.fillRect(w * 0.62, h * 0.5, w * 0.22, 3);
    c.fillStyle = '#4f5559'; c.fillRect(w * 0.64, h * 0.5 + 1, w * 0.18, 1.2);
  };
  a.add('door', 64, 128, door(true, 0.3), { spec: 1, env: 0.22 });
  a.add('exit', 48, 80, door(true, 0.36), { spec: 1, env: 0.22 });
  a.add('panel', 64, 64, door(false), { spec: 0.9, env: 0.15 });
  // cockpit windows over the nose: u = elevation angle 15..165 deg (left side first), v = z 15.2..17.75 (v up = front)
  a.add('cockpit', 256, 128, (c, w, h) => {
    white(c); c.fillRect(0, 0, w, h);
    const P = (th, z) => [(th - 15) / 150 * w, (1 - (z - 15.2) / 2.55) * h];
    const poly = (pts, mirror) => {
      c.beginPath(); pts.forEach(([th, z], i) => { const q = P(mirror ? 180 - th : th, z); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.closePath();
    };
    const glass = (pts) => {
      for (const m of [false, true]) {
        poly(pts, m); c.fillStyle = '#1d2329'; c.lineWidth = 5; c.strokeStyle = '#1d2329'; c.stroke();
        poly(pts, m); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3d4f5e'); g.addColorStop(0.5, '#1c252d'); g.addColorStop(1, '#2c3a46'); c.fillStyle = g; c.fill();
      }
    };
    glass([[88.6, 16.95], [88.6, 17.56], [50, 17.3], [56, 16.76]]);   // front windscreens
    glass([[54, 16.72], [47, 17.25], [31, 16.42], [40, 16.17]]);       // first side windows
    glass([[39, 16.1], [30, 16.36], [26, 15.72], [34, 15.58]]);        // second side windows (sliding)
    glass([[32.5, 15.5], [25.3, 15.62], [24.8, 15.32], [30.5, 15.26]]); // small rear side windows
    c.fillStyle = '#d0d3d6'; c.fillRect(P(89.5, 0)[0], P(0, 17.6)[1], P(90.5, 0)[0] - P(89.5, 0)[0], P(0, 16.9)[1] - P(0, 17.6)[1]);   // center post
  }, { spec: 1, env: 0.22 });
  // engine fan face (disc UVs)
  a.add('fan', 128, 128, (c, w, h) => {
    const R = w / 2; c.fillStyle = '#16181a'; c.fillRect(0, 0, w, h); c.translate(R, R);
    for (let i = 0; i < 24; i++) {
      c.save(); c.rotate(i * Math.PI * 2 / 24);
      const g = c.createLinearGradient(0, 0, R * 0.2, 0); g.addColorStop(0, '#9aa0a5'); g.addColorStop(1, '#4b5054');
      c.fillStyle = g; c.beginPath(); c.moveTo(R * 0.03, R * 0.2); c.quadraticCurveTo(R * 0.22, R * 0.55, R * 0.12, R * 0.98); c.lineTo(R * 0.24, R * 0.98); c.quadraticCurveTo(R * 0.3, R * 0.5, R * 0.1, R * 0.2); c.fill();
      c.restore();
    }
    c.strokeStyle = '#0b0c0d'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, R * 0.97, 0, 7); c.stroke();
  }, { spec: 0.8 });
  // spinner with a white swirl mark (a common ground-crew cue that the fan is turning)
  a.add('spinner', 64, 64, (c, w, h) => {
    const R = w / 2; const g = c.createRadialGradient(R * 0.8, R * 0.8, 2, R, R, R); g.addColorStop(0, '#e6e8ea'); g.addColorStop(1, '#7e8488');
    c.fillStyle = g; c.fillRect(0, 0, w, h); c.translate(R, R); c.strokeStyle = '#f5f5f5'; c.lineWidth = 4;
    c.beginPath(); for (let t = 0; t < 1; t += 0.05) { const r = R * t, a2 = t * 4; c.lineTo(Math.cos(a2) * r, Math.sin(a2) * r); } c.stroke();
  }, { spec: 1 });
  // static warning: red engine-inlet danger chevron stencil on the nacelle (no text needed)
  a.add('chevRed', 64, 32, (c, w, h) => {
    white(c); c.fillRect(0, 0, w, h); c.fillStyle = '#b8262b';
    c.beginPath(); c.moveTo(w * 0.1, h * 0.2); c.lineTo(w * 0.5, h * 0.8); c.lineTo(w * 0.9, h * 0.2); c.lineTo(w * 0.75, h * 0.2); c.lineTo(w * 0.5, h * 0.58); c.lineTo(w * 0.25, h * 0.2); c.fill();
  }, { spec: 0.9, env: 0.22 });
  // generic tail livery: abstract stylized bird-free wave, two blues on the fin
  a.add('finArt', 128, 128, (c, w, h) => {
    c.fillStyle = '#bcbcbc'; c.fillRect(0, 0, w, h);   // 50% linear gray: vertex color x2 gives the livery color back
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(0, h * 0.5); c.bezierCurveTo(w * 0.35, h * 0.25, w * 0.6, h * 0.7, w, h * 0.3); c.lineTo(w, h * 0.6); c.bezierCurveTo(w * 0.6, h * 1.0, w * 0.35, h * 0.55, 0, h * 0.86); c.fill();
  }, { spec: 1, env: 0.22 });
  a.add('cargoNet', 64, 64, (c, w, h) => {
    c.fillStyle = '#2a2b2c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a8f93'; c.lineWidth = 2;
    for (let i = 0; i <= w; i += 10) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); }
  }, { spec: 0.2 });
  a.add('bag', 64, 64, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,0.25)';
    c.fillRect(0, h * 0.46, w, 3); c.fillRect(w * 0.46, 0, 3, h);
    c.fillStyle = 'rgba(0,0,0,0.35)'; rrect(c, w * 0.3, h * 0.04, w * 0.4, h * 0.1, 3); c.fill();
  }, { spec: 0.3 });
  a.add('stencilTug', 128, 32, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    label(c, 'KEEP CLEAR', w / 2, h / 2, 20, '#1b1b1b', { maxW: w - 8, weight: 800 });
  }, { spec: 0.4 });
}
export const airAtlas = () => atlas('air', airRegions);

// ---------------------------------------------------------------------------------------------------------
// Fuselage surface: stations [z, top y, bottom y, half width], front to back. Elliptical sections.
// theta: 0 = +X side (left), 90 deg = top, 180 = -X side, 270 = bottom.
// ---------------------------------------------------------------------------------------------------------
function fuselageSurface(st) {
  const sec = z => {
    if (z >= st[0][0]) return st[0];
    for (let i = 0; i < st.length - 1; i++) if (z <= st[i][0] && z >= st[i + 1][0]) {
      const a = st[i], b = st[i + 1], t = (a[0] - z) / (a[0] - b[0] || 1);
      return [z, lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)];
    }
    return st[st.length - 1];
  };
  const P = (z, th) => { const s = sec(z), c = (s[1] + s[2]) / 2, h = (s[1] - s[2]) / 2; return [s[3] * Math.cos(th), c + h * Math.sin(th), z, c]; };
  const pn = (z, th, off = 0) => {
    const p = P(z, th), e = 0.002, a = P(z, th + e), b = P(z - 0.02, th);
    const ux = a[0] - p[0], uy = a[1] - p[1], uz = a[2] - p[2], vx = b[0] - p[0], vy = b[1] - p[1], vz = b[2] - p[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (nx * p[0] + ny * (p[1] - p[3]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
    return [p[0] + nx * off, p[1] + ny * off, p[2] + nz * off, nx, ny, nz];
  };
  const stationsBetween = (z0, z1) => { const zl = [z0]; for (const s of st) if (s[0] < z0 - 1e-4 && s[0] > z1 + 1e-4) zl.push(s[0]); zl.push(z1); return zl; };
  /** Conformal grid between z0 > z1 and angles th0..th1 (rad). Builds raw geometry with u along theta, v along z (1 = front). */
  const grid = (z0, z1, th0, th1, nth, o = {}) => {
    let zl = stationsBetween(z0, z1);
    if (o.nz) { const extra = []; for (let k = 1; k < o.nz; k++) extra.push(z0 + (z1 - z0) * k / o.nz); zl = [...new Set([...zl, ...extra])].sort((p, q) => q - p); }
    const R = { p: [], n: [], t: [], i: [] }, m = nth + 1, off = o.off ?? 0.012;
    zl.forEach(z => { for (let j = 0; j <= nth; j++) { const th = th0 + (th1 - th0) * j / nth, q = pn(z, th, off); R.p.push(q[0], q[1], q[2]); R.n.push(q[3], q[4], q[5]); let u = j / nth, v = (z - z1) / (z0 - z1); if (o.flipU) u = 1 - u; R.t.push(u, v); } });
    for (let a = 0; a < zl.length - 1; a++) for (let j = 0; j < nth; j++) {
      const i0 = a * m + j, i1 = a * m + j + 1, i2 = (a + 1) * m + j + 1, i3 = (a + 1) * m + j;
      const p = R.p, n = R.n;
      const ux = p[i1 * 3] - p[i0 * 3], uy = p[i1 * 3 + 1] - p[i0 * 3 + 1], uz = p[i1 * 3 + 2] - p[i0 * 3 + 2];
      const vx = p[i3 * 3] - p[i0 * 3], vy = p[i3 * 3 + 1] - p[i0 * 3 + 1], vz = p[i3 * 3 + 2] - p[i0 * 3 + 2];
      const d = (uy * vz - uz * vy) * n[i0 * 3] + (uz * vx - ux * vz) * n[i0 * 3 + 1] + (ux * vy - uy * vx) * n[i0 * 3 + 2];
      if (d >= 0) R.i.push(i0, i1, i2, i0, i2, i3); else R.i.push(i0, i2, i1, i0, i3, i2);
    }
    return R;
  };
  /** Same as grid but by elevation angle phi on one side (side +1 = +X, -1 = -X); u runs front-to-back as seen from outside. */
  const sideGrid = (z0, z1, ph0, ph1, side, nph, o = {}) => {
    const th0 = side > 0 ? ph0 : Math.PI - ph0, th1 = side > 0 ? ph1 : Math.PI - ph1;
    const R = grid(z0, z1, th0, th1, nph, o);
    // remap: u along z (front->back seen from that side), v up
    for (let k = 0; k < R.t.length; k += 2) { const u = R.t[k], v = R.t[k + 1]; R.t[k] = side > 0 ? 1 - v : v; R.t[k + 1] = u; }
    if (side < 0) for (let k = 0; k < R.t.length; k += 2) R.t[k] = 1 - R.t[k];
    if (o.flipU) for (let k = 0; k < R.t.length; k += 2) R.t[k] = 1 - R.t[k];
    return R;
  };
  const ring = (z, th0, th1, n) => { const r = []; for (let j = 0; j <= n; j++) { const p = P(z, th0 + (th1 - th0) * j / n); r.push([p[0], p[1], p[2]]); } return r; };
  return { P, pn, sec, grid, sideGrid, ring, stations: st };
}

// Airfoil (closed loop from the trailing edge over the top to the leading edge and back under): [chord fraction, thickness fraction of t]
const FOIL = [[1, 0.004], [0.78, 0.16], [0.5, 0.36], [0.28, 0.47], [0.12, 0.44], [0.035, 0.29], [0, 0.04], [0.02, -0.14], [0.1, -0.27], [0.3, -0.33], [0.55, -0.24], [0.8, -0.09]];
/** Wing-like loft through sections { x, y, le, c, t } with chord along -Z (airfoil in the y-z plane). axis 'x' = span along X; 'y' = span along Y (fin). */
function foilRings(secs, axis = 'x') {
  return secs.map(s => FOIL.map(([u, f]) => {
    const z = s.le - u * s.c, th = f * s.c * s.t * 1.6;
    return axis === 'x' ? [s.x, s.y + th, z] : [s.x + th, s.y, z];
  }));
}
function foilPoint(s, u, upper, axis = 'x', off = 0) {
  // linear interpolation on the FOIL polygon at chord fraction u on the upper or lower side
  const half = upper ? FOIL.slice(0, 7) : FOIL.slice(6).concat([FOIL[0]]);
  const pts = upper ? half.slice().reverse() : half;   // increasing u
  let f = pts[pts.length - 1][1];
  for (let i = 0; i < pts.length - 1; i++) if (u >= pts[i][0] && u <= pts[i + 1][0]) { const t = (u - pts[i][0]) / (pts[i + 1][0] - pts[i][0] || 1); f = lerp(pts[i][1], pts[i + 1][1], t); break; }
  const z = s.le - u * s.c, th = f * s.c * s.t * 1.6 + (upper ? off : -off);
  return axis === 'x' ? [s.x, s.y + th, z] : [s.x + th, s.y, z];
}
function lerpSec(a, b, t) { return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), le: lerp(a.le, b.le, t), c: lerp(a.c, b.c, t), t: lerp(a.t, b.t, t) }; }

// ---------------------------------------------------------------------------------------------------------
// Airliner: ~38 m generic narrow-body twinjet
// ---------------------------------------------------------------------------------------------------------
const YC = 4.1;   // fuselage axis height
const AIR = {
  fus: [
    [18.75, YC - 0.44, YC - 0.44, 0.001],
    [18.66, YC - 0.08, YC - 0.8, 0.4],
    [18.42, YC + 0.38, YC - 1.17, 0.83],
    [17.98, YC + 0.9, YC - 1.48, 1.2],
    [17.35, YC + 1.4, YC - 1.71, 1.51],
    [16.62, YC + 1.77, YC - 1.86, 1.73],
    [15.8, YC + 1.97, YC - 1.96, 1.88],
    [14.8, YC + 2.03, YC - 2.01, 1.96],
    [13.6, YC + 2.04, YC - 2.03, 1.98],
    [6.0, YC + 2.04, YC - 2.03, 1.98],
    [-6.0, YC + 2.04, YC - 2.03, 1.98],
    [-8.5, YC + 2.03, YC - 1.74, 1.91],
    [-11.0, YC + 1.97, YC - 1.17, 1.69],
    [-13.5, YC + 1.87, YC - 0.5, 1.37],
    [-16.0, YC + 1.71, YC + 0.2, 0.96],
    [-18.0, YC + 1.51, YC + 0.75, 0.53],
    [-19.1, YC + 1.33, YC + 1.0, 0.25],
    [-19.25, YC + 1.26, YC + 1.07, 0.15],
  ],
  engineX: 5.75, engineY: 1.62, mainX: 3.8, mainZ: -0.6, noseZ: 12.9,
};

/**
 * airliner(o) -> THREE.Group. o: { livery (hex, tail/stripe), accent (hex), seed, lights (bool), cargoDoor (0..1) }
 * userData: setLights(on), setCargoDoor(t), anchors, stands, parts { cargoDoor, lights }
 */
export function airliner(o = {}) {
  const grp = new THREE.Group(), b = new Builder(airAtlas(), { dust: null });
  const LIV = o.livery ?? LIVERY_BLUE, ACC = o.accent ?? 0x7fb2e5, WHITE = 0xf4f5f4, BELLY = 0xc3c7cb, WING = 0xb9bec2, DARK = 0x2a2d30;
  const F = fuselageSurface(AIR.fus), st = AIR.fus;
  const PW = { c: WHITE, r: 'paint' };
  // ---- fuselage shell: white upper, gray belly ----
  const SPLIT = -14 * D2R;
  const upper = [], lower = [];
  for (const s of st) { upper.push(F.ring(s[0], SPLIT, Math.PI - SPLIT, 22)); lower.push(F.ring(s[0], Math.PI - SPLIT, 2 * Math.PI + SPLIT, 10)); }
  b.loft(upper, PW); b.loft(lower, { c: BELLY, r: 'paint' });
  // APU exhaust and tail cone tip
  b.cyl(0, YC + 1.165, -19.27, 0.075, 0.08, { axis: 'z', c: 0x1b1c1d, r: 'matte', seg: 10 });
  // ---- cockpit windows ----
  b.put(F.grid(17.75, 15.2, 15 * D2R, 165 * D2R, 24, { off: 0.008 }), { c: WHITE, r: 'cockpit' });
  // windshield wipers (two short dark arms)
  for (const s of [1, -1]) { const p = F.pn(17.45, (90 - s * 18) * D2R, 0.03); b.box(p[0], p[1], p[2], 0.03, 0.03, 0.42, { c: DARK, r: 'semi', rot: [-0.9, 0, 0] }); }
  // ---- passenger windows, doors, overwing exits ----
  const PH0 = 2 * D2R, PH1 = 23 * D2R, doors = [[14.05, 0.82], [-11.05, 0.82]], exits = [[0.95, 0.52], [0.2, 0.52]];
  const blocked = z => doors.some(([dz, w]) => Math.abs(z - dz) < w / 2 + 0.3) || exits.some(([dz, w]) => Math.abs(z - dz) < w / 2 + 0.12);
  for (const side of [1, -1]) {
    for (let z = 12.85; z > -9.9; z -= 0.535) if (!blocked(z)) b.put(F.sideGrid(z + 0.2, z - 0.2, PH0, PH1, side, 2), { c: WHITE, r: 'pax' });
    for (const [dz, w] of doors) {
      const y0 = -0.55, y1 = 1.32, f = F.sec(dz), c = (f[1] + f[2]) / 2, h = (f[1] - f[2]) / 2;
      b.put(F.sideGrid(dz + w / 2, dz - w / 2, Math.asin(clamp((YC + y0 - c) / h, -1, 1)), Math.asin(clamp((YC + y1 - c) / h, -1, 1)), side, 8, { off: 0.016 }), { c: WHITE, r: 'door' });
    }
    for (const [dz, w] of exits) b.put(F.sideGrid(dz + w / 2, dz - w / 2, -9 * D2R, 21 * D2R, side, 4, { off: 0.016 }), { c: WHITE, r: 'exit' });
    // cheat line: livery stripe + thin accent under the windows, running to the tail
    b.put(F.sideGrid(15.3, -16.5, -6.5 * D2R, -1.5 * D2R, side, 1, { nz: 14, off: 0.01 }), { c: LIV, r: 'paint' });
    b.put(F.sideGrid(15.0, -16.2, -8.6 * D2R, -7.4 * D2R, side, 1, { nz: 14, off: 0.01 }), { c: ACC, r: 'paint' });
  }
  // aft cargo door (right side, static) and forward cargo door opening
  const CD = { z0: 10.85, z1: 9.15, ph0: -66 * D2R, ph1: -16 * D2R };
  b.put(F.sideGrid(-6.0, -7.6, -60 * D2R, -18 * D2R, -1, 6, { off: 0.014 }), { c: BELLY, r: 'panel' });
  b.put(F.sideGrid(CD.z0, CD.z1, CD.ph0, CD.ph1, -1, 6, { off: 0.008 }), { c: 0x9a9a9a, r: 'cargoNet' });   // hold opening behind the door (cargo net)
  // ---- belly fairing (wing-to-body) ----
  {
    const R = [], zs = [[7.0, 1.55, YC - 1.95], [5.2, 2.02, YC - 2.2], [2.0, 2.12, YC - 2.36], [-2.0, 2.12, YC - 2.36], [-4.2, 2.0, YC - 2.2], [-6.2, 1.5, YC - 1.95]];
    for (const [z, hw, bot] of zs) { const r = []; const top = YC - 1.0; for (let k = 0; k <= 10; k++) { const a = -Math.PI / 2 + Math.PI * k / 10; r.push([hw * Math.sin(a), top - (top - bot) * Math.cos(a), z]); } R.push(r); }
    b.loft(R, { c: BELLY, r: 'paint', capA: true, capB: true });
  }
  // ---- wings (built for +X, mirrored for -X) ----
  const wy = x => YC - 1.45 + (x - 1.6) * 0.0875;
  const WS = [
    { x: 0.9, y: wy(0.9), le: 5.4, c: 7.8, t: 0.15 },
    { x: 3.0, y: wy(3.0), le: 4.25, c: 6.6, t: 0.14 },
    { x: 6.3, y: wy(6.3), le: 2.49, c: 4.94, t: 0.125 },
    { x: 11, y: wy(11), le: -0.02, c: 3.53, t: 0.11 },
    { x: 15, y: wy(15), le: -2.16, c: 2.24, t: 0.105 },
    { x: 17.35, y: wy(17.35), le: -3.42, c: 1.52, t: 0.1 },
  ];
  const winglet = [
    { x: 17.3, y: wy(17.35) - 0.02, le: -3.42, c: 1.52, t: 0.09 },
    { x: 17.48, y: wy(17.35) + 0.35, le: -3.78, c: 1.3, t: 0.09 },
    { x: 17.68, y: wy(17.35) + 1.1, le: -4.42, c: 0.9, t: 0.09 },
    { x: 17.86, y: wy(17.35) + 2.05, le: -5.08, c: 0.5, t: 0.09 },
  ];
  const wingRings = foilRings(WS, 'x'), wlRings = foilRings(winglet, 'y');
  for (const sx of [1, -1]) {
    const S = { s: [sx, 1, 1] };
    b.loft(wingRings, { c: WING, r: 'paint', close: true, capB: true, ...S });
    b.loft(wlRings, { c: LIV, r: 'paint', close: true, capB: true, ...S });
    // flap / aileron / spoiler hinge lines on the top surface and a leading-edge slat line
    for (const [u, w] of [[0.72, 0.012], [0.12, 0.01]]) {
      const A = [], B2 = [];
      for (let i = 1; i < WS.length; i++) { A.push(foilPoint(WS[i], u, true, 'x', 0.006)); B2.push(foilPoint(WS[i], u + w * 6 / WS[i].c, true, 'x', 0.006)); }
      b.loft([A, B2], { c: 0x6f7478, r: 'semi', out: [0, 1, 0], ...S });
    }
    // flap-track fairings under the trailing edge
    for (const t of [0.3, 0.52, 0.74]) {
      const x = lerp(6.3, 15, t), sc = lerpSec(WS[2], WS[4], t), zt = sc.le - sc.c * 0.62;
      b.cyl(sx * x, sc.y - sc.c * sc.t * 0.42, zt - 0.6, 0.16, 2.6, { axis: 'z', r2: 0.05, c: WING, r: 'paint', seg: 8 });
    }
  }
  // ---- horizontal stabilizer ----
  const hy = x => YC + 0.78 + x * 0.105;
  const HS = [{ x: 0.3, y: hy(0.3), le: -14.3, c: 3.9, t: 0.11 }, { x: 2.4, y: hy(2.4), le: -15.5, c: 2.9, t: 0.1 }, { x: 6.2, y: hy(6.2), le: -17.45, c: 1.35, t: 0.09 }];
  for (const sx of [1, -1]) b.loft(foilRings(HS, 'x'), { c: WING, r: 'paint', close: true, capB: true, s: [sx, 1, 1] });
  // ---- vertical fin ----
  const FIN = [
    { x: 0, y: YC + 1.35, le: -10.4, c: 7.2, t: 0.11 },
    { x: 0, y: YC + 1.95, le: -11.2, c: 6.35, t: 0.11 },
    { x: 0, y: YC + 2.5, le: -12.45, c: 5.45, t: 0.105 },
    { x: 0, y: YC + 7.55, le: -16.45, c: 2.05, t: 0.1 },
  ];
  b.loft(foilRings(FIN, 'y'), { c: LIV, r: 'paint', close: true, capB: true });
  // fin art: flat decals hugging each side of the fin (fin is thin, so offset by the local half thickness)
  for (const s of [1, -1]) {
    const yA = YC + 3.2, yB = YC + 6.4, sa = lerpSec(FIN[2], FIN[3], (yA - FIN[2].y) / (FIN[3].y - FIN[2].y)), sb = lerpSec(FIN[2], FIN[3], (yB - FIN[2].y) / (FIN[3].y - FIN[2].y));
    const q = (sec, u) => { const p = foilPoint(sec, u, s > 0, 'y', 0.012); return p; };
    const US = [0.06, 0.12, 0.28, 0.5, 0.78, 0.86], rings = [US.map(u => q(sa, u)), US.map(u => q(sb, u))];
    const R = rawLoft(rings, { out: [s, 0, 0], u: US.map(u => (u - US[0]) / (US[US.length - 1] - US[0])) });
    for (let k = 0; k < R.t.length; k += 2) { const u = R.t[k], v = R.t[k + 1]; R.t[k] = s > 0 ? 1 - u : u; R.t[k + 1] = v; }
    R.k = R.p.map(() => 2).slice(0, R.p.length / 3); b.put(R, { c: LIV, r: 'finArt', env: 0.22 });
  }
  // rudder hinge line
  for (const s of [1, -1]) {
    const A = [foilPoint(FIN[2], 0.7, s > 0, 'y', 0.006), foilPoint(FIN[3], 0.7, s > 0, 'y', 0.006)], B2 = [foilPoint(FIN[2], 0.705, s > 0, 'y', 0.006), foilPoint(FIN[3], 0.712, s > 0, 'y', 0.006)];
    b.loft([A, B2], { c: 0x10284d, r: 'semi', out: [s, 0, 0] });
  }
  // ---- engines ----
  const EX = AIR.engineX, EY = AIR.engineY;
  for (const sx of [1, -1]) {
    const x = sx * EX, at = [x, EY, 0];
    b.lathe([[0.85, 5.03], [0.9, 5.14], [0.98, 5.13], [1.03, 4.98]], { axis: 'z', at, c: 0xc9cdd0, r: 'metal', seg: 28 });   // inlet lip
    b.lathe([[1.03, 4.98], [1.06, 4.6], [1.07, 3.8], [1.03, 2.7], [0.94, 1.7], [0.8, 1.0]], { axis: 'z', at, c: WHITE, r: 'paint', seg: 28 });
    b.lathe([[0.85, 5.03], [0.82, 4.8], [0.8, 4.4]], { axis: 'z', at, c: 0x2a2d30, r: 'semi', seg: 24, flip: true });   // inlet duct
    b.lathe([[0.8, 4.42], [0.16, 4.42]], { axis: 'z', at, c: 0xffffff, r: 'fan', seg: 24, disc: 0.8 });
    b.lathe([[0.19, 4.4], [0.17, 4.62], [0.1, 4.8], [0.001, 4.88]], { axis: 'z', at, c: 0xffffff, r: 'spinner', seg: 16, disc: 0.2 });
    b.lathe([[0.8, 1.0], [0.72, 1.02], [0.64, 0.25], [0.55, -0.15]], { axis: 'z', at, c: 0x8d9296, r: 'metal', seg: 24 });   // core cowl
    b.lathe([[0.55, -0.15], [0.44, -0.1], [0.42, -0.2]], { axis: 'z', at, c: 0x1c1d1e, r: 'matte', seg: 20 });
    b.lathe([[0.42, -0.18], [0.3, -0.55], [0.12, -0.85], [0.001, -0.92]], { axis: 'z', at, c: 0x6a6f73, r: 'metal', seg: 16 });   // exhaust plug
    // inlet danger chevron on the outboard and inboard cowl
    for (const s2 of [1, -1]) b.decal(s2 > 0 ? '+x' : '-x', x + s2 * 1.062, EY + 0.15, 4.35, 0.42, 0.21, { c: WHITE, r: 'chevRed' });
    // pylon
    b.extrude([[4.35, EY + 0.95], [1.6, EY + 1.0], [0.0, EY + 1.05], [-1.0, EY + 1.25], [-1.5, EY + 1.45], [-0.6, EY + 1.52], [1.4, EY + 1.48], [2.6, EY + 1.38], [3.6, EY + 1.15]], x - 0.17, x + 0.17, { c: WHITE, r: 'paint', bv: 0.06, crease: 50 });
    b.extrude([[-0.3, EY + 0.75], [-1.2, EY + 1.05], [-1.6, EY + 1.25], [-1.3, EY + 1.28], [-0.3, EY + 1.0]], x - 0.12, x + 0.12, { c: 0x8d9296, r: 'metal', bv: 0.03 });
  }
  // ---- landing gear ----
  const GRAY = 0xc5c9cc, CHR = { c: 0xe2e4e6, r: 'chrome' }, MZ = AIR.mainZ;
  for (const sx of [1, -1]) {
    const x = sx * AIR.mainX;
    b.cyl(x, 1.95, MZ, 0.15, 2.0, { c: GRAY, r: 'metal', seg: 10 });
    b.cyl(x, 0.98, MZ, 0.11, 0.8, { ...CHR, seg: 10 });
    b.box(x, 0.58, MZ, 1.05, 0.16, 0.2, { c: GRAY, r: 'metal', bv: 0.04 });   // axle beam
    b.rod([x, 1.6, MZ], [x - sx * 2.2, 2.45, MZ - 0.3], 0.07, { c: GRAY, r: 'metal', seg: 6 });   // side stay
    b.rod([x, 0.9, MZ + 0.05], [x, 1.35, MZ + 0.32], 0.04, { c: 0x55595c, r: 'metal', seg: 6 });   // torque link
    b.rod([x, 1.35, MZ + 0.32], [x, 1.75, MZ + 0.05], 0.04, { c: 0x55595c, r: 'metal', seg: 6 });
    b.box(x + sx * 0.26, 2.05, MZ - 0.05, 0.03, 0.95, 0.7, { c: WHITE, r: 'paint', bv: 0.01 });   // leg door
    for (const s2 of [1, -1]) b.wheel(x + s2 * 0.45, 0.58, MZ, 0.58, 0.38, s2, { rim: 'rimSteel', rimC: 0xd9dbdd, rr: 0.55, seg: 22, dish: 0.1 });
  }
  // nose gear
  const NZ = AIR.noseZ;
  b.cyl(0, 1.5, NZ, 0.1, 1.4, { c: GRAY, r: 'metal', seg: 10 });
  b.cyl(0, 0.68, NZ + 0.12, 0.075, 0.55, { ...CHR, seg: 10, rot: [0.2, 0, 0] });
  b.box(0, 0.38, NZ + 0.2, 0.42, 0.12, 0.14, { c: GRAY, r: 'metal', bv: 0.03 });
  b.rod([0, 1.0, NZ + 0.05], [0, 0.7, NZ + 0.38], 0.03, { c: 0x55595c, r: 'metal', seg: 6 });
  b.rod([0, 1.9, NZ], [0, 2.15, NZ - 1.1], 0.05, { c: GRAY, r: 'metal', seg: 6 });   // drag brace
  b.box(0, 1.25, NZ + 0.11, 0.18, 0.12, 0.08, { c: 0xe8eef2, r: 'chrome' });   // taxi light housing
  for (const s2 of [1, -1]) {
    b.wheel(s2 * 0.28, 0.38, NZ + 0.2, 0.38, 0.24, s2, { rim: 'rimSteel', rimC: 0xd9dbdd, rr: 0.55, seg: 18, dish: 0.06 });
    b.box(s2 * 0.47, 1.86, NZ - 0.35, 0.03, 0.42, 1.2, { c: WHITE, r: 'paint', bv: 0.01, rot: [0, 0, s2 * 0.1] });   // nose gear doors
  }
  b.put(F.grid(NZ + 0.5, NZ - 1.2, 258 * D2R, 282 * D2R, 4, { off: 0.006 }), { c: 0x1b1c1d, r: 'matte' });   // nose gear bay
  // ---- small details ----
  for (const sx of [1, -1]) {   // pitot probes on both sides of the nose
    const p = F.pn(16.05, (sx > 0 ? 8 : 172) * D2R, 0);
    b.rod([p[0], p[1], p[2]], [p[0] + sx * 0.14, p[1], p[2]], 0.012, { c: 0xd8dadc, r: 'chrome', seg: 6 });
    b.rod([p[0] + sx * 0.14, p[1], p[2] + 0.005], [p[0] + sx * 0.14, p[1], p[2] + 0.17], 0.01, { c: 0xd8dadc, r: 'chrome', seg: 6 });
    const q = F.pn(16.4, (sx > 0 ? -12 : 192) * D2R, 0.004);   // static port / angle-of-attack vane plate
    b.decal(sx > 0 ? '+x' : '-x', q[0], q[1], q[2], 0.16, 0.16, { c: 0x9ca1a5, r: 'metal' });
  }
  for (const z of [9.5, -2.5]) b.box(0, YC + 2.12, z, 0.03, 0.22, 0.32, { c: WHITE, r: 'paint', rot: [-0.25, 0, 0] });   // antennas
  b.box(0, YC - 2.08, 4.0, 0.03, 0.2, 0.28, { c: BELLY, r: 'paint', rot: [0.25, 0, 0] });
  b.attach(grp, 'main');
  // ---- forward cargo door (right side, hinged at its top edge, swings up) ----
  const hz = (CD.z0 + CD.z1) / 2, hp = F.pn(hz, Math.PI - CD.ph1, 0.02);
  b.part('cargoDoor');
  {
    const R = F.sideGrid(CD.z0, CD.z1, CD.ph0, CD.ph1, -1, 6, { off: 0.022 }); b.put(R, { c: BELLY, r: 'panel', at: [-hp[0], -hp[1], 0] });
    const Ri = F.sideGrid(CD.z0, CD.z1, CD.ph0, CD.ph1, -1, 6, { off: -0.01 });
    for (let k = 0; k < Ri.i.length; k += 3) { const t = Ri.i[k + 1]; Ri.i[k + 1] = Ri.i[k + 2]; Ri.i[k + 2] = t; }
    for (let k = 0; k < Ri.n.length; k++) Ri.n[k] = -Ri.n[k];
    b.put(Ri, { c: 0x8d9398, r: 'semi', at: [-hp[0], -hp[1], 0] });
  }
  const parts = {};
  parts.cargoDoor = b.attach(grp, 'cargoDoor', [hp[0], hp[1], 0]);
  // ---- lights: steady nav lights (red left/+X tip, green right/-X tip, white tail), red beacons, white taxi light ----
  const lb = new Builder(airAtlas());
  const wt = winglet[0];
  lb.cyl(17.42, wt.y + 0.1, wt.le - 0.2, 0.07, 0.18, { axis: 'z', c: 0xff2a1a, r: 'matte', env: 0, seg: 8 });
  lb.cyl(-17.42, wt.y + 0.1, wt.le - 0.2, 0.07, 0.18, { axis: 'z', c: 0x26ff5a, r: 'matte', env: 0, seg: 8 });
  lb.cyl(0, YC + 1.17, -19.33, 0.05, 0.05, { axis: 'z', c: 0xffffff, r: 'matte', env: 0, seg: 8 });
  lb.cyl(0, YC + 2.1, 1.2, 0.09, 0.1, { c: 0xff2a1a, r: 'matte', env: 0, seg: 8 });
  lb.cyl(0, YC - 2.42, 0.8, 0.09, 0.1, { c: 0xff2a1a, r: 'matte', env: 0, seg: 8 });
  lb.box(0, 1.25, NZ + 0.156, 0.13, 0.07, 0.01, { c: 0xfff6e0, r: 'matte', env: 0 });
  const lm = lb.mesh('main'); lm.material = new THREE.MeshBasicMaterial({ vertexColors: true }); lm.name = 'lights'; lm.userData.dynamic = true; grp.add(lm); parts.lights = lm;
  // ---- finish ----
  finishVehicle(grp, 'airliner', [36.2, YC + 7.6, 38.1], { shadowW: 6.5, shadowL: 38, shadowOpacity: 0.34 });
  const sh2 = blobShadow(17.5, 3.2, 0.26); sh2.position.set(0, 0.011, 0.2); grp.add(sh2);
  const ud = grp.userData; ud.parts = parts;
  ud.setLights = on => { lm.material.color.setScalar(on ? 1 : 0.38); };
  ud.setCargoDoor = t => { parts.cargoDoor.rotation.z = -clamp(t, 0, 1) * 1.7; };
  ud.setLights(o.lights ?? true); ud.setCargoDoor(o.cargoDoor ?? 0);
  const L1 = F.pn(14.05, 10 * D2R, 0.02), CDc = F.pn(hz, Math.PI + 40 * D2R, 0.03), pit = F.pn(16.05, 8 * D2R, 0.14);
  ud.anchors = {
    noseGear: V3(0, 1.0, NZ), leftEngine: V3(EX, EY, 5.15), rightEngine: V3(-EX, EY, 5.15),
    leftMainGear: V3(AIR.mainX, 1.0, MZ), rightMainGear: V3(-AIR.mainX, 1.0, MZ),
    leftWingTip: V3(17.45, wt.y + 0.1, wt.le - 0.3), rightWingTip: V3(-17.45, wt.y + 0.1, wt.le - 0.3),
    pitot: V3(pit[0], pit[1], pit[2] + 0.1), tail: V3(0, YC + 1.17, -19.3), tailFin: V3(0, YC + 7.4, -17.4),
    cargoDoor: V3(CDc[0], CDc[1], CDc[2]), frontDoor: V3(L1[0], L1[1], L1[2]), noseTip: V3(0, YC - 0.44, 18.8),
  };
  ud.stands = {
    noseGear: V3(1.6, 0, NZ + 1.2), nose: V3(0, 0, 21.5), leftEngine: V3(EX + 0.6, 0, 7.3), rightEngine: V3(-EX - 0.6, 0, 7.3),
    leftMainGear: V3(AIR.mainX + 1.8, 0, MZ + 1.0), rightMainGear: V3(-AIR.mainX - 1.8, 0, MZ + 1.0),
    leftWingTip: V3(17.4, 0, -1.5), rightWingTip: V3(-17.4, 0, -1.5), pitot: V3(2.6, 0, 16.6), tail: V3(1.5, 0, -21.5), cargoDoor: V3(-3.6, 0, 10.0),
  };
  ud.walkaround = ['nose', 'noseGear', 'pitot', 'rightEngine', 'rightMainGear', 'rightWingTip', 'tail', 'leftWingTip', 'leftMainGear', 'leftEngine', 'cargoDoor'];
  return grp;
}

// ---------------------------------------------------------------------------------------------------------
// Ramp equipment
// ---------------------------------------------------------------------------------------------------------
const arch = (zc, yc, r, sill, n = 8) => { const t0 = Math.asin(clamp((sill - yc) / r, -1, 1)), out = []; for (let k = 0; k <= n; k++) { const t = t0 + (Math.PI - 2 * t0) * k / n; out.push([zc - r * Math.cos(t), yc + r * Math.sin(t)]); } return out; };   // rear -> front

/**
 * pushbackTug(o) -> conventional towbar tug, about 5.0 x 2.4 m, low body with an offset cab.
 * o: { color, towbar (bool, default true), towbarYaw, lights }
 * userData: setTowbarYaw(rad), setLights(on), anchors { hitch, towHead, seat, cab, beacon }, stands { cab, hitch }, parts { towbar, lights }
 */
export function pushbackTug(o = {}) {
  const grp = new THREE.Group(), b = new Builder(airAtlas(), { dust: { c: 0x6e6a62, h: 0.6, k: 0.35 } });
  const BODY = o.color ?? 0xd8a31f, DK = 0x222324, W = 1.2, ZF = 2.45, ZR = -2.45, AX = 1.45, WR = 0.44;
  // body: side profile extruded across the width, with arches over the four wheels
  // outline: front -> top -> rear -> bottom with the arches (arch() runs rear -> front)
  const outline = [[ZF, 0.34], [ZF + 0.06, 0.62], [ZF - 0.2, 1.02], [ZR + 0.25, 1.02], [ZR - 0.04, 0.66], [ZR, 0.34], ...arch(-AX, WR, WR + 0.08, 0.34, 8), ...arch(AX, WR, WR + 0.08, 0.34, 8)];
  b.extrude(outline, -W, W, { c: BODY, r: 'paint', bv: 0.04, crease: 40 });
  // arch liners
  for (const s of [1, -1]) for (const az of [AX, -AX]) { const A = arch(az, WR, WR + 0.07, 0.34, 8); for (let k = 0; k < A.length - 1; k++) b.quad([s * (W - 0.02), A[k][1], A[k][0]], [s * (W - 0.02), A[k + 1][1], A[k + 1][0]], [s * 0.35, A[k + 1][1], A[k + 1][0]], [s * 0.35, A[k][1], A[k][0]], { c: 0x0c0c0c, r: 'matte', flip: s < 0 }); }
  // deck plate, hazard ends, bumpers, hitch
  b.tile('+y', 0, 1.025, 0.35, 2 * W - 0.25, 3.6, 0.6, 0.6, { r: 'diamond', c: 0x9b9fa2 });
  b.decal('+z', 0, 0.48, ZF + 0.075, 2 * W - 0.2, 0.2, { r: 'hazard' });
  b.decal('-z', 0, 0.5, ZR - 0.045, 2 * W - 0.2, 0.22, { r: 'hazard' });
  for (const z of [ZF + 0.12, ZR - 0.1]) b.box(0, 0.3, z, 2 * W - 0.1, 0.2, 0.16, { c: DK, r: 'semi', bv: 0.03 });
  b.box(0, 0.44, ZF + 0.27, 0.32, 0.12, 0.3, { c: 0x3a3b3c, r: 'metal', bv: 0.02 });   // tow hitch
  b.cyl(0, 0.52, ZF + 0.33, 0.035, 0.32, { c: 0xc8cbcd, r: 'chrome', seg: 8 });
  for (const s of [1, -1]) { b.decal('+z', s * 0.85, 0.82, ZF - 0.05, 0.26, 0.13, { r: 'headlamp', rot: [-1.08, 0, 0] }); b.decal('-z', s * 0.95, 0.78, ZR + 0.03, 0.18, 0.18, { r: 'tail', rot: [1.0, 0, 0] }); }
  for (const s of [1, -1]) b.decal(s > 0 ? '+x' : '-x', s * (W + 0.004), 0.82, -0.1, 0.9, 0.22, { r: 'stencilTug' });
  // engine hood (rear, right side) and exhaust
  b.slab(-0.42, 1.02, -1.35, 1.3, 0.32, 1.7, { c: BODY, r: 'paint', bv: 0.06 });
  b.decal('+y', -0.42, 1.345, -1.35, 0.9, 1.1, { r: 'mesh', c: 0x888888 });
  b.cyl(-1.05, 1.6, -2.1, 0.05, 0.9, { c: 0x2a2a2a, r: 'metal', seg: 8 });
  // cab on the +X side: posts, roof, glass
  const CX0 = 0.08, CX1 = W - 0.04, CZ0 = -0.35, CZ1 = 1.05, CY0 = 1.02, CY1 = 2.08;
  for (const [x, z] of [[CX0, CZ0], [CX1, CZ0], [CX0, CZ1], [CX1, CZ1]]) b.box(x, (CY0 + CY1) / 2, z, 0.06, CY1 - CY0, 0.06, { c: DK, r: 'semi' });
  b.box((CX0 + CX1) / 2, CY1 + 0.03, (CZ0 + CZ1) / 2, CX1 - CX0 + 0.16, 0.07, CZ1 - CZ0 + 0.2, { c: BODY, r: 'paint', bv: 0.03 });
  b.decal('+z', (CX0 + CX1) / 2, 1.62, CZ1 + 0.012, CX1 - CX0 - 0.08, 0.78, { r: 'glass', uv: [0.1, 0.2, 0.9, 0.9] });
  b.decal('-z', (CX0 + CX1) / 2, 1.62, CZ0 - 0.012, CX1 - CX0 - 0.08, 0.78, { r: 'glass', uv: [0.1, 0.2, 0.9, 0.9] });
  b.decal('-x', CX0 - 0.012, 1.68, (CZ0 + CZ1) / 2, CZ1 - CZ0 - 0.08, 0.66, { r: 'glass', uv: [0.1, 0.2, 0.9, 0.9] });
  b.slab((CX0 + CX1) / 2, 1.02, CZ0 + 0.3, 0.5, 0.42, 0.45, { c: 0x1b1b1c, r: 'semi', bv: 0.05 });   // seat
  b.box((CX0 + CX1) / 2, 1.62, CZ0 + 0.1, 0.5, 0.55, 0.12, { c: 0x1b1b1c, r: 'semi', bv: 0.04, rot: [0.15, 0, 0] });
  b.box((CX0 + CX1) / 2, 1.25, CZ1 - 0.2, 0.55, 0.3, 0.25, { c: 0x2a2b2c, r: 'semi', bv: 0.03 });   // dash
  b.cyl((CX0 + CX1) / 2, 1.5, CZ1 - 0.35, 0.17, 0.035, { axis: 'z', c: 0x111111, r: 'semi', seg: 14, rot: [1.0, 0, 0] });
  // wheels (four-wheel drive, wide tires)
  for (const s of [1, -1]) for (const z of [AX, -AX]) b.wheel(s * (W - 0.2), WR, z, WR, 0.36, s, { rim: 'rimSteel', rr: 0.55, seg: 18, tread: 'lug' });
  b.attach(grp, 'main');
  // ---- towbar (dynamic, pivots at the hitch) ----
  const parts = {};
  if (o.towbar !== false) {
    b.part('towbar');
    const L = 4.3;
    b.rod([0, 0.0, 0.05], [0, 0.1, L - 0.3], 0.06, { c: 0xd8a31f, r: 'paint', seg: 8 });
    for (const s of [1, -1]) b.rod([s * 0.32, -0.05, 0.6], [0, 0.0, 1.6], 0.04, { c: 0xd8a31f, r: 'paint', seg: 6 });
    b.box(0, -0.05, 0.6, 0.72, 0.08, 0.12, { c: 0xd8a31f, r: 'paint', bv: 0.02 });
    for (const s of [1, -1]) b.wheel(s * 0.42, -0.32, 0.6, 0.18, 0.1, s, { rim: 'rimSteel', seg: 12 });
    b.box(0, 0.1, L - 0.15, 0.28, 0.18, 0.4, { c: 0x3a3b3c, r: 'metal', bv: 0.03 });   // tow head
    b.box(0, 0.0, 0.02, 0.16, 0.16, 0.2, { c: 0x3a3b3c, r: 'metal', bv: 0.02 });
    parts.towbar = b.attach(grp, 'towbar', [0, 0.5, ZF + 0.33]);
  }
  // ---- beacon + lights (steady) ----
  const lb = new Builder(airAtlas());
  lb.cyl((CX0 + CX1) / 2, CY1 + 0.13, (CZ0 + CZ1) / 2, 0.08, 0.13, { c: 0xffa21c, r: 'matte', env: 0, seg: 10 });
  const lm = lb.mesh('main'); lm.material = new THREE.MeshBasicMaterial({ vertexColors: true }); lm.name = 'lights'; lm.userData.dynamic = true; grp.add(lm); parts.lights = lm;
  finishVehicle(grp, 'pushbackTug', [2.42, 2.25, 5.25], { shadowOpacity: 0.45 });
  const ud = grp.userData; ud.parts = parts;
  ud.setLights = on => lm.material.color.setScalar(on ? 1 : 0.4);
  ud.setTowbarYaw = a => { if (parts.towbar) parts.towbar.rotation.y = clamp(a, -1.0, 1.0); };
  ud.setLights(o.lights ?? true); ud.setTowbarYaw(o.towbarYaw ?? 0);
  ud.anchors = { hitch: V3(0, 0.52, ZF + 0.33), towHead: V3(0, 0.6, ZF + 0.33 + 4.15), seat: V3((CX0 + CX1) / 2, 1.5, CZ0 + 0.35), cab: V3(W, 1.5, 0.35), beacon: V3((CX0 + CX1) / 2, CY1 + 0.15, (CZ0 + CZ1) / 2) };
  ud.stands = { cab: V3(W + 0.9, 0, 0.35), hitch: V3(1.4, 0, ZF + 0.9) };
  ud.towbarLength = 4.15;
  return grp;
}

/**
 * baggageCart(o) -> covered baggage cart, about 3.3 x 1.6 m, deck 0.62 m high, canopy, front drawbar and rear hitch.
 * o: { bags (count, default 10), color (frame), canopy (hex), curtains (bool), seed }
 * userData: anchors { drawbar, hitchRear, deck }, stands { side }, bags
 */
export function baggageCart(o = {}) {
  const grp = new THREE.Group(), b = new Builder(airAtlas(), { dust: { c: 0x6e6a62, h: 0.5, k: 0.3 } });
  const r2 = rng(o.seed ?? 3), FR = o.color ?? 0x3d4d63, CAN = o.canopy ?? 0x8d949a, L = 3.0, W = 0.78, DY = 0.62;
  b.slab(0, DY - 0.08, 0, 2 * W, 0.08, L, { c: FR, r: 'semi', bv: 0.02 });
  b.slab(0, DY - 0.005, 0, 2 * W - 0.08, 0.012, L - 0.08, { c: 0x7c8084, r: 'diamond' });
  b.box(0, DY - 0.2, 0, 0.5, 0.18, L - 0.3, { c: 0x2a2b2c, r: 'semi' });   // chassis rail
  for (const z of [1.1, -1.1]) b.box(0, DY - 0.25, z, 1.3, 0.1, 0.12, { c: 0x2a2b2c, r: 'semi' });
  // posts, roof frame, canopy with gently curved roof
  const PH = 1.85;
  for (const sx of [1, -1]) for (const z of [L / 2 - 0.04, -L / 2 + 0.04, 0]) b.box(sx * (W - 0.03), (DY + PH) / 2, z, 0.05, PH - DY, 0.05, { c: FR, r: 'semi' });
  for (const sx of [1, -1]) b.box(sx * (W - 0.03), DY + 0.35, 0, 0.04, 0.05, L - 0.1, { c: FR, r: 'semi' });   // side rails
  b.box(0, DY + 0.35, -L / 2 + 0.03, 2 * W - 0.1, 0.05, 0.04, { c: FR, r: 'semi' });
  {
    const ring = z => { const r = []; for (let k = 0; k <= 8; k++) { const a = Math.PI * k / 8; r.push([Math.cos(a) * (W + 0.03), PH + Math.sin(a) * 0.14, z]); } return r; };
    b.loft([ring(L / 2 + 0.05), ring(-L / 2 - 0.05)], { c: CAN, r: 'semi', out: [0, 1, 0] });
    b.loft([ring(L / 2 + 0.05), ring(-L / 2 - 0.05)], { c: shadeHex(CAN, 0.55), r: 'matte', out: [0, -1, 0], flip: true });
    for (const z of [L / 2 + 0.05, -L / 2 - 0.05]) { const R = ring(z); for (let k = 0; k < R.length - 1; k++) b.quad([R[k][0], PH - 0.01, z], [R[k + 1][0], PH - 0.01, z], R[k + 1], R[k], { c: CAN, r: 'semi', flip: z > 0 }); }
  }
  // rolled-up side curtains and optional lowered back curtain
  for (const sx of [1, -1]) b.cyl(sx * (W + 0.02), PH - 0.08, 0, 0.07, L - 0.1, { axis: 'z', c: CAN, r: 'semi', seg: 8 });
  if (o.curtains) for (const sx of [1, -1]) b.box(sx * (W + 0.03), (DY + PH) / 2 + 0.05, 0, 0.02, PH - DY - 0.2, L - 0.1, { c: CAN, r: 'semi' });
  // wheels and drawbar
  for (const sx of [1, -1]) for (const z of [1.05, -1.05]) b.wheel(sx * 0.62, 0.22, z, 0.22, 0.16, sx, { rim: 'rimSteel', seg: 14 });
  b.rod([0, 0.42, L / 2], [0, 0.38, L / 2 + 1.0], 0.04, { c: FR, r: 'semi', seg: 6 });
  b.cyl(0, 0.38, L / 2 + 1.05, 0.08, 0.04, { c: 0x2a2b2c, r: 'metal', seg: 10 });   // tow eye
  b.box(0, 0.42, -L / 2 - 0.1, 0.2, 0.1, 0.2, { c: 0x2a2b2c, r: 'metal' });          // rear hitch
  b.decal('-z', 0.55, 0.45, -L / 2 - 0.005, 0.25, 0.1, { r: 'lensRed' });
  b.decal('-z', -0.55, 0.45, -L / 2 - 0.005, 0.25, 0.1, { r: 'lensRed' });
  // bags: stacked suitcases and duffels with random colors
  const BAGC = [0x2b2f36, 0x1d3a6b, 0x6b1d24, 0x3a3f44, 0x8a6a3a, 0x24563b, 0x4b2d5c, 0x9a9da0, 0x151617];
  const bags = []; let n = o.bags ?? 10; const top = new Map();
  for (let layer = 0; layer < 3 && n > 0; layer++) for (let z = L / 2 - 0.4, zi = 0; z > -L / 2 + 0.3 && n > 0; z -= 0.62, zi++) for (const sx of [1, -1]) {
    if (n <= 0) break; const key = zi * 2 + (sx > 0 ? 1 : 0), y = top.get(key) ?? DY;
    if (layer > 0 && y === DY) continue;   // never float a bag over an empty slot
    if (r2() < 0.12) continue;
    const w = 0.45 + r2() * 0.2, h = 0.22 + r2() * 0.1, d = 0.6 + r2() * 0.15;
    b.box(sx * 0.36 + (r2() - 0.5) * 0.06, y + h / 2, z + (r2() - 0.5) * 0.08, w, h, d * 0.85, { c: r2.pick(BAGC), r: 'bag', bv: 0.05, rot: [0, (r2() - 0.5) * 0.3, 0] });
    top.set(key, y + h); bags.push(V3(sx * 0.36, y + h, z)); n--;
  }
  b.attach(grp, 'main');
  finishVehicle(grp, 'baggageCart', [1.66, 2.0, 4.1], { shadowL: 3.4, shadowOpacity: 0.4 });
  const ud = grp.userData;
  ud.anchors = { drawbar: V3(0, 0.38, L / 2 + 1.05), hitchRear: V3(0, 0.42, -L / 2 - 0.2), deck: V3(0, DY, 0) };
  ud.stands = { side: V3(W + 0.9, 0, 0) };
  ud.bags = bags; ud.trainSpacing = L + 1.3;
  return grp;
}
function shadeHex(hex, k) { return new THREE.Color(hex).multiplyScalar(k).getHex(); }

/**
 * wheelChocks(o) -> a pair of rubber wheel chocks joined by a rope (or one chock with o.single).
 * o: { color, gap (m between the chocks, default 0.9), single }
 */
export function wheelChocks(o = {}) {
  const grp = new THREE.Group(), b = new Builder(airAtlas(), { dust: { c: 0x6e6a62, h: 0.25, k: 0.35 } });
  const C = o.color ?? 0xd8a31f, gap = o.single ? 0 : (o.gap ?? 0.9);
  const prof = [[0.24, 0.0], [0.24, 0.03], [-0.02, 0.2], [-0.2, 0.2], [-0.24, 0.16], [-0.24, 0.0]];
  for (const z of o.single ? [0] : [gap / 2, -gap / 2]) {
    const flip = z < 0 ? 1 : -1;   // sloped faces point at the tire between the chocks
    b.extrude(prof.map(([pz, py]) => [z + flip * pz, py]), -0.13, 0.13, { c: C, r: 'semi', bv: 0.02, crease: 40 });
    b.decal('+x', 0.132, 0.1, z - flip * 0.1, 0.2, 0.05, { r: 'hazard' });
    b.decal('-x', -0.132, 0.1, z - flip * 0.1, 0.2, 0.05, { r: 'hazard' });
  }
  if (!o.single) {
    const pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8, z = lerp(gap / 2 - 0.18, -gap / 2 + 0.18, t); pts.push([0, 0.17 + Math.sin(t * Math.PI) * 0.06 - 0.12 * Math.sin(t * Math.PI), z]); }
    b.tube(pts, 0.012, { c: 0xe8e6e0, r: 'semi', seg: 5 });
    b.tube([[0, 0.17, -gap / 2 - 0.18], [0, 0.22, -gap / 2 - 0.45], [0.05, 0.02, -gap / 2 - 0.62]], 0.012, { c: 0xe8e6e0, r: 'semi', seg: 5 });   // pull rope
  }
  b.attach(grp, 'main');
  finishVehicle(grp, 'wheelChocks', [0.28, 0.2, o.single ? 0.5 : gap + 0.5], { shadowOpacity: 0.3 });
  grp.userData.anchors = { handle: V3(0.05, 0.05, -gap / 2 - 0.62) };
  return grp;
}

// Thumb-flick detector for XRHand joints. Pure math, no three.js, no DOM: unit-testable in Node.
// A "flick" is a quick slide of the thumb tip along the side of the index finger:
//   toward the fingertip -> 'primary', toward the knuckle -> 'secondary'.
// All thresholds live in FLICK so they can be tuned on the headset.

export const FLICK = {
  emaAlpha: 0.5,          // low-pass on the thumb position (1 = no filtering)
  gateDist: 0.03,         // m: thumb tip must stay this close to the index finger line
  axialMargin: 0.02,      // m: allowed overshoot past the knuckle / fingertip along the line
  travel: 0.018,          // m: displacement along the index axis needed to fire
  windowSec: 0.22,        // s: the travel must happen within this time
  peakSpeed: 0.22,        // m/s: peak axial speed needed inside the window
  maxLateralRatio: 0.9,   // sideways travel must stay below ratio * axial travel
  refractorySec: 0.35,    // s: no second flick this soon
  returnGuardSec: 0.6,    // s: ignore the opposite direction this long (the thumb coming back)
  pinchDist: 0.016,       // m: thumb tip this close to another fingertip = pinching, not flicking
  minIndexLen: 0.03,      // m: index proximal->tip shorter than this = fist, ignore
  maxDt: 0.1,             // s: a gap longer than this resets the history
  invert: false           // swap primary / secondary
};

const NEED = ['thumb-tip', 'index-finger-phalanx-proximal', 'index-finger-tip'];
const OTHER_TIPS = ['index-finger-tip', 'middle-finger-tip', 'ring-finger-tip', 'pinky-finger-tip'];
const HISTORY = 48;

// Accepts {x,y,z}, [x,y,z] or an Object3D-like { position, visible }. Writes into out[3]; false if missing.
function read(joints, name, out) {
  const j = typeof joints === 'function' ? joints(name) : joints ? joints[name] : null;
  if (!j) return false;
  let x, y, z;
  if (Array.isArray(j)) { x = j[0]; y = j[1]; z = j[2]; }
  else if (j.position) { if (j.visible === false) return false; x = j.position.x; y = j.position.y; z = j.position.z; }
  else { x = j.x; y = j.y; z = j.z; }
  if (!(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z))) return false;
  out[0] = x; out[1] = y; out[2] = z;
  return true;
}

/**
 * createFlickDetector(config?) -> { update(joints, timeSec) -> 'primary'|'secondary'|null, reset(), debug }
 * `joints`: map of WebXR joint names to positions (any common space), or a getter fn(name).
 * No allocations per update.
 */
export function createFlickDetector(config = FLICK) {
  const cfg = config;
  const tS = new Float64Array(HISTORY), sS = new Float64Array(HISTORY), lS = new Float64Array(HISTORY * 2);
  let head = 0, count = 0;
  let fs = 0, fu = 0, fv = 0, hasFilter = false;
  let lastT = -Infinity, lastFire = -Infinity, lastDir = 0;
  const thumb = [0, 0, 0], prox = [0, 0, 0], tip = [0, 0, 0], other = [0, 0, 0];
  const debug = { s: 0, perp: 0, gated: false, travel: 0, speed: 0 };

  function reset() { count = 0; head = 0; hasFilter = false; }

  function update(joints, timeSec) {
    for (let i = 0; i < NEED.length; i++) {
      const dst = i === 0 ? thumb : i === 1 ? prox : tip;
      if (!read(joints, NEED[i], dst)) { reset(); debug.gated = false; return null; }
    }
    const dt = timeSec - lastT;
    if (!(dt > 0)) return null;
    if (dt > cfg.maxDt) reset();
    lastT = timeSec;

    // index axis: proximal joint -> fingertip
    let ax = tip[0] - prox[0], ay = tip[1] - prox[1], az = tip[2] - prox[2];
    const len = Math.hypot(ax, ay, az);
    if (len < cfg.minIndexLen) { reset(); debug.gated = false; return null; }
    ax /= len; ay /= len; az /= len;
    // a stable frame around the axis for the sideways part
    let ux = -ay, uy = ax, uz = 0;
    if (Math.abs(az) > 0.9) { ux = 0; uy = -az; uz = ay; }
    const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const vx = ay * uz - az * uy, vy = az * ux - ax * uz, vz = ax * uy - ay * ux;

    const rx = thumb[0] - prox[0], ry = thumb[1] - prox[1], rz = thumb[2] - prox[2];
    const s = rx * ax + ry * ay + rz * az;
    const lu = rx * ux + ry * uy + rz * uz, lv = rx * vx + ry * vy + rz * vz;

    // pinching with any finger is never a flick
    let pinching = false;
    for (let i = 0; i < OTHER_TIPS.length; i++) {
      if (!read(joints, OTHER_TIPS[i], other)) continue;
      if (Math.hypot(thumb[0] - other[0], thumb[1] - other[1], thumb[2] - other[2]) < cfg.pinchDist) { pinching = true; break; }
    }
    const perp = Math.hypot(lu, lv);
    const gated = !pinching && perp <= cfg.gateDist && s >= -cfg.axialMargin && s <= len + cfg.axialMargin;
    debug.s = s; debug.perp = perp; debug.gated = gated;
    if (!gated) { reset(); return null; }

    if (!hasFilter) { fs = s; fu = lu; fv = lv; hasFilter = true; }
    else { const a = cfg.emaAlpha; fs += (s - fs) * a; fu += (lu - fu) * a; fv += (lv - fv) * a; }

    tS[head] = timeSec; sS[head] = fs; lS[head * 2] = fu; lS[head * 2 + 1] = fv;
    const cur = head;
    head = (head + 1) % HISTORY; if (count < HISTORY) count++;

    if (timeSec - lastFire < cfg.refractorySec) return null;

    // look back through the window for the largest travel that ends now
    let best = 0, bestIdx = -1;
    for (let k = 1; k < count; k++) {
      const i = (cur - k + HISTORY) % HISTORY;
      if (timeSec - tS[i] > cfg.windowSec) break;
      const d = fs - sS[i];
      if (Math.abs(d) > Math.abs(best)) { best = d; bestIdx = i; }
    }
    debug.travel = best; debug.speed = 0;
    if (bestIdx < 0 || Math.abs(best) < cfg.travel) return null;

    // peak axial speed between that sample and now
    let peak = 0, i = bestIdx;
    while (i !== cur) {
      const n = (i + 1) % HISTORY;
      const ddt = tS[n] - tS[i];
      if (ddt > 0) { const v = Math.abs((sS[n] - sS[i]) / ddt); if (v > peak) peak = v; }
      i = n;
    }
    debug.speed = peak;
    if (peak < cfg.peakSpeed) return null;

    const lat = Math.hypot(fu - lS[bestIdx * 2], fv - lS[bestIdx * 2 + 1]);
    if (lat > Math.abs(best) * cfg.maxLateralRatio) return null;

    const dir = best > 0 ? 1 : -1;
    if (dir === -lastDir && timeSec - lastFire < cfg.returnGuardSec) { reset(); return null; }
    lastFire = timeSec; lastDir = dir;
    reset();
    const forward = cfg.invert ? dir < 0 : dir > 0;
    return forward ? 'primary' : 'secondary';
  }

  return { update, reset, debug };
}

/** Palm-up test for a hand (used for "palm-up pinch = menu"). Needs wrist, index and pinky metacarpals. */
export function isPalmUp(joints, handedness, minDot = 0.6) {
  const w = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0];
  if (!read(joints, 'wrist', w) || !read(joints, 'index-finger-metacarpal', a) || !read(joints, 'pinky-finger-metacarpal', b)) return false;
  const ax = a[0] - w[0], az = a[2] - w[2], bx = b[0] - w[0], bz = b[2] - w[2];
  // y component of (index - wrist) x (pinky - wrist); sign depends on which hand it is
  let ny = az * bx - ax * bz;
  const ay = a[1] - w[1], by = b[1] - w[1];
  const nx = ay * bz - az * by, nz = ax * by - ay * bx;
  const l = Math.hypot(nx, ny, nz) || 1;
  ny /= l;
  if (handedness === 'left') ny = -ny;
  return ny > minDot;
}
